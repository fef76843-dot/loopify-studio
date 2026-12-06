"use strict";
// Every style = its own generator page. `settings` is the style's own panel; app.js adds the shared panels.
const STYLES = {};
const NAMES_DEF = "USA, Brazil, Japan, France, Germany, Mexico, Canada, Italy, Spain, India, China, Korea, UK, Argentina, Egypt, Nigeria, Turkey, Sweden, Australia, Philippines, Poland, Greece, Chile, Morocco, Vietnam, Norway, Peru, Kenya, Ireland, Portugal";
const SHAPES = [["circle", "Circle"], ["hex", "Hexagon"], ["square", "Square"], ["pent", "Pentagon"], ["tri", "Triangle"], ["oct", "Octagon", "pro"], ["star", "Star", "pro"]];
const sp = x => x * (cfg.speed || 1);

// ============================================================ Ring escape
STYLES.rings = {
  name: "Ring Escape", desc: "One ball smashes its way out of up to 25,000 rings", tier: "free", neverStop: true,
  hook: s => `Can it escape ${s.N.toLocaleString()} rings?`,
  settings: [
    SEL("rings", "Rings", [[100, "100"], [500, "500"], [1000, "1,000"], [3000, "3,000"], [5000, "5,000"], [10000, "10,000"], [25000, "25,000", "pro"]], 3000),
    SEL("shape", "Ring shape", SHAPES, "circle"),
    R("gap", "Gap size°", 0, 120, 1, 40),
    R("spin", "Spin speed", 0, 6, 0.1, 1.4),
    SEL("spinDir", "Spin direction", [["cw", "Clockwise"], ["ccw", "Counter-clockwise"], ["alt", "Every other ring flips", "pro"]], "cw"),
    R("twist", "Spiral twist", 0, 90, 1, 14),
    R("innerR", "Inner size", 60, 300, 5, 105),
    R("outerR", "Outer size", 320, 530, 5, 505),
    R("ringW", "Ring thickness", 0.3, 2.5, 0.05, 1),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballSize", "Ball size", 6, 50, 1, 16),
    R("ballTrail", "Ball trail", 0, 40, 1, 14),
    COL("ballColor", "Ball color", "#ffffff"),
    R("curve", "Break pacing", 0.6, 3, 0.05, 1.65, { hint: "Higher = slow start, then rings fly off near the drop." }),
    TXT("winText", "Escape text", "ESCAPED!"),
  ],
  init(s) {
    s.N = cfg.rings; s.broken = 0; s.rin = cfg.innerR; s.rout = Math.max(cfg.outerR, cfg.innerR + 40); s.free = false; s.escaped = false;
    const a = s.rng() * TAU, v = cfg.speed * 820; s.v = v;
    s.b = { x: CX, y: CY, vx: Math.cos(a) * v, vy: Math.sin(a) * v, r: Math.min(cfg.ballSize, s.rin - 8) };
    s.hitGlow = 0; s.trail = [];
  },
  rad(s, i) { return s.rin + (s.rout - s.rin) * (s.N <= 1 ? 0 : i / (s.N - 1)); },
  left(s, t) { const u = Math.min(1, t / s.T); return Math.round(s.N * (1 - Math.pow(u, cfg.curve))); },
  breakRings(s, k, ang) {
    const from = s.broken; s.broken = Math.min(s.N, s.broken + k);
    const n = Math.min(90, 8 + k * 2) * cfg.parts;
    for (let j = 0; j < n; j++) { const i = from + Math.floor(s.rng() * Math.max(1, s.broken - from)), r = this.rad(s, i), a = ang + (s.rng() - 0.5) * 2.6, v = 250 + s.rng() * 650;
      spawn(s, CX + Math.cos(a) * r, CY + Math.sin(a) * r, Math.cos(a) * v, Math.sin(a) * v, colorAt(i, s.N, s), 0.5 + s.rng() * 0.7, 3 + s.rng() * 5, 200); }
  },
  escape(s) {
    const left = s.N - s.broken, b = s.b;
    if (left > 0) this.breakRings(s, left, Math.atan2(b.y - CY, b.x - CX));
    for (let j = 0; j < 260 * cfg.parts; j++) { const a = s.rng() * TAU, r = s.rin + s.rng() * (s.rout - s.rin), v = 300 + s.rng() * 1100;
      spawn(s, CX + Math.cos(a) * r, CY + Math.sin(a) * r, Math.cos(a) * v, Math.sin(a) * v, pal(s.rng()), 0.7 + s.rng() * 0.9, 4 + s.rng() * 6, 150); }
    s.free = true; s.escaped = true; confetti(s, 180); sfx(s, 1.4);
    floatText(s, cfg.winText, CX, CY - 380, "#fff", 96, 2);
    if (cfg.neverStop) keepSpeed(b, s.v * 1.35);
  },
  onDrop(s) { if (!s.escaped) this.escape(s); },
  step(s, dt) {
    const b = s.b; b.x += b.vx * dt; b.y += b.vy * dt;
    if (!s.free) {
      const R = shapeR(cfg.shape, Math.atan2(b.y - CY, b.x - CX), this.rad(s, s.broken), s.t * cfg.spin * 0.25) + b.r;
      if (bounceInCircle(b, R)) {
        jitter(s, b, 0.4); keepSpeed(b, s.v);
        const remaining = s.N - s.broken; let k = Math.max(1, remaining - this.left(s, s.t));
        if (s.t < s.T) k = Math.min(k, remaining - 1);
        if (k > 0) this.breakRings(s, k, Math.atan2(b.y - CY, b.x - CX));
        s.hitGlow = 1; sfx(s, 0.8);
      }
      if (s.drop == null && s.t >= s.T && !s.escaped) this.escape(s);
    } else if (cfg.neverStop) {
      if (screenBounce(b)) { jitter(s, b, 0.3); burst(s, b.x, b.y, 18, 500, () => pal(s.rng()), 0.6, 5); sfx(s, 0.7); }
    }
    s.hitGlow *= Math.exp(-dt * 7);
    s.trail.push([b.x, b.y]); while (s.trail.length > cfg.ballTrail) s.trail.shift();
  },
  draw(c, s) {
    const left = s.N - s.broken;
    if (left > 0) {
      const maxArcs = cfg.shape === "circle" ? 520 : 160, stepI = Math.max(1, Math.ceil(left / maxArcs));
      const gap = cfg.gap * Math.PI / 180, dir = cfg.spinDir === "ccw" ? -1 : 1, spin = s.t * cfg.spin * dir, twist = cfg.twist * Math.PI / 180 / 100;
      const bt = cfg.pulse ? beat() * cfg.pulseAmt : 0;
      c.lineWidth = Math.max(1.4, (s.rout - s.rin) / s.N * stepI * 0.62) * (1 + bt * 0.9) * cfg.ringW;
      const rot = s.t * cfg.spin * 0.25;
      for (let i = s.broken; i < s.N; i += stepI) {
        const r = this.rad(s, i), a0 = (cfg.spinDir === "alt" && (i / stepI | 0) % 2 ? -spin : spin) + i * twist;
        c.strokeStyle = colorAt(i, s.N, s);
        if (gap > 0) strokeShape(c, cfg.shape, r, rot, a0 + gap / 2, a0 + TAU - gap / 2); else strokeShape(c, cfg.shape, r, rot, 0, TAU);
      }
      if (s.hitGlow > 0.05) { c.lineWidth = 6; c.strokeStyle = `rgba(255,255,255,${s.hitGlow * 0.7})`; strokeShape(c, cfg.shape, this.rad(s, s.broken), rot, 0, TAU); }
    }
    const b = s.b, n = s.trail.length;
    s.trail.forEach(([x, y], i) => { c.globalAlpha = i / n * 0.35; c.fillStyle = cfg.ballColor; c.beginPath(); c.arc(x, y, b.r * (0.4 + 0.6 * i / n), 0, TAU); c.fill(); });
    c.globalAlpha = 1;
    ballDraw(c, b.x, b.y, b.r * (1 + (cfg.pulse ? beat() * 0.25 * cfg.pulseAmt : 0)), cfg.ballColor, s.free ? pal(s.t * 0.3) : cfg.ballColor, true);
  },
  hud(c, s) { if (!s.escaped) bigCounter(c, (s.N - s.broken).toLocaleString(), CY, 112); },
};

