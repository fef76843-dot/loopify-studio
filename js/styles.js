"use strict";
// Every style = its own generator page. `settings` is the style's own panel; app.js adds the shared panels.
const STYLES = {};
const NAMES_DEF = "USA, Brazil, Japan, France, Germany, Mexico, Canada, Italy, Spain, India, China, Korea, UK, Argentina, Egypt, Nigeria, Turkey, Sweden, Australia, Philippines, Poland, Greece, Chile, Morocco, Vietnam, Norway, Peru, Kenya, Ireland, Portugal";
const SHAPES = [["circle", "Circle"], ["hex", "Hexagon"], ["square", "Square"], ["pent", "Pentagon"], ["tri", "Triangle"], ["oct", "Octagon", "pro"], ["star", "Star", "pro"]];
const ARENAS = [["hex", "Hexagon"], ["circle", "Circle"], ["square", "Square"], ["oct", "Octagon"], ["pent", "Pentagon"]];
const frac = x => x - Math.floor(x);
const hash = i => frac(Math.sin(i * 12.9898 + 78.233) * 43758.5453);
const signedDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// bounce a ball inside a circle or regular polygon (vertex pointing up), using the real edge normals
function shapeBounce(b, shape, R, rot = -Math.PI / 2) {
  const n = SIDES[shape]; if (!n || shape === "circle") return bounceInCircle(b, R);
  const k = TAU / n, ap = R * Math.cos(Math.PI / n) - b.r; let hit = false;
  for (let j = 0; j < n; j++) {
    const na = rot + (j + 0.5) * k, nx = Math.cos(na), ny = Math.sin(na), d = (b.x - CX) * nx + (b.y - CY) * ny;
    if (d > ap) { b.x -= nx * (d - ap); b.y -= ny * (d - ap); const vn = b.vx * nx + b.vy * ny; if (vn > 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; } hit = true; }
  }
  return hit;
}
function shapePath(c, shape, R, rot = -Math.PI / 2, x = CX, y = CY) {
  c.beginPath(); const n = SIDES[shape];
  if (!n || shape === "circle") { c.arc(x, y, R, 0, TAU); return; }
  for (let j = 0; j <= n; j++) { const a = rot + j * TAU / n; j ? c.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R) : c.moveTo(x + Math.cos(a) * R, y + Math.sin(a) * R); }
  c.closePath();
}
// time until a ball moving in a straight line reaches radius R (and the angle where it hits)
function nextHit(b, R) {
  const px = b.x - CX, py = b.y - CY, vv = b.vx * b.vx + b.vy * b.vy || 1, pv = px * b.vx + py * b.vy, rr = Math.max(1, R - b.r);
  const disc = pv * pv - vv * (px * px + py * py - rr * rr), t = (-pv + Math.sqrt(Math.max(0, disc))) / vv;
  return { t: Math.max(0, t), a: Math.atan2(py + b.vy * t, px + b.vx * t) };
}
function winFireworks(s, every = 0.35) {   // repeating bursts after a win
  s.fw = (s.fw || 0) - 1 / 240;
  if (s.fw <= 0 && s.at < s.dur - 0.3) { s.fw = every; const x = 160 + s.rng() * (W - 320), y = 380 + s.rng() * 700, col = pal(s.rng()); burst(s, x, y, 60, 720, () => col, 1.1, 7); }
}

