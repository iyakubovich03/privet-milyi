// «Привет, милый» booth: the state machine, the frame loop and input.
// Everything recorded is drawn into #out; hints and debug go on #hud, which is not recorded.
import { PRIVET, CHORUS, STOP, SNAPS, RINGS, GRID_BEAT, CUE_BEATS, jumpWait, dueSnaps } from "./timeline.js";
import { callFx } from "./scenes/beatfx.js";
import { lookAt } from "./looks.js";
import { W, H, setFrame, pageFrame, cropRect, toOut, faceGeom, faceBoxN, defaultFace, clampToFrame } from "./frame.js";
import { createPointsFilter } from "./smooth.js";
import { classifyHand, createHold } from "./gestures.js";
import { windowAt, toWhole, createFarSearch } from "./farsearch.js";
import { createTrackPlan } from "./trackplan.js";
import { createTrackBudget } from "./trackbudget.js";
import { loadSongBuffer, createBus, createSong, createSfx, SONG_FILES, fetchBytes } from "./audio.js";
import { loadTrackers, warmUp, warmAtOpen } from "./tracking.js";
import { early } from "./early.js";
import { createBeauty } from "./beauty.js";
import { maskLayout, drawMasks, maskSize } from "./masks.js";
import { drawFx } from "./scenes/fx.js";
import { drawTextWall } from "./scenes/textwall.js";
import { drawVoiceNote } from "./scenes/voicenote.js";
import { drawChat } from "./scenes/chat.js";
import { drawCall } from "./scenes/call.js";
import { buildStrip } from "./strip.js";
import { download, dateStamp } from "./save.js";
import { createRecorder, pickMime, extFor } from "./recorder.js";
import { shareFile, shareMode, shareHint } from "./share.js";
import { placeAbove } from "./popmenu.js";
import { openCamera } from "./camera.js";
import { fullscreenFirst } from "./fullscreen.js";

const $ = (id) => document.getElementById(id);
const out = $("out"), hud = $("hud"), cam = $("cam"), go = $("go"), msg = $("msg");
// Two pictures: the screen (#out) is drawn on the beat she hears; the video (#rec) is drawn CAMERA_LAG later,
// so in the video the effects match her lips, which the camera delivers late.
const rec = $("rec");
const octx = out.getContext("2d"), hctx = hud.getContext("2d"), rctx = rec.getContext("2d");
const glCanvas = document.createElement("canvas");
const maskCanvas = document.createElement("canvas");
const mctx = maskCanvas.getContext("2d");
let maskOn = 0, showMasks = false, lastMaskMs = 0;

// Scenes draw onto #out after the beauty pass, in this order. Each is a no-op outside its window.
export const SCENES = [drawTextWall, drawVoiceNote, drawChat, drawCall, drawFx];