// ============================================================ Elimination
STYLES.elim = {
  name: "Elimination", desc: "Named balls fall out of the gap one by one. Last one wins", tier: "free", names: true,
  hook: s => "Which one survives?",
  settings: [
    R("count", "Balls", 2, 30, 1, 12),
    AREA("names", "Names (comma separated)", NAMES_DEF),
    R("gap", "Gap size°", 8, 120, 1, 40),
    R("spin", "Gap spin speed", 0, 6, 0.1, 1.4),
    R("arena", "Arena size", 300, 520, 5, 470),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballScale", "Ball size", 0.5, 1.6, 0.05, 1),
    R("wallW", "Wall thickness", 4, 30, 1, 12),
    CHK("shrink", "Arena shrinks over time", false),
    R("gravity", "Gravity", 0, 1.5, 0.05, 0, { tier: "pro" }),
    R("pull", "Pull to gap after drop", 0, 2, 0.05, 1),
    TXT("outText", "Out text ({name})", "{name} OUT"),
    TXT("winText", "Winner text ({name})", "{name} WINS!"),
    CHK("outList", "Show knocked-out list", false, { tier: "pro" }),
  ],
  init(s) {
    const names = pickNames(s, cfg.count); s.R0 = cfg.arena; s.R = s.R0; s.gapA = s.rng() * TAU; s.winner = null; s.outs = [];
    const v = cfg.speed * 520, br = clamp(78 - names.length * 2.2, 26, 64) * cfg.ballScale * s.R0 / 470;
    s.balls = names.map((name, i) => { const a = i / names.length * TAU, rr = (s.R0 - br - 20) * Math.sqrt(s.rng()), va = s.rng() * TAU;
      return { x: CX + Math.cos(a) * rr * 0.8, y: CY + Math.sin(a) * rr * 0.8, vx: Math.cos(va) * v, vy: Math.sin(va) * v, r: br, name, col: colorAt(i, names.length, s), out: false, passing: false }; });
    s.alive = names.length; s.M = names.length; s.v = v;
  },
  target(s, t) { return Math.max(1, Math.round(s.M - (s.M - 1) * Math.pow(Math.min(1, t / s.T), 1.1))); },
  eliminate(s, b) {
    b.out = true; s.alive--; s.outs.push(b.name); burst(s, b.x, b.y, 50, 700, () => b.col, 0.9, 7); sfx(s, 1.2);
    floatText(s, cfg.outText.replace("{name}", b.name), CX, CY - s.R0 - 120, "#ff5a7a", 60);
    if (s.alive === 1) { s.winner = s.balls.find(x => !x.out); confetti(s, 260); floatText(s, cfg.winText.replace("{name}", s.winner.name), CX, CY + s.R0 + 140, "#ffe066", 80, 3); }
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
        else if (bounceInCircle(b, s.R)) { jitter(s, b, 0.25); burst(s, b.x + dx / d * b.r, b.y + dy / d * b.r, 6, 260, () => b.col, 0.4, 4); sfx(s, 0.5); }
      }
      if (!b.passing && open && late && cfg.pull > 0) {
        const gx = CX + Math.cos(s.gapA) * s.R, gy = CY + Math.sin(s.gapA) * s.R, dd = Math.hypot(gx - b.x, gy - b.y) || 1;
        b.vx += (gx - b.x) / dd * 2600 * cfg.pull * dt; b.vy += (gy - b.y) / dd * 2600 * cfg.pull * dt;
      }
      if (!b.passing) keepSpeed(b, s.v * (s.dropped ? 1.25 : 1));
    }
    for (let i = 0; i < live.length; i++) for (let j = i + 1; j < live.length; j++) if (!live[i].passing && !live[j].passing) collide(live[i], live[j]);
  },
  draw(c, s) {
    const gap = cfg.gap * Math.PI / 180 * (s.forceOpen || s.t >= s.T ? 1.8 : 1);
    c.lineWidth = cfg.wallW * (1 + (cfg.pulse ? beat() * 0.6 * cfg.pulseAmt : 0)); c.strokeStyle = pal(s.t * 0.05);
    if (cfg.glow) { c.shadowColor = c.strokeStyle; c.shadowBlur = 24 * cfg.glowAmt; }
    c.beginPath(); s.open ? c.arc(CX, CY, s.R, s.gapA + gap / 2, s.gapA + TAU - gap / 2) : c.arc(CX, CY, s.R, 0, TAU); c.stroke(); c.shadowBlur = 0;
    for (const b of s.balls) if (b.y < H + 100) { c.globalAlpha = b.out ? 0.55 : 1; labelBall(c, b, b.name); }
    c.globalAlpha = 1;
  },
  hud(c, s) {
    if (!s.winner) hudText(c, `Remaining: ${s.alive}`, CY - s.R0 - 50);
    if (cfg.outList && s.outs.length) { c.font = font(30, 700); c.fillStyle = "rgba(255,255,255,.7)"; c.textAlign = "center";
      c.fillText("OUT: " + s.outs.slice(-6).reverse().join(" · "), CX, CY + s.R0 + 60); }
  },
};

