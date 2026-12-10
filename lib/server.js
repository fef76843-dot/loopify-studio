// Shared server code for Cloudflare Pages Functions (functions/api/*).
// Env (set in Cloudflare → Pages project → Settings → Variables): GOOGLE_CLIENT_ID, PAYHIP_API_KEY (secret), PAY_PRO, PAY_ULTRA; D1 binding: DB.
export const FREE_PER_DAY = 3;
export const PRO_STYLES = ["race", "string", "squeeze", "poly", "spiro"];
export const TIERS = { free: 0, pro: 1, ultra: 2 };

export const json = (o, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
export const today = () => new Date().toISOString().slice(0, 10);

// ---- data layer (D1). Tests replace this with env.__store.
let ready = false;
export async function store(env) {
  if (env.__store) return env.__store;
  const DB = env.DB;
  if (!DB) throw new Error("D1 binding DB missing");
  if (!ready) {
    await DB.batch([
      DB.prepare("CREATE TABLE IF NOT EXISTS users (email TEXT PRIMARY KEY, plan TEXT NOT NULL DEFAULT 'free', updated INTEGER)"),
      DB.prepare("CREATE TABLE IF NOT EXISTS usage (email TEXT NOT NULL, day TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (email, day))"),
      DB.prepare("CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, email TEXT, detail TEXT, at INTEGER)"),
      DB.prepare("CREATE TABLE IF NOT EXISTS tiktok (email TEXT PRIMARY KEY, tok TEXT NOT NULL, updated INTEGER)"),
      DB.prepare("CREATE TABLE IF NOT EXISTS tiktok_state (state TEXT PRIMARY KEY, email TEXT NOT NULL, at INTEGER NOT NULL)"),
      DB.prepare("CREATE TABLE IF NOT EXISTS tiktok_posts (id TEXT PRIMARY KEY, email TEXT NOT NULL, url TEXT NOT NULL, size INTEGER NOT NULL, type TEXT NOT NULL, at INTEGER NOT NULL)"),
    ]);
    ready = true;
  }
  return {
    async getPlan(email) { const r = await DB.prepare("SELECT plan FROM users WHERE email = ?").bind(email).first(); return r ? r.plan : "free"; },
    async setPlan(email, plan) { await DB.prepare("INSERT INTO users (email, plan, updated) VALUES (?, ?, ?) ON CONFLICT(email) DO UPDATE SET plan = excluded.plan, updated = excluded.updated").bind(email, plan, Date.now()).run(); },
    async getUsage(email, day) { const r = await DB.prepare("SELECT n FROM usage WHERE email = ? AND day = ?").bind(email, day).first(); return r ? r.n : 0; },
    // adds one video if under the limit; returns true if it was counted
    async bumpUsage(email, day, limit) {
      const r = await DB.prepare("INSERT INTO usage (email, day, n) VALUES (?, ?, 1) ON CONFLICT(email, day) DO UPDATE SET n = n + 1 WHERE n < ?").bind(email, day, limit).run();
      return (r.meta && r.meta.changes) > 0;
    },
    async deleteUser(email) { await DB.batch(["users", "usage", "tiktok", "tiktok_state", "tiktok_posts"].map(t => DB.prepare(`DELETE FROM ${t} WHERE email = ?`).bind(email))); },
    // TikTok connection (tok is encrypted, see lib/tiktok.js), sign-in states and running uploads
    async getTikTok(email) { const r = await DB.prepare("SELECT tok FROM tiktok WHERE email = ?").bind(email).first(); return r ? r.tok : null; },
    async setTikTok(email, tok) {
      if (tok == null) await DB.prepare("DELETE FROM tiktok WHERE email = ?").bind(email).run();
      else await DB.prepare("INSERT INTO tiktok (email, tok, updated) VALUES (?, ?, ?) ON CONFLICT(email) DO UPDATE SET tok = excluded.tok, updated = excluded.updated").bind(email, tok, Date.now()).run();
    },
    async addState(state, email) { await DB.batch([DB.prepare("DELETE FROM tiktok_state WHERE at < ?").bind(Date.now() - 36e5), DB.prepare("INSERT INTO tiktok_state (state, email, at) VALUES (?, ?, ?)").bind(state, email, Date.now())]); },
    async takeState(state, since) { const r = await DB.prepare("DELETE FROM tiktok_state WHERE state = ? AND at > ? RETURNING email").bind(state, since).first(); return r ? r.email : null; },
    async addPost(p) { await DB.batch([DB.prepare("DELETE FROM tiktok_posts WHERE at < ?").bind(Date.now() - 864e5), DB.prepare("INSERT INTO tiktok_posts (id, email, url, size, type, at) VALUES (?, ?, ?, ?, ?, ?)").bind(p.id, p.email, p.url, p.size, p.type, Date.now())]); },
    async getPost(id, email) { return await DB.prepare("SELECT * FROM tiktok_posts WHERE id = ? AND email = ?").bind(id, email).first(); },
    async log(type, email, detail) { await DB.prepare("INSERT INTO events (type, email, detail, at) VALUES (?, ?, ?, ?)").bind(type, email || "", String(detail || "").slice(0, 300), Date.now()).run(); },
  };
}

// ---- Google sign-in: check the ID token with Google
export async function who(request, env) {
  const h = request.headers.get("authorization") || "";
  const tok = h.startsWith("Bearer ") ? h.slice(7).trim() : "";
  if (!tok || !env.GOOGLE_CLIENT_ID) return null;
  const f = env.__fetch || fetch;
  const r = await f("https://oauth2.googleapis.com/tokeninfo?id_token=" + encodeURIComponent(tok));
  if (!r.ok) return null;
  const p = await r.json();
  if (p.aud !== env.GOOGLE_CLIENT_ID) return null;
  if (!["accounts.google.com", "https://accounts.google.com"].includes(p.iss)) return null;
  if (!(p.email_verified === true || p.email_verified === "true") || !p.email) return null;
  if (+p.exp * 1000 < Date.now()) return null;
  return { email: String(p.email).toLowerCase(), name: p.given_name || p.name || "" };
}

export async function sha256hex(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map(b => b.toString(16).padStart(2, "0")).join("");
}
export function safeEq(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let x = 0; for (let i = 0; i < a.length; i++) x |= a.charCodeAt(i) ^ b.charCodeAt(i); return x === 0;
}
// Which Loopify Studio plan a Payhip product/plan name is about (other products, like the course, are ignored)
export function tierFromName(name) {
  name = String(name || "");
  if (!/loopify\s*studio/i.test(name)) return null;
  if (/ultra/i.test(name)) return "ultra";
  if (/pro/i.test(name)) return "pro";
  return null;
}
