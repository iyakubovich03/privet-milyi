// The chat with «милый»: it slides in, her three photos fly in as sent photos with her lines
// as captions, then his laugh: the chat dims and big «ХА» stickers bounce in.
// On a wide frame the chat is a panel down the right side, so her face (in the middle) stays clear;
// on a tall frame it covers the bottom 57%.
import { CHAT, SNAPS, LAUGH, CHORUS } from "../timeline.js";
import { span, easeOut, easeOutBack, SANS, PINK } from "./ease.js";

const FLY = 0.45, CAPTION_AFTER = 0.7, POP = 0.25;
const CAPTIONS = [
  { text: "уложила волосы", gold: false },
  { text: "себе купила золото", gold: true },
  { text: "тебе купила Ролексы", gold: false },
];
const CAP_H = 58, GAP = 12, RIGHT = 30, MARGIN = 40;
// x (of the width left free by the panel), y (of H), degrees
const STICKERS = { wide: [[0.05, 0.1, -14], [0.62, 0.16, 12], [0.1, 0.52, 8], [0.66, 0.6, -10]],
  tall: [[0.08, 0.14, -14], [0.56, 0.24, 12], [0.14, 0.44, 8], [0.58, 0.56, -10]] };

export function chatLayout(W, H) {
  if (W >= H) {
    const w = Math.max(460, Math.min(640, Math.round(0.32 * W)));
    return { wide: true, x: W - MARGIN - w, y: MARGIN, w, h: H - 2 * MARGIN, photoW: 280, photoH: 210, free: W - MARGIN - w };
  }
  const y = Math.round(H * 0.43);
  return { wide: false, x: 0, y, w: W, h: H - y, photoW: 156, photoH: 196, free: W };
}

// Draw a frame into a w×h box, cropped to the box's shape around the upper middle (where her face is).
function photo(ctx, img, x, y, w, h, r) {
  const sw = img.width, sh = Math.min(img.height, (img.width * h) / w), sy = Math.max(0, Math.min(img.height - sh, img.height * 0.42 - sh / 2));
  const sx = (img.width - Math.min(img.width, (img.height * w) / h)) / 2;
  ctx.save(); ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.clip();
  ctx.drawImage(img, sx, sy, sw - 2 * sx, sh, x, y, w, h); ctx.restore();
  ctx.lineWidth = 5; ctx.strokeStyle = PINK; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
}

function caption(ctx, c, right, bottom, k) {
  ctx.font = `600 30px ${SANS}`;
  const tw = ctx.measureText(c.text).width, w = tw + 84, x = right - w, y = bottom - CAP_H;
  const s = easeOutBack(k);
  ctx.save(); ctx.translate(right, bottom); ctx.scale(s, s); ctx.translate(-right, -bottom);
  if (c.gold) { const g = ctx.createLinearGradient(x, y, x + w, y + CAP_H); g.addColorStop(0, "#b8862a"); g.addColorStop(0.45, "#f6d77c"); g.addColorStop(1, "#c99632"); ctx.fillStyle = g; }
  else ctx.fillStyle = PINK;
  ctx.beginPath(); ctx.roundRect(x, y, w, CAP_H, [28, 28, 8, 28]); ctx.fill();
  ctx.fillStyle = c.gold ? "#3a2400" : "#fff"; ctx.textBaseline = "middle";
  ctx.fillText(c.text, x + 24, y + CAP_H / 2 + 1);
  ctx.globalAlpha *= 0.85; ctx.font = `600 20px ${SANS}`; ctx.fillText("✓✓", x + 32 + tw, y + CAP_H / 2 + 2);
  ctx.restore();
}

function stickers(ctx, W, H, t, now, L) {
  const dim = span(t, LAUGH, LAUGH + 0.2);
  ctx.fillStyle = `rgba(0,0,0,${0.45 * dim})`; ctx.fillRect(0, 0, W, H);
  ctx.font = `900 132px ${SANS}`; ctx.textBaseline = "top"; ctx.lineJoin = "round";
  STICKERS[L.wide ? "wide" : "tall"].forEach(([fx, fy, deg], i) => {
    const k = span(t, LAUGH + i * 0.3, LAUGH + i * 0.3 + POP);
    if (k <= 0) return;
    const x = fx * L.free, y = fy * H, s = easeOutBack(k), rot = ((deg + Math.sin(now * 6 + i * 1.3) * 5) * Math.PI) / 180;
    ctx.save(); ctx.translate(x + 80, y + 66); ctx.rotate(rot); ctx.scale(s, s);
    ctx.shadowColor = "rgba(0,0,0,.4)"; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
    ctx.lineWidth = 10; ctx.strokeStyle = "#2b2b33"; ctx.strokeText("ХА", -80, -66);
    ctx.shadowColor = "transparent"; ctx.fillStyle = "#fff"; ctx.fillText("ХА", -80, -66);
    ctx.restore();
  });
}