// ============================================================ Thread clash
STYLES.thread = {
  name: "Thread Clash", desc: "Balls hang on threads and smash. Snapped = out", tier: "free", names: true,
  hook: s => "Who keeps their thread?",
  settings: [
    R("count", "Balls", 2, 16, 1, 10),
    AREA("names", "Names (comma separated)", NAMES_DEF),
    R("threadLen", "Thread length", 250, 500, 5, 430),
    R("gravity", "Gravity", 0, 1.5, 0.05, 0.35),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballScale", "Ball size", 0.5, 1.6, 0.05, 1),
    R("kick", "Beat kick", 0, 3, 0.1, 1),
    R("threadW", "Thread thickness", 1, 12, 0.5, 4),
    R("snapGap", "Min time between snaps", 0.05, 1.5, 0.05, 0.25),
    CHK("showCircle", "Show reach circle", true),
    TXT("snapText", "Snap text ({name})", "✂ {name}"),
    TXT("winText", "Winner text ({name})", "{name} WINS!"),
  ],
  init(s) {
    const names = pickNames(s, clamp(cfg.count, 2, 16)); s.L = cfg.threadLen; s.winner = null; s.v = cfg.speed * 650;
    const br = clamp(64 - names.length * 2, 34, 60) * cfg.ballScale;
    s.balls = names.map((name, i) => { const a = i / names.length * TAU, r = s.L * 0.5 + s.rng() * s.L * 0.37, va = a + Math.PI / 2;
      return { x: CX + Math.cos(a) * r, y: CY + Math.sin(a) * r, vx: Math.cos(va) * s.v, vy: Math.sin(va) * s.v, r: br, name, col: colorAt(i, names.length, s), on: true }; });
    s.alive = names.length; s.M = names.length; s.snapCool = 0;
  },
  target(s, t) { return Math.max(1, Math.round(s.M - (s.M - 1) * Math.pow(Math.min(1, t / s.T), 1.05))); },
  snap(s, b) {
    b.on = false; s.alive--; const mx = (b.x + CX) / 2, my = (b.y + CY) / 2; sfx(s, 1.2);
    burst(s, mx, my, 40, 500, () => "#ffffff", 0.7, 4); burst(s, b.x, b.y, 30, 500, () => b.col, 0.8, 6);
    floatText(s, cfg.snapText.replace("{name}", b.name), CX, CY - s.L - 130, "#ff8fa3", 56);
    if (s.alive === 1) { s.winner = s.balls.find(x => x.on); confetti(s, 260); floatText(s, cfg.winText.replace("{name}", s.winner.name), CX, CY + s.L + 170, "#ffe066", 80, 3); }
  },
  onBeat(s) { for (const b of s.balls) if (b.on) { const a = s.rng() * TAU; b.vx += Math.cos(a) * 120 * cfg.kick; b.vy += Math.sin(a) * 120 * cfg.kick; } },
  onDrop(s) { s.rush = true; for (const b of s.balls) if (b.on) keepSpeed(b, s.v * 1.6); },
  step(s, dt) {
    const grav = cfg.gravity * 900; s.snapCool -= dt;
    for (const b of s.balls) {
      b.vy += grav * dt * (b.on ? 1 : 2.2); b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.on) {
        const dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy);
        if (d > s.L) { const nx = dx / d, ny = dy / d; b.x = CX + nx * s.L; b.y = CY + ny * s.L; const vr = b.vx * nx + b.vy * ny; if (vr > 0) { b.vx -= 1.85 * vr * nx; b.vy -= 1.85 * vr * ny; } }
        const v = Math.hypot(b.vx, b.vy), want = s.v * (s.rush ? 1.5 : 1);
        if (v < want * 0.7) keepSpeed(b, want * 0.7); if (v > want * 1.8) keepSpeed(b, want * 1.8);
      }
    }
    const on = s.balls.filter(b => b.on);
    if (s.t >= s.T && s.alive > 1 && s.snapCool <= 0) {              // on the drop: the rest snap off fast, winner lands right after
      const rest = on.filter(b => b.on); this.snap(s, rest[Math.floor(s.rng() * rest.length)]); s.snapCool = 0.18; return;
    }
    const lag = s.t >= s.T ? 0 : s.alive - Math.max(2, this.target(s, s.t));   // behind schedule → steer balls into each other
    if (lag > 0 && on.length > 1) for (const b of on) {
      let best = null, bd = 1e9; for (const o of on) if (o !== b) { const d = Math.hypot(o.x - b.x, o.y - b.y); if (d < bd) { bd = d; best = o; } }
      const acc = 900 * Math.min(lag, 4) * dt; b.vx += (best.x - b.x) / bd * acc; b.vy += (best.y - b.y) / bd * acc;
    }
    for (let i = 0; i < on.length; i++) for (let j = i + 1; j < on.length; j++) {
      const a = on[i], b = on[j];
      if (a.on && b.on && collide(a, b, 1)) {
        burst(s, (a.x + b.x) / 2, (a.y + b.y) / 2, 10, 380, () => "#fff", 0.35, 4); sfx(s, 0.5);
        if (s.t < s.T && s.snapCool <= 0 && s.alive > Math.max(2, this.target(s, s.t))) { this.snap(s, s.rng() < 0.5 ? a : b); s.snapCool = cfg.snapGap; }
      }
    }
  },
  draw(c, s) {
    c.lineWidth = cfg.threadW;
    for (const b of s.balls) if (b.on) {
      const mx = (b.x + CX) / 2, my = (b.y + CY) / 2, dx = b.x - CX, dy = b.y - CY, d = Math.hypot(dx, dy) || 1, sag = Math.max(0, s.L - d) * 0.35;
      c.strokeStyle = b.col; c.globalAlpha = 0.85; c.beginPath(); c.moveTo(CX, CY); c.quadraticCurveTo(mx - dy / d * sag * Math.sin(s.t * 3 + b.r), my + dx / d * sag * Math.sin(s.t * 3 + b.r) + sag * 0.5, b.x, b.y); c.stroke();
    }
    c.globalAlpha = 1;
    if (cfg.showCircle) { c.strokeStyle = "rgba(255,255,255,.12)"; c.lineWidth = 2; c.setLineDash([10, 14]); c.beginPath(); c.arc(CX, CY, s.L, 0, TAU); c.stroke(); c.setLineDash([]); }
    ballDraw(c, CX, CY, 16, "#fff", "#fff");
    for (const b of s.balls) if (b.y < H + 120) { c.globalAlpha = b.on ? 1 : 0.6; labelBall(c, b, b.name); }
    c.globalAlpha = 1;
  },
  hud(c, s) { if (!s.winner) hudText(c, `Still attached: ${s.alive}`, CY - s.L - 60); },
};