let actx = null, bus = null, song = null, sfx = null, trackers = null, buffer = null, beauty = null, recorder = null, mime = "";
// The tracking (about 15 MB) and the song (1 MB) start downloading as the page opens, and the trackers are set up,
// while she reads the start screen: Start waits only for what is left (owner, 2026-12-25: the loading took a while).
// The warm-up on a blank picture (tracking.js) comes then too on a computer; on a phone or tablet it comes with Start,
// behind the camera prompt, since there it holds the page long enough that a tap on Start went unanswered (owner,
// 2026-12-27).
const WARM_AT_OPEN = warmAtOpen(navigator);
let warmedAtOpen = false;
const warmed = (t) => warmUp(t).catch((e) => { console.warn("warm-up on a blank picture failed", e); return t; });
const warmOnce = (t) => (t.blankWarm ? t : warmed(t));
const trackersEarly = early(() => loadTrackers().then((t) => (WARM_AT_OPEN ? warmed(t).then((w) => { warmedAtOpen = !!w.blankWarm; return w; }) : t)));
const songEarly = early(() => fetchBytes(SONG_FILES[0]));
const songBytes = (url) => (url === SONG_FILES[0] ? songEarly.get() : fetchBytes(url));
let readyMs = null; // how long the last Start took to reach the waiting screen (the D view)
const S = {
  files: {}, phase: "start", message: "", jumps: 0, callAt: null, dial: null,
  photos: [], plain: null, snaps: 0, strip: false, video: null, faceSeen: false, faceGeom: null, facePts: null, faceN: null,
  far: { scans: 0, locked: false, win: null },
};
const FACE_SMOOTH = { minCutoff: 1.5, beta: 20, dCutoff: 1 };
let faceFilter = createPointsFilter(FACE_SMOOTH), lastFaceMs = -1e9;
// The sign must hold for 150 ms; a dropout of up to 150 ms is forgiven (a far-away hand flickers in and out).
let signHold = createHold(150, 150), hold = { progress: 0 }, handTip = null, lastHand = null;
const farSearch = createFarSearch(), farCanvas = document.createElement("canvas"), farCtx = farCanvas.getContext("2d");
// The D view (timings): the D key, or ?debug in the address on a phone, which has no keyboard.
let debug = new URLSearchParams(location.search).has("debug"), fps = 0, lastFrameMs = 0;
// Each camera picture is tracked once (trackplan.js). A new picture is counted by requestVideoFrameCallback where the
// browser has it and keeps calling it; otherwise the video's time stands in (Safari and Chrome move it every frame).
const plan = createTrackPlan(), budget = createTrackBudget();
let camPictures = 0, camPictureAt = -1e9, counting = false;
function countPictures() {
  if (counting || !cam.requestVideoFrameCallback) return;
  counting = true;
  const tick = (now) => { camPictures++; camPictureAt = now; cam.requestVideoFrameCallback(tick); };
  cam.requestVideoFrameCallback(tick);
}
// How long each step of a frame takes, in ms, smoothed (the D view): to find what is slow in a browser (Safari, 2026-12-24).
// track is per camera frame (it runs only when the camera has a new one); the rest are per screen frame.
const perf = { track: 0, masks: 0, picture: 0, screen: 0, video: 0, frame: 0 };
const lap = (k, t0) => { const t1 = performance.now(); perf[k] = perf[k] * 0.9 + (t1 - t0) * 0.1; return t1; };
const gaps = { frames: 0, longest: 0, over50: 0 }; // frame gaps since the last report
// On this Mac (served by serve.py), the D view's numbers go to the server every 3 s, so a try in Safari can be read
// afterwards (perf-log.jsonl). Never on the public site.
const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);
function browserName() {
  const ua = navigator.userAgent, m = ua.match(/(HeadlessChrome|Chrome|Firefox)\/([\d.]+)/) || (/Safari/.test(ua) && ua.match(/Version\/([\d.]+)/));
  return m ? (m.length > 2 ? `${m[1]} ${m[2]}` : `Safari ${m[1]}`) : ua.slice(0, 80);
}
function report() {
  if (!LOCAL || !beauty || S.phase === "loading" || document.hidden) return;
  const body = { browser: browserName(), phase: S.phase, clip: Math.round((song?.clip() ?? 0) * 100) / 100, fps: Math.round(fps),
    perf: Object.fromEntries(Object.entries(perf).map(([k, v]) => [k, Math.round(v * 10) / 10])), gaps: { ...gaps, longest: Math.round(gaps.longest) },
    trackers: trackerChips(), camera: { w: cam.videoWidth, h: cam.videoHeight }, frame: { w: W, h: H },
    sound: { outputLatency: actx?.outputLatency ?? null, baseLatency: actx?.baseLatency ?? null, rate: actx?.sampleRate, state: actx?.state },
    recorder: recorder ? mime : null };
  Object.assign(gaps, { frames: 0, longest: 0, over50: 0 });
  fetch("perf-report", { method: "POST", body: JSON.stringify(body) }).catch(() => {});
}
if (LOCAL) setInterval(report, 3000);
// The scenes run this far behind the music, like the recording's song: her picture reaches the canvas about
// CAMERA_LAG late, and she sings to what she hears outputLatency late. Tune CAMERA_LAG with a clap on the beat.
const CAMERA_LAG = 0.08;
let avLag = 0, endTimer = 0;

// MediaPipe needs strictly increasing timestamps per tracker.
const lastTs = new Map();
// The zoomed search: the window of the camera picture, at the camera's own resolution, to the far-hand tracker.
function farLook(win) {
  if (farCanvas.width !== win.w || farCanvas.height !== win.h) { farCanvas.width = win.w; farCanvas.height = win.h; }
  farCtx.drawImage(cam, win.x, win.y, win.w, win.h, 0, 0, win.w, win.h);
  return trackers.far.detect(farCanvas);
}

function detect(tracker, nowMs) {
  const ts = Math.max(nowMs, (lastTs.get(tracker) ?? 0) + 1);
  lastTs.set(tracker, ts);
  return tracker.detectForVideo(cam, ts);
}

const setPhase = (p) => { S.phase = p; document.body.dataset.phase = p; offerFull(); };

// ---------- full screen ----------
// The camera permission, kept up to date, so Start's click knows at once whether the browser will ask (fullscreen.js).
let camPermission;
navigator.permissions?.query({ name: "camera" }).then((st) => { camPermission = st.state; st.onchange = () => (camPermission = st.state); }).catch(() => {});
const goFull = () => document.documentElement.requestFullscreen?.()?.catch(() => {}); // refused or unsupported: the window still fills
// The Full screen button, on the waiting screen, while the booth is not full screen (refused, or left with Esc).
function offerFull() { document.body.classList.toggle("offer-full", S.phase === "waiting" && !document.fullscreenElement && !!document.fullscreenEnabled); }
document.addEventListener("fullscreenchange", offerFull);
$("fullscreen").onclick = () => { goFull(); $("fullscreen").blur(); };
const setMsg = (t) => { S.message = t; msg.textContent = t; };
const tag = (p, kind) => p.catch((e) => { throw Object.assign(e instanceof Error ? e : new Error(String(e)), { kind }); });

