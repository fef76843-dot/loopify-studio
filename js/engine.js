"use strict";
// Loopify Studio engine: simulation world is always 1080x1920; the output canvas is cropped/scaled per aspect + resolution.
const W = 1080, H = 1920, CX = 540, CY = 960, TAU = Math.PI * 2;
function mkCanvas(w, h) { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; }
const wc = mkCanvas(W, H), wg = wc.getContext("2d");      // world layer (keeps trails)
const fc = mkCanvas(W, H), fg = fc.getContext("2d");      // world + floating text + counters
const cv = mkCanvas(1080, 1920), g = cv.getContext("2d"); // final output (recorded)
cv.id = "c";

// ------------------------------------------------------------ helpers
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, u) => a + (b - a) * u;
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return Math.abs(d); };
const fmt = t => t == null ? "–" : `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// settings schema helpers (used by styles.js and app.js)
const R = (k, label, min, max, step, def, x = {}) => ({ t: "range", k, label, min, max, step, def, ...x });
const SEL = (k, label, opts, def, x = {}) => ({ t: "select", k, label, opts: opts.map(o => Array.isArray(o) ? o : [o, String(o)]), def, ...x });
const CHK = (k, label, def, x = {}) => ({ t: "check", k, label, def, ...x });
const TXT = (k, label, def, x = {}) => ({ t: "text", k, label, def, ...x });
const AREA = (k, label, def, x = {}) => ({ t: "area", k, label, def, ...x });
const COL = (k, label, def, x = {}) => ({ t: "color", k, label, def, ...x });

const THEMES = {
  neon: ["#ff2bd6", "#7a5cff", "#00e5ff", "#00ff9d"], sunset: ["#ff5e62", "#ff9966", "#ffd166", "#f72585"],
  ocean: ["#00b4d8", "#0077b6", "#48cae4", "#90e0ef"], lava: ["#ff1a00", "#ff5400", "#ff9e00", "#ffd000"],
  aurora: ["#00ffa3", "#00d4ff", "#7b61ff", "#ff61d8"], candy: ["#ff8fab", "#ffc2d1", "#a0c4ff", "#bdb2ff"],
  toxic: ["#c6ff00", "#76ff03", "#00e676", "#1de9b6"], ruby: ["#ff1744", "#b0002a", "#ff5252", "#ff8a80"],
  ice: ["#e0f7ff", "#9be7ff", "#4fc3f7", "#b3e5fc"], gold: ["#ffd700", "#ffb300", "#fff176", "#ff8f00"],
  synth: ["#f72585", "#7209b7", "#3a0ca3", "#4cc9f0"], forest: ["#2dc653", "#25a244", "#b7efc5", "#6ede8a"],
  cosmic: ["#9d4edd", "#ff6d00", "#3c096c", "#ff9e00"], rainbow: ["#ff0040", "#ffb000", "#40ff40", "#00b0ff", "#a040ff"],
  mono: ["#ffffff", "#9e9e9e", "#e0e0e0", "#6e6e6e"], fire_ice: ["#ff3d00", "#ffab00", "#00b8d4", "#2962ff"],
  peach: ["#ffb4a2", "#e5989b", "#ffcdb2", "#b5838d"], matrix: ["#00ff41", "#008f11", "#00ff9f", "#d0ffd6"],
  vapor: ["#ff71ce", "#01cdfe", "#05ffa1", "#b967ff", "#fffb96"], blood: ["#8a0303", "#ff0000", "#ff4d4d", "#400000"],
};
let PAL = [];
function hexRgb(h) { const n = parseInt(h.slice(1), 16); return [n >> 16, n >> 8 & 255, n & 255]; }
function palRgb(u) {
  u = ((u % 1) + 1) % 1; const x = u * PAL.length, i = Math.floor(x), f = x - i;
  const a = PAL[i % PAL.length], b = PAL[(i + 1) % PAL.length];
  return [a[0] + (b[0] - a[0]) * f | 0, a[1] + (b[1] - a[1]) * f | 0, a[2] + (b[2] - a[2]) * f | 0];
}
function pal(u, alpha = 1) { const c = palRgb(u); return alpha >= 1 ? `rgb(${c[0]},${c[1]},${c[2]})` : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`; }
function colorAt(i, n, s) { return pal((i / Math.max(1, n)) * cfg.cycles + s.t * cfg.drift * 0.2); }

