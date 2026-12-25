// A download started as the page opens, so it runs while she reads the start screen and answers the camera prompt,
// not after Start (owner, 2026-12-25: the loading took a while). get() gives the load under way, or starts it again
// if it failed (Start reports the failure, and pressing Start again retries). A failure nobody has asked for yet is
// kept quiet until someone does.
export function early(load) {
  let p;
  const begin = () => { p = load(); p.catch(() => {}); return p; };
  begin();
  return { get: () => p.catch(begin) };
}