// ============================================================ shared ring stack (Ring Escape + Escape Race)
// Built from the vault videos: rings sit edge to edge outside the hole, each with a wide gap. A ring breaks ONLY when
// the ball goes through its gap, and every ring counts exactly 1. If the next rings' gaps line up, the ball keeps going
// = a combo. Rings slide inwards as they break, so the hole stays the same size. Before the drop the ball bounces
// around naturally (lots of misses, small combos). On the drop every gap lines up and the ball rips through
// everything that's left in one huge combo, then escapes.
const RING = {
  init(s, N, rin, sp) {
    s.rs = { N, broken: 0, vis: 0, rin, sp, phase: s.rng() * TAU, fin: 0, align: 0, alignT0: 0, streak: 0, best: 0, streakT: -9,
             cap: null, acc: 0, rate: 0, chA: 0, reserve: Math.max(1, Math.round(N * 0.35)) };
  },
  rad(s, i) { const q = s.rs; return q.rin + (i - q.vis) * q.sp; },
  sgn(i) { return cfg.spinDir === "ccw" ? -1 : cfg.spinDir === "alt" && i % 2 ? -1 : 1; },
  base(i) { return i * cfg.twist * Math.PI / 180 + (hash(Math.floor(i / 6)) - 0.5) * 2 * cfg.jag * Math.PI / 180; },   // staircase of small offsets
  off(s, i) { const b = this.base(i); return s.rs.align ? signedDiff(b, 0) * (1 - s.rs.align) : b; },
  gapC(s, i) { return this.sgn(i) * s.rs.phase + this.off(s, i); },
  rot(s) { return s.t * 0.1 * cfg.spin; },
  wall(s, a) { return shapeR(cfg.shape, a, this.rad(s, s.rs.broken), this.rot(s)); },
  lw(s) { return Math.max(1, s.rs.sp * cfg.ringW); },
  inGap(s, i, a, b) { const R = Math.max(this.rad(s, i), 1); return angDiff(a, this.gapC(s, i)) < cfg.gap * Math.PI / 360 - Math.asin(Math.min(1, b.r / R)) * 0.9; },
  remaining(s) { return s.rs.N - s.rs.broken; },
  pop(s, k, a, b) {   // k rings break at angle a (each one counts 1)
    const q = s.rs, gap = cfg.gap * Math.PI / 180;
    const n = Math.min(14, 3 + k) * cfg.parts;
    for (let j = 0; j < n; j++) { const i = q.broken + Math.floor(s.rng() * k), r = this.rad(s, i), aa = a + (s.rng() < 0.5 ? -1 : 1) * (gap / 2) * (0.6 + s.rng() * 0.5), v = 120 + s.rng() * 380;
      spawn(s, CX + Math.cos(aa) * r, CY + Math.sin(aa) * r, Math.cos(aa) * v, Math.sin(aa) * v, this.col(s, i), 0.35 + s.rng() * 0.4, 2 + s.rng() * 4, 60); }
    q.broken += k; q.streak += k; q.best = Math.max(q.best, q.streak); q.streakT = s.t;
    if (b) b.score = (b.score || 0) + k;
    swell(s, 1); sfx(s, 0.9);
  },
  // start the big combo on the drop: gaps line up and turn to face the ball
  finale(s) { const q = s.rs; if (q.fin || !this.remaining(s)) return; q.fin = 1; q.alignT0 = s.t; },
  step(s, dt, balls, onEmpty) {
    const q = s.rs, w = cfg.spin * 0.35;
    q.vis += (q.broken - q.vis) * (1 - Math.exp(-dt * 6));
    if (q.fin === 2) q.vis = Math.max(q.vis, q.broken - 2.5);   // during the drop combo the rings pour straight in
    if (q.fin === 0 && s.drop == null && s.t >= s.T) this.finale(s);
    if (q.fin >= 1) q.align = Math.min(1, (s.t - q.alignT0) / 0.45);
    if (q.fin !== 2) q.phase += w * dt;
    // steering: on the finale the channel turns to meet the ball; before it, only when we must keep rings for the drop
    const avoid = q.fin === 0 && this.remaining(s) <= q.reserve;
    if ((q.fin === 1 || avoid) && balls.length) {
      const R = this.rad(s, q.broken); let best = null;
      for (const b of balls) { const h = nextHit(b, R); if (!best || h.t < best.t) best = h; }
      const want = q.fin === 1 ? best.a : best.a + Math.PI, i0 = q.broken;
      const P = this.sgn(i0) * (want - this.off(s, i0)) - w * best.t, m = (q.fin === 1 ? 6 : 1.4) * dt;
      q.phase += clamp(signedDiff(P, q.phase), -m, m);
    }
    if (q.fin === 2) {   // captured: rings pour into the channel and pop one by one
      const b = q.cap, wob = Math.sin(s.t * 40) * 3; b.x = CX + Math.cos(q.chA) * (q.rin - b.r - 6 + wob); b.y = CY + Math.sin(q.chA) * (q.rin - b.r - 6 + wob); b.vx = b.vy = 0;
      q.acc += q.rate * dt; const k = Math.min(this.remaining(s), Math.floor(q.acc)); q.acc -= k;
      if (k > 0) this.pop(s, k, q.chA, b);
      if (s.rng() < 0.35) zap(s, b.x, b.y, CX + Math.cos(q.chA) * (q.rin + 140), CY + Math.sin(q.chA) * (q.rin + 140), this.col(s, q.broken));
      if (!this.remaining(s)) { q.fin = 3; onEmpty(b, q.chA); }
      return;
    }
    for (const b of balls) {
      const a = Math.atan2(b.y - CY, b.x - CX), d = Math.hypot(b.x - CX, b.y - CY), R = this.wall(s, a) - this.lw(s) / 2;
      if (d <= R - b.r) continue;
      if (this.inGap(s, q.broken, a, b) && !avoid) {
        if (q.fin === 1) {   // the ball found the lined-up channel: big combo through everything left
          q.fin = 2; q.cap = b; q.chA = this.gapC(s, q.broken); q.acc = 0;
          q.rate = Math.max(this.remaining(s) / 3.2, 60); this.pop(s, 1, a, b);
          if (!this.remaining(s)) { q.fin = 3; onEmpty(b, q.chA); }
          return;
        }
        if (this.remaining(s) > 0) this.pop(s, 1, a, b);   // one ring, the ball keeps going: combo if the next gap is there too
      } else {
        bounceInCircle(b, R); jitter(s, b, 0.25); keepSpeed(b, s.v);
        if (q.streak >= 3) floatText(s, `COMBO x${q.streak}`, CX, CY + q.rin * 0.55, "#fff", 40, 0.8);
        q.streak = 0;
        zap(s, b.x, b.y, b.x + Math.cos(a + 0.5) * 70, b.y + Math.sin(a + 0.5) * 70, "#fff", 0.08);
        burst(s, b.x, b.y, 5, 220, () => this.col(s, q.broken), 0.3, 3); sfx(s, 0.4);
      }
    }
  },
  col(s, i) {
    const q = s.rs, m = cfg.ringColors || "single";
    const u = m === "fixed" ? i / q.N * cfg.cycles : m === "gradient" ? (i - q.vis) / 60 * cfg.cycles * 0.5 + s.t * cfg.drift * 0.2 : s.t * (cfg.drift + 0.02) * 0.2 + (i - q.vis) * 0.002 * cfg.cycles;
    return pal(u);
  },
  shatter(s) {   // whatever is left breaks at once (song ended without a drop combo)
    const q = s.rs; for (let j = 0; j < 200 * cfg.parts; j++) { const i = q.broken + Math.floor(s.rng() * Math.min(60, q.N - q.broken + 1)), a = s.rng() * TAU, r = this.rad(s, i), v = 300 + s.rng() * 900;
      spawn(s, CX + Math.cos(a) * r, CY + Math.sin(a) * r, Math.cos(a) * v, Math.sin(a) * v, this.col(s, i), 0.7 + s.rng() * 0.7, 3 + s.rng() * 5, 120); }
    q.broken = q.N; swell(s, 1);
  },
  drawBack(c, s) {   // tinted gradient background like the vault videos
    if (cfg.bgMode !== "black") return;
    const t = palRgb(s.t * (cfg.drift + 0.02) * 0.2), gr = c.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, `rgb(${t[0] * 0.22 | 0},${t[1] * 0.22 | 0},${t[2] * 0.22 | 0})`); gr.addColorStop(1, `rgb(${t[0] * 0.07 | 0},${t[1] * 0.07 | 0},${t[2] * 0.07 | 0})`);
    c.fillStyle = gr; c.fillRect(-60, -60, W + 120, H + 120);
  },
  draw(c, s) {
    const q = s.rs; if (q.broken >= q.N) return;
    const gap = cfg.gap * Math.PI / 180, rot = this.rot(s), bt = cfg.pulse ? beat() * cfg.pulseAmt : 0;
    const lw = this.lw(s) * (1 + bt * 0.35), maxR = cfg.field >= 1150 ? 1150 : cfg.field;
    c.lineWidth = lw; c.lineCap = "butt";
    for (let i = q.broken; i < q.N; i++) {
      const r = this.rad(s, i); if (r > maxR + q.sp) break; if (r < 4) continue;
      const edge = clamp((maxR - r) / 50, 0, 1); if (edge <= 0) continue;
      c.globalAlpha = edge * (1 - 0.35 * clamp((r - q.rin) / 700, 0, 1)); c.strokeStyle = this.col(s, i);
      const a0 = this.gapC(s, i);
      if (gap > 0) strokeShape(c, cfg.shape, r, rot, a0 + gap / 2, a0 + TAU - gap / 2); else strokeShape(c, cfg.shape, r, rot, 0, TAU);
    }
    c.globalAlpha = 1;
    const sh = c.createLinearGradient(0, CY - maxR, 0, CY + maxR); sh.addColorStop(0, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.45)");   // light from the top
    c.fillStyle = sh; c.beginPath(); c.arc(CX, CY, maxR + 4, 0, TAU); c.fill();
  },
  hud(c, s, y = CY) {
    const q = s.rs, left = this.remaining(s);
    c.save(); c.globalAlpha = 0.6; glowText(c, left.toLocaleString(), CX, y, Math.min(140, q.rin * 0.6) * (cfg.counterScale || 1), cfg.counterColor || "#ffffff", 900, false); c.restore();
    if (q.streak >= 3 && s.t - q.streakT < 0.6) { c.save(); c.globalAlpha = 0.85; glowText(c, `COMBO x${q.streak}`, CX, y + Math.min(140, q.rin * 0.6) * 0.62, 30, "#fff", 800, false); c.restore(); }
  },
};
const RING_LOOK = [
  SEL("shape", "Ring shape", SHAPES, "circle"),
  R("field", "Ring field size", 300, 1150, 10, 520, { hint: "How far the rings reach. Max fills the whole screen." }),
  R("gap", "Gap size°", 20, 150, 1, 95),
  R("spin", "Spin speed", 0, 6, 0.1, 1.2),
  SEL("spinDir", "Spin direction", [["cw", "Clockwise"], ["ccw", "Counter-clockwise"], ["alt", "Every other ring flips", "pro"]], "cw"),
  R("twist", "Spiral twist (° per ring)", 0, 10, 0.1, 2.5, { hint: "Lower = gaps line up more = more combos before the drop." }),
  R("jag", "Jagged gaps", 0, 30, 0.5, 9),
  R("innerR", "Hole size", 90, 320, 5, 165),
  R("spacing", "Ring spacing", 5, 30, 0.5, 9),
  R("ringW", "Ring thickness", 0.15, 0.95, 0.05, 0.55),
  SEL("ringColors", "Ring colors", [["single", "One color that slowly shifts"], ["gradient", "Theme gradient"], ["fixed", "Each ring keeps its color"]], "single"),
];

