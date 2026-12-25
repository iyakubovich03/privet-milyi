// Hand and face tracking: Google MediaPipe, running in this browser. Frames never leave the device.
// The bundle is imported when Start is pressed, not with the page: if the download fails, Start reports it
// ("Couldn't load the face and hand tracking…") instead of the page never starting.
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

export async function loadTrackers() {
  const { FilesetResolver, HandLandmarker, FaceLandmarker } = await import(BUNDLE);
  const files = await FilesetResolver.forVisionTasks(WASM);
  const [hands, far, face] = await Promise.all([
    make(HandLandmarker, files, { baseOptions: { modelAssetPath: HAND_MODEL }, runningMode: "VIDEO", numHands: 2,
      minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.5 }),
    // the zoomed search for a far-away hand (farsearch.js): a still image each frame, from a moving window,
    // with a lower bar since a far hand is small and soft
    make(HandLandmarker, files, { baseOptions: { modelAssetPath: HAND_MODEL }, runningMode: "IMAGE", numHands: 2,
      minHandDetectionConfidence: 0.35, minHandPresenceConfidence: 0.35 }),
    make(FaceLandmarker, files, { baseOptions: { modelAssetPath: FACE_MODEL }, runningMode: "VIDEO", numFaces: 1 }),
  ]);
  return { hands, far, face };
}
