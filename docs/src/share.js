// Share: the system share sheet (Web Share) with her video. On a Mac that is AirDrop, Messages, Mail and so on.
// Nothing is sent unless she picks a destination in the sheet.

// True only where this browser says it can share this very file (Safari can't share WebM, for example).
export function canShareFile(nav, file) {
  try { return !!nav?.canShare?.({ files: [file] }); } catch { return false; }
}

export async function shareFile(nav, file, title) {
  try { await nav.share({ files: [file], title }); return "shared"; }
  catch (e) { return e?.name === "AbortError" ? "cancelled" : "failed"; }
}
