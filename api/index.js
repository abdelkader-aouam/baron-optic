// Baron Optic — API مستقلة. البيانات في Neon (DATABASE_URL في env فقط).
// كل محل بياناته معزولة: shop_data صف واحد لكل محل، والحساب مربوط بمحله.
// تصايب محل جديد خاصو كود تفعيل كيولدو صاحب التطبيق (OWNER_SECRET في env):
// كود جديد مختلف كل مرة، صالح 60 ثانية فقط، كيستعمل مرة وحدة،
// وملي يتصايب كود جديد أي كود قديم ما تستعملش كيتلغى نيشان.
// وضع العينة ببيانات مثال محلي في التيليفون وما كيحتاجش كود.
const crypto = require("crypto");
let sqlClient = null;
async function db() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL missing");
  if (!sqlClient) {
    const { neon } = await import("@neondatabase/serverless");
    sqlClient = neon(process.env.DATABASE_URL);
  }
  return sqlClient;
}
const hashPass = (p, salt) => crypto.scryptSync(p, salt, 64).toString("hex");
const hashCode = c => crypto.createHash("sha256").update("optic:" + c.trim().toUpperCase()).digest("hex");
const token = (n = 32) => crypto.randomBytes(n).toString("hex");
const uid = () => Date.now().toString(36) + crypto.randomBytes(4).toString("hex");
// صاحب التطبيق: المدير العام (أول حساب)، ولا الحساب اللي سميتو في OWNER_USERNAME في env.
// حتى مدير محل عادي ما عندوش هاد الصلاحية.
const isAppOwner = a => !!a && (!!a.is_global_admin ||
  (!!process.env.OWNER_USERNAME && String(a.username||"").toLowerCase() === String(process.env.OWNER_USERNAME).trim().toLowerCase()));

function seedData() {
  const t = new Date().toISOString().slice(0, 10);
  return {
    settings: { shopName: "محل مثال", phone: "", clientModeCode: "", clientModeCodeSet: false },
    clients: [
      { id: "c1", name: "كريم العلمي (مثال)", phone: "0600000000", mutuelle: "CNSS", lastVisit: t, isDemo: true },
      { id: "c2", name: "سلمى بناني (مثال)", phone: "0600000001", mutuelle: "CNOPS", lastVisit: t, isDemo: true },
    ],
    products: [
      { id: "p1", name: "كادر ذهبي رقيق (مثال)", cat: "كوادر", price: 690, cost: 300, qty: 5, alertAt: 2, image: "", isDemo: true },
      { id: "p2", name: "كادر أسود كلاسيك (مثال)", cat: "كوادر", price: 450, cost: 200, qty: 0, alertAt: 2, image: "", isDemo: true },
      { id: "p3", name: "زجاج مضاد للضوء الأزرق (مثال)", cat: "زجاج", price: 350, cost: 150, qty: 12, alertAt: 3, image: "", isDemo: true },
      { id: "p4", name: "زجاج بروغريسيف (مثال)", cat: "زجاج", price: 1200, cost: 600, qty: 4, alertAt: 2, image: "", isDemo: true },
    ],
    dossiers: [
      { id: "d1", number: "BO-2026-1001", clientId: "c1", doctor: "د. مثال", deliveryDate: t, vision: "بعيد وقريب",
        rx: { OD: { far: { sph: "-2.50", cyl: "-0.75", axis: "180" }, mid: { sph: "", cyl: "", axis: "" }, near: { sph: "-0.50", cyl: "-0.75", axis: "180" } },
              OG: { far: { sph: "-2.25", cyl: "-0.50", axis: "175" }, mid: { sph: "", cyl: "", axis: "" }, near: { sph: "-0.25", cyl: "-0.50", axis: "175" } },
              addition: "+2.00", pdOD: "31", pdOG: "31", height: "18" },
        items: [{ productId: "p1", name: "كادر ذهبي رقيق (مثال)", price: 690, cost: 300, qty: 1 },
                { productId: "p3", name: "زجاج مضاد للضوء الأزرق (مثال)", price: 350, cost: 150, qty: 1 }],
        total: 1040, paid: 500, status: "ready", trackToken: token(16), createdAt: t, isDemo: true },
    ],
    seq: 1002,
  };
}

