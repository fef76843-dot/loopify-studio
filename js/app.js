"use strict";
// Loopify Studio app: routing, generator pages built from each style's settings, plans + limits, playback + recording.
const $ = id => document.getElementById(id);
const CONFIG = { courseUrl: "https://loopifycourse.pages.dev",
  support: `Questions or problems? Message <a href="https://www.tiktok.com/@satisfy.loopz" target="_blank" rel="noopener">@satisfy.loopz on TikTok</a>.` };
// Filled from /api/config when the site runs on Cloudflare with the server; otherwise everything stays on the Free plan.
const ACCT = { server: false, clientId: "", pay: { pro: "", ultra: "" }, me: null, tiktok: null };
const DEV = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
const TIERS = { free: 0, pro: 1, ultra: 2 };
const LIMITS = { free: { maxLen: 30, perDay: 3 }, pro: { maxLen: 180, perDay: Infinity }, ultra: { maxLen: 600, perDay: Infinity } };
const PRICES = { pro: { m: 9.99, y: 79.99 }, ultra: { m: 19.99, y: 159.99 } };
const store = {
  get(k, d) { try { const v = localStorage.getItem("ls_" + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem("ls_" + k, JSON.stringify(v)); } catch (e) {} },
};
const plan = () => {
  const p = ACCT.me ? ACCT.me.plan : DEV && !ACCT.server ? store.get("plan", "free") : "free";   // the plan comes from the server; a local override only works on localhost
  return TIERS[p] != null ? p : "free";
};
const allowed = t => TIERS[plan()] >= TIERS[t || "free"];
const tierName = t => t === "ultra" ? "Ultra" : "Pro";
const nice = k => k.replace("_", " + ").replace(/^./, c => c.toUpperCase());

// ------------------------------------------------------------ shared settings (every generator gets these)
const whenSfx = { when: c => c.sfxOn };
const SONG_F = [
  SEL("durMode", "Video length", [["song", "Rest of the song"], ["custom", "Custom"]], "song"),
  R("dur", "Seconds", 5, 600, 1, 30, { when: c => c.durMode === "custom", maxFn: () => LIMITS[plan()].maxLen }),
];
const COMMON = {
  look: [
    SEL("theme", "Colors", [...Object.keys(THEMES).map(k => [k, nice(k)]), ["custom", "My own colors", "pro"]], "neon"),
    COL("c1", "Color 1", "#ff2bd6", { when: c => c.theme === "custom" }), COL("c2", "Color 2", "#7a5cff", { when: c => c.theme === "custom" }),
    COL("c3", "Color 3", "#00e5ff", { when: c => c.theme === "custom" }), COL("c4", "Color 4", "#00ff9d", { when: c => c.theme === "custom" }),
    SEL("bgMode", "Background", [["black", "Pure black"], ["glow", "Center glow"], ["grad", "Dark gradient"], ["stars", "Starfield"], ["grid", "Retro grid", "pro"], ["solid", "Solid color", "pro"]], "black"),
    COL("bgColor", "Background color", "#0b0b14", { when: c => c.bgMode === "solid" }),
    R("cycles", "Color cycles", 0.5, 8, 0.5, 2),
    R("drift", "Color drift", 0, 1, 0.05, 0.15),
    CHK("glow", "Glow", true), R("glowAmt", "Glow strength", 0.2, 3, 0.1, 1, { when: c => c.glow, tier: "pro" }),
    CHK("trails", "Motion trails", false), R("trailFade", "Trail fade", 0.03, 0.6, 0.01, 0.2, { when: c => c.trails }),
    CHK("pulse", "Pulse to the beat", true), R("pulseAmt", "Pulse strength", 0.2, 3, 0.1, 1, { when: c => c.pulse }),
    R("parts", "Particles", 0, 2, 0.1, 1),
    SEL("partStyle", "Particle shape", [["circle", "Glowing dots"], ["square", "Squares"], ["spark", "Sparks", "pro"]], "circle"),
    { t: "skin", k: "useSkin", label: "Ball picture", def: false, tier: "pro" },
  ],
  drop: [
    CHK("muffle", "Muffle the music until the drop", false),
    CHK("neverStop", "Once the drop hits, the ball never stops", true, { only: "neverStop" }),
    CHK("shake", "Screen shake on the drop", true), CHK("flash", "White flash on the drop", true), CHK("punch", "Zoom punch on the drop", true),
    CHK("confetti", "Confetti", true), R("confettiAmt", "Confetti amount", 0.2, 3, 0.1, 1, { when: c => c.confetti }),
    CHK("slowmo", "Slow motion on the drop", false, { tier: "pro" }),
    TXT("dropText", "Drop text", "", { placeholder: "e.g. HERE IT COMES" }),
    CHK("countdown", "Show a “Drop in…” countdown", false),
  ],
  text: [
    TXT("hook", "Top text", "", { placeholder: "(automatic)" }),
    R("hookSize", "Text size", 36, 120, 2, 64),
    COL("hookColor", "Text color", "#ffffff"),
    SEL("font", "Font", [["bold", "Bold"], ["round", "Rounded", "pro"], ["impact", "Impact", "pro"], ["mono", "Mono", "pro"], ["serif", "Serif", "pro"], ["comic", "Comic", "pro"]], "bold"),
    SEL("textPos", "Text position", [["top", "Top"], ["center", "Middle"], ["bottom", "Bottom"]], "top"),
    CHK("counter", "Show counter", true),
    R("counterScale", "Counter size", 0.5, 1.8, 0.05, 1, { when: c => c.counter }),
    COL("counterColor", "Counter color", "#ffffff", { when: c => c.counter, tier: "pro" }),
    TXT("handle", "Your @", "", { placeholder: "@yourname" }),
    CHK("endCard", "End card", false, { tier: "pro" }),
    TXT("endCardText", "End card text", "Follow for part 2", { when: c => c.endCard, tier: "pro" }),
  ],
  sound: [
    CHK("sfxOn", "Hit sounds on every bounce", false, { tier: "pro" }),
    SEL("sfxType", "Sound", [["pop", "Pop"], ["marimba", "Marimba"], ["glass", "Glass"], ["click", "Click"], ["bass", "Bass thump"]], "marimba", whenSfx),
    SEL("sfxNotes", "Notes", [["rise", "Climb up and down the scale"], ["random", "Random notes"], ["fixed", "Same note"]], "rise", whenSfx),
    SEL("sfxScale", "Scale", [["penta", "Pentatonic"], ["major", "Major"], ["minor", "Minor"]], "penta", whenSfx),
    R("sfxVol", "Hit volume", 0, 1, 0.05, 0.5, whenSfx),
    R("musicVol", "Music volume", 0, 1.5, 0.05, 1),
    SEL("musicFx", "Music moves", [["under", "Underwater + quieter while trapped, clear + loud when it breaks out"], ["react", "Quieter while trapped, swells on hits"], ["build", "Builds up, full on the drop"], ["off", "Steady volume"]], "under"),
    R("musicLo", "Volume while trapped", 0.05, 0.9, 0.05, 0.5, { when: c => c.musicFx !== "off", hint: "The music opens up for a moment on every ring/hit, and for good on the drop." }),
  ],
  export: [
    SEL("aspect", "Shape", [["9:16", "9:16 TikTok / Reels / Shorts"], ["1:1", "1:1 Square", "pro"], ["4:5", "4:5 Instagram feed", "pro"], ["16:9", "16:9 YouTube", "pro"]], "9:16"),
    SEL("res", "Resolution", [[720, "720p"], [1080, "1080p", "pro"], [1440, "1440p", "ultra"], [2160, "4K", "ultra"]], 1080),
    SEL("fps", "Frame rate", [[30, "30 fps"], [60, "60 fps", "pro"]], 60),
    SEL("bitrate", "Quality", [[6, "Good (small file)"], [12, "High"], [20, "Max", "pro"], [40, "Ultra (big file)", "ultra"]], 12),
    R("variations", "Videos per click", 1, 5, 1, 1, { tier: "ultra", hint: "Batch: each video gets a new random seed." }),
    TXT("wmText", "Your own watermark", "", { tier: "ultra", placeholder: "@yourname or brand" }),
    { t: "seed", k: "seed", label: "Random seed", def: 7 },
  ],
};

// ------------------------------------------------------------ values
const VC = store.get("common", {});
const VS = {};
const vals = key => VS[key] || (VS[key] = store.get("v_" + key, {}));
const fieldsFor = key => { const st = STYLES[key]; return [...SONG_F, ...st.settings, ...COMMON.look, ...COMMON.drop.filter(f => !f.only || st[f.only]), ...COMMON.text, ...COMMON.sound, ...COMMON.export]; };
const isStyleField = (key, f) => STYLES[key].settings.includes(f);
const rawVal = (key, f) => { const src = isStyleField(key, f) ? vals(key) : VC; return f.k in src ? src[f.k] : f.def; };
const optOK = o => allowed(o[2]);
function effVal(key, f) {
  let v = rawVal(key, f);
  if (f.tier && !allowed(f.tier)) v = f.def;
  if (f.t === "select") {
    let o = f.opts.find(o => String(o[0]) === String(v)) || f.opts.find(o => String(o[0]) === String(f.def));
    if (!optOK(o)) { const i = f.opts.indexOf(o); o = f.opts.filter((x, j) => j <= i && optOK(x)).pop() || f.opts.find(optOK); }
    v = o[0];
  }
  if (typeof f.def === "number") v = +v;
  if (f.t === "range") v = clamp(v, f.min, f.maxFn ? f.maxFn() : f.max);
  return v;
}
function buildCfg(key) {
  const c = { style: key };
  for (const f of fieldsFor(key)) c[f.k] = effVal(key, f);
  const p = plan(); c.maxLen = LIMITS[p].maxLen;
  c.watermark = p === "free" ? "Made with Loopify Studio" : (p === "ultra" && c.wmText ? c.wmText : "");
  if (!STYLES[key].neverStop) c.neverStop = false;
  c.useSkin = !!(c.useSkin && SKIN);
  return c;
}
function setVal(key, f, v) {
  if (isStyleField(key, f)) { vals(key)[f.k] = v; store.set("v_" + key, vals(key)); }
  else { VC[f.k] = v; store.set("common", VC); }
}

// ------------------------------------------------------------ small UI helpers
function status(t) { const el = $("status"); if (el) el.textContent = t; }
function modal(title, html, buttons = [["OK"]]) {
  const m = document.createElement("div"); m.className = "modal";
  m.innerHTML = `<div><h3>${title}</h3><div class="hint" style="font-size:14px;color:#cfcfe0">${html}</div><div class="btnrow" style="margin-top:16px;justify-content:flex-end"></div></div>`;
  const row = m.querySelector(".btnrow");
  buttons.forEach(([label, fn, primary]) => { const b = document.createElement("button"); b.textContent = label; if (primary) b.className = "primary"; b.onclick = () => { m.remove(); fn && fn(); }; row.append(b); });
  m.onclick = e => { if (e.target === m) m.remove(); };
  document.body.append(m);
}
function upsell(tier, why) {
  modal(`Unlock with ${tierName(tier)}`, `${why}<br><br>${tierName(tier)} is $${PRICES[tier].m}/month or $${PRICES[tier].y}/year.`, [["Not now"], ["See plans", () => location.hash = "#/pricing", true]]);
}
function quota() {
  if (ACCT.me) return ACCT.me.used || 0;
  const d = new Date().toISOString().slice(0, 10), q = store.get("quota", {}); return q.d === d ? q.n : 0;
}
function useQuota() { if (ACCT.server) return; const d = new Date().toISOString().slice(0, 10); store.set("quota", { d, n: quota() + 1 }); }
function quotaLine() {
  if (ACCT.server && !ACCT.me) return `Preview free · <a href="#" data-signin>Sign in with Google</a> to download (${LIMITS.free.perDay} free videos a day)`;
  const p = plan(); if (p !== "free") return `${tierName(p)} plan · unlimited videos`;
  const left = Math.max(0, LIMITS.free.perDay - quota());
  return `Free plan · ${left} of ${LIMITS.free.perDay} videos left today · <a href="#/pricing">Go unlimited</a>`;
}
function refreshQuota() { const q = $("quota"); if (!q) return; q.innerHTML = quotaLine(); q.querySelectorAll("[data-signin]").forEach(a => a.onclick = e => { e.preventDefault(); signIn(); }); }

// ------------------------------------------------------------ account: Google sign-in, plan from the server
const token = () => { const t = store.get("gtok", null); return t && t.exp * 1000 > Date.now() + 60e3 ? t.jwt : null; };
async function api(path, opts = {}) {
  const t = token(), headers = { ...(opts.body ? { "content-type": "application/json" } : {}), ...(t ? { authorization: "Bearer " + t } : {}) };
  const r = await fetch("/api/" + path, { ...opts, headers });
  let data = {}; try { data = await r.json(); } catch (e) {}
  return { status: r.status, data };
}
async function loadMe() {
  if (!ACCT.server || !token()) { ACCT.me = null; return; }
  try { const r = await api("me"); ACCT.me = r.status === 200 ? r.data : null; if (r.status === 401) store.set("gtok", null); } catch (e) { ACCT.me = null; }
}
function afterAccountChange() {
  renderAcct(); refreshQuota();
  if (curKey && location.hash.startsWith("#/make/") && !playing) genPage(curKey);
  else if (location.hash.startsWith("#/pricing")) pricingPage();
  else if (location.hash.startsWith("#/account")) accountPage();
}
function renderAcct() {
  const p = plan(), me = ACCT.me, el = $("acct");
  el.innerHTML = `<span class="planpill ${p}">${p.toUpperCase()}</span>` +
    (me ? `<a class="hint acctlink" href="#/account" title="${esc(me.email)}">${esc(me.name || me.email)} ▾</a><button id="signout">Sign out</button>` : `<button id="signin">Sign in with Google</button>`);
  if ($("signin")) $("signin").onclick = signIn;
  if ($("signout")) $("signout").onclick = () => { store.set("gtok", null); ACCT.me = null; try { google.accounts.id.disableAutoSelect(); } catch (e) {} afterAccountChange(); };
}
let gisReady = null;
function loadGis() {
  return gisReady || (gisReady = new Promise((ok, bad) => {
    const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
    s.onload = () => {
      google.accounts.id.initialize({ client_id: ACCT.clientId, auto_select: true, callback: async r => {
        try {
          const p = JSON.parse(atob(r.credential.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
          store.set("gtok", { jwt: r.credential, exp: p.exp });
        } catch (e) { return; }
        document.querySelectorAll(".modal:not(.ttmodal)").forEach(m => m.remove());   // keep a video that is waiting to be posted
        await loadMe(); afterAccountChange();
        if (!ACCT.me) modal("Sign-in problem", "Google signed you in, but our server couldn't confirm it. Please try again in a minute.");
      } });
      ok();
    };
    s.onerror = () => { gisReady = null; bad(new Error("gis")); };
    document.head.append(s);
  }));
}
async function signIn() {
  if (!ACCT.server || !ACCT.clientId) { modal("Sign in with Google", "Sign-in isn't switched on for this copy of the site yet. You can still preview every generator and make free videos."); return; }
  modal("Sign in", `Sign in with your Google account to make videos and keep your plan on any device.<br><br><div id="gbtn" style="min-height:44px">Loading…</div>
    <div class="hint" style="margin-top:10px">When you buy Pro or Ultra, pay with the same email as this Google account.</div>`, [["Cancel"]]);
  try { await loadGis(); const el = $("gbtn"); if (el) { el.textContent = ""; google.accounts.id.renderButton(el, { theme: "filled_black", size: "large", shape: "pill", text: "signin_with" }); } }
  catch (e) { const el = $("gbtn"); if (el) el.textContent = "Couldn't load Google sign-in. Check your connection or ad blocker and try again."; }
}

// ------------------------------------------------------------ routing
const view = $("view");
function route() {
  stopAll(false); stopListen();
  const h = location.hash ? location.hash.replace(/^#\/?/, "") : location.pathname.replace(/^\/|\/$/g, ""), [page, arg] = h.split("/");
  document.querySelectorAll("[data-nav]").forEach(a => a.classList.toggle("on", a.dataset.nav === (["pricing", "faq", "account"].includes(page) ? page : "home")));
  if (page === "make" && STYLES[arg]) genPage(arg);
  else if (page === "pricing") pricingPage();
  else if (page === "account") accountPage();
  else if (INFO[page]) infoPage(page);
  else homePage();
  window.scrollTo(0, 0);
  renderAcct();
}
window.addEventListener("hashchange", route);

// ------------------------------------------------------------ home
const THUMBS = {};
function homePage() {
  view.innerHTML = `<section class="hero"><h1>Make <span class="grad">satisfying videos</span><br>that hit on the beat drop</h1>
    <p>Pick a generator, add your song, mark the drop and download. It all runs in your browser, so your music is never uploaded.</p></section>
    <div class="grid" id="grid"></div>`;
  const grid = $("grid"), keys = Object.keys(STYLES);
  for (const k of keys) {
    const st = STYLES[k], a = document.createElement("a"); a.className = "card"; a.href = "#/make/" + k;
    const badge = st.isNew ? `<span class="badge new">NEW${st.tier === "pro" ? " · PRO" : ""}</span>` : st.tier === "pro" ? `<span class="badge pro">PRO</span>` : "";
    a.innerHTML = `<canvas width="270" height="360"></canvas>${badge}<div class="meta"><b>${st.name}</b><span>${st.desc}</span></div>`;
    grid.append(a);
    const tc = a.querySelector("canvas");
    if (THUMBS[k]) tc.getContext("2d").drawImage(THUMBS[k], 0, 0);
  }
  // draw missing thumbnails one per frame so the page stays responsive
  const todo = keys.filter(k => !THUMBS[k]);
  const next = () => {
    const k = todo.shift(); if (!k || !$("grid")) return;
    const t = mkCanvas(270, 360);
    try {
      const c = buildCfg(k); c.aspect = "9:16"; c.res = 720; c.hook = " "; c.watermark = ""; c.sfxOn = false; c.endCard = false; c.countdown = false; c.trails = false;
      applyCfg(c); reset(); advance(S.T * 0.55); render();
      t.getContext("2d").drawImage(cv, 0, 160, 720, 960, 0, 0, 270, 360);
      THUMBS[k] = t;
    } catch (e) { console.error(k, e); }
    const card = [...document.querySelectorAll(".card")].find(a => a.getAttribute("href") === "#/make/" + k);
    if (card) card.querySelector("canvas").getContext("2d").drawImage(t, 0, 0);
    requestAnimationFrame(next);
  };
  requestAnimationFrame(next);
}

// ------------------------------------------------------------ generator page
let curKey = null, ROWS = [];
function fieldEl(key, f) {
  const locked = !!(f.tier && !allowed(f.tier)), mx = f.maxFn ? f.maxFn() : f.max;
  let v = locked ? f.def : rawVal(key, f); if (f.t === "range") v = clamp(+v, f.min, mx);
  const lock = locked ? `<span class="lock" data-up="${f.tier}">🔒 ${tierName(f.tier)}</span>` : "";
  const dis = locked ? "disabled" : "";
  const w = document.createElement("div");
  if (f.t === "check") w.innerHTML = `<label class="check ${locked ? "locked" : ""}"><input type="checkbox" ${v ? "checked" : ""} ${dis}> ${f.label}${lock}</label>`;
  else if (f.t === "range") w.innerHTML = `<div class="row ${locked ? "locked" : ""}"><label>${f.label}</label><input type="range" min="${f.min}" max="${mx}" step="${f.step}" value="${v}" ${dis}><output>${v}</output>${lock}</div>` +
    (f.maxFn && mx < f.max ? `<div class="hint">Your plan allows up to ${mx} s. <a href="#/pricing">Pro goes to 3 min</a>.</div>` : "");
  else if (f.t === "select") {
    const opts = f.opts.map(o => { const ok = optOK(o); return `<option value="${esc(o[0])}" ${String(o[0]) === String(effVal(key, f)) ? "selected" : ""} ${ok ? "" : "disabled"}>${esc(o[1])}${ok ? "" : " 🔒 " + tierName(o[2])}</option>`; }).join("");
    w.innerHTML = `<div class="row ${locked ? "locked" : ""}"><label>${f.label}</label><select ${dis}>${opts}</select>${lock}</div>`;
  }
  else if (f.t === "text") w.innerHTML = `<div class="row ${locked ? "locked" : ""}"><label>${f.label}</label><input type="text" value="${esc(v)}" placeholder="${esc(f.placeholder || "")}" maxlength="80" ${dis}>${lock}</div>`;
  else if (f.t === "area") w.innerHTML = `<div class="hint" style="margin-top:6px">${f.label}</div><textarea ${dis}>${esc(v)}</textarea>`;
  else if (f.t === "color") w.innerHTML = `<div class="row ${locked ? "locked" : ""}"><label>${f.label}</label><input type="color" value="${esc(v)}" ${dis}>${lock}</div>`;
  else if (f.t === "seed") w.innerHTML = `<div class="row"><label>${f.label}</label><input type="number" value="${v}"><button type="button" title="New random run">🎲</button></div>`;
  else if (f.t === "skin") w.innerHTML = `<div class="row ${locked ? "locked" : ""}"><label>${f.label}</label><input type="file" accept="image/*" ${dis} style="flex:1;min-width:0">${lock}</div>
      <label class="check ${locked ? "locked" : ""}"><input type="checkbox" class="useskin" ${v ? "checked" : ""} ${dis}> Put the picture on the ball</label>`;
  if (f.hint) w.insertAdjacentHTML("beforeend", `<div class="hint">${f.hint}</div>`);
  const inp = w.querySelector("input:not([type=file]):not(.useskin), select, textarea") || w.querySelector(".useskin");
  const changed = val => { setVal(key, f, val); refreshWhen(); resetAndDraw(); };
  if (f.t === "skin") {
    w.querySelector("input[type=file]").onchange = e => { const file = e.target.files[0]; if (!file) return; const img = new Image();
      img.onload = () => { SKIN = img; w.querySelector(".useskin").checked = true; changed(true); }; img.src = URL.createObjectURL(file); };
    w.querySelector(".useskin").onchange = e => changed(e.target.checked);
  } else if (f.t === "seed") {
    inp.oninput = () => changed(+inp.value || 0);
    w.querySelector("button").onclick = () => { inp.value = Math.floor(Math.random() * 1e6); changed(+inp.value); };
  } else inp.addEventListener("input", () => {
    let val = inp.type === "checkbox" ? inp.checked : inp.value;
    if (typeof f.def === "number") val = +val;
    if (f.t === "range") w.querySelector("output").textContent = inp.value;
    changed(val);
  });
  w.querySelectorAll("[data-up]").forEach(l => l.onclick = e => { e.preventDefault(); upsell(l.dataset.up, `“${f.label}” is a ${tierName(l.dataset.up)} setting.`); });
  ROWS.push({ f, w });
  return w;
}
function refreshWhen() { const c = buildCfg(curKey); for (const { f, w } of ROWS) if (f.when) w.hidden = !f.when(c); }
function section(title, fields, key, open) {
  const d = document.createElement("details"); d.className = "sec"; if (open) d.open = true;
  d.innerHTML = `<summary>${title}</summary><div class="body"></div>`;
  const body = d.querySelector(".body"); fields.forEach(f => body.append(fieldEl(key, f)));
  return d;
}
function genPage(key) {
  curKey = key; ROWS = [];
  const st = STYLES[key], lockedStyle = !allowed(st.tier);
  view.innerHTML = `<div class="gen"><aside class="side"><fieldset id="panel" style="border:0;padding:0;margin:0;min-width:0">
      <a href="#/" class="hint" style="text-decoration:none">← All generators</a>
      <h2>${st.name}</h2><p class="sub">${st.desc}</p>
      ${lockedStyle ? `<div class="sec" style="padding:10px 14px;border-color:var(--accent)">🔒 This is a <b>Pro</b> generator. Preview it free; <a href="#/pricing">upgrade</a> to download.</div>` : ""}
      <details class="sec" open><summary>Song &amp; beat drop</summary><div class="body" id="songBody">
        <div class="row"><input type="file" id="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.aac"></div>
        <canvas id="wave" width="1000" height="172"></canvas>
        <div class="seg"><label><input type="radio" name="mark" value="drop" checked><span>Click sets the drop</span></label><label><input type="radio" name="mark" value="start"><span>Click sets the start</span></label></div>
        <div class="hint" id="markInfo" style="margin-top:6px"></div>
        <div class="btnrow"><button type="button" id="listen" disabled>▶ Listen</button><button type="button" id="hearDrop" disabled>Hear drop</button><button type="button" id="autoDrop" disabled>Find drop</button><button type="button" id="noDrop" disabled>No drop</button></div>
      </div></details>
    </fieldset></aside>
    <main class="stagewrap"><div class="stage" id="stage"></div>
      <div class="controls"><button id="play" class="primary">▶ Preview</button><button id="stop" disabled>■ Stop</button><button id="rec" class="primary">● Make video</button>${ttShown() ? `<button id="tt">♪ Post to TikTok</button>` : ""}<button id="random">🎲 Surprise me</button></div>
      <div class="bar"><i id="prog"></i></div><div class="status" id="status"></div><div class="quota" id="quota"></div>
    </main></div>`;
  const panel = $("panel");
  SONG_F.forEach(f => $("songBody").append(fieldEl(key, f)));
  panel.append(section(`${st.name} settings`, st.settings, key, true));
  panel.append(section("Look", COMMON.look, key, false));
  panel.append(section("The drop", COMMON.drop.filter(f => !f.only || st[f.only]), key, false));
  panel.append(section("Text", COMMON.text, key, false));
  panel.append(section("Sound effects", COMMON.sound, key, false));
  panel.append(section("Export", COMMON.export, key, false));
  panel.append(presetSection(key));
  $("stage").append(cv);
  wireSong(); wireControls();
  refreshWhen(); updateMarkInfo(); drawWave(); resetAndDraw();
  refreshQuota();
  status(song ? `Song: “${songName}”. Hit Preview, then Make video.` : "Add a song and mark the beat drop, or preview it silent.");
}
function presetSection(key) {
  const d = document.createElement("details"); d.className = "sec";
  const locked = !allowed("pro"), P = store.get("presets_" + key, {});
  d.innerHTML = `<summary>Presets</summary><div class="body">
    <div class="row ${locked ? "locked" : ""}"><label>Saved</label><select id="presetSel" ${locked ? "disabled" : ""}><option value="">(choose)</option>${Object.keys(P).map(n => `<option>${esc(n)}</option>`).join("")}</select>${locked ? `<span class="lock" data-up="pro">🔒 Pro</span>` : ""}</div>
    <div class="btnrow"><button type="button" id="pLoad" ${locked ? "disabled" : ""}>Load</button><button type="button" id="pSave" ${locked ? "disabled" : ""}>Save current</button><button type="button" id="pDel" ${locked ? "disabled" : ""}>Delete</button><button type="button" id="pReset">Reset to defaults</button></div></div>`;
  const sel = () => d.querySelector("#presetSel").value;
  d.querySelector("#pLoad").onclick = () => { const p = store.get("presets_" + key, {})[sel()]; if (!p) return; store.set("v_" + key, p.s); VS[key] = p.s; Object.assign(VC, p.c); store.set("common", VC); genPage(key); };
  d.querySelector("#pSave").onclick = () => { const n = (prompt("Name this preset:") || "").trim().slice(0, 40); if (!n) return; const all = store.get("presets_" + key, {}); all[n] = { s: { ...vals(key) }, c: { ...VC } }; store.set("presets_" + key, all); genPage(key); };
  d.querySelector("#pDel").onclick = () => { const all = store.get("presets_" + key, {}); delete all[sel()]; store.set("presets_" + key, all); genPage(key); };
  d.querySelector("#pReset").onclick = () => modal("Reset settings?", `Put every ${STYLES[key].name} setting back to its default?`, [["Cancel"], ["Reset", () => { VS[key] = {}; store.set("v_" + key, {}); genPage(key); }, true]]);
  d.querySelectorAll("[data-up]").forEach(l => l.onclick = e => { e.preventDefault(); upsell("pro", "Saved presets are a Pro feature."); });
  return d;
}

// ------------------------------------------------------------ song panel
let previewSrc = null, previewSrcStart = null, previewFrom = 0;
function drawWave() {
  const wv = $("wave"); if (!wv) return; const c = wv.getContext("2d"), Wd = wv.width, Hd = wv.height; c.clearRect(0, 0, Wd, Hd);
  if (!env) { c.fillStyle = "#555"; c.font = "26px system-ui"; c.fillText("Add a song to see it here", 24, Hd / 2 + 8); return; }
  const dur = song.duration, bw = Wd / env.length, x = t => t / dur * Wd, end = startOff + Math.min(song.duration - startOff, cfg.maxLen || 600);
  env.forEach((v, i) => { const h = v / envMax * (Hd - 20), t = i / 20; c.fillStyle = t < startOff || t > end ? "#2a2a38" : "#5d5d80"; c.fillRect(i * bw, (Hd - h) / 2, Math.max(1, bw), h); });
  c.fillStyle = "#fff"; c.fillRect(x(startOff) - 2, 0, 4, Hd);
  if (dropAt != null) { c.fillStyle = "#ff3d8b"; c.fillRect(x(dropAt) - 3, 0, 6, Hd); }
  if (previewSrc && LISTEN) { const p = LISTEN.currentTime; if (p >= 0 && p <= dur) { c.fillStyle = "#00e5ff"; c.fillRect(x(p) - 2, 0, 4, Hd); } }
}
function updateMarkInfo() {
  const el = $("markInfo"); if (!el) return;
  if (!song) { el.textContent = "No song yet (the preview is silent)."; return; }
  const cap = LIMITS[plan()].maxLen, rest = song.duration - startOff;
  el.innerHTML = `Start ${fmt(startOff)} · Drop ${dropAt == null ? "none" : `${fmt(dropAt)} (${(dropAt - startOff).toFixed(1)} s into the video)`} · Song ${fmt(song.duration)}` +
    (rest > cap ? `<br>${plan() === "free" ? "Free" : tierName(plan())} videos stop at ${fmt(cap)}.${plan() === "free" ? ` <a href="#/pricing">Pro goes up to 3 min.</a>` : ""}` : "") +
    (dropAt != null && dropAt - startOff > cap ? `<br><b style="color:#ff8fa3">The drop is past the end. Move the start closer to it.</b>` : "");
}
// Listening uses a plain <audio> player: it works on every browser (and on iPhones in silent mode), unlike Web Audio.
let LISTEN = null, listenEnd = null;
function stopListen() {
  if (LISTEN) LISTEN.pause(); previewSrc = null; previewSrcStart = null; listenEnd = null;
  if ($("listen")) $("listen").textContent = "▶ Listen"; drawWave();
}
function listenFrom(t, len) {
  stopListen(); if (!LISTEN) return status("Pick the song file again to listen.");
  LISTEN.currentTime = t; LISTEN.volume = 1; listenEnd = len ? t + len : null;
  const p = LISTEN.play();
  previewSrc = LISTEN; previewSrcStart = 0;
  if (p && p.catch) p.catch(err => { stopListen(); status("Your browser blocked the sound (" + err.name + "). Click Listen again, and check the tab isn't muted."); });
  $("listen").textContent = "■ Stop";
  const tick = () => {
    if (previewSrc !== LISTEN) return;
    if (LISTEN.ended || (listenEnd != null && LISTEN.currentTime >= listenEnd)) return stopListen();
    drawWave(); requestAnimationFrame(tick);
  }; requestAnimationFrame(tick);
}
function songChanged() { ["listen", "hearDrop", "autoDrop", "noDrop"].forEach(id => $(id) && ($(id).disabled = !song)); updateMarkInfo(); drawWave(); resetAndDraw(); for (const k in THUMBS) delete THUMBS[k]; }
function wireSong() {
  $("file").onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    status("Reading song…");
    try {
      stopListen(); if (LISTEN) URL.revokeObjectURL(LISTEN.src);
      LISTEN = new Audio(URL.createObjectURL(f)); LISTEN.preload = "auto";
      const a = ac(); a.resume();
      loadSong(await a.decodeAudioData(await f.arrayBuffer()), f.name.replace(/\.[^.]+$/, ""));
      songChanged();
      status(`Loaded “${songName}”. ${dropAt != null ? "Drop guessed at " + fmt(dropAt) + ". Check it with Hear drop." : "No clear drop found. Click the waveform to set it."}`);
    } catch (err) { status("Couldn't read that file. Try an MP3, M4A or WAV."); }
  };
  $("wave").onclick = e => {
    if (!song) return;
    const r = e.target.getBoundingClientRect(), t = clamp((e.clientX - r.left) / r.width * song.duration, 0, song.duration);
    if (document.querySelector("input[name=mark]:checked").value === "drop") dropAt = Math.round(t * 10) / 10;
    else { startOff = Math.round(t * 10) / 10; if (dropAt != null && dropAt <= startOff) dropAt = null; }
    updateMarkInfo(); drawWave(); resetAndDraw();
  };
  $("listen").onclick = () => previewSrc ? stopListen() : listenFrom(startOff);
  $("hearDrop").onclick = () => { if (dropAt != null) listenFrom(Math.max(0, dropAt - 4), 7); };
  $("autoDrop").onclick = () => { dropAt = findDrop(env, song.duration); updateMarkInfo(); drawWave(); resetAndDraw(); status(dropAt == null ? "No clear drop found. Click the waveform to set it yourself." : "Drop guessed at " + fmt(dropAt)); };
  $("noDrop").onclick = () => { dropAt = null; updateMarkInfo(); drawWave(); resetAndDraw(); };
  songChanged();
}

// ------------------------------------------------------------ hit sounds (synthesized, mixed into the recording)
const SCALES = { penta: [0, 2, 4, 7, 9], major: [0, 2, 4, 5, 7, 9, 11], minor: [0, 2, 3, 5, 7, 8, 10] };
function noteFreq(i) { const sc = SCALES[cfg.sfxScale] || SCALES.penta, n = sc.length, o = Math.floor(i / n), d = sc[((i % n) + n) % n]; return 220 * Math.pow(2, (o * 12 + d) / 12); }
let lastHit = -1;
function playHit(a, when, ev, bus) {
  if (when - lastHit < 0.03 && ev.note == null) return; lastHit = when;
  let idx;
  if (ev.note != null) idx = ev.note % 16;
  else if (cfg.sfxNotes === "random") idx = Math.floor(S.rng() * 11);
  else if (cfg.sfxNotes === "fixed") idx = 4;
  else { const n = S.note++ % 20; idx = n < 11 ? n : 20 - n; }
  const f = noteFreq(idx), v = cfg.sfxVol * Math.min(1.5, ev.v) * 0.6, type = cfg.sfxType;
  const tone = (wave, freq, gain, decay, freqEnd) => {
    const o = a.createOscillator(), gn = a.createGain(); o.type = wave; o.frequency.setValueAtTime(freq, when);
    if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, when + decay * 0.5);
    gn.gain.setValueAtTime(0.0001, when); gn.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), when + 0.005); gn.gain.exponentialRampToValueAtTime(0.0001, when + decay);
    o.connect(gn); gn.connect(bus); o.start(when); o.stop(when + decay + 0.05);
  };
  if (type === "pop") tone("sine", f * 2.4, v, 0.16, f * 1.2);
  else if (type === "glass") { tone("triangle", f * 2, v * 0.8, 0.9); tone("sine", f * 5.4, v * 0.25, 0.5); }
  else if (type === "click") tone("square", f * 4, v * 0.35, 0.04);
  else if (type === "bass") tone("sine", f * 0.5, v * 1.2, 0.3, f * 0.25);
  else { tone("sine", f, v, 0.45); tone("sine", f * 4, v * 0.25, 0.12); }
}