// ============================================================ Plinko
STYLES.plinko = {
  name: "Plinko Rain", desc: "A ball drops on every beat of your song", tier: "free",
  hook: s => "Where will they land?",
  settings: [
    R("rows", "Peg rows", 6, 18, 1, 12),
    R("perBeat", "Balls per beat", 1, 6, 1, 1),
    R("dropBurst", "Balls on the drop", 0, 120, 5, 40),
    R("pegSize", "Peg size", 0.5, 2, 0.05, 1),
    R("ballScale", "Ball size", 0.5, 2, 0.05, 1),
    R("bounce", "Bounciness", 0.2, 1, 0.05, 0.5),
    R("gravity", "Gravity", 0.4, 2, 0.05, 1),
    R("chaos", "Randomness", 0, 3, 0.1, 1),
    R("autoRate", "Balls per second (no song)", 0.5, 8, 0.5, 2),
    SEL("binMode", "Bin labels", [["count", "Ball counts"], ["pct", "Percent"], ["none", "None"]], "count"),
  ],
  init(s) {
    const rows = cfg.rows; s.sp = Math.min(78, 920 / (rows + 2)); s.top = 520; s.pegs = []; s.balls = []; s.total = 0;
    for (let r = 0; r < rows; r++) { const n = r + 3; for (let j = 0; j < n; j++) s.pegs.push({ x: CX + (j - (n - 1) / 2) * s.sp, y: s.top + r * s.sp * 0.9, glow: 0 }); }
    s.binY = s.top + rows * s.sp * 0.9 + 30; s.nb = rows + 2; s.bins = new Array(s.nb).fill(0); s.binGlow = new Array(s.nb).fill(0);
    s.spawnT = 0;
  },
  drop(s, n) { for (let i = 0; i < n; i++) s.balls.push({ x: CX + (s.rng() - 0.5) * s.sp * 0.6, y: s.top - 140 - i * 26, vx: (s.rng() - 0.5) * 40, vy: 0, r: Math.max(8, s.sp * 0.17) * cfg.ballScale, col: pal(s.rng() * cfg.cycles + s.t * cfg.drift * 0.2) }); s.total += n; },
  onBeat(s) { this.drop(s, cfg.perBeat); },
  onDrop(s) { this.drop(s, cfg.dropBurst); confetti(s, 140); },
  step(s, dt) {
    if (!onsets.length || !song) { s.spawnT -= dt; if (s.spawnT <= 0) { this.drop(s, cfg.perBeat); s.spawnT = 1 / cfg.autoRate; } }
    const pr = Math.max(6, s.sp * 0.1) * cfg.pegSize, e = 1 + cfg.bounce;
    for (const b of s.balls) {
      b.vy += 2100 * cfg.gravity * dt; b.x += b.vx * dt; b.y += b.vy * dt;
      for (const p of s.pegs) {
        const dx = b.x - p.x, dy = b.y - p.y; if (Math.abs(dy) > 60 || Math.abs(dx) > 60) continue;
        const d = Math.hypot(dx, dy), m = b.r + pr;
        if (d < m && d > 0) { const nx = dx / d, ny = dy / d; b.x = p.x + nx * m; b.y = p.y + ny * m; const vn = b.vx * nx + b.vy * ny;
          if (vn < 0) { b.vx -= e * vn * nx; b.vy -= e * vn * ny; b.vx += (s.rng() - 0.5) * 90 * cfg.chaos; if (vn < -250 && s.rng() < 0.25) sfx(s, 0.35); } p.glow = 1; }
      }
      const half = (s.nb / 2) * s.sp; if (b.x < CX - half) { b.x = CX - half; b.vx = Math.abs(b.vx) * 0.5; } if (b.x > CX + half) { b.x = CX + half; b.vx = -Math.abs(b.vx) * 0.5; }
      if (b.y > s.binY) { const i = clamp(Math.floor((b.x - (CX - half)) / s.sp), 0, s.nb - 1); s.bins[i]++; s.binGlow[i] = 1; b.done = true;
        burst(s, b.x, s.binY, 6, 260, () => b.col, 0.4, 4); }
    }
    s.balls = s.balls.filter(b => !b.done);
    for (const p of s.pegs) p.glow *= Math.exp(-dt * 6);
    for (let i = 0; i < s.nb; i++) s.binGlow[i] *= Math.exp(-dt * 5);
  },
  draw(c, s) {
    const pr = Math.max(6, s.sp * 0.1) * cfg.pegSize;
    for (const p of s.pegs) { c.fillStyle = p.glow > 0.05 ? pal(p.y / 900 + s.t * 0.1) : "rgba(255,255,255,.55)"; if (cfg.glow && p.glow > 0.05) { c.shadowColor = c.fillStyle; c.shadowBlur = 20 * p.glow * cfg.glowAmt; }
      c.beginPath(); c.arc(p.x, p.y, pr * (1 + p.glow * 0.5), 0, TAU); c.fill(); c.shadowBlur = 0; }
    for (const b of s.balls) ballDraw(c, b.x, b.y, b.r, b.col, b.col);
    const half = (s.nb / 2) * s.sp, mx = Math.max(1, ...s.bins), tot = s.bins.reduce((a, b) => a + b, 0) || 1;
    for (let i = 0; i < s.nb; i++) {
      const x = CX - half + i * s.sp, h = 30 + s.bins[i] / mx * 330, col = colorAt(i, s.nb, s);
      c.fillStyle = col; c.globalAlpha = 0.35 + 0.65 * s.binGlow[i]; c.fillRect(x + 3, s.binY + 20, s.sp - 6, h); c.globalAlpha = 1;
      if (cfg.binMode !== "none") { c.font = font(Math.min(30, s.sp * 0.4), 800); c.textAlign = "center"; c.fillStyle = "#fff";
        c.fillText(cfg.binMode === "pct" ? Math.round(s.bins[i] / tot * 100) + "%" : s.bins[i], x + s.sp / 2, s.binY + h + 50); }
    }
  },
  hud(c, s) { bigCounter(c, s.total, s.top - 230, 90); },
};

