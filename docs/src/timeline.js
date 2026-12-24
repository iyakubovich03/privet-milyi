// The song clock: every time here is "clip time", seconds into audio/clip.m4a (song time − 33.5 s).
export const BEAT = 0.4286;            // ~140 BPM
export const INTRO = 0.78;             // waiting playback starts here, 4 bars before «Привет»
export const LOOP_START = 4.21;        // the man's last two bars loop until she calls him
export const LOOP_END = 7.64;
export const PRIVET = 7.64;            // «Привет, милый», on the strong downbeat
export const VOICE = 9.1;              // «Что с твоим голосом?»
export const CHAT = 10.4;              // «Дела все сделала…»: the chat slides up
export const WALL_MELT = PRIVET + 4 * BEAT; // ≈9.35: the «Привет, милый» wall holds four beats (owner, 2026-12-24: "stay a little longer")
export const WALL_MELTED = WALL_MELT + 0.5; // …then melts into pink light over half a second
export const WALL_END = WALL_MELTED + 0.25; // …and the light is gone
export const VOICE_POP = WALL_MELT;         // the voice message pops in as the wall melts
// The song's own beat grid, measured 2026-12-24 from its hi-hats and snare over 7.6–35 s: 139.66 BPM, with a beat
// at 7.676. (BEAT above was 140 BPM from 7.64: 36 ms early and drifting to ~75 ms early by the chorus.) The photos,
// their cue, his rings and the call's buzz sit on this grid; BEAT and PRIVET still time the waiting loop and the cut.
export const GRID0 = 7.676, GRID_BEAT = 0.4296;
export const beatAt = (n) => GRID0 + n * GRID_BEAT;
export const beatIndexAt = (t) => Math.floor((t - GRID0) / GRID_BEAT + 1e-9);
export const sinceBeat = (t) => t - beatAt(beatIndexAt(t));
export const SNAPS = [beatAt(10), beatAt(16), beatAt(22)]; // ≈11.97, 14.55, 17.13: on the beat, 6 beats apart
export const LAUGH = 17.92;            // his «Ха-ха-ха», the beat drops out
export const CHORUS = 20.16;           // his «Когда тебе звоню…»
export const LINES = [20.16, 21.87, 23.59, 25.3];
export const END = 27.02;              // end of the first chorus round: missed call
export const STOP = 27.82;             // recording stops, end screen
export const MIN_LEAD = 0.02;          // never schedule the jump closer than this
export const TYPE_SECS = 0.6;          // a caption types itself in over this long
export const CHORUS_LINES = ["Когда тебе звоню", "Когда тебя молю", "Когда к тебе лечу", "И когда тебя хочу"];
// His phone rings once a bar, on the beat each chorus line starts on (29, 33, 37, 41), and stops before the missed call.
export const RINGS = [29, 33, 37, 41, 45].map(beatAt).filter((r) => r < END - 0.3);

const LOOP_LEN = LOOP_END - LOOP_START;
const FIRST_LOOP = LOOP_START - INTRO; // elapsed seconds until the playhead first reaches LOOP_START

// Playhead position while waiting, `elapsed` seconds after the waiting playback started.
export function loopedTime(elapsed) {
  const t = INTRO + elapsed;
  return t < LOOP_END ? t : LOOP_START + ((t - LOOP_END) % LOOP_LEN);
}

// 0 until the playhead first reaches LOOP_START, then +1 at every crossing (the recording restarts there).
export function loopIndex(elapsed) {
  return elapsed < FIRST_LOOP ? 0 : 1 + Math.floor((elapsed - FIRST_LOOP) / LOOP_LEN);
}

// Seconds from `clip` to the next beat of the grid anchored at PRIVET, at least MIN_LEAD away.
// The loop is 8 beats long, so the grid carries across the wrap.
export function jumpWait(clip) {
  let d = (((PRIVET - clip) % BEAT) + BEAT) % BEAT;
  if (d < MIN_LEAD) d += BEAT;
  return d;
}



// The photo cue at clip time t (owner, 2026-12-24: make the photos obvious): viewfinder corners for the
// CUE_BEATS beats before each photo, popping on every beat ({ i, beatsLeft, pulse 1→0 }), then the shot ({ i, shot 0→1 }).
export const CUE_BEATS = 2;
const PULSE = 0.2, SHOT = 0.35;
export function snapCue(t) {
  for (let i = 0; i < SNAPS.length; i++) {
    const s = SNAPS[i], start = s - CUE_BEATS * GRID_BEAT;
    if (t >= start && t < s) {
      const beats = (t - start) / GRID_BEAT, since = (beats - Math.floor(beats)) * GRID_BEAT;
      return { i, beatsLeft: CUE_BEATS - Math.floor(beats), pulse: Math.max(0, 1 - since / PULSE) };
    }
    if (t >= s && t < s + SHOT) return { i, shot: (t - s) / SHOT };
  }
  return null;
}

// Snaps passed since the last frame; a long gap (tab hidden) returns all of them.
export const dueSnaps = (prev, t) => SNAPS.flatMap((s, i) => (prev < s && s <= t ? [i] : []));

export function captionAt(t) {
  if (t < LINES[0] || t >= STOP) return null;
  let i = 0;
  while (i + 1 < LINES.length && LINES[i + 1] <= t) i++;
  return { i, text: CHORUS_LINES[i], progress: Math.min(1, (t - LINES[i]) / TYPE_SECS) };
}

export function storyPhase(t, callAt) {
  const c = callAt ?? CHORUS;
  if (t >= STOP) return "done";
  if (t >= END) return "missed";
  if (t >= c) return "call";
  if (t >= LAUGH) return "laugh";
  if (t >= CHAT) return "chat";
  if (t >= VOICE) return "voice";
  return "privet";
}