async function ensure(sql) {
  await sql`CREATE TABLE IF NOT EXISTS shops (id SERIAL PRIMARY KEY, name TEXT, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS accounts (id SERIAL PRIMARY KEY, username TEXT UNIQUE, pass_hash TEXT, salt TEXT, display_name TEXT, role TEXT DEFAULT 'user', shop_id INT, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, account_id INT, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`CREATE TABLE IF NOT EXISTS shop_data (shop_id INT PRIMARY KEY, data JSONB)`;
  await sql`CREATE TABLE IF NOT EXISTS activation_codes (id SERIAL PRIMARY KEY, code_hash TEXT UNIQUE, used_by INT, used_at TIMESTAMPTZ, expires_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now())`;
  await sql`ALTER TABLE activation_codes ADD COLUMN IF NOT EXISTS expires_at TIMESTAMPTZ`;
  await sql`ALTER TABLE accounts ADD COLUMN IF NOT EXISTS is_global_admin BOOLEAN DEFAULT FALSE`;
  await sql`CREATE TABLE IF NOT EXISTS team_codes (id SERIAL PRIMARY KEY, shop_id INT, role TEXT, code_hash TEXT UNIQUE, used_by INT, used_at TIMESTAMPTZ, expires_at TIMESTAMPTZ, created_at TIMESTAMPTZ DEFAULT now())`;
}
const json = (res, code, obj) => { res.statusCode = code; res.setHeader("Content-Type", "application/json; charset=utf-8"); res.end(JSON.stringify(obj)); };
async function body(req) {
  if (req.body && typeof req.body === "object") return req.body;
  let s = ""; for await (const ch of req) s += ch;
  try { return JSON.parse(s || "{}"); } catch { return {}; }
}
async function auth(sql, req) {
  const t = (req.headers.authorization || "").replace("Bearer ", "");
  if (!t) return null;
  const rows = await sql`SELECT a.* FROM sessions s JOIN accounts a ON a.id=s.account_id WHERE s.token=${t}`;
  return rows[0] || null;
}
function stripCosts(data) {
  const d = JSON.parse(JSON.stringify(data));
  (d.products || []).forEach(p => p.cost = 0);
  (d.dossiers || []).forEach(x => (x.items || []).forEach(i => i.cost = 0));
  return d;
}
function preserveCosts(oldData, newData) {
  // المستخدم العادي ما يقدرش يبدل الكلفة: كنرجعو كلفة الخادم
  const pc = {}, ic = {};
  (oldData.products || []).forEach(p => pc[p.id] = p.cost);
  (oldData.dossiers || []).forEach(d => (d.items || []).forEach(i => ic[d.id + ":" + i.productId] = i.cost));
  (newData.products || []).forEach(p => { if (p.id in pc) p.cost = pc[p.id]; });
  (newData.dossiers || []).forEach(d => (d.items || []).forEach(i => { const k = d.id + ":" + i.productId; if (k in ic) i.cost = ic[k]; }));
  return newData;
}

module.exports = async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-owner-secret");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
  if (req.method === "OPTIONS") { res.statusCode = 204; return res.end(); }
  const url = new URL(req.url, "http://x");
  const path = url.pathname.replace(/^\/api/, "");
  try {
    const sql = await db(); await ensure(sql);
    const b = req.method === "POST" || req.method === "PUT" ? await body(req) : {};

    if (path === "/owner/codes" && req.method === "POST") {
      const given = Buffer.from(String(req.headers["x-owner-secret"] || ""));
      const secret = Buffer.from(String(process.env.OWNER_SECRET || ""));
      const secretOk = secret.length && given.length === secret.length && crypto.timingSafeEqual(given, secret);
      // ولا صاحب التطبيق داخل بحسابو: الزر في التطبيق كيستعمل الجلسة، بلا سر
      const sessionOwner = secretOk ? null : await auth(sql, req);
      if (!secretOk && !isAppOwner(sessionOwner))
        return json(res, 403, { error: "ممنوع — غير صاحب التطبيق يقدر يصايب كود تفعيل" });
      const code = "BO-" + token(6).toUpperCase().match(/.{4}/g).join("-");
      // عملية وحدة ذرية: كتلغي أي كود قديم ما تستعملش، وكتصايب الجديد صالح 60 ثانية
      const rows = await sql`WITH cancelled AS (
          DELETE FROM activation_codes WHERE used_at IS NULL RETURNING id
        )
        INSERT INTO activation_codes (code_hash, expires_at)
        VALUES (${hashCode(code)}, now() + interval '60 seconds')
        RETURNING expires_at`;
      // الكود كيبان مرة وحدة لصاحب التطبيق، وما كيتخزنش واضح (غير الهاش)
      return json(res, 200, { code, expiresInSeconds: 60, expiresAt: rows[0]?.expires_at || null,
        note: "هاد الكود صالح غير دقيقة وحدة (60 ثانية) وكيستعمل مرة وحدة. أي كود قديم ما تستعملش تلغى." });
    }

    if (path === "/signup" && req.method === "POST") {
      const { shopName, username, password, displayName, activationCode } = b;
      if (!shopName || !username || !password || password.length < 6) return json(res, 400, { error: "عمر المعلومات، وكلمة السر 6 حروف على الأقل" });
      if (!activationCode) return json(res, 400, { error: "خاص كود التفعيل باش تصايب محل جديد" });
      // كنأكدو سمية الدخول خاوية قبل ما نستهلكو الكود، باش ما يضيعش على غلطة
      const taken = await sql`SELECT id FROM accounts WHERE username=${username.trim().toLowerCase()}`;
      if (taken.length) return json(res, 400, { error: "سمية الدخول مستعملة من قبل" });
      // المطالبة ذرية: الكود خاصو يكون ما تستعملش وما سالاتش الدقيقة ديالو
      const claimed = await sql`UPDATE activation_codes SET used_at=now() WHERE code_hash=${hashCode(activationCode)} AND used_at IS NULL AND expires_at > now() RETURNING id`;
      if (!claimed.length) return json(res, 400, { error: "كود التفعيل غلط، ولا تستعمل من قبل، ولا سالات الدقيقة ديالو. طلب كود جديد من صاحب التطبيق" });
      const shop = await sql`INSERT INTO shops (name) VALUES (${shopName}) RETURNING id`;
      const shopId = shop[0].id;
      await sql`UPDATE activation_codes SET used_by=${shopId} WHERE id=${claimed[0].id}`;
      const salt = token(16);
      try {
        const first = await sql`SELECT COUNT(*)::int AS n FROM accounts WHERE is_global_admin=TRUE`;
        const acc = await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, shop_id, is_global_admin)
          VALUES (${username.trim().toLowerCase()}, ${hashPass(password, salt)}, ${salt}, ${displayName || username}, 'manager', ${shopId}, ${first[0].n === 0}) RETURNING id`;
        const data = seedData(); data.settings.shopName = shopName;
        await sql`INSERT INTO shop_data (shop_id, data) VALUES (${shopId}, ${JSON.stringify(data)}::jsonb)`;
        const tk = token(); await sql`INSERT INTO sessions (token, account_id) VALUES (${tk}, ${acc[0].id})`;
        return json(res, 200, { token: tk, role: "manager", isAppOwner: isAppOwner({ username: username.trim().toLowerCase(), is_global_admin: first[0].n === 0 }), displayName: displayName || username, shopName, data });
      } catch (e) { return json(res, 400, { error: "سمية الدخول مستعملة من قبل" }); }
    }

    if (path === "/join-team" && req.method === "POST") {
      // عضو فريق بكود من مدير محلو: كيدخل غير لمحل داك المدير، ما كيصايبش محل جديد
      const { username, password, displayName, teamCode } = b;
      if (!username || !password || password.length < 6 || !teamCode)
        return json(res, 400, { error: "عمر المعلومات وكود الفريق، وكلمة السر 6 حروف على الأقل" });
      const taken = await sql`SELECT id FROM accounts WHERE username=${username.trim().toLowerCase()}`;
      if (taken.length) return json(res, 400, { error: "سمية الدخول مستعملة من قبل" });
      const claimed = await sql`UPDATE team_codes SET used_at=now() WHERE code_hash=${hashCode(teamCode)} AND used_at IS NULL AND expires_at > now() RETURNING id, shop_id, role`;
      if (!claimed.length) return json(res, 400, { error: "كود الفريق غلط، ولا تستعمل، ولا سالات الدقيقة ديالو. طلب كود جديد من مدير المحل" });
      const salt = token(16);
      const acc = await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, shop_id)
        VALUES (${username.trim().toLowerCase()}, ${hashPass(password, salt)}, ${salt}, ${displayName || username}, ${claimed[0].role || "user"}, ${claimed[0].shop_id}) RETURNING id`;
      await sql`UPDATE team_codes SET used_by=${acc[0].id} WHERE id=${claimed[0].id}`;
      const sd = await sql`SELECT data FROM shop_data WHERE shop_id=${claimed[0].shop_id}`;
      const shop = await sql`SELECT name FROM shops WHERE id=${claimed[0].shop_id}`;
      let data = sd[0] ? sd[0].data : seedData();
      if ((claimed[0].role || "user") !== "manager") data = stripCosts(data);
      const tk = token(); await sql`INSERT INTO sessions (token, account_id) VALUES (${tk}, ${acc[0].id})`;
      return json(res, 200, { token: tk, role: claimed[0].role || "user", isAppOwner: false, displayName: displayName || username, shopName: shop[0]?.name || "", data });
    }
    if (path === "/login" && req.method === "POST") {
      const rows = await sql`SELECT * FROM accounts WHERE username=${(b.username || "").trim().toLowerCase()}`;
      const a = rows[0];
      if (!a || hashPass(b.password || "", a.salt) !== a.pass_hash) return json(res, 401, { error: "سمية الدخول ولا كلمة السر غلاط" });
      const tk = token(); await sql`INSERT INTO sessions (token, account_id) VALUES (${tk}, ${a.id})`;
      const sd = await sql`SELECT data FROM shop_data WHERE shop_id=${a.shop_id}`;
      const shop = await sql`SELECT name FROM shops WHERE id=${a.shop_id}`;
      let data = sd[0] ? sd[0].data : seedData();
      if (a.role !== "manager") data = stripCosts(data);
      return json(res, 200, { token: tk, role: a.role, isAppOwner: isAppOwner(a), displayName: a.display_name, shopName: shop[0]?.name || "", data });
    }

    if (path === "/track" && req.method === "GET") {
      const tk = url.searchParams.get("t") || "";
      if (tk.length < 24) return json(res, 200, { found: false });
      const rows = await sql`SELECT data FROM shop_data`;
      for (const r of rows) {
        const d = (r.data.dossiers || []).find(x => x.trackToken === tk);
        if (d) return json(res, 200, { found: true, status: d.status, deliveryDate: d.deliveryDate, shopName: r.data.settings?.shopName || "" });
      }
      return json(res, 200, { found: false });
    }

    const me = await auth(sql, req);
    if (!me) return json(res, 401, { error: "خاصك تدخل" });

    if (path === "/data" && req.method === "GET") {
      const sd = await sql`SELECT data FROM shop_data WHERE shop_id=${me.shop_id}`;
      let data = sd[0] ? sd[0].data : seedData();
      if (me.role !== "manager") data = stripCosts(data);
      return json(res, 200, { data, isAppOwner: isAppOwner(me) });
    }
    if (path === "/data" && req.method === "PUT") {
      let data = b.data; if (!data) return json(res, 400, { error: "ما كايناش بيانات" });
      if (me.role !== "manager") {
        const sd = await sql`SELECT data FROM shop_data WHERE shop_id=${me.shop_id}`;
        if (sd[0]) data = preserveCosts(sd[0].data, data);
      }
      await sql`INSERT INTO shop_data (shop_id, data) VALUES (${me.shop_id}, ${JSON.stringify(data)}::jsonb)
                ON CONFLICT (shop_id) DO UPDATE SET data=EXCLUDED.data`;
      return json(res, 200, { ok: true });
    }
    if (path === "/verify-manager-password" && req.method === "POST") {
      // خروج احتياطي من وضع الزبون: كلمة سر مدير نفس المحل فقط
      const mgrs = await sql`SELECT * FROM accounts WHERE shop_id=${me.shop_id} AND role='manager'`;
      const ok = mgrs.some(a => hashPass(b.password || "", a.salt) === a.pass_hash);
      if (!ok) return json(res, 401, { error: "كلمة سر المدير غلاطة" });
      return json(res, 200, { ok: true });
    }
    if (path === "/users" && req.method === "POST") {
      if (me.role !== "manager") return json(res, 403, { error: "غير المدير" });
      const salt = token(16);
      try {
        await sql`INSERT INTO accounts (username, pass_hash, salt, display_name, role, shop_id)
          VALUES (${(b.username || "").trim().toLowerCase()}, ${hashPass(b.password || "", salt)}, ${salt}, ${b.displayName || b.username}, 'user', ${me.shop_id})`;
        return json(res, 200, { ok: true });
      } catch { return json(res, 400, { error: "سمية الدخول مستعملة من قبل" }); }
    }
    if (path === "/team" && req.method === "GET") {
      if (me.role !== "manager") return json(res, 403, { error: "غير مدير المحل" });
      const team = await sql`SELECT id, username, display_name, role FROM accounts WHERE shop_id=${me.shop_id} ORDER BY id`;
      return json(res, 200, { team });
    }
    if (path === "/team/code" && req.method === "POST") {
      // مدير المحل يولد كود دخول لفريقو بوحدو: مربوط بمحلو، دقيقة، مرة وحدة، الجديد يلغي القديم
      if (me.role !== "manager") return json(res, 403, { error: "غير مدير المحل يقدر يصايب كود للفريق" });
      const role = b.role === "manager" ? "manager" : "user";
      const code = "FT-" + token(6).toUpperCase().match(/.{4}/g).join("-");
      await sql`WITH cancelled AS (DELETE FROM team_codes WHERE shop_id=${me.shop_id} AND used_at IS NULL RETURNING id)
        INSERT INTO team_codes (shop_id, role, code_hash, expires_at) VALUES (${me.shop_id}, ${role}, ${hashCode(code)}, now() + interval '60 seconds')`;
      return json(res, 200, { code, role, expiresInSeconds: 60 });
    }
    if (path === "/team/remove" && req.method === "POST") {
      if (me.role !== "manager") return json(res, 403, { error: "غير مدير المحل" });
      await sql`DELETE FROM sessions WHERE account_id IN (SELECT id FROM accounts WHERE id=${b.accountId} AND shop_id=${me.shop_id} AND id<>${me.id} AND COALESCE(is_global_admin,FALSE)=FALSE)`;
      await sql`DELETE FROM accounts WHERE id=${b.accountId} AND shop_id=${me.shop_id} AND id<>${me.id} AND COALESCE(is_global_admin,FALSE)=FALSE`;
      const team = await sql`SELECT id, username, display_name, role FROM accounts WHERE shop_id=${me.shop_id} ORDER BY id`;
      return json(res, 200, { team });
    }
    if (path === "/logout" && req.method === "POST") {
      await sql`DELETE FROM sessions WHERE token=${(req.headers.authorization || "").replace("Bearer ", "")}`;
      return json(res, 200, { ok: true });
    }
    return json(res, 404, { error: "ما لقيناش" });
  } catch (e) { return json(res, 500, { error: "مشكل في الخادم" }); }
};
