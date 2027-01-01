// اختبارات أمان Baron Optic 1.4.1 — قاعدة وهمية، جوج محلات مثال
process.env.OWNER_SECRET = "test-owner-secret";
process.env.OWNER_USERNAME = "reserved-owner";
const assert = require("assert"), crypto = require("crypto"), fs = require("fs");
const T = { shops: [], accounts: [], sessions: [], shop_data: [], activation_codes: [], team_codes: [],
  auth_attempts: [], track_index: [] };
let seq = 1;
const clone = o => JSON.parse(JSON.stringify(o));
async function fakeSql(strings, ...v) {
  const q = strings.join("?").replace(/\s+/g, " ").trim();
  if (/^(CREATE|ALTER)/.test(q)) return [];
  if (q.startsWith("UPDATE sessions SET token=encode") || q.startsWith("DELETE FROM sessions WHERE expires_at") ||
      q.startsWith("DELETE FROM activation_codes a") || q.startsWith("DELETE FROM team_codes a")) return [];
  if (q.startsWith("SELECT locked_until FROM auth_attempts")) {
    const r = T.auth_attempts.find(x => x.key === v[0]); return r ? [{ locked_until: r.locked_until }] : [];
  }
  if (q.startsWith("INSERT INTO auth_attempts")) {
    let r = T.auth_attempts.find(x => x.key === v[0]);
    if (!r) { r = { key: v[0], count: 0, locked_until: null }; T.auth_attempts.push(r); }
    r.count++;
    if (r.count >= v[1]) r.locked_until = new Date(Date.now() + v[2] * 1000);
    return [{ count: r.count, locked_until: r.locked_until }];
  }
  if (q.startsWith("DELETE FROM auth_attempts")) { T.auth_attempts = T.auth_attempts.filter(x => x.key !== v[0]); return []; }
  if (q.startsWith("WITH cancelled") && q.includes("activation_codes")) {
    T.activation_codes = T.activation_codes.filter(c => c.used_at);
    const row = { id: seq++, code_hash: v[0], used_at: null, used_by: null, expires_at: new Date(Date.now() + 900000) };
    T.activation_codes.push(row); return [{ expires_at: row.expires_at }];
  }
  if (q.startsWith("WITH cancelled") && q.includes("team_codes")) {
    T.team_codes = T.team_codes.filter(c => c.used_at || c.shop_id !== v[0]);
    T.team_codes.push({ id: seq++, shop_id: v[1], role: v[2], code_hash: v[3], used_at: null, expires_at: new Date(Date.now() + 900000) });
    return [];
  }
  if (q.startsWith("WITH claimed") && q.includes("activation_codes")) {
    // معاملة التسجيل: [codeHash, shopName, uname, hash, salt, display, dataJson, tokenHash]
    const c = T.activation_codes.find(c => c.code_hash === v[0] && !c.used_at && c.expires_at > new Date());
    if (!c) return [];
    if (T.accounts.some(a => a.username === v[2])) throw new Error("unique");
    c.used_at = new Date();
    const shop = { id: seq++, name: v[1] }; T.shops.push(shop); c.used_by = shop.id;
    const isAdmin = !T.accounts.some(a => a.is_global_admin);
    const acc = { id: seq++, username: v[2], pass_hash: v[3], salt: v[4], display_name: v[5],
      role: "manager", shop_id: shop.id, is_global_admin: isAdmin };
    T.accounts.push(acc);
    T.shop_data.push({ shop_id: shop.id, data: JSON.parse(v[6]), version: 1 });
    T.sessions.push({ token: v[7], account_id: acc.id, expires_at: new Date(Date.now() + 2592000000) });
    return [{ id: acc.id, is_global_admin: isAdmin, shop_id: shop.id }];
  }
  if (q.startsWith("WITH claimed") && q.includes("team_codes")) {
    // [codeHash, uname, hash, salt, display, tokenHash]
    const c = T.team_codes.find(c => c.code_hash === v[0] && !c.used_at && c.expires_at > new Date());
    if (!c) return [];
    if (T.accounts.some(a => a.username === v[1])) throw new Error("unique");
    c.used_at = new Date();
    const acc = { id: seq++, username: v[1], pass_hash: v[2], salt: v[3], display_name: v[4],
      role: c.role || "user", shop_id: c.shop_id, is_global_admin: false };
    T.accounts.push(acc); c.used_by = acc.id;
    T.sessions.push({ token: v[5], account_id: acc.id, expires_at: new Date(Date.now() + 2592000000) });
    return [{ id: acc.id, role: acc.role, shop_id: acc.shop_id }];
  }
  if (q.startsWith("SELECT id FROM accounts")) return T.accounts.filter(a => a.username === v[0]).map(a => ({ id: a.id }));
  if (q.startsWith("INSERT INTO accounts")) {
    if (T.accounts.some(a => a.username === v[0])) throw new Error("unique");
    const a = { id: seq++, username: v[0], pass_hash: v[1], salt: v[2], display_name: v[3],
      role: "user", shop_id: v[4], is_global_admin: false };
    T.accounts.push(a); return [{ id: a.id }];
  }
  if (q.startsWith("INSERT INTO sessions")) {
    T.sessions.push({ token: v[0], account_id: v[1], expires_at: new Date(Date.now() + 2592000000) }); return [];
  }
  if (q.startsWith("SELECT a.* FROM sessions")) {
    const s = T.sessions.find(s => s.token === v[0] && (!s.expires_at || s.expires_at > new Date()));
    if (!s) return [];
    const a = T.accounts.find(a => a.id === s.account_id); return a ? [clone(a)] : [];
  }
  if (q.startsWith("SELECT data, version FROM shop_data")) return clone(T.shop_data.filter(d => d.shop_id === v[0]));
  if (q === "SELECT shop_id, data FROM shop_data") return clone(T.shop_data);
  if (q.startsWith("UPDATE shop_data SET data=") && q.includes("version=version+1")) {
    const ex = T.shop_data.find(d => d.shop_id === v[1] && d.version === v[2]);
    if (!ex) return []; ex.data = JSON.parse(v[0]); ex.version++; return [{ version: ex.version }];
  }
  if (q.startsWith("UPDATE shop_data SET data=")) {
    const ex = T.shop_data.find(d => d.shop_id === v[1]);
    if (ex) ex.data = JSON.parse(v[0]); return [];
  }
  if (q.startsWith("INSERT INTO shop_data")) {
    if (T.shop_data.some(d => d.shop_id === v[0])) return [];
    T.shop_data.push({ shop_id: v[0], data: JSON.parse(v[1]), version: 1 }); return [{ version: 1 }];
  }
  if (q.startsWith("DELETE FROM track_index")) { T.track_index = T.track_index.filter(x => x.shop_id !== v[0]); return []; }
  if (q.startsWith("INSERT INTO track_index")) {
    for (const x of JSON.parse(v[1])) if (!T.track_index.some(y => y.token_hash === x.h))
      T.track_index.push({ token_hash: x.h, shop_id: v[0], dossier_id: x.d, status: x.s, delivery_date: x.dd, shop_name: x.sn });
    return [];
  }
  if (q.startsWith("SELECT status, delivery_date, shop_name FROM track_index"))
    return clone(T.track_index.filter(x => x.token_hash === v[0]));
  if (q.startsWith("SELECT name FROM shops")) return T.shops.filter(s => s.id === v[0]).map(s => ({ name: s.name }));
  if (q.startsWith("SELECT * FROM accounts WHERE username")) return clone(T.accounts.filter(a => a.username === v[0]));
  if (q.startsWith("SELECT * FROM accounts WHERE shop_id")) return clone(T.accounts.filter(a => a.shop_id === v[0] && a.role === "manager"));
  if (q.startsWith("SELECT id, username")) return T.accounts.filter(a => a.shop_id === v[0])
    .map(a => ({ id: a.id, username: a.username, display_name: a.display_name, role: a.role }));
  if (q.startsWith("UPDATE accounts SET role=")) {
    const a = T.accounts.find(a => a.id === v[1] && a.shop_id === v[2] && a.id !== v[3] && !a.is_global_admin);
    if (!a) return []; a.role = v[0]; return [{ id: a.id, role: a.role }];
  }
  if (q.startsWith("DELETE FROM sessions WHERE account_id")) {
    const ids = T.accounts.filter(a => a.id === v[0] && a.shop_id === v[1] && a.id !== v[2] && !a.is_global_admin).map(a => a.id);
    T.sessions = T.sessions.filter(s => !ids.includes(s.account_id)); return [];
  }
  if (q.startsWith("DELETE FROM accounts")) {
    T.accounts = T.accounts.filter(a => !(a.id === v[0] && a.shop_id === v[1] && a.id !== v[2] && !a.is_global_admin)); return [];
  }
  if (q.startsWith("DELETE FROM sessions")) { T.sessions = T.sessions.filter(s => s.token !== v[0]); return []; }
  throw new Error("fakeSql ما عرفش: " + q);
}
const handler = require("../api/index.js");
handler._setDbForTests(fakeSql);
async function call(method, path, body, headers = {}) {
  const req = { method, url: path, headers: { "x-forwarded-for": "10.0.0.1", ...headers }, body };
  const res = { statusCode: 0, headers: {}, setHeader(k, val) { this.headers[k] = val; }, end(s) { this.out = s; } };
  await handler(req, res);
  return { code: res.statusCode, headers: res.headers, json: res.out ? JSON.parse(res.out) : {} };
}
const auth = t => ({ authorization: "Bearer " + t });
const rx = () => ({ OD: { far: { sph: "-2.50", cyl: "-0.75", axis: "180" }, mid: { sph: "", cyl: "", axis: "" }, near: { sph: "", cyl: "", axis: "" } },
  OG: { far: { sph: "-2.25", cyl: "", axis: "" }, mid: { sph: "", cyl: "", axis: "" }, near: { sph: "", cyl: "", axis: "" } },
  addition: "", pdOD: "31", pdOG: "31", height: "" });

