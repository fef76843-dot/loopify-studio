import { json } from "../../../lib/server.js";
import { enter, range } from "../../../lib/tiktok.js";
// Passes one piece of the video straight on to TikTok. Nothing is saved here.
export async function onRequestPut({ request, env }) {
  const e = await enter(request, env); if (e.stop) return e.stop;
  const q = new URL(request.url).searchParams, p = await e.st.getPost(q.get("id") || "", e.u.email);
  if (!p) return json({ error: "no_upload" }, 404);
  const rg = range(p.size, +q.get("i")); if (!rg) return json({ error: "bad_request" }, 400);
  if (+(request.headers.get("content-length") || 0) > rg.length) return json({ error: "bad_request" }, 413);
  const body = await request.arrayBuffer();
  if (body.byteLength !== rg.length) return json({ error: "bad_request" }, 400);
  const f = env.__fetch || fetch;
  const r = await f(p.url, { method: "PUT", headers: { "content-type": p.type, "content-range": `bytes ${rg.first}-${rg.last}/${p.size}` }, body });
  if (![200, 201, 206].includes(r.status)) return json({ error: "upload_" + r.status }, 502);
  return json({ ok: true });
}