// ------------------------------------------------------------ playback + recording
let playing = false, src = null, mr = null, raf = 0, seedOverride = null;
function resetAndDraw() { if (playing || !curKey) return; cfg = buildCfg(curKey); reset(); render(); if ($("prog")) $("prog").style.width = "0"; drawWave(); }
function setBusy(b) {
  if ($("panel")) $("panel").disabled = b;
  ["play", "rec", "tt", "random"].forEach(id => $(id) && ($(id).disabled = b)); if ($("stop")) $("stop").disabled = !b;
}
function stopAll(finished) {
  playing = false; cancelAnimationFrame(raf);
  if (src) { try { src.stop(); } catch (e) {} src = null; }
  if (mr && mr.state !== "inactive") { if (finished) mr.stop(); else { mr.onstop = null; mr.stop(); status("Recording cancelled."); } }
  setBusy(false);
}
function pickMime() {
  const opts = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  return opts.find(m => window.MediaRecorder && MediaRecorder.isTypeSupported(m)) || "";
}
function start(rec, onDone, onBlob) {   // onBlob: hand the finished video over (TikTok posting) instead of downloading it
  stopListen(); stopAll(false);
  cfg = buildCfg(curKey); if (seedOverride != null) cfg.seed = seedOverride; if (onBlob) cfg.watermark = ""; reset(); render();
  const a = ac(); a.resume();
  const master = a.createGain(); master.connect(a.destination);
  const filt = a.createBiquadFilter(); filt.type = "lowpass"; filt.frequency.value = cfg.muffle ? 22000 : S.cut; filt.Q.value = 0.9;
  const mg = a.createGain(); mg.gain.value = cfg.musicVol * S.vol; filt.connect(mg); mg.connect(master);
  const bus = a.createGain(); bus.connect(master);
  const lead = 0.25, t0 = a.currentTime + lead;
  if (song) {
    src = a.createBufferSource(); src.buffer = song; src.connect(filt); src.start(t0, startOff, S.dur);
    if (cfg.muffle && S.drop != null) { filt.frequency.setValueAtTime(500, a.currentTime); filt.frequency.setValueAtTime(500, t0 + S.drop - 0.03); filt.frequency.exponentialRampToValueAtTime(22000, t0 + S.drop + 0.04); }
  }
  if (rec) {
    if (!window.MediaRecorder || !cv.captureStream) { status("This browser can't record video. Try Chrome or Edge on a computer."); return; }
    const tracks = [...cv.captureStream(cfg.fps).getVideoTracks()];
    if (song || cfg.sfxOn) { const dest = a.createMediaStreamDestination(); master.connect(dest); tracks.push(...dest.stream.getAudioTracks()); }
    const mime = pickMime(), chunks = [];   // own list per recording, so a cancelled one can't leak into the next
    mr = new MediaRecorder(new MediaStream(tracks), { mimeType: mime || undefined, videoBitsPerSecond: cfg.bitrate * 1e6, audioBitsPerSecond: 192000 });
    mr.ondataavailable = e => e.data.size && chunks.push(e.data);
    const seed = cfg.seed;
    mr.onstop = () => {
      const type = mr.mimeType || mime || "video/webm", ext = type.includes("mp4") ? "mp4" : "webm";
      const blob = new Blob(chunks, { type });
      if (onBlob) { if (plan() === "free") useQuota(); if ($("quota")) refreshQuota(); status("Your video is ready to post."); return onBlob(blob, type); }
      const url = URL.createObjectURL(blob), dl = $("dl");
      dl.href = url; dl.download = `loopify-${curKey}-${(songName || "silent").replace(/[^\w-]+/g, "_").slice(0, 40)}-${seed}.${ext}`; dl.click();
      if (plan() === "free") useQuota();
      if ($("quota")) refreshQuota();
      status(`Done! Your video downloaded (${(blob.size / 1048576).toFixed(1)} MB, ${ext.toUpperCase()}).${ext === "webm" ? " WebM works on TikTok. If your phone won't play it, open it in CapCut." : ""}`);
      onDone && onDone();
    };
    mr.start(500);
  }
  playing = true; setBusy(true); lastHit = -1;
  status(rec ? "Recording… keep this tab open and in front until it finishes." : "Previewing…");
  const wall0 = performance.now(), ac0 = a.currentTime; let wallClock = false, lastVol = S.vol, lastCut = S.cut;
  const loop = () => {
    if (!playing || !$("prog")) return;
    const wall = (performance.now() - wall0) / 1000;
    if (!wallClock && wall > 0.8 && a.currentTime - ac0 < 0.2) { wallClock = true; if (song) status("No sound is playing: your browser hasn't started audio. Click anywhere on the page, check the tab isn't muted, then try again."); }   // audio clock stuck
    const target = Math.max(0, wallClock ? wall - lead : a.currentTime - t0);
    advance(target);
    mg.gain.setTargetAtTime(cfg.musicVol * S.vol, a.currentTime, S.vol > lastVol ? 0.02 : 0.12); lastVol = S.vol;   // fast swell up, slower dip down
    if (!cfg.muffle) filt.frequency.setTargetAtTime(S.cut, a.currentTime, S.cut > lastCut ? 0.015 : 0.09); lastCut = S.cut;
    for (const ev of SFXQ.splice(0)) playHit(a, Math.max(a.currentTime, wallClock ? a.currentTime : t0 + ev.at), ev, bus);
    render();
    $("prog").style.width = `${clamp(target / S.dur, 0, 1) * 100}%`;
    if (target >= S.dur + (rec ? 0.4 : 0.6)) { stopAll(true); if (!rec) status("Preview finished. Happy with it? Hit Make video."); return; }
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);
}
// May this user record now? Shows the right message (sign in, upgrade, limit) and returns false if not.
async function mayRecord() {
  const st = STYLES[curKey];
  ac().resume();   // keep the click's permission to play audio before any await
  if (ACCT.server && !token()) { ACCT.me = null; renderAcct(); return void modal("Sign in to download", `Previews are free for everyone. To download videos, sign in with Google. Free accounts get ${LIMITS.free.perDay} videos a day.`, [["Not now"], ["Sign in", signIn, true]]); }
  if (!ACCT.server && !allowed(st.tier)) return void upsell("pro", `${st.name} is a Pro generator. You can preview it free, but downloading needs Pro.`);
  if (!ACCT.server && plan() === "free" && quota() >= LIMITS.free.perDay) return void upsell("pro", `You've made your ${LIMITS.free.perDay} free videos today. Pro makes unlimited videos with no watermark.`);
  if (ACCT.server) {   // the server has the final say on plan and daily count
    $("rec").disabled = true; status("Checking your plan…");
    let r; try { r = await api("use", { method: "POST", body: JSON.stringify({ style: curKey }) }); } catch (e) { r = { status: 0, data: {} }; }
    $("rec").disabled = false;
    if (r.status === 401) { store.set("gtok", null); ACCT.me = null; renderAcct(); refreshQuota(); return void signIn(); }
    if (r.data && r.data.plan && ACCT.me) { const changed = ACCT.me.plan !== r.data.plan; ACCT.me.plan = r.data.plan; ACCT.me.used = r.data.used || 0; renderAcct(); refreshQuota(); if (changed) { afterAccountChange(); return void status(`Your plan is now ${r.data.plan.toUpperCase()}. Settings updated, hit Make video again.`); } }
    if (r.status === 403) return void (r.data.error === "pro_style" ? upsell("pro", `${st.name} is a Pro generator.`) : upsell("pro", `You've made your ${LIMITS.free.perDay} free videos today. Pro makes unlimited videos with no watermark.`));
    if (r.status !== 200) { status("Couldn't reach the server. Check your connection and try again."); return false; }
  }
  return true;
}
async function makeVideos() {
  if (!(await mayRecord())) return;
  const c = buildCfg(curKey), n = c.variations || 1, base = c.seed;
  let i = 0;
  const run = () => { seedOverride = n > 1 ? base + i * 101 : null; start(true, () => { i++; seedOverride = null; if (i < n) { status(`Video ${i} of ${n} done. Starting the next one…`); setTimeout(run, 600); } }); };
  run();
}
function surprise() {
  const r = Math.random, pick = a => a[Math.floor(r() * a.length)], key = curKey, st = STYLES[key];
  const setF = (f, v) => setVal(key, f, v);
  const look = Object.fromEntries(COMMON.look.map(f => [f.k, f]));
  setF(look.theme, pick(look.theme.opts.filter(optOK))[0]);
  setF(look.bgMode, pick(look.bgMode.opts.filter(optOK))[0]);
  setF(look.cycles, pick([1, 1.5, 2, 3, 4]));
  setF(look.trails, r() < 0.25);
  for (const f of st.settings) {
    if (r() < 0.5 || (f.tier && !allowed(f.tier))) continue;
    if (f.t === "range") { const v = f.min + (f.max - f.min) * (0.2 + 0.6 * r()); setF(f, Math.round(v / f.step) * f.step); }
    else if (f.t === "select") setF(f, pick(f.opts.filter(optOK))[0]);
  }
  VC.seed = Math.floor(r() * 1e6); store.set("common", VC);
  genPage(key); status("New random look! Hit Preview.");
}
function wireControls() {
  $("play").onclick = () => start(false);
  $("rec").onclick = makeVideos;
  if ($("tt")) $("tt").onclick = ttStart;
  $("stop").onclick = () => { stopAll(false); resetAndDraw(); status("Stopped."); };
  $("random").onclick = surprise;
}

