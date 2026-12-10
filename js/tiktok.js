"use strict";
// "Post to TikTok": connect any TikTok account, record a clean video (no watermark), review it, then post it or send it to the inbox as a draft.
// The layout follows TikTok's Content Sharing Guidelines: nothing is sent before the user presses the button, and no visibility is picked for them.
if (/[?&]tiktok=beta\b/.test(location.search)) { try { localStorage.setItem("ls_ttbeta", "true"); } catch (e) {} }
const ttShown = () => !!(ACCT.tiktok && ACCT.tiktok.on && (ACCT.tiktok.live || store.get("ttbeta", false)));
const TT_PRIVACY = { PUBLIC_TO_EVERYONE: "Everyone", MUTUAL_FOLLOW_FRIENDS: "Friends", FOLLOWER_OF_CREATOR: "Followers", SELF_ONLY: "Only me" };
const TT_MUSIC = `<a href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noopener">Music Usage Confirmation</a>`;
const TT_BRAND = `<a href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noopener">Branded Content Policy</a>`;
function ttError(code) {
  const c = String(code || "");
  if (c === "unaudited_client_can_only_post_to_private_accounts") return "While this feature is in review, TikTok only allows posts from accounts set to private, visible to “Only me”.";
  if (c.startsWith("spam_risk_too_many_pending")) return "You have too many unfinished drafts in your TikTok inbox. Post or delete some, then try again.";
  if (c.startsWith("spam_risk") || c === "reached_active_user_cap") return "TikTok isn't accepting more posts from this account right now. Please try again later.";
  if (c === "rate_limit_exceeded") return "Too many tries in a row. Wait a minute and try again.";
  if (c === "privacy_level_option_mismatch") return "That visibility isn't available for your account any more. Pick another one.";
  if (c === "not_connected" || c === "access_token_invalid" || c === "scope_not_authorized" || c === "auth_removed") return "Your TikTok connection ended. Connect it again on your account page.";
  if (c === "signin") return "Your sign-in ran out. Sign in again (your video stays here), then press the button again.";
  if (/check_failed/.test(c)) return "TikTok couldn't read this video. Try again in Chrome or Edge on a computer.";
  return "Something went wrong while talking to TikTok. Please try again in a minute.";
}

// ------------------------------------------------------------ connecting
function ttConnect(after) {
  if (!ACCT.me) return signIn();
  const w = window.open("", "loopify-tiktok", "width=520,height=760");   // opened right on the click so it isn't blocked
  const ch = new BroadcastChannel("loopify-tiktok");
  ch.onmessage = e => { ch.close(); if (e.data && e.data.ok) { status("TikTok connected."); after && after(); } };
  api("tiktok/connect", { method: "POST" }).then(r => {
    if (r.status !== 200) throw 0;
    if (w) w.location = r.data.url; else location.href = r.data.url;
  }).catch(() => { if (w) w.close(); ch.close(); modal("Couldn't connect", "We couldn't open TikTok. Please try again in a minute."); });
}
async function ttAccountCard() {   // fills the card on the account page
  const el = $("ttCard"); if (!el) return;
  const r = await api("tiktok/creator").catch(() => ({ status: 0, data: {} }));
  if (!el.isConnected) return;
  if (r.status === 200) {
    el.innerHTML = `${ttWho(r.data)}<div class="btnrow"><button id="ttOff">Disconnect TikTok</button></div>`;
    $("ttOff").onclick = async () => { const d = await api("tiktok/connect", { method: "DELETE" }).catch(() => ({ status: 0 })); if (d.status !== 200) modal("Couldn't disconnect", "Please try again in a minute."); ttAccountCard(); };
  } else if (r.status === 409) {
    el.innerHTML = `<p>Connect your TikTok to post the videos you make straight from this site. We can only post when you press the button, and you can disconnect any time.</p><div class="btnrow"><button class="primary" id="ttOn">Connect TikTok</button></div>`;
    $("ttOn").onclick = () => ttConnect(ttAccountCard);
  } else el.innerHTML = `<p>${ttError(r.data.error)}</p>`;
}
const ttWho = c => `<div class="ttwho">${/^https:\/\//.test(c.avatar) ? `<img src="${esc(c.avatar)}" alt="" referrerpolicy="no-referrer">` : ""}<div><b>${esc(c.name)}</b><br><span class="hint">@${esc(c.user)}</span></div></div>`;

