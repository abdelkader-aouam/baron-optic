// Baron Optic — واجهة كاملة. الديزاين: كحل وبنفسجي خفيف وذهبي، بحال صورة المالك.
// البيانات: الخادم (كل محل معزول) إلا كان منشور، ولا وضع تجريبي محلي ببيانات مثال.
const API_BASE = location.protocol.startsWith("http") ? "" : "https://baron-optic.vercel.app";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const jsArg = v => encodeURIComponent(String(v ?? "")).replace(/'/g, "%27");
const safeImg = v => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(v || "") ? v : "";
const money = n => (Math.round(+n || 0)).toLocaleString("fr-FR").replace(/,/g, " ") + " د.م.";
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const today = () => new Date().toISOString().slice(0, 10);
const STATUS = { progress: ["قيد الإنجاز", "b-progress"], ready: ["جاهز", "b-ready"], delivered: ["مسلّم", "b-delivered"] };
const ICONS = {
  home: '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M9 22V12h6v10"/>',
  folder: '<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.2 3.4-5 6.5-5s5.7 1.8 6.5 5"/><circle cx="17.5" cy="9" r="2.5"/><path d="M16 15.2c2.6.3 4.7 1.9 5.4 4.8"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  box: '<path d="M21 8 12 3 3 8v8l9 5 9-5z"/><path d="M3 8l9 5 9-5M12 13v8"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  glasses: '<circle cx="6.5" cy="15" r="3.5"/><circle cx="17.5" cy="15" r="3.5"/><path d="M10 15c.6-1.4 3.4-1.4 4 0M3 15 2 8M21 15l1-7"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  bell: '<path d="M6 9a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6"/><path d="M10 20a2.2 2.2 0 0 0 4 0"/>',
  eye: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  truck: '<path d="M2.5 6h12v11h-12z"/><path d="M14.5 10h4l3 3.5V17h-7"/><circle cx="6.5" cy="18.5" r="1.8"/><circle cx="17.5" cy="18.5" r="1.8"/>',
  clip: '<rect x="6" y="4" width="12" height="17" rx="2"/><path d="M9.5 4.5a2.5 2.5 0 0 1 5 0"/><path d="m9.5 13.5 2 2 3.5-4"/>',
  chev: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
  dots: '<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>',
  pin: '<path d="M12 21.5S5 15.8 5 10a7 7 0 0 1 14 0c0 5.8-7 11.5-7 11.5z"/><circle cx="12" cy="10" r="2.6"/>',
  cal: '<rect x="3.5" y="5" width="17" height="16" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n] || ""}</svg>`;

let S = { // session
  token: localStorage.getItem("bo_token") || "", role: localStorage.getItem("bo_role") || "",
  name: localStorage.getItem("bo_name") || "", demo: localStorage.getItem("bo_demo") === "1",
  isAppOwner: localStorage.getItem("bo_owner") === "1",
};
let D = null; // shop data
let dataVersion = 0;
let view = "home", param = null, catFilter = "الكل", clientMode = false, searchQ = "";
let dossierMode = "", dossierStatus = "", dossierMonth = "", pendingProductId = "";

function seedDemo() {
  const t = today();
  const tok = () => Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, "0")).join("");
  return {
    settings: { shopName: "Optique Ennour (مثال)", city: "محل العيون (مثال)", phone: "0600000000", clientModeCode: "", clientModeCodeSet: false },
    team: [
      { id: "t1", display_name: "المدير (مثال)", username: "manager-demo", role: "manager", isDemo: true },
      { id: "t2", display_name: "سارة المستخدمة (مثال)", username: "sara-demo", role: "user", isDemo: true },
    ],
    clients: [
      { id: "c1", name: "كريم العلمي (مثال)", phone: "0600000000", mutuelle: "CNSS", lastVisit: t, isDemo: true },
      { id: "c2", name: "سلمى بناني (مثال)", phone: "0600000001", mutuelle: "CNOPS", lastVisit: t, isDemo: true },
      { id: "c3", name: "يوسف الرامي (مثال)", phone: "0600000002", mutuelle: "بلا تأمين", lastVisit: t, isDemo: true },
    ],
    products: [
      { id: "p1", name: "كادر ذهبي رقيق (مثال)", cat: "كوادر", price: 690, cost: 300, qty: 5, alertAt: 2, image: "", isDemo: true },
      { id: "p2", name: "كادر أسود كلاسيك (مثال)", cat: "كوادر", price: 450, cost: 200, qty: 0, alertAt: 2, image: "", isDemo: true },
      { id: "p3", name: "زجاج مضاد للضوء الأزرق (مثال)", cat: "زجاج", price: 350, cost: 150, qty: 12, alertAt: 3, image: "", isDemo: true },
      { id: "p4", name: "زجاج بروغريسيف (مثال)", cat: "زجاج", price: 1200, cost: 600, qty: 4, alertAt: 2, image: "", isDemo: true },
      { id: "p5", name: "عدسات لاصقة شهرية (مثال)", cat: "عدسات لاصقة", price: 280, cost: 140, qty: 8, alertAt: 3, image: "", isDemo: true },
    ],
    dossiers: [
      { id: "d1", number: "BO-2026-1001", clientId: "c1", doctor: "د. مثال", deliveryDate: t, vision: "بعيد وقريب",
        rx: { OD: { far: { sph: "-12.75", cyl: "-2.25", axis: "180" }, mid: { sph: "", cyl: "", axis: "" }, near: { sph: "-10.75", cyl: "-2.25", axis: "180" } },
              OG: { far: { sph: "-11.50", cyl: "-1.75", axis: "175" }, mid: { sph: "", cyl: "", axis: "" }, near: { sph: "-9.50", cyl: "-1.75", axis: "175" } },
              addition: "+2.00", pdOD: "31", pdOG: "31", height: "18" },
        items: [{ productId: "p1", name: "كادر ذهبي رقيق (مثال)", price: 690, cost: 300, qty: 1 },
                { productId: "p3", name: "زجاج مضاد للضوء الأزرق (مثال)", price: 350, cost: 150, qty: 1 }],
        total: 1040, paid: 500, status: "ready", trackToken: tok(), createdAt: t, isDemo: true },
      { id: "d2", number: "BO-2026-1002", clientId: "c2", doctor: "د. مثال", deliveryDate: t, vision: "بعيد",
        rx: { OD: { far: { sph: "-1.50", cyl: "", axis: "" }, mid: { sph: "", cyl: "", axis: "" }, near: { sph: "", cyl: "", axis: "" } },
              OG: { far: { sph: "-1.75", cyl: "-0.25", axis: "90" }, mid: { sph: "", cyl: "", axis: "" }, near: { sph: "", cyl: "", axis: "" } },
              addition: "", pdOD: "32", pdOG: "32", height: "" },
        items: [{ productId: "p3", name: "زجاج مضاد للضوء الأزرق (مثال)", price: 350, cost: 150, qty: 1 }],
        total: 350, paid: 350, status: "progress", trackToken: tok(), createdAt: t, isDemo: true },
    ],
    seq: 1013,
  };
}
function ensureDemoShape(d) {
  if (!d || typeof d !== "object") return seedDemo();
  d.settings = d.settings || { shopName: "Optique Ennour (مثال)", city: "محل العيون (مثال)", phone: "0600000000" };
  if (d.settings.shopName === "Optique Ennour") d.settings.shopName = "Optique Ennour (مثال)";
  if (!d.settings.phone) d.settings.phone = "0600000000";
  ["clients", "products", "dossiers"].forEach(k => { if (!Array.isArray(d[k])) d[k] = []; });
  if (!Array.isArray(d.team) || !d.team.length) d.team = [
    { id: "t1", display_name: "المدير (مثال)", username: "manager-demo", role: "manager", isDemo: true },
    { id: "t2", display_name: "سارة المستخدمة (مثال)", username: "sara-demo", role: "user", isDemo: true }];
  if (!d.seq) d.seq = 1013;
  return d;
}
function enrichDemo(d) {
  // عينة عامرة بحال الصورة: 7 طلبات واجدة، 5 فالطريق، 12 قياس اليوم — كلشي مثال
  d = ensureDemoShape(d);
  if (d.dossiers.length >= 12) return d;
  const t = today();
  const names = ["خديجة العلوي", "عمر بنسالم", "مريم الإدريسي", "سفيان التازي", "هبة الوزاني",
    "أمين الحلوي", "نادية الشرقاوي", "رضوان الفاسي", "ليلى بنعمر", "طارق السقاط"];
  names.forEach((n, i) => d.clients.push({ id: "cx" + i, name: n + " (مثال)", phone: "060000001" + i, mutuelle: "CNSS", lastVisit: t, isDemo: true }));
  const rx0 = { OD: { far: { sph: "-2.00", cyl: "", axis: "" }, mid: { sph: "", cyl: "", axis: "" }, near: { sph: "", cyl: "", axis: "" } },
    OG: { far: { sph: "-2.25", cyl: "", axis: "" }, mid: { sph: "", cyl: "", axis: "" }, near: { sph: "", cyl: "", axis: "" } },
    addition: "", pdOD: "31", pdOG: "31", height: "" };
  for (let i = 0; i < 10; i++) {
    const ready = i < 6; // مع d1 الواجد = 7 واجدين، والباقي مع d2 = 5 فالطريق
    d.dossiers.push({ id: "dx" + i, number: "BO-2026-" + (1003 + i), clientId: "cx" + i, doctor: "د. مثال",
      deliveryDate: t, vision: "بعيد", rx: JSON.parse(JSON.stringify(rx0)),
      items: [{ productId: "p3", name: "زجاج مضاد للضوء الأزرق (مثال)", price: 350, cost: 150, qty: 1 }],
      total: 350, paid: ready ? 350 : 100, status: ready ? "ready" : "progress",
      trackToken: "demo" + i + "x".repeat(20), createdAt: t, isDemo: true });
  }
  return d;
}

async function api(path, opts = {}) {
  const r = await fetch(API_BASE + "/api" + path, {
    method: opts.method || "GET",
    headers: { "Content-Type": "application/json", ...(S.token ? { Authorization: "Bearer " + S.token } : {}) },
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "مشكل في الاتصال بالخادم");
  return j;
}
let saveTimer = null;
async function saveNow() {
  if (S.demo) { localStorage.setItem("bo_demo_data_v2", JSON.stringify(D)); return; }
  const j = await api("/data", { method: "PUT", body: { data: D, baseVersion: dataVersion } });
  dataVersion = j.dataVersion;
}
function save() {
  if (S.demo) { localStorage.setItem("bo_demo_data_v2", JSON.stringify(D)); return; }
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => saveNow().catch(async e => {
    alert("ما تسجلش: " + e.message);
    try { const j = await api("/data"); D = j.data; dataVersion = j.dataVersion; render(); } catch {}
  }), 400);
}
const clientOf = d => D.clients.find(c => c.id === d.clientId) || { name: "—", phone: "" };
const dossierCost = d => (d.items || []).reduce((s, i) => s + (+i.cost || 0) * (+i.qty || 1), 0);
const isMgr = () => S.role === "manager" || S.demo;
function go(v, p = null) { view = v; param = p; render(); window.scrollTo(0, 0); }
// قاعدة الديمو: كل زر/أيقونة خدام ويوري شنو لداخل ببيانات مثال واضحة، والحفظ محلي فقط
function demoStrip() {
  return S.demo ? `<button class="demo-strip" onclick="go('more')"><span>عينة — بيانات مثال، ماشي حقيقية</span><span>للتجربة فقط ›</span></button>` : "";
}
function goDesk(label) {
  if (label === "Ventes") { dossierMode = "ventes"; dossierStatus = ""; dossierMonth = ""; go("dossiers"); }
  else if (label === "Commandes") { dossierMode = "commandes"; dossierStatus = ""; dossierMonth = ""; go("dossiers"); }
  else if (label === "Atelier") { dossierMode = "atelier"; dossierStatus = ""; dossierMonth = ""; go("dossiers"); }
  else if (label === "Montures") { catFilter = "كوادر"; go("stock"); }
  else if (label === "Verres") { catFilter = "زجاج"; go("stock"); }
  else if (label === "Stock") { catFilter = "الكل"; go("stock"); }
  else if (label === "Comptabilité") go("reports", "compta");
  else if (label === "Rapports") go("reports");
  else if (label === "Paramètres") go("settings");
  else if (label === "Clients") go("clients");
  else if (label === "Ordonnances") go("mesures");
  else go("home");
}
function clearDossierFilters() { dossierMode = ""; dossierStatus = ""; dossierMonth = ""; searchQ = ""; render(); }
function newOrderWithProduct(id) { pendingProductId = id; go("dossier-new"); }
function demoWa(id) {
  const d = D.dossiers.find(x => x.id === id); if (!d) return;
  const c = clientOf(d);
  alert("معاينة واتساب (مثال) — هادي هي الرسالة اللي كتصيفط في الحقيقي:\n\nالسلام " + c.name +
    "، النظارات ديالك واجدين في " + (D.settings.shopName || "المحل") + ". مرحبا بيك تجي تاخدهم.\n\nالرقم: " +
    (c.phone || "—") + " (مثال). في العينة ما كنصيفطو حتى رسالة لبرا.");
}
function waButton(d, cls) {
  return S.demo
    ? `<button class="${cls}" onclick="demoWa(decodeURIComponent('${jsArg(d.id)}'))">واتساب: النظارات واجدين (معاينة مثال)</button>`
    : `<a class="${cls}" target="_blank" href="${waLink(d)}">واتساب: النظارات واجدين</a>`;
}