// ------------------------------------------------------------ pricing
let yearly = store.get("yearly", false);
function pricingPage() {
  const tiers = [
    { k: "free", name: "Free", tag: "Try every basic generator", cta: "Start making videos", feats: [
      `${LIMITS.free.perDay} videos a day`, "5 generators", "720p · 30 fps", "Videos up to 30 seconds", "Your own music + beat-drop marker", "All the basic settings", "Small “Made with Loopify Studio” watermark"] },
    { k: "pro", name: "Pro", tag: "For creators posting every day", cta: "Get Pro", hot: true, feats: [
      "Unlimited videos", "All 10 generators + every new one", "Every setting unlocked (2× more control)", "1080p · 60 fps, no watermark", "Videos up to 3 minutes",
      "Hit sounds on every bounce", "Your own colors, fonts and ball pictures", "Slow-mo drop, end cards, saved presets", "Square, 4:5 and 16:9 shapes"] },
    { k: "ultra", name: "Ultra", tag: "For pages and agencies", cta: "Get Ultra", top: true, feats: [
      "Everything in Pro", "1440p and 4K export", "Up to 5 videos per click (batch)", "Your own watermark or @handle stamp", "Videos up to 10 minutes", "Max-quality export", "Early access to new generators", "Priority support"] },
  ];
  const price = k => {
    if (k === "free") return { main: "$0", sub: "forever", alt: "" };
    const p = PRICES[k];
    return yearly ? { main: "$" + (p.y / 12).toFixed(2), sub: "/month", alt: `$${p.y} billed yearly · save ${Math.round((1 - p.y / (p.m * 12)) * 100)}%` } : { main: "$" + p.m, sub: "/month", alt: `or $${p.y}/year` };
  };
  view.innerHTML = `<section class="hero" style="padding-bottom:12px"><h1>Simple <span class="grad">pricing</span></h1><p>Start free. Upgrade when you want unlimited, watermark-free videos.</p></section>
    <div class="pricing"><div class="toggle"><div><button id="tm" class="${yearly ? "" : "on"}">Monthly</button><button id="ty" class="${yearly ? "on" : ""}">Yearly <span class="save">-33%</span></button></div></div>
    <div class="tiers">${tiers.map(t => { const p = price(t.k), cur = plan() === t.k; return `<div class="tier ${t.hot ? "hot" : ""} ${t.top ? "best" : ""}">${t.hot ? `<div class="flag">MOST POPULAR</div>` : ""}
      <h3>${t.name}</h3><div class="tag">${t.tag}</div><div class="price">${p.main} <small>${p.sub}</small></div><div class="alt">${p.alt}</div>
      <button class="cta ${t.hot ? "primary" : ""}" data-buy="${t.k}" ${cur ? "disabled" : ""}>${cur ? "Your plan" : t.cta}</button>
      <ul>${t.feats.map(f => `<li>${f}</li>`).join("")}</ul></div>`; }).join("")}</div>
    <p class="fine">Cancel anytime. Videos are made in your browser, so speed depends on your device. Only use music you have the rights to.</p></div>`;
  $("tm").onclick = () => { yearly = false; store.set("yearly", false); pricingPage(); };
  $("ty").onclick = () => { yearly = true; store.set("yearly", true); pricingPage(); };
  document.querySelectorAll("[data-buy]").forEach(b => b.onclick = () => {
    const k = b.dataset.buy; if (k === "free") { location.hash = "#/"; return; }
    const link = ACCT.pay[k];
    if (!link) return modal(`${tierName(k)} is almost here`, "Paid plans open very soon. Everything on the Free plan works right now.");
    if (!ACCT.me) return modal("Sign in first", `Sign in with Google first, then pay with the <b>same email</b>. That's how your ${tierName(k)} plan finds your account.`, [["Not now"], ["Sign in", signIn, true]]);
    modal(`Get ${tierName(k)}`, `On the next page pick <b>${yearly ? "Yearly" : "Monthly"}</b> and pay with <b>${esc(ACCT.me.email)}</b> (the email you signed in with). Your plan switches on within a minute. Reload this page after paying.`,
      [["Cancel"], ["Continue to checkout", () => window.open(link, "_blank", "noopener"), true]]);
  });
}

