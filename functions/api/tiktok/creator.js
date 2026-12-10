import { json } from "../../../lib/server.js";
import { enter, tt } from "../../../lib/tiktok.js";
// Which TikTok account is connected and what it may do right now (asked fresh every time the post screen opens).
export async function onRequestGet({ request, env }) {
  const e = await enter(request, env); if (e.stop) return e.stop;
  const r = await tt(env, e.token, "creator_info/query/");
  if (!r.ok) return json({ error: r.code }, 502);
  const d = r.data;
  return json({ name: d.creator_nickname || d.creator_username || "", user: d.creator_username || "", avatar: d.creator_avatar_url || "", privacy: d.privacy_level_options || [],
    commentOff: !!d.comment_disabled, duetOff: !!d.duet_disabled, stitchOff: !!d.stitch_disabled, maxSec: +d.max_video_post_duration_sec || 0 });
}
