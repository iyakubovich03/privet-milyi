// Where a small menu goes when a button opens it: centred just above the button, with its arrow on the button's
// middle; kept on the page near an edge; below the button when there's no room above. Page coordinates.
export function placeAbove(button, menu, page, gap = 12, margin = 8) {
  const mid = button.left + button.width / 2;
  const left = Math.round(Math.max(margin, Math.min(page.w - menu.w - margin, mid - menu.w / 2)));
  const arrowX = Math.round(Math.max(20, Math.min(menu.w - 20, mid - left)));
  const above = button.top - gap - menu.h, below = above < margin;
  return { left, top: Math.round(below ? button.top + button.height + gap : above), arrowX, below };
}
