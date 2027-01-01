// Baron Optic — API مستقلة. البيانات في Neon (DATABASE_URL في env فقط).
// كل محل معزول في السيرفر. كود التفعيل/الفريق: 15 دقيقة، مرة وحدة، الجديد يلغي القديم.
// محل حقيقي جديد كيبدا خاوي — بيانات «مثال» غير في العينة المحلية.
const crypto = require("crypto");
let sqlClient = null;
async function db() {
  if (sqlClient) return sqlClient;
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL missing");
  const { neon } = await import("@neondatabase/serverless");
  sqlClient = neon(process.env.DATABASE_URL);
  return sqlClient;
}
const hashPass = (p, salt) => crypto.scryptSync(String(p), salt, 64).toString("hex");
const sha = s => crypto.createHash("sha256").update(String(s)).digest("hex");
const hashCode = c => sha("optic:" + String(c || "").trim().toUpperCase());
const hashClientCode = c => sha("optic-client-mode:" + String(c || "").trim());
const token = (n = 32) => crypto.randomBytes(n).toString("hex");
const clone = o => JSON.parse(JSON.stringify(o));
const isAppOwner = a => !!a && (!!a.is_global_admin ||
  (!!process.env.OWNER_USERNAME && String(a.username || "").toLowerCase() === String(process.env.OWNER_USERNAME).trim().toLowerCase()));
const reservedUsername = u => !!process.env.OWNER_USERNAME &&
  String(u || "").trim().toLowerCase() === String(process.env.OWNER_USERNAME).trim().toLowerCase();

function emptyData(shopName) {
  return { settings: { shopName: String(shopName || "").slice(0, 120), city: "", phone: "", clientModeCodeSet: false },
    clients: [], products: [], dossiers: [], seq: 1001 };
}

async function ensure(sql) {
  await sql`CREATE TABLE IF NOT EXISTS shops (id SERIAL PRIMARY KEY, name TEXT, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS accounts (id SERIAL PRIMARY KEY, username TEXT UNIQUE, pass_hash TEXT, salt TEXT, display_name TEXT, role TEXT DEFAULT 'user', shop_id INT, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, account_id INT, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS shop_data (shop_id INT PRIMARY KEY, data JSONB)`;
  await sql`CREATE TABLE IF NOT EXISTS activation_codes (id SERIAL PRIMARY KEY, code_hash TEXT UNIQUE, used_by INT, used_at TIMESTAMPTZ, expires_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS team_codes (id SERIAL PRIMARY KEY, shop_id INT, role TEXT, code_hash TEXT UNIQUE, used_by INT, used_at TIMESTAMPTZ, expires_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS auth_attempts (key TEXT PRIMARY KEY, count INT DEFAULT 0, window_start TIMESTAMPTZ DEFAULT now(), locked_until TIMESTAMPTZ)`;
  await sql`CREATE TABLE IF NOT EXISTS track_index (token_hash TEXT PRIMARY KEY, shop_id INT, dossier_id TEXT, status TEXT, delivery_date TEXT, shop_name TEXT)`;
  const migrations = [
    () => sql`ALTER TABLE activation_codes ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ`,
    () => sql`ALTER TABLE accounts ADD COLUMN IF NOT EXISTS is_global_admin BOOLEAN DEFAULT FALSE`,
    () => sql`ALTER TABLE shop_data ADD COLUMN IF NOT EXISTS version INT DEFAULT 1`,
    () => sql`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ`,
    () => sql`ALTER TABLE sessions ADD COLUMN IF NOT EXISTS token_hashed BOOLEAN DEFAULT FALSE`,
    // جلسات قديمة: التوكن الواضح كيتهاشا مرة وحدة وكتولي عندها مدة صلاحية
    () => sql`UPDATE sessions SET token=encode(sha256(convert_to(token,'UTF8')),'hex'), token_hashed=TRUE,
               expires_at=COALESCE(expires_at, now() + interval '30 days') WHERE COALESCE(token_hashed,FALSE)=FALSE`,
    () => sql`DELETE FROM sessions WHERE expires_at IS NOT NULL AND expires_at <= now()`,
    // كود واحد غير مستعمل فقط — سباق التوليد ما يخليش جوج أكواد صالحين
    () => sql`DELETE FROM activation_codes a USING activation_codes b
               WHERE a.used_at IS NULL AND b.used_at IS NULL AND a.id < b.id`,
    () => sql`CREATE UNIQUE INDEX IF NOT EXISTS activation_one_unused ON activation_codes ((used_at IS NULL)) WHERE used_at IS NULL`,
    () => sql`DELETE FROM team_codes a USING team_codes b
               WHERE a.used_at IS NULL AND b.used_at IS NULL AND a.shop_id=b.shop_id AND a.id < b.id`,
    () => sql`CREATE UNIQUE INDEX IF NOT EXISTS team_one_unused_per_shop ON team_codes (shop_id) WHERE used_at IS NULL`,
    () => sql`CREATE UNIQUE INDEX IF NOT EXISTS accounts_one_global_admin ON accounts (is_global_admin) WHERE is_global_admin`,
  ];
  for (const m of migrations) { try { await m(); } catch { /* ترحيل اختياري/قاعدة اختبار */ } }
}