// ============================================================ Growing ball
STYLES.grow = {
  name: "Growing Ball", desc: "Grows with every bounce until it fills the arena", tier: "free", neverStop: true,
  hook: s => "Will it fill the circle?",
  settings: [
    SEL("growShape", "Arena shape", [["circle", "Circle"], ["square", "Square"]], "circle"),
    R("arena", "Arena size", 300, 520, 5, 470),
    R("ballSize", "Start size", 6, 60, 1, 16),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("growCurve", "Growth pacing", 0.5, 3, 0.05, 1.35),
    R("ghosts", "Ghost outlines", 0, 80, 1, 40),
    R("minis", "Mini balls after pop", 0, 40, 1, 16),
    SEL("ballFill", "Ball color", [["shift", "Shifts each hit"], ["theme", "Theme gradient"], ["solid", "Solid (ball color)"]], "shift"),
    COL("ballColor", "Ball color", "#ffffff"),
    TXT("winText", "Pop text", "FULL!"),
  ],
  init(s) { s.R = cfg.arena; s.r0 = cfg.ballSize; const a = s.rng() * TAU; s.v = cfg.speed * 760; s.b = { x: CX, y: CY - 100, vx: Math.cos(a) * s.v, vy: Math.sin(a) * s.v, r: s.r0 }; s.hits = 0; s.popped = false; s.minis = []; s.ring = []; },
  targetR(s, t) { return s.r0 + (s.R - 8 - s.r0) * Math.pow(Math.min(1, t / s.T), cfg.growCurve); },
  col(s) { return cfg.ballFill === "solid" ? cfg.ballColor : cfg.ballFill === "theme" ? pal(s.b.r / s.R) : pal(s.hits * 0.07); },
  pop(s) {
    s.popped = true; const b = s.b; burst(s, b.x, b.y, 320, 1300, () => pal(s.rng()), 1.1, 8); confetti(s, 200); sfx(s, 1.5);
    floatText(s, cfg.winText, CX, CY - s.R - 120, "#fff", 96, 2);
    if (cfg.neverStop) for (let i = 0; i < cfg.minis; i++) { const a = i / cfg.minis * TAU; s.minis.push({ x: CX + Math.cos(a) * 60, y: CY + Math.sin(a) * 60, vx: Math.cos(a) * s.v * 1.3, vy: Math.sin(a) * s.v * 1.3, r: 18, col: pal(i / cfg.minis) }); }
  },
  onDrop(s) { if (!s.popped) this.pop(s); },
  step(s, dt) {
    if (!s.popped) {
      const b = s.b; b.x += b.vx * dt; b.y += b.vy * dt;
      if (cfg.growShape === "square") { if (boxBounce(b, s.R)) this.hit(s); }
      else if (bounceInCircle(b, s.R)) this.hit(s);
      if (s.drop == null && s.t >= s.T) this.pop(s);
      s.ring.push([b.x, b.y, b.r]); while (s.ring.length > cfg.ghosts) s.ring.shift();
    }
    for (const m of s.minis) { m.x += m.vx * dt; m.y += m.vy * dt; if (screenBounce(m)) { burst(s, m.x, m.y, 6, 300, () => m.col, 0.4, 4); if (s.rng() < 0.3) sfx(s, 0.4); } }
    for (let i = 0; i < s.minis.length; i++) for (let j = i + 1; j < s.minis.length; j++) collide(s.minis[i], s.minis[j]);
  },
  hit(s) { const b = s.b; s.hits++; jitter(s, b, 0.5); keepSpeed(b, s.v); b.r = Math.max(b.r, this.targetR(s, s.t)); burst(s, b.x, b.y, 14, 420, () => this.col(s), 0.5, 5); sfx(s, 0.8); },
  draw(c, s) {
    c.lineWidth = 10 * (1 + (cfg.pulse ? beat() * 0.6 * cfg.pulseAmt : 0)); c.strokeStyle = pal(s.t * 0.05);
    if (cfg.glow) { c.shadowColor = c.strokeStyle; c.shadowBlur = 26 * cfg.glowAmt; }
    if (cfg.growShape === "square") c.strokeRect(CX - s.R, CY - s.R, s.R * 2, s.R * 2); else { c.beginPath(); c.arc(CX, CY, s.R, 0, TAU); c.stroke(); }
    c.shadowBlur = 0;
    if (!s.popped) {
      const n = s.ring.length;
      s.ring.forEach(([x, y, r], i) => { c.strokeStyle = pal(i / 40 + s.t * 0.1, i / n * 0.5); c.lineWidth = 3; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); });
      const b = s.b, col = this.col(s); ballDraw(c, b.x, b.y, b.r, col, col, true);
    }
    for (const m of s.minis) ballDraw(c, m.x, m.y, m.r, m.col, m.col);
  },
  hud(c, s) { if (!s.popped) bigCounter(c, s.hits, CY + s.R + 130, 90); },
};

