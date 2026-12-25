// When Start goes full screen (owner, 2026-12-24): in Safari, clicking Allow for the camera left the booth in two
// windows, a new full-screen one and the old one, both running, because Safari was going full screen while it asked
// for the camera. So Start goes full screen at once only when the camera needs no asking (state: the camera
// permission, "granted" / "prompt" / "denied", or undefined when the browser can't say). Otherwise the camera is
// asked first, full screen is tried once it is on, and a Full screen button offers it if the browser refuses.
export const fullscreenFirst = (state) => state === undefined || state === "granted";