const json = (res, code, obj) => { res.statusCode = code; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(obj)); };
const MAX_BODY = 3 * 1024 * 1024;
async function body(req) {
  if (req.body && typeof req.body === "object") {
    if (JSON.stringify(req.body).length > MAX_BODY) { const e = new Error("too large"); e.status = 413; throw e; }
    return req.body;
  }
  let s = "", n = 0;
  for await (const ch of req) { n += ch.length; if (n > MAX_BODY) { const e = new Error("too large"); e.status = 413; throw e; } s += ch; }
  try { return JSON.parse(s || "{}"); } catch { return {}; }
}
const clientIp = req => String(req.headers["x-forwarded-for"] || req.socket?.remoteAddress || "unknown").split(",")[0].trim();
async function isLocked(sql, key) {
  const rows = await sql`SELECT locked_until FROM auth_attempts WHERE key=${key}`;
  return !!(rows[0]?.locked_until && new Date(rows[0].locked_until) > new Date());
}
async function recordFail(sql, key, max = 5, lockSeconds = 900) {
  const rows = await sql`INSERT INTO auth_attempts (key, count, window_start) VALUES (${key}, 1, now())
    ON CONFLICT (key) DO UPDATE SET
      count = CASE WHEN auth_attempts.window_start < now() - interval '15 minutes' THEN 1 ELSE auth_attempts.count + 1 END,
      window_start = CASE WHEN auth_attempts.window_start < now() - interval '15 minutes' THEN now() ELSE auth_attempts.window_start END,
      locked_until = CASE WHEN (CASE WHEN auth_attempts.window_start < now() - interval '15 minutes' THEN 1 ELSE auth_attempts.count + 1 END) >= ${max}
        THEN now() + (${lockSeconds} || ' seconds')::interval ELSE auth_attempts.locked_until END
    RETURNING count, locked_until`;
  return rows[0];
}
const clearFails = (sql, key) => sql`DELETE FROM auth_attempts WHERE key=${key}`;
async function hitLimit(sql, key, max, lockSeconds) {
  if (await isLocked(sql, key)) return false;
  const r = await recordFail(sql, key, max, lockSeconds);
  return !(r?.locked_until && new Date(r.locked_until) > new Date());
}

async function auth(sql, req) {
  const t = (req.headers.authorization || "").replace("Bearer ", "").trim();
  if (!t) return null;
  const rows = await sql`SELECT a.* FROM sessions s JOIN accounts a ON a.id=s.account_id
    WHERE s.token=${sha(t)} AND (s.expires_at IS NULL OR s.expires_at > now())`;
  return rows[0] || null;
}
async function newSession(sql, accountId) {
  const tk = token();
  await sql`INSERT INTO sessions (token, account_id, expires_at, token_hashed)
    VALUES (${sha(tk)}, ${accountId}, now() + interval '30 days', TRUE)`;
  return tk;
}

