// Hand gestures from MediaPipe world landmarks (3D, metres; 0 wrist, 1–4 thumb, 5–8 index,
// 9–12 middle, 13–16 ring, 17–20 pinky). Only distances and angles are used, so the hand's
// orientation does not matter.
const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
const len = (a) => Math.hypot(a.x, a.y, a.z);
const cosA = (a, b) => (a.x * b.x + a.y * b.y + a.z * b.z) / (len(a) * len(b) + 1e-9);
const dist = (w, i, j) => len(sub(w[i], w[j]));

// base = the finger's knuckle index (5, 9, 13, 17)
function finger(w, base) {
  const m = base, p = base + 1, t = base + 3;
  const straight = cosA(sub(w[p], w[m]), sub(w[t], w[p]));
  const reach = dist(w, t, 0) / (dist(w, p, 0) + 1e-9);
  return { straight, reach, out: straight > 0.75 && reach > 1.1, curled: straight < 0.3 || reach < 1.05 };
}

export function classifyHand(w) {
  const index = finger(w, 5), middle = finger(w, 9), ring = finger(w, 13), pinky = finger(w, 17);
  const palm = dist(w, 0, 9) || 0.08;
  const thumbStraight = cosA(sub(w[3], w[2]), sub(w[4], w[3]));
  const thumbSpread = dist(w, 4, 17) / palm; // thumb tip to the pinky knuckle: high = thumb stuck out
  const thumbOut = thumbStraight > 0.5 && thumbSpread > 1.0;
  const gun = index.out && middle.curled && ring.curled && pinky.curled;
  const callMe = thumbOut && pinky.out && index.curled && middle.curled && ring.curled;
  return { gun, callMe, readings: { index, middle, ring, pinky, thumbStraight, thumbSpread, thumbOut } };
}

export function createHold(ms = 150, grace = 80) {
  let start = null, falseSince = null, done = false, progress = 0;
  const reset = () => { start = null; done = false; progress = 0; };
  return {
    update(active, now) {
      if (!active) {
        if (falseSince == null) falseSince = now;
        if (now - falseSince > grace) reset();
        return { progress, fired: false };
      }
      if (falseSince != null && now - falseSince > grace) reset();
      falseSince = null;
      if (start == null) start = now;
      progress = Math.min(1, (now - start) / ms);
      const fired = !done && now - start >= ms;
      if (fired) done = true;
      return { progress, fired };
    },
  };
}