// ---------- start ----------
// Full screen, and a frame of the screen's shape. Runs in Start's click, which full screen needs, right after the audio.
// If the browser is about to ask for the camera, full screen waits until it is on (fullscreen.js).
function fitScreen() {
  S.fullLater = !fullscreenFirst(camPermission);
  if (!S.fullLater) goFull();
  if (S.phase !== "start" && S.phase !== "error") return;
  const f = pageFrame({ screenW: screen.width, screenH: screen.height, winW: innerWidth, winH: innerHeight, canFull: !!document.fullscreenEnabled });
  setFrame(f.w, f.h, f.zoom);
  for (const c of [out, hud, rec]) { c.width = W; c.height = H; }
  const m = maskSize(); maskCanvas.width = m.w; maskCanvas.height = m.h;
  document.documentElement.style.setProperty("--ar", String(W / H));
}

async function start() {
  // The audio first, then full screen: Safari starts audio only during the click itself, and asking for full screen
  // uses the click up, so the other order leaves resume() (and Start) waiting forever. Chrome allows either order.
  let audioOn;
  try { actx ??= new AudioContext(); audioOn = actx.resume(); } catch (e) { audioOn = Promise.reject(e); }
  fitScreen();
  go.disabled = true; setMsg("Loading…"); setPhase("loading");
  const pressedAt = performance.now();
  try {
    await audioOn;
    const [stream, trk, buf] = await Promise.all([
      cam.srcObject ? Promise.resolve(cam.srcObject)
        : tag(openCamera(navigator.mediaDevices), "camera"), // the Mac's own camera, not a phone nearby
      trackers ? Promise.resolve(trackers) : tag(trackersEarly.get().then(warmOnce), "trackers"), // a phone warms up now, while asked for the camera
      buffer ? Promise.resolve(buffer) : tag(loadSongBuffer(actx, SONG_FILES, songBytes), "song"),
    ]);
    trackers = trk; buffer = buf;
    if (cam.srcObject !== stream) { cam.srcObject = stream; await cam.play(); }
    countPictures();
    if (S.fullLater && !document.fullscreenElement) { S.fullLater = false; goFull(); } // the camera is on: now full screen
    if (cam.readyState < 2) await new Promise((r) => cam.addEventListener("loadeddata", r, { once: true }));
    if (!trackers.warm) { // the first detection of each tracker is slow (~120 ms): do it now, not at «Привет»
      detect(trackers.face, performance.now()); detect(trackers.hands, performance.now());
      farLook(windowAt({ x: 0.5, y: 0.5 }, cam.videoWidth, cam.videoHeight)); trackers.warm = true;
    }
    if (!beauty) { try { beauty = createBeauty(glCanvas); } catch (e) { throw Object.assign(e, { kind: "webgl" }); } }
    bus ??= createBus(actx); sfx ??= createSfx(actx, bus); song ??= createSong(actx, buffer, bus);
    if (!recorder && window.MediaRecorder) { // no recorder: the end screen offers only the strip
      mime = pickMime((t) => MediaRecorder.isTypeSupported(t));
      recorder = createRecorder(rec, bus.record.stream, mime);
    }
    document.body.classList.toggle("no-video", !recorder);
    setMsg(""); $("start").classList.remove("show");
    beginWaiting();
    readyMs = Math.round(performance.now() - pressedAt);
  } catch (e) {
    console.warn("start failed", e);
    const name = e.name || "";
    setMsg(e.kind === "camera"
      ? (name === "NotFoundError" || name === "OverconstrainedError" ? "No camera found. Connect one, then press Start again."
        : "Camera access is off. Allow the camera for this page, then press Start again.")
      : e.kind === "trackers" ? "Couldn't load the face and hand tracking. Check your connection, then press Start again."
        : e.kind === "webgl" ? "This browser can't run the camera effects (WebGL is off)."
          : e.message);
    setPhase("error"); $("start").classList.add("show"); go.disabled = false;
  }
}

