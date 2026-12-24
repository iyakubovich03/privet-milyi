// Small helpers shared by the scenes.
export const clamp01 = (k) => Math.max(0, Math.min(1, k));
export const span = (t, a, b) => clamp01((t - a) / (b - a));          // 0 before a, 1 after b
export const easeOut = (k) => 1 - (1 - k) ** 3;
export const easeIn = (k) => k * k * k;
export const easeOutBack = (k) => { const c = 1.6; return 1 + (c + 1) * (k - 1) ** 3 + c * (k - 1) ** 2; };
export const SANS = "-apple-system, BlinkMacSystemFont, 'Helvetica Neue', Arial, sans-serif";
export const SERIF = "Didot, 'Bodoni 72', 'Playfair Display', Georgia, serif";
export const PINK = "#ff3f86";

// A reusable offscreen canvas per name (the size is set on each use).
const pool = new Map();
export function scratch(name, w, h) {
  let c = pool.get(name);
  if (!c) { c = document.createElement("canvas"); pool.set(name, c); }
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
  return c;
}

// A soft blur without ctx.filter (Safari): shrink by halves, then draw back up. `s` ≥ 1 is the shrink factor.
export function blurred(src, s) {
  let cur = src, w = src.width, h = src.height, step = 0;
  while (w / 2 >= src.width / s && w > 8) {
    w = Math.ceil(w / 2); h = Math.ceil(h / 2);
    const c = scratch(`blur${step++}`, w, h), g = c.getContext("2d");
    g.clearRect(0, 0, w, h); g.imageSmoothingQuality = "high"; g.drawImage(cur, 0, 0, w, h); cur = c;
  }
  return cur;
}
