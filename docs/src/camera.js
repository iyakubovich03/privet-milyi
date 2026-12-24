// What the booth asks the camera for: its own 4:3 picture (on a MacBook camera, the whole sensor), not a 16:9 cut
// of it, and no cropping by the browser to fit (resizeMode "none"). The frame then crops a little top and bottom,
// so more of the room shows. A camera without a 4:3 mode gives its nearest own mode, uncropped.
export const CAMERA = {
  width: { ideal: 1920 }, height: { ideal: 1440 }, aspectRatio: { ideal: 4 / 3 }, resizeMode: { ideal: "none" }, facingMode: "user",
};
