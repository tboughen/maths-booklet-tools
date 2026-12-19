/**
 * Shared pieces for the NP5 families (Year 7, Proportional reasoning, taught from 9 February 2027). School methods
 * (scheme NP5): a ratio table (two columns with headings, each row scaled from another with the multiplier or divisor
 * beside the arrow) for simplifying, direct proportion, multipliers and recipes; a bar model ("one bar per share, equal
 * boxes; work out one box first") for dividing in a ratio and for a ratio with one known value.
 *
 * Card form. Every NP5 family makes a one-question card:
 *   [question items, then by `help`: a ratio table, a bar model or labelled help lines, working space, answer line(s)]
 * Template options (the values, key and answer of a seed never change with any of them):
 * - `help`: "full" (the default: the ratio table with its headings, the numbers given and the steps hidden; or the bar
 *   model with one bar per share, every box blank; or the labelled help lines, their answers hidden), "frame" (the
 *   table's headings only; or one line saying what to draw or find first), "none" (blank paper of the table's size, the
 *   table on the answers copy only; or working space).
 * - `starter: true` (a silent-starter slot): the question and its answer line(s): no working space, table, bar model
 *   or help (a Year 7 starter slot is short; the answer line's own writing room is kept).
 * Help never fills in an answer: every number the pupil works out is a hidden cell or a hidden answer.
 */
import type { Card } from "../schema";
import { helpOf, starterOf } from "./a4-helpers";
import { card, working } from "./gm8-helpers";
import { fadeCard } from "./np17-review-helpers";
import { pounds, table as tableOf, type Item, type Parts } from "./np15-helpers";

export { helpOf, starterOf };
export {
  cap, cell, checkTemplate, choice, dec, F, gcd, givenTable, h, isShort, line, NB, PEOPLE, pounds, ratio, ratioAnswer, step, sum, t, table, text, working, card,
  type Item,
} from "./np15-helpers";

/**
 * The card for a question at the template's help (see the file comment). A bar model is drawn only at full help.
 * `first`: full-help lines that come before the ratio table, under the question (a unit change the table needs).
 * A bar model too long for a half-width column at 10 mm a box makes the card full width (`wide`).
 */
export function np5Card(template: Card | undefined, p: Parts & { bar?: Item; first?: Item[] }): Card {
  if (starterOf(template)) return card([...p.ask, ...p.answers]);
  const help = helpOf(template);
  const items: Item[] = [...p.ask];
  if (p.table) {
    if (help === "full") items.push(...(p.first ?? []));
    items.push(working(p.work ?? 8));
    items.push(fadeCard(card([p.table]), help === "frame" ? "headings" : help).items[0], ...(help === "full" ? (p.lines ?? []) : []));
  } else if (help === "full") items.push(...(p.bar ? [p.bar] : []), ...(p.lines ?? []), working(p.work ?? 10));
  else if (help === "frame") items.push(...(p.frame ?? []), working(p.bar ? 24 : p.lines?.length ? 14 : 16));
  else items.push(working(p.bar ? 30 : p.lines?.length ? 18 : 16));
  items.push(...p.answers);
  return help === "full" && p.bar && barIsWide(p.bar) ? { ...card(items), wide: true } : card(items);
}

/** A ratio table whose £ column prints decimals to 2 places (4.80) and whole pounds whole (the tool's `twoPlaces`). */
export function moneyTable(columns: readonly string[], rows: readonly string[][], steps: readonly string[]): Item {
  const item = tableOf(columns, rows, steps) as unknown as { diagram: { spec: { headings: { text: string; twoPlaces?: boolean }[] } } };
  for (const heading of item.diagram.spec.headings) if (heading.text === "£") heading.twoPlaces = true;
  return item as unknown as Item;
}

/** Pence as money: "£4.80", "£54" (callers keep amounts at £1 or more). */
export const money = (pence: number) => `£${pounds(pence)}`;

/* ------------------------------------------------------------------------------------------------------------ */
/* Bar models                                                                                                   */
/* ------------------------------------------------------------------------------------------------------------ */

const label = (text: string, state: "value" | "blank" | "question" = "value") => ({ text, state });

/**
 * Bar widths (sign-off round 1, 19 Dec 2026: 5 mm boxes were too narrow to write in). Every box is at least 10 mm and
 * at most 12 mm wide. The name column, gutter and padding take at most 24 mm (measured for every name these families
 * use: "Scones" beside "Amir", 23.7 mm), so the bars have 65 mm of a half-width column's 89.3 mm. A widest bar that
 * cannot have 10 mm boxes in 65 mm (7 boxes or more) is drawn at 12 mm and its card is full width.
 */
const BAR_ROOM = { half: 65, unitMin: 10, unitMax: 12 } as const;
const unitFor = (widest: number) => {
  const half = Math.min(BAR_ROOM.unitMax, Math.floor(BAR_ROOM.half / widest));
  return half >= BAR_ROOM.unitMin ? half : BAR_ROOM.unitMax;
};
/** Whether a bar model from `shareBars` needs a full-width card. */
export function barIsWide(bar: Item): boolean {
  const spec = (bar as unknown as { diagram: { spec: { bars: { parts: unknown[] }[]; presentation: { unitMm: number } } } }).diagram.spec;
  return Math.max(...spec.bars.map((b) => b.parts.length)) * spec.presentation.unitMm > BAR_ROOM.half;
}

/**
 * A bar model as the school draws it for sharing: one bar per share, named, with as many equal blank boxes as its part
 * of the ratio, every bar on one shared unit width of 10 to 12 mm (see BAR_ROOM). `above` puts a brace over
 * a whole bar with a value ("35", "£24") or a question mark ("?"); null leaves the bar with no brace. `caption` is a
 * plain line under the model ("Total: £40"). Boxes stay blank: the pupil writes one part in each box.
 */
export function shareBars(names: readonly string[], parts: readonly number[], above: readonly (string | null)[] = [], caption?: string): Item {
  const unitMm = unitFor(Math.max(...parts));
  const bars = names.map((name, b) => ({
    id: `b${b + 1}`,
    name: label(name),
    offset: "0",
    parts: Array.from({ length: parts[b] }, (_, i) => ({ id: `b${b + 1}p${i + 1}`, weight: "1", labels: { inside: label("", "blank") }, fill: b % 2 ? "neutral" : "none" })),
  }));
  const annotations = above.flatMap((l, b) =>
    l === null || l === undefined ? [] : [{ id: `whole${b + 1}`, scope: { kind: "whole", barId: `b${b + 1}` }, label: l === "?" ? label("", "question") : label(l), decoration: "brace", placement: "above" }],
  );
  const captions = caption ? [{ id: "total", label: label(caption), alignment: "left", format: "plain" }] : [];
  return { type: "diagram", diagram: { tool: "bar-model", spec: { bars, annotations, captions, presentation: { unitMm, barHeightMm: 10 } } } } as unknown as Item;
}
