// فحوص الديزاين 1.4 — كوبي صورة المالك، بلا ما نقيسو الوصفات/QR/الكود
const fs = require("fs"), assert = require("assert");
const app = fs.readFileSync(__dirname + "/../public/app.js", "utf8");
const css = fs.readFileSync(__dirname + "/../public/style.css", "utf8");
const ver = JSON.parse(fs.readFileSync(__dirname + "/../public/version.json", "utf8"));
const pkg = JSON.parse(fs.readFileSync(__dirname + "/../package.json", "utf8"));
let n = 0; const t = (name, fn) => { fn(); n++; console.log("ok -", name); };
t("headline picture", () => assert(app.includes("شنو عندك") && app.includes("اليوم؟") && app.includes("كلشي واجد باش تبدا نهارك في المحل")));
t("3 cards labels", () => ["طلبات واجدة","قياسات اليوم","نظارات فالطريق"].forEach(x => assert(app.includes(x), x)));
t("services rows", () => ["الطلبات والقياسات","الزبناء والملفات","الستوك والماركات","الخدمات","شوف الكل"].forEach(x => assert(app.includes(x), x)));
t("gold CTA", () => assert(app.includes("زيد طلب جديد") && app.includes("cta-gold")));
t("bottom nav 5", () => ["الرئيسية","الطلبات","القياسات","الزبناء","المزيد"].forEach(x => assert(app.includes(x), x)));
t("colours black violet gold", () => assert(css.includes("#07060d") && css.includes("--violet") && css.includes("--gold")));
t("no emoji in app.js", () => assert(!/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(app)));
t("fake only demo strip", () => assert(app.includes("عينة — بيانات مثال") && app.includes("S.demo ?")));
t("demo numbers 7/12/5 seed", () => assert(app.includes("enrichDemo") && app.includes("i < 6")));
t("prescription gate untouched text", () => assert(app.includes("ما كيحسب حتى قياس") || app.includes("validateRx")));
t("activation 15 minutes text", () => assert(app.includes("الكود صالح 15 دقيقة") && !app.includes("دقيقة وحدة")));
t("version bumped", () => assert(ver.versionName >= "1.4.1"));
t("versionCode 5", () => assert.strictEqual(ver.versionCode, 5));
t("icons exist", () => ["icon-192.png","icon-512.png","logo.png"].forEach(f => assert(fs.existsSync(__dirname + "/../public/" + f), f)));
t("no delivery card faked", () => assert(!app.includes("توصيل سريع")));
console.log(n + "/" + n + " design tests passed");
// desktop 1.4.2
t("desktop breakpoint sidebar", () => assert(css.includes("@media (min-width:1024px)") && css.includes(".side-brand") && app.includes("side-brand")));
t("desktop wide tables", () => assert(app.includes("desk-table") && css.includes(".desk-table") && css.includes(".mob-card{display:none}")));
t("desktop dashboard grid", () => assert(css.includes("grid-template-columns:repeat(4,1fr)")));
t("version 1.4.6", () => { assert.strictEqual(ver.versionName, "1.4.6"); assert.strictEqual(pkg.version, "1.4.6"); });
// desktop 1.4.3 copy-picture BARON OPTIC
t("desktop sidebar left nav", () => ["Tableau de bord","Commandes","Ordonnances","Montures","Atelier","Paramètres","Nouvelle collection"].forEach(x=>assert(app.includes(x),x)));
t("desktop top greeting search cta", () => ["Bonjour,","Rechercher un client, une commande, une monture","Nouvelle vente"].forEach(x=>assert(app.includes(x),x)));
t("desktop 4 stat cards", () => ["Ventes aujourd'hui","Commandes en cours","Stock montures","Verres à commander"].forEach(x=>assert(app.includes(x),x)));
t("desktop chart real or empty", () => assert(app.includes("Revenu des ventes") && app.includes("Aucune vente sur les 7 derniers jours")));
t("desktop alertes atelier", () => ["Alertes","Lunettes prêtes","Statut Atelier","Prêt à remettre"].forEach(x=>assert(app.includes(x),x)));
t("desktop ordonnances catalogue", () => ["Ordonnances clients récentes","OD Sph. Cyl. Axe","Catalogue montures"].forEach(x=>assert(app.includes(x),x)));
t("desktop hidden on mobile", () => assert(css.includes(".desk-home{display:none}") && css.includes(".mob-home{display:none}")));
t("no mockup fake numbers", () => assert(!app.includes("18 450") && !app.includes("Yasmine El Fassi")));
console.log("desktop tests ok");
