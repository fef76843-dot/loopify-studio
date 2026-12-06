import { json, store, who, today, FREE_PER_DAY, PRO_STYLES } from "../../lib/server.js";
// Called right before a video is recorded. Free plan: Pro generators blocked, 3 videos a day.
export async function onRequestPost({ request, env }) {
  const u = await who(request, env);
  if (!u) return json({ ok: false, error: "signin" }, 401);
  let body = {}; try { body = await request.json(); } catch (e) {}
  const st = await store(env), plan = await st.getPlan(u.email);
  if (plan === "free") {
    if (PRO_STYLES.includes(String(body.style))) return json({ ok: false, error: "pro_style", plan }, 403);
    if (!(await st.bumpUsage(u.email, today(), FREE_PER_DAY))) return json({ ok: false, error: "limit", plan, used: FREE_PER_DAY, limit: FREE_PER_DAY }, 403);
    return json({ ok: true, plan, used: await st.getUsage(u.email, today()), limit: FREE_PER_DAY });
  }
  return json({ ok: true, plan, used: 0, limit: null });
}
