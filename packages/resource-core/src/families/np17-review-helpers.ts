/**
 * Shared pieces for the NP17.01 to NP17.06 families (Year 10 review of NP12 and NP15). The school method is a ratio
 * table, two columns headed with the units (printed upright: m/s, km/h, g/cm³, N/m², £), the time (or volume, or area)
 * scaled to 1 first, the multiplier or divisor beside the arrow. A heading or cell written "[x]" is hidden: blank on the
 * pupil copy, in the answer colour on the answers copy. No ratio table here ever divides or multiplies by 1.
 */
import type { Card } from "../schema";
import type { QuestionFamily } from "../engine/family";
import { frac, mul, type Fraction } from "../engine/fraction";
import { decimalText, unitRatio } from "./np17-compound";
import { num, text } from "./gm8-helpers";

type Item = Card["items"][number];
export const NB = " ";

const UNIT = "m\\/s|m\\/min|km\\/h|g\\/cm³|kg\\/m³|N\\/m²|N|m²|cm²|cm³|kg|km|cm|ml|m|g|litres?|hours?|minutes|seconds|days|people|parts|pence|p";
const UNIT_RE = new RegExp(`(\\d) (${UNIT})(?![\\w/²³])`, "g");
/** Keeps a number with its unit ("54 km/h", "20 cm³", "1.5 hours") and a ratio's parts together ("3 : 4"). */
export const keep = (s: string) => s.replace(UNIT_RE, `$1${NB}$2`).replace(/(\d) : (?=\d)/g, `$1${NB}:${NB}`).replace(/ = /g, `${NB}=${NB}`);
export const t = (s: string): Item => text(keep(s));

/** True when the fraction is a decimal with at most `dp` places. */
export const isShort = (f: Fraction, dp: number) => f.d !== 0 && mul(f, frac(10 ** dp)).d === 1;
/** An exact short decimal as text for a table cell ("2.7", "54000"). */
export const cell = (f: Fraction) => decimalText(f);
/** An exact short decimal as card text, thousands grouped from five digits ("54 000", "2.7"). */
export const dec = (f: Fraction) => {
  const s = decimalText(f);
  const [w, d] = s.split(".");
  return d ? `${num(Number(w))}.${d}` : num(Number(w));
};
/** A hidden cell or heading. */
export const h = (x: string) => `[${x}]`;

/**
 * The step beside an arrow from a row with `from` to a row with `to` in the first column: "× 3", "÷ 2.5", or, for a
 * divisor below 1 that is a unit fraction (0.5, 0.25), "× 2" as the NP17 booklets write it.
 */
export function step(from: Fraction, to: Fraction): string {
  const m = mul(to, frac(from.d, from.n));
  if (m.n === m.d) throw new Error("A ratio table never multiplies or divides by 1.");
  const inv = frac(m.d, m.n);
  const toOne = to.n === 1 && to.d === 1, fromOne = from.n === 1 && from.d === 1;
  if (m.d === 1) return `× ${dec(m)}`;
  if (inv.d === 1) return `÷ ${dec(inv)}`;
  if (toOne) return `÷ ${dec(from)}`;
  if (fromOne && isShort(m, 3)) return `× ${dec(m)}`;
  if (m.n < m.d && isShort(inv, 2)) return `÷ ${dec(inv)}`;
  if (isShort(m, 2)) return `× ${dec(m)}`;
  if (isShort(inv, 2)) return `÷ ${dec(inv)}`;
  throw new Error(`The step ${m.n}/${m.d} is not a short decimal.`);
}

/** A unit-headed ratio table (upright headings). */
export const table = (columns: readonly string[], rows: readonly string[][], steps: readonly string[], answerOnly = false) => unitRatio(columns, rows, steps, answerOnly);

/** Money from pence: "£5.44", "£54", "45p" (below £1 when `pence` is allowed). */
export function money(pence: number, small = false): string {
  if (!Number.isInteger(pence)) throw new Error(`Money must be whole pence, not ${pence}.`);
  if (small && pence < 100) return `${pence}p`;
  return pence % 100 ? `£${Math.floor(pence / 100)}.${String(pence % 100).padStart(2, "0")}` : `£${num(pence / 100)}`;
}
/** A price as a shelf label prints it: "45p", "£3.00", "£2.40". */
export function price(pence: number): string {
  if (pence < 100) return `${pence}p`;
  return `£${Math.floor(pence / 100)}.${String(pence % 100).padStart(2, "0")}`;
}

