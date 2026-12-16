/** How the Model board lays out its two cards (ModelBoard.tsx). */

/** What a card's head, foot, padding and border take round its drawing, side by side and one above the other (in
 *  rows the head and foot share one line). Only used to choose the layout, so near enough is fine. */
const CHROME = { side: 30, columns: 124, rows: 76 }, GAP = 14;
/**
 * Side by side or one above the other (Tim, 15 Dec 2026): a worked example as wide as the page shrank to a strip in
 * half the board. One above the other, each card is as tall as its drawing needs, so both drawings show at one scale,
 * as on the page. The board takes whichever layout shows the smaller drawing bigger, and only switches to rows when
 * that wins clearly, so it never flips back and forth. The Working paper fits any shape, so it stays side by side.
 * Returns the rows' heights as grid fractions, or null for side by side.
 */
export function chooseRows(room: { width: number; height: number }, pictures: ({ width: number; height: number } | null)[]): string | null {
  if (pictures.length !== 2 || room.width <= 0 || room.height <= 0) return null;
  const [a, b] = pictures;
  if (!a || !b) return null;
  const columnWidth = (room.width - GAP) / 2 - CHROME.side, columnHeight = room.height - CHROME.columns;
  const columns = Math.min(...[a, b].map((p) => Math.min(columnWidth / p.width, columnHeight / p.height)));
  const rows = Math.min((room.width - CHROME.side) / Math.max(a.width, b.width), (room.height - GAP - 2 * CHROME.rows) / (a.height + b.height));
  if (!(rows > columns * 1.1)) return null;
  const share = (p: { height: number }) => Math.round(p.height * rows + CHROME.rows);
  return `minmax(0, ${share(a)}fr) minmax(0, ${share(b)}fr)`;
}