// ---------- التحقق من شكل البيانات ----------
const ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v, max, req = false) => {
  if (v === undefined || v === null) v = "";
  if (typeof v !== "string" || v.length > max || (req && !v.trim())) throw new Error("بيانات ما صالحاش");
  return v;
};
const num = (v, min, max, int = false) => {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max || (int && !Number.isInteger(n))) throw new Error("بيانات ما صالحاش");
  return n;
};
function cleanRx(rx) {
  if (!rx || typeof rx !== "object" || Array.isArray(rx)) throw new Error("وصفة ما صالحة");
  const out = { addition: str(rx.addition, 20), height: str(rx.height, 20), pdOD: str(rx.pdOD, 20), pdOG: str(rx.pdOG, 20) };
  for (const eye of ["OD", "OG"]) {
    out[eye] = {};
    for (const row of ["far", "mid", "near"]) {
      const c = rx[eye]?.[row] || {};
      out[eye][row] = { sph: str(c.sph, 20), cyl: str(c.cyl, 20), axis: str(c.axis, 20) };
      for (const f of ["sph", "cyl"]) {
        const v = out[eye][row][f];
        if (v !== "" && !/^[+-]?\d{1,2}([.,]\d{1,2})?$/.test(v)) throw new Error("قياس ما صالحش");
      }
      const ax = out[eye][row].axis;
      if (ax !== "" && (!/^\d{1,3}$/.test(ax) || +ax > 180)) throw new Error("محور ما صالحش");
      if (out[eye][row].cyl && Number(out[eye][row].cyl.replace(",", ".")) !== 0 && ax === "")
        throw new Error("المحور إجباري مع الأسطوانة");
    }
  }
  return out;
}
function validateData(input, oldData = null, opts = {}) {
  if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("بيانات ما صالحة");
  if (JSON.stringify(input).length > 2500000) { const e = new Error("البيانات كبيرة بزاف"); e.status = 413; throw e; }
  const s = input.settings || {};
  const settings = { shopName: str(s.shopName, 120, true), city: str(s.city, 80), phone: str(s.phone, 30),
    clientModeCodeSet: !!(s.clientModeCodeSet || s.clientModeCodeHash || s.clientModeCode) };
  // كود وضع الزبون: الواضح كيتهاشا في السيرفر وما كيرجعش أبداً للواجهة
  if (typeof s.clientModeCode === "string" && s.clientModeCode.trim()) {
    if (s.clientModeCode.trim().length < 4 || s.clientModeCode.trim().length > 64) throw new Error("كود الخروج قصير");
    settings.clientModeCodeHash = hashClientCode(s.clientModeCode);
    settings.clientModeCodeSet = true;
  } else if (oldData?.settings?.clientModeCodeHash) settings.clientModeCodeHash = oldData.settings.clientModeCodeHash;
  else if (oldData?.settings?.clientModeCode) settings.clientModeCodeHash = hashClientCode(oldData.settings.clientModeCode);
  else if (typeof s.clientModeCodeHash === "string" && /^[a-f0-9]{64}$/.test(s.clientModeCodeHash) && opts.allowCodeHash)
    settings.clientModeCodeHash = s.clientModeCodeHash;
  if (s.clientModeCode === "" && opts.clearClientCode) { delete settings.clientModeCodeHash; settings.clientModeCodeSet = false; }

  const arr = (v, max) => { if (!Array.isArray(v) || v.length > max) throw new Error("بيانات ما صالحة"); return v; };
  const oldDemo = new Set();
  if (oldData) for (const k of ["clients", "products", "dossiers"])
    (oldData[k] || []).forEach(x => { if (x.isDemo) oldDemo.add(k + ":" + x.id); });
  const demoFlag = (k, x) => (opts.allowDemo && x.isDemo) || oldDemo.has(k + ":" + x.id) ? { isDemo: true } : {};

  const clients = arr(input.clients, 5000).map(c => {
    if (!c || !ID_RE.test(c.id || "")) throw new Error("زبون ما صالحش");
    if (c.lastVisit && !DATE_RE.test(c.lastVisit)) throw new Error("تاريخ ما صالحش");
    return { id: c.id, name: str(c.name, 120, true), phone: str(c.phone, 30), mutuelle: str(c.mutuelle, 60),
      lastVisit: str(c.lastVisit, 10), ...demoFlag("clients", c) };
  });
  const products = arr(input.products, 2000).map(p => {
    if (!p || !ID_RE.test(p.id || "")) throw new Error("منتج ما صالحش");
    const image = str(p.image, 900000);
    if (image && !/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) throw new Error("صورة ما صالحة");
    return { id: p.id, name: str(p.name, 160, true), cat: str(p.cat, 60), price: num(p.price, 0, 1000000),
      cost: num(p.cost ?? 0, 0, 1000000), qty: num(p.qty ?? 0, 0, 1000000, true),
      alertAt: num(p.alertAt ?? 2, 0, 100000, true), image, ...demoFlag("products", p) };
  });
  const clientIds = new Set(clients.map(c => c.id));
  const dossiers = arr(input.dossiers, 10000).map(d => {
    if (!d || !ID_RE.test(d.id || "") || !clientIds.has(d.clientId)) throw new Error("ملف ما صالحش");
    if (!["progress", "ready", "delivered"].includes(d.status)) throw new Error("حالة ما صالحة");
    if (d.deliveryDate && !DATE_RE.test(d.deliveryDate)) throw new Error("تاريخ ما صالحش");
    if (d.createdAt && !DATE_RE.test(d.createdAt)) throw new Error("تاريخ ما صالحش");
    if (!/^[a-f0-9]{32,64}$/i.test(d.trackToken || "")) throw new Error("توكن تتبع ما صالحش");
    const items = arr(d.items || [], 50).map(i => {
      if (!i || !ID_RE.test(i.productId || "")) throw new Error("منتج في الملف ما صالحش");
      return { productId: i.productId, name: str(i.name, 160, true), price: num(i.price, 0, 1000000),
        cost: num(i.cost ?? 0, 0, 1000000), qty: num(i.qty ?? 1, 1, 10000, true) };
    });
    const total = num(d.total, 0, 10000000), paid = num(d.paid ?? 0, 0, 10000000);
    const sum = items.reduce((a, i) => a + i.price * i.qty, 0);
    if (Math.abs(total - sum) > 1 || paid > total + 1) throw new Error("مجموع الملف ما متطابقش");
    return { id: d.id, number: str(d.number, 40, true), clientId: d.clientId, doctor: str(d.doctor, 120),
      deliveryDate: str(d.deliveryDate, 10), vision: str(d.vision, 40), status: d.status, rx: cleanRx(d.rx),
      items, total, paid, trackToken: d.trackToken.toLowerCase(), createdAt: str(d.createdAt, 10), ...demoFlag("dossiers", d) };
  });
  for (const [list, label] of [[clients, "زبناء"], [products, "منتجات"], [dossiers, "ملفات"]]) {
    if (new Set(list.map(x => x.id)).size !== list.length) throw new Error("تكرار في " + label);
  }
  if (new Set(dossiers.map(d => d.trackToken)).size !== dossiers.length) throw new Error("تكرار توكن التتبع");
  return { settings, clients, products, dossiers, seq: num(input.seq ?? 1001, 1, 1000000000, true) };
}