const FONTS = { bold: "system-ui, -apple-system, Segoe UI, sans-serif", round: "'Arial Rounded MT Bold', 'Nunito', 'Varela Round', system-ui, sans-serif",
  impact: "Impact, Haettenschweiler, 'Arial Narrow Bold', sans-serif", mono: "ui-monospace, Consolas, 'Courier New', monospace", serif: "Georgia, 'Times New Roman', serif", comic: "'Comic Sans MS', 'Chalkboard SE', cursive" };
const font = (size, w = 900) => `${w} ${size}px ${FONTS[cfg.font] || FONTS.bold}`;

// ------------------------------------------------------------ config (filled by app.js)
let cfg = {};
let SKIN = null;            // optional uploaded ball image
function applyCfg(c) {
  cfg = c;
  PAL = (c.theme === "custom" ? [c.c1, c.c2, c.c3, c.c4] : (THEMES[c.theme] || THEMES.neon)).map(hexRgb);
  const [ow, oh] = outSize(c); if (cv.width !== ow || cv.height !== oh) { cv.width = ow; cv.height = oh; }
}
const ASPECTS = { "9:16": [9, 16, 1920], "4:5": [4, 5, 1350], "1:1": [1, 1, 1180], "16:9": [16, 9, 1150] };
function outSize(c) {
  const [a, b] = ASPECTS[c.aspect] || ASPECTS["9:16"], sh = +c.res || 1080;
  return a <= b ? [sh, Math.round(sh * b / a / 2) * 2] : [Math.round(sh * a / b / 2) * 2, sh];
}

// ------------------------------------------------------------ audio analysis + song state
let AC = null, song = null, songName = "", env = null, envMax = 1, onsets = [], startOff = 0, dropAt = null;
const ac = () => AC || (AC = new (window.AudioContext || window.webkitAudioContext)());
function envelope(ab) {
  const sr = ab.sampleRate, ch = ab.getChannelData(0), ch2 = ab.numberOfChannels > 1 ? ab.getChannelData(1) : null;
  const hop = Math.floor(sr * 0.05), a = 1 - Math.exp(-2 * Math.PI * 150 / sr);
  const out = []; let lp = 0, fb = 0, ff = 0;
  for (let i = 0; i < ch.length; i++) {
    const x = ch2 ? (ch[i] + ch2[i]) / 2 : ch[i];
    lp += a * (x - lp); fb += lp * lp; ff += x * x;
    if ((i + 1) % hop === 0) { out.push(0.7 * Math.sqrt(fb / hop) + 0.3 * Math.sqrt(ff / hop)); fb = ff = 0; }
  }
  return out;
}
function findDrop(fr, d) {
  const fps = 20, n = fr.length, pre = 80, post = 60;
  if (n < 120) return null;
  const pref = [0]; for (const f of fr) pref.push(pref[pref.length - 1] + f);
  const mean = (i, j) => (pref[j] - pref[i]) / Math.max(1, j - i);
  let loud = 0; for (let t = 0; t + post <= n; t++) loud = Math.max(loud, mean(t, t + post));
  let best = 0, bt = null;
  for (let t = 2 * fps; t <= Math.min(Math.floor((d - 2) * fps), n - post); t++) {
    const after = mean(t, t + post), score = after / (mean(Math.max(0, t - pre), t) + loud * 0.02);
    if (after >= 0.6 * loud && score > best) { best = score; bt = t; }
  }
  if (bt == null || best < 1.5) return null;
  let bi = bt, bj = -Infinity;
  for (let i = Math.max(1, bt - 10); i <= Math.min(n - 1, bt + 6); i++) if (fr[i] - fr[i - 1] > bj) { bj = fr[i] - fr[i - 1]; bi = i; }
  return Math.round(bi / fps * 10) / 10;
}
function findOnsets(fr) {
  const out = []; let mx = 0; for (const f of fr) if (f > mx) mx = f; mx = mx || 1; let last = -99;
  for (let i = 8; i < fr.length; i++) {
    let m = 0; for (let j = i - 8; j < i; j++) m += fr[j]; m /= 8;
    if (fr[i] > m * 1.3 && fr[i] > 0.25 * mx && i - last >= 5) { out.push(i / 20); last = i; }
  }
  return out;
}
function loadSong(buffer, name) {
  song = buffer; songName = name || "song"; env = envelope(buffer); envMax = 0; for (const v of env) if (v > envMax) envMax = v; envMax = envMax || 1;
  onsets = findOnsets(env); startOff = 0; dropAt = findDrop(env, buffer.duration);
}
function beat() { if (!env || !S) return 0; const i = Math.floor((startOff + S.at) * 20); return i >= 0 && i < env.length ? env[i] / envMax : 0; }

