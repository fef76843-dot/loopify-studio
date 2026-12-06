import { json, store, who, today, FREE_PER_DAY } from "../../lib/server.js";
// Who is signed in, their plan and today's video count.
export async function onRequestGet({ request, env }) {
  const u = await who(request, env);
  if (!u) return json({ error: "signin" }, 401);
  const st = await store(env), plan = await st.getPlan(u.email);
  return json({ email: u.email, name: u.name, plan, used: await st.getUsage(u.email, today()), limit: plan === "free" ? FREE_PER_DAY : null });
}