// المستخدم العادي: يخدم على الملفات، بلا مسح، بلا أثمنة/وصفات/إعدادات/كود، بلا كلفة مخترعة
function guardNormalUser(oldData, data) {
  const deny = m => { const e = new Error(m); e.status = 403; throw e; };
  const oldS = { ...(oldData.settings || {}) }; delete oldS.clientModeCode; delete oldS.clientModeCodeHash;
  const newS = { ...data.settings }; delete newS.clientModeCodeHash;
  if (JSON.stringify(oldS) !== JSON.stringify(newS)) deny("غير المدير يقدر يبدل إعدادات المحل وكود وضع الزبون");
  if (data.seq < (oldData.seq || 1)) deny("ما يمكنش ترجع ترقيم الملفات للوراء");
  const byId = (list) => new Map((list || []).map(x => [x.id, x]));
  const oc = byId(oldData.clients), op = byId(oldData.products), od = byId(oldData.dossiers);
  for (const c of oldData.clients || []) if (!data.clients.some(x => x.id === c.id)) deny("المستخدم العادي ما يقدرش يمسح زبون");
  for (const p of oldData.products || []) {
    const n = data.products.find(x => x.id === p.id);
    if (!n) deny("المستخدم العادي ما يقدرش يمسح منتج");
    for (const f of ["name", "cat", "price", "cost", "alertAt", "image"])
      if (JSON.stringify(n[f] ?? "") !== JSON.stringify(p[f] ?? "")) deny("غير المدير يقدر يبدل المنتجات والأثمنة والكلفة");
  }
  for (const p of data.products) if (!op.has(p.id)) deny("غير المدير يقدر يزيد منتج ولا يحدد ثمنو وكلفتو");
  for (const d of oldData.dossiers || []) {
    const n = data.dossiers.find(x => x.id === d.id);
    if (!n) deny("المستخدم العادي ما يقدرش يمسح ملف");
    for (const f of ["number", "clientId", "rx", "items", "total", "trackToken", "createdAt"])
      if (JSON.stringify(n[f]) !== JSON.stringify(d[f])) deny("غير المدير يقدر يبدل الوصفة ولا أثمنة ملف موجود");
    if (n.paid < d.paid) deny("المستخدم العادي ما يقدرش ينقص المخلص");
  }
  for (const d of data.dossiers) if (!od.has(d.id)) {
    for (const i of d.items) {
      const p = op.get(i.productId);
      if (!p) deny("منتج الملف خاصو يكون من منتجات المحل");
      if (i.price !== p.price || i.name !== p.name) deny("ثمن الملف خاصو يكون ثمن المنتج في المحل");
      i.cost = p.cost || 0; // الكلفة من السيرفر، ماشي مخترعة
    }
  }
  return data;
}

function publicData(data, role) {
  const d = clone(data);
  if (d.settings) {
    d.settings.clientModeCodeSet = !!(d.settings.clientModeCodeHash || d.settings.clientModeCode || d.settings.clientModeCodeSet);
    delete d.settings.clientModeCode; delete d.settings.clientModeCodeHash;
  }
  if (role !== "manager") {
    (d.products || []).forEach(p => p.cost = 0);
    (d.dossiers || []).forEach(x => (x.items || []).forEach(i => i.cost = 0));
  }
  return d;
}
async function loadShop(sql, shopId) {
  const sd = await sql`SELECT data, version FROM shop_data WHERE shop_id=${shopId}`;
  if (!sd[0]) return { data: emptyData(""), version: 0 };
  let data = sd[0].data, version = sd[0].version || 1;
  // ترحيل كود وضع الزبون الواضح القديم إلى هاش، مرة وحدة
  if (data?.settings?.clientModeCode) {
    data = clone(data);
    data.settings.clientModeCodeHash = hashClientCode(data.settings.clientModeCode);
    data.settings.clientModeCodeSet = true;
    delete data.settings.clientModeCode;
    try { await sql`UPDATE shop_data SET data=${JSON.stringify(data)}::jsonb WHERE shop_id=${shopId}`; } catch {}
  }
  return { data, version };
}
async function reindexTrack(sql, shopId, data) {
  try {
    await sql`DELETE FROM track_index WHERE shop_id=${shopId}`;
    const rows = (data.dossiers || []).map(d => ({ h: sha(d.trackToken), d: d.id, s: d.status,
      dd: d.deliveryDate || "", sn: data.settings?.shopName || "" }));
    if (rows.length) await sql`INSERT INTO track_index (token_hash, shop_id, dossier_id, status, delivery_date, shop_name)
      SELECT x->>'h', ${shopId}, x->>'d', x->>'s', x->>'dd', x->>'sn'
      FROM jsonb_array_elements(${JSON.stringify(rows)}::jsonb) x
      ON CONFLICT (token_hash) DO NOTHING`;
  } catch { /* الفهرس مساعد؛ التتبع عندو بديل */ }
}
async function saveShop(sql, shopId, data, baseVersion) {
  if (!Number.isInteger(baseVersion) || baseVersion < 0) { const e = new Error("خاص تحدث الصفحة قبل الحفظ"); e.status = 409; throw e; }
  let rows;
  if (baseVersion === 0) {
    rows = await sql`INSERT INTO shop_data (shop_id, data, version) VALUES (${shopId}, ${JSON.stringify(data)}::jsonb, 1)
      ON CONFLICT (shop_id) DO NOTHING RETURNING version`;
  } else {
    rows = await sql`UPDATE shop_data SET data=${JSON.stringify(data)}::jsonb, version=version+1
      WHERE shop_id=${shopId} AND version=${baseVersion} RETURNING version`;
  }
  if (!rows.length) { const e = new Error("البيانات تبدلات في بلاصة أخرى. حدث الصفحة وعاود"); e.status = 409; throw e; }
  await reindexTrack(sql, shopId, data);
  return rows[0].version;
}

function securityHeaders(req, res) {
  const origin = req.headers.origin || "";
  const host = req.headers.host || "";
  const allowed = !origin || origin === "null" ||
    origin === "https://baron-optic.vercel.app" ||
    /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin) ||
    origin === "https://" + host || origin === "http://" + host ||
    (process.env.APP_ORIGIN && origin === process.env.APP_ORIGIN);
  if (origin && allowed) res.setHeader("Access-Control-Allow-Origin", origin);
  res.setHeader("Vary", "Origin");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-owner-secret");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
  res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self' https://baron-optic.vercel.app; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  return allowed;
}
const validUsername = u => /^[a-z0-9._-]{3,40}$/.test(String(u || "").trim().toLowerCase());
const validPassword = p => typeof p === "string" && p.length >= 8 && p.length <= 200;