// ------------------------------------------------------------ simulation core
let S = null;
const SFXQ = [];   // hit-sound events {at, v, note}; drained by app.js while playing
function videoLength() {
  let d = cfg.durMode === "custom" || !song ? (cfg.durMode === "custom" ? cfg.dur : 30) : song.duration - startOff;
  return clamp(d, 3, cfg.maxLen || 600);
}
function reset() {
  applyCfg(cfg);
  const dur = videoLength();
  let drop = dropAt != null && song ? dropAt - startOff : null;
  if (drop != null && (drop < 1 || drop > dur - 0.5)) drop = null;
  S = { t: 0, at: 0, dur, drop, T: drop != null ? drop : dur * 0.8, rng: mulberry(cfg.seed | 0), parts: [], texts: [], shake: 0, flash: 0, punch: 0,
        dropped: false, onsetI: 0, style: STYLES[cfg.style] || STYLES.rings, stars: null, note: 0 };
  while (S.onsetI < onsets.length && onsets[S.onsetI] < startOff) S.onsetI++;
  if (cfg.bgMode === "stars") { const r = mulberry(99); S.stars = Array.from({ length: 240 }, () => [r() * W, r() * H, r() * 2 + 0.5, r()]); }
  SFXQ.length = 0;
  S.style.init(S);
}
function sfx(s, v = 1, note = null) { if (cfg.sfxOn && SFXQ.length < 64) SFXQ.push({ at: s.at, v, note }); }
function spawn(s, x, y, vx, vy, col, life, size, grav = 600) {
  if (s.parts.length > 3500) return;
  s.parts.push({ x, y, vx, vy, col, life, max: life, size, grav });
}
function burst(s, x, y, n, speed, colFn, life = 0.9, size = 6) {
  n = Math.round(n * cfg.parts);
  for (let i = 0; i < n; i++) { const a = s.rng() * TAU, v = speed * (0.3 + s.rng() * 0.9);
    spawn(s, x, y, Math.cos(a) * v, Math.sin(a) * v, colFn(i, n), life * (0.6 + s.rng() * 0.6), size * (0.5 + s.rng())); }
}
function confetti(s, n = 260) {
  if (!cfg.confetti) return;
  n = Math.round(n * cfg.confettiAmt * Math.max(0.3, cfg.parts));
  for (let i = 0; i < n; i++) spawn(s, s.rng() * W, -20 - s.rng() * 200, (s.rng() - 0.5) * 300, 200 + s.rng() * 500, pal(s.rng()), 2.5 + s.rng() * 1.5, 8 + s.rng() * 8, 400);
}
function floatText(s, txt, x, y, col = "#fff", size = 56, life = 1.4) { if (txt) s.texts.push({ txt, x, y, col, size, life, max: life }); }
function warp(s) {
  if (!cfg.slowmo || s.drop == null) return 1;
  const x = s.at - s.drop; if (x < 0) return 1; if (x < 0.9) return 0.3; if (x < 1.4) return 0.3 + 0.7 * (x - 0.9) / 0.5; return 1;
}
function step(dt) {
  const s = S; s.t += dt;
  if (s.drop != null && !s.dropped && s.t >= s.drop) {
    s.dropped = true;
    if (cfg.shake) s.shake = 1;
    if (cfg.flash) s.flash = 1;
    if (cfg.punch) s.punch = 1;
    if (cfg.dropText) floatText(s, cfg.dropText, CX, CY - 640, "#fff", 110, 1.8);
    s.style.onDrop && s.style.onDrop(s);
  }
  while (s.onsetI < onsets.length && onsets[s.onsetI] - startOff <= s.at) { s.style.onBeat && s.style.onBeat(s); s.onsetI++; }
  s.style.step(s, dt);
  for (const p of s.parts) { p.vy += p.grav * dt; p.vx *= 0.995; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= dt; }
  if (s.parts.length) s.parts = s.parts.filter(p => p.life > 0 && p.y < H + 60);
  for (const t of s.texts) { t.life -= dt; t.y -= 40 * dt; }
  if (s.texts.length) s.texts = s.texts.filter(t => t.life > 0);
  s.shake *= Math.exp(-dt * 5); s.flash *= Math.exp(-dt * 4); s.punch *= Math.exp(-dt * 6);
}
// advance the sim to audio time `target` with a fixed 1/240 s step (slow-mo stretches sim time, not audio time)
function advance(target) {
  const dt = 1 / 240; let n = 0;
  while (S.at + dt <= Math.min(target, S.dur + 0.6) && n < 4000) { S.at += dt; step(dt * warp(S)); n++; }
}

