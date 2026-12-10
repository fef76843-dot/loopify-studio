// Public settings the site needs: is sign-in on, which Google client, where to pay.
export async function onRequestGet({ env }) {
  return new Response(JSON.stringify({
    server: true,
    googleClientId: env.GOOGLE_CLIENT_ID || "",
    pay: { pro: env.PAY_PRO || "", ultra: env.PAY_ULTRA || "" },
    db: !!env.DB, payhip: !!env.PAYHIP_API_KEY,
    tiktok: { on: !!(env.TIKTOK_CLIENT_KEY && env.TIKTOK_CLIENT_SECRET), live: env.TIKTOK_LIVE === "1" },
  }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
