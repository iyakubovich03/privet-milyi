// Which tracking job a screen frame runs, if any. The camera sends about 30 pictures a second and the screen draws
// 60 or more, so each picture is tracked once instead of on every frame. While she's waiting, the two hand searches
// (the whole picture, then the zoomed one when it showed no sign) go on separate frames, so no frame carries both.
// (Safari, 2026-12-24: tracking on every frame, with both searches in one, took ~15 ms a frame and the booth ran at
// about 37 frames a second.)
const JOB = { waiting: "hands", armed: "face", story: "face" };

export function createTrackPlan() {
  let seen, farDue = false;
  return {
    // picture: anything that changes with each new camera picture
    next(picture, phase) {
      if (phase !== "waiting") farDue = false;
      if (farDue) { farDue = false; return "far"; }
      const job = JOB[phase];
      if (!job || picture === seen) return null;
      seen = picture;
      return job;
    },
    noSign() { farDue = true; }, // the whole-picture search found no sign: the zoomed one runs next frame
  };
}
