import { json } from "../../../lib/server.js";
import { enter, tt } from "../../../lib/tiktok.js";
export async function onRequestGet({ request, env }) {
  const e = await enter(request, env); if (e.stop) return e.stop;
  const id = new URL(request.url).searchParams.get("id") || "";
  if (!(await e.st.getPost(id, e.u.email))) return json({ error: "no_upload" }, 404);
  const r = await tt(env, e.token, "status/fetch/", { publish_id: id });
  if (!r.ok) return json({ error: r.code }, 502);
  return json({ status: r.data.status || "", reason: r.data.fail_reason || "" });
}