export function drawChat(v) {
  const { ctx, W, H, t } = v, callAt = v.callAt ?? CHORUS;
  if (t < CHAT || t >= callAt + 0.3) return;
  const fade = 1 - span(t, callAt, callAt + 0.3);
  const L = chatLayout(W, H), k0 = 1 - easeOut(span(t, CHAT, CHAT + 0.35));
  const dx = L.wide ? k0 * (L.w + MARGIN) : 0, dy = L.wide ? 0 : k0 * L.h;   // it slides in from the right, or up
  ctx.save(); ctx.globalAlpha = fade; ctx.translate(dx, dy);

  if (L.wide) {
    const bg = ctx.createLinearGradient(0, L.y, 0, L.y + L.h);
    bg.addColorStop(0, "rgba(28,8,24,.72)"); bg.addColorStop(1, "rgba(28,8,24,.86)");
    ctx.fillStyle = bg; ctx.beginPath(); ctx.roundRect(L.x, L.y, L.w, L.h, 28); ctx.fill();
  } else {
    const bg = ctx.createLinearGradient(0, L.y, 0, H);
    bg.addColorStop(0, "rgba(28,8,24,0)"); bg.addColorStop(0.28, "rgba(28,8,24,.55)"); bg.addColorStop(1, "rgba(28,8,24,.88)");
    ctx.fillStyle = bg; ctx.fillRect(L.x, L.y, L.w, L.h);
  }
  const headY = L.y + (L.wide ? 52 : 78);
  ctx.fillStyle = "#3ddc84"; ctx.beginPath(); ctx.arc(L.x + 34, headY, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `600 30px ${SANS}`; ctx.textBaseline = "middle"; ctx.fillText("милый ♥", L.x + 52, headY + 1);

  // the messages stack up from the bottom; each new one grows in, pushing the older ones up
  const items = [];
  (v.snaps ?? SNAPS).forEach((s, i) => { // the preview's photo times, if given
    if (!v.photos[i]) return;
    items.push({ kind: "photo", i, k: easeOut(span(t, s, s + FLY)), h: L.photoH });
    const kc = span(t, s + CAPTION_AFTER, s + CAPTION_AFTER + POP);
    if (kc > 0) items.push({ kind: "caption", i, k: kc, h: CAP_H });
  });
  const right = L.x + L.w - RIGHT, floor = L.y + L.h - 34;
  ctx.save(); ctx.beginPath(); ctx.rect(L.x, headY + 30, L.w, floor + 34 - headY - 30); ctx.clip();
  let bottom = floor, flying = null;
  for (let n = items.length - 1; n >= 0; n--) {
    const it = items[n], grow = it.kind === "photo" ? it.k : Math.min(1, it.k * 1.6);
    if (it.kind === "photo") {
      const rect = { x: right - L.photoW, y: bottom - L.photoH, w: L.photoW, h: L.photoH };
      if (it.k < 1) flying = { ...it, rect: { ...rect, x: rect.x + dx, y: rect.y + dy } }; else photo(ctx, v.photos[it.i], rect.x, rect.y, rect.w, rect.h, 26);
    } else caption(ctx, CAPTIONS[it.i], right, bottom, it.k);
    bottom -= (it.h + GAP) * grow;
  }
  ctx.restore();
  ctx.restore();

  // a photo on its way: the full frame shrinks into its bubble (above the panel, not clipped)
  if (flying) {
    const k = flying.k, r = flying.rect, lerp = (a, b) => a + (b - a) * k;
    ctx.save(); ctx.globalAlpha = fade;
    photo(ctx, v.photos[flying.i], lerp(0, r.x), lerp(0, r.y), lerp(W, r.w), lerp(H, r.h), lerp(0, 26));
    ctx.restore();
  }
  if (t >= LAUGH) { ctx.save(); ctx.globalAlpha = fade; stickers(ctx, W, H, t, v.now, L); ctx.restore(); }
}