function beginWaiting() {
  Object.assign(S, { jumps: 0, callAt: null, dial: null, photos: [], plain: null, snaps: 0, strip: false, video: null,
    stripCanvas: null, prevClip: 0, maxGap: 0, facePts: null, faceN: null, faceGeom: null, faceSeen: false,
    videoBlob: null, recLoops: 0, storyAt: null, files: {}, cutAt: null, shutters: null, cues: null, rings: null, lead: 0, shake: 0,
    far: { scans: 0, locked: false, win: null } });
  for (const kind of ["video", "photo"]) $(`share-${kind}`).disabled = true;
  closeMenu(); $("end-msg").textContent = "";
  clearTimeout(endTimer);
  avLag = (actx.outputLatency || 0) + CAMERA_LAG; bus.setLag(avLag);
  const replay = $("replay"); replay.pause(); if (replay.src) { URL.revokeObjectURL(replay.src); replay.removeAttribute("src"); replay.load(); }
  signHold = createHold(150, 150); hold = { progress: 0 }; handTip = null; lastFaceMs = -1e9; farSearch.reset();
  $("end").classList.remove("show");
  song.startWaiting();
  recorder?.restart();
  setPhase("waiting");
}

// She calls him: the "call me" sign (held), a click on the stage, Space, or the test hook.
function dial(at) {
  if (S.phase !== "waiting") return;
  const clip = song.clip();
  S.dial = { now: performance.now() / 1000, ...clampToFrame(at ?? { x: W / 2, y: H * 0.45 }, 110) };
  sfx.dial();
  S.plain = beauty.grab();
  S.cutAt = song.jump(jumpWait(clip));
  S.shutters = SNAPS.map((s) => S.cutAt + (s - PRIVET)); // the photo shutters, booked on the music's clock: exactly on their beats
  for (const at of S.shutters) sfx.shutter(at);
  S.cues = SNAPS.flatMap((s) => Array.from({ length: CUE_BEATS }, (_, k) => S.cutAt + (s - (CUE_BEATS - k) * GRID_BEAT - PRIVET)));
  for (const at of S.cues) sfx.tick(at); // a bip on each beat of the photo cue
  S.rings = RINGS.map((r) => S.cutAt + (r - PRIVET)); // his phone rings on the beat, once a bar
  for (const at of S.rings) sfx.ring(at);
  clearTimeout(endTimer); // the end, even if the tab is hidden and no frame runs (timers still fire about once a second)
  endTimer = setTimeout(finish, (song.endsIn() + avLag) * 1000 + 30);
  S.jumps++; S.maxGap = 0; S.prevClip = PRIVET;
  setPhase("armed");
}

function finish() {
  if (S.phase !== "story" && S.phase !== "armed") return;
  clearTimeout(endTimer); sfx.cancel();
  recorder?.stop().then((blob) => {
    if (!blob || S.phase !== "end") return;
    S.videoBlob = blob; S.video = { type: blob.type, size: blob.size };
    const replay = $("replay"); replay.src = URL.createObjectURL(blob); replay.play().catch(() => {});
    offer("video", new File([blob], videoName(blob), { type: baseType(blob.type || mime) }));
  });
  song.stop(); // already faded out on the audio clock
  setPhase("end");
  S.stripCanvas = buildStrip([S.plain, ...S.photos], new Date());
  $("strip-preview").src = S.stripCanvas.toDataURL("image/png");
  S.strip = true;
  const strip = S.stripCanvas; // made into a file now, so the share sheet can open from the click itself
  strip.toBlob((b) => b && S.stripCanvas === strip && offer("photo", new File([b], stripName(), { type: "image/png" })), "image/png");
  $("end").classList.add("show"); fitEnd();
}

// The end screen on any page: the video and the strip get the height the buttons and the note leave (at most 76% of
// the page), so nothing is pushed off a short page: an iPhone in Safari, upright or on its side. Measured again when
// the buttons wrap differently (the phone turns).
function fitEnd() {
  const end = $("end"); if (!end.classList.contains("show")) return;
  const cs = getComputedStyle(end), gap = parseFloat(cs.rowGap) || 0, h = end.clientHeight;
  const used = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) + end.querySelector(".row").offsetHeight + $("end-msg").offsetHeight + 2 * gap;
  end.style.setProperty("--room", `${Math.round(Math.max(120, Math.min(0.76 * h, h - used)))}px`);
}
if (window.ResizeObserver) { const ro = new ResizeObserver(fitEnd); for (const el of [$("end"), document.querySelector("#end .row"), $("end-msg")]) ro.observe(el); }

// File names; the share sheet gets the plain type ("video/mp4"), without codecs.
const videoName = (blob) => `privet-milyi-${dateStamp(new Date())}.${extFor(blob.type || mime)}`;
const stripName = () => `privet-milyi-strip-${dateStamp(new Date())}.png`;
const baseType = (t) => t.split(";")[0];