// ============================================================ Ring escape
STYLES.rings = {
  name: "Ring Escape", desc: "Thousands of rings. The ball only gets through the gaps, then rips out on the drop", tier: "free", neverStop: true,
  hook: s => "Bet you can't watch until it escapes",
  settings: [
    SEL("rings", "Rings", [[100, "100"], [500, "500"], [1000, "1,000"], [3000, "3,000"], [5000, "5,000"], [10000, "10,000"], [25000, "25,000", "pro"]], 3000),
    ...RING_LOOK,
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballSize", "Ball size", 5, 40, 1, 11),
    R("ballTrail", "Ball trail", 0, 60, 1, 16),
    COL("ballColor", "Ball color", "#ffffff"),
    TXT("winText", "Escape text", "ESCAPED!"),
  ],
  init(s) {
    RING.init(s, cfg.rings, cfg.innerR, cfg.spacing); s.free = false; s.escaped = false;
    const a = s.rng() * TAU; s.v = cfg.speed * 480;
    s.b = { x: CX, y: CY, vx: Math.cos(a) * s.v, vy: Math.sin(a) * s.v, r: Math.min(cfg.ballSize, cfg.innerR - 10) }; s.trail = [];
  },
  escape(s, a) {
    const b = s.b; if (RING.remaining(s)) RING.shatter(s); s.free = s.escaped = true; confetti(s, 160); sfx(s, 1.4); swell(s, 1);
    title(s, cfg.winText, "#fff", CY, 130, 3);
    a = a == null ? Math.atan2(b.y - CY, b.x - CX) : a; b.vx = Math.cos(a) * s.v * 1.8; b.vy = Math.sin(a) * s.v * 1.8;
  },
  onDrop(s) { if (!s.escaped) RING.finale(s); },
  step(s, dt) {
    const b = s.b;
    if (!s.free) {
      if (s.rs.fin !== 2) { b.x += b.vx * dt; b.y += b.vy * dt; }
      RING.step(s, dt, [b], (ball, a) => this.escape(s, a));
      if (!s.free && s.rs.fin !== 2 && s.drop != null && s.t > s.drop + 6) this.escape(s);   // safety: never stuck after the drop
    } else {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (cfg.neverStop) { if (screenBounce(b)) { jitter(s, b, 0.3); burst(s, b.x, b.y, 14, 420, () => pal(s.rng()), 0.5, 5); sfx(s, 0.6); } }
    }
    s.trail.push([b.x, b.y]); while (s.trail.length > cfg.ballTrail) s.trail.shift();
  },
  draw(c, s) {
    RING.drawBack(c, s); RING.draw(c, s);
    const b = s.b, n = s.trail.length;
    if (n > 1) { c.save(); c.lineCap = "round"; c.strokeStyle = cfg.ballColor;
      for (let i = 1; i < n; i++) { c.globalAlpha = i / n * 0.7; c.lineWidth = b.r * 0.9 * i / n; c.beginPath(); c.moveTo(s.trail[i - 1][0], s.trail[i - 1][1]); c.lineTo(s.trail[i][0], s.trail[i][1]); c.stroke(); }
      c.restore(); }
    ballDraw(c, b.x, b.y, b.r, cfg.ballColor, cfg.ballColor, true);
  },
  hud(c, s) { if (!s.escaped) RING.hud(c, s); },
};

// ============================================================ Elimination
STYLES.elim = {
  name: "Elimination", desc: "Named balls fall out of the gap one by one. Last one wins", tier: "free", names: true,
  hook: s => "Which one survives?",
  settings: [
    R("count", "Balls", 2, 30, 1, 8),
    AREA("names", "Names (comma separated)", NAMES_DEF),
    R("gap", "Gap size°", 8, 120, 1, 42),
    R("spin", "Gap spin speed", 0, 6, 0.1, 1.2),
    R("arena", "Arena size", 300, 520, 5, 440),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballScale", "Ball size", 0.5, 1.6, 0.05, 1),
    R("wallW", "Wall thickness", 2, 24, 1, 6),
    CHK("shrink", "Arena shrinks over time", false),
    R("gravity", "Gravity", 0, 1.5, 0.05, 0, { tier: "pro" }),
    R("pull", "Pull to gap after drop", 0, 2, 0.05, 1),
    TXT("outText", "Out text ({name})", "{name} is out!"),
    TXT("winText", "Winner text ({name})", "{name} WINS!"),
    CHK("outList", "Show the name list", true),
  ],
  init(s) {
    const names = pickNames(s, cfg.count); s.R0 = cfg.arena; s.R = s.R0; s.gapA = s.rng() * TAU; s.winner = null;
    const v = cfg.speed * 520, br = clamp(62 - names.length * 1.6, 24, 54) * cfg.ballScale * s.R0 / 440;
    s.balls = names.map((name, i) => { const a = i / names.length * TAU, rr = (s.R0 - br - 30) * (0.35 + 0.5 * s.rng()), va = s.rng() * TAU;
      return { x: CX + Math.cos(a) * rr, y: CY + Math.sin(a) * rr, vx: Math.cos(va) * v, vy: Math.sin(va) * v, r: br, name, col: colorAt(i, names.length, s), out: false, passing: false, hit: 0 }; });
    s.alive = names.length; s.M = names.length; s.v = v;
  },
  target(s, t) { return Math.max(1, Math.round(s.M - (s.M - 1) * Math.pow(Math.min(1, t / s.T), 1.1))); },
  eliminate(s, b) {
    b.out = true; s.alive--; burst(s, b.x, b.y, 60, 760, () => b.col, 0.9, 7); sfx(s, 1.2); swell(s, 1);
    floatText(s, cfg.outText.replace("{name}", b.name), CX, 500, b.col, 54, 1.3);
    if (s.alive === 1) { s.winner = s.balls.find(x => !x.out); confetti(s, 260); title(s, cfg.winText.replace("{name}", s.winner.name.toUpperCase()), s.winner.col, 430, 110); }
  },
  onDrop(s) { s.forceOpen = true; },
  step(s, dt) {
    s.gapA += cfg.spin * 0.6 * dt;
    const want = this.target(s, s.t), leaving = s.balls.filter(b => b.passing && !b.out).length;
    let inside = s.alive - leaving;
    const late = s.forceOpen || s.t >= s.T;
    let open = inside > 1 && (inside > want || late);
    const gap = cfg.gap * Math.PI / 180 * (late ? 1.8 : 1);
    if (cfg.shrink) s.R = lerp(s.R0, s.R0 * 0.62, Math.min(1, s.t / s.T));
    s.open = open;
    const live = s.balls.filter(b => !b.out);
    for (const b of s.balls) {
      b.hit *= Math.exp(-dt * 8);
      if (b.out) { b.vy += 1500 * dt; b.x += b.vx * dt; b.y += b.vy * dt; continue; }
      if (cfg.gravity) b.vy += cfg.gravity * 900 * dt;
      b.x += b.vx * dt; b.y += b.vy * dt;
      const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
      if (d > s.R - b.r) {
        const inGap = angDiff(a, s.gapA) < gap / 2 - Math.asin(Math.min(1, b.r / s.R)) * 0.6;
        if ((open && inGap) || b.passing) {
          if (!b.passing) { b.passing = true; inside--; open = inside > 1 && (inside > want || late); }
          if (d > s.R + b.r) this.eliminate(s, b);
        }
        else if (bounceInCircle(b, s.R)) { jitter(s, b, 0.25); b.hit = 1; burst(s, b.x + dx / d * b.r, b.y + dy / d * b.r, 8, 300, () => b.col, 0.4, 4); sfx(s, 0.5); }
      }
      if (!b.passing && open && late && cfg.pull > 0) {
        const gx = CX + Math.cos(s.gapA) * s.R, gy = CY + Math.sin(s.gapA) * s.R, dd = Math.hypot(gx - b.x, gy - b.y) || 1;
        b.vx += (gx - b.x) / dd * 2600 * cfg.pull * dt; b.vy += (gy - b.y) / dd * 2600 * cfg.pull * dt;
      }
      if (!b.passing) keepSpeed(b, s.v * (s.dropped ? 1.25 : 1));
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) if (!live[i].passing && !live[j].passing && collide(live[i], live[j])) { live[i].hit = live[j].hit = 1; }
    if (s.winner) winFireworks(s);
  },
  draw(c, s) {
    const gap = s.open ? cfg.gap * Math.PI / 180 * (s.forceOpen || s.t >= s.T ? 1.8 : 1) : 0, col = pal(s.t * 0.05), w = cfg.wallW * (1 + (cfg.pulse ? beat() * 0.5 * cfg.pulseAmt : 0));
    neon(c, col, w, () => { c.beginPath(); gap ? c.arc(CX, CY, s.R, s.gapA + gap / 2, s.gapA + TAU - gap / 2) : c.arc(CX, CY, s.R, 0, TAU); });
    if (gap) for (const e of [s.gapA + gap / 2, s.gapA - gap / 2]) ballDraw(c, CX + Math.cos(e) * s.R, CY + Math.sin(e) * s.R, w * 1.2, "#fff", col);
    for (const b of s.balls) if (b.y < H + 100) {
      c.globalAlpha = b.out ? 0.5 : 1;
      if (b.hit > 0.05 && !b.out) { c.save(); c.globalAlpha = b.hit * 0.8; c.strokeStyle = "#fff"; c.lineWidth = 3; c.beginPath(); c.arc(b.x, b.y, b.r + 6, 0, TAU); c.stroke(); c.restore(); }
      labelBall(c, b, b.name);
    }
    c.globalAlpha = 1;
  },
  hud(c, s) {
    if (!s.winner) topCounter(c, `Remaining: ${s.alive}`, "#ffc89a");
    if (cfg.outList) legend(c, s.balls.map(b => ({ name: b.name, col: b.col, out: b.out })));
  },
};

