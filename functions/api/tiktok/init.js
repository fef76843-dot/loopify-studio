import { json } from "../../../lib/server.js";
import { enter, tt, plan, MAX_SIZE } from "../../../lib/tiktok.js";
const PRIVACY = ["PUBLIC_TO_EVERYONE", "MUTUAL_FOLLOW_FRIENDS", "FOLLOWER_OF_CREATOR", "SELF_ONLY"];
// Called only after the user presses Post. Opens an upload with TikTok, either as a post or as a draft in their inbox.
export async function onRequestPost({ request, env }) {
  const e = await enter(request, env); if (e.stop) return e.stop;
  let b; try { b = await request.json(); } catch (x) { return json({ error: "bad_request" }, 400); }
  const size = +b.size, draft = b.mode === "draft";
  const type = ["video/mp4", "video/webm", "video/quicktime"].find(t => t === b.type);
  if (!Number.isInteger(size) || size < 1 || size > MAX_SIZE || !type || b.consent !== true) return json({ error: "bad_request" }, 400);
  const source_info = { source: "FILE_UPLOAD", video_size: size, ...plan(size) };
  let body = { source_info };
  if (!draft) {
    const title = String(b.title || "");
    if (!PRIVACY.includes(b.privacy) || title.length > 2200 || (b.brandContent && b.privacy === "SELF_ONLY")) return json({ error: "bad_request" }, 400);
    body = { post_info: { title, privacy_level: b.privacy, disable_comment: !b.comment, disable_duet: !b.duet, disable_stitch: !b.stitch, brand_content_toggle: !!b.brandContent, brand_organic_toggle: !!b.brandOrganic }, source_info };
  }
  const r = await tt(env, e.token, draft ? "inbox/video/init/" : "video/init/", body);
  if (!r.ok || !r.data.publish_id || !r.data.upload_url) return json({ error: r.code }, 502);
  await e.st.addPost({ id: r.data.publish_id, email: e.u.email, url: r.data.upload_url, size, type });
  return json({ id: r.data.publish_id, chunks: source_info.total_chunk_count, chunk: source_info.chunk_size });
}
