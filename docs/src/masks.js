// Where the beauty pass may touch her face, as a small RGB mask the shader reads:
// red = skin (the face oval minus eyes, brows and mouth), green = lips, blue = blush.
import { W, H } from "./frame.js";
import { FACE_OVAL, LIPS_OUTER, LIPS_INNER, LEFT_EYE, RIGHT_EYE, LEFT_BROW, RIGHT_BROW, CHEEKS } from "./face-indices.js";

// A quarter of the frame: soft edges come free with linear filtering.
export const maskSize = () => ({ w: Math.round(W / 4), h: Math.round(H / 4) });

// pts: the 478 landmarks, already in mask pixels.
export function maskLayout(pts) {
  const loop = (idx) => idx.map((i) => pts[i]);
  const skin = loop(FACE_OVAL);
  const xs = skin.map((p) => p.x), faceW = Math.max(...xs) - Math.min(...xs);
  const lipsOuter = loop(LIPS_OUTER);
  return {
    skin,
    holes: [loop(LEFT_EYE), loop(RIGHT_EYE), loop(LEFT_BROW), loop(RIGHT_BROW), lipsOuter],
    lipsOuter, lipsInner: loop(LIPS_INNER),
    cheeks: CHEEKS.map((i) => ({ x: pts[i].x, y: pts[i].y, r: 0.11 * faceW })),
  };
}

const path = (g, p) => { g.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length; i++) g.lineTo(p[i].x, p[i].y); g.closePath(); };

// Grow a loop around its centre (eyes and brows: keep the smoothing clear of lashes and hairs).
const grow = (p, s) => { const cx = p.reduce((a, q) => a + q.x, 0) / p.length, cy = p.reduce((a, q) => a + q.y, 0) / p.length; return p.map((q) => ({ x: cx + (q.x - cx) * s, y: cy + (q.y - cy) * s })); };

export function drawMasks(g, m) {
  g.globalCompositeOperation = "source-over";
  g.fillStyle = "#000"; g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  g.fillStyle = "#f00"; g.beginPath(); path(g, m.skin); g.fill();
  g.fillStyle = "#000";
  m.holes.forEach((h, i) => { g.beginPath(); path(g, grow(h, i < 4 ? 1.35 : 1.12)); g.fill(); });
  g.globalCompositeOperation = "lighter";
  g.fillStyle = "#0f0"; g.beginPath(); path(g, m.lipsOuter); path(g, m.lipsInner); g.fill("evenodd");
  for (const c of m.cheeks) {
    const rg = g.createRadialGradient(c.x, c.y, 0, c.x, c.y, c.r * 1.6);
    rg.addColorStop(0, "rgba(0,0,255,1)"); rg.addColorStop(1, "rgba(0,0,255,0)");
    g.fillStyle = rg; g.beginPath(); g.arc(c.x, c.y, c.r * 1.6, 0, Math.PI * 2); g.fill();
  }
  g.globalCompositeOperation = "source-over";
}