// ------------------------------------------------------------ record, then open the post screen
async function ttStart() {
  ac().resume();
  if (!token()) return modal("Sign in first", "Sign in with Google, then connect your TikTok to post your videos.", [["Not now"], ["Sign in", signIn, true]]);
  $("tt").disabled = true; status("Checking your TikTok…");
  const r = await api("tiktok/creator").catch(() => ({ status: 0, data: {} }));
  if ($("tt")) $("tt").disabled = false; status("");
  if (r.status === 401) return signIn();
  if (r.status === 409) return modal("Connect your TikTok", "TikTok will ask if Loopify Studio may post for you. Nothing is ever posted until you check the video and press the button.", [["Not now"], ["Connect TikTok", () => ttConnect(), true]]);
  if (r.status !== 200) return modal("TikTok", ttError(r.data.error));
  const want = S ? S.dur : 0;
  if (r.data.maxSec && want > r.data.maxSec) return modal("Video is too long", `Your TikTok account can post videos up to ${r.data.maxSec} seconds. Make this one shorter under Video length.`);
  if (!(await mayRecord())) return;
  start(true, null, (blob, type) => ttSheet(blob, type.split(";")[0], r.data));
  if (playing) status("Recording for TikTok (no watermark)… keep this tab open and in front until it finishes.");
}