// ============================================================ Thread clash
STYLES.thread = {
  name: "Thread Clash", desc: "Balls hang on glowing threads and smash. Snapped = out", tier: "free", names: true,
  hook: s => "Which one keeps its thread?",
  settings: [
    R("count", "Balls", 2, 16, 1, 6),
    AREA("names", "Names (comma separated)", NAMES_DEF),
    SEL("arenaShape", "Arena", ARENAS, "hex"),
    R("threadLen", "Arena size", 250, 500, 5, 440),
    R("gravity", "Gravity", 0, 1.5, 0.05, 0.2),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballScale", "Ball size", 0.5, 1.6, 0.05, 1),
    R("kick", "Beat kick", 0, 3, 0.1, 1),
    R("threadW", "Thread thickness", 1, 12, 0.5, 4),
    R("snapGap", "Min time between snaps", 0.05, 1.5, 0.05, 0.25),
    TXT("snapText", "Snap text ({name})", "✂ {name}"),
    TXT("finalText", "Last two text", "FINAL THREAD"),
    TXT("winText", "Winner text ({name})", "{name}"),
    CHK("outList", "Show the name list", true),
  ],
  init(s) {
    const names = pickNames(s, clamp(cfg.count, 2, 16)); s.L = cfg.threadLen; s.winner = null; s.v = cfg.speed * 650;
    const br = clamp(58 - names.length * 2, 30, 54) * cfg.ballScale;
    s.balls = names.map((name, i) => { const a = i / names.length * TAU, r = s.L * 0.45 + s.rng() * s.L * 0.3, va = a + Math.PI / 2;
      return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r, vx: Math.cos(va) * s.v, vy: Math.sin(va) * s.v, r: br, name, col: colorAt(i, names.length, s), on: true }; });
    s.alive = names.length; s.M = names.length; s.snapCool = 0; s.final = false;
  },
  target(s, t) { return Math.max(1, Math.round(s.M - (s.M - 1) * Math.pow(Math.min(1, t / s.T), 1.05))); },
  snap(s, b) {
    b.on = false; s.alive--; const mx = (b.x + CX) / 2, my = (b.y + CY) / 2; sfx(s, 1.2); swell(s, 1);
    zap(s, CX, CY, b.x, b.y, b.col, 0.2);
    burst(s, mx, my, 40, 520, () => "#ffffff", 0.7, 4); burst(s, b.x, b.y, 40, 560, () => b.col, 0.8, 6);
    floatText(s, cfg.snapText.replace("{name}", b.name), CX, 500, b.col, 54, 1.3);
    if (s.alive === 2 && !s.final) { s.final = true; title(s, cfg.finalText, "#ff4fa3", 500, 76, 2.2); }
    if (s.alive === 1) { s.winner = s.balls.find(x => x.on); confetti(s, 260); title(s, cfg.winText.replace("{name}", s.winner.name.toUpperCase()), s.winner.col, 430, 120); }
  },
  onBeat(s) { for (const b of s.balls) if (b.on) { const a = s.rng() * TAU; b.vx += Math.cos(a) * 120 * cfg.kick; b.vy += Math.sin(a) * 120 * cfg.kick; } },
  onDrop(s) { s.rush = true; for (const b of s.balls) if (b.on) keepSpeed(b, s.v * 1.6); },
  step(s, dt) {
    const grav = cfg.gravity * 900; s.snapCool -= dt;
    for (const b of s.balls) {
      b.vy += grav * dt * (b.on ? 1 : 2.2); b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.on) {
        if (shapeBounce(b, cfg.arenaShape, s.L)) { burst(s, b.x, b.y, 5, 240, () => b.col, 0.35, 4); sfx(s, 0.35); }
        const v = Math.hypot(b.vx, b.vy), want = s.v * (s.rush ? 1.5 : 1);
        if (v < want * 0.7) keepSpeed(b, want * 0.7); if (v > want * 1.8) keepSpeed(b, want * 1.8);
      }
    }
    if (s.winner) winFireworks(s);
    const on = s.balls.filter(b => b.on);
    if (s.t >= s.T && s.alive > 1 && s.snapCool <= 0) {              // on the drop: the rest snap off fast, winner lands right after
      this.snap(s, on[Math.floor(s.rng() * on.length)]); s.snapCool = 0.18; return;
    }
    const lag = s.t >= s.T ? 0 : s.alive - Math.max(2, this.target(s, s.t));   // behind schedule → steer balls into each other
    if (lag > 0 && on.length > 1) for (const b of on) {
      let best = null, bd = 1e9; for (const o of on) if (o !== b) { const d = Math.hypot(o.x - b.x, o.y - b.y); if (d < bd) { bd = d; best = o; } }
      const acc = 900 * Math.min(lag, 4) * dt; b.vx += (best.x - b.x) / bd * acc; b.vy += (best.y - b.y) / bd * acc;
    }
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const a = on[i], b = on[j];
      if (a.on && b.on && collide(a, b, 1)) {
        burst(s, (a.x + b.x) / 2, (a.y + b.y) / 2, 12, 400, () => "#fff", 0.35, 4); sfx(s, 0.5);
        if (s.t < s.T && s.snapCool <= 0 && s.alive > Math.max(2, this.target(s, s.t))) { this.snap(s, s.rng() < 0.5 ? a : b); s.snapCool = cfg.snapGap; }
      }
    }
  },
  draw(c, s) {
    const col = pal(s.t * 0.05), bt = cfg.pulse ? beat() * cfg.pulseAmt : 0;
    c.save(); c.globalAlpha = 0.07; c.fillStyle = col; shapePath(c, cfg.arenaShape, s.L + 8); c.fill(); c.restore();
    neon(c, col, 5 * (1 + bt * 0.5), () => shapePath(c, cfg.arenaShape, s.L + 8));
    for (const b of s.balls) if (b.on) {
      const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy) || 1, sag = Math.max(0, s.L - d) * 0.25, mx = (b.x + CX) / 2 - dy / d * sag * Math.sin(s.t * 3 + b.r), my = (b.y + CY) / 2 + dx / d * sag * Math.sin(s.t * 3 + b.r);
      neon(c, b.col, cfg.threadW, () => { c.beginPath(); c.moveTo(CX, CY); c.quadraticCurveTo(mx, my, b.x, b.y); }, 0.9);
    }
    ballDraw(c, CX, CY, 14, "#fff", col);
    for (const b of s.balls) if (b.y < H + 120) { c.globalAlpha = b.on ? 1 : 0.55; labelBall(c, b, b.name); }
    c.globalAlpha = 1;
  },
  hud(c, s) {
    if (!s.winner) topCounter(c, `Alive ${s.alive}/${s.M}`, "#ffe27a");
    if (cfg.outList) legend(c, s.balls.map(b => ({ name: b.name, col: b.col, out: !b.on })));
  },
};