function tabs() {
  if (clientMode) return "";
  const t = [["home", "الرئيسية", "home"], ["dossiers", "الطلبات", "clip"], ["mesures", "القياسات", "eye"], ["clients", "الزبناء", "users"], ["more", "المزيد", "dots"]];
  const active = { home: "home", dossiers: "dossiers", "dossier-new": "dossiers", dossier: "dossiers", receipt: "dossiers",
    mesures: "mesures", clients: "clients", "client-new": "clients", client: "clients" }[view] || "more";
  const inProg = D ? D.dossiers.filter(d => d.status === "progress").length : 0;
  const desk = [["Tableau de bord","grid"],["Ventes","chart"],["Commandes","clip",inProg],["Clients","users"],["Ordonnances","eye"],["Montures","glasses"],["Verres","eye"],["Atelier","box"],["Stock","box"],["Comptabilité","chart"],["Rapports","chart"],["Paramètres","dots"]];
  const deskActive = view === "home" ? "Tableau de bord"
    : view === "dossiers" ? (dossierMode === "ventes" ? "Ventes" : dossierMode === "atelier" ? "Atelier" : "Commandes")
    : view === "stock" ? (catFilter === "كوادر" ? "Montures" : catFilter === "زجاج" ? "Verres" : "Stock")
    : view === "reports" ? (param === "compta" ? "Comptabilité" : "Rapports")
    : ({ "dossier-new":"Commandes", dossier:"Commandes", receipt:"Ventes", mesures:"Ordonnances", clients:"Clients",
        "client-new":"Clients", client:"Clients", catalog:"Montures", product:"Montures", "product-new":"Montures",
        "product-view":"Montures" }[view] || "Paramètres");
  return `<nav class="tabs">
    <button class="side-brand" onclick="go('home')" aria-label="BARON OPTIC"><img src="logo.png" alt=""><div><b>BARON</b><span>— OPTIC —</span></div></button>
    <div class="inner mob-nav">${t.map(([v, l, i]) =>
    `<button class="${active === v ? "on" : ""}" onclick="go('${v}')">${icon(i)}${l}</button>`).join("")}</div>
    <div class="desk-nav">${desk.map(([l, i, badge]) =>
    `<button class="${deskActive === l ? "on" : ""}" onclick="goDesk('${l}')">${icon(i)}<span>${l}</span>${badge ? `<em>${badge}</em>` : ""}</button>`).join("")}
      <div class="side-promo">${icon("glasses")}<b>Nouvelle collection</b><span>${D ? esc(D.settings.shopName || "Baron Optic") : "Baron Optic"}</span>
      <button onclick="go('catalog')">Voir le catalogue →</button></div>
      <button class="side-user" onclick="go('settings')"><span class="avatar">${icon("glasses")}</span><div><b>${esc(S.name || "Baron Optic")}</b><span>${S.demo ? "عينة مثال" : S.role === "manager" ? "Gérant" : "Utilisateur"}${D && D.settings.city ? " • " + esc(D.settings.city) : ""}</span></div></button>
    </div></nav>`;
}
function topbar(title, sub = "") {
  return `<div class="topbar"><button class="back" onclick="go(clientMode ? 'catalog' : 'home')" aria-label="رجوع">›</button>
    <div><h1 style="margin:0">${esc(title)}</h1>${sub ? `<div class="mut">${esc(sub)}</div>` : ""}</div></div>`;
}

// ---------- الدخول ----------
function vLogin(msg = "") {
  return `<img class="logo" src="logo.png" alt="Baron Optic">
  <h1 class="center">Baron Optic</h1>
  <p class="center mut">تطبيق النظاراتية — كل محل كيشوف غير معلوماتو</p>
  ${msg ? `<div class="err">${esc(msg)}</div>` : ""}
  <div class="card">
    <label>سمية الدخول</label><input id="li-user" autocomplete="username">
    <label>كلمة السر</label><input id="li-pass" type="password" autocomplete="current-password">
    <div style="height:14px"></div>
    <button class="btn" onclick="doLogin()">دخل</button>
    <div style="height:10px"></div>
    <button class="btn ghost" onclick="go('signup')">صايب حساب المدير (محل جديد)</button>
    <div style="height:10px"></div>
    <button class="btn ghost" onclick="go('jointeam')">عطاني مدير المحل كود فريق</button>
    <div style="height:10px"></div>
    <button class="btn gold" onclick="doDemo()">شوف عينة ببيانات مثال</button>
    <p class="mut center">العينة غير للتجربة، البيانات ديالها مثال ومحلية في هاد التيليفون.</p>
  </div>`;
}
async function doLogin() {
  try {
    const j = await api("/login", { method: "POST", body: { username: $("#li-user").value, password: $("#li-pass").value } });
    S = { token: j.token, role: j.role, name: j.displayName, demo: false, isAppOwner: !!j.isAppOwner }; D = j.data; dataVersion = j.dataVersion || 0;
    localStorage.setItem("bo_token", S.token); localStorage.setItem("bo_role", S.role);
    localStorage.setItem("bo_owner", S.isAppOwner ? "1" : "0");
    localStorage.setItem("bo_name", S.name); localStorage.removeItem("bo_demo");
    go("home");
  } catch (e) { $("#app").innerHTML = vLogin(e.message); }
}
function doDemo() {
  S = { token: "", role: "manager", name: "المدير (مثال)", demo: true, isAppOwner: false };
  try { D = enrichDemo(JSON.parse(localStorage.getItem("bo_demo_data_v2")) || seedDemo()); } catch { D = enrichDemo(seedDemo()); }
  localStorage.setItem("bo_demo", "1"); save(); go("home");
}
function vSignup(msg = "", vals = {}) {
  return `<img class="logo" src="logo.png" alt="Baron Optic">
  <h1 class="center">محل جديد</h1>
  <p class="center mut">خاصك كود التفعيل اللي عطاك صاحب التطبيق. الكود صالح 15 دقيقة من ملي كيتصايب وكيستعمل مرة وحدة: عمر المعلومات هي اللولة، عاد طلب الكود ودخلو.</p>
  ${msg ? `<div class="err">${esc(msg)}</div>` : ""}
  <div class="card">
    <label>سمية المحل</label><input id="su-shop" value="${esc(vals.shop || "")}">
    <label>سميتك</label><input id="su-name" value="${esc(vals.name || "")}">
    <label>سمية الدخول</label><input id="su-user" autocomplete="username" value="${esc(vals.user || "")}">
    <label>كلمة السر (8 حروف على الأقل)</label><input id="su-pass" type="password" autocomplete="new-password">
    <label>كود التفعيل</label><input id="su-code" type="password" autocomplete="off">
    <div style="height:14px"></div>
    <button class="btn" onclick="doSignup()">صايب المحل</button>
    <div style="height:10px"></div>
    <button class="btn ghost" onclick="go('login')">رجوع للدخول</button>
  </div>`;
}
async function doSignup() {
  const vals = { shop: $("#su-shop").value, name: $("#su-name").value, user: $("#su-user").value };
  const code = $("#su-code").value.trim();
  if (!code) { $("#app").innerHTML = vSignup("خاص كود التفعيل باش تصايب محل جديد", vals); return; }
  try {
    const j = await api("/signup", { method: "POST", body: {
      shopName: vals.shop, displayName: vals.name,
      username: vals.user, password: $("#su-pass").value, activationCode: code } });
    S = { token: j.token, role: j.role, name: j.displayName, demo: false, isAppOwner: !!j.isAppOwner }; D = j.data; dataVersion = j.dataVersion || 0;
    localStorage.setItem("bo_token", S.token); localStorage.setItem("bo_role", S.role);
    localStorage.setItem("bo_owner", S.isAppOwner ? "1" : "0");
    localStorage.setItem("bo_name", S.name); localStorage.removeItem("bo_demo");
    go("home");
  } catch (e) { $("#app").innerHTML = vSignup(e.message, vals); }
}
function vJoinTeam(msg = "", vals = {}) {
  return `<img class="logo" src="logo.png" alt="Baron Optic">
  <h1 class="center">دخول الفريق</h1>
  <p class="center mut">الكود عطاه ليك مدير المحل، صالح 15 دقيقة: عمر المعلومات هي اللولة، عاد طلب الكود ودخلو.</p>
  ${msg ? `<div class="err">${esc(msg)}</div>` : ""}
  <div class="card">
    <label>سميتك</label><input id="jt-name" value="${esc(vals.name || "")}">
    <label>سمية الدخول</label><input id="jt-user" autocomplete="username" value="${esc(vals.user || "")}">
    <label>كلمة السر (8 حروف على الأقل)</label><input id="jt-pass" type="password" autocomplete="new-password">
    <label>كود الفريق</label><input id="jt-code" autocomplete="off">
    <div style="height:14px"></div>
    <button class="btn" onclick="doJoinTeam()">دخل للفريق</button>
    <div style="height:10px"></div>
    <button class="btn ghost" onclick="go('login')">رجوع للدخول</button>
  </div>`;
}
async function doJoinTeam() {
  const vals = { name: $("#jt-name").value, user: $("#jt-user").value };
  try {
    const j = await api("/join-team", { method: "POST", body: {
      displayName: vals.name, username: vals.user,
      password: $("#jt-pass").value, teamCode: $("#jt-code").value.trim() } });
    S = { token: j.token, role: j.role, name: j.displayName, demo: false, isAppOwner: !!j.isAppOwner }; D = j.data; dataVersion = j.dataVersion || 0;
    localStorage.setItem("bo_token", S.token); localStorage.setItem("bo_role", S.role);
    localStorage.setItem("bo_name", S.name); localStorage.setItem("bo_owner", "0"); localStorage.removeItem("bo_demo");
    go("home");
  } catch (e) { $("#app").innerHTML = vJoinTeam(e.message, vals); }
}
let teamCodeTimer = null;
function fakeCode() { return "DEMO-" + Math.floor(100000 + Math.random() * 900000); }
function codeCountdown(boxId, countId) {
  let left = 900;
  const tick = () => { const el = document.querySelector(countId); if (!el) { clearInterval(teamCodeTimer); return; }
    el.textContent = left > 0 ? ("الكود كيسالي في " + Math.floor(left/60) + ":" + String(left%60).padStart(2,"0")) : "سالى هاد الكود، صايب كود جديد";
    if (left-- <= 0) clearInterval(teamCodeTimer); };
  clearInterval(teamCodeTimer); tick(); teamCodeTimer = setInterval(tick, 1000);
}
function simulateTeamJoin(role) {
  ensureDemoShape(D);
  const n = D.team.length + 1;
  D.team.push({ id: uid(), display_name: "عضو جديد " + n + " (مثال)", username: "demo-member-" + n,
    role: role === "manager" ? "manager" : "user", isDemo: true });
  save(); loadTeam();
  const box = document.querySelector("#team-code-box");
  if (box) box.innerHTML = `<div class="ok">دخل العضو الجديد للمحل (مثال) بالكود، وكيبان دابا في فريق المحل لتحت. هادشي محلي في العينة، ما تصايب حتى حساب حقيقي.</div>`;
}
async function makeTeamCode() {
  if (S.demo) {
    const code = fakeCode(), role = $("#tc-role").value;
    document.querySelector("#team-code-box").innerHTML =
      `<p style="text-align:center;font-size:24px;font-weight:bold" dir="ltr">${esc(code)} (مثال)</p>
       <p class="mut center" id="team-code-count"></p>
       <button class="btn ghost" onclick="navigator.clipboard&&navigator.clipboard.writeText(decodeURIComponent('${jsArg(code)}'));alert('تنسخ الكود (مثال)')">نسخ الكود</button>
       <div style="height:10px"></div>
       <button class="btn gold" onclick="simulateTeamJoin(decodeURIComponent('${jsArg(role)}'))">جرّب دخول العضو بهاد الكود (مثال)</button>
       <p class="mut center">في الحقيقي هاد الكود كيتصيفط للعضو ويدخل بيه لمحلك في 15 دقيقة. في العينة الكود مثال ومحلي.</p>`;
    codeCountdown("#team-code-box", "#team-code-count");
    return;
  }
  try {
    const j = await api("/team/code", { method: "POST", body: { role: $("#tc-role").value } });
    let left = j.expiresInSeconds || 900;
    const msg = "السلام، هادا كود دخول الفريق ديال المحل: " + j.code + " — صالح 15 دقيقة، عمر المعلومات هي اللولة ودخلو قبل ما تسالي 15 دقيقة.";
    document.querySelector("#team-code-box").innerHTML =
      `<p style="text-align:center;font-size:24px;font-weight:bold" dir="ltr">${esc(j.code)}</p>
       <p class="mut center" id="team-code-count"></p>
       <button class="btn ghost" onclick="navigator.clipboard&&navigator.clipboard.writeText(decodeURIComponent('${jsArg(j.code)}'));alert('تنسخ الكود')">نسخ الكود</button>
       <div style="height:10px"></div>
       <a class="btn gold" style="display:block;text-align:center" target="_blank" href="https://wa.me/?text=${encodeURIComponent(msg)}">صيفط في واتساب</a>`;
    clearInterval(teamCodeTimer);
    const tick = () => { const el = document.querySelector("#team-code-count"); if (!el) { clearInterval(teamCodeTimer); return; }
      el.textContent = left > 0 ? ("الكود كيسالي في " + Math.floor(left/60) + ":" + String(left%60).padStart(2,"0") + " — صيفطو في واتساب") : "سالى هاد الكود، صايب كود جديد";
      if (left-- <= 0) clearInterval(teamCodeTimer); };
    tick(); teamCodeTimer = setInterval(tick, 1000);
  } catch (e) { alert(e.message); }
}
async function loadTeam() {
  const el = document.querySelector("#team-list"); if (!el) return;
  let team;
  if (S.demo) { ensureDemoShape(D); team = D.team; }
  else { try { team = (await api("/team")).team; } catch (e) { return; } }
  el.innerHTML = team.map(m => `<div class="kv"><span>${esc(m.display_name)} <span class="mut">${esc(m.username)} · ${m.role === "manager" ? "مدير" : "مستخدم"}</span></span>
    ${m.display_name !== S.name ? `<span><button class="btn ghost" style="width:auto;padding:6px 14px" onclick="if(confirm('تبدل صفة هاد العضو؟ الجلسة ديالو غادي تسالي في الحين'))changeTeamRole(decodeURIComponent('${jsArg(m.id)}'),'${m.role === "manager" ? "user" : "manager"}')">${m.role === "manager" ? "رجعو مستخدم" : "رجعو مدير"}</button>
    <button class="btn ghost" style="width:auto;padding:6px 14px" onclick="if(confirm('تحذف هاد العضو ويتقطع وصولو؟'))removeTeam(decodeURIComponent('${jsArg(m.id)}'))">حذف</button></span>` : ""}</div>`).join("");
}
async function changeTeamRole(id, role) {
  if (S.demo) { ensureDemoShape(D); const m = D.team.find(x => String(x.id) === String(id));
    if (m) { m.role = role; save(); } loadTeam(); return; }
  try { await api("/team/role", { method: "POST", body: { accountId: Number(id) || id, role } }); loadTeam(); }
  catch (e) { alert(e.message); }
}
async function removeTeam(id) {
  if (S.demo) { ensureDemoShape(D); D.team = D.team.filter(x => String(x.id) !== String(id)); save(); loadTeam(); return; }
  try { await api("/team/remove", { method: "POST", body: { accountId: Number(id) || id } }); loadTeam(); }
  catch (e) { alert(e.message); }
}
function doLogout() {
  if (!S.demo) api("/logout", { method: "POST" }).catch(() => {});
  S = { token: "", role: "", name: "", demo: false, isAppOwner: false }; D = null; clientMode = false;
  ["bo_token", "bo_role", "bo_name", "bo_demo", "bo_owner"].forEach(k => localStorage.removeItem(k));
  go("login");
}

