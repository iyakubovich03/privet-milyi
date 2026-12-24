import { WALL_MELT, WALL_MELTED, CHAT } from "./timeline.js";
// The four looks on her face, as numbers the beauty pass reads. Values from the approved mockups.
const LIPS = [196, 23, 79], BLUSH = [255, 111, 143];
// The lip colour and gloss are switched off (owner, 2026-12-23: "let's try not doing the lip filter").
// The tuned values stay below; set this to true to bring them back.
const LIP_FILTER = false;
const look = (gray, brightness, contrast, saturation, hue, tint, smooth, lip, gloss, blush, glow) =>
  ({ gray, brightness, contrast, saturation, hue, tint, smooth, lip: LIP_FILTER ? lip : 0, lipColor: LIPS,
    gloss: LIP_FILTER ? gloss : 0, blush, blushColor: BLUSH, glow });

export const LOOKS = {
  plain: look(0, 1, 1, 1, 0, [255, 255, 255, 0], 0, 0, 0, 0, 0), // her own colours (owner, 2026-12-24: no grey start)
  glam: look(0, 1.06, 1.05, 1.15, 0, [255, 200, 180, 0.12], 0.55, 0.5, 0.3, 0.45, 0.35),
  glass: look(0, 1.12, 1.02, 1.15, -14, [240, 200, 255, 0.18], 0.75, 0.6, 0.9, 0.55, 0.6),
  flash: look(0, 1.18, 1.14, 1.12, 0, [255, 255, 255, 0], 0.5, 0.55, 0.6, 0.4, 0.3),
};

// [clip time, look]: linear cross-fades between neighbours; the last one holds.
// Glam comes out of the wall's melt, turns glassy by the chat, and the flash look holds from the first photos.
export const LOOK_KEYS = [[0, "plain"], [WALL_MELT, "plain"], [WALL_MELTED, "glam"], [CHAT, "glass"], [CHAT + 0.3, "flash"]];

const mix = (a, b, k) => a * (1 - k) + b * k;
export function mixLooks(a, b, k) {
  const out = {};
  for (const key of Object.keys(a)) out[key] = Array.isArray(a[key]) ? a[key].map((v, i) => mix(v, b[key][i], k)) : mix(a[key], b[key], k);
  return out;
}

export function lookAt(t) {
  const last = LOOK_KEYS[LOOK_KEYS.length - 1];
  if (t >= last[0]) return mixLooks(LOOKS[last[1]], LOOKS[last[1]], 0);
  let i = 0;
  while (LOOK_KEYS[i + 1][0] <= t) i++;
  const [t0, a] = LOOK_KEYS[i], [t1, b] = LOOK_KEYS[i + 1];
  return mixLooks(LOOKS[a], LOOKS[b], Math.max(0, (t - t0) / (t1 - t0)));
}