// ============================================================ Plinko
STYLES.plinko = {
  name: "Plinko Rain", desc: "A marble drops on every beat of your song", tier: "free",
  hook: s => "Where will they land?",
  settings: [
    R("rows", "Peg rows", 6, 18, 1, 13),
    R("perBeat", "Marbles per beat", 1, 6, 1, 1),
    R("dropBurst", "Marbles on the drop", 0, 120, 5, 50),
    R("pegSize", "Peg size", 0.5, 2, 0.05, 1),
    R("ballScale", "Marble size", 0.5, 2, 0.05, 1),
    R("bounce", "Bounciness", 0.2, 1, 0.05, 0.5),
    R("gravity", "Gravity", 0.4, 2, 0.05, 1),
    R("chaos", "Randomness", 0, 3, 0.1, 1),
    R("autoRate", "Marbles per second (no song)", 0.5, 8, 0.5, 3),
    SEL("binMode", "Bin labels", [["count", "Marble counts"], ["pct", "Percent"], ["none", "None"]], "count"),
  ],
  init(s) {
    const rows = cfg.rows; s.sp = Math.min(70, 900 / (rows + 2)); s.top = 560; s.pegs = []; s.balls = []; s.total = 0;
    for (let r = 0; r < rows; r++) { const n = r + 3; for (let j = 0; j < n; j++) s.pegs.push({ x: CX + (j - (n - 1) / 2) * s.sp, y: s.top + r * s.sp * 0.88, glow: 0, row: r }); }
    s.binY = s.top + rows * s.sp * 0.88 + 24; s.nb = rows + 2; s.bins = new Array(s.nb).fill(0); s.binGlow = new Array(s.nb).fill(0);
    s.spawnT = 0;
  },
  drop(s, n) { s.since = 0; for (let i = 0; i < n; i++) s.balls.push({ x: CX + (s.rng() - 0.5) * s.sp * 0.6, y: s.top - 120 - i * 24, vx: (s.rng() - 0.5) * 40, vy: 0, r: Math.max(7, s.sp * 0.16) * cfg.ballScale, col: pal(s.rng() * cfg.cycles + s.t * cfg.drift * 0.2) }); s.total += n; },
  onBeat(s) { this.drop(s, cfg.perBeat); },
  onDrop(s) { this.drop(s, cfg.dropBurst); confetti(s, 140); },
  step(s, dt) {
    s.since = (s.since || 0) + dt;
    if (!onsets.length || !song) { s.spawnT -= dt; if (s.spawnT <= 0) { this.drop(s, cfg.perBeat); s.spawnT = 1 / cfg.autoRate; } }
    else if (s.since > 1.5 / cfg.autoRate) this.drop(s, 1);   // quiet part with no beats: keep marbles coming
    const pr = Math.max(5, s.sp * 0.09) * cfg.pegSize, e = 1 + cfg.bounce;
    for (const b of s.balls) {
      b.vy += 2100 * cfg.gravity * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      for (const p of s.pegs) {
        const dx = b.x - p.x, dy = b.y - p.y; if (Math.abs(dy) > 60 || Math.abs(dx) > 60) continue;
        const d = Math.hypot(dx, dy), m = b.r + pr;
        if (d < m && d > 0) { const nx = dx / d, ny = dy / d; b.x = p.x + nx * m; b.y = p.y + ny * m; const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= e * vn * nx; b.vy -= e * vn * ny; b.vx += (s.rng() - 0.5) * 90 * cfg.chaos; if (vn < -250 && s.rng() < 0.25) sfx(s, 0.35); } p.glow = 1; p.col = b.col; }
      }
      const half = (s.nb / 2) * s.sp; if (b.x < CX - half) { b.x = CX - half; b.vx = Math.abs(b.vx) * 0.5; } if (b.x > CX + half) { b.x = CX + half; b.vx = -Math.abs(b.vx) * 0.5; }
      if (b.y > s.binY) { const i = clamp(Math.floor((b.x - (CX - half)) / s.sp), 0, s.nb - 1); s.bins[i]++; s.binGlow[i] = 1; b.done = true;
        burst(s, b.x, s.binY, 8, 280, () => b.col, 0.45, 4); }
    }
    s.balls = s.balls.filter(b => !b.done);
    for (const p of s.pegs) p.glow *= Math.exp(-dt * 5);
    for (let i = 0; i < s.nb; i++) s.binGlow[i] *= Math.exp(-dt * 4);
  },
  draw(c, s) {
    const pr = Math.max(5, s.sp * 0.09) * cfg.pegSize, rows = cfg.rows, tri = () => { c.beginPath(); c.moveTo(CX, s.top - s.sp * 1.2); c.lineTo(CX - (rows + 3) / 2 * s.sp, s.binY - 6); c.lineTo(CX + (rows + 3) / 2 * s.sp, s.binY - 6); c.closePath(); };
    neon(c, pal(s.t * 0.05, 0.8), 3, tri, 0.6);
    for (const p of s.pegs) {
      const base = pal(p.row / rows * 0.5 + s.t * 0.04);
      if (p.glow > 0.05) ballDraw(c, p.x, p.y, pr * (1 + p.glow * 0.6), "#fff", p.col || base);
      else { c.fillStyle = base; c.globalAlpha = 0.85; c.beginPath(); c.arc(p.x, p.y, pr, 0, TAU); c.fill(); c.globalAlpha = 1; }
    }
    for (const b of s.balls) ballDraw(c, b.x, b.y, b.r, b.col, b.col);
    const half = (s.nb / 2) * s.sp, mx = Math.max(1, ...s.bins), tot = s.bins.reduce((a, b) => a + b, 0) || 1, binH = Math.min(520, H - s.binY - 230);
    for (let i = 0; i < s.nb; i++) {
      const x = CX - half + i * s.sp, h = 12 + s.bins[i] / mx * binH, col = colorAt(i, s.nb, s);
      const gr = c.createLinearGradient(0, s.binY + 20, 0, s.binY + 20 + binH); gr.addColorStop(0, pal(i / s.nb, 0.15 + 0.45 * s.binGlow[i])); gr.addColorStop(1, pal(i / s.nb, 0.55));
      c.fillStyle = gr; c.fillRect(x + 4, s.binY + 20 + binH - h, s.sp - 8, h);
      neon(c, col, 2, () => { c.beginPath(); c.moveTo(x + 2, s.binY + 10); c.lineTo(x + 2, s.binY + 22 + binH); c.lineTo(x + s.sp - 2, s.binY + 22 + binH); c.lineTo(x + s.sp - 2, s.binY + 10); }, 0.4 + s.binGlow[i]);
      if (cfg.binMode !== "none") { c.font = font(Math.min(28, s.sp * 0.42), 800); c.textAlign = "center"; c.fillStyle = "#fff";
        c.fillText(cfg.binMode === "pct" ? Math.round(s.bins[i] / tot * 100) + "%" : s.bins[i], x + s.sp / 2, s.binY + binH + 62); }
    }
  },
  hud(c, s) { topCounter(c, `Marbles: ${s.total}`, "#ff9ad5"); },
};