// The file is ready: its button works. Where this browser can't share it, the button says Save.
function offer(kind, file) {
  S.files[kind] = file;
  const b = $(`share-${kind}`);
  const mode = shareMode(navigator, file);
  b.textContent = `${mode === "save" ? "Save" : "Share"} ${kind}`; b.disabled = false;
  if (mode === "choice") { b.setAttribute("aria-haspopup", "menu"); b.setAttribute("aria-expanded", "false"); }
}

function again() {
  if (S.phase !== "end" && S.phase !== "story" && S.phase !== "armed") return;
  song.stop(); sfx.cancel();
  beginWaiting();
}

// ---------- tracking ----------
// One job a frame, from the plan: "hands" (the whole picture), "far" (the zoomed search, on the frame after "hands"
// found no sign) or "face".
function track(job, nowMs, crop, vw, vh) {
  if (job === "hands") {
    const res = detect(trackers.hands, nowMs);
    let sign = false, palm = null; lastHand = null;
    res.worldLandmarks.forEach((world, i) => { // the "call me" sign, anywhere in the picture (no face is tracked yet)
      const c = classifyHand(world);
      farSearch.saw(res.landmarks[i][9], nowMs); // if it's lost next frame, the zoomed search looks right here
      if (!lastHand || c.callMe) lastHand = { world, readings: c.readings, gun: c.gun, callMe: c.callMe, far: false };
      if (c.callMe && !sign) { sign = true; palm = toOut(res.landmarks[i][9], crop, vw, vh); }
    });
    if (sign) signSeen(true, palm, nowMs);
    else plan.noSign(); // maybe she's too far away for the whole-picture search: the next frame looks closer at one window
  }
  if (job === "far") {
    const { centre, locked } = farSearch.next(nowMs), win = windowAt(centre, vw, vh), fr = farLook(win);
    let sign = false, palm = null;
    S.far = { scans: S.far.scans + 1, locked, win };
    fr.worldLandmarks.forEach((world, i) => {
      const at = toWhole(fr.landmarks[i][9], win, vw, vh), c = classifyHand(world);
      farSearch.saw(at, nowMs); // follow this hand
      if (!lastHand || c.callMe) lastHand = { world, readings: c.readings, gun: c.gun, callMe: c.callMe, far: true };
      if (c.callMe && !sign) { sign = true; palm = toOut(at, crop, vw, vh); }
    });
    signSeen(sign, palm, nowMs);
  }
  if (job === "face") { // face tracking runs from the moment she calls
    const lm = detect(trackers.face, nowMs).faceLandmarks[0];
    if (lm) {
      if (nowMs - lastFaceMs > 500) faceFilter = createPointsFilter(FACE_SMOOTH); // a new face: don't glide from the old one
      const pts = faceFilter(lm, nowMs / 1000);
      Object.assign(S, { facePts: pts, faceN: faceBoxN(pts), faceGeom: faceGeom(pts, crop, vw, vh), faceSeen: true });
      lastFaceMs = nowMs;
    } else if (nowMs - lastFaceMs > 500) Object.assign(S, { facePts: null, faceN: null, faceGeom: null, faceSeen: false });
  }
}

function signSeen(sign, palm, nowMs) { // one camera picture's answer: the "call me" sign, held long enough, calls him
  if (palm) handTip = clampToFrame(palm, 40);
  hold = signHold.update(sign, nowMs);
  if (hold.fired) dial(palm);
}

const zoomNote = () => { const z = cam.srcObject?.getVideoTracks()[0]?.getSettings?.().zoom; return typeof z === "number" ? `  zoom ${z}` : ""; };

// ---------- frame loop ----------
// His call buzzes on the beats marked in src/buzz-pattern.js (owner, 2026-12-24).
function shake(ctx, f) { // move and scale the whole frame about its middle, scaled up just enough that no edge shows
  const dx = f.dx ?? 0, dy = f.dy ?? 0, s = Math.max(f.scale ?? 1, 1 + (2 * Math.max(Math.abs(dx), Math.abs(dy))) / H);
  if (!dx && !dy && s === 1) return;
  ctx.translate(W / 2 + dx, H / 2 + dy); ctx.scale(s, s); ctx.translate(-W / 2, -H / 2);
}