// ============================================================ Escape race (new)
STYLES.race = {
  name: "Escape Race", desc: "Several balls race to break out of the rings first", tier: "pro", isNew: true, names: true,
  hook: s => "Which ball escapes first?",
  settings: [
    R("count", "Racers", 2, 8, 1, 4),
    AREA("names", "Names (comma separated)", "Red, Blue, Green, Yellow, Purple, Orange, Pink, Cyan"),
    SEL("rings", "Rings", [[200, "200"], [500, "500"], [1000, "1,000"], [3000, "3,000"]], 1000),
    SEL("shape", "Ring shape", SHAPES, "circle"),
    R("gap", "Gap size°", 0, 120, 1, 30),
    R("spin", "Spin speed", 0, 6, 0.1, 1),
    R("twist", "Spiral twist", 0, 90, 1, 10),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballSize", "Ball size", 10, 40, 1, 22),
    R("curve", "Break pacing", 0.6, 3, 0.05, 1.5),
    TXT("winText", "Winner text ({name})", "{name} ESCAPED FIRST!"),
  ],
  init(s) {
    s.N = cfg.rings; s.broken = 0; s.rin = 150; s.rout = 505; s.done = false; s.v = cfg.speed * 760;
    const names = pickNames(s, cfg.count);
    s.balls = names.map((name, i) => { const a = i / names.length * TAU + 0.3, va = s.rng() * TAU;
      return { x: CX + Math.cos(a) * 70, y: CY + Math.sin(a) * 70, vx: Math.cos(va) * s.v, vy: Math.sin(va) * s.v, r: cfg.ballSize, name, col: colorAt(i, names.length, s), score: 0 }; });
  },
  rad: STYLES.rings.rad,
  left(s, t) { const u = Math.min(1, t / s.T); return Math.round(s.N * (1 - Math.pow(u, cfg.curve))); },
  finish(s) {
    s.done = true; const w = s.balls.slice().sort((a, b) => b.score - a.score)[0]; s.winner = w; sfx(s, 1.5);
    for (let j = 0; j < 240 * cfg.parts; j++) { const a = s.rng() * TAU, r = s.rin + s.rng() * (s.rout - s.rin), v = 300 + s.rng() * 1100;
      spawn(s, CX + Math.cos(a) * r, CY + Math.sin(a) * r, Math.cos(a) * v, Math.sin(a) * v, pal(s.rng()), 0.7 + s.rng() * 0.9, 4 + s.rng() * 6, 150); }
    s.broken = s.N; confetti(s, 220);
    floatText(s, cfg.winText.replace("{name}", w.name), CX, CY - 560, w.col, 74, 3);
    const a = Math.atan2(w.y - CY, w.x - CX); w.vx = Math.cos(a) * s.v * 1.6; w.vy = Math.sin(a) * s.v * 1.6;
  },
  onDrop(s) { if (!s.done) this.finish(s); },
  step(s, dt) {
    for (const b of s.balls) {
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (s.done) { if (b === s.winner) screenBounce(b); else bounceInCircle(b, s.rin); continue; }
      const R = shapeR(cfg.shape, Math.atan2(b.y - CY, b.x - CX), this.rad(s, s.broken), s.t * cfg.spin * 0.25) + b.r;
      if (bounceInCircle(b, R)) {
        jitter(s, b, 0.4); keepSpeed(b, s.v);
        const remaining = s.N - s.broken; let k = Math.max(1, remaining - this.left(s, s.t)); if (s.t < s.T) k = Math.min(k, remaining - 1);
        if (k > 0) { STYLES.rings.breakRings.call(this, s, k, Math.atan2(b.y - CY, b.x - CX)); b.score += k; b.glow = 1; sfx(s, 0.7); }
      }
    }
    for (let i = 0; i < s.balls.length; i++) for (let j = i + 1; j < s.balls.length; j++) collide(s.balls[i], s.balls[j]);
    for (const b of s.balls) { keepSpeed(b, s.v * (b === s.winner ? 1.6 : 1)); b.glow = (b.glow || 0) * Math.exp(-dt * 6); }
    if (s.drop == null && s.t >= s.T && !s.done) this.finish(s);
  },
  draw(c, s) {
    const left = s.N - s.broken;
    if (left > 0) {
      const stepI = Math.max(1, Math.ceil(left / (cfg.shape === "circle" ? 420 : 140))), gap = cfg.gap * Math.PI / 180, spin = s.t * cfg.spin, twist = cfg.twist * Math.PI / 180 / 100, rot = s.t * cfg.spin * 0.25;
      c.lineWidth = Math.max(1.4, (s.rout - s.rin) / s.N * stepI * 0.62) * (1 + (cfg.pulse ? beat() * 0.9 * cfg.pulseAmt : 0));
      for (let i = s.broken; i < s.N; i += stepI) { const r = this.rad(s, i), a0 = spin + i * twist; c.strokeStyle = colorAt(i, s.N, s);
        gap > 0 ? strokeShape(c, cfg.shape, r, rot, a0 + gap / 2, a0 + TAU - gap / 2) : strokeShape(c, cfg.shape, r, rot, 0, TAU); }
    }
    for (const b of s.balls) { labelBall(c, b, b.name.slice(0, 6)); if (b.glow > 0.05) { c.strokeStyle = `rgba(255,255,255,${b.glow})`; c.lineWidth = 4; c.beginPath(); c.arc(b.x, b.y, b.r + 6, 0, TAU); c.stroke(); } }
  },
  hud(c, s) {
    const tot = s.balls.reduce((a, b) => a + b.score, 0) || 1, sorted = s.balls.slice().sort((a, b) => b.score - a.score);
    c.textAlign = "left"; c.textBaseline = "middle";
    sorted.forEach((b, i) => { const y = CY + 600 + i * 50, w = 560 * b.score / tot;
      c.fillStyle = b.col; c.globalAlpha = 0.9; c.fillRect(CX - 280, y - 16, Math.max(6, w), 32); c.globalAlpha = 1;
      c.font = font(30, 800); c.fillStyle = "#fff"; c.fillText(`${b.name} ${b.score}`, CX - 270, y); });
  },
};

