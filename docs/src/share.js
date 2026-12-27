// Share: the system share sheet (Web Share) with her video or her photo strip. On a Mac that is AirDrop, Messages, Mail and so on.
// Nothing is sent unless she picks a destination in the sheet.

// True only where this browser says it can share this very file (Safari can't share WebM, for example).
export function canShareFile(nav, file) {
  try { return !!nav?.canShare?.({ files: [file] }); } catch { return false; }
}

// What a Share button does with this file. "sheet": opens the share sheet, which on an iPhone or iPad can also save.
// "choice": opens a small menu, Save to Downloads or Send…, because the sheet on a Mac, Windows or Android may have no way to save.
// "save": this browser can't share the file, so the button saves it.
export function shareMode(nav, file) {
  if (!canShareFile(nav, file)) return "save";
  const ua = nav.userAgent ?? "", ipad = /Macintosh/.test(ua) && nav.maxTouchPoints > 1; // an iPad says it is a Mac
  return /iPhone|iPad|iPod/.test(ua) || ipad ? "sheet" : "choice";
}

// What the share menu says under Send…, where it is known: a Mac's share menu. An iPad says it is a Mac.
export function shareHint(nav) {
  return /Macintosh/.test(nav.userAgent ?? "") && !(nav.maxTouchPoints > 1) ? "AirDrop, Messages, Mail" : "";
}

export async function shareFile(nav, file, title) {
  try { await nav.share({ files: [file], title }); return "shared"; }
  catch (e) { return e?.name === "AbortError" ? "cancelled" : "failed"; }
}
