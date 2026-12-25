// The output frame: the screen's shape, its short side 1080 pixels (so a phone held upright gets a full-width
// 1080 video), mirrored like a selfie, filled by the camera picture (cropRect). It is set once
// when she presses Start (setFrame); every module reads W and H live.
// `zoom`: how far the frame is zoomed out past filling it (1: not at all), see ZOOM_OUT.
export let W = 1920, H = 1080, zoom = 1;
export function setFrame(w, h, z = 1) { W = w; H = h; zoom = z; }
// `landscape` says which way round the screen is: iPhone Safari reports screen.width and height upright even when
// the phone is on its side, so the caller reads the orientation separately (isLandscape).
// Landscape if the screen or the window is wider than tall: an iPhone on its side reports an upright screen in a
// wide window. (screen.orientation isn't used: some browsers report "landscape" for an upright screen.)
export const isLandscape = (screenW, screenH, winW, winH) => screenW >= screenH || winW > winH;
export function frameFor(screenW, screenH, landscape = screenW >= screenH) {
  const long = 2 * Math.round((540 * Math.max(screenW, screenH)) / Math.min(screenW, screenH));
  return landscape ? { w: long, h: 1080 } : { w: 1080, h: long };
}
// The frame for this page. Where the booth can go full screen (a Mac), the screen's shape: full screen is coming, even
// while the window is smaller. Where it can't (iPhone Safari: no full screen, and its bars always stay, taking about
// 17% of the screen's height), the page's own shape, so none of the picture is hidden above or below it.
// Zoomed out (ZOOM_OUT) on the Mac only: the iPhone fills its page.
export function pageFrame({ screenW, screenH, winW, winH, canFull }) {
  return canFull ? { ...frameFor(screenW, screenH, isLandscape(screenW, screenH, winW, winH)), zoom: ZOOM_OUT }
    : { ...frameFor(winW, winH, winW > winH), zoom: 1 };
}

// The part of the camera picture the frame shows, in camera pixels. With MAX_BAND above 0 it can reach past the
// camera picture (all of it shown, the bands left over under MAX_BAND a side), and the beauty pass fills those bands.
// Owner, 2026-12-24: the camera picture fills the whole frame, cutting a little off the top and bottom (about 7% each
// on a MacBook's 4:3 camera), with nothing blurred. Tried first the same day: zoomed out, with bands of up to
// MAX_BAND a side and 10% more, filled with the picture's edge blurred (beauty.js) or plain black.
// Owner, 2026-12-25, on the Mac: a little too close, so zoomed out 10% (ZOOM_OUT, the frame's `zoom`), the thin strips
// past the camera picture (about 4.5% of the frame a side on that 4:3 camera) filled with its edge, blurred.
export const MAX_BAND = 0;
export const ZOOM_OUT = 1.1;
export function cropRect(vw, vh) {
  const fa = W / H;
  let w, h;
  if (vw / vh < fa) { w = Math.min(vh * fa, vw / (1 - 2 * MAX_BAND)); h = w / fa; } // narrower than the frame: bands at the sides
  else { h = Math.min(vw / fa, vh / (1 - 2 * MAX_BAND)); w = h * fa; }              // wider (or the same): bands top and bottom
  w *= zoom; h *= zoom;
  return { x: (vw - w) / 2, y: (vh - h) / 2, w, h };
}

// A normalised video point (as MediaPipe gives it) → #out pixels.
export const toOut = (p, crop, vw, vh) => ({
  x: W - ((p.x * vw - crop.x) / crop.w) * W,
  y: ((p.y * vh - crop.y) / crop.h) * H,
});

import { FACE_OVAL, MOUTH } from "./face-indices.js";

// Where her face is on #out: the face-oval bounding box, the oval itself and the mouth centre.
export function faceGeom(pts, crop, vw, vh) {
  const oval = FACE_OVAL.map((i) => toOut(pts[i], crop, vw, vh));
  const xs = oval.map((p) => p.x), ys = oval.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const [a, b] = MOUTH.map((i) => toOut(pts[i], crop, vw, vh));
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, mouth: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, oval };
}

// A point moved inside the frame, margin pixels from every edge (feedback for a hand at the edge of the camera).
export const clampToFrame = (p, margin) => ({
  x: Math.max(margin, Math.min(W - margin, p.x)),
  y: Math.max(margin, Math.min(H - margin, p.y)),
});

// A centred stand-in while no face is tracked, sized to the frame's height.
let defaultMemo = null;
export function defaultFace() {
  if (defaultMemo?.W === W && defaultMemo?.H === H) return defaultMemo.face;
  const cx = W / 2, cy = 0.42 * H, w = 0.234 * H, h = 0.32 * H;
  const oval = FACE_OVAL.map((_, k) => { const a = (k / FACE_OVAL.length) * Math.PI * 2; return { x: cx + (w / 2) * Math.cos(a), y: cy + (h / 2) * Math.sin(a) }; });
  defaultMemo = { W, H, face: { cx, cy, w, h, mouth: { x: cx, y: cy + 0.27 * h }, oval } };
  return defaultMemo.face;
}

// The face-oval box in normalised, unmirrored video coordinates (like the hand points), or null.
export function faceBoxN(pts) {
  if (!pts) return null;
  const xs = FACE_OVAL.map((i) => pts[i].x), ys = FACE_OVAL.map((i) => pts[i].y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  return { cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0 };
}