// ============================================================ String art (new)
STYLES.string = {
  name: "String Art", desc: "Every bounce ties a glowing string to the ball", tier: "pro", isNew: true, neverStop: true,
  hook: s => "Watch the strings build…",
  settings: [
    SEL("arenaShape", "Arena", [["circle", "Circle"], ["square", "Square"]], "circle"),
    R("arena", "Arena size", 300, 520, 5, 470),
    R("maxStrings", "Max strings", 10, 400, 10, 160),
    SEL("stringMode", "Strings connect", [["ball", "Bounce point → ball"], ["center", "Bounce point → center"], ["chain", "Bounce → previous bounce"]], "ball"),
    R("stringW", "String thickness", 0.5, 6, 0.25, 1.5),
    R("stringAlpha", "String brightness", 0.1, 1, 0.05, 0.6),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballSize", "Ball size", 6, 50, 1, 18),
    R("accel", "Speed-up per bounce %", 0, 3, 0.1, 0.4),
    COL("ballColor", "Ball color", "#ffffff"),
    TXT("winText", "Drop text", "SNAP!"),
  ],
  init(s) { s.R = cfg.arena; const a = s.rng() * TAU; s.v = cfg.speed * 700; s.b = { x: CX, y: CY, vx: Math.cos(a) * s.v, vy: Math.sin(a) * s.v, r: cfg.ballSize }; s.pins = []; s.snapped = false; s.hits = 0; },
  onDrop(s) {
    s.snapped = true; sfx(s, 1.5); confetti(s, 180); floatText(s, cfg.winText, CX, CY - s.R - 120, "#fff", 96, 2);
    for (const p of s.pins) burst(s, p.x, p.y, 4, 500, () => p.col, 0.8, 5);
    s.pins = []; if (cfg.neverStop) s.v *= 1.3;
  },
  step(s, dt) {
    const b = s.b; b.x += b.vx * dt; b.y += b.vy * dt;
    const hit = cfg.arenaShape === "square" ? boxBounce(b, s.R) : bounceInCircle(b, s.R);
    if (hit) {
      s.hits++; jitter(s, b, 0.35); s.v *= 1 + cfg.accel / 100; keepSpeed(b, s.v); sfx(s, 0.7);
      if (!s.snapped || cfg.neverStop) { const d = Math.hypot(b.x - CX, b.y - CY) || 1, px = CX + (b.x - CX) / d * (d + b.r), py = CY + (b.y - CY) / d * (d + b.r);
        s.pins.push({ x: px, y: py, col: pal(s.hits * 0.03 * cfg.cycles + s.t * cfg.drift * 0.2) }); if (s.pins.length > cfg.maxStrings) s.pins.shift();
        burst(s, px, py, 8, 300, () => pal(s.hits * 0.03), 0.4, 4); }
    }
  },
  draw(c, s) {
    c.lineWidth = 6; c.strokeStyle = pal(s.t * 0.05, 0.9); if (cfg.glow) { c.shadowColor = c.strokeStyle; c.shadowBlur = 20 * cfg.glowAmt; }
    if (cfg.arenaShape === "square") c.strokeRect(CX - s.R, CY - s.R, s.R * 2, s.R * 2); else { c.beginPath(); c.arc(CX, CY, s.R, 0, TAU); c.stroke(); }
    c.shadowBlur = 0; const b = s.b;
    c.lineWidth = cfg.stringW * (1 + (cfg.pulse ? beat() * cfg.pulseAmt : 0)); c.globalAlpha = cfg.stringAlpha; c.globalCompositeOperation = "lighter";
    s.pins.forEach((p, i) => { c.strokeStyle = p.col; c.beginPath(); c.moveTo(p.x, p.y);
      if (cfg.stringMode === "center") c.lineTo(CX, CY); else if (cfg.stringMode === "chain") { const q = s.pins[i + 1] || b; c.lineTo(q.x, q.y); } else c.lineTo(b.x, b.y); c.stroke(); });
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    for (const p of s.pins) { c.fillStyle = p.col; c.beginPath(); c.arc(p.x, p.y, 4, 0, TAU); c.fill(); }
    ballDraw(c, b.x, b.y, b.r, cfg.ballColor, pal(s.t * 0.2), true);
  },
  hud(c, s) { bigCounter(c, s.hits, CY + s.R + 130, 90); },
};

// ============================================================ Squeeze box (new)
STYLES.squeeze = {
  name: "Squeeze", desc: "The walls close in on every bounce. Then it bursts", tier: "pro", isNew: true, neverStop: true,
  hook: s => "How small can it get?",
  settings: [
    SEL("boxShape", "Box shape", [["square", "Square"], ["circle", "Circle"]], "square"),
    R("arena", "Start size", 300, 520, 5, 500),
    R("minSize", "Smallest size %", 5, 60, 1, 14),
    R("speed", "Ball speed", 0.3, 2.5, 0.05, 1),
    R("ballSize", "Ball size", 6, 40, 1, 14),
    R("speedUp", "Speed-up as it shrinks", 0, 3, 0.1, 1.2),
    R("wallW", "Wall thickness", 3, 30, 1, 10),
    CHK("echo", "Show old walls", true),
    COL("ballColor", "Ball color", "#ffffff"),
    TXT("winText", "Burst text", "BURST!"),
  ],
  init(s) { s.R0 = cfg.arena; s.R = s.R0; const a = s.rng() * TAU; s.v0 = cfg.speed * 700; s.b = { x: CX, y: CY, vx: Math.cos(a) * s.v0, vy: Math.sin(a) * s.v0, r: cfg.ballSize }; s.hits = 0; s.free = false; s.echo = []; },
  size(s, t) { const u = Math.min(1, t / s.T); return s.R0 * lerp(1, cfg.minSize / 100, Math.pow(u, 1.2)); },
  burstOut(s) {
    s.free = true; sfx(s, 1.5); confetti(s, 220); floatText(s, cfg.winText, CX, CY - 520, "#fff", 100, 2);
    for (let j = 0; j < 200 * cfg.parts; j++) { const a = s.rng() * TAU, v = 300 + s.rng() * 1200; spawn(s, CX + Math.cos(a) * s.R, CY + Math.sin(a) * s.R, Math.cos(a) * v, Math.sin(a) * v, pal(s.rng()), 0.8 + s.rng(), 4 + s.rng() * 6, 150); }
    keepSpeed(s.b, s.v0 * 1.4);
  },
  onDrop(s) { if (!s.free) this.burstOut(s); },
  step(s, dt) {
    const b = s.b; b.x += b.vx * dt; b.y += b.vy * dt;
    if (!s.free) {
      const R = Math.max(b.r * 1.6, this.size(s, s.t));
      if (R < s.R) { s.R = R; }
      const hit = cfg.boxShape === "circle" ? bounceInCircle(b, s.R) : boxBounce(b, s.R);
      if (hit) { s.hits++; jitter(s, b, 0.4); const v = s.v0 * (1 + cfg.speedUp * (1 - s.R / s.R0)); keepSpeed(b, v); sfx(s, 0.7);
        burst(s, b.x, b.y, 10, 350, () => pal(s.hits * 0.05), 0.4, 4); if (cfg.echo && s.hits % 3 === 0) { s.echo.push(s.R); if (s.echo.length > 30) s.echo.shift(); } }
      if (s.drop == null && s.t >= s.T) this.burstOut(s);
    } else if (cfg.neverStop) { if (screenBounce(b)) { burst(s, b.x, b.y, 14, 500, () => pal(s.rng()), 0.5, 5); sfx(s, 0.6); } }
  },
  draw(c, s) {
    const shape = (r, w, col) => { c.lineWidth = w; c.strokeStyle = col; if (cfg.boxShape === "circle") { c.beginPath(); c.arc(CX, CY, r, 0, TAU); c.stroke(); } else c.strokeRect(CX - r, CY - r, r * 2, r * 2); };
    if (cfg.echo) s.echo.forEach((r, i) => shape(r, 2, pal(i / 30 * cfg.cycles + s.t * cfg.drift * 0.2, 0.35)));
    if (!s.free) { if (cfg.glow) { c.shadowColor = pal(s.t * 0.1); c.shadowBlur = 24 * cfg.glowAmt; } shape(s.R, cfg.wallW * (1 + (cfg.pulse ? beat() * 0.6 * cfg.pulseAmt : 0)), pal(s.hits * 0.03 + s.t * 0.05)); c.shadowBlur = 0; }
    const b = s.b; ballDraw(c, b.x, b.y, b.r, cfg.ballColor, pal(s.t * 0.2), true);
  },
  hud(c, s) { if (!s.free) bigCounter(c, s.hits, CY + s.R0 + 130, 90); },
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
    R("dotSize", "Dot size", 6, 30, 1, 13),
    R("lineW", "Line thickness", 1, 12, 0.5, 4),
    R("lineDim", "Resting line brightness", 0, 1, 0.05, 0.25),
    CHK("notes", "Each dot plays its own note", true),
    TXT("winText", "Line-up text", "ALIGNED"),
  ],
  init(s) { s.n = cfg.dots; s.prev = new Array(s.n).fill(0); s.fl = new Array(s.n).fill(0); s.Tc = s.drop != null ? s.drop : s.dur; },
  laps(s, i) { return cfg.loops + i * cfg.lapStep; },
  phase(s, i, t) { return 2 * this.laps(s, i) * t / s.Tc; },
  pos(s, i, t) {
    const p = this.phase(s, i, t), f = p % 2, u = f < 1 ? f : 2 - f;
    if (cfg.polyLayout === "lines") { const y = 560 + i * (900 / s.n); return [lerp(140, W - 140, u), y]; }
    const r = 110 + (430 - 110) * i / Math.max(1, s.n - 1);
    if (cfg.polyLayout === "full") { const a = -Math.PI / 2 + p * Math.PI; return [CX + Math.cos(a) * r, CY + Math.sin(a) * r]; }
    const a = Math.PI + u * Math.PI; return [CX + Math.cos(a) * r, CY + 260 + Math.sin(a) * r];
  },
  onDrop(s) { confetti(s, 200); floatText(s, cfg.winText, CX, 520, "#fff", 90, 2); sfx(s, 1.4, 0); },
  step(s, dt) {
    for (let i = 0; i < s.n; i++) {
      const p = Math.floor(this.phase(s, i, s.t));
      if (p !== s.prev[i]) { s.prev[i] = p; s.fl[i] = 1; const [x, y] = this.pos(s, i, s.t); burst(s, x, y, 5, 260, () => colorAt(i, s.n, s), 0.4, 4); if (cfg.notes) sfx(s, 0.45, i); }
      s.fl[i] *= Math.exp(-dt * 6);
    }
  },
  draw(c, s) {
    const lay = cfg.polyLayout;
    for (let i = 0; i < s.n; i++) {
      const col = colorAt(i, s.n, s), r = 110 + (430 - 110) * i / Math.max(1, s.n - 1);
      c.strokeStyle = col; c.globalAlpha = cfg.lineDim + (1 - cfg.lineDim) * s.fl[i]; c.lineWidth = cfg.lineW + 6 * s.fl[i];
      c.beginPath();
      if (lay === "lines") { const y = 560 + i * (900 / s.n); c.moveTo(140, y); c.lineTo(W - 140, y); }
      else if (lay === "full") c.arc(CX, CY, r, 0, TAU);
      else c.arc(CX, CY + 260, r, Math.PI, TAU);
      c.stroke();
    }
    c.globalAlpha = 1;
    if (lay === "arc") { c.strokeStyle = "rgba(255,255,255,.5)"; c.lineWidth = 3; c.beginPath(); c.moveTo(CX - 460, CY + 260); c.lineTo(CX + 460, CY + 260); c.stroke(); }
    for (let i = 0; i < s.n; i++) { const [x, y] = this.pos(s, i, s.t); ballDraw(c, x, y, cfg.dotSize + 6 * s.fl[i], "#fff", colorAt(i, s.n, s)); }
  },
  hud(c, s) { const left = Math.max(0, s.Tc - s.t); if (left > 0) bigCounter(c, left.toFixed(1), CY + 720, 70); },
};

