/**
 * Tally marks for a table cell (`tally: true`, Year 7 SP1.07 frequency tables): the count saved in
 * the cell's text prints as Edexcel's five-bar gates. Each gate is four upright strokes with a
 * fifth stroke across them, from bottom left to top right; gates are separated by a gap, then the
 * strokes left over. Every measure is in proportion to the table's text size, so a tally prints at
 * the size a pupil writes beside the table's numbers. Nothing is shrunk to fit: the table reports a
 * tally its column is too narrow for.
 */
import { n } from "./text";

/** The largest count a tally cell holds: eight gates. */
export const TALLY_MAX = 40;

/** The count a tally cell holds, or null when its text is not a whole number from 0 to TALLY_MAX. */
export function tallyCount(text: string): number | null {
  const t = text.trim();
  if (!/^\d{1,3}$/.test(t)) return null;
  const v = Number(t);
  return v <= TALLY_MAX ? v : null;
}

/** Why a tally cell's text cannot be saved, or null. A blank cell may leave its text empty. */
export function tallyIssue(text: string, state: "supplied" | "blank" | "hidden"): string | null {
  if (state === "blank" && !text.trim()) return null;
  if (tallyCount(text) !== null) return null;
  if (!text.trim()) return `Type the tally count first: a ${state === "hidden" ? "hidden" : "given"} tally cell holds its count as a whole number from 0 to ${TALLY_MAX}, such as 7.`;
  return `A tally cell holds its count as a whole number from 0 to ${TALLY_MAX}, such as 7${state === "blank" ? ", or nothing" : ""}; "${text}" is not one.`;
}

/** Gates of five and the strokes left over: 12 is two gates and 2 strokes. */
export const tallyGroups = (count: number) => ({ gates: Math.floor(count / 5), strokes: count % 5 });

/** Stroke geometry for a text size (mm). */
export function tallyMetrics(size: number) {
  return {
    /** Height of an upright stroke. */
    height: size * 0.95,
    /** Distance between neighbouring upright strokes. */
    pitch: size * 0.27,
    /** Extra distance between the last stroke of a gate and the next stroke. */
    gap: size * 0.3,
    /** How far the crossing stroke runs past the outer uprights, each side. */
    overhang: size * 0.13,
    /** Line width, as heavy as the table's text. */
    stroke: size * 0.075,
  };
}

/** The x of each upright stroke and each gate's crossing stroke, from the tally's left edge. */
function layout(count: number, size: number) {
  const m = tallyMetrics(size);
  const { gates, strokes } = tallyGroups(Math.max(0, Math.min(TALLY_MAX, Math.floor(count))));
  const uprights: number[] = [];
  const crossings: [number, number][] = [];
  let x = m.overhang + m.stroke / 2;
  for (let g = 0; g < gates; g++) {
    const first = x;
    for (let k = 0; k < 4; k++) uprights.push(x + k * m.pitch);
    crossings.push([first - m.overhang, first + 3 * m.pitch + m.overhang]);
    x = first + 3 * m.pitch + m.pitch + m.gap;
  }
  for (let k = 0; k < strokes; k++) uprights.push(x + k * m.pitch);
  const right = Math.max(0, ...uprights.map((u) => u + m.stroke / 2), ...crossings.map(([, b]) => b + m.stroke / 2));
  return { m, uprights, crossings, width: uprights.length ? right : 0 };
}

/** The printed width (mm) of a tally of `count` at text size `size`; 0 for no strokes. */
export const tallyWidth = (count: number, size: number) => layout(count, size).width;
/** The fewest strokes of room a tally column keeps when pupils draw in it. */
export const TALLY_ROOM = 25;
/**
 * The room (mm) a table column keeps for its tallies. A column where pupils draw tallies (any blank
 * or hidden tally cell) keeps room for at least TALLY_ROOM strokes, so the marks they draw by hand
 * fit; a hidden cell's printed answer marks sit inside that room on the answers copy. A column of
 * given tallies only keeps the widest one's marks. Either way it is never narrower than its widest
 * count. 0 when the column has no tally cell.
 */
export function tallyColumnRoom(cells: readonly ({ text: string; tally?: true; state?: string } | undefined)[], size: number): number {
  const tallies = cells.filter((c) => c?.tally);
  if (!tallies.length) return 0;
  const counts = tallies.map((c) => tallyCount(c!.text)).filter((v): v is number => v !== null);
  const drawn = tallies.some((c) => c!.state === "blank" || c!.state === "hidden");
  return Math.max(drawn || !counts.length ? tallyWidth(TALLY_ROOM, size) : 0, ...counts.map((v) => tallyWidth(v, size)));
}
/** The printed height (mm) of a tally at text size `size`. */
export const tallyHeight = (size: number) => tallyMetrics(size).height;

/**
 * The tally as SVG, its top-left corner at (x, y), in `colour`. It carries its count as an
 * accessible label (never as text, so text checks read only what is written).
 */
export function tallySvg(count: number, size: number, colour: string, x = 0, y = 0): string {
  const { m, uprights, crossings } = layout(count, size);
  if (!uprights.length) return "";
  const top = y,
    foot = y + m.height;
  const d = [
    ...uprights.map((u) => `M${n(x + u)},${n(top)}V${n(foot)}`),
    // The crossing stroke rises from bottom left to top right, inside the uprights' height.
    ...crossings.map(([a, b]) => `M${n(x + a)},${n(foot - m.height * 0.18)}L${n(x + b)},${n(top + m.height * 0.18)}`),
  ].join("");
  return `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${n(m.stroke)}" stroke-linecap="round" role="img" aria-label="Tally ${count}"/>`;
}

/** A tally on its own, as a complete SVG at its printed size: Word's inline picture of the marks. */
export function tallyPicture(count: number, size: number, colour: string): { svg: string; widthMm: number; heightMm: number } {
  const widthMm = Math.max(0.5, tallyWidth(count, size));
  const heightMm = tallyHeight(size);
  // A little room for the round line caps above and below.
  const pad = tallyMetrics(size).stroke / 2;
  const h = heightMm + 2 * pad;
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${n(widthMm)}mm" height="${n(h)}mm" viewBox="0 0 ${n(widthMm)} ${n(h)}" role="img" aria-label="Tally ${count}">${tallySvg(count, size, colour, 0, pad)}</svg>`,
    widthMm,
    heightMm: h,
  };
}