// ---------- الرئيسية ----------
function vHome() {
  const t = today();
  const todays = D.dossiers.filter(d => d.createdAt === t);
  const sales = todays.reduce((s, d) => s + (+d.total || 0), 0);
  const paid = todays.reduce((s, d) => s + (+d.paid || 0), 0);
  const follow = D.dossiers.filter(d => d.status !== "delivered");
  const low = D.products.filter(p => (+p.qty || 0) <= (+p.alertAt ?? 2));
  const ready = D.dossiers.filter(d => d.status === "ready").length;
  const onWay = D.dossiers.filter(d => d.status === "progress").length;
  const dateAr = new Intl.DateTimeFormat("ar-MA", { weekday: "long", day: "numeric", month: "long" }).format(new Date());
  const initial = icon("glasses");
  const svc = (viewName, ic, title, sub, violet) => `
    <button class="svc-row${violet ? " violet" : ""}" onclick="go('${viewName}')">
      <span class="svc-ic">${icon(ic)}</span>
      <span class="svc-txt"><b>${title}</b><span>${sub}</span></span>
      <span class="svc-chev">${icon("chev")}</span>
    </button>`;
  return `${deskHome({t,sales,paid,low,ready,onWay})}<div class="mob-home">${demoStrip()}
  <div class="home-head">
    <button class="brand-side" onclick="go('settings')" aria-label="إعدادات المحل">
      <img src="logo.png" alt="">
      <div><div class="shop-name">${esc(D.settings.shopName || "Baron Optic")}</div>
      <div class="shop-sub">OPTICIEN • MAROC</div></div>
    </button>
    <div class="head-actions">
      <button class="bell" onclick="go('dossiers')" aria-label="الطلبات الواجدة">${icon("bell")}${ready ? '<span class="dot"></span>' : ""}</button>
      <button class="avatar" onclick="go('more')" aria-label="حسابي">${initial}</button>
    </div>
  </div>
  <div class="meta-row">
    <button class="city-pill" onclick="go('settings')">${icon("pin")}${esc(D.settings.city || "المحل")}<span class="cdot"></span></button>
    <button class="date-line" onclick="go('mesures')">${icon("cal")}${esc(dateAr)}</button>
  </div>
  <div class="big-q">شنو عندك <span class="gold-part">اليوم؟</span></div>
  <p class="big-sub">كلشي واجد باش تبدا نهارك في المحل</p>
  <div class="stat3">
    <button class="stat-card" onclick="go('dossiers')"><span class="stat-ic">${icon("clip")}</span>
      <div class="stat-num">${ready}</div><div class="stat-lab">طلبات واجدة</div></button>
    <button class="stat-card violet" onclick="go('mesures')"><span class="stat-ic">${icon("eye")}</span>
      <div class="stat-num">${todays.length}</div><div class="stat-lab">قياسات اليوم</div></button>
    <button class="stat-card violet" onclick="go('dossiers')"><span class="stat-ic">${icon("truck")}</span>
      <div class="stat-num">${onWay}</div><div class="stat-lab">نظارات فالطريق</div></button>
  </div>
  <div class="svc-head"><div class="t">الخدمات<small>SERVICES</small></div>
    <button class="all" onclick="go('more')">شوف الكل ${icon("chev")}</button></div>
  ${svc("dossiers", "clip", "الطلبات والقياسات", "تتبع الطلبات، حجوزات القياس والجاهزية", false)}
  ${svc("clients", "users", "الزبناء والملفات", "جميع ملفات الزبناء، الوصفات والنظارات", true)}
  ${svc("stock", "glasses", "الستوك والماركات", "إدارة المخزون، الماركات والأسعار", false)}
  <button class="cta-gold" onclick="go('dossier-new')">
    <span class="plus">${icon("plus")}</span><b>زيد طلب جديد</b><span class="chev">${icon("chev")}</span>
  </button>
  <button class="hero" onclick="go('reports')">
    <div class="brand">BARON OPTIC</div>
    <div class="small" style="opacity:.85">مبيعات اليوم ${S.demo ? "(مثال)" : ""} — ${esc(D.settings.shopName || "")}</div>
    <div class="big">${money(sales)}</div>
    <div class="row"><span>مخلص <b>${money(paid)}</b></span><span>الباقي <b style="color:var(--gold)">${money(sales - paid)}</b></span></div>
  </button>
  <div class="grid3">
    <button class="tile" onclick="go('catalog')">${icon("grid")}<br>الكاتالوغ</button>
    <button class="tile" onclick="go('stock')">${icon("box")}<br>المخزون</button>
    <button class="tile" onclick="go('reports')">${icon("chart")}<br>التقارير</button>
  </div>
  ${low.length ? `<button class="warn" onclick="go('stock')">تنبيه السطوك: ${low.map(p => esc(p.name) + " (الكمية: " + (+p.qty || 0) + ")").join("، ")} ›</button>` : ""}
  <h2>طلبيات خاصها متابعة ${S.demo ? '<span class="mut small">مثال</span>' : ""}</h2>
  <div class="card">${follow.length ? follow.map(d => `
    <div class="list-item" onclick="go('dossier',decodeURIComponent('${jsArg(d.id)}'))">
      <div><b>${esc(clientOf(d).name)}</b><div class="mut">${esc(d.number)} · الباقي ${money((+d.total || 0) - (+d.paid || 0))}</div></div>
      <span class="badge ${STATUS[d.status][1]}">${STATUS[d.status][0]}</span>
    </div>`).join("") : '<p class="mut">ما كاينة حتى طلبية مفتوحة.</p>'}</div></div>`;
}