// ------------------------------------------------------------ account
function accountPage() {
  const me = ACCT.me, p = plan(), L = LIMITS[p];
  const card = (h, body) => `<div class="sec" style="padding:18px 20px;margin-bottom:14px"><h3 style="margin:0 0 10px">${h}</h3>${body}</div>`;
  let html = `<section class="hero" style="padding-bottom:10px"><h1>Your <span class="grad">account</span></h1></section><div class="doc">`;
  if (!ACCT.server) html += card("Accounts aren't switched on here", `<p>This copy of the site runs without the account server. You can still make free videos.</p>`);
  else if (!me) html += card("Sign in", `<p>Loopify Studio uses <b>Sign in with Google</b>. There's no separate password to make, remember or reset: Google keeps your account safe.</p>
      <p><button class="primary" id="accSignin">Sign in with Google</button></p>
      <p class="hint">Forgot your password or want to change it? Do that in your <a href="https://myaccount.google.com/security" target="_blank" rel="noopener">Google account</a>.</p>`);
  else {
    html += card("Profile", `<p><b>${esc(me.name || "")}</b><br><span class="hint">${esc(me.email)}</span></p>
      <p class="hint">You sign in with Google, so your password, 2-step verification and recovery options live in your <a href="https://myaccount.google.com/security" target="_blank" rel="noopener">Google account</a>.</p>
      <div class="btnrow"><button id="accOut">Sign out</button></div>`);
    html += card("Plan", `<p><span class="planpill ${p}">${p.toUpperCase()}</span></p>
      <ul class="feats"><li>${p === "free" ? `${Math.max(0, LIMITS.free.perDay - quota())} of ${LIMITS.free.perDay} free videos left today` : "Unlimited videos"}</li>
      <li>Videos up to ${L.maxLen >= 60 ? L.maxLen / 60 + " min" : L.maxLen + " s"}</li><li>${p === "free" ? "720p with a small watermark" : p === "pro" ? "Up to 1080p 60fps, no watermark" : "Up to 4K, no watermark, your own stamp"}</li></ul>
      <div class="btnrow">${p === "ultra" ? "" : `<a class="btn primary" href="#/pricing">${p === "free" ? "Upgrade" : "Go Ultra"}</a>`}</div>`);
    html += card("Billing &amp; cancelling", p === "free" ? `<p>You're on the Free plan, so there's nothing to pay or cancel.</p>` :
      `<p>Payments are handled by <b>Payhip</b>, our checkout partner. We never see your card.</p>
      <ol><li>Open the receipt email Payhip sent to <b>${esc(me.email)}</b> when you subscribed.</li><li>Click the link to manage your membership and choose <b>Cancel</b>.</li><li>Your plan goes back to Free as soon as Payhip tells us. You won't be charged again.</li></ol>
      <p class="hint">Can't find the email? ${CONFIG.support}</p>`);
    if (ttShown()) html += card("TikTok", `<div id="ttCard"><p class="hint">Checking…</p></div>`);
    html += card("Delete my data", `<p>This removes your plan record, video counts and any TikTok connection from our server. Your videos are already on your device and stay there.</p>
      ${p === "free" ? "" : `<p class="hint">Cancel your ${tierName(p)} plan first (see above).</p>`}
      <div class="btnrow"><button id="accDel" ${p === "free" ? "" : "disabled"}>Delete my data</button></div>`);
  }
  html += `<p class="hint" style="text-align:center"><a href="#/faq">FAQ</a> · <a href="#/terms">Terms</a> · <a href="#/privacy">Privacy</a></p></div>`;
  view.innerHTML = html;
  if ($("accSignin")) $("accSignin").onclick = signIn;
  if ($("accOut")) $("accOut").onclick = () => $("signout") && $("signout").click();
  if (ACCT.me && ttShown()) ttAccountCard();
  if ($("accDel")) $("accDel").onclick = () => modal("Delete your data?", "This permanently deletes your plan record and video counts from Loopify Studio. It can't be undone. You can sign in again later as a new Free user.",
    [["Cancel"], ["Delete", async () => {
      const r = await api("me", { method: "DELETE" }).catch(() => ({ status: 0 }));
      if (r.status === 200) { store.set("gtok", null); ACCT.me = null; try { google.accounts.id.disableAutoSelect(); } catch (e) {} afterAccountChange(); modal("Deleted", "Your data was deleted and you've been signed out."); }
      else if (r.status === 409) modal("Cancel your plan first", "You still have a paid plan. Cancel it on Payhip first, then delete your data.");
      else modal("Couldn't delete", "Something went wrong. Please try again in a minute.");
    }, true]]);
}