function frame(nowMs) {
  requestAnimationFrame(frame);
  const gap = nowMs - lastFrameMs;
  fps = fps * 0.9 + (1000 / Math.max(1, gap)) * 0.1; lastFrameMs = nowMs;
  if (S.phase === "armed" || S.phase === "story") S.maxGap = Math.max(S.maxGap, gap); // longest freeze since the shot
  if (lastFrameMs && gap < 5000) { gaps.frames++; gaps.longest = Math.max(gaps.longest, gap); if (gap > 50) gaps.over50++; }
  if (!beauty || !cam.videoWidth || !song) return;
  const f0 = performance.now(); let t0 = f0;
  const vw = cam.videoWidth, vh = cam.videoHeight, crop = cropRect(vw, vh);
  // t: the video's time (behind the music by the speaker and camera lag, to match her lips);
  // tLive: the screen's time (behind it by the speaker lag only: on the beat she hears)
  const clip = song.clip(), still = S.phase === "loading" || S.phase === "error", running = S.phase !== "waiting";
  const t = still ? 0 : running ? clip - avLag : clip, tLive = still ? 0 : running ? clip - (avLag - CAMERA_LAG) : clip;
  S.lead = tLive - t;
  if (S.phase === "armed" && t >= PRIVET) { S.storyAt = song.clip(); setPhase("story"); }
  // at most half the time goes to tracking (trackbudget.js), so a slower phone still draws smoothly
  const job = budget.ready(nowMs) ? plan.next(nowMs - camPictureAt < 500 ? camPictures : cam.currentTime, S.phase) : null;
  if (job) { const a = performance.now(); track(job, nowMs, crop, vw, vh); budget.spent(a, performance.now()); t0 = lap("track", t0); }
  else t0 = performance.now();
  if (S.phase === "waiting" && recorder && song.loops() > S.recLoops) { S.recLoops = song.loops(); recorder.restart(); } // ≤ one loop of "before" in the video
  if (S.phase === "story") {
    if (S.callAt == null && tLive >= CHORUS) S.callAt = CHORUS; // he calls back with the chorus (its rings are booked)
  }

  // the face masks follow her face; they fade in and out over 0.3 s instead of popping
  let fresh = false;
  if (S.facePts) {
    const sx = maskCanvas.width / W, sy = maskCanvas.height / H;
    drawMasks(mctx, maskLayout(S.facePts.map((p) => { const o = toOut(p, crop, vw, vh); return { x: o.x * sx, y: o.y * sy }; }))); fresh = true;
  }
  const dt = Math.min(0.1, (nowMs - lastMaskMs) / 1000); lastMaskMs = nowMs;
  maskOn = Math.max(0, Math.min(1, maskOn + (S.facePts ? dt : -dt) / 0.3));
  t0 = lap("masks", t0);
  beauty.render(cam, crop, lookAt(t), { canvas: maskCanvas, on: maskOn, fresh });
  if (S.phase === "story") { // the sent photos: every snap passed since the last frame (all of them after a hidden tab)
    for (const i of dueSnaps(S.prevClip, tLive)) { S.photos[i] = beauty.grab(); S.snaps++; } // its shutter is already booked
    S.prevClip = tLive;
  }
  t0 = lap("picture", t0);
  if (S.phase === "story" && t >= STOP) finish();
  const base = { W, H, callAt: S.callAt, face: S.faceGeom ?? defaultFace(), level: song.level(), photos: S.photos, dial: S.dial };
  const view = { ...base, ctx: octx, t: tLive, now: nowMs / 1000 };
  const fxLive = S.callAt != null ? callFx(tLive) : {}; // the call buzzes on the marked beats
  S.shake = Math.abs(fxLive.dx ?? 0) + Math.abs(fxLive.dy ?? 0);
  octx.save(); shake(octx, fxLive); octx.drawImage(glCanvas, 0, 0);
  for (const draw of SCENES) draw(view);
  octx.restore();
  while (probes.length) probes.shift()(probe());
  t0 = lap("screen", t0);
  if (recorder) { // the video's copy, CAMERA_LAG behind (its sounds reach the recording through the same lag)
    const vid = { ...base, ctx: rctx, t, now: nowMs / 1000 - avLag };
    rctx.save(); shake(rctx, S.callAt != null ? callFx(t) : {}); rctx.drawImage(glCanvas, 0, 0);
    for (const draw of SCENES) draw(vid);
    rctx.restore();
  }
  lap("video", t0);
  drawHud(view);
  lap("frame", f0);
}

// The screen against the bare camera picture at her mouth (for the tests), in the frame the picture is drawn: the
// WebGL buffer is not kept after it (beauty.js).
const probes = [];
function probe() {
  const m = (S.faceGeom ?? defaultFace()).mouth, x = Math.round(m.x), y = Math.round(m.y);
  const o = octx.getImageData(x, y, 1, 1).data, c = document.createElement("canvas"); c.width = c.height = 1;
  const g = c.getContext("2d"); g.drawImage(glCanvas, x, y, 1, 1, 0, 0, 1, 1); const b = g.getImageData(0, 0, 1, 1).data;
  return { x, y, out: [o[0], o[1], o[2]], cam: [b[0], b[1], b[2]], diff: Math.max(...[0, 1, 2].map((i) => Math.abs(o[i] - b[i]))) };
}
const trackerChips = () => (trackers ? [trackers.hands, trackers.far, trackers.face].map((t) => t.delegate ?? "?").join(" ") : "");

