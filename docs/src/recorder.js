// Recording #out with the song: MP4 where the browser can (Safari, recent Chrome), otherwise WebM.
export const MIMES = ["video/mp4;codecs=avc1.42E01F,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
export const pickMime = (isSupported) => MIMES.find((m) => isSupported(m)) ?? "";
export const extFor = (mime) => (mime.startsWith("video/mp4") ? "mp4" : "webm");

export function createRecorder(canvas, audioStream, mime) {
  const stream = new MediaStream([...canvas.captureStream(30).getVideoTracks(), ...audioStream.getAudioTracks()]);
  let rec = null, chunks = [];
  const make = () => {
    const mine = (chunks = []);
    const r = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), videoBitsPerSecond: 6_000_000 });
    r.ondataavailable = (e) => { if (e.data.size) mine.push(e.data); };
    r.start(1000);
    return r;
  };
  const drop = () => { if (rec) { rec.ondataavailable = null; try { rec.stop(); } catch {} rec = null; } };
  return {
    start() { if (!rec) rec = make(); },
    restart() { drop(); rec = make(); },   // the waiting loop came round: start the video again
    stop() {
      return new Promise((resolve) => {
        if (!rec) return resolve(null);
        const r = rec, mine = chunks; rec = null;
        r.onstop = () => resolve(new Blob(mine, { type: r.mimeType || mime || "video/webm" }));
        r.stop();
      });
    },
    cancel: drop,
  };
}