// ============================================================ Growing ball
STYLES.grow = {
  name: "Growing Ball", desc: "Grows with every bounce until it fills the arena", tier: "free", neverStop: true,
  hook: s => "Will it fill the circle?",
  settings: [
    SEL("growShape", "Arena shape", [["circle", "Circle"], ["square", "Square"], ["hex", "Hexagon"]], "circle"),
    R("arena", "Arena size", 300, 520, 5, 460),
    R("ballSize", "Start size", 6, 60, 1, 16),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("growCurve", "Growth pacing", 0.5, 3, 0.05, 1.35),
    R("ghosts", "Ghost outlines", 0, 120, 1, 70),
    R("minis", "Mini balls after pop", 0, 40, 1, 16),
    SEL("ballFill", "Ball color", [["shift", "Shifts each hit"], ["theme", "Theme gradient"], ["solid", "Solid (ball color)"]], "shift"),
    COL("ballColor", "Ball color", "#ffffff"),
    TXT("winText", "Pop text", "FULL!"),
  ],
  init(s) { s.R = cfg.arena; s.r0 = cfg.ballSize; const a = s.rng() * TAU; s.v = cfg.speed * 760; s.b = { x: CX, y: CY - 100, vx: Math.cos(a) * s.v, vy: Math.sin(a) * s.v, r: s.r0 }; s.hits = 0; s.popped = false; s.minis = []; s.ring = []; },
  targetR(s, t) { return s.r0 + (s.R * (cfg.growShape === "hex" ? 0.86 : 1) - 8 - s.r0) * Math.pow(Math.min(1, t / s.T), cfg.growCurve); },
  col(s) { return cfg.ballFill === "solid" ? cfg.ballColor : cfg.ballFill === "theme" ? pal(s.b.r / s.R) : pal(s.hits * 0.07); },
  pop(s) {
    s.popped = true; const b = s.b; burst(s, b.x, b.y, 320, 1300, () => pal(s.rng()), 1.1, 8); confetti(s, 200); sfx(s, 1.5); swell(s, 1);
    title(s, cfg.winText, "#fff", CY, 130, 2.5);
    if (cfg.neverStop) for (let i = 0; i < cfg.minis; i++) { const a = i / cfg.minis * TAU; s.minis.push({ x: CX + Math.cos(a) * 60, y: CY + Math.sin(a) * 60, vx: Math.cos(a) * s.v * 1.3, vy: Math.sin(a) * s.v * 1.3, r: 18, col: pal(i / cfg.minis) }); }
  },
  onDrop(s) { if (!s.popped) this.pop(s); },
  step(s, dt) {
    if (!s.popped) {
      const b = s.b; b.x += b.vx * dt; b.y += b.vy * dt;
      if (cfg.growShape === "square" ? boxBounce(b, s.R) : shapeBounce(b, cfg.growShape, s.R)) this.hit(s);
      if (s.drop == null && s.t >= s.T) this.pop(s);
      s.ring.push([b.x, b.y, b.r]); while (s.ring.length > cfg.ghosts) s.ring.shift();
    }
    for (const m of s.minis) { m.x += m.vx * dt; m.y += m.vy * dt; if (screenBounce(m)) { burst(s, m.x, m.y, 6, 300, () => m.col, 0.4, 4); if (s.rng() < 0.3) sfx(s, 0.4); } }
    for (let i = 0; i < s.minis.length; i++) for (let j = i + 1; j < s.minis.length; j++) collide(s.minis[i], s.minis[j]);
  },
  hit(s) {
    const b = s.b; s.hits++; jitter(s, b, 0.5); keepSpeed(b, s.v); b.r = Math.max(b.r, this.targetR(s, s.t));
    const a = Math.atan2(b.y - CY, b.x - CX); zap(s, b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r, b.x + Math.cos(a + 0.6) * (b.r + 120), b.y + Math.sin(a + 0.6) * (b.r + 120), this.col(s));
    burst(s, b.x + Math.cos(a) * b.r, b.y + Math.sin(a) * b.r, 16, 440, () => this.col(s), 0.5, 5); sfx(s, 0.8);
  },
  draw(c, s) {
    const w = 8 * (1 + (cfg.pulse ? beat() * 0.6 * cfg.pulseAmt : 0)), col = pal(s.t * 0.05);
    neon(c, col, w, () => cfg.growShape === "square" ? (c.beginPath(), c.rect(CX - s.R, CY - s.R, s.R * 2, s.R * 2)) : shapePath(c, cfg.growShape, s.R));
    if (!s.popped) {
      const n = s.ring.length; c.save(); c.globalCompositeOperation = "lighter";
      s.ring.forEach(([x, y, r], i) => { if (i % 2) return; c.strokeStyle = pal(i / 50 + s.t * 0.1, i / n * 0.55); c.lineWidth = 2.5; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); });
      c.restore();
      const b = s.b, bc = this.col(s); ballDraw(c, b.x, b.y, b.r, bc, bc, true);
    }
    for (const m of s.minis) ballDraw(c, m.x, m.y, m.r, m.col, m.col);
  },
  hud(c, s) { topCounter(c, `Bounces: ${s.hits}`, "#9be7ff"); },
};

// ============================================================ Escape race (new)
STYLES.race = {
  name: "Escape Race", desc: "Several balls race through the ring gaps. Whoever finds the channel on the drop escapes", tier: "pro", isNew: true, names: true,
  hook: s => "Which ball escapes first?",
  settings: [
    R("count", "Racers", 2, 8, 1, 4),
    AREA("names", "Names (comma separated)", "Red, Blue, Green, Yellow, Purple, Orange, Pink, Cyan"),
    SEL("rings", "Rings", [[200, "200"], [500, "500"], [1000, "1,000"], [3000, "3,000"]], 1000),
    ...RING_LOOK,
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballSize", "Ball size", 10, 40, 1, 18),
    TXT("winText", "Winner text ({name})", "{name} ESCAPED FIRST!"),
  ],
  init(s) {
    RING.init(s, cfg.rings, Math.max(cfg.innerR, 170), cfg.spacing); s.done = false; s.v = cfg.speed * 400;
    const names = pickNames(s, cfg.count);
    s.balls = names.map((name, i) => { const a = i / names.length * TAU + 0.3, va = s.rng() * TAU;
      return { x: CX + Math.cos(a) * 60, y: CY + Math.sin(a) * 60, vx: Math.cos(va) * s.v, vy: Math.sin(va) * s.v, r: cfg.ballSize, name, col: colorAt(i, names.length, s), score: 0 }; });
  },
  finish(s, w, a) {
    if (s.done) return; s.done = true; if (RING.remaining(s)) RING.shatter(s);
    w = w || s.balls.slice().sort((x, y) => y.score - x.score)[0]; s.winner = w; sfx(s, 1.5); swell(s, 1); confetti(s, 200);
    title(s, cfg.winText.replace("{name}", w.name.toUpperCase()), w.col, CY + 640, 84, 3);
    a = a == null ? Math.atan2(w.y - CY, w.x - CX) : a; w.vx = Math.cos(a) * s.v * 1.8; w.vy = Math.sin(a) * s.v * 1.8;
  },
  onDrop(s) { if (!s.done) RING.finale(s); },
  step(s, dt) {
    const cap = s.rs.fin === 2 ? s.rs.cap : null;
    for (const b of s.balls) if (b !== cap) { b.x += b.vx * dt; b.y += b.vy * dt; }
    if (!s.done) {
      RING.step(s, dt, s.balls.filter(b => b !== cap), (b, a) => this.finish(s, b, a));
      if (!s.done && s.drop != null && s.t > s.drop + 6) this.finish(s);
    } else for (const b of s.balls) { if (b === s.winner) screenBounce(b); else bounceInCircle(b, s.rs.rin); }
    for (let i = 0; i < s.balls.length; i++) for (let j = i + 1; j < s.balls.length; j++) if (s.balls[i] !== cap && s.balls[j] !== cap) collide(s.balls[i], s.balls[j]);
    for (const b of s.balls) if (b !== cap) keepSpeed(b, s.v * (b === s.winner ? 1.8 : 1));
    if (s.done) winFireworks(s, 0.5);
  },
  draw(c, s) { RING.drawBack(c, s); RING.draw(c, s); for (const b of s.balls) labelBall(c, b, b.name.slice(0, 6)); },
  hud(c, s) {
    if (!s.done) RING.hud(c, s);
    const best = Math.max(1, ...s.balls.map(b => b.score)), sorted = s.balls.slice().sort((a, b) => b.score - a.score);
    c.fillStyle = "rgba(0,0,0,.6)"; roundRect(c, CX - 320, 340, 640, sorted.length * 46 + 14, 18); c.fill();
    sorted.forEach((b, i) => { const y = 370 + i * 46, w = 600 * b.score / best;
      c.fillStyle = "rgba(255,255,255,.08)"; c.fillRect(CX - 300, y - 15, 600, 30);
      c.save(); c.shadowColor = b.col; c.shadowBlur = cfg.glow ? 16 : 0; c.fillStyle = b.col; c.fillRect(CX - 300, y - 15, Math.max(6, w), 30); c.restore();
      c.font = font(24, 800); c.textAlign = "left"; c.textBaseline = "middle"; c.fillStyle = "#000"; c.fillText(`${b.name} ${b.score}`, CX - 290, y + 1); });
  },
};

