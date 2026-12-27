// Hand and face tracking: Google MediaPipe, running in this browser. Frames never leave the device.
// The booth starts loading it as the page opens (early.js), not with the page's own code: if the download fails,
// Start reports it ("Couldn't load the face and hand tracking…") and tries again, instead of the page never starting.
const BUNDLE = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/vision_bundle.mjs";
const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm";
const HAND_MODEL = "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task";
const FACE_MODEL = "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

// Each tracker notes where it runs (.delegate, shown in the D view): the graphics chip, or the much slower processor.
async function make(Cls, files, opts) {
  try { return Object.assign(await Cls.createFromOptions(files, { ...opts, baseOptions: { ...opts.baseOptions, delegate: "GPU" } }), { delegate: "GPU" }); }
  catch (e) {
    console.warn(`${Cls.name}: GPU failed, using CPU`, e);
    return Object.assign(await Cls.createFromOptions(files, { ...opts, baseOptions: { ...opts.baseOptions, delegate: "CPU" } }), { delegate: "CPU" });
  }
}

const bytes = async (url) => {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return new Uint8Array(await res.arrayBuffer());
};

// Every file is downloaded once, and all at the same time (owner, 2026-12-25: the loading took a while). Left to
// itself the library fetches the engine (3 MB) for each of the three trackers and the hand model (7.8 MB) for each of
// the two hand trackers, and only starts on the models once the engine is in. Chrome merges the repeats, other
// browsers may not. So the booth fetches each file itself and hands the trackers the bytes.
export async function loadTrackers() {
  const engine = import(BUNDLE).then(async (lib) => {
    const files = await lib.FilesetResolver.forVisionTasks(WASM);
    const wasm = await bytes(files.wasmBinaryPath);
    return { lib, files: { ...files, wasmBinaryPath: URL.createObjectURL(new Blob([wasm], { type: "application/wasm" })) } };
  });
  const [{ lib: { HandLandmarker, FaceLandmarker }, files }, HAND, FACE] = await Promise.all([engine, bytes(HAND_MODEL), bytes(FACE_MODEL)]);
  try { return await create(HandLandmarker, FaceLandmarker, files, HAND, FACE); }
  finally { URL.revokeObjectURL(files.wasmBinaryPath); } // each tracker has read the engine by now
}

async function create(HandLandmarker, FaceLandmarker, files, HAND, FACE) {
  const [hands, far, face] = await Promise.all([
    make(HandLandmarker, files, { baseOptions: { modelAssetBuffer: HAND }, runningMode: "VIDEO", numHands: 2,
      minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 }),
    // the zoomed search for a far-away hand (farsearch.js): a still image each frame, from a moving window,
    // with a lower bar since a far hand is small and soft
    make(HandLandmarker, files, { baseOptions: { modelAssetBuffer: HAND }, runningMode: "IMAGE", numHands: 2,
      minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35 }),
    make(FaceLandmarker, files, { baseOptions: { modelAssetBuffer: FACE }, runningMode: "VIDEO", numFaces: 1 }),
  ]);
  return { hands, far, face };
}

// The first run of each tracker sets it up on the graphics chip. In Safari (measured in the Xcode simulator,
// 2026-12-25) that took 0.6 s, and 11 to 24 s the first time Safari ever ran them; after a run on a blank picture, the
// first runs on the camera took about 70 ms. So the booth does it on a blank picture, one tracker at a time. Each run
// holds the page's one thread, so it waits for the page to draw before each: «Loading…» shows first, and a tap is
// answered in between (owner, 2026-12-27: on an iPhone, Start sometimes didn't work). Stamped at 1 ms: the booth's own
// runs come later on the same clock, and a tracker refuses a time earlier than its last.
export async function warmUp(trk, picture = blank(), pause = nextFrame) {
  await pause(); trk.face.detectForVideo(picture, 1);
  await pause(); trk.hands.detectForVideo(picture, 1);
  await pause(); trk.far.detect(picture);
  trk.blankWarm = true;
  return trk;
}
// The next screen frame (or 50 ms, if the tab is hidden and draws none), then the work after it.
const nextFrame = () => new Promise((done) => {
  const t = setTimeout(done, 50);
  requestAnimationFrame(() => { clearTimeout(t); setTimeout(done, 0); });
});

// When to warm up. A computer does it in a fraction of a second, so as the page opens, while she reads. A phone or
// tablet only after Start, while iOS's camera prompt is up (it stays responsive whatever the page is doing): there the
// warm-up held the page for 0.4 s at a time, 17 s on a first visit (iPhone simulator, 2026-12-27), and it came just as
// the downloads finished, about when she presses Start, which then wasn't answered until it ended.
export function warmAtOpen(nav) {
  const ua = nav.userAgent ?? "";
  return !(/iPhone|iPad|iPod|Android/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1)); // an iPad says Macintosh
}
function blank() {
  const c = document.createElement("canvas"); c.width = 640; c.height = 480;
  c.getContext("2d").fillRect(0, 0, 640, 480);
  return c;
}
