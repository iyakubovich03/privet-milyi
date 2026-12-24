// Finding the "call me" sign when she stands far from the camera (owner, 2026-12-24). The hand tracker looks for
// hands in a shrunken copy of the whole picture, where a far-away hand is a few pixels. So, while she waits and the
// whole-picture search doesn't see the sign, a second tracker looks at one zoomed window of the camera picture per
// frame: it cycles through the windows where a standing person's hands are, and once a hand is seen it follows it.

export const ZOOM = 0.45;   // a window is this fraction of the camera picture's width and height (≈2.2× closer)
// Window centres, as fractions of the camera picture (unmirrored): head height middle, left, right; chest height.
export const SCAN = [{ x: 0.5, y: 0.38 }, { x: 0.25, y: 0.38 }, { x: 0.75, y: 0.38 }, { x: 0.5, y: 0.62 }];
export const LOCK_MS = 500; // how long it keeps looking where a hand was last seen before scanning again

// The window centred on c (fractions), kept inside the camera picture, in camera pixels.
export function windowAt(c, vw, vh) {
  const w = Math.round(vw * ZOOM), h = Math.round(vh * ZOOM);
  const x = Math.round(Math.max(0, Math.min(vw - w, c.x * vw - w / 2)));
  const y = Math.round(Math.max(0, Math.min(vh - h, c.y * vh - h / 2)));
  return { x, y, w, h };
}

// A landmark found in the window → the same point on the whole camera picture (both normalised).
export const toWhole = (p, win, vw, vh) => ({ x: (win.x + p.x * win.w) / vw, y: (win.y + p.y * win.h) / vh, z: p.z });

// Which window to look at next: the scan, or where a hand was last seen (whole-picture fractions).
export function createFarSearch() {
  let i = 0, lock = null, lockAt = -Infinity;
  return {
    next(nowMs) {
      if (lock && nowMs - lockAt <= LOCK_MS) return { centre: lock, locked: true };
      lock = null;
      const centre = SCAN[i]; i = (i + 1) % SCAN.length;
      return { centre, locked: false };
    },
    saw(palm, nowMs) { lock = { x: palm.x, y: palm.y }; lockAt = nowMs; },
    reset() { i = 0; lock = null; lockAt = -Infinity; },
  };
}