// ============================================================ String art (new)
STYLES.string = {
  name: "String Art", desc: "Every bounce ties a glowing string to the ball", tier: "pro", isNew: true, neverStop: true,
  hook: s => "Watch the strings build…",
  settings: [
    SEL("arenaShape", "Arena", [["circle", "Circle"], ["square", "Square"], ["hex", "Hexagon"]], "circle"),
    R("arena", "Arena size", 300, 520, 5, 460),
    R("maxStrings", "Max strings", 10, 400, 10, 200),
    SEL("stringMode", "Strings connect", [["ball", "Bounce point → ball"], ["center", "Bounce point → center"], ["chain", "Bounce → previous bounce"]], "ball"),
    R("stringW", "String thickness", 0.5, 6, 0.25, 1.5),
    R("stringAlpha", "String brightness", 0.1, 1, 0.05, 0.6),
    R("speed", "Ball speed", 0.3, 3, 0.05, 1.6),
    R("ballSize", "Ball size", 6, 50, 1, 16),
    R("accel", "Speed-up per bounce %", 0, 3, 0.1, 0.4),
    COL("ballColor", "Ball color", "#ffffff"),
    TXT("winText", "Drop text", "SNAP!"),
  ],
  init(s) { s.R = cfg.arena; const a = s.rng() * TAU; s.v = cfg.speed * 760; s.b = { x: CX, y: CY, vx: Math.cos(a) * s.v, vy: Math.sin(a) * s.v, r: cfg.ballSize }; s.pins = []; s.snapped = false; s.hits = 0; },
  onDrop(s) {
    s.snapped = true; sfx(s, 1.5); confetti(s, 180); title(s, cfg.winText, "#fff", CY, 130, 2.5);
    for (const p of s.pins) burst(s, p.x, p.y, 4, 500, () => p.col, 0.8, 5);
    s.pins = []; if (cfg.neverStop) s.v *= 1.3;
  },
  step(s, dt) {
    const b = s.b; b.x += b.vx * dt; b.y += b.vy * dt;
    const hit = cfg.arenaShape === "square" ? boxBounce(b, s.R) : shapeBounce(b, cfg.arenaShape, s.R);
    if (hit) {
      s.hits++; jitter(s, b, 0.35); s.v *= 1 + cfg.accel / 100; keepSpeed(b, s.v); sfx(s, 0.7);
      if (!s.snapped || cfg.neverStop) { const d = Math.hypot(b.x - CX, b.y - CY) || 1, px = CX + (b.x - CX) / d * (d + b.r), py = CY + (b.y - CY) / d * (d + b.r);
        s.pins.push({ x: px, y: py, col: pal(s.hits * 0.03 * cfg.cycles + s.t * cfg.drift * 0.2) }); if (s.pins.length > cfg.maxStrings) s.pins.shift();
        burst(s, px, py, 10, 320, () => pal(s.hits * 0.03), 0.45, 4); }
    }
  },
  draw(c, s) {
    neon(c, pal(s.t * 0.05), 5, () => cfg.arenaShape === "square" ? (c.beginPath(), c.rect(CX - s.R, CY - s.R, s.R * 2, s.R * 2)) : shapePath(c, cfg.arenaShape, s.R));
    const b = s.b;
    c.save(); c.lineWidth = cfg.stringW * (1 + (cfg.pulse ? beat() * cfg.pulseAmt : 0)); c.globalCompositeOperation = "lighter";
    s.pins.forEach((p, i) => { c.globalAlpha = cfg.stringAlpha * (0.35 + 0.65 * (i + 1) / s.pins.length); c.strokeStyle = p.col; c.beginPath(); c.moveTo(p.x, p.y);
      if (cfg.stringMode === "center") c.lineTo(CX, CY); else if (cfg.stringMode === "chain") { const q = s.pins[i + 1] || b; c.lineTo(q.x, q.y); } else c.lineTo(b.x, b.y); c.stroke(); });
    c.restore();
    for (const p of s.pins) { c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, 4, 0, TAU); c.fill(); }
    ballDraw(c, b.x, b.y, b.r, cfg.ballColor, pal(s.t * 0.2), true);
  },
  hud(c, s) { topCounter(c, `Strings: ${s.hits}`, "#c7a6ff"); },
};

// ============================================================ Squeeze box (new)
STYLES.squeeze = {
  name: "Squeeze", desc: "The walls close in on every bounce. Then it bursts", tier: "pro", isNew: true, neverStop: true,
  hook: s => "How small can it get?",
  settings: [
    SEL("boxShape", "Box shape", [["square", "Square"], ["circle", "Circle"], ["hex", "Hexagon"]], "square"),
    R("arena", "Start size", 300, 520, 5, 480),
    R("minSize", "Smallest size %", 5, 60, 1, 14),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballSize", "Ball size", 6, 40, 1, 14),
    R("speedUp", "Speed-up as it shrinks", 0, 3, 0.1, 1.2),
    R("wallW", "Wall thickness", 2, 24, 1, 6),
    CHK("echo", "Show old walls", true),
    COL("ballColor", "Ball color", "#ffffff"),
    TXT("winText", "Burst text", "BURST!"),
  ],
  init(s) { s.R0 = cfg.arena; s.R = s.R0; const a = s.rng() * TAU; s.v0 = cfg.speed * 700; s.b = { x: CX, y: CY, vx: Math.cos(a) * s.v0, vy: Math.sin(a) * s.v0, r: cfg.ballSize }; s.hits = 0; s.free = false; s.echo = []; },
  size(s, t) { const u = Math.min(1, t / s.T); return s.R0 * lerp(1, cfg.minSize / 100, Math.pow(u, 1.2)); },
  path(c, r) { if (cfg.boxShape === "square") { c.beginPath(); c.rect(CX - r, CY - r, r * 2, r * 2); } else shapePath(c, cfg.boxShape, r); },
  burstOut(s) {
    s.free = true; sfx(s, 1.5); swell(s, 1); confetti(s, 220); title(s, cfg.winText, "#fff", CY, 140, 2.5);
    for (let j = 0; j < 260 * cfg.parts; j++) { const a = s.rng() * TAU, v = 300 + s.rng() * 1200; spawn(s, CX + Math.cos(a) * s.R, CY + Math.sin(a) * s.R, Math.cos(a) * v, Math.sin(a) * v, pal(s.rng()), 0.8 + s.rng(), 4 + s.rng() * 6, 150); }
    keepSpeed(s.b, s.v0 * 1.4);
  },
  onDrop(s) { if (!s.free) this.burstOut(s); },
  step(s, dt) {
    const b = s.b; b.x += b.vx * dt; b.y += b.vy * dt;
    if (!s.free) {
      const R = Math.max(b.r * 1.6, this.size(s, s.t)); if (R < s.R) s.R = R;
      const hit = cfg.boxShape === "square" ? boxBounce(b, s.R) : shapeBounce(b, cfg.boxShape, s.R);
      if (hit) { s.hits++; jitter(s, b, 0.4); const v = s.v0 * (1 + cfg.speedUp * (1 - s.R / s.R0)); keepSpeed(b, v); sfx(s, 0.7);
        burst(s, b.x, b.y, 12, 360, () => pal(s.hits * 0.05), 0.4, 4); if (cfg.echo && s.hits % 2 === 0) { s.echo.push(s.R); if (s.echo.length > 40) s.echo.shift(); } }
      if (s.drop == null && s.t >= s.T) this.burstOut(s);
    } else if (cfg.neverStop) { if (screenBounce(b)) { burst(s, b.x, b.y, 14, 500, () => pal(s.rng()), 0.5, 5); sfx(s, 0.6); } }
  },
  draw(c, s) {
    if (cfg.echo) { c.save(); c.globalCompositeOperation = "lighter"; s.echo.forEach((r, i) => { c.strokeStyle = pal(i / 40 * cfg.cycles + s.t * cfg.drift * 0.2, 0.4); c.lineWidth = 2; this.path(c, r); c.stroke(); }); c.restore(); }
    if (!s.free) neon(c, pal(s.hits * 0.03 + s.t * 0.05), cfg.wallW * (1 + (cfg.pulse ? beat() * 0.6 * cfg.pulseAmt : 0)), () => this.path(c, s.R));
    const b = s.b; ballDraw(c, b.x, b.y, b.r, cfg.ballColor, pal(s.t * 0.2), true);
  },
  hud(c, s) { topCounter(c, `Bounces: ${s.hits}`, "#9bffcf"); },
};