(async () => {
  let n = 0; const ok = (c, m) => { assert(c, m); n++; console.log("✓", m); };
  // كود التفعيل 15 دقيقة + كلمة سر قصيرة وسمية محجوزة مرفوضين قبل استهلاك الكود
  let r = await call("POST", "/api/owner/codes", {}, { "x-owner-secret": "test-owner-secret" });
  ok(r.code === 200 && r.json.expiresInSeconds === 900, "كود التفعيل 900 ثانية");
  ok((r.headers["Content-Security-Policy"] || "").includes("frame-ancestors 'none'"), "CSP وترويسات أمان في الرد");
  const codeOld = r.json.code;
  r = await call("POST", "/api/owner/codes", {}, { "x-owner-secret": "test-owner-secret" });
  const codeA = r.json.code;
  r = await call("POST", "/api/signup", { shopName: "محل أ", username: "shopa", password: "secret123", activationCode: codeOld });
  ok(r.code === 400, "الكود القديم تلغى");
  r = await call("POST", "/api/signup", { shopName: "محل أ", username: "reserved-owner", password: "secret123", activationCode: codeA });
  ok(r.code === 400, "سمية OWNER_USERNAME محجوزة ما تتسرقش");
  r = await call("POST", "/api/signup", { shopName: "محل أ", username: "shopa", password: "short", activationCode: codeA });
  ok(r.code === 400, "كلمة سر أقل من 8 مرفوضة والكود ما تستعملش");
  r = await call("POST", "/api/signup", { shopName: "محل مثال أ", username: "shopa", password: "secret123", activationCode: codeA });
  ok(r.code === 200 && r.json.data.clients.length === 0 && r.json.data.products.length === 0 &&
     r.json.data.dossiers.length === 0, "محل حقيقي جديد خاوي بلا بيانات مثال");
  const mgrA = r.json.token; let verA = r.json.dataVersion;
  ok(T.sessions.every(s => s.token !== mgrA && /^[a-f0-9]{64}$/.test(s.token)), "توكن الجلسة مهاشي في القاعدة");
  r = await call("POST", "/api/signup", { shopName: "محل ج", username: "shopc", password: "secret123", activationCode: codeA });
  ok(r.code === 400, "الكود مرة وحدة");
  // سباق كود + محل ثاني
  r = await call("POST", "/api/owner/codes", {}, { "x-owner-secret": "test-owner-secret" });
  const race = await Promise.all([
    call("POST", "/api/signup", { shopName: "محل مثال ب", username: "shopb", password: "secret123", activationCode: r.json.code }),
    call("POST", "/api/signup", { shopName: "محل ب2", username: "shopb2", password: "secret123", activationCode: r.json.code }),
  ]);
  ok(race.filter(x => x.code === 200).length === 1, "سباق الكود: غير محل واحد");
  const mgrB = race.find(x => x.code === 200).json.token;
  // المدير أ يعمر بيانات حقيقية الشكل
  r = await call("GET", "/api/data", null, auth(mgrA));
  const dataA = r.json.data; verA = r.json.dataVersion;
  dataA.settings = { shopName: "محل مثال أ", city: "الرباط", phone: "0600", clientModeCode: "exit42", clientModeCodeSet: true };
  dataA.clients = [{ id: "ca", name: "زبون أ مثال", phone: "0600000011", mutuelle: "CNSS", lastVisit: "2027-01-01" }];
  dataA.products = [{ id: "pa", name: "كادر مثال", cat: "كوادر", price: 500, cost: 200, qty: 3, alertAt: 1, image: "" }];
  dataA.dossiers = [{ id: "da", number: "BO-2027-1001", clientId: "ca", doctor: "د مثال", deliveryDate: "2027-01-05",
    vision: "بعيد", status: "ready", rx: rx(),
    items: [{ productId: "pa", name: "كادر مثال", price: 500, cost: 200, qty: 1 }],
    total: 500, paid: 200, trackToken: "a".repeat(32), createdAt: "2027-01-01" }];
  dataA.seq = 1002;
  r = await call("PUT", "/api/data", { data: dataA, baseVersion: verA }, auth(mgrA));
  ok(r.code === 200, "حفظ المدير بالنسخة الصحيحة"); verA = r.json.dataVersion;
  r = await call("PUT", "/api/data", { data: dataA, baseVersion: verA - 1 }, auth(mgrA));
  ok(r.code === 409, "قفل تفاؤلي: نسخة قديمة 409");
  r = await call("GET", "/api/data", null, auth(mgrA));
  ok(!JSON.stringify(r.json.data).includes("exit42") && !JSON.stringify(r.json.data).includes("clientModeCodeHash"),
    "كود وضع الزبون ما كيتصيفطش للواجهة");
  ok(r.json.data.settings.clientModeCodeSet === true, "غير علامة وجود الكود كتبان");
  // عزل محلين
  r = await call("GET", "/api/data?shop_id=1", null, auth(mgrB));
  ok(!JSON.stringify(r.json.data).includes("زبون أ"), "مدير ب ما كيشوفش أ ولو زور shop_id");
  r = await call("PUT", "/api/data", { data: dataA, baseVersion: 1, shop_id: 1 }, auth(mgrB));
  r = await call("GET", "/api/data", null, auth(mgrA));
  ok(JSON.stringify(r.json.data).includes("زبون أ"), "كتابة ب ما قاستش بيانات أ");
  // مستخدم عادي
  r = await call("POST", "/api/users", { username: "usera", password: "secret123" }, auth(mgrA));
  ok(r.code === 200, "المدير زاد مستخدم");
  r = await call("POST", "/api/login", { username: "usera", password: "secret123" });
  const userA = r.json.token;
  ok(r.json.data.products.every(p => p.cost === 0), "الكلفة محجوبة على المستخدم في السيرفر");
  for (const [m, p, b] of [["GET", "/api/team", null], ["POST", "/api/team/code", {}],
      ["POST", "/api/users", { username: "x1", password: "secret123" }], ["GET", "/api/backup", null],
      ["POST", "/api/backup/restore", { data: dataA, confirmation: "استرجاع" }],
      ["POST", "/api/data/purge-demo", { confirmation: "مسح المثال" }], ["POST", "/api/owner/codes", {}]]) {
    r = await call(m, p, b, auth(userA));
    ok(r.code === 403, `المستخدم ممنوع في السيرفر: ${m} ${p}`);
  }
  // محاولات مسح/أثمنة/وصفة/إعدادات/كلفة من API مباشرة
  const attempts = [
    ["مسح كلشي", d => { d.clients = []; d.products = []; d.dossiers = []; }],
    ["تبديل الثمن", d => { d.products[0].price = 1; d.dossiers[0].items[0].price = 1; d.dossiers[0].total = 1; d.dossiers[0].paid = 0; }],
    ["تبديل الوصفة", d => { d.dossiers[0].rx.OD.far.sph = "-9.00"; }],
    ["تبديل الإعدادات/الكود", d => { d.settings.shopName = "مخترق"; d.settings.clientModeCode = "hack42"; }],
    ["اختراع كلفة", d => { d.products[0].cost = 999; }],
    ["منتج جديد بثمن", d => { d.products.push({ id: "px", name: "جديد", cat: "كوادر", price: 1, cost: 0, qty: 1, alertAt: 1, image: "" }); }],
    ["شكل خاطئ", d => { d.products = "x"; }],
    ["صورة XSS", d => { d.products[0].image = 'x" onerror="alert(1)'; }],
  ];
  for (const [label, mutate] of attempts) {
    r = await call("GET", "/api/data", null, auth(mgrA));
    const tamper = clone(r.json.data); mutate(tamper);
    const w = await call("PUT", "/api/data", { data: tamper, baseVersion: r.json.dataVersion }, auth(userA));
    ok(w.code === 400 || w.code === 403, "المستخدم ما يقدرش: " + label + " (" + w.code + ")");
  }
  r = await call("GET", "/api/data", null, auth(mgrA));
  ok(r.json.data.products[0].price === 500 && r.json.data.dossiers[0].rx.OD.far.sph === "-2.50",
    "البيانات الأصلية ما تبدلاتش بعد المحاولات");
  // كاتالوغ مصفى + خروج بالكود من السيرفر
  r = await call("GET", "/api/catalogue", null, auth(userA));
  ok(r.json.catalogue.products.length === 1 && !("clients" in r.json.catalogue) &&
     !JSON.stringify(r.json).includes("cost") && !JSON.stringify(r.json).includes("زبون"),
    "الكاتالوغ مصفى في السيرفر بلا زبناء/كلفة");
  r = await call("POST", "/api/client-mode/exit", { code: "wrong" }, auth(userA));
  ok(r.code === 401, "كود خروج غلط مرفوض في السيرفر");
  r = await call("POST", "/api/client-mode/exit", { code: "exit42" }, auth(userA));
  ok(r.code === 200, "كود خروج صحيح مقبول في السيرفر");
  // نسخ احتياطي مدير + استرجاع بتأكيد وتحقق عميق
  r = await call("GET", "/api/backup", null, auth(mgrA));
  ok(r.code === 200 && r.json.data.clients.length === 1, "المدير صدر نسخة من السيرفر");
  const backup = r.json;
  r = await call("POST", "/api/backup/restore", { data: backup.data, confirmation: "نعم" }, auth(mgrA));
  ok(r.code === 400, "استرجاع بلا كلمة «استرجاع» مرفوض");
  const bad = clone(backup.data); bad.dossiers[0].rx.OD.far.axis = "999";
  r = await call("POST", "/api/backup/restore", { data: bad, confirmation: "استرجاع" }, auth(mgrA));
  ok(r.code === 400, "استرجاع بوصفة خاطئة مرفوض بالتحقق العميق");
  r = await call("POST", "/api/backup/restore", { data: backup.data, confirmation: "استرجاع" }, auth(mgrA));
  ok(r.code === 200, "استرجاع صحيح بالتأكيد نجح");
  // QR مفهرس: الحالة فقط
  ok(T.track_index.length >= 1, "توكن QR مفهرس في track_index");
  r = await call("GET", "/api/track?t=" + "a".repeat(32), null, {});
  ok(r.json.found && r.json.status === "ready" && !JSON.stringify(r.json).includes("sph"), "QR حالة فقط");
  // قفل الدخول بعد 5 غلطات
  for (let i = 0; i < 5; i++) await call("POST", "/api/login", { username: "usera", password: "wrong-pass" });
  r = await call("POST", "/api/login", { username: "usera", password: "secret123" });
  ok(r.code === 429, "قفل الدخول بعد 5 محاولات حتى بالصحيحة");
  // كود فريق 15 دقيقة مرة وحدة
  r = await call("POST", "/api/team/code", { role: "user" }, auth(mgrA));
  ok(r.code === 200 && r.json.expiresInSeconds === 900, "كود الفريق 15 دقيقة");
  const tc = r.json.code;
  r = await call("POST", "/api/join-team", { username: "teama", password: "secret123", teamCode: tc });
  ok(r.code === 200 && JSON.stringify(r.json.data).includes("زبون أ"), "عضو الفريق دخل لمحل مديرو");
  const teamToken = r.json.token;
  r = await call("POST", "/api/join-team", { username: "teama2", password: "secret123", teamCode: tc });
  ok(r.code === 400, "كود الفريق مرة وحدة");
  // REGRESSION دائمة قبل النشر: مستخدم عادي في API مباشرة + انتهاء الجلسة في الحين
  r = await call("GET", "/api/data", null, auth(mgrA));
  const wipe = clone(r.json.data); wipe.clients = []; wipe.products = []; wipe.dossiers = [];
  let w = await call("PUT", "/api/data", { data: wipe, baseVersion: r.json.dataVersion }, auth(teamToken));
  ok(w.code === 403, "REGRESSION: normal user direct API wipe rejected");
  w = await call("GET", "/api/backup", null, auth(teamToken));
  ok(w.code === 403, "REGRESSION: normal user direct API export rejected");
  w = await call("POST", "/api/backup/restore", { data: wipe, confirmation: "استرجاع" }, auth(teamToken));
  ok(w.code === 403, "REGRESSION: normal user direct API restore rejected");
  // تبديل الصلاحية: الجلسة القديمة تسالي في الحين
  await call("POST", "/api/users", { username: "roleuser", password: "secret123" }, auth(mgrA));
  r = await call("POST", "/api/login", { username: "roleuser", password: "secret123" });
  const roleToken = r.json.token;
  r = await call("GET", "/api/team", null, auth(mgrA));
  const roleId = r.json.team.find(m => m.username === "roleuser").id;
  const teamId = r.json.team.find(m => m.username === "teama").id;
  w = await call("POST", "/api/team/role", { accountId: roleId, role: "manager" }, auth(teamToken));
  ok(w.code === 403, "REGRESSION: normal user cannot change permissions");
  r = await call("POST", "/api/team/role", { accountId: roleId, role: "manager" }, auth(mgrA));
  ok(r.code === 200, "المدير بدل صفة العضو");
  r = await call("GET", "/api/data", null, auth(roleToken));
  ok(r.code === 401, "REGRESSION: session ends immediately on permission change");
  r = await call("POST", "/api/login", { username: "roleuser", password: "secret123" });
  ok(r.code === 200 && r.json.role === "manager", "الدخول الجديد بالصفة الجديدة");
  // الحذف: الجلسة تسالي في الحين
  r = await call("POST", "/api/team/remove", { accountId: teamId }, auth(mgrA));
  ok(r.code === 200, "المدير حذف العضو");
  r = await call("GET", "/api/data", null, auth(teamToken));
  ok(r.code === 401, "REGRESSION: session ends immediately on removal");
  // XSS ساكن في الواجهة + CORS
  const app = fs.readFileSync(__dirname + "/../public/app.js", "utf8");
  ok(app.includes("safeImg(p.image)") && app.includes("jsArg(c)") && !app.includes('src="${p.image}"'),
    "صورة/صنف/معرفات مهربة في الواجهة");
  r = await call("GET", "/api/data", null, { ...auth(mgrA), origin: "https://evil.example" });
  ok(!r.headers["Access-Control-Allow-Origin"], "CORS ما كيعكسش أصل غريب");
  console.log(`\nsecurity-tests: ${n}/${n} ناجحة`);
})().catch(e => { console.error("✗", e.stack); process.exit(1); });