function deskHome({t,sales,low,ready,onWay}) {
  const dayMs = 86400000, now = new Date(t + "T12:00:00");
  const iso = d => d.toISOString().slice(0,10);
  const yest = iso(new Date(now - dayMs));
  const ySales = D.dossiers.filter(d=>d.createdAt===yest).reduce((a,d)=>a+(+d.total||0),0);
  const vs = ySales ? ((sales-ySales)/ySales*100) : null;
  const frames = D.products.filter(p=>/كادر|كوادر|monture/i.test((p.cat||"")+" "+(p.name||"")));
  const lensesLow = D.products.filter(p=>/زجاج|verre/i.test((p.cat||"")+" "+(p.name||"")) && (+p.qty||0) <= (+p.alertAt ?? 2));
  const urgent = lensesLow.filter(p=>(+p.qty||0)===0).length;
  const days = [...Array(7)].map((_,i)=>{ const d=new Date(now-(6-i)*dayMs); const k=iso(d);
    return {k, lab:d.toLocaleDateString("fr-FR",{weekday:"short",day:"2-digit"}),
      v:D.dossiers.filter(x=>x.createdAt===k).reduce((a,x)=>a+(+x.total||0),0)}; });
  const max = Math.max(...days.map(d=>d.v),0);
  const pts = days.map((d,i)=>`${(i*100/6).toFixed(1)},${max?(92-d.v/max*80):92}`).join(" ");
  const chart = max ? `<svg class="rev-chart" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label="Revenu des ventes">
      <polygon points="0,100 ${pts} 100,100" fill="rgba(212,175,55,.28)"/>
      <polyline points="${pts}" fill="none" stroke="#d4af37" stroke-width="1.6"/></svg>
    <div class="rev-days">${days.map(d=>`<span>${esc(d.lab)}</span>`).join("")}</div>`
    : `<p class="mut desk-empty">Aucune vente sur les 7 derniers jours — le graphique se remplira avec vos ventes réelles.</p>`;
  const readyList = D.dossiers.filter(d=>d.status==="ready").slice(0,3);
  const totalSt = Math.max(D.dossiers.length,1);
  const stage = (lab,n,cls,st)=>`<button class="stage" onclick="dossierMode='commandes';dossierStatus='${st}';dossierMonth='';go('dossiers')"><div><span>${lab}</span><b>${n}</b></div>
    <div class="bar ${cls}"><i style="width:${Math.round(n/totalSt*100)}%"></i></div><span>${Math.round(n/totalSt*100)}%</span></button>`;
  const delivered = D.dossiers.filter(d=>d.status==="delivered").length;
  const rxFmt = v => v && v.sph ? `${esc(v.sph)}${v.cyl?" "+esc(v.cyl):""}${v.axis?`<br><small>${esc(v.axis)}°</small>`:""}` : "—";
  const recent = [...D.dossiers].sort((a,b)=>String(b.createdAt||"").localeCompare(String(a.createdAt||""))).slice(0,5);
  const cats = ["الكل",...new Set(D.products.map(p=>p.cat).filter(Boolean))];
  const catalogue = D.products.filter(p=>catFilter==="الكل"||p.cat===catFilter).slice(0,4);
  const dateFr = new Intl.DateTimeFormat("fr-FR",{weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date());
  const firstName = esc((S.name||"").replace(/\s*\(مثال\)\s*/,"").split(" ")[0] || "Baron");
  const stat=(ic,lab,val,sub,extra="",dest="Commandes")=>`<button class="dstat" onclick="goDesk('${dest}')"><span class="dstat-ic">${icon(ic)}</span><div>
    <div class="dstat-lab">${lab}</div><div class="dstat-val">${val}</div><div class="dstat-sub">${sub}</div>${extra}</div></button>`;
  return `<section class="desk-home" dir="ltr">
  ${demoStrip()}
  <header class="desk-top">
    <div><h1>Bonjour, ${firstName}</h1><p>Voici l'activité de votre magasin aujourd'hui.</p></div>
    <label class="desk-search">${icon("search")}<input id="desk-search-input" placeholder="Rechercher un client, une commande, une monture..." value="${esc(searchQ)}"
      onchange="searchQ=this.value;go('dossiers')" onkeydown="if(event.key==='Enter'){searchQ=this.value;go('dossiers')}"><kbd>⌘K</kbd></label>
    <button class="desk-date" onclick="go('mesures')">${icon("cal")}<div><b>${esc(dateFr)}</b><span>${esc(D.settings.city||"Maroc")}</span></div></button>
    <button class="bell" onclick="go('dossiers')" aria-label="Alertes">${icon("bell")}${ready?'<span class="dot"></span>':""}</button>
    <button class="desk-cta" onclick="go('dossier-new')">+ Nouvelle vente</button>
  </header>
  <div class="dstats">
    ${stat("chart","Ventes aujourd'hui",money(sales).replace("د.م.","MAD"), vs===null?"— vs hier":`${vs>=0?"↑":"↓"} ${vs>=0?"+":""}${vs.toFixed(1).replace(".",",")}% vs hier`,"","Ventes")}
    ${stat("clip","Commandes en cours",onWay,"commandes",`<div class="dstat-sub up">↑ +${D.dossiers.filter(d=>d.createdAt===t&&d.status==="progress").length} aujourd'hui</div>`,"Atelier")}
    ${stat("glasses","Stock montures",frames.reduce((a,p)=>a+(+p.qty||0),0),"références",`<div class="dstat-sub warn-t">${low.length} en rupture bientôt</div>`,"Montures")}
    ${stat("eye","Verres à commander",lensesLow.length,"à passer",urgent?`<div class="dstat-sub warn-t">${urgent} urgents</div>`:"","Verres")}
  </div>
  <div class="desk-grid-main">
    <div class="dpanel rev"><div class="dpanel-head"><div><h2>Revenu des ventes</h2><p>7 derniers jours (MAD)</p></div><button class="pill" onclick="go(\'reports\')">7 jours ›</button></div>${chart}</div>
    <div class="dpanel"><div class="dpanel-head"><h2>Alertes <span class="red-dot"></span></h2><button class="link-gold" onclick="go('dossiers')">Tout voir</button></div>
      <p class="mut">Lunettes prêtes</p>
      ${readyList.length?readyList.map(d=>`<button class="alert-row" onclick="go('dossier',decodeURIComponent('${jsArg(d.id)}'))">
        <span class="ok-ic">OK</span><span class="grow"><b>Lunettes prêtes à remettre</b><small>${esc(clientOf(d).name)} • ${esc(d.number)}</small></span>
        <span class="badge b-ready">Prêt</span></button>`).join(""):'<p class="mut desk-empty">Aucune lunette prête pour le moment.</p>'}
      ${low.length?`<button class="alert-low" onclick="go('stock')">Stock faible : ${esc(low[0].name)} (${+low[0].qty||0}) ›</button>`:""}
    </div>
    <div class="dpanel"><div class="dpanel-head"><div><h2>Statut Atelier</h2><p>Production du jour</p></div><button class="link-gold" onclick="go('dossiers')">Détails →</button></div>
      ${stage("En cours",onWay,"","progress")}${stage("Prêt à remettre",ready,"green","ready")}${stage("Livré",delivered,"green","delivered")}
    </div>
  </div>
  <div class="desk-grid-low">
    <div class="dpanel"><div class="dpanel-head"><div><h2>Ordonnances clients récentes</h2><p>Dernier relevé • OD / OG</p></div>
      <span><button class="link-gold" onclick="go('mesures')">Voir tout →</button>
      <button class="btn sm dark" onclick="go('dossier-new')">+ Nouvelle ordonnance</button></span></div>
      ${recent.length?`<table class="desk-table ord-table"><thead><tr><th>Client</th><th>OD Sph. Cyl. Axe</th><th>OG Sph. Cyl. Axe</th><th>Add.</th><th>Date</th><th>Statut</th></tr></thead>
      <tbody>${recent.map(d=>`<tr onclick="go('dossier',decodeURIComponent('${jsArg(d.id)}'))">
        <td><b>${esc(clientOf(d).name)}</b><br><small>${esc(d.number)}</small></td>
        <td>${rxFmt(d.rx?.OD?.far)}</td><td>${rxFmt(d.rx?.OG?.far)}</td>
        <td>${esc(d.rx?.addition||"—")}</td><td>${esc(d.createdAt||"")}</td>
        <td><span class="badge ${STATUS[d.status][1]}">${{progress:"En cours",ready:"Prête",delivered:"Livrée"}[d.status]}</span></td></tr>`).join("")}</tbody></table>`
      :'<p class="mut desk-empty">Aucune ordonnance enregistrée.</p>'}
    </div>
    <div class="dpanel"><div class="dpanel-head"><div><h2>Catalogue montures</h2><p>Sélection du moment</p></div>
      <button class="link-gold" onclick="go('catalog')">Tout voir →</button></div>
      <div class="chips">${cats.map(c=>`<button class="chip ${catFilter===c?"on":""}" onclick="catFilter=decodeURIComponent('${jsArg(c)}');render()">${c==="الكل"?"Toutes":esc(c)}</button>`).join("")}</div>
      ${catalogue.length?`<div class="cat-grid">${catalogue.map(p=>`<div class="cat-card" onclick="go('product-view',decodeURIComponent('${jsArg(p.id)}'))">
        ${safeImg(p.image)?`<img src="${safeImg(p.image)}" alt="">`:`<div class="ph">${icon("glasses")}</div>`}
        <b>${esc(p.name)}</b><small>${esc(p.cat||"")} • Stock ${+p.qty||0}</small>
        <div class="cat-foot"><span class="price">${money(p.price).replace("د.م.","MAD")}</span>
        <button aria-label="Nouvelle vente" onclick="event.stopPropagation();newOrderWithProduct(decodeURIComponent('${jsArg(p.id)}'))">+</button></div></div>`).join("")}</div>`
      :'<p class="mut desk-empty">Aucune monture dans le catalogue.</p>'}
    </div>
  </div>
  <footer class="desk-foot"><span>BARON Optic • ${esc(D.settings.shopName||"")} ${D.settings.city?"• "+esc(D.settings.city):""}</span>
  <button class="sync" onclick="go('backup')">${S.demo ? "Données exemple locales — sauvegarde ›" : "Synchronisé — sauvegarde ›"}</button></footer>
  </section>`;
}

function vMesures() {
  const list = [...D.dossiers].sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
  const rxLine = d => {
    const od = d.rx?.OD?.far || {}, og = d.rx?.OG?.far || {};
    const f = (lab, v) => lab + " " + (v.sph || "—") + (v.cyl ? " / " + v.cyl + (v.axis ? " × " + v.axis : "") : "");
    return f("OD", od) + " · " + f("OG", og);
  };
  return `<h1>القياسات</h1>
  <p class="mut">القياسات كتتسجل في ملف كل زبون كيفما عطاها الطبيب — التطبيق ما كيحسب حتى قياس.</p>
  <div style="height:6px"></div><button class="btn gold" onclick="go('dossier-new')">زيد طلب جديد</button>
  <div class="card">${list.length ? list.map(d => `
    <div class="list-item" onclick="go('dossier',decodeURIComponent('${jsArg(d.id)}'))">
      <div><b>${esc(clientOf(d).name)}</b><div class="mut" dir="ltr" style="text-align:right">${esc(rxLine(d))}</div>
      <div class="mut">${esc(d.number)} · ${esc(d.createdAt || "")}</div></div>
      <span class="badge ${STATUS[d.status][1]}">${STATUS[d.status][0]}</span>
    </div>`).join("") : '<p class="mut">ما كاينة حتى قياسات مسجلة.</p>'}</div>`;
}

// ---------- الملفات والزبناء ----------
function vDossiers() {
  const q = searchQ.trim();
  const list = D.dossiers.filter(d =>
    (dossierMode !== "atelier" || d.status !== "delivered") &&
    (!dossierStatus || d.status === dossierStatus) &&
    (!dossierMonth || (d.createdAt || "").slice(0, 7) === dossierMonth) &&
    (!q || clientOf(d).name.includes(q) || d.number.includes(q)));
  const title = dossierMode === "ventes" ? "المبيعات" : dossierMode === "atelier" ? "الأتوليي — الطلبات اللي خدامة" : "الملفات";
  const sales = list.reduce((a, d) => a + (+d.total || 0), 0);
  const filtered = dossierMode || dossierStatus || dossierMonth || q;
  return `<h1>${title}${S.demo ? ' <span class="mut small">(مثال)</span>' : ""}</h1>
  ${dossierMode === "ventes" ? `<p class="mut">مجموع هاد المبيعات: <b>${money(sales)}</b>${dossierMonth ? " · شهر " + esc(dossierMonth) : ""}</p>` : ""}
  <input id="dossiers-search" placeholder="قلب بالسمية ولا رقم الملف" value="${esc(searchQ)}" oninput="searchQ=this.value;render(true)">
  <div class="chips">
    <button class="chip ${!dossierStatus && dossierMode !== "atelier" ? "on" : ""}" onclick="dossierStatus='';if(dossierMode==='atelier')dossierMode='commandes';render()">الكل</button>
    ${Object.entries(STATUS).map(([k, [l]]) => `<button class="chip ${dossierStatus === k ? "on" : ""}" onclick="dossierStatus='${k}';render()">${l}</button>`).join("")}
    ${filtered ? `<button class="chip" onclick="clearDossierFilters()">حيد الفلاتر والبحث</button>` : ""}
  </div>
  <div style="height:10px"></div><button class="btn dark" onclick="go('dossier-new')">＋ ملف جديد</button>
  <div class="card desk-card"><table class="desk-table"><thead><tr><th>الزبون</th><th>رقم الملف</th><th>المجموع</th><th>المخلص</th><th>الباقي</th><th>الحالة</th></tr></thead>
  <tbody>${list.map(d => `<tr onclick="go('dossier',decodeURIComponent('${jsArg(d.id)}'))"><td><b>${esc(clientOf(d).name)}</b></td><td>${esc(d.number)}</td><td>${money(d.total)}</td><td>${money(d.paid)}</td><td>${money((+d.total || 0) - (+d.paid || 0))}</td><td><span class="badge ${STATUS[d.status][1]}">${STATUS[d.status][0]}</span></td></tr>`).join("")}</tbody></table>
  ${list.length ? "" : `<p class="mut">ما كاين حتى ملف بهاد الفلتر.</p><button class="btn ghost sm" onclick="clearDossierFilters()">شوف الملفات كاملين</button>`}</div>
  <div class="card mob-card">${list.length ? list.map(d => `
    <div class="list-item" onclick="go('dossier',decodeURIComponent('${jsArg(d.id)}'))">
      <div><b>${esc(clientOf(d).name)}</b><div class="mut">${esc(d.number)} · ${money(d.total)} · الباقي ${money((+d.total || 0) - (+d.paid || 0))}</div></div>
      <span class="badge ${STATUS[d.status][1]}">${STATUS[d.status][0]}</span>
    </div>`).join("") : `<p class="mut">ما كاين حتى ملف بهاد الفلتر.</p><button class="btn ghost sm" onclick="clearDossierFilters()">شوف الملفات كاملين</button>`}</div>`;
}
function vClients() {
  const q = searchQ.trim();
  const list = D.clients.filter(c => !q || c.name.includes(q) || (c.phone || "").includes(q));
  return `<h1>الزبناء</h1>
  <input id="clients-search" placeholder="قلب بالسمية ولا التيليفون" value="${esc(searchQ)}" oninput="searchQ=this.value;render(true)">
  <div style="height:10px"></div><button class="btn dark" onclick="go('client-new')">＋ كليان جديد</button>
  <div class="card">${list.length ? list.map(c => `
    <div class="list-item" onclick="go('client',decodeURIComponent('${jsArg(c.id)}'))">
      <div><b>${esc(c.name)}</b><div class="mut">${esc(c.phone)} · ${esc(c.mutuelle || "")} · آخر زيارة ${esc(c.lastVisit || "")}</div></div>
      <span class="mut">${D.dossiers.filter(d => d.clientId === c.id).length} ملف</span>
    </div>`).join("") : `<p class="mut">ما كاين حتى كليان بهاد البحث.</p><button class="btn ghost sm" onclick="searchQ='';render()">شوف الزبناء كاملين</button>`}</div>`;
}
function vClientForm(c = {}) {
  return `${topbar(c.id ? "الكليان" : "كليان جديد")}
  <div class="card">
    <label>السمية</label><input id="cl-name" value="${esc(c.name || "")}">
    <label>التيليفون</label><input id="cl-phone" inputmode="tel" value="${esc(c.phone || "")}">
    <label>التأمين (mutuelle)</label><input id="cl-mut" value="${esc(c.mutuelle || "")}" placeholder="مثلا CNSS">
    <label>آخر زيارة</label><input id="cl-last" type="date" value="${esc(c.lastVisit || today())}">
    <div style="height:14px"></div>
    <button class="btn" onclick="saveClient(decodeURIComponent('${jsArg(c.id || "")}'))">سجل</button>
  </div>
  ${c.id ? `<h2>ملفاتو</h2><div class="card">${D.dossiers.filter(d => d.clientId === c.id).map(d => `
    <div class="list-item" onclick="go('dossier',decodeURIComponent('${jsArg(d.id)}'))"><div><b>${esc(d.number)}</b>
    <div class="mut">${money(d.total)} · الباقي ${money((+d.total || 0) - (+d.paid || 0))}</div></div>
    <span class="badge ${STATUS[d.status][1]}">${STATUS[d.status][0]}</span></div>`).join("") || '<p class="mut">ما عندو حتى ملف.</p>'}</div>` : ""}`;
}
function saveClient(id) {
  const name = $("#cl-name").value.trim();
  if (!name) return alert("خاص السمية");
  const data = { name, phone: $("#cl-phone").value.trim(), mutuelle: $("#cl-mut").value.trim(), lastVisit: $("#cl-last").value };
  if (S.demo) data.isDemo = true;
  if (id) Object.assign(D.clients.find(c => c.id === id), data);
  else D.clients.push({ id: uid(), ...data });
  save(); go("clients");
}

// ---------- الملف والوصفة ----------
const RX_ROWS = [["far", "بعيد"], ["mid", "متوسط"], ["near", "قريب"]];
function rxTable(eye, label, cls, rx) {
  return `<div class="rx"><div class="rx-head ${cls}"><span>${label}</span><span class="lat">${eye}</span></div>
  <table><tr><th></th><th>Sphère الكرة</th><th>Cylindre الأسطوانة</th><th>Axe المحور</th></tr>
  ${RX_ROWS.map(([r, l]) => `<tr><td class="rowlab">${l}</td>
    ${["sph", "cyl", "axis"].map(f => `<td><input id="rx-${eye}-${r}-${f}" inputmode="decimal"
      placeholder="${f === "axis" ? "0–180" : "مثلا -2.50"}" value="${esc(rx?.[eye]?.[r]?.[f] ?? "")}"></td>`).join("")}
  </tr>`).join("")}</table></div>`;
}
function vDossierForm(d = null) {
  const isNew = !d;
  d = d || { clientId: D.clients[0]?.id || "", doctor: "", deliveryDate: today(), vision: "بعيد وقريب",
             rx: { OD: {}, OG: {}, addition: "", pdOD: "", pdOG: "", height: "" }, items: [], paid: 0, status: "progress" };
  const total = (d.items || []).reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0);
  return `${topbar(isNew ? "ملف جديد" : "الملف " + d.number, isNew ? "" : clientOf(d).name)}
  <div id="dz-msg"></div>
  <div class="card">
    <label>الكليان</label>
    <select id="dz-client">${D.clients.map(c => `<option value="${esc(c.id)}" ${c.id === d.clientId ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
    ${D.clients.length ? "" : `<p class="warn">ما كاين حتى كليان، زيد كليان اللول.</p><button class="btn ghost sm" onclick="go('client-new')">＋ زيد كليان دابا</button>`}
    <div class="frow">
      <div><label>طبيب العيون</label><input id="dz-doctor" value="${esc(d.doctor || "")}"></div>
      <div><label>تاريخ التسليم</label><input id="dz-delivery" type="date" value="${esc(d.deliveryDate || today())}"></div>
    </div>
    <label>الرؤية</label>
    <select id="dz-vision">${["بعيد", "قريب", "بعيد وقريب", "متوسط"].map(v => `<option ${v === d.vision ? "selected" : ""}>${v}</option>`).join("")}</select>
    <label>الحالة</label>
    <select id="dz-status">${Object.entries(STATUS).map(([k, [l]]) => `<option value="${k}" ${k === d.status ? "selected" : ""}>${l}</option>`).join("")}</select>
  </div>
  <h2>قياسات العينين (الوصفة)</h2>
  <p class="mut">التطبيق ما كيحسب ما كيبدل حتى قياس بوحدو. عمر كل خانة كيفما في الوصفة.</p>
  ${rxTable("OD", "العين اليمنى", "od", d.rx)}
  ${rxTable("OG", "العين اليسرى", "og", d.rx)}
  <div class="card"><div class="frow">
    <div><label>الإضافة Addition</label><input id="rx-add" inputmode="decimal" placeholder="مثلا +2.00" value="${esc(d.rx?.addition ?? "")}"></div>
    <div><label>الارتفاع Hauteur</label><input id="rx-height" inputmode="decimal" placeholder="مثلا 18" value="${esc(d.rx?.height ?? "")}"></div>
    <div><label>المسافة بين الحدقتين — اليمنى PD OD</label><input id="rx-pdod" inputmode="decimal" placeholder="مثلا 31" value="${esc(d.rx?.pdOD ?? "")}"></div>
    <div><label>المسافة بين الحدقتين — اليسرى PD OG</label><input id="rx-pdog" inputmode="decimal" placeholder="مثلا 31" value="${esc(d.rx?.pdOG ?? "")}"></div>
  </div></div>
  <h2>المنتجات</h2>
  <div class="card">
    <div id="dz-items">${(d.items || []).map((i, ix) => itemRow(i, ix)).join("") || '<p class="mut">ما تزاد حتى منتج.</p>'}</div>
    ${D.products.length ? `<label>زيد منتج</label>
    <select id="dz-addprod">${D.products.map(p => `<option value="${esc(p.id)}">${esc(p.name)} — ${money(p.price)} (الكمية: ${+p.qty || 0})</option>`).join("")}</select>
    <div style="height:10px"></div>
    <button class="btn ghost" onclick="addItem(decodeURIComponent('${jsArg(d.id || "")}'))">＋ زيد هاد المنتج</button>`
    : `<p class="warn">ما كاين حتى منتج في الستوك.</p><button class="btn ghost sm" onclick="go('product-new')">＋ زيد منتج دابا</button>`}
  </div>
  <div class="card">
    <div class="kv"><span>المجموع</span><b id="dz-total">${money(total)}</b></div>
    <label>التسبيق / المخلص</label><input id="dz-paid" inputmode="decimal" value="${+d.paid || 0}" oninput="updRemain()">
    <div class="kv"><span>الباقي</span><b id="dz-remain">${money(total - (+d.paid || 0))}</b></div>
  </div>
  <button class="btn" onclick="saveDossier(decodeURIComponent('${jsArg(d.id || "")}'))">سجل الملف</button>
  ${isNew ? "" : `<div style="height:10px"></div>
    <button class="btn gold" onclick="go('receipt',decodeURIComponent('${jsArg(d.id)}'))">التوصيل + QR</button>
    <div style="height:10px"></div>
    ${waButton(d, "btn ghost")}`}`;
}
function itemRow(i, ix) {
  return `<div class="kv"><span>${esc(i.name)} × ${+i.qty || 1}</span><b>${money((+i.price || 0) * (+i.qty || 1))}</b>
    <button class="chip" onclick="delItem(${ix})">حيد</button></div>`;
}
let draftItems = null;
function curItems(id) {
  if (draftItems) return draftItems;
  const d = D.dossiers.find(x => x.id === id);
  draftItems = d ? JSON.parse(JSON.stringify(d.items || [])) : [];
  return draftItems;
}
function refreshItems() {
  $("#dz-items").innerHTML = draftItems.map((i, ix) => itemRow(i, ix)).join("") || '<p class="mut">ما تزاد حتى منتج.</p>';
  const total = draftItems.reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0);
  $("#dz-total").textContent = money(total); updRemain();
}
function updRemain() {
  const total = (draftItems || []).reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0);
  const el = $("#dz-remain"); if (el) el.textContent = money(total - (+($("#dz-paid")?.value) || 0));
}
function addItem(id) {
  const p = D.products.find(x => x.id === $("#dz-addprod")?.value);
  if (!p) return alert("ما كاين حتى منتج مختار — زيد منتج في الستوك اللول.");
  curItems(id);
  const ex = draftItems.find(i => i.productId === p.id);
  if (ex) ex.qty = (+ex.qty || 1) + 1;
  else draftItems.push({ productId: p.id, name: p.name, price: +p.price || 0, cost: +p.cost || 0, qty: 1 });
  refreshItems();
}
function delItem(ix) { draftItems.splice(ix, 1); refreshItems(); }
function waLink(d) {
  const c = clientOf(d);
  const phone = (c.phone || "").replace(/\D/g, "").replace(/^0/, "212");
  const msg = `السلام ${c.name}، النظارات ديالك واجدين في ${D.settings.shopName || "المحل"}. مرحبا بيك تجي تاخدهم.`;
  return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
}
function readRx() {
  const rx = { OD: {}, OG: {}, addition: $("#rx-add").value.trim(), height: $("#rx-height").value.trim(),
               pdOD: $("#rx-pdod").value.trim(), pdOG: $("#rx-pdog").value.trim() };
  for (const eye of ["OD", "OG"]) for (const [r] of RX_ROWS) {
    rx[eye][r] = { sph: $(`#rx-${eye}-${r}-sph`).value.trim(), cyl: $(`#rx-${eye}-${r}-cyl`).value.trim(),
                   axis: $(`#rx-${eye}-${r}-axis`).value.trim() };
  }
  return rx;
}
function validateRx(rx) {
  const errors = [], warnings = [];
  const num = v => v === "" ? null : Number(String(v).replace(",", "."));
  for (const eye of ["OD", "OG"]) for (const [r, l] of RX_ROWS) {
    const c = rx[eye][r];
    for (const f of ["sph", "cyl"]) {
      const v = num(c[f]);
      if (c[f] !== "" && (v === null || isNaN(v))) errors.push(`${eye} ${l}: الرقم «${c[f]}» ما مفهومش`);
      else if (v !== null && Math.abs(v * 4 - Math.round(v * 4)) > 0.001)
        warnings.push(`${eye} ${l}: ${f === "sph" ? "الكرة" : "الأسطوانة"} ${c[f]} ماشي بخطوات 0.25، تأكد من الوصفة`);
      else if (v !== null && Math.abs(v) > 20) warnings.push(`${eye} ${l}: الرقم ${c[f]} غريب وكبير، تأكد`);
    }
    if (c.cyl !== "" && num(c.cyl) !== 0 && c.axis === "")
      errors.push(`${eye} ${l}: الأسطوانة معمرة والمحور خاوي — المحور إجباري`);
    if (c.axis !== "") {
      const a = num(c.axis);
      if (a === null || isNaN(a) || a < 0 || a > 180) errors.push(`${eye} ${l}: المحور خاصو يكون بين 0 و180`);
    }
  }
  return { errors, warnings };
}
function saveDossier(id) {
  const rx = readRx();
  const { errors, warnings } = validateRx(rx);
  const msg = $("#dz-msg");
  if (errors.length) { msg.innerHTML = `<div class="err">${errors.map(esc).join("<br>")}</div>`; window.scrollTo(0, 0); return; }
  if (warnings.length && !confirm("تنبيه:\n" + warnings.join("\n") + "\n\nنسجل كيفما هو بلا ما نبدل حتى قياس؟")) {
    msg.innerHTML = `<div class="warn">${warnings.map(esc).join("<br>")}</div>`; window.scrollTo(0, 0); return;
  }
  curItems(id);
  const total = draftItems.reduce((s, i) => s + (+i.price || 0) * (+i.qty || 1), 0);
  const data = { clientId: $("#dz-client").value, doctor: $("#dz-doctor").value.trim(),
    deliveryDate: $("#dz-delivery").value, vision: $("#dz-vision").value, status: $("#dz-status").value,
    rx, items: draftItems, total, paid: +$("#dz-paid").value || 0 };
  if (S.demo) data.isDemo = true;
  if (!data.clientId) return alert("زيد كليان اللول");
  let d;
  if (id) { d = D.dossiers.find(x => x.id === id); Object.assign(d, data); }
  else {
    const tok = Array.from(crypto.getRandomValues(new Uint8Array(16))).map(b => b.toString(16).padStart(2, "0")).join("");
    d = { id: uid(), number: "BO-" + new Date().getFullYear() + "-" + (D.seq++), trackToken: tok, createdAt: today(), ...data };
    D.dossiers.unshift(d);
    d.items.forEach(i => { const p = D.products.find(x => x.id === i.productId); if (p) p.qty = Math.max(0, (+p.qty || 0) - (+i.qty || 1)); });
  }
  const c = clientOf(d); if (c.id) c.lastVisit = today();
  draftItems = null; save(); go("dossier", d.id);
}

// ---------- الكاتالوغ والمخزون ----------
function vCatalog() {
  const cats = ["الكل", ...new Set(D.products.map(p => p.cat))];
  const list = D.products.filter(p => catFilter === "الكل" || p.cat === catFilter);
  return `${clientMode ? `<div class="hero"><div class="brand">BARON OPTIC</div><h1 style="color:#fff;margin:4px 0">وضع الزبون — Mode client</h1>
      <div class="small">${esc(D.settings.shopName || "")}</div></div>${demoStrip()}` : topbar("الكاتالوغ")}
  <div class="chips">${cats.map(c => `<button class="chip ${c === catFilter ? "on" : ""}" onclick="catFilter=decodeURIComponent('${jsArg(c)}');render()">${esc(c)}</button>`).join("")}</div>
  ${list.length ? "" : `<div class="card"><p class="mut">ما كاين حتى منتج في هاد النوع.</p><button class="btn ghost sm" onclick="catFilter='الكل';render()">شوف الكاتالوغ كامل</button></div>`}
  <div class="prod-grid">${list.map(p => `<div class="prod" onclick="go('product-view',decodeURIComponent('${jsArg(p.id)}'))">
    ${p.image ? `<img src="${esc(safeImg(p.image))}" alt="">` : `<div class="ph">${icon("glasses")}</div>`}
    <b>${esc(p.name)}</b><div class="mut">${esc(p.cat)}</div>
    <div class="price">${money(p.price)}</div>
    ${(+p.qty || 0) <= 0 ? '<span class="badge b-low">سالي مؤقتا</span>' : `<span class="mut small">الكمية: ${+p.qty || 0}</span>`}
    ${clientMode ? "" : `<div style="height:8px"></div><button class="btn ghost sm" onclick="event.stopPropagation();go('product',decodeURIComponent('${jsArg(p.id)}'))">بدل</button>`}
  </div>`).join("")}</div>
  ${clientMode ? `<div style="height:16px"></div><button class="btn ghost" onclick="exitClientMode()">خروج من وضع الزبون</button>`
    : `<div style="height:14px"></div><button class="btn dark" onclick="go('product-new')">＋ منتج جديد</button>
       <div style="height:10px"></div><button class="btn gold" onclick="enterClientMode()">وضع الزبون (يخبي المنيو)</button>`}`;
}
// كود الخروج ما كيتصيفطش للواجهة: السيرفر كيتحقق منو، والكاتالوغ كيجي مصفى من السيرفر
function clientCodeSet() { return !!(D.settings && D.settings.clientModeCodeSet); }
async function enterClientMode() {
  if (S.demo) {
    if (!clientCodeSet()) {
      const code = prompt("حط كود الخروج من وضع الزبون (مثال، 4 على الأقل — جرب 1234)");
      if (code === null || !code.trim()) return;
      if (code.trim().length < 4) return alert("الكود قصير: خاص 4 حروف ولا أرقام على الأقل. ما دخلناش لوضع الزبون.");
      const again = prompt("عاود كتب نفس الكود للتأكيد (مثال)");
      if (again === null || again.trim() !== code.trim()) return alert("الكودين ما متطابقينش. ما دخلناش لوضع الزبون.");
      D.settings.clientModeCode = code.trim(); D.settings.clientModeCodeSet = true; save();
    }
    clientMode = true; go("catalog"); return;
  }
  if (!clientCodeSet()) {
    const code = prompt("حط كود الخروج من وضع الزبون (4 على الأقل)");
    if (code === null || !code.trim()) return;
    if (code.trim().length < 4) return alert("الكود قصير: خاص 4 حروف ولا أرقام على الأقل. ما دخلناش لوضع الزبون.");
    const again = prompt("عاود كتب نفس الكود للتأكيد");
    if (again === null || again.trim() !== code.trim()) return alert("الكودين ما متطابقينش. ما دخلناش لوضع الزبون.");
    D.settings.clientModeCode = code.trim();
    try { await saveNow(); } catch (e) { return alert("ما تسجلش الكود: " + e.message); }
    delete D.settings.clientModeCode; D.settings.clientModeCodeSet = true;
  }
  try {
    const j = await api("/catalogue");
    D = { settings: j.catalogue.settings, products: j.catalogue.products, clients: [], dossiers: [], seq: 1 };
    clientMode = true; go("catalog");
  } catch (e) { alert(e.message); }
}
async function exitClientMode() {
  if (S.demo) {
    const code = prompt("دخل كود الخروج من وضع الزبون (مثال)");
    if (code === null) return;
    if (code.trim() !== (D.settings.clientModeCode || "")) {
      if (!confirm("الكود غلط. بغيتي تخرج بكلمة سر المدير كحل احتياطي؟ (في العينة كلمة سر المدير هي: demo)")) return;
      const pass = prompt("دخل كلمة سر المدير (مثال: demo)");
      if (pass === null) return;
      if (pass.trim() !== "demo") return alert("كلمة سر المدير غلاطة (في العينة هي: demo)");
    }
    clientMode = false; go("home"); return;
  }
  const code = prompt("دخل كود الخروج من وضع الزبون");
  if (code === null) return;
  try {
    await api("/client-mode/exit", { method: "POST", body: { code: code.trim() } });
  } catch (e) {
    if (!confirm("الكود غلط. بغيتي تخرج بكلمة سر المدير كحل احتياطي؟")) return;
    const pass = prompt("دخل كلمة سر المدير");
    if (!pass) return;
    try { await api("/verify-manager-password", { method: "POST", body: { password: pass } }); }
    catch (e2) { return alert(e2.message || "كلمة سر المدير غلاطة"); }
  }
  try {
    const j = await api("/data"); D = j.data; dataVersion = j.dataVersion || 0;
    clientMode = false; go("home");
  } catch (e) { alert(e.message); }
}
function vProductView(p) {
  if (!p) return vCatalog();
  const low = (+p.qty || 0) <= (+p.alertAt ?? 2);
  return `${topbar(p.name, (p.cat || "") + (S.demo ? " · مثال" : ""))}
  <div class="card">
    ${safeImg(p.image) ? `<img src="${safeImg(p.image)}" style="width:100%;height:220px;object-fit:cover;border-radius:16px">`
      : `<div class="ph" style="height:180px;border-radius:16px;background:#1a1730;display:flex;align-items:center;justify-content:center">${icon("glasses")}</div>`}
    <div class="kv"><span>الثمن للزبون</span><b class="price">${money(p.price)}</b></div>
    <div class="kv"><span>النوع</span><b>${esc(p.cat || "")}</b></div>
    <div class="kv"><span>الكمية في السطوك</span><b>${+p.qty || 0} ${low ? '<span class="badge b-low">قرب يسالي</span>' : '<span class="badge b-ready">متوفر</span>'}</b></div>
    ${!clientMode && isMgr() ? `<div class="kv"><span>كلفة الشراء</span><b>${money(p.cost)}</b></div>
    <div class="kv"><span>تنبيه ملي توصل ل</span><b>${p.alertAt ?? 2}</b></div>` : ""}
  </div>
  ${clientMode ? `<button class="btn ghost" onclick="go('catalog')">رجوع للكاتالوغ</button>
    <div style="height:10px"></div><button class="btn ghost" onclick="exitClientMode()">خروج من وضع الزبون</button>`
  : `<button class="btn gold" onclick="newOrderWithProduct(decodeURIComponent('${jsArg(p.id)}'))">زيد طلب جديد بهاد المنتج</button>
    <div style="height:10px"></div><button class="btn" onclick="go('product',decodeURIComponent('${jsArg(p.id)}'))">بدل المنتج</button>
    <div style="height:10px"></div><button class="btn ghost" onclick="go('catalog')">رجوع للكاتالوغ</button>
    <div style="height:10px"></div><button class="btn ghost" onclick="go('stock')">شوف المخزون</button>`}`;
}
function vProductForm(p = {}) {
  return `${topbar(p.id ? "المنتج" : "منتج جديد")}
  <div class="card">
    ${p.image ? `<img src="${esc(safeImg(p.image))}" style="width:100%;height:170px;object-fit:cover;border-radius:16px">` : ""}
    <label>تصويرة المنتج</label><input id="pr-img" type="file" accept="image/*">
    <label>السمية</label><input id="pr-name" value="${esc(p.name || "")}">
    <label>النوع</label><select id="pr-cat">${["كوادر", "زجاج", "عدسات لاصقة", "أخرى"].map(c => `<option ${c === p.cat ? "selected" : ""}>${c}</option>`).join("")}</select>
    <div class="frow">
      <div><label>الثمن للزبون</label><input id="pr-price" inputmode="decimal" value="${+p.price || 0}"></div>
      ${isMgr() ? `<div><label>كلفة الشراء</label><input id="pr-cost" inputmode="decimal" value="${+p.cost || 0}"></div>` : ""}
      <div><label>الكمية في السطوك</label><input id="pr-qty" inputmode="numeric" value="${+p.qty || 0}"></div>
      <div><label>تنبيه ملي توصل ل</label><input id="pr-alert" inputmode="numeric" value="${p.alertAt ?? 2}"></div>
    </div>
    <div style="height:14px"></div>
    <button class="btn" onclick="saveProduct(decodeURIComponent('${jsArg(p.id || "")}'))">سجل</button>
  </div>`;
}
function saveProduct(id) {
  const name = $("#pr-name").value.trim();
  if (!name) return alert("خاص السمية");
  const apply = image => {
    const data = { name, cat: $("#pr-cat").value, price: +$("#pr-price").value || 0,
      qty: +$("#pr-qty").value || 0, alertAt: +$("#pr-alert").value || 0 };
    if (isMgr()) data.cost = +$("#pr-cost").value || 0;
    if (S.demo) data.isDemo = true;
    if (image !== undefined) data.image = image;
    if (id) Object.assign(D.products.find(p => p.id === id), data);
    else D.products.push({ id: uid(), image: "", cost: 0, ...data });
    save(); go("catalog");
  };
  const f = $("#pr-img").files[0];
  if (!f) return apply(undefined);
  const img = new Image();
  img.onload = () => {
    const cv = document.createElement("canvas");
    const s = Math.min(1, 640 / Math.max(img.width, img.height));
    cv.width = img.width * s; cv.height = img.height * s;
    cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
    apply(cv.toDataURL("image/jpeg", 0.82));
  };
  img.src = URL.createObjectURL(f);
}
function vStock() {
  const cats = ["الكل", ...new Set(D.products.map(p => p.cat).filter(Boolean))];
  const list = D.products.filter(p => catFilter === "الكل" || p.cat === catFilter);
  const empty = `<p class="mut">ما كاين حتى منتج في هاد النوع.</p><button class="btn ghost sm" onclick="catFilter='الكل';render()">شوف المخزون كامل</button>`;
  return `${topbar("المخزون" + (catFilter !== "الكل" ? " — " + catFilter : ""))}
  <div class="chips">${cats.map(c => `<button class="chip ${c === catFilter ? "on" : ""}" onclick="catFilter=decodeURIComponent('${jsArg(c)}');render()">${esc(c)}</button>`).join("")}</div>
  <div class="card desk-card"><table class="desk-table"><thead><tr><th>المنتج</th><th>النوع</th><th>الثمن</th><th>الكمية</th><th>الحالة</th></tr></thead>
  <tbody>${list.map(p => `<tr onclick="go('product-view',decodeURIComponent('${jsArg(p.id)}'))"><td><b>${esc(p.name)}</b></td><td>${esc(p.cat)}</td><td>${money(p.price)}</td><td>${+p.qty || 0}</td><td>${(+p.qty || 0) <= (+p.alertAt ?? 2) ? '<span class="badge b-low">قرب يسالي</span>' : '<span class="badge b-ready">متوفر</span>'}</td></tr>`).join("")}</tbody></table>
  ${list.length ? "" : empty}</div>
  <div class="card mob-card">${list.map(p => `
    <div class="list-item" onclick="go('product-view',decodeURIComponent('${jsArg(p.id)}'))">
      <div><b>${esc(p.name)}</b><div class="mut">${esc(p.cat)} · ${money(p.price)}</div></div>
      <div class="center"><b>الكمية: ${+p.qty || 0}</b>
      ${(+p.qty || 0) <= (+p.alertAt ?? 2) ? '<br><span class="badge b-low">قرب يسالي</span>' : ""}</div>
    </div>`).join("") || empty}</div>
  <button class="btn dark" onclick="go('product-new')">＋ منتج جديد</button>`;
}

// ---------- التقارير ----------
function vReports() {
  if (!isMgr()) return `${topbar("التقارير")}<div class="warn">التقارير والربح كيشوفهم غير المدير.</div>`;
  const sales = D.dossiers.reduce((s, d) => s + (+d.total || 0), 0);
  const paid = D.dossiers.reduce((s, d) => s + (+d.paid || 0), 0);
  const profit = D.dossiers.reduce((s, d) => s + (+d.total || 0) - dossierCost(d), 0);
  const profitReceived = D.dossiers.reduce((s, d) => {
    const total = +d.total || 0, p = Math.min(+d.paid || 0, total);
    return s + (total > 0 ? p - dossierCost(d) * (p / total) : 0);
  }, 0);
  const byMonth = {};
  D.dossiers.forEach(d => {
    const m = (d.createdAt || "").slice(0, 7) || "—";
    byMonth[m] = byMonth[m] || { sales: 0, paid: 0, profit: 0 };
    byMonth[m].sales += +d.total || 0; byMonth[m].paid += +d.paid || 0;
    byMonth[m].profit += (+d.total || 0) - dossierCost(d);
  });
  return `${topbar(param === "compta" ? "المحاسبة — Comptabilité" : "التقارير")}
  ${demoStrip()}
  <div class="stat-grid">
    <button class="stat" onclick="goDesk('Ventes')"><div class="mut">المبيعات</div><div class="v">${money(sales)}</div></button>
    <button class="stat" onclick="goDesk('Ventes')"><div class="mut">المخلص</div><div class="v">${money(paid)}</div></button>
    <button class="stat" onclick="goDesk('Commandes')"><div class="mut">الباقي عند الناس</div><div class="v">${money(sales - paid)}</div></button>
    <button class="stat" onclick="goDesk('Ventes')"><div class="mut">الربح</div><div class="v">${money(profit)}</div></button>
    <button class="stat" onclick="goDesk('Ventes')"><div class="mut">الربح المقبوض</div><div class="v">${money(profitReceived)}</div></button>
  </div>
  <p class="mut">الربح = المبيعات ناقص كلفة الشراء (الكادر والزجاج). الربح المقبوض = اللي تخلص فعلا ناقص حصة الكلفة ديال داك الجزء المخلص.</p>
  <h2>المبيعات والربح بالشهر</h2>
  <div class="card">${Object.entries(byMonth).sort().reverse().map(([m, v]) => `
    <button class="month-row" onclick="dossierMonth=decodeURIComponent('${jsArg(m)}');dossierMode='ventes';dossierStatus='';go('dossiers')"><span><b>${esc(m)}</b><br><span class="mut">المبيعات ${money(v.sales)} · المخلص ${money(v.paid)}</span></span>
    <b>الربح ${money(v.profit)} ›</b></button>`).join("") || `<p class="mut">ما كاين حتى ملف.</p><button class="btn ghost sm" onclick="go('dossier-new')">＋ زيد ملف جديد</button>`}</div>`;
}

// ---------- التوصيل وQR ----------
function trackUrl(d) {
  const base = location.protocol.startsWith("http") ? location.origin + location.pathname : "https://baron-optic.vercel.app/";
  return base + "#track=" + d.trackToken;
}
function qrSvg(text) {
  try {
    const qr = qrcode(0, "M"); qr.addData(text); qr.make();
    return qr.createSvgTag({ cellSize: 6, margin: 12, scalable: true });
  } catch { return '<p class="mut">ما قدرناش نصايبو QR</p>'; }
}
function vReceipt(d) {
  const c = clientOf(d);
  return `${topbar("التوصيل", d.number)}
  <div class="card">
    <div class="center"><b style="font-size:20px">${esc(D.settings.shopName || "Baron Optic")}</b>
    <div class="mut">Baron Optic · توصيل ${esc(d.number)}</div></div>
    <div class="kv"><span>الكليان</span><b>${esc(c.name)}</b></div>
    <div class="kv"><span>تاريخ التسليم</span><b>${esc(d.deliveryDate || "")}</b></div>
    ${(d.items || []).map(i => `<div class="kv"><span>${esc(i.name)} × ${+i.qty || 1}</span><b>${money((+i.price || 0) * (+i.qty || 1))}</b></div>`).join("")}
    <div class="kv"><span>المجموع</span><b>${money(d.total)}</b></div>
    <div class="kv"><span>التسبيق</span><b>${money(d.paid)}</b></div>
    <div class="kv"><span>الباقي</span><b>${money((+d.total || 0) - (+d.paid || 0))}</b></div>
  </div>
  <a class="qrbox" target="_blank" href="${esc(trackUrl(d))}">${qrSvg(trackUrl(d))}
    <p class="mut">سكان هاد QR بالكاميرا باش تشوف حالة الطلبية ديالك — ولا اضغط عليه باش تشوف صفحة التتبع.</p></a>
  <div style="height:12px" class="noprint"></div>
  <button class="btn noprint" onclick="window.print()">اطبع التوصيل</button>
  <div style="height:10px" class="noprint"></div>
  ${waButton(d, "btn gold noprint")}`;
}
async function vTrack(tokenStr) {
  let found = null;
  if (S.demo && D) {
    const d = D.dossiers.find(x => x.trackToken === tokenStr);
    if (d) found = { status: d.status, deliveryDate: d.deliveryDate, shopName: D.settings.shopName };
  } else {
    try {
      const j = await api("/track?t=" + encodeURIComponent(tokenStr));
      if (j.found) found = j;
    } catch {}
    if (!found) { // تجربة محلية بنفس التيليفون
      try {
        const demo = JSON.parse(localStorage.getItem("bo_demo_data_v2") || "null");
        const d = demo?.dossiers?.find(x => x.trackToken === tokenStr);
        if (d) found = { status: d.status, deliveryDate: d.deliveryDate, shopName: demo.settings?.shopName };
      } catch {}
    }
  }
  $("#app").innerHTML = `<img class="logo" src="logo.png" alt="Baron Optic">
    <h1 class="center">Baron Optic</h1>
    ${found ? `<div class="card center"><div class="mut">${esc(found.shopName || "")}</div>
      <h2>حالة الطلبية</h2>
      <span class="badge ${STATUS[found.status]?.[1] || ""}" style="font-size:18px;padding:8px 22px">${STATUS[found.status]?.[0] || esc(found.status)}</span>
      ${found.deliveryDate ? `<p class="mut">تاريخ التسليم: ${esc(found.deliveryDate)}</p>` : ""}
      <div style="height:10px"></div><a class="btn ghost" href="${esc(location.pathname)}">رجوع لBaron Optic</a></div>`
    : `<div class="card center"><p>ما لقينا حتى طلبية بهاد الرابط.</p>
       <p class="mut">تأكد بلي سكانيتي QR ديال التوصيل ديالك.</p>
       <div style="height:10px"></div><a class="btn ghost" href="${esc(location.pathname)}">رجوع لBaron Optic</a></div>`}`;
}


// ---------- كود التفعيل: غير صاحب التطبيق ----------
let actCodeTimer = null;
function ownerCodeCard() {
  if (!S.isAppOwner && !S.demo) return "";
  return `<div class="card"><h2>كود تفعيل لكليان جديد${S.demo ? " (مثال)" : ""}</h2>
  <p class="mut">ملي يتصل بيك مول محل بغا يدخل، صايب ليه كود وصيفطو ليه في واتساب. الكود صالح 15 دقيقة وكيستعمل مرة وحدة، وملي تصايب كود جديد القديم كيتلغى.</p>
  <button class="btn" onclick="makeActivationCode()">صايب كود تفعيل</button>
  <div id="act-code-box"></div></div>`;
}
function simulateActivation() {
  const box = document.querySelector("#act-code-box");
  if (box) box.innerHTML = `<div class="ok">تصايب محل جديد بالكود (مثال): «Optique Exemple (مثال)» — المدير ديالو دخل وكيشوف غير معلومات محلو. هادشي محلي في العينة، ما تصايب حتى حساب حقيقي.</div>
    <button class="btn ghost" onclick="go('settings')">شوف إعدادات المحل (مثال)</button>`;
}
async function makeActivationCode() {
  if (S.demo) {
    const code = fakeCode();
    document.querySelector("#act-code-box").innerHTML =
      `<p style="text-align:center;font-size:26px;font-weight:bold;letter-spacing:1px" dir="ltr">${esc(code)} (مثال)</p>
       <p class="mut center" id="act-code-count"></p>
       <button class="btn ghost" onclick="navigator.clipboard&&navigator.clipboard.writeText(decodeURIComponent('${jsArg(code)}'));alert('تنسخ الكود (مثال)')">نسخ الكود</button>
       <div style="height:10px"></div>
       <button class="btn gold" onclick="simulateActivation()">جرّب الكود: صايب محل مثال</button>
       <p class="mut center">في الحقيقي هاد الكود كيتصيفط لمول المحل في واتساب ويدخل بيه في 15 دقيقة. في العينة الكود مثال ومحلي.</p>`;
    let left = 900; clearInterval(actCodeTimer);
    const tick = () => { const el = document.querySelector("#act-code-count"); if (!el) { clearInterval(actCodeTimer); return; }
      el.textContent = left > 0 ? ("الكود كيسالي في " + Math.floor(left/60) + ":" + String(left%60).padStart(2,"0")) : "سالى هاد الكود، صايب كود جديد";
      if (left-- <= 0) clearInterval(actCodeTimer); };
    tick(); actCodeTimer = setInterval(tick, 1000);
    return;
  }
  try {
    const j = await api("/owner/codes", { method: "POST", body: {} });
    let left = j.expiresInSeconds || 900;
    const msg = "السلام، هادا كود التفعيل ديال Baron Optic: " + j.code + " — صالح 15 دقيقة، عمر المعلومات هي اللولة ودخلو قبل ما تسالي 15 دقيقة.";
    document.querySelector("#act-code-box").innerHTML =
      `<p style="text-align:center;font-size:26px;font-weight:bold;letter-spacing:1px" dir="ltr">${esc(j.code)}</p>
       <p class="mut center" id="act-code-count"></p>
       <button class="btn ghost" onclick="navigator.clipboard&&navigator.clipboard.writeText(decodeURIComponent('${jsArg(j.code)}'));alert('تنسخ الكود')">نسخ الكود</button>
       <div style="height:10px"></div>
       <a class="btn gold" style="display:block;text-align:center" target="_blank" href="https://wa.me/?text=${encodeURIComponent(msg)}">صيفط في واتساب</a>`;
    clearInterval(actCodeTimer);
    const tick = () => { const el = document.querySelector("#act-code-count"); if (!el) { clearInterval(actCodeTimer); return; }
      el.textContent = left > 0 ? ("الكود كيسالي في " + Math.floor(left/60) + ":" + String(left%60).padStart(2,"0") + " — صيفطو في واتساب") : "سالى هاد الكود، صايب كود جديد";
      if (left-- <= 0) clearInterval(actCodeTimer); };
    tick(); actCodeTimer = setInterval(tick, 1000);
  } catch (e) { alert(e.message); }
}

// ---------- المزيد / النسخ الاحتياطي ----------
function vMore() {
  return `<h1>المزيد</h1>
  ${ownerCodeCard()}
  <div class="card">
    <div class="list-item" onclick="go('dossiers')"><span>الطلبات والملفات</span><span>›</span></div>
    <div class="list-item" onclick="go('mesures')"><span>القياسات</span><span>›</span></div>
    <div class="list-item" onclick="go('clients')"><span>الزبناء</span><span>›</span></div>
    <div class="list-item" onclick="go('catalog')"><span>الكاتالوغ</span><span>›</span></div>
    <div class="list-item" onclick="go('stock')"><span>المخزون</span><span>›</span></div>
    <div class="list-item" onclick="go('reports')"><span>التقارير</span><span>›</span></div>
    <div class="list-item" onclick="go('backup')"><span>النسخ الاحتياطي</span><span>›</span></div>
    <div class="list-item" onclick="go('settings')"><span>إعدادات المحل</span><span>›</span></div>
  </div>
  ${S.demo ? `<div class="card"><h2>العينة (مثال)</h2>
    <p class="mut">البيانات ديال العينة مثال ومحلية في هاد التيليفون. إلا بدلتي فيها بزاف وبغيتي ترجع كيف كانت:</p>
    <button class="btn ghost" onclick="resetDemo()">رجّع بيانات المثال كيف كانت</button></div>` : ""}
  <div class="card"><div class="kv"><span>داخل بسمية</span><b>${esc(S.name)} (${S.demo ? "عينة مثال" : S.role === "manager" ? "المدير" : "المستخدم"})</b></div>
  <div style="height:10px"></div><button class="btn ghost" onclick="doLogout()">خروج</button></div>`;
}
function vBackup() {
  if (!S.demo && !isMgr()) return `${topbar("النسخ الاحتياطي")}<div class="warn">النسخ الاحتياطي والاسترجاع عند المدير بوحدو.</div>`;
  const hasDemo = [...(D.clients||[]), ...(D.products||[]), ...(D.dossiers||[])].some(x => x.isDemo);
  return `${topbar("النسخ الاحتياطي")}
  ${demoStrip()}
  <div class="card">
    <p>${S.demo ? "في العينة: التصدير والاسترجاع محليين وكيخدمو غير على بيانات المثال، وما كيمسو حتى محل حقيقي. الاسترجاع كيبدل بيانات المثال الحالية باللي في الملف وكيطلب كتابة «استرجاع»."
      : "صدّر نسخة من بيانات المحل كل نهار وخليها عندك في التيليفون ولا Drive. الاسترجاع كيبدل البيانات الحالية باللي في الملف وكيطلب كتابة «استرجاع»."}</p>
    <button class="btn" onclick="exportBackup()">صدّر النسخة الاحتياطية</button>
    <label>استرجاع من ملف</label><input id="bk-file" type="file" accept=".json,application/json">
    <div style="height:10px"></div>
    <button class="btn ghost" onclick="importBackup()">استرجع من الملف</button>
    ${hasDemo && !S.demo ? `<div style="height:14px"></div><button class="btn ghost" onclick="purgeDemo()">مسح بيانات المثال من المحل الحقيقي</button>` : ""}
    ${S.demo ? `<div style="height:14px"></div><button class="btn ghost" onclick="resetDemo()">رجّع بيانات المثال كيف كانت</button>` : ""}
    <p class="mut">${S.demo ? "النسخة المصدرة من العينة معلمة «مثال» وما كتسترجع غير في العينة." : "التصدير والاسترجاع كيدوزو من السيرفر وخاصين بالمدير. النسخ الأوتوماتيكي اليومي برا المزود كيجي قبل أول زبون."}</p>
  </div>`;
}
async function exportBackup() {
  let payload;
  if (S.demo) payload = { app: "baron-optic", demo: true, exportedAt: new Date().toISOString(), data: D };
  else { try { payload = await api("/backup"); } catch (e) { return alert(e.message); } }
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "baron-optic-backup-" + today() + ".json";
  a.click();
}
async function importBackup() {
  const f = $("#bk-file").files[0];
  if (!f) return alert("اختار ملف النسخة الاحتياطية");
  const conf = prompt("الاسترجاع غادي يبدل البيانات الحالية. كتب «استرجاع» للتأكيد");
  if (conf !== "استرجاع") return alert("تلغى الاسترجاع");
  try {
    const j = JSON.parse(await f.text());
    if (!j.data) throw new Error("bad");
    if (S.demo) {
      const items = [...(j.data.clients || []), ...(j.data.products || []), ...(j.data.dossiers || [])];
      if (j.demo !== true && !items.every(x => x.isDemo))
        return alert("هاد الملف ما معلمش مثال، والعينة كتسترجع غير نسخ المثال باش ما تمس حتى بيانات حقيقية. ما تبدل والو.");
      D = ensureDemoShape(j.data); save();
    }
    else {
      const r = await api("/backup/restore", { method: "POST",
        body: { data: j.data, confirmation: conf, baseVersion: dataVersion } });
      D = r.data; dataVersion = r.dataVersion;
    }
    alert("ترجعات النسخة الاحتياطية"); go("home");
  } catch (e) { alert(e.message || "هاد الملف ما صالحش"); }
}
function resetDemo() {
  if (!S.demo) return;
  if (!confirm("ترجع بيانات المثال كيف كانت؟ التبديلات اللي درتي في العينة غادي يتمسحو (غير في العينة المحلية).")) return;
  D = enrichDemo(seedDemo()); clientMode = false; save(); alert("رجعات بيانات المثال كيف كانت"); go("home");
}
async function purgeDemo() {
  const conf = prompt("غادي يتمسحو غير بيانات «مثال» من المحل الحقيقي. كتب «مسح المثال» للتأكيد");
  if (conf !== "مسح المثال") return;
  try {
    const r = await api("/data/purge-demo", { method: "POST", body: { confirmation: conf } });
    D = r.data; dataVersion = r.dataVersion; alert("تمسحات بيانات المثال"); go("home");
  } catch (e) { alert(e.message); }
}
function vSettings() {
  return `${topbar("إعدادات المحل")}
  <div class="card">
    <label>سمية المحل</label><input id="st-shop" value="${esc(D.settings.shopName || "")}">
    <label>المدينة / الحي</label><input id="st-city" value="${esc(D.settings.city || "")}" placeholder="مثلا محل العيون">
    <label>تيليفون المحل</label><input id="st-phone" value="${esc(D.settings.phone || "")}">
    <label>كود الخروج من وضع الزبون</label><input id="st-code" type="password" value="" placeholder="${D.settings.clientModeCodeSet ? "محطوط — خليه خاوي إلا ما بغيتيش تبدلو" : "مثلا 1234"}">
    <p class="mut">إلا خليتيه خاوي، التطبيق غادي يطلب منك تحط كود قبل أول دخول لوضع الزبون. الرجوع كيكون بالكود ولا بكلمة سر المدير.</p>
    <div style="height:14px"></div>
    <button class="btn" onclick="saveSettings()">سجل</button>
  </div>
  ${isMgr() ? `<h2>زيد مستخدم للمحل${S.demo ? " (مثال)" : ""}</h2><div class="card">
    <label>سمية المستخدم</label><input id="us-name">
    <label>سمية الدخول</label><input id="us-user">
    <label>كلمة السر</label><input id="us-pass" type="password">
    <div style="height:12px"></div><button class="btn ghost" onclick="addUser()">زيد المستخدم</button>
    <p class="mut">المستخدم كيخدم على الملفات والزبناء، وما كيشوفش التقارير والربح وكلفة الشراء.${S.demo ? " في العينة المستخدم كيتزاد محليا ببيانات مثال." : ""}</p></div>
  <h2>فريق المحل${S.demo ? " (مثال)" : ""}</h2><div class="card">
    <div id="team-list"><p class="mut">كنحمل الفريق…</p></div>
    <label>كود دخول لعضو فريق جديد (انت المدير، بلا ما ترجع لصاحب التطبيق)</label>
    <select id="tc-role"><option value="user">مستخدم</option><option value="manager">مدير</option></select>
    <div style="height:10px"></div>
    <button class="btn" onclick="makeTeamCode()">صايب كود الفريق</button>
    <p class="mut">الكود صالح 15 دقيقة، كيستعمل مرة وحدة، وكيدخل العضو غير لمحلك. صيفطو ليه وانت معاه على اتصال.</p>
    <div id="team-code-box"></div></div>` : ""}`;
}
function saveSettings() {
  const code = $("#st-code").value.trim();
  if (code && code.length < 4) return alert("كود الخروج قصير: خاص 4 حروف ولا أرقام على الأقل، ولا خليه خاوي.");
  D.settings.shopName = $("#st-shop").value.trim();
  D.settings.city = $("#st-city").value.trim();
  D.settings.phone = $("#st-phone").value.trim();
  if (code) { D.settings.clientModeCode = code; D.settings.clientModeCodeSet = true; }
  else delete D.settings.clientModeCode;
  save(); alert("تسجلات الإعدادات"); go("more");
}
async function addUser() {
  if (S.demo) {
    const name = $("#us-name").value.trim(), user = $("#us-user").value.trim(), pass = $("#us-pass").value;
    if (!name || !user) return alert("عمر سمية المستخدم وسمية الدخول (مثال)");
    if (pass.length < 8) return alert("كلمة السر خاصها 8 حروف على الأقل");
    ensureDemoShape(D);
    D.team.push({ id: uid(), display_name: name.includes("(مثال)") ? name : name + " (مثال)",
      username: user, role: "user", isDemo: true });
    save(); $("#us-name").value = ""; $("#us-user").value = ""; $("#us-pass").value = "";
    loadTeam(); alert("تزاد المستخدم (مثال) في فريق المحل لتحت — محلي في العينة، ما تصايب حتى حساب حقيقي.");
    return;
  }
  try {
    await api("/users", { method: "POST", body: { displayName: $("#us-name").value, username: $("#us-user").value, password: $("#us-pass").value } });
    alert("تزاد المستخدم");
  } catch (e) { alert(e.message); }
}

// ---------- العرض ----------
function render(keepFocus = false) {
  const app = $("#app");
  if (!D && view !== "signup" && view !== "jointeam") { app.innerHTML = vLogin(); return; }
  if (view === "signup") { app.innerHTML = vSignup(); return; }
  if (view === "jointeam") { app.innerHTML = vJoinTeam(); return; }
  if (view === "login") { app.innerHTML = vLogin(); return; }
  let html = "";
  switch (view) {
    case "home": html = vHome(); break;
    case "dossiers": html = vDossiers(); break;
    case "mesures": html = vMesures(); break;
    case "clients": html = vClients(); break;
    case "client-new": html = vClientForm(); break;
    case "client": html = vClientForm(D.clients.find(c => c.id === param) || {}); break;
    case "dossier-new": { const pp = D.products.find(x => x.id === pendingProductId); pendingProductId = "";
      draftItems = pp ? [{ productId: pp.id, name: pp.name, price: +pp.price || 0, cost: +pp.cost || 0, qty: 1 }] : [];
      html = vDossierForm(); break; }
    case "dossier": { const d = D.dossiers.find(x => x.id === param); draftItems = d ? JSON.parse(JSON.stringify(d.items || [])) : []; html = d ? vDossierForm(d) : vDossiers(); break; }
    case "receipt": { const d = D.dossiers.find(x => x.id === param); html = d ? vReceipt(d) : vDossiers(); break; }
    case "catalog": html = vCatalog(); break;
    case "stock": html = vStock(); break;
    case "product-new": html = vProductForm(); break;
    case "product": html = vProductForm(D.products.find(p => p.id === param) || {}); break;
    case "product-view": html = vProductView(D.products.find(p => p.id === param)); break;
    case "reports": html = vReports(); break;
    case "backup": html = vBackup(); break;
    case "settings": html = vSettings(); setTimeout(loadTeam, 0); break;
    case "more": html = vMore(); break;
    default: html = vHome();
  }
  const activeId = document.activeElement?.id;
  app.innerHTML = html + tabs();
  if (keepFocus) { const el = app.querySelector("input"); if (el) { el.focus(); el.setSelectionRange(el.value.length, el.value.length); } }
}

document.addEventListener("keydown", e => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
    e.preventDefault();
    const el = document.querySelector("#desk-search-input") || document.querySelector("#dossiers-search");
    if (el) el.focus(); else if (D && !clientMode) { go("dossiers"); setTimeout(() => document.querySelector("#dossiers-search")?.focus(), 0); }
  }
});
(async function boot() {
  const m = location.hash.match(/track=([A-Za-z0-9]+)/);
  if (m) { // صفحة التتبع بوحدها: بلا منيو، بلا دخول، غير الحالة
    if (localStorage.getItem("bo_demo") === "1") {
      try { D = enrichDemo(JSON.parse(localStorage.getItem("bo_demo_data_v2"))); S.demo = true; } catch {}
    }
    await vTrack(m[1]); return;
  }
  if (location.hash === "#demo") { doDemo(); return; }
  if (S.demo) { doDemo(); return; }
  if (S.token) {
    try { const j = await api("/data"); D = j.data; dataVersion = j.dataVersion || 0; S.isAppOwner = !!j.isAppOwner; localStorage.setItem("bo_owner", S.isAppOwner ? "1" : "0"); view = "home"; render(); return; }
    catch { S.token = ""; }
  }
  view = "login"; render();
})();