module.exports = async (req, res) => {
  const corsOk = securityHeaders(req, res);
  if (req.method === "OPTIONS") { res.statusCode = corsOk ? 204 : 403; return res.end(); }
  const url = new URL(req.url, "http://x");
  const path = url.pathname.replace(/^\/api/, "");
  try {
    const sql = await db(); await ensure(sql);
    const b = req.method === "POST" || req.method === "PUT" ? await body(req) : {};
    const ip = clientIp(req);

    if (path === "/owner/codes" && req.method === "POST") {
      const key = "owner:" + sha(ip);
      if (await isLocked(sql, key)) return json(res, 429, { error: "محاولات كثيرة. تسنى شوية وعاود" });
      const given = Buffer.from(String(req.headers["x-owner-secret"] || ""));
      const secret = Buffer.from(String(process.env.OWNER_SECRET || ""));
      const secretOk = secret.length && given.length === secret.length && crypto.timingSafeEqual(given, secret);
      const sessionOwner = secretOk ? null : await auth(sql, req);
      if (!secretOk && !isAppOwner(sessionOwner)) {
        await recordFail(sql, key);
        return json(res, 403, { error: "ممنوع — غير صاحب التطبيق يقدر يصايب كود تفعيل" });
      }
      await clearFails(sql, key);
      for (let attempt = 0; attempt < 3; attempt++) {
        const code = "BO-" + token(6).toUpperCase().match(/.{4}/g).join("-");
        try {
          const rows = await sql`WITH cancelled AS (DELETE FROM activation_codes WHERE used_at IS NULL RETURNING id)
            INSERT INTO activation_codes (code_hash, expires_at)
            VALUES (${hashCode(code)}, now() + interval '900 seconds') RETURNING expires_at`;
          return json(res, 200, { code, expiresInSeconds: 900, expiresAt: rows[0]?.expires_at || null,
            note: "هاد الكود صالح 15 دقيقة وكيستعمل مرة وحدة. أي كود قديم ما تستعملش تلغى." });
        } catch (e) { if (attempt === 2) throw e; }
      }
    }

    if (path === "/signup" && req.method === "POST") {
      const { shopName, username, password, displayName, activationCode } = b;
      const uname = String(username || "").trim().toLowerCase();
      if (!shopName || String(shopName).length > 120 || !validUsername(uname) || !validPassword(password))
        return json(res, 400, { error: "عمر المعلومات، وسمية الدخول صحيحة، وكلمة السر 8 حروف على الأقل" });
      if (reservedUsername(uname)) return json(res, 400, { error: "سمية الدخول محجوزة" });
      if (!activationCode) return json(res, 400, { error: "خاص كود التفعيل باش تصايب محل جديد" });
      const key = "signup:" + sha(ip + ":" + uname);
      if (await isLocked(sql, key)) return json(res, 429, { error: "محاولات كثيرة. تسنى شوية وعاود" });
      const taken = await sql`SELECT id FROM accounts WHERE username=${uname}`;
      if (taken.length) return json(res, 400, { error: "سمية الدخول مستعملة من قبل" });
      const salt = token(16), tk = token(), data = emptyData(shopName);
      let rows;
      try {
        // معاملة وحدة: استهلاك الكود + المحل + الحساب + البيانات الخاوية + الجلسة
        rows = await sql`WITH claimed AS (
            UPDATE activation_codes SET used_at=now()
            WHERE code_hash=${hashCode(activationCode)} AND used_at IS NULL AND expires_at > now() RETURNING id),
          shop AS (INSERT INTO shops (name) SELECT ${String(shopName)} FROM claimed RETURNING id),
          acc AS (INSERT INTO accounts (username, pass_hash, salt, display_name, role, shop_id, is_global_admin)
            SELECT ${uname}, ${hashPass(password, salt)}, ${salt}, ${String(displayName || uname).slice(0, 120)},
              'manager', shop.id, NOT EXISTS (SELECT 1 FROM accounts WHERE is_global_admin=TRUE)
            FROM shop RETURNING id, is_global_admin),
          sd AS (INSERT INTO shop_data (shop_id, data, version)
            SELECT shop.id, ${JSON.stringify(data)}::jsonb, 1 FROM shop RETURNING shop_id),
          cu AS (UPDATE activation_codes SET used_by=(SELECT id FROM shop)
            WHERE id IN (SELECT id FROM claimed) RETURNING id),
          sess AS (INSERT INTO sessions (token, account_id, expires_at, token_hashed)
            SELECT ${sha(tk)}, acc.id, now() + interval '30 days', TRUE FROM acc RETURNING account_id)
          SELECT acc.id, acc.is_global_admin, shop.id AS shop_id FROM acc, shop`;
      } catch { await recordFail(sql, key); return json(res, 400, { error: "سمية الدخول مستعملة من قبل ولا وقع مشكل. الكود ما تستعملش" }); }
      if (!rows.length) {
        await recordFail(sql, key);
        return json(res, 400, { error: "كود التفعيل غلط، ولا تستعمل من قبل، ولا سالات 15 دقيقة ديالو. طلب كود جديد من صاحب التطبيق" });
      }
      await clearFails(sql, key);
      return json(res, 200, { token: tk, role: "manager",
        isAppOwner: isAppOwner({ username: uname, is_global_admin: rows[0].is_global_admin }),
        displayName: displayName || uname, shopName, data: publicData(data, "manager"), dataVersion: 1 });
    }

    if (path === "/join-team" && req.method === "POST") {
      const { username, password, displayName, teamCode } = b;
      const uname = String(username || "").trim().toLowerCase();
      if (!validUsername(uname) || !validPassword(password) || !teamCode)
        return json(res, 400, { error: "عمر المعلومات وكود الفريق، وكلمة السر 8 حروف على الأقل" });
      if (reservedUsername(uname)) return json(res, 400, { error: "سمية الدخول محجوزة" });
      const key = "join:" + sha(ip + ":" + uname);
      if (await isLocked(sql, key)) return json(res, 429, { error: "محاولات كثيرة. تسنى شوية وعاود" });
      const taken = await sql`SELECT id FROM accounts WHERE username=${uname}`;
      if (taken.length) return json(res, 400, { error: "سمية الدخول مستعملة من قبل" });
      const salt = token(16), tk = token();
      let rows;
      try {
        rows = await sql`WITH claimed AS (
            UPDATE team_codes SET used_at=now()
            WHERE code_hash=${hashCode(teamCode)} AND used_at IS NULL AND expires_at > now()
            RETURNING id, shop_id, role),
          acc AS (INSERT INTO accounts (username, pass_hash, salt, display_name, role, shop_id)
            SELECT ${uname}, ${hashPass(password, salt)}, ${salt}, ${String(displayName || uname).slice(0, 120)},
              COALESCE(claimed.role, 'user'), claimed.shop_id FROM claimed RETURNING id, role, shop_id),
          cu AS (UPDATE team_codes SET used_by=(SELECT id FROM acc)
            WHERE id IN (SELECT id FROM claimed) RETURNING id),
          sess AS (INSERT INTO sessions (token, account_id, expires_at, token_hashed)
            SELECT ${sha(tk)}, acc.id, now() + interval '30 days', TRUE FROM acc RETURNING account_id)
          SELECT acc.id, acc.role, acc.shop_id FROM acc`;
      } catch { await recordFail(sql, key); return json(res, 400, { error: "سمية الدخول مستعملة من قبل. الكود ما تستعملش" }); }
      if (!rows.length) {
        await recordFail(sql, key);
        return json(res, 400, { error: "كود الفريق غلط، ولا تستعمل، ولا سالات 15 دقيقة ديالو. طلب كود جديد من مدير المحل" });
      }
      await clearFails(sql, key);
      const { data, version } = await loadShop(sql, rows[0].shop_id);
      const shop = await sql`SELECT name FROM shops WHERE id=${rows[0].shop_id}`;
      return json(res, 200, { token: tk, role: rows[0].role, isAppOwner: false,
        displayName: displayName || uname, shopName: shop[0]?.name || "",
        data: publicData(data, rows[0].role), dataVersion: version });
    }

    if (path === "/login" && req.method === "POST") {
      const uname = String(b.username || "").trim().toLowerCase();
      const key = "login:" + sha(ip + ":" + uname);
      if (await isLocked(sql, key)) return json(res, 429, { error: "محاولات كثيرة. تسنى 15 دقيقة وعاود" });
      const rows = await sql`SELECT * FROM accounts WHERE username=${uname}`;
      const a = rows[0];
      const given = Buffer.from(hashPass(b.password || "", a?.salt || "dummy-salt"));
      const expected = Buffer.from(a?.pass_hash || hashPass("dummy", "dummy-salt"));
      const okPass = !!a && given.length === expected.length && crypto.timingSafeEqual(given, expected);
      if (!okPass) {
        await recordFail(sql, key);
        return json(res, 401, { error: "سمية الدخول ولا كلمة السر غلاط" });
      }
      await clearFails(sql, key);
      const tk = await newSession(sql, a.id);
      const { data, version } = await loadShop(sql, a.shop_id);
      const shop = await sql`SELECT name FROM shops WHERE id=${a.shop_id}`;
      return json(res, 200, { token: tk, role: a.role, isAppOwner: isAppOwner(a), displayName: a.display_name,
        shopName: shop[0]?.name || "", data: publicData(data, a.role), dataVersion: version });
    }

    if (path === "/track" && req.method === "GET") {
      const tk = url.searchParams.get("t") || "";
      if (!(await hitLimit(sql, "track:" + sha(ip), 120, 600)))
        return json(res, 429, { found: false, error: "محاولات كثيرة" });
      if (tk.length < 24 || tk.length > 128) return json(res, 200, { found: false });
      const idx = await sql`SELECT status, delivery_date, shop_name FROM track_index WHERE token_hash=${sha(tk.toLowerCase())}`;
      if (idx[0]) return json(res, 200, { found: true, status: idx[0].status,
        deliveryDate: idx[0].delivery_date, shopName: idx[0].shop_name || "" });
      // بديل للبيانات القديمة قبل الفهرس: كنلقاو وكنفهرسو محلها
      const rows = await sql`SELECT shop_id, data FROM shop_data`;
      for (const r of rows) {
        const d = (r.data.dossiers || []).find(x => String(x.trackToken).toLowerCase() === tk.toLowerCase());
        if (d) {
          await reindexTrack(sql, r.shop_id, r.data);
          return json(res, 200, { found: true, status: d.status, deliveryDate: d.deliveryDate,
            shopName: r.data.settings?.shopName || "" });
        }
      }
      return json(res, 200, { found: false });
    }

    const me = await auth(sql, req);
    if (!me) return json(res, 401, { error: "خاصك تدخل" });

    if (path === "/data" && req.method === "GET") {
      const { data, version } = await loadShop(sql, me.shop_id);
      return json(res, 200, { data: publicData(data, me.role), dataVersion: version, isAppOwner: isAppOwner(me) });
    }
    if (path === "/catalogue" && req.method === "GET") {
      // وضع الزبون: السيرفر كيصيفط غير الكاتالوغ، بلا زبناء/ملفات/كلفة/كود
      const { data } = await loadShop(sql, me.shop_id);
      return json(res, 200, { catalogue: {
        settings: { shopName: data.settings?.shopName || "", city: data.settings?.city || "",
          clientModeCodeSet: !!(data.settings?.clientModeCodeHash || data.settings?.clientModeCodeSet) },
        products: (data.products || []).map(p => ({ id: p.id, name: p.name, cat: p.cat, price: p.price,
          qty: p.qty, image: p.image || "" })),
      } });
    }
    if (path === "/client-mode/exit" && req.method === "POST") {
      const key = "client-exit:" + sha(ip + ":" + me.shop_id);
      if (await isLocked(sql, key)) return json(res, 429, { error: "محاولات كثيرة. تسنى شوية وعاود" });
      const { data } = await loadShop(sql, me.shop_id);
      const stored = data.settings?.clientModeCodeHash || "";
      const given = hashClientCode(b.code || "");
      const ok = !!stored && crypto.timingSafeEqual(Buffer.from(given), Buffer.from(stored));
      if (!ok) { await recordFail(sql, key); return json(res, 401, { error: "الكود غلط" }); }
      await clearFails(sql, key);
      return json(res, 200, { ok: true });
    }
    if (path === "/data" && req.method === "PUT") {
      if (!b.data) return json(res, 400, { error: "ما كايناش بيانات" });
      const { data: oldData, version } = await loadShop(sql, me.shop_id);
      if (b.baseVersion !== version) return json(res, 409, { error: "البيانات تبدلات في بلاصة أخرى. حدث الصفحة وعاود" });
      let data;
      try {
        data = validateData(b.data, oldData, { clearClientCode: me.role === "manager" && b.data.settings?.clientModeCode === "" && b.clearClientCode === true });
        if (me.role !== "manager") data = guardNormalUser(oldData, data);
      } catch (e) { return json(res, e.status || 400, { error: e.message }); }
      try {
        const v = await saveShop(sql, me.shop_id, data, b.baseVersion);
        return json(res, 200, { ok: true, dataVersion: v });
      } catch (e) { return json(res, e.status || 500, { error: e.message }); }
    }
    if (path === "/backup" && req.method === "GET") {
      if (me.role !== "manager") return json(res, 403, { error: "غير المدير يقدر يصدر النسخة الاحتياطية" });
      const { data, version } = await loadShop(sql, me.shop_id);
      const safe = clone(data);
      // حتى الهاش ما يخرجش في النسخة: كود قصير يقدر يتخمن من ملف مسرب، المدير يعاود يحطو بعد الاسترجاع
      if (safe.settings) { delete safe.settings.clientModeCode; delete safe.settings.clientModeCodeHash;
        safe.settings.clientModeCodeSet = false; }
      return json(res, 200, { app: "baron-optic", exportedAt: new Date().toISOString(), dataVersion: version, data: safe });
    }
    if (path === "/backup/restore" && req.method === "POST") {
      if (me.role !== "manager") return json(res, 403, { error: "غير المدير يقدر يسترجع النسخة الاحتياطية" });
      if (b.confirmation !== "استرجاع") return json(res, 400, { error: "خاصك تكتب «استرجاع» للتأكيد" });
      const { data: oldData, version } = await loadShop(sql, me.shop_id);
      if (b.baseVersion !== undefined && b.baseVersion !== version)
        return json(res, 409, { error: "البيانات تبدلات في بلاصة أخرى. حدث الصفحة وعاود" });
      let data;
      try { data = validateData(b.data, oldData, { allowDemo: true, allowCodeHash: true }); }
      catch (e) { return json(res, e.status || 400, { error: "ملف الاسترجاع ما صالحش: " + e.message }); }
      try {
        const v = await saveShop(sql, me.shop_id, data, version);
        return json(res, 200, { ok: true, data: publicData(data, "manager"), dataVersion: v });
      } catch (e) { return json(res, e.status || 500, { error: e.message }); }
    }
    if (path === "/data/purge-demo" && req.method === "POST") {
      if (me.role !== "manager") return json(res, 403, { error: "غير المدير" });
      if (b.confirmation !== "مسح المثال") return json(res, 400, { error: "خاصك تكتب «مسح المثال» للتأكيد" });
      const { data: oldData, version } = await loadShop(sql, me.shop_id);
      const data = clone(oldData);
      data.clients = (data.clients || []).filter(x => !x.isDemo);
      data.products = (data.products || []).filter(x => !x.isDemo);
      const clientIds = new Set(data.clients.map(c => c.id));
      data.dossiers = (data.dossiers || []).filter(x => !x.isDemo && clientIds.has(x.clientId));
      const v = await saveShop(sql, me.shop_id, validateData(data, oldData), version);
      return json(res, 200, { ok: true, data: publicData(data, "manager"), dataVersion: v });
    }
    if (path === "/verify-manager-password" && req.method === "POST") {
      const key = "mgr-pass:" + sha(ip + ":" + me.shop_id);
      if (await isLocked(sql, key)) return json(res, 429, { error: "محاولات كثيرة. تسنى 15 دقيقة وعاود" });
      const mgrs = await sql`SELECT * FROM accounts WHERE shop_id=${me.shop_id} AND role='manager'`;
      const ok = mgrs.some(a => {
        const g = Buffer.from(hashPass(b.password || "", a.salt)), e = Buffer.from(a.pass_hash);
        return g.length === e.length && crypto.timingSafeEqual(g, e);
      });
      if (!ok) { await recordFail(sql, key); return json(res, 401, { error: "كلمة سر المدير غلاطة" }); }
      await clearFails(sql, key);
      return json(res, 200, { ok: true });
    }
    if (path === "/users" && req.method === "POST") {
      if (me.role !== "manager") return json(res, 403, { error: "غير المدير" });
      const uname = String(b.username || "").trim().toLowerCase();
      if (!validUsername(uname) || !validPassword(b.password))
        return json(res, 400, { error: "سمية الدخول صحيحة وكلمة السر 8 حروف على الأقل" });
      if (reservedUsername(uname)) return json(res, 400, { error: "سمية الدخول محجوزة" });
      const salt = token(16);
      try {
        await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, shop_id)
          VALUES (${uname}, ${hashPass(b.password, salt)}, ${salt}, ${String(b.displayName || uname).slice(0, 120)}, 'user', ${me.shop_id})`;
        return json(res, 200, { ok: true });
      } catch { return json(res, 400, { error: "سمية الدخول مستعملة من قبل" }); }
    }
    if (path === "/team" && req.method === "GET") {
      if (me.role !== "manager") return json(res, 403, { error: "غير مدير المحل" });
      const team = await sql`SELECT id, username, display_name, role FROM accounts WHERE shop_id=${me.shop_id} ORDER BY id`;
      return json(res, 200, { team });
    }
    if (path === "/team/code" && req.method === "POST") {
      if (me.role !== "manager") return json(res, 403, { error: "غير مدير المحل يقدر يصايب كود للفريق" });
      const role = b.role === "manager" ? "manager" : "user";
      for (let attempt = 0; attempt < 3; attempt++) {
        const code = "FT-" + token(6).toUpperCase().match(/.{4}/g).join("-");
        try {
          await sql`WITH cancelled AS (DELETE FROM team_codes WHERE shop_id=${me.shop_id} AND used_at IS NULL RETURNING id)
            INSERT INTO team_codes (shop_id, role, code_hash, expires_at)
            VALUES (${me.shop_id}, ${role}, ${hashCode(code)}, now() + interval '900 seconds')`;
          return json(res, 200, { code, role, expiresInSeconds: 900 });
        } catch (e) { if (attempt === 2) throw e; }
      }
    }
    if (path === "/team/role" && req.method === "POST") {
      // تبديل الصلاحية كيسالي جلسات العضو في الحين، خاصو يعاود يدخل بالصفة الجديدة
      if (me.role !== "manager") return json(res, 403, { error: "غير مدير المحل" });
      const accountId = Number(b.accountId);
      const role = b.role === "manager" ? "manager" : b.role === "user" ? "user" : null;
      if (!Number.isInteger(accountId) || !role) return json(res, 400, { error: "عضو ولا صفة ما صالحينش" });
      const upd = await sql`UPDATE accounts SET role=${role}
        WHERE id=${accountId} AND shop_id=${me.shop_id} AND id<>${me.id}
          AND COALESCE(is_global_admin,FALSE)=FALSE RETURNING id, role`;
      if (!upd.length) return json(res, 404, { error: "ما لقيناش العضو في محلك" });
      await sql`DELETE FROM sessions WHERE account_id IN (SELECT id FROM accounts WHERE id=${accountId} AND shop_id=${me.shop_id} AND id<>${me.id} AND COALESCE(is_global_admin,FALSE)=FALSE)`;
      const team = await sql`SELECT id, username, display_name, role FROM accounts WHERE shop_id=${me.shop_id} ORDER BY id`;
      return json(res, 200, { team });
    }
    if (path === "/team/remove" && req.method === "POST") {
      if (me.role !== "manager") return json(res, 403, { error: "غير مدير المحل" });
      const accountId = Number(b.accountId);
      if (!Number.isInteger(accountId)) return json(res, 400, { error: "عضو ما صالحش" });
      await sql`DELETE FROM sessions WHERE account_id IN (SELECT id FROM accounts WHERE id=${accountId} AND shop_id=${me.shop_id} AND id<>${me.id} AND COALESCE(is_global_admin,FALSE)=FALSE)`;
      await sql`DELETE FROM accounts WHERE id=${accountId} AND shop_id=${me.shop_id} AND id<>${me.id} AND COALESCE(is_global_admin,FALSE)=FALSE`;
      const team = await sql`SELECT id, username, display_name, role FROM accounts WHERE shop_id=${me.shop_id} ORDER BY id`;
      return json(res, 200, { team });
    }
    if (path === "/logout" && req.method === "POST") {
      await sql`DELETE FROM sessions WHERE token=${sha((req.headers.authorization || "").replace("Bearer ", "").trim())}`;
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { error: "ما لقيناش" });
  } catch (e) { return json(res, e.status || 500, { error: e.status === 413 ? "الطلب كبير بزاف" : "مشكل في الخادم" }); }
};
module.exports._setDbForTests = fn => { sqlClient = fn; };
module.exports._validateData = validateData;