/** Minutes after midnight as a 24-hour clock time, "09:05". */
export const clock = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** A graph tool diagram from its spec. */
export const graph = (spec: unknown): Item => ({ type: "diagram", diagram: { tool: "graph", spec } }) as unknown as Item;
/** A graph axis from 0 with `squares` 1 cm squares of `per` units each. */
export const axis = (squares: number, per: number, title: string, above = false) => ({ negativeSquares: 0, positiveSquares: squares, unitsPerSquare: per, title, ...(above ? { titleAbove: true } : {}) });

/**
 * Help that fades through a run (booklet rule B12): "full" prints the table with its headings, the numbers given and
 * the steps; "headings" prints only the headings (the pupil writes every number and step in); "none" leaves blank
 * paper of the table's size (the pupil draws their own table) and the whole table prints on the answers copy only.
 * Asked for through the template, `{ "title": "", "items": [], "help": "headings" }` (engine.py `template=`), so the
 * values, key and answer of a seed never change; without it a card is "full", as before.
 */
export type Help = "full" | "headings" | "none";
export function helpOf(template?: Card): Help {
  const help = (template as { help?: unknown } | undefined)?.help ?? "full";
  if (help !== "full" && help !== "headings" && help !== "none") throw new Error(`help is "full", "headings" or "none", not ${JSON.stringify(help)}.`);
  return help;
}
const hide = (x: string) => (x === "" || (x.startsWith("[") && x.endsWith("]")) ? x : `[${x}]`);
/** The card with every ratio table faded to the help asked for. */
export function fadeCard(c: Card, help: Help): Card {
  if (help === "full") return c;
  const items = c.items.map((item) => {
    const d = item as unknown as { type: string; diagram?: { tool: string; spec: { headings?: { hidden?: boolean }[]; table: string[][]; steps?: string[]; answerOnly?: boolean } } };
    if (d.type !== "diagram" || d.diagram?.tool !== "ratio-table") return item;
    const spec = structuredClone(d.diagram.spec);
    if (help === "none") spec.answerOnly = true;
    else {
      for (const hd of spec.headings ?? []) delete hd.hidden;
      spec.table = spec.table.map((row) => row.map(hide));
      spec.steps = (spec.steps ?? []).map(hide);
    }
    return { ...d, diagram: { ...d.diagram, spec } } as unknown as typeof item;
  });
  return { ...c, items };
}
/**
 * The starter form: every ratio table with narrow columns (the ratio table tool's `narrow`), and a card's one answer
 * line without its "Average speed =" words, as an exam prints it (a dotted line and its unit), so the line keeps its
 * full 18 mm writing room in a narrow slot. Type and writing room keep their size.
 */
export function narrowTables(c: Card): Card {
  const lines = c.items.filter((i) => i.type === "answerLine");
  const items = c.items.map((item) => {
    if (item.type === "answerLine" && lines.length === 1 && / =$/.test(item.prefix ?? "")) return { ...item, prefix: "" };
    const d = item as unknown as { type: string; diagram?: { tool: string; spec: Record<string, unknown> } };
    if (d.type !== "diagram" || d.diagram?.tool !== "ratio-table") return item;
    return { ...d, diagram: { ...d.diagram, spec: { ...d.diagram.spec, narrow: true } } } as unknown as typeof item;
  });
  return { ...c, items };
}
/** A family that ignores `help` but has ratio tables: its starter form draws them with narrow columns. */
export function withNarrowStarter<V>(family: QuestionFamily<V>): QuestionFamily<V> {
  return { ...family, starterForm: true, card: (values, template, level) => ((template as { starter?: unknown } | undefined)?.starter ? narrowTables(family.card(values, template, level)) : family.card(values, template, level)) };
}
/**
 * A family whose cards follow the template's `help` (full, headings or none). Its starter form (template
 * `starter`, Tim 14 Dec 2026) draws its ratio tables with narrow columns, so they fit a tall double starter slot.
 */
export function withHelp<V>(family: QuestionFamily<V>, starter = true): QuestionFamily<V> {
  return {
    ...family,
    ...(starter ? { starterForm: true as const } : {}),
    checkTemplate: (template) => void helpOf(template),
    card: (values, template, level) => {
      const c = fadeCard(family.card(values, template, level), helpOf(template));
      return starter && (template as { starter?: unknown } | undefined)?.starter ? narrowTables(c) : c;
    },
  };
}
