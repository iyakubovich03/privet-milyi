// His call: «милый ♥ звонит…» over her sharp picture, his chorus lines typed in as captions,
// then the ringing stops and a missed-call banner drops in.
import { END, STOP, captionAt } from "../timeline.js";
import { span, easeOut, easeOutBack, SANS } from "./ease.js";

export function heart(ctx, x, y, s) {
  ctx.beginPath();
  ctx.moveTo(x, y + s * 0.35);
  ctx.bezierCurveTo(x - s * 1.1, y - s * 0.35, x - s * 0.55, y - s * 1.05, x, y - s * 0.45);
  ctx.bezierCurveTo(x + s * 0.55, y - s * 1.05, x + s * 1.1, y - s * 0.35, x, y + s * 0.35);
  ctx.closePath(); ctx.fill();
}

export function handset(ctx, x, y, s, rot) { // a phone receiver: a thick arc with round ends
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
  ctx.lineCap = "round"; ctx.lineWidth = s * 0.42; ctx.strokeStyle = "#fff";
  ctx.beginPath(); ctx.arc(0, s * 0.55, s * 0.8, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke();
  ctx.restore();
}

export function drawCall(v) {
  const { ctx, W, H, t, now } = v;
  const end = v.endAt ?? END, stop = v.endAt != null ? end + (STOP - END) : STOP; // endAt: a shorter call (call-preview.html)
  if (v.callAt == null || t < v.callAt || t >= stop) return;
  const k = easeOut(span(t, v.callAt, v.callAt + 0.3)), ended = span(t, end, end + 0.3);
  ctx.save(); ctx.globalAlpha = k;
  // darkened bands, her picture stays sharp in between
  let g = ctx.createLinearGradient(0, 0, 0, H * 0.36);
  g.addColorStop(0, "rgba(0,0,0,.72)"); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * 0.36);
  g = ctx.createLinearGradient(0, H * 0.58, 0, H);
  g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,.78)"); ctx.fillStyle = g; ctx.fillRect(0, H * 0.58, W, H * 0.42);

  // the heart avatar with pulsing rings (they stop when the call ends)
  const ax = W / 2, ay = 128, ar = 58;
  for (const off of [0, 0.7]) {
    const p = ((now + off) % 1.4) / 1.4;
    ctx.strokeStyle = `rgba(255,255,255,${0.7 * (1 - p) * (1 - ended)})`; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(ax, ay, ar + 52 * p, 0, Math.PI * 2); ctx.stroke();
  }
  const ag = ctx.createLinearGradient(ax - ar, ay - ar, ax + ar, ay + ar);
  ag.addColorStop(0, "#ff7fb0"); ag.addColorStop(1, "#d81b6a");
  ctx.globalAlpha = k * (1 - ended); // the banner takes its place when the call ends
  ctx.fillStyle = ag; ctx.beginPath(); ctx.arc(ax, ay, ar, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#fff"; heart(ctx, ax, ay + 6, 34);
  ctx.globalAlpha = k;

  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.shadowColor = "rgba(0,0,0,.5)"; ctx.shadowBlur = 10;
  ctx.fillStyle = "#fff"; ctx.font = `600 50px ${SANS}`; ctx.fillText("милый ♥", W / 2, 236);
  ctx.globalAlpha = k * (1 - ended); ctx.fillStyle = "rgba(255,255,255,.82)"; ctx.font = `400 30px ${SANS}`; ctx.fillText("звонит…", W / 2, 284);
  ctx.globalAlpha = k;

  // his chorus line, typed in
  const c = captionAt(t);
  if (c) {
    const shown = c.text.slice(0, Math.ceil(c.progress * c.text.length));
    ctx.font = `700 46px ${SANS}`; ctx.fillStyle = "#fff"; ctx.shadowBlur = 16; ctx.fillText(shown, W / 2, H - 250);
  }
  ctx.shadowBlur = 0;

  // decline and accept (they fade when the call ends)
  ctx.globalAlpha = k * (1 - ended);
  const gap = Math.min(180, W * 0.21); // decline and accept, either side of the middle
  [[W / 2 - gap, "#ff3b30", Math.PI * 0.75], [W / 2 + gap, "#34c759", 0]].forEach(([x, col, rot]) => {
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, H - 120, 48, 0, Math.PI * 2); ctx.fill();
    handset(ctx, x, H - 126, 34, rot);
  });
  ctx.restore();

  // the missed-call banner
  if (t >= end) {
    const d = easeOutBack(span(t, end, end + 0.35)), y = -110 + 150 * d;
    ctx.save();
    ctx.font = `600 30px ${SANS}`;
    const text = "Пропущенный вызов · милый ♥", bw = ctx.measureText(text).width + 110, bx = (W - bw) / 2;
    ctx.shadowColor = "rgba(0,0,0,.35)"; ctx.shadowBlur = 24; ctx.fillStyle = "rgba(250,248,250,.96)";
    ctx.beginPath(); ctx.roundRect(bx, y, bw, 84, 26); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = "#ff3b30"; ctx.beginPath(); ctx.arc(bx + 44, y + 42, 22, 0, Math.PI * 2); ctx.fill();
    handset(ctx, bx + 44, y + 39, 16, Math.PI * 0.75);
    ctx.fillStyle = "#1b1b1f"; ctx.textBaseline = "middle"; ctx.fillText(text, bx + 80, y + 43);
    ctx.restore();
  }
}