// ============================================================ Spiro bloom
STYLES.spiro = {
  name: "Spiro Bloom", desc: "Neon flower patterns that bloom to the music", tier: "pro",
  hook: s => "Watch it bloom…",
  settings: [
    R("arms", "Arms", 2, 12, 1, 5),
    R("petals", "Petals", 3, 17, 1, 7),
    R("speed", "Speed", 0.3, 2.5, 0.05, 1),
    R("size", "Size", 150, 500, 5, 360),
    R("life", "Trail length (s)", 0.5, 6, 0.1, 2.5),
    R("dot", "Dot size", 2, 14, 1, 6),
    R("react", "Music reaction", 0, 3, 0.1, 1),
    CHK("mirror", "Mirror (kaleidoscope)", false),
    CHK("center", "Center ball", true),
  ],
  init(s) { s.pts = []; s.angle = 0; s.kick = 0; s.boom = 0; },
  onDrop(s) { s.boom = 1; confetti(s, 160); sfx(s, 1.4); },
  onBeat(s) { s.kick = 1; },
  step(s, dt) {
    const bt = beat() * cfg.react; s.kick *= Math.exp(-dt * 6); s.boom *= Math.exp(-dt * 1.5);
    s.angle += dt * (0.8 + bt * 3 + s.kick * 2 * cfg.react) * cfg.speed;
    const arms = cfg.arms, k = cfg.petals, Rr = cfg.size * (s.t < s.T ? 0.35 + 0.65 * Math.min(1, s.t / s.T) : 1) + s.boom * 120;
    for (let a = 0; a < arms; a++) {
      const th = s.angle * 3 + a * TAU / arms, r = Rr * Math.cos(k * s.angle + a) * (0.8 + bt * 0.4), col = colorAt(a + s.angle * 2, arms, s);
      s.pts.push({ x: CX + Math.cos(th) * r, y: CY + Math.sin(th) * r, c: col, life: cfg.life });
      if (cfg.mirror) s.pts.push({ x: CX - Math.cos(th) * r, y: CY + Math.sin(th) * r, c: col, life: cfg.life });
    }
    for (const p of s.pts) p.life -= dt;
    s.pts = s.pts.filter(p => p.life > 0).slice(-6000);
  },
  draw(c, s) {
    c.globalCompositeOperation = "lighter"; const d = cfg.dot;
    for (const p of s.pts) { c.globalAlpha = p.life / cfg.life; c.fillStyle = p.c; c.fillRect(p.x - d / 2, p.y - d / 2, d, d); }
    c.globalAlpha = 1; c.globalCompositeOperation = "source-over";
    if (cfg.center) ballDraw(c, CX, CY, 14 + 20 * s.kick, "#fff", pal(s.t * 0.2), true);
  },
};
