// «Привет, милый»: rows of the line fill the screen around her face, then blur and melt into pink light.
import { PRIVET, WALL_MELT, WALL_MELTED, WALL_END } from "../timeline.js";
import { span, easeOut, SANS, SERIF, PINK, scratch, blurred } from "./ease.js";

const ROW_H = 96, PHRASE = "Привет, милый";
const MELT_START = WALL_MELT, MELT_END = WALL_MELTED, LIGHT_PEAK = (WALL_MELT + WALL_MELTED) / 2;
const ROW_STAGGER = 0.04, ROW_IN = 0.6, DRIFT = 30; // slower in, slower sliding (owner, 2026-12-24)

function wall(W, H, t, face) {
  const c = scratch("wall", W, H), g = c.getContext("2d");
  g.clearRect(0, 0, W, H);
  g.fillStyle = "rgba(10,4,12,.28)"; g.fillRect(0, 0, W, H);
  g.textBaseline = "middle";
  const rows = Math.ceil(H / ROW_H) + 1; // enough rows for any frame
  for (let i = 0; i < rows; i++) {
    const k = easeOut(span(t, PRIVET + i * ROW_STAGGER, PRIVET + i * ROW_STAGGER + ROW_IN));
    if (k <= 0) continue;
    const fromLeft = i % 2 === 0;
    g.font = fromLeft ? `800 64px ${SANS}` : `italic 400 72px ${SERIF}`;
    g.fillStyle = fromLeft ? "#fff" : PINK;
    const unit = g.measureText(PHRASE + "   ").width;
    const drift = (t - PRIVET) * DRIFT * (fromLeft ? 1 : -1);        // the rows keep sliding a little
    const enter = (1 - k) * W * (fromLeft ? -1 : 1);
    const x0 = ((enter + drift + (i * 137) % unit) % unit) - unit;
    for (let x = x0; x < W + unit; x += unit) g.fillText(PHRASE, x, 40 + i * ROW_H);
  }
  // the face-shaped hole, with a soft edge
  g.save();
  g.globalCompositeOperation = "destination-out";
  g.translate(face.cx, face.cy); g.scale(1, face.h / face.w);
  const r = face.w * 0.66, grad = g.createRadialGradient(0, 0, r * 0.72, 0, 0, r);
  grad.addColorStop(0, "rgba(0,0,0,1)"); grad.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grad; g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.fill();
  g.restore();
  return c;
}

export function drawTextWall(v) {
  if (v.t < PRIVET || v.t >= WALL_END) return;
  const { ctx, W, H, t } = v, face = v.face;
  const melt = span(t, MELT_START, MELT_END);
  const c = wall(W, H, t, face);
  ctx.save();
  if (melt <= 0) ctx.drawImage(c, 0, 0);
  else { // blur by drawing small and scaling up (no ctx.filter: Safari)
    ctx.globalAlpha = 1 - melt; ctx.imageSmoothingQuality = "high";
    ctx.drawImage(blurred(c, 1 + 31 * melt), 0, 0, W, H);
  }
  // soft pink light that the glam look comes out of
  const light = t < LIGHT_PEAK ? span(t, MELT_START, LIGHT_PEAK) : 1 - span(t, LIGHT_PEAK, WALL_END);
  if (light > 0) {
    ctx.globalAlpha = 0.55 * light; ctx.globalCompositeOperation = "screen";
    const g = ctx.createRadialGradient(face.cx, face.cy, face.w * 0.2, face.cx, face.cy, H * 0.75);
    g.addColorStop(0, "#ffd1e3"); g.addColorStop(0.5, "#ff7fb0"); g.addColorStop(1, "#b04a8a");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  ctx.restore();
}
