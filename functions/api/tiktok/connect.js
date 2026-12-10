import { json } from "../../../lib/server.js";
import { enter, disconnect, redirectUri, SCOPES, COOKIE } from "../../../lib/tiktok.js";
// Start connecting: gives the browser the TikTok permission page to open. The cookie ties the answer to this browser.
export async function onRequestPost({ request, env }) {
  const e = await enter(request, env, false); if (e.stop) return e.stop;
  const state = [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, "0")).join("");
  await e.st.addState(state, e.u.email);
  const q = new URLSearchParams({ client_key: env.TIKTOK_CLIENT_KEY, scope: SCOPES, response_type: "code", redirect_uri: redirectUri(request), state, disable_auto_auth: "1" });
  const res = json({ url: "https://www.tiktok.com/v2/auth/authorize/?" + q });
  res.headers.append("set-cookie", `${COOKIE}=${state}; Path=/; Max-Age=600; HttpOnly; Secure; SameSite=Lax`);
  return res;
}
export async function onRequestDelete({ request, env }) {
  const e = await enter(request, env, false); if (e.stop) return e.stop;
  await disconnect(env, e.st, e.u.email);
  return json({ ok: true });
}
