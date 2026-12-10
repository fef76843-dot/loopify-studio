// TikTok "Login Kit + Content Posting API" for any signed-in Loopify Studio user.
// Env: TIKTOK_CLIENT_KEY, TIKTOK_CLIENT_SECRET (secret). TIKTOK_LIVE=1 shows the button to everyone (set it after TikTok approves the app).
import { json, store, who } from "./server.js";

const API = "https://open.tiktokapis.com/v2/";
export const SCOPES = "user.info.basic,video.upload,video.publish";
export const CHUNK = 10 * 1024 * 1024, MAX_SIZE = 1024 * 1024 * 1024, STATE_MS = 10 * 60e3;
export const COOKIE = "__Host-tt_state";
export const ttOn = env => !!(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET);
export const redirectUri = request => new URL(request.url).origin + "/api/tiktok/callback";
const F = env => env.__fetch || fetch;

// ---- tokens are stored encrypted (AES-GCM, key derived from the client secret)
const b64 = u => btoa(String.fromCharCode(...u)), unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
async function aes(env) {
  const raw = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("loopify-tiktok:" + env.TIKTOK_CLIENT_SECRET));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}
export async function seal(env, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const c = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await aes(env), new TextEncoder().encode(JSON.stringify(obj)));
  return b64(iv) + "." + b64(new Uint8Array(c));
}
export async function unseal(env, s) {
  try {
    const [iv, c] = s.split(".").map(unb64);
    return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, await aes(env), c)));
  } catch (e) { return null; }
}

// ---- OAuth
export async function oauth(env, fields, path = "oauth/token/") {
  const body = new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, client_secret: env.TIKTOK_CLIENT_SECRET, ...fields });
  const f = F(env), r = await f(API + path, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: body.toString() });
  let d = {}; try { d = await r.json(); } catch (e) {}
  return { ok: r.ok && !d.error, d };
}
export const pack = d => ({ access: d.access_token, refresh: d.refresh_token, exp: Date.now() + (+d.expires_in || 0) * 1000, openId: d.open_id || "", scope: d.scope || "" });

// Access token for this user, refreshed when it is about to run out. Null = not connected (any more).
export async function accessToken(env, st, email) {
  const row = await st.getTikTok(email); if (!row) return null;
  const t = await unseal(env, row); if (!t) return null;
  if (t.exp > Date.now() + 120e3) return t.access;
  const r = await oauth(env, { grant_type: "refresh_token", refresh_token: t.refresh });
  if (!r.ok || !r.d.access_token) {
    if (r.d.error === "invalid_grant") await st.setTikTok(email, null);
    return null;
  }
  const n = { ...t, ...pack(r.d) };
  await st.setTikTok(email, await seal(env, n));   // TikTok replaces the refresh token every time
  return n.access;
}
export async function disconnect(env, st, email) {
  const row = await st.getTikTok(email); if (!row) return;
  const t = ttOn(env) ? await unseal(env, row) : null;
  if (t) { try { await oauth(env, { token: t.access }, "oauth/revoke/"); } catch (e) {} }
  await st.setTikTok(email, null);
}

// ---- Content Posting API. Returns { ok, data, code }
export async function tt(env, token, path, body) {
  const f = F(env);
  const r = await f(API + "post/publish/" + path, { method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json; charset=UTF-8" }, body: JSON.stringify(body || {}) });
  let d = {}; try { d = await r.json(); } catch (e) {}
  const code = (d.error && d.error.code) || (r.ok ? "ok" : "http_" + r.status);
  return { ok: code === "ok", data: d.data || {}, code };
}

// Shared start of every endpoint: feature on, signed in, TikTok connected.
export async function enter(request, env, needTikTok = true) {
  if (!ttOn(env)) return { stop: json({ error: "off" }, 503) };
  const u = await who(request, env);
  if (!u) return { stop: json({ error: "signin" }, 401) };
  const st = await store(env);
  if (!needTikTok) return { u, st };
  const token = await accessToken(env, st, u.email);
  if (!token) return { stop: json({ error: "not_connected" }, 409) };
  return { u, st, token };
}
// How a file is split: one piece under 20 MB, otherwise 10 MB pieces with the remainder in the last one.
export function plan(size) {
  if (size < 2 * CHUNK) return { chunk_size: size, total_chunk_count: 1 };
  return { chunk_size: CHUNK, total_chunk_count: Math.floor(size / CHUNK) };
}
export function range(size, i) {
  const p = plan(size); if (!Number.isInteger(i) || i < 0 || i >= p.total_chunk_count) return null;
  const first = i * p.chunk_size, last = i === p.total_chunk_count - 1 ? size - 1 : first + p.chunk_size - 1;
  return { first, last, length: last - first + 1 };
}
