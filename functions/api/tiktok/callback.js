import { store } from "../../../lib/server.js";
import { ttOn, oauth, pack, seal, redirectUri, COOKIE, STATE_MS } from "../../../lib/tiktok.js";
// TikTok sends the user back here (in the small window) after they allow or refuse.
function page(ok, text) {
  const html = `<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Loopify Studio</title>
<body style="background:#050507;color:#ececf3;font:16px system-ui;text-align:center;padding:60px 20px"><h2>${text}</h2><p><a style="color:#ff8fc0" href="/#/account">Back to Loopify Studio</a></p>
<script>try{new BroadcastChannel("loopify-tiktok").postMessage({ok:${ok ? "true" : "false"}})}catch(e){}${ok ? "setTimeout(function(){window.close()},900)" : ""}</script></body>`;
  return new Response(html, { status: ok ? 200 : 400, headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "referrer-policy": "no-referrer", "set-cookie": `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
}
export async function onRequestGet({ request, env }) {
  if (!ttOn(env)) return page(false, "TikTok posting isn't switched on yet.");
  const q = new URL(request.url).searchParams, state = q.get("state") || "", code = q.get("code");
  const cookie = (request.headers.get("cookie") || "").split(/;\s*/).find(c => c.startsWith(COOKIE + "="));
  if (!state || !cookie || cookie.slice(COOKIE.length + 1) !== state) return page(false, "That link expired. Please try connecting again.");
  const st = await store(env), email = await st.takeState(state, Date.now() - STATE_MS);
  if (!email) return page(false, "That link expired. Please try connecting again.");
  if (!code) return page(false, "TikTok wasn't connected.");
  const r = await oauth(env, { grant_type: "authorization_code", code, redirect_uri: redirectUri(request) });
  if (!r.ok || !r.d.access_token) return page(false, "TikTok didn't accept the connection. Please try again.");
  if (!/video\.(publish|upload)/.test(r.d.scope || "")) return page(false, "Posting permission wasn't allowed, so TikTok wasn't connected.");
  await st.setTikTok(email, await seal(env, pack(r.d)));
  return page(true, "TikTok connected ✓");
}