// ------------------------------------------------------------ the post screen
function ttSheet(blob, type, me) {
  const url = URL.createObjectURL(blob), m = document.createElement("div"); m.className = "modal ttmodal";
  const tog = (id, label, off) => `<label class="check${off ? " locked" : ""}"><input type="checkbox" id="${id}" ${off ? "disabled" : ""}> ${label}${off ? " <span class='hint'>(off in your TikTok settings)</span>" : ""}</label>`;
  m.innerHTML = `<div role="dialog" aria-label="Post to TikTok"><h3>Post to TikTok</h3><div class="ttgrid"><video src="${url}" controls playsinline loop></video><div>
    <div class="hint">Posting as</div>${ttWho(me)}
    <div class="seg"><label><input type="radio" name="ttmode" value="post" checked>Post to my profile</label><label><input type="radio" name="ttmode" value="draft">Send to my inbox as a draft</label></div>
    <div id="ttDirect">
      <p class="ttl">Caption</p><textarea id="ttTitle" maxlength="2200" placeholder="Write a caption, add #hashtags"></textarea>
      <p class="ttl">Who can watch this video</p><select id="ttPriv"><option value="" selected disabled>Choose…</option>${me.privacy.map(p => `<option value="${esc(p)}">${TT_PRIVACY[p] || esc(p)}</option>`).join("")}</select>
      <p class="ttl">Allow others to</p><div class="ttrow">${tog("ttCom", "Comment", me.commentOff)}${tog("ttDuet", "Duet", me.duetOff)}${tog("ttSti", "Stitch", me.stitchOff)}</div>
      <label class="check"><input type="checkbox" id="ttDisc"> This video promotes a brand, product or service</label>
      <div id="ttDiscBox" hidden><label class="check"><input type="checkbox" id="ttOwn"> Your brand <span class="hint">You're promoting yourself or your own business</span></label>
        <label class="check"><input type="checkbox" id="ttPaid"> Branded content <span class="hint">You're in a paid partnership with a brand</span></label><p class="hint" id="ttLabel"></p></div>
    </div>
    <p class="hint" id="ttDraftInfo" hidden>The video goes to your TikTok inbox. Open the notification in the TikTok app to add a sound, write the caption and post it yourself.</p>
    <p class="hint" id="ttAgree"></p><p id="ttMsg" role="status"></p><div class="bar" id="ttBar" hidden style="width:100%"><i></i></div>
    <div class="btnrow" style="justify-content:flex-end"><button id="ttCancel">Cancel</button><button class="primary" id="ttGo">Post</button></div></div></div></div>`;
  document.body.append(m);
  const q = id => m.querySelector("#" + id), say = t => { q("ttMsg").textContent = t; };
  const vid = m.querySelector("video"); let busy = false, done = false, tooLong = false;
  const draft = () => m.querySelector("input[name=ttmode]:checked").value === "draft";
  vid.onloadedmetadata = () => { if (me.maxSec && isFinite(vid.duration) && vid.duration > me.maxSec + 1) { tooLong = true; say(`This video is longer than the ${me.maxSec} seconds your account can post.`); upd(); } };
  function upd() {
    const d = draft(), disc = q("ttDisc").checked, own = disc && q("ttOwn").checked, paid = disc && q("ttPaid").checked, priv = q("ttPriv");
    q("ttDirect").hidden = d; q("ttDraftInfo").hidden = !d; q("ttDiscBox").hidden = !disc;
    const only = [...priv.options].find(o => o.value === "SELF_ONLY");
    if (only) { only.disabled = paid; only.textContent = paid ? "Only me (branded content can't be private)" : "Only me"; }
    if (paid && priv.value === "SELF_ONLY") priv.value = "";
    q("ttLabel").textContent = paid ? "Your video will be labeled as “Paid partnership”." : own ? "Your video will be labeled as “Promotional content”." : "You need to indicate if your content promotes yourself, a third party, or both.";
    q("ttAgree").innerHTML = `By posting, you agree to TikTok's ${paid && !d ? TT_BRAND + " and " : ""}${TT_MUSIC}.`;
    const ok = d || (priv.value && (!disc || own || paid));
    q("ttGo").textContent = done ? "Done" : d ? "Send to my inbox" : "Post"; q("ttGo").disabled = !done && (busy || tooLong || !ok);
    q("ttGo").title = !d && !priv.value ? "Choose who can watch first" : !d && disc && !own && !paid ? q("ttLabel").textContent : "";
    m.querySelectorAll("input,select,textarea").forEach(e => { if (!e.closest(".locked")) e.disabled = busy || done; });
    q("ttCancel").hidden = busy || done;
  }
  const close = () => { m.remove(); URL.revokeObjectURL(url); };
  q("ttCancel").onclick = () => modal("Throw this video away?", "It hasn't been sent to TikTok. If you close now, it's gone.", [["Keep it"], ["Throw away", close, true]]);
  m.addEventListener("input", upd); m.addEventListener("change", upd); upd();
  q("ttGo").onclick = async () => {
    if (done) return close();
    const d = draft(), bar = q("ttBar"), disc = q("ttDisc").checked;
    busy = true; upd(); bar.hidden = false; bar.firstElementChild.style.width = "2%"; say("Sending your video to TikTok…"); vid.pause();
    try {
      const need = r => { if (r.status !== 200) throw (r.data && r.data.error) || "http_" + r.status; return r.data; };
      const up = need(await api("tiktok/init", { method: "POST", body: JSON.stringify({ mode: d ? "draft" : "post", consent: true, size: blob.size, type, title: q("ttTitle").value, privacy: q("ttPriv").value,
        comment: q("ttCom").checked, duet: q("ttDuet").checked, stitch: q("ttSti").checked, brandOrganic: disc && q("ttOwn").checked, brandContent: disc && q("ttPaid").checked }) }));
      for (let i = 0; i < up.chunks; i++) {
        const piece = blob.slice(i * up.chunk, i === up.chunks - 1 ? blob.size : (i + 1) * up.chunk);
        const r = await fetch(`/api/tiktok/upload?id=${encodeURIComponent(up.id)}&i=${i}`, { method: "PUT", headers: { authorization: "Bearer " + token() }, body: piece });
        let data = {}; try { data = await r.json(); } catch (e) {}
        need({ status: r.status, data }); bar.firstElementChild.style.width = `${(i + 1) / up.chunks * 90}%`;
      }
      say("TikTok is processing your video…");
      let end = "";
      for (let i = 0; i < 24 && !end; i++) {
        await new Promise(r => setTimeout(r, TT_POLL));
        const s = await api("tiktok/status?id=" + encodeURIComponent(up.id)).catch(() => ({ data: {} }));
        if (s.data.status === "FAILED") throw s.data.reason || "failed";
        if (["PUBLISH_COMPLETE", "SEND_TO_USER_INBOX"].includes(s.data.status)) end = s.data.status;
      }
      bar.firstElementChild.style.width = "100%"; done = true;
      say(d ? (end ? "Sent! Open TikTok and check your inbox to finish the post." : "TikTok has the video and is still working on it. It should reach your inbox in a few minutes.")
        : (end ? "Posted! It can take a few minutes to show on your profile." : "TikTok has the video and is still working on it. It can take a few minutes to show on your profile."));
    } catch (e) { bar.hidden = true; say(ttError(typeof e === "string" ? e : "")); if (e === "signin") signIn(); }
    busy = false; upd();
  };
}
let TT_POLL = 5000;
