/** Small shared pieces for the GM8 families: plain card items and number text in the booklet's style. */
import type { Card } from "../schema";

type Item = Card["items"][number];
const NB = "\u00a0";

/** 25000 -> "25 000" (a non-breaking space between thousands, as on exam papers), 2.5 -> "2.5". */
export function num(n: number): string {
  const [whole, dec] = String(n).split(".");
  const grouped = whole.length > 4 ? whole.replace(/\B(?=(\d{3})+(?!\d))/g, NB) : whole;
  return dec ? `${grouped}.${dec}` : grouped;
}
/** Joins the last two words with a non-breaking space, so a line never ends on one short word alone. */
export const tidy = (s: string) => s.replace(/ (\S+)$/, `${NB}$1`);
export const text = (t: string): Item => ({ type: "text", text: tidy(t) }) as Item;
export const working = (heightMm: number): Item => ({ type: "space", kind: "working", heightMm }) as Item;
export const answerLine = (answer: string, suffix = "", prefix = ""): Item => ({ type: "answerLine", prefix, suffix, answer, inline: true }) as Item;
export const card = (items: Item[]): Card => ({ title: "", items }) as Card;
export const diagram = (tool: string, spec: unknown): Item => ({ type: "diagram", diagram: { tool, spec } }) as unknown as Item;
/** 70 -> "070": a three-figure bearing without its degree sign. */
export const threeFigure = (b: number) => String(((Math.round(b) % 360) + 360) % 360).padStart(3, "0");
