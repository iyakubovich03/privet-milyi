// «Что с твоим голосом?»: a chat bubble and a pink voice message, as the «Привет, милый» wall melts.
// (No rings out of her mouth: the owner found them odd, 2026-12-24.)
import { VOICE_POP, CHAT } from "../timeline.js";
import { span, easeOutBack, easeIn, SANS, PINK } from "./ease.js";

const OUT_END = CHAT + 0.3, PILL_AT = VOICE_POP + 0.25;

function pop(ctx, k, ox, oy, draw) { // scale up from an anchor point with a little overshoot
  if (k <= 0) return;
  const s = easeOutBack(Math.min(1, k));
  ctx.save(); ctx.translate(ox, oy); ctx.scale(s, s); ctx.translate(-ox, -oy); draw(); ctx.restore();
}

export function drawVoiceNote(v) {
  const { ctx, W, t } = v;
  if (t < VOICE_POP || t >= OUT_END) return;
  const away = easeIn(span(t, CHAT, OUT_END));
  ctx.save();
  ctx.globalAlpha = 1 - away; ctx.translate(away * 120, -away * 160);
  // the white bubble, top right
  ctx.font = `600 32px ${SANS}`;
  const text = "Что с твоим голосом?", bw = ctx.measureText(text).width + 52, bx = W - 36 - bw, by = 110;
  pop(ctx, span(t, VOICE_POP, VOICE_POP + 0.25), bx + bw, by + 70, () => {
    ctx.fillStyle = "#fff"; ctx.shadowColor = "rgba(0,0,0,.25)"; ctx.shadowBlur = 18;
    ctx.beginPath(); ctx.roundRect(bx, by, bw, 70, [30, 30, 8, 30]); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = "#1b1b1f"; ctx.textBaseline = "middle"; ctx.fillText(text, bx + 26, by + 36);
  });
  // the pink voice message under it, its waveform moving with the music
  const pw = 360, ph = 80, px = W - 36 - pw, py = by + 96;
  pop(ctx, span(t, PILL_AT, PILL_AT + 0.25), px + pw, py + ph, () => {
    ctx.fillStyle = PINK; ctx.shadowColor = "rgba(255,63,134,.45)"; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.roundRect(px, py, pw, ph, [40, 40, 8, 40]); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(px + 42, py + ph / 2, 24, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PINK; ctx.beginPath(); ctx.moveTo(px + 35, py + ph / 2 - 11); ctx.lineTo(px + 53, py + ph / 2); ctx.lineTo(px + 35, py + ph / 2 + 11); ctx.fill();
    ctx.fillStyle = "#fff";
    for (let i = 0; i < 22; i++) {
      const h = 8 + 44 * v.level * (0.45 + 0.55 * Math.abs(Math.sin(v.now * 9 + i * 1.7)));
      ctx.beginPath(); ctx.roundRect(px + 82 + i * 9.5, py + ph / 2 - h / 2, 5, h, 3); ctx.fill();
    }
    ctx.font = `600 22px ${SANS}`; ctx.textBaseline = "middle"; ctx.fillText("0:03", px + pw - 62, py + ph / 2);
  });
  ctx.restore();
}
