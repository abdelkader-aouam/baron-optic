// اختبارات قاعدة الديمو 1.4.6 — كل زر/أيقونة في العينة خدام ببيانات مثال محلية
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../public/app.js", "utf8");
const css = fs.readFileSync(__dirname + "/../public/style.css", "utf8");
const ver = JSON.parse(fs.readFileSync(__dirname + "/../public/version.json", "utf8"));
const pkg = JSON.parse(fs.readFileSync(__dirname + "/../package.json", "utf8"));
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };

t("version 1.4.6 both files, versionCode stays 5 (APK loads live site)", () => {
  assert.strictEqual(ver.versionName, "1.4.6");
  assert.strictEqual(pkg.version, "1.4.6");
  assert.strictEqual(ver.versionCode, 5);
});
t("no dead button: every <button> has onclick", () => {
  const buttons = app.match(/<button[^>]*>/g) || [];
  assert(buttons.length > 40);
  buttons.forEach(b => assert(b.includes("onclick"), b));
});
t("no display-only fob-off text", () => {
  assert(!app.includes("غير للعرض") && !app.includes("للعرض فقط"));
});
t("demo team visible: fake members, add user, team code, simulate join", () => {
  ["سارة المستخدمة (مثال)", "simulateTeamJoin", "جرّب دخول العضو بهاد الكود (مثال)"].forEach(x => assert(app.includes(x), x));
  assert(app.includes("${isMgr() ? `<h2>زيد مستخدم للمحل"));
  assert(!app.includes("isMgr() && !S.demo"));
});
t("demo never calls real API for team/owner/add-user", () => {
  assert(app.includes("if (S.demo) { ensureDemoShape(D); team = D.team; }"));
  assert(app.includes("async function makeTeamCode() {\n  if (S.demo)"));
  assert(app.includes("async function makeActivationCode() {\n  if (S.demo)"));
  assert(app.includes("async function addUser() {\n  if (S.demo)"));
});
t("owner activation card works in demo with fake code + simulate", () => {
  assert(app.includes("if (!S.isAppOwner && !S.demo) return"));
  assert(app.includes("simulateActivation") && app.includes("جرّب الكود: صايب محل مثال"));
});
t("demo WhatsApp is a local preview, never wa.me", () => {
  assert(app.includes("معاينة واتساب (مثال)"));
  assert(app.includes("return S.demo\n    ? `<button"));
});
t("demo client mode has local code flow + fallback, no lockout", () => {
  assert(app.includes("كلمة سر المدير هي: demo"));
  assert(app.includes("go(clientMode ? 'catalog' : 'home')"));
});
t("product cards open a detail view; client mode hides cost/edit", () => {
  assert(app.includes("function vProductView"));
  assert(app.includes("go('product-view'"));
  assert(app.includes("!clientMode && isMgr()"));
  assert(app.includes("newOrderWithProduct"));
});
t("desktop sidebar entries go to distinct filtered places", () => {
  ["goDesk", '"Montures"', '"Verres"', '"Atelier"', '"Comptabilité"', '"Paramètres"'].forEach(x => assert(app.includes(x), x));
  assert(app.includes('catFilter = "كوادر"') && app.includes('catFilter = "زجاج"'));
  assert(app.includes('go("settings")'));
});
t("demo saves stay local and are marked fake", () => {
  assert(app.includes('localStorage.setItem("bo_demo_data_v2"'));
  assert((app.match(/data\.isDemo = true/g) || []).length >= 3);
  assert(app.includes("demo: true, exportedAt"));
  assert(app.includes("العينة كتسترجع غير نسخ المثال"));
});
t("demo reset + clickable strip/stats/hero/warn/months", () => {
  ["resetDemo", "رجّع بيانات المثال كيف كانت", "button.demo-strip", "button.hero", "button.warn",
   "button.dstat", "button.stage", ".month-row"].forEach(x => assert(app.includes(x) || css.includes(x), x));
});
t("Cmd/Ctrl+K search hint is wired", () => assert(app.includes('e.key.toLowerCase() === "k"')));
console.log(n + "/" + n + " demo tests passed");
