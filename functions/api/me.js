import { json, store, who, today, FREE_PER_DAY } from "../../lib/server.js";
import { disconnect } from "../../lib/tiktok.js";
// Who is signed in, their plan and today's video count.
export async function onRequestGet({ request, env }) {
  const u = await who(request, env);
  if (!u) return json({ error: "signin" }, 401);
  const st = await store(env), plan = await st.getPlan(u.email);
  return json({ email: u.email, name: u.name, plan, used: await st.getUsage(u.email, today()), limit: plan === "free" ? FREE_PER_DAY : null });
}
// Delete what we store about the signed-in user (plan, usage, TikTok connection). A paid plan must be cancelled on Payhip first.
export async function onRequestDelete({ request, env }) {
  const u = await who(request, env);
  if (!u) return json({ error: "signin" }, 401);
  const st = await store(env), plan = await st.getPlan(u.email);
  if (plan !== "free") return json({ error: "paid_plan", plan }, 409);
  await disconnect(env, st, u.email);
  await st.deleteUser(u.email); await st.log("account.deleted", u.email, "");
  return json({ ok: true });
}
