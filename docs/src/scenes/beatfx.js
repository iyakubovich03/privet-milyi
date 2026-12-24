// His call buzzes on the beats marked in src/buzz-pattern.js (owner, 2026-12-24: version A of call-preview.html,
// spaced out, in a format the owner edits): a short, sharp shake of the whole frame, { dx, dy, scale }.
import { beatIndexAt, sinceBeat, CHORUS, END, LINES } from "../timeline.js";
import { BUZZ } from "../buzz-pattern.js";

export const SHORT_END = LINES[2]; // a shorter call: it rings over two chorus lines, then the missed call
export const CALL_BEAT0 = beatIndexAt(CHORUS); // the pattern's first mark: the beat of the first chorus line

// "x.x. x.x." → [true, false, true, false, true, false, true, false]: x is a buzz, a dot is still, spaces don't count.
export const buzzMarks = (text) => [...text.replace(/\s/g, "")].map((c) => c.toLowerCase() === "x");

const BUZZ_LEN = 0.15; // seconds a buzz lasts; it fades out well before the next beat
const jitter = (s, amp, hz) => ({ dx: amp * Math.sin(2 * Math.PI * hz * s), dy: 0.45 * amp * Math.sin(2 * Math.PI * hz * 0.77 * s + 1) });

// The shake at clip time t, only while his call rings (from the chorus to the end of the call).
export function callFx(t, pattern = BUZZ, end = END) {
  if (t < CHORUS || t >= end || !buzzMarks(pattern)[beatIndexAt(t) - CALL_BEAT0]) return {};
  const s = sinceBeat(t), k = s < BUZZ_LEN ? 1 - s / BUZZ_LEN : 0;
  return k ? { ...jitter(s, 10 * k, 34), scale: 1 + 0.02 * k } : {};
}