// ------------------------------------------------------------ drawing
function drawBg(c, s) {
  if (cfg.trails) { c.fillStyle = `rgba(0,0,0,${cfg.trailFade})`; c.fillRect(0, 0, W, H); }
  else { c.fillStyle = cfg.bgMode === "solid" ? cfg.bgColor : "#000"; c.fillRect(0, 0, W, H); }
  if (cfg.bgMode === "glow") {
    const gr = c.createRadialGradient(CX, CY, 0, CX, CY, 700); gr.addColorStop(0, pal(s.t * 0.03, 0.16 + beat() * 0.12 * cfg.pulseAmt)); gr.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
  } else if (cfg.bgMode === "grad") {
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, pal(s.t * 0.02, 0.14)); gr.addColorStop(1, pal(s.t * 0.02 + 0.5, 0.1));
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
  } else if (cfg.bgMode === "stars" && s.stars) {
    c.fillStyle = "#fff";
    for (const [x, y, r, p] of s.stars) { c.globalAlpha = 0.25 + 0.6 * Math.abs(Math.sin(s.t * 0.8 + p * 9)); c.fillRect(x, y, r, r); }
    c.globalAlpha = 1;
  } else if (cfg.bgMode === "grid") {
    c.strokeStyle = pal(s.t * 0.03, 0.22); c.lineWidth = 2; const hy = H * 0.72, off = (s.t * 120) % 80;
    c.beginPath();
    for (let i = 0; i < 14; i++) { const y = hy + Math.pow((i * 80 + off) / 1100, 2) * 1100; if (y < H) { c.moveTo(0, y); c.lineTo(W, y); } }
    for (let i = -12; i <= 12; i++) { c.moveTo(CX + i * 40, hy); c.lineTo(CX + i * 260, H); }
    c.stroke();
  }
}
function wrapText(c, text, x, y, maxW, lh) {
  const words = text.split(/\s+/); let line = "", lines = [];
  for (const w of words) { const test = line ? line + " " + w : w; if (c.measureText(test).width > maxW && line) { lines.push(line); line = w; } else line = test; }
  if (line) lines.push(line);
  lines.forEach((l, i) => { c.strokeText(l, x, y + i * lh); c.fillText(l, x, y + i * lh); });
  return lines.length;
}
function ballDraw(c, x, y, r, fill = "#fff", glowCol = "#fff", skin = false) {
  if (cfg.glow) { c.shadowColor = glowCol; c.shadowBlur = r * 1.6 * cfg.glowAmt; }
  c.fillStyle = fill; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.shadowBlur = 0;
  if (skin && SKIN && cfg.useSkin) { c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); c.drawImage(SKIN, x - r, y - r, r * 2, r * 2); c.restore(); }
}
function labelBall(c, b, txt) {
  ballDraw(c, b.x, b.y, b.r, b.col, b.col);
  let fs = b.r * 0.62; c.font = font(fs, 800);
  while (c.measureText(txt).width > b.r * 1.8 && fs > 10) { fs -= 2; c.font = font(fs, 800); }
  c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 4; c.strokeStyle = "rgba(0,0,0,.6)"; c.fillStyle = "#fff";
  c.strokeText(txt, b.x, b.y + 1); c.fillText(txt, b.x, b.y + 1);
}
function bigCounter(c, n, y = CY, size = 120) {
  size *= cfg.counterScale || 1;
  c.font = font(size); c.textAlign = "center"; c.textBaseline = "middle";
  c.lineWidth = size * 0.12; c.strokeStyle = "#000"; c.fillStyle = cfg.counterColor || "#fff"; c.strokeText(n, CX, y); c.fillText(n, CX, y);
}
function hudText(c, t, y, size = 46) {
  size *= cfg.counterScale || 1;
  c.font = font(size, 800); c.textAlign = "center"; c.textBaseline = "middle"; c.lineWidth = 8; c.strokeStyle = "#000"; c.fillStyle = cfg.counterColor || "#fff";
  c.strokeText(t, CX, y); c.fillText(t, CX, y);
}
function drawParts(c, s) {
  c.globalCompositeOperation = "lighter";
  const st = cfg.partStyle;
  for (const p of s.parts) {
    c.globalAlpha = clamp(p.life / p.max, 0, 1);
    if (st === "circle") { c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, p.size / 2, 0, TAU); c.fill(); }
    else if (st === "spark") { c.strokeStyle = p.col; c.lineWidth = Math.max(1.5, p.size / 3); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * 0.03, p.y - p.vy * 0.03); c.stroke(); }
    else { c.fillStyle = p.col; c.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size); }
  }
  c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
}
function render() {
  const s = S;
  // 1) world
  wg.setTransform(1, 0, 0, 1, 0, 0); wg.globalAlpha = 1; wg.globalCompositeOperation = "source-over";
  drawBg(wg, s);
  const z = 1 + 0.07 * s.punch, sx = Math.sin(s.t * 91) * 26 * s.shake, sy = Math.cos(s.t * 77) * 26 * s.shake;
  wg.setTransform(z, 0, 0, z, CX - CX * z + sx, CY - CY * z + sy);
  s.style.draw(wg, s);
  drawParts(wg, s);
  // 2) frame: world + floating text + counter
  fg.setTransform(1, 0, 0, 1, 0, 0); fg.globalAlpha = 1; fg.drawImage(wc, 0, 0);
  if (s.flash > 0.01) { fg.fillStyle = `rgba(255,255,255,${s.flash * 0.55})`; fg.fillRect(0, 0, W, H); }
  fg.textAlign = "center"; fg.textBaseline = "middle"; fg.lineJoin = "round";
  for (const t of s.texts) { fg.globalAlpha = clamp(t.life / t.max * 1.5, 0, 1); fg.font = font(t.size); fg.lineWidth = 10; fg.strokeStyle = "#000"; fg.fillStyle = t.col; fg.strokeText(t.txt, t.x, t.y); fg.fillText(t.txt, t.x, t.y); }
  fg.globalAlpha = 1;
  if (cfg.counter && s.style.hud) s.style.hud(fg, s);
  // 3) output: crop/scale the frame, then overlays in output pixels
  const OW = cv.width, OH = cv.height, sc = OH / (ASPECTS[cfg.aspect] || ASPECTS["9:16"])[2];
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
  if (OW / sc > W + 1) { g.fillStyle = cfg.bgMode === "solid" ? cfg.bgColor : "#000"; g.fillRect(0, 0, OW, OH); }
  g.imageSmoothingQuality = "high";
  g.setTransform(sc, 0, 0, sc, OW / 2 - CX * sc, OH / 2 - CY * sc); g.drawImage(fc, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  overlay(g, s, OW, OH);
}
function overlay(c, s, OW, OH) {
  const u = Math.sqrt(OW * OH / (1080 * 1920));
  c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
  const hook = (cfg.hook || s.style.hook(s)).trim();
  if (hook) {
    const fs = cfg.hookSize * u; c.font = font(fs); c.lineWidth = fs * 0.18; c.strokeStyle = "#000"; c.fillStyle = cfg.hookColor;
    const y = cfg.textPos === "bottom" ? OH - 330 * u : cfg.textPos === "center" ? OH * 0.5 : 210 * u * (OH / OW > 1.5 ? 1 : 0.6);
    wrapText(c, hook, OW / 2, y, OW - 140 * u, fs * 1.15);
  }
  if (cfg.countdown && s.drop != null && s.t < s.drop) {
    const fs = 54 * u; c.font = font(fs, 800); c.lineWidth = 8 * u; c.strokeStyle = "#000"; c.fillStyle = "#fff";
    const txt = `Drop in ${(s.drop - s.t).toFixed(1)}`; c.strokeText(txt, OW / 2, OH - 250 * u); c.fillText(txt, OW / 2, OH - 250 * u);
  }
  if (cfg.handle) { c.font = font(40 * u, 700); c.globalAlpha = 0.75; c.fillStyle = "#fff"; c.fillText(cfg.handle, OW / 2, OH - 150 * u); c.globalAlpha = 1; }
  if (cfg.endCard && s.at > s.dur - 1.8) {
    const a = clamp((s.at - (s.dur - 1.8)) / 0.4, 0, 1); c.globalAlpha = a * 0.75; c.fillStyle = "#000"; c.fillRect(0, 0, OW, OH); c.globalAlpha = a;
    const fs = 86 * u; c.font = font(fs); c.lineWidth = fs * 0.16; c.strokeStyle = "#000"; c.fillStyle = "#fff";
    wrapText(c, cfg.endCardText || "Follow for part 2", OW / 2, OH / 2 - fs * 0.6, OW - 160 * u, fs * 1.15); c.globalAlpha = 1;
  }
  const wm = cfg.watermark;   // set by app.js from the plan: free = Loopify mark, ultra = custom text, pro = none
  if (wm) {
    const fs = 34 * u, y = OH - 70 * u; c.font = font(fs, 800); c.globalAlpha = 0.85;
    const w = c.measureText(wm).width + 40 * u;
    c.fillStyle = "rgba(0,0,0,.45)"; roundRect(c, OW / 2 - w / 2, y - fs * 0.85, w, fs * 1.7, fs * 0.85); c.fill();
    c.fillStyle = "#fff"; c.fillText(wm, OW / 2, y + 1); c.globalAlpha = 1;
  }
}
function roundRect(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

// ------------------------------------------------------------ physics helpers
function pickNames(s, n) {
  let all = (cfg.names || "").split(",").map(x => x.trim()).filter(Boolean);
  if (!all.length) all = ["Red", "Blue", "Green", "Yellow", "Purple", "Orange"];
  const out = [], pool = all.slice();
  for (let i = 0; i < n; i++) { if (!pool.length) pool.push(...all); out.push(pool.splice(Math.floor(s.rng() * pool.length), 1)[0]); }
  return out;
}
function bounceInCircle(b, R, cx = CX, cy = CY) {
  const dx = b.x - cx, dy = b.y - cy, d = Math.hypot(dx, dy), lim = R - b.r;
  if (d <= lim || d === 0) return false;
  const nx = dx / d, ny = dy / d; b.x = cx + nx * lim; b.y = cy + ny * lim;
  const dot = b.vx * nx + b.vy * ny; if (dot > 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; }
  return true;
}
function jitter(s, b, amt) { const a = (s.rng() - 0.5) * amt, c = Math.cos(a), n = Math.sin(a); const vx = b.vx * c - b.vy * n; b.vy = b.vx * n + b.vy * c; b.vx = vx; }
function collide(a, b, e = 1) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r;
  if (d >= m || d === 0) return false;
  const nx = dx / d, ny = dy / d, o = (m - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
  const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (rv > 0) return true;
  const j = -(1 + e) * rv / 2; a.vx -= j * nx; a.vy -= j * ny; b.vx += j * nx; b.vy += j * ny; return true;
}
function keepSpeed(b, v) { const sp = Math.hypot(b.vx, b.vy) || 1; b.vx *= v / sp; b.vy *= v / sp; }
function screenBounce(b, m = 30) {
  let hit = false;
  if (b.x < m + b.r) { b.x = m + b.r; b.vx = Math.abs(b.vx); hit = true; }
  if (b.x > W - m - b.r) { b.x = W - m - b.r; b.vx = -Math.abs(b.vx); hit = true; }
  if (b.y < m + b.r) { b.y = m + b.r; b.vy = Math.abs(b.vy); hit = true; }
  if (b.y > H - m - b.r) { b.y = H - m - b.r; b.vy = -Math.abs(b.vy); hit = true; }
  return hit;
}
function boxBounce(b, R, cx = CX, cy = CY) {
  let hit = false;
  if (b.x - b.r < cx - R) { b.x = cx - R + b.r; b.vx = Math.abs(b.vx); hit = true; }
  if (b.x + b.r > cx + R) { b.x = cx + R - b.r; b.vx = -Math.abs(b.vx); hit = true; }
  if (b.y - b.r < cy - R) { b.y = cy - R + b.r; b.vy = Math.abs(b.vy); hit = true; }
  if (b.y + b.r > cy + R) { b.y = cy + R - b.r; b.vy = -Math.abs(b.vy); hit = true; }
  return hit;
}
const SIDES = { hex: 6, square: 4, tri: 3, pent: 5, oct: 8 };
function shapeR(shape, a, r, rot) {
  if (shape === "circle") return r;
  const sides = SIDES[shape];
  if (sides) { const k = TAU / sides, x = ((a - rot) % k + k) % k - k / 2; return r * Math.cos(Math.PI / sides) / Math.cos(x); }
  const k = TAU / 5, x = Math.abs((((a - rot) % k + k) % k) / k - 0.5) * 2; return r * (0.72 + 0.28 * x);   // star
}
function strokeShape(c, shape, r, rot, a0, a1) {
  if (shape === "circle") { c.beginPath(); c.arc(CX, CY, r, a0, a1); c.stroke(); return; }
  const n = 72; c.beginPath();
  for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, rr = shapeR(shape, a, r, rot), x = CX + Math.cos(a) * rr, y = CY + Math.sin(a) * rr; i ? c.lineTo(x, y) : c.moveTo(x, y); }
  c.stroke();
}
