// How much of the time tracking may take. Tracking runs on the page's one thread, so while a tracker works the screen
// can't draw. On a phone a hand search can take longer than a camera picture lasts (33 ms), and drawing then stalls
// (owner, 2026-12-24: "a little laggy" on an iPhone). So at most SHARE of the time goes to tracking: after a job of
// d ms, the next one waits d × (1/SHARE − 1) ms, and the screen draws in between. Where tracking is quick (a Mac:
// ~15 ms a search) this never holds a camera picture back.
export const SHARE = 0.5;

export function createTrackBudget(share = SHARE) {
  let freeAt = -Infinity;
  return {
    ready: (now) => now >= freeAt,
    spent(start, end) { freeAt = end + (end - start) * (1 / share - 1); },
  };
}