// ---------- HUD (shown, never recorded) ----------
function hint(text, y = H - 90) {
  hctx.save();
  hctx.font = "600 30px -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif";
  hctx.textAlign = "center"; hctx.fillStyle = "#fff"; hctx.shadowColor = "rgba(0,0,0,.7)"; hctx.shadowBlur = 12;
  hctx.fillText(text, W / 2, y);
  hctx.restore();
}

function drawHud(v) {
  hctx.clearRect(0, 0, W, H);
  if (S.phase === "waiting") {
    hint("Make the “call me” sign to call him");
    if (handTip && hold.progress > 0 && hold.progress < 1) {
      hctx.save(); hctx.lineWidth = 6; hctx.strokeStyle = "rgba(255,255,255,.35)";
      hctx.beginPath(); hctx.arc(handTip.x, handTip.y, 34, 0, Math.PI * 2); hctx.stroke();
      hctx.strokeStyle = "#ff3f86"; hctx.beginPath();
      hctx.arc(handTip.x, handTip.y, 34, -Math.PI / 2, -Math.PI / 2 + hold.progress * Math.PI * 2); hctx.stroke();
      hctx.restore();
    }
  }
  if (showMasks) { hctx.save(); hctx.globalAlpha = 0.6; hctx.imageSmoothingEnabled = true; hctx.drawImage(maskCanvas, 0, 0, W, H); hctx.restore(); }
  if (debug) {
    const r = lastHand?.readings;
    const lines = [
      `clip ${v.t.toFixed(2)}  phase ${S.phase}  fps ${fps.toFixed(0)}  loops ${song.loops()}  ready ${readyMs === null ? "?" : (readyMs / 1000).toFixed(1) + " s"} after Start`,
      `camera ${cam.srcObject?.getVideoTracks()[0]?.label || "?"} ${cam.videoWidth}x${cam.videoHeight}${zoomNote()}  frame ${W}x${H}`,
      `ms: tracking ${perf.track.toFixed(1)}  masks ${perf.masks.toFixed(1)}  picture ${perf.picture.toFixed(1)}  screen ${perf.screen.toFixed(1)}  video ${perf.video.toFixed(1)}  whole frame ${perf.frame.toFixed(1)}`,
      `trackers (hand, far hand, face) ${trackerChips()}  sound delay ${actx?.outputLatency ? Math.round(actx.outputLatency * 1000) + " ms" : "not reported"}`,
      `face ${S.faceSeen ? "yes" : "no"}  hold ${hold.progress.toFixed(2)}  zoomed search ${S.far.locked ? "following a hand" : "scanning"}${lastHand?.far ? "  (hand seen zoomed)" : ""}`,
      r ? `callMe ${lastHand.callMe}  idx ${r.index.straight.toFixed(2)}/${r.index.reach.toFixed(2)}` : "no hand",
      r ? `mid ${r.middle.straight.toFixed(2)} ring ${r.ring.straight.toFixed(2)} pinky ${r.pinky.straight.toFixed(2)}/${r.pinky.reach.toFixed(2)}` : "",
      r ? `thumb straight ${r.thumbStraight.toFixed(2)} spread ${r.thumbSpread.toFixed(2)}` : "",
    ];
    if (S.phase === "waiting" && S.far.win) { // where the zoomed search is looking (mirrored like the picture)
      const vw = cam.videoWidth, vh = cam.videoHeight, crop = cropRect(vw, vh), w = S.far.win;
      const a = toOut({ x: w.x / vw, y: w.y / vh }, crop, vw, vh), b = toOut({ x: (w.x + w.w) / vw, y: (w.y + w.h) / vh }, crop, vw, vh);
      hctx.save(); hctx.strokeStyle = S.far.locked ? "#7CFFB2" : "rgba(124,255,178,.45)"; hctx.lineWidth = 3; hctx.setLineDash([12, 8]);
      hctx.strokeRect(Math.min(a.x, b.x), a.y, Math.abs(b.x - a.x), b.y - a.y); hctx.restore();
    }
    hctx.save(); hctx.fillStyle = "rgba(0,0,0,.55)"; hctx.fillRect(0, 0, W, 150);
    hctx.font = "20px ui-monospace, Menlo, monospace"; hctx.fillStyle = "#7CFFB2";
    lines.forEach((l, i) => hctx.fillText(l, 14, 30 + i * 26));
    hctx.restore();
  }
}

