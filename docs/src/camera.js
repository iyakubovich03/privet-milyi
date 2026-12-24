// What the booth asks the camera for: its own 4:3 picture (on a MacBook camera, the whole sensor), not a 16:9 cut
// of it, and no cropping by the browser to fit (resizeMode "none"). The frame then crops a little top and bottom,
// so more of the room shows. A camera without a 4:3 mode gives its nearest own mode, uncropped.
export const CAMERA = {
  width: { ideal: 1920 }, height: { ideal: 1440 }, aspectRatio: { ideal: 4 / 3 }, resizeMode: { ideal: "none" }, facingMode: "user",
};

// The Mac's own camera, by name. Other cameras can be present: an iPhone nearby (Continuity Camera, named after the
// phone), Desk View, a display's camera. Chrome picks one itself unless the person chose one, so it can pick the phone.
const OWN = /macbook|facetime|built-?in|imac/i;

// The camera to switch to (a deviceId), or null to keep the one given: the Mac's own camera, if there is one and the
// browser gave a different one. Without names (no permission yet) it changes nothing.
export function pickCamera(devices, currentLabel) {
  if (OWN.test(currentLabel ?? "")) return null;
  return devices.find((d) => d.kind === "videoinput" && OWN.test(d.label))?.deviceId ?? null;
}

// Opens the camera (asking as CAMERA says) and, if the browser picked another camera, the Mac's own one instead.
export async function openCamera(md) {
  const first = await md.getUserMedia({ video: CAMERA, audio: false });
  const id = pickCamera(await md.enumerateDevices(), first.getVideoTracks()[0]?.label);
  if (!id) return first;
  first.getTracks().forEach((t) => t.stop());
  return md.getUserMedia({ video: { ...CAMERA, deviceId: { exact: id } }, audio: false });
}
