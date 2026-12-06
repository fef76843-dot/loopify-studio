import { json, store, sha256hex, safeEq, tierFromName, TIERS } from "../../lib/server.js";
// Payhip webhook (Settings → Developer). Events: paid, refunded, subscription.created, subscription.deleted.
export async function onRequestPost({ request, env }) {
  if (!env.PAYHIP_API_KEY) return json({ ok: false, error: "not configured" }, 503);
  let b; try { b = await request.json(); } catch (e) { return json({ ok: false }, 400); }
  if (!safeEq(String(b.signature || ""), await sha256hex(env.PAYHIP_API_KEY))) return json({ ok: false }, 401);
  const st = await store(env), type = String(b.type || "");
  const isSub = type.startsWith("subscription.");
  const email = String((isSub ? b.customer_email : b.email) || "").trim().toLowerCase();
  const name = isSub ? `${b.product_name || ""} ${b.plan_name || ""}` : (b.items || []).map(i => i.product_name).join(" ");
  const tier = tierFromName(name);
  if (!email || !tier) { await st.log("ignored:" + type, email, name); return json({ ok: true, ignored: true }); }
  const cur = await st.getPlan(email);
  if (type === "subscription.created" || type === "paid") {
    if (TIERS[tier] >= TIERS[cur] || type === "subscription.created") await st.setPlan(email, tier);
  } else if (type === "subscription.deleted" || (type === "refunded" && +b.amount_refunded >= +b.price)) {
    if (cur === tier) await st.setPlan(email, "free");
  }
  await st.log(type, email, `${tier} ${name}`);
  return json({ ok: true });
}