// ---------- input ----------
go.addEventListener("click", start);
$("again").addEventListener("click", again);
// Share video and Share photo: each can share or save (owner, 2026-12-26: one button for each, not separate Save buttons).
function shareNow(file) { // the sheet must open from the click itself
  $("end-msg").textContent = "";
  shareFile(navigator, file, "Привет, милый").then((r) => {
    if (r !== "failed") return;
    download(file, file.name); $("end-msg").textContent = "Couldn't open sharing, so it was saved instead.";
  });
}
for (const kind of ["video", "photo"]) $(`share-${kind}`).addEventListener("click", () => {
  const file = S.files[kind]; if (!file) return;
  const mode = shareMode(navigator, file);
  if (mode === "sheet") shareNow(file);
  else if (mode === "save") download(file, file.name);
  else toggleMenu(kind);
});
// On a computer: a small menu above the button, Save to Downloads or Send… (owner, 2026-12-27: it replaced a
// Share / Save / Cancel box in the middle of the screen). A click elsewhere or Esc closes it.
const menu = $("share-menu"), isMenuOpen = () => menu.classList.contains("open");
$("share-hint").textContent = shareHint(navigator);
function toggleMenu(kind) {
  const was = isMenuOpen() && menu.dataset.for === kind;
  closeMenu(); if (was) return;
  const b = $(`share-${kind}`), end = $("end").getBoundingClientRect();
  const at = placeAbove(b.getBoundingClientRect(), { w: menu.offsetWidth, h: menu.offsetHeight }, { w: innerWidth, h: innerHeight });
  Object.assign(menu.style, { left: `${at.left - end.left}px`, top: `${at.top - end.top}px` });
  menu.style.setProperty("--arrow-x", `${at.arrowX}px`); menu.classList.toggle("below", at.below);
  menu.dataset.for = kind; menu.classList.add("open"); b.setAttribute("aria-expanded", "true");
  menu.querySelector("button").focus({ preventScroll: true });
}
function closeMenu() {
  if (!isMenuOpen()) return;
  menu.classList.remove("open"); $(`share-${menu.dataset.for}`)?.setAttribute("aria-expanded", "false");
}
menu.addEventListener("click", (e) => {
  const act = e.target.closest("[data-act]")?.dataset.act, file = S.files[menu.dataset.for]; if (!act) return;
  closeMenu(); if (!file) return;
  if (act === "share") shareNow(file); else download(file, file.name);
});
document.addEventListener("click", (e) => { if (!menu.contains(e.target) && !e.target.closest?.("#share-video, #share-photo")) closeMenu(); });
document.addEventListener("keydown", (e) => {
  if (!isMenuOpen()) return;
  const items = [...menu.querySelectorAll("button")], i = items.indexOf(document.activeElement);
  if (e.key === "Escape") { const b = $(`share-${menu.dataset.for}`); closeMenu(); b.focus({ preventScroll: true }); }
  else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus(); }
});
addEventListener("resize", closeMenu);
out.addEventListener("click", (e) => {
  const r = out.getBoundingClientRect();
  dial({ x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H });
});
addEventListener("keydown", (e) => {
  if (e.code === "Space") { e.preventDefault(); dial(null); }
  else if (e.key === "d" || e.key === "D") debug = !debug;
  else if (e.key === "m" || e.key === "M") showMasks = !showMasks;
  else if (e.key === "s" || e.key === "S") { if (lastHand) console.log("hand-fixture", JSON.stringify(lastHand.world)); }
});

// ---------- test hook ----------
window.__booth = {
  state: () => ({
    phase: S.phase, debug, readyMs, clip: song && S.phase !== "start" ? song.clip() : 0, loops: song ? song.loops() : 0,
    camera: { w: cam.videoWidth, h: cam.videoHeight, name: cam.srcObject?.getVideoTracks()[0]?.label ?? "" },
    perf: Object.fromEntries(Object.entries(perf).map(([k, v]) => [k, Math.round(v * 10) / 10])), trackers: trackerChips(), warmedAtOpen, warm: !!trackers?.blankWarm, lead: S.lead, cutAt: S.cutAt, shutters: S.shutters, cues: S.cues, rings: S.rings, shake: S.shake, far: S.far, booked: sfx ? sfx.pending() : 0, jumps: S.jumps, callAt: S.callAt, dial: !!S.dial, share: !!S.files.video, frame: { w: W, h: H }, avLag, recordDelay: bus ? bus.delay.delayTime.value : null, storyAt: S.storyAt, playing: song ? song.playing() : false, glError: beauty ? beauty.gl.getError() : 0, maxGap: Math.round(S.maxGap ?? 0), snaps: S.snaps, face: S.faceSeen, message: S.message, strip: S.strip, video: S.video,
  }),
  call: () => dial(null),
  again: () => again(),
  videoBlob: () => S.videoBlob,
  probe: () => new Promise((r) => probes.push(r)), // taken in the next frame, while its picture is still there
};

setPhase("start");
requestAnimationFrame(frame);
go.disabled = false; // the module (and the tracking library) has loaded
