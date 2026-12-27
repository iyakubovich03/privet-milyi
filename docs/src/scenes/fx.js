import { SNAPS, snapCue } from "../timeline.js";
import { handset } from "./call.js";
import { easeOut, PINK } from "./ease.js";
// Short effects drawn on top of everything: the ring icon when she calls him, the photo cue and the photo flashes.
function ringIcon(ctx, x, y, k) { // she made the "call me" sign: a pink ring badge with waves
  const a = 1 - k;
  ctx.save();
  for (let i = 0; i < 2; i++) {
    ctx.strokeStyle = `rgba(255,255,255,${0.8 * a})`; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(x, y, 40 + (60 + i * 30) * k, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = Math.min(1, a * 2);
  ctx.fillStyle = "#ff3f86"; ctx.beginPath(); ctx.arc(x, y, 40, 0, Math.PI * 2); ctx.fill();
  handset(ctx, x, y - 5, 28, 0);
  ctx.restore();
}

// Viewfinder corners around her face: they pop out a little on each of the two beats before a photo, then snap in
// pink and fade on the shot, so she knows exactly when each photo is taken.
function corners(ctx, f, W, H, cue) {
  const lead = cue.shot == null;
  const scale = lead ? 1 + 0.1 * easeOut(cue.pulse) : 1 - 0.14 * easeOut(cue.shot);
  const hw = Math.min(f.w * 0.82 * scale, W / 2 - 12), hh = Math.min(f.h * 0.74 * scale, H / 2 - 12);
  const cx = Math.max(hw + 12, Math.min(W - hw - 12, f.cx)), cy = Math.max(hh + 12, Math.min(H - hh - 12, f.cy));
  const L = Math.min(hw, hh) * 0.36;
  ctx.save();
  ctx.globalAlpha = lead ? 1 : 1 - cue.shot;
  ctx.strokeStyle = lead ? "#fff" : PINK; ctx.lineWidth = lead ? 7 : 9; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 10;
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const x = cx + sx * hw, y = cy + sy * hh;
    ctx.beginPath(); ctx.moveTo(x, y - sy * L); ctx.lineTo(x, y); ctx.lineTo(x - sx * L, y); ctx.stroke();
  }
  ctx.restore();
}

export function drawFx(v) {
  if (v.dial) { const k = (v.now - v.dial.now) / 0.6; if (k >= 0 && k < 1) ringIcon(v.ctx, v.dial.x, v.dial.y, k); }
  const cue = snapCue(v.t, v.snaps, v.cueBeats); // the preview's photo times and lead-in, if given
  if (cue) corners(v.ctx, v.face, v.W, v.H, cue);
  (v.snaps ?? SNAPS).forEach((s, i) => { // the white flash of each sent photo
    const k = (v.t - s) / 0.25;
    if (v.photos[i] && k >= 0 && k < 1) { v.ctx.fillStyle = `rgba(255,255,255,${0.85 * (1 - k)})`; v.ctx.fillRect(0, 0, v.W, v.H); }
  });
}