// ------------------------------------------------------------ FAQ, terms, privacy
const UPDATED = "9 December 2026";
const INFO = {
  faq: { title: "FAQ", html: () => {
    const qa = [
      ["How does it work?", "Pick a generator, add a song, mark the beat drop (or let us find it), tweak the settings and hit <b>Make video</b>. Everything is made right in your browser and the video downloads to your device."],
      ["Is my music uploaded anywhere?", "No. Your song never leaves your device, unless you choose <b>Post to TikTok</b>, which sends the finished video to TikTok. We only see your Google email (to know your plan) and how many videos you made today."],
      ["Why do I need to sign in?", "Previews are free for everyone. Signing in with Google lets us count your free videos and unlock Pro or Ultra if you buy them. There's no password to make: Google handles that."],
      ["How do I change or reset my password?", "There isn't a Loopify password. You sign in with Google, so change your password in your <a href=\"https://myaccount.google.com/security\" target=\"_blank\" rel=\"noopener\">Google account</a>."],
      ["What do I get for free?", `${LIMITS.free.perDay} videos a day, the 5 basic generators, 720p, videos up to 30 seconds, and a small “Made with Loopify Studio” watermark.`],
      ["What do Pro and Ultra add?", `Pro ($${PRICES.pro.m}/mo or $${PRICES.pro.y}/yr): unlimited videos, all generators, 1080p 60fps, no watermark, up to 3 minutes, hit sounds and more. Ultra ($${PRICES.ultra.m}/mo or $${PRICES.ultra.y}/yr): everything in Pro plus 4K, batches of 5, your own watermark and up to 10 minutes. See <a href="#/pricing">pricing</a>.`],
      ["How do I pay?", "Checkout is run by Payhip. Sign in here first, then pay with the <b>same email</b> as your Google account so your plan finds you. It switches on within a minute; reload the page."],
      ["How do I cancel?", "Open the receipt email from Payhip and use its link to manage your membership, then cancel. Your plan returns to Free right away and you won't be charged again. Details are on your <a href=\"#/account\">account page</a>."],
      ["Do you give refunds?", "No. All payments are final, so try the Free plan first to make sure it works for you. You can cancel any time to stop future payments. This doesn't affect any refund rights your local law gives you."],
      ["I can't hear the song", "Click <b>▶ Listen</b> once (browsers only play sound after a click), check the tab isn't muted, and turn your volume up. On iPhone, also check the silent switch."],
      ["The drop is in the wrong place", "Click <b>Hear drop</b> to check it. To move it, keep “Click sets the drop” selected and click the waveform where the drop really hits."],
      ["Why is my video a .webm file?", "Some browsers (like Firefox) can't make MP4s. WebM works on TikTok and YouTube; for Instagram, open it in CapCut and export. Chrome and Edge make MP4 directly."],
      ["Can I make videos on my phone?", "Yes, but a computer is faster and more reliable for long or 4K videos. Keep the tab open and in front while it records."],
      ["Can I post the videos and make money from them?", "Yes, the videos are yours. Just make sure you have the rights to the music you use."],
      ["Something's broken", CONFIG.support],
    ];
    return qa.map(([q, a]) => `<details class="sec faq"><summary>${q}</summary><div class="body"><p>${a}</p></div></details>`).join("");
  } },
  terms: { title: "Terms of service", html: () => `<p class="hint">Last updated ${UPDATED}</p>
    <h3>1. What this is</h3><p>Loopify Studio (“we”) is a website that lets you make music-synced satisfying videos in your browser. By using it you agree to these terms. If you don't agree, please don't use the site.</p>
    <h3>2. Your account</h3><p>You sign in with Google. Keep your Google account secure; you're responsible for what happens under it. You must be old enough to use Google services in your country, and if you're under 18, a parent or guardian must agree to these terms and handle any payment.</p>
    <h3>3. Plans and payments</h3><p>The Free plan has daily limits and a watermark. Pro and Ultra are subscriptions sold through Payhip at the prices shown on the pricing page, billed monthly or yearly until you cancel. Payhip's own terms also apply to the payment.</p>
    <h3>4. Cancelling and refunds</h3><p>You can cancel any time from the link in your Payhip receipt email. Cancelling stops future payments, and your plan returns to Free. All payments are final and we don't give refunds, including for partly used months or years. Nothing here limits rights you have under your local consumer law.</p>
    <h3>5. Your videos and your music</h3><p>The videos you make are yours. You're responsible for the songs and pictures you add: only use music and images you have the right to use, and follow the rules of the platforms you post to. We don't store your songs or videos. If you connect TikTok, you decide what gets posted: nothing is sent until you press the button, and TikTok's own terms apply to the post.</p>
    <h3>6. Fair use</h3><p>Don't try to break, overload, or get around the limits or watermark of the site, resell access, or use it for anything illegal. We may suspend accounts that do.</p>
    <h3>7. No guarantees</h3><p>We work hard to keep the site running, but it's provided “as is”. We can't promise it will always be available or that every video will go viral. To the extent the law allows, we aren't liable for indirect losses, and our total liability is limited to what you paid us in the last 12 months.</p>
    <h3>8. Changes</h3><p>We may update the site, the plans or these terms. If a change matters, we'll show it on the site before it applies. Price changes never affect a period you've already paid for.</p>
    <h3>9. Contact</h3><p>${CONFIG.support}</p>` },
  privacy: { title: "Privacy policy", html: () => `<p class="hint">Last updated ${UPDATED}</p>
    <h3>What we collect</h3><ul><li><b>From Google sign-in:</b> your email address and first name. We don't get your Google password or contacts.</li><li><b>Usage:</b> how many videos you made each day and which plan you're on.</li><li><b>From Payhip:</b> when you buy or cancel, Payhip tells us the email and the plan.</li><li><b>From TikTok, only if you connect it:</b> a key that lets us post for you (stored encrypted), your TikTok account ID, and your TikTok name, username and picture, which we show on the post screen and don't store.</li></ul>
    <h3>What we don't collect</h3><p>Your songs, pictures and videos stay on your device. They're processed in your browser and never uploaded to us. The one exception is when you press <b>Post to TikTok</b>: that video, with its sound, passes through our server on its way to TikTok. We don't keep a copy.</p>
    <h3>TikTok</h3><p>We use your TikTok connection only to show which account you're posting as, and to send the videos you choose with the caption and settings you pick. We keep each upload's ID for about a day to check if it worked. Disconnect any time on your <a href="#/account">account page</a>, which deletes the key, or in the TikTok app's settings. TikTok's own <a href="https://www.tiktok.com/legal/privacy-policy" target="_blank" rel="noopener">privacy policy</a> covers what happens there.</p>
    <h3>Why</h3><p>Only to run your account: to know your plan, apply the free daily limit and unlock what you paid for. We don't sell your data or use it for ads.</p>
    <h3>Where it's kept</h3><p>On Cloudflare's servers (our host). Payments are handled by Payhip under their privacy policy. Sign-in is handled by Google under theirs.</p>
    <h3>Cookies and storage</h3><p>We don't use tracking or ad cookies. Your browser keeps your settings and sign-in on your device (local storage). Google sign-in may set its own cookies.</p>
    <h3>Your choices</h3><p>You can sign out any time, and you can delete your data from your <a href="#/account">account page</a>. For anything else, contact us.</p>
    <h3>Contact</h3><p>${CONFIG.support}</p>` },
};
function infoPage(k) {
  const it = INFO[k];
  view.innerHTML = `<section class="hero" style="padding-bottom:10px"><h1>${it.title}</h1></section><div class="doc">${it.html()}
    <p class="hint" style="text-align:center;margin-top:24px"><a href="#/faq">FAQ</a> · <a href="#/terms">Terms</a> · <a href="#/privacy">Privacy</a> · <a href="#/account">Account</a></p></div>`;
}

// ------------------------------------------------------------ boot
$("courseLink").href = CONFIG.courseUrl;
try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) {}   // iPhone: play sound even in silent mode
route();
(async () => {
  try {
    const r = await fetch("/api/config", { cache: "no-store" });
    if (r.ok && (r.headers.get("content-type") || "").includes("json")) {
      const c = await r.json();
      if (c.server) { ACCT.server = true; ACCT.clientId = c.googleClientId || ""; ACCT.pay = c.pay || ACCT.pay; ACCT.tiktok = c.tiktok || null; }
    }
  } catch (e) {}
  if (ACCT.server) {
    await loadMe();
    if (!ACCT.me && ACCT.clientId && store.get("gtok", null)) loadGis().then(() => google.accounts.id.prompt()).catch(() => {});   // quietly renew an expired sign-in
    afterAccountChange();
  }
})();
window.__studio = { loadSong, get S() { return S; }, step, advance, render, reset, STYLES, buildCfg, store, route };
