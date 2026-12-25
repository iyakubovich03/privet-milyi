// The song and the sound effects. The song's playback position is the only clock the story reads.
import { INTRO, LOOP_START, LOOP_END, PRIVET, STOP, loopedTime, loopIndex } from "./timeline.js";

const FADE = 0.5, QUIET = 0.2; // the song fades out over half a second, then QUIET s of silence end the video
// (the recorder trails the audio by a few tens of ms, so a fade that ends exactly at STOP would be cut off)

export const SONG_FILES = ["audio/clip.m4a", "audio/clip.wav"];
export async function fetchBytes(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.arrayBuffer();
}
// `get` gives a file's bytes: the booth hands in the song it began fetching as the page opened (early.js). Each is
// decoded from a copy, since decoding takes over the bytes it is given and the early ones may be wanted again.
export async function loadSongBuffer(actx, urls = SONG_FILES, get = fetchBytes) {
  const failures = [];
  for (const url of urls) {
    try {
      return await actx.decodeAudioData((await get(url)).slice(0));
    } catch (e) { failures.push(`${url}: ${e.message}`); console.warn(`could not decode ${url}`, e); }
  }
  throw new Error(`This browser can't play the song (${failures.join("; ")}). Try Chrome or Safari.`);
}

// Live sound goes out through master. The recording gets the song late by the A/V lag (setLag), because
// her picture reaches the canvas late (camera delay) and she sings to what she hears late (speaker delay).
// The effects fire at scene time, which already runs that late, so they go into the recording directly.
export function createBus(actx) {
  const master = actx.createGain(); master.connect(actx.destination);
  const record = actx.createMediaStreamDestination();
  const delay = actx.createDelay(1); delay.connect(record);
  const song = actx.createGain(); song.connect(master); song.connect(delay);
  const fx = actx.createGain(); fx.connect(master); fx.connect(delay); // sounds lag in the video like the song, so they stay on the beat there
  return { master, record, delay, song, fx, setLag(sec) { delay.delayTime.value = sec; } };
}

export function createSong(actx, buffer, bus) {
  const music = actx.createGain(); music.connect(bus.song);
  const an = actx.createAnalyser(); an.fftSize = 1024; music.connect(an);
  const td = new Float32Array(an.fftSize);
  let src = null, waitStart = 0, cutAt = null, endAt = null, playing = false, lastLoops = 0;

  const stopSrc = (when = 0) => { if (src) { try { src.stop(when); } catch {} } };
  const source = () => { const s = actx.createBufferSource(); s.buffer = buffer; s.connect(music); return s; };

  return {
    // from INTRO, looping the man's last two bars until jump()
    startWaiting() {
      stopSrc(); src = source();
      src.loop = true; src.loopStart = LOOP_START; src.loopEnd = LOOP_END;
      music.gain.cancelScheduledValues(0); music.gain.value = 1;
      waitStart = actx.currentTime; cutAt = null; endAt = null; playing = true; lastLoops = 0;
      src.start(waitStart, INTRO);
    },
    // cut to «Привет» waitSec from now, sample-accurately; only the first call counts.
    // The end is booked on the audio clock too (fade, then stop at STOP), so it happens even if no frame runs.
    jump(waitSec) {
      if (cutAt != null) return cutAt;
      cutAt = actx.currentTime + waitSec; endAt = cutAt + (STOP - PRIVET);
      const next = source(); next.start(cutAt, PRIVET); stopSrc(cutAt); src = next;
      music.gain.setValueAtTime(1, endAt - QUIET - FADE); music.gain.linearRampToValueAtTime(0, endAt - QUIET);
      next.stop(endAt + 0.05);
      return cutAt;
    },
    endsIn() { return endAt == null ? null : endAt - actx.currentTime; }, // seconds until the song's end, or null
    playing() { return playing; },
    clip() {
      if (!playing) return 0;
      const now = actx.currentTime;
      return cutAt != null && now >= cutAt ? PRIVET + (now - cutAt) : loopedTime(now - waitStart);
    },
    loops() {
      if (playing && cutAt == null) lastLoops = loopIndex(actx.currentTime - waitStart);
      return lastLoops;
    },
    level() { // 0..1, loudness of the music right now
      an.getFloatTimeDomainData(td);
      let s = 0; for (const v of td) s += v * v;
      return Math.min(1, Math.sqrt(s / td.length) * 4);
    },
    stop() { stopSrc(); src = null; playing = false; cutAt = null; endAt = null; },
  };
}

export function createSfx(actx, bus) {
  const out = actx.createGain(); out.gain.value = 0.5; out.connect(bus.fx);
  const booked = [];
  const noise = (dur) => {
    const b = actx.createBuffer(1, Math.ceil(actx.sampleRate * dur), actx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = actx.createBufferSource(); s.buffer = b; return s;
  };
  const env = (g, t, peak, attack, decay) => {
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
  };
  const tone = (freq, t, dur, peak, type = "sine", toFreq = null) => {
    const o = actx.createOscillator(), g = actx.createGain(); o.type = type;
    o.frequency.setValueAtTime(freq, t); if (toFreq) o.frequency.exponentialRampToValueAtTime(toFreq, t + dur);
    env(g, t, peak, 0.005, dur); o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + 0.05);
    return o;
  };
  return {
    dial() { // she calls him: two quick rising notes, like a call going through
      const t = actx.currentTime;
      tone(988, t, 0.09, 0.22); tone(1480, t + 0.1, 0.14, 0.22);
    },
    shutter(t = actx.currentTime) { // booked ahead on the audio clock, so it lands exactly on its beat
      [0, 0.06].forEach((dt, i) => {
        const n = noise(0.05), bp = actx.createBiquadFilter(), g = actx.createGain();
        bp.type = "bandpass"; bp.frequency.value = i ? 2600 : 3800; bp.Q.value = 1.2; env(g, t + dt, 0.5, 0.001, 0.04);
        n.connect(bp); bp.connect(g); g.connect(out); n.start(t + dt);
        booked.push({ n, at: t + dt });
      });
    },
    tick(t) { // a soft camera bip on a beat before a photo, booked ahead like the shutter
      booked.push({ n: tone(2093, t, 0.05, 0.09), at: t });
    },
    pending: () => booked.filter((b) => b.at > actx.currentTime).length,
    cancel() { // Again: the booked shutters still to come stay silent
      for (const b of booked) if (b.at > actx.currentTime) try { b.n.stop(); } catch {}
      booked.length = 0;
    },
    ring(t = actx.currentTime) { // a soft two-note trill, quiet under the chorus; booked ahead on the beat
      for (let i = 0; i < 4; i++) booked.push({ n: tone(i % 2 ? 1568 : 1319, t + i * 0.09, 0.08, 0.12), at: t + i * 0.09 });
    },
  };
}