// ============================================================ Polyrhythm
STYLES.poly = {
  name: "Polyrhythm", desc: "Dots swing at different speeds and line up on the drop", tier: "pro",
  hook: s => "Wait for them to line up…",
  settings: [
    R("dots", "Dots", 6, 48, 1, 21),
    R("loops", "Speed", 5, 60, 1, 24),
    R("lapStep", "Speed difference", 1, 4, 1, 1),
    SEL("polyLayout", "Layout", [["arc", "Half circles"], ["full", "Full circles"], ["lines", "Bars"]], "arc"),
    R("dotSize", "Dot size", 6, 30, 1, 12),
    R("lineW", "Line thickness", 1, 12, 0.5, 3),
    R("lineDim", "Resting line brightness", 0, 1, 0.05, 0.3),
    CHK("notes", "Each dot plays its own note", true),
    TXT("winText", "Line-up text", "ALIGNED"),
  ],
  init(s) { s.n = cfg.dots; s.prev = new Array(s.n).fill(0); s.fl = new Array(s.n).fill(0); s.Tc = s.drop != null ? s.drop : s.dur; s.hits = 0; },
  laps(s, i) { return cfg.loops + i * cfg.lapStep; },
  phase(s, i, t) { return 2 * this.laps(s, i) * t / s.Tc; },
  pos(s, i, t) {
    const p = this.phase(s, i, t), f = p % 2, u = f < 1 ? f : 2 - f;
    if (cfg.polyLayout === "lines") { const y = 600 + i * (900 / s.n); return [lerp(140, W - 140, u), y]; }
    const r = 110 + (440 - 110) * i / Math.max(1, s.n - 1);
    if (cfg.polyLayout === "full") { const a = -Math.PI / 2 + p * Math.PI; return [CX + Math.cos(a) * r, CY + Math.sin(a) * r]; }
    const a = Math.PI + u * Math.PI; return [CX + Math.cos(a) * r, CY + 260 + Math.sin(a) * r];
  },
  onDrop(s) { confetti(s, 200); title(s, cfg.winText, "#fff", 560, 110, 2.5); sfx(s, 1.4, 0); swell(s, 1); },
  step(s, dt) {
    for (let i = 0; i < s.n; i++) {
      const p = Math.floor(this.phase(s, i, s.t));
      if (p !== s.prev[i]) { s.prev[i] = p; s.fl[i] = 1; s.hits++; const [x, y] = this.pos(s, i, s.t); burst(s, x, y, 7, 280, () => colorAt(i, s.n, s), 0.45, 4); if (cfg.notes) sfx(s, 0.45, i); }
      s.fl[i] *= Math.exp(-dt * 5);
    }
  },
  draw(c, s) {
    const lay = cfg.polyLayout;
    for (let i = 0; i < s.n; i++) {
      const col = colorAt(i, s.n, s), r = 110 + (440 - 110) * i / Math.max(1, s.n - 1);
      c.globalAlpha = cfg.lineDim + (1 - cfg.lineDim) * s.fl[i];
      neon(c, col, cfg.lineW + 4 * s.fl[i], () => { c.beginPath();
        if (lay === "lines") { const y = 600 + i * (900 / s.n); c.moveTo(140, y); c.lineTo(W - 140, y); }
        else if (lay === "full") c.arc(CX, CY, r, 0, TAU); else c.arc(CX, CY + 260, r, Math.PI, TAU); }, s.fl[i]);
    }
    c.globalAlpha = 1;
    if (lay === "arc") neon(c, "rgba(255,255,255,.6)", 2, () => { c.beginPath(); c.moveTo(CX - 470, CY + 260); c.lineTo(CX + 470, CY + 260); }, 0.3);
    for (let i = 0; i < s.n; i++) { const [x, y] = this.pos(s, i, s.t); ballDraw(c, x, y, cfg.dotSize + 6 * s.fl[i], s.fl[i] > 0.3 ? "#fff" : colorAt(i, s.n, s), colorAt(i, s.n, s)); }
  },
  hud(c, s) { const left = Math.max(0, s.Tc - s.t); topCounter(c, left > 0 ? `Line-up in ${left.toFixed(1)}s` : `Hits: ${s.hits}`, "#ffe27a"); },
};

// ============================================================ Spirograph pencils
let SPIRO_LAYER = null;
STYLES.spiro = {
  name: "Spirograph", desc: "Glowing pencils draw spirals that bloom to the music", tier: "pro",
  hook: s => "Watch what they draw…",
  settings: [
    R("arms", "Pencils", 1, 40, 1, 6),
    R("petals", "Loops per spiral", 3, 17, 1, 7),
    R("speed", "Speed", 0.3, 2.5, 0.05, 1),
    R("size", "Size", 150, 500, 5, 420),
    R("dot", "Line thickness", 1, 8, 0.5, 2),
    R("fade", "Lines fade", 0, 1, 0.05, 0.15, { hint: "0 = lines stay forever." }),
    R("react", "Music reaction", 0, 3, 0.1, 1),
    CHK("mirror", "Mirror (kaleidoscope)", false),
    CHK("center", "Pencil tips glow", true),
  ],
  init(s) {
    if (!SPIRO_LAYER) SPIRO_LAYER = mkCanvas(W, H);
    s.lg = SPIRO_LAYER.getContext("2d"); s.lg.setTransform(1, 0, 0, 1, 0, 0); s.lg.clearRect(0, 0, W, H);
    s.kick = 0; s.boom = 0; s.fadeT = 0;
    s.pens = Array.from({ length: cfg.arms }, (_, i) => { const k = cfg.petals + Math.floor(s.rng() * 3) - 1, m = [2, 3, 3, 4][Math.floor(s.rng() * 4)], R0 = 1, r = R0 * m / Math.max(m + 1, k), d = r * (0.75 + s.rng() * 0.5);
      return { R0, r, d, w: (0.35 + s.rng() * 0.5) * (s.rng() < 0.5 ? -1 : 1), ph: s.rng() * TAU, rot: i / cfg.arms * TAU, col: colorAt(i, cfg.arms, s), x: null, y: null, th: 0 }; });
  },
  pt(s, p) {
    const th = p.th, R0 = p.R0, r = p.r, d = p.d, sz = cfg.size * (s.t < s.T ? 0.45 + 0.55 * Math.min(1, s.t / s.T) : 1) * (1 + s.boom * 0.25) / (R0 - r + d);
    const x = (R0 - r) * Math.cos(th) + d * Math.cos((R0 - r) / r * th), y = (R0 - r) * Math.sin(th) - d * Math.sin((R0 - r) / r * th);
    const cr = Math.cos(p.rot), sr = Math.sin(p.rot); return [CX + (x * cr - y * sr) * sz, CY + (x * sr + y * cr) * sz];
  },
  onDrop(s) { s.boom = 1; confetti(s, 160); sfx(s, 1.4); swell(s, 1); for (const p of s.pens) if (p.x != null) burst(s, p.x, p.y, 30, 700, () => p.col, 0.9, 6); },
  onBeat(s) { s.kick = 1; },
  step(s, dt) {
    const bt = beat() * cfg.react; s.kick *= Math.exp(-dt * 6); s.boom *= Math.exp(-dt * 1.2);
    const lg = s.lg; lg.globalCompositeOperation = "lighter"; lg.lineCap = "round"; lg.lineWidth = cfg.dot * (1 + bt * 0.5);
    for (const p of s.pens) {
      p.th += dt * (1.6 + bt * 2 + s.kick * 1.5 * cfg.react) * cfg.speed * Math.sign(p.w) * (0.6 + Math.abs(p.w));
      const [x, y] = this.pt(s, p);
      if (p.x != null) { lg.strokeStyle = p.col; lg.globalAlpha = 0.7; lg.beginPath(); lg.moveTo(p.x, p.y); lg.lineTo(x, y); lg.stroke();
        if (cfg.mirror) { lg.beginPath(); lg.moveTo(W - p.x, p.y); lg.lineTo(W - x, y); lg.stroke(); } }
      p.x = x; p.y = y;
    }
    s.fadeT += dt; const fade = cfg.fade + (s.dropped && s.t - s.drop < 1 ? 0.8 : 0);
    if (fade > 0 && s.fadeT > 1 / 30) { lg.globalCompositeOperation = "destination-out"; lg.globalAlpha = Math.min(1, fade * 0.03 * s.fadeT * 30); lg.fillStyle = "#000"; lg.fillRect(0, 0, W, H); s.fadeT = 0; }
    lg.globalAlpha = 1; lg.globalCompositeOperation = "source-over";
  },
  draw(c, s) {
    c.save(); c.globalCompositeOperation = "lighter"; c.drawImage(SPIRO_LAYER, 0, 0); c.restore();
    if (cfg.center) for (const p of s.pens) if (p.x != null) ballDraw(c, p.x, p.y, 6 + 6 * s.kick, "#fff", p.col);
  },
  hud(c, s) { topCounter(c, `Pencils: ${s.pens.length}`, "#ff9ad5"); },
};
