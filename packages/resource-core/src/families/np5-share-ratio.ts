/**
 * np5.08-share-ratio: NP5.08 Solve problems involving division in a ratio with two or more parts (Year 7, Proportional
 * reasoning). Edexcel asks it on almost every Foundation sitting (12 of 17, about 3 marks a sitting; GCSE topic value,
 * 29 Nov 2026): "Share £40 in the ratio 3 : 5", "Amir and Beth share some money in the ratio 3 : 5. Beth gets £12 more
 * than Amir." School method: the bar model, one part = total ÷ number of parts.
 *
 * Levels: 1 Two parts (a total shared) · 2 Three parts · 3 The difference given (find one share or the total).
 * Ratios are in their simplest form with different parts from 1 to 9. Money totals are whole pounds, things are
 * counted (sweets, stickers, marbles, cards), so every share is a whole number.
 *
 * Answer, two ways: one part from the total ÷ the parts added, times each part; and counting up a part at a time until
 * the parts make the total (or the gap).
 */
import type { Features, QuestionFamily } from "../engine/family";
import { NB, checkA4Template, gcd, line, money, num, oneQuestion, starterOf, text } from "./retrieval-helpers";

const NAMES = ["Amir", "Beth", "Chloe", "Dev", "Ella", "Femi", "Grace", "Harry", "Isla", "Jack", "Kiran", "Lily"] as const;
// [plural noun, the verb phrase "share ... sweets"]: things shared, counted in whole numbers.
const THINGS = ["sweets", "stickers", "marbles", "cards", "football cards", "beads"] as const;

export type ShareValues = {
  level: number;
  /** The ratio's parts, in the order the question names the people. */
  parts: number[];
  /** What one part is worth (pounds or things). */
  k: number;
  /** -1 for money, otherwise the index in THINGS. */
  thing: number;
  /** Indexes in NAMES of the people, in ratio order. */
  who: number[];
  /** Level 3: whose share is asked for (an index into parts), or -1 for the total. */
  ask: number;
};

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
const amount = (v: ShareValues, n: number) => (v.thing < 0 ? money(n * 100) : num(n));
// "ratio 9 : 5" stays on one line (P10: a ratio never starts a line alone).
const ratioText = (parts: readonly number[]) => parts.join(`${NB}:${NB}`);
const inRatio = (parts: readonly number[]) => `in the ratio${NB}${ratioText(parts)}`;
const names = (v: ShareValues) => v.who.map((i) => NAMES[i]);
const listed = (xs: readonly string[]) => (xs.length === 2 ? `${xs[0]} and ${xs[1]}` : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
/** Level 3's gap: how much more the bigger share is. */
const gapParts = (v: ShareValues) => Math.abs(v.parts[0] - v.parts[1]);

function ask(v: ShareValues): string {
  const ns = names(v), total = v.k * sum(v.parts);
  if (v.level < 3) {
    if (v.thing < 0) return `Share ${amount(v, total)} between ${listed(ns)} ${inRatio(v.parts)}.`;
    return `${listed(ns)} share ${num(total)} ${THINGS[v.thing]} ${inRatio(v.parts)}. How many does each get?`;
  }
  const [big, small] = v.parts[0] > v.parts[1] ? [ns[0], ns[1]] : [ns[1], ns[0]];
  const gap = amount(v, v.k * gapParts(v));
  const want = v.ask < 0 ? "Work out the total." : `Work out ${ns[v.ask]}'s share.`;
  if (v.thing < 0) return `${listed(ns)} share some money ${inRatio(v.parts)}. ${big} gets ${gap} more than ${small}. ${want}`;
  return `${listed(ns)} share some ${THINGS[v.thing]} ${inRatio(v.parts)}. ${big} gets ${gap} more than ${small}. ${want}`;
}

/** Method 1: one part = total ÷ parts (or gap ÷ the parts' difference), then each share. */
function sharesByDivision(v: ShareValues, total: number): number[] {
  return v.parts.map((p) => (total / sum(v.parts)) * p);
}
function answerOf(v: ShareValues, shares: number[], total: number): string {
  // Levels 1 and 2: each person's share by name, in the question's order (review 14 Dec 2026).
  if (v.level < 3) return shares.map((s, i) => `${NAMES[v.who[i]]}: ${amount(v, s)}`).join(", ");
  return amount(v, v.ask < 0 ? total : shares[v.ask]);
}

export const shareRatio: QuestionFamily<ShareValues> = {
  id: "np5.08-share-ratio",
  version: 1,
  objective: "NP5.08",
  title: "Share an amount in a ratio",
  starterForm: true,
  levels: [
    { level: 1, name: "Two parts", adds: "Share a total in a ratio a : b, such as £40 in the ratio 3 : 5." },
    { level: 2, name: "Three parts", adds: "Share a total in a ratio a : b : c, such as £90 in the ratio 2 : 3 : 4." },
    { level: 3, name: "The difference given", adds: "One share is so much more than the other: find one share or the total, such as Beth gets £12 more than Amir." },
  ],
  draw(r, level) {
    const n = level === 2 ? 3 : 2;
    const parts = Array.from({ length: n }, () => r.int(1, level === 2 ? 6 : 9));
    const thing = r.chance(0.55) ? -1 : r.int(0, THINGS.length - 1);
    const who = r.shuffle(NAMES.map((_, i) => i)).slice(0, n);
    const k = r.int(level === 3 ? 3 : 2, level === 3 ? 12 : 15);
    const ask = level === 3 ? r.int(-1, 1) : 0;
    return { level, parts, k, thing, who, ask };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const n = level === 2 ? 3 : 2;
    if (v.parts.length !== n || v.who.length !== n) out.push(`Level ${level} has ${n} parts.`);
    if (v.parts.some((p) => !Number.isInteger(p) || p < 1 || p > 9)) out.push("Parts are whole numbers from 1 to 9.");
    if (v.parts.reduce(gcd, 0) !== 1) out.push("The ratio is in its simplest form.");
    if (new Set(v.parts).size !== v.parts.length) out.push("The parts are all different.");
    if (new Set(v.who).size !== v.who.length) out.push("Different people.");
    if (sum(v.parts) > 15) out.push("At most 15 parts in all.");
    if (v.k < (level === 3 ? 3 : 2)) out.push("A part is worth at least 2 (3 at level 3).");
    const total = v.k * sum(v.parts);
    if (total > (v.thing < 0 ? 300 : 200)) out.push("Totals stay at £300 or 200 things or less.");
    if (level === 1 && total < 20) out.push("Level 1 totals are at least 20.");
    if (level === 3) {
      if (gapParts(v) === 0) out.push("Level 3 shares differ.");
      if (v.ask < -1 || v.ask > 1) out.push("Level 3 asks for one share or the total.");
    } else if (v.ask !== 0) out.push("Only level 3 asks for one share.");
    return out;
  },
  answer(v) {
    const total = v.k * sum(v.parts);
    if (v.level < 3) return answerOf(v, sharesByDivision(v, total), total);
    // From the gap: one part = gap ÷ the difference in parts.
    const part = (v.k * gapParts(v)) / gapParts(v);
    return answerOf(v, v.parts.map((p) => p * part), part * sum(v.parts));
  },
  check(v) {
    // Count up one part at a time until the parts make the total (or the gap): no division.
    const target = v.level < 3 ? v.k * sum(v.parts) : v.k * gapParts(v);
    const per = v.level < 3 ? sum(v.parts) : gapParts(v);
    let part = 0;
    for (let made = 0; made < target; made += per) part++;
    const shares = v.parts.map((p) => p * part);
    return answerOf(v, shares, sum(shares));
  },
  key: (v) => `${v.level}|${v.parts.join(":")}|${v.k}|${v.thing < 0 ? "£" : "n"}|${v.ask}`,
  features(v): Features {
    return { context: v.thing < 0 ? "money" : "things", parts: v.parts.length, ask: v.level < 3 ? "shares" : v.ask < 0 ? "total" : "one share", partSum: sum(v.parts) };
  },
  card(v, template) {
    const ns = names(v), total = v.k * sum(v.parts);
    const ans = shareRatio.answer(v);
    const partAsk = v.level < 3 ? `${amount(v, total)} ${inRatio(v.parts)}` : undefined;
    const answers = v.level < 3 ? v.parts.map((p, i) => ({ ...line(amount(v, p * v.k), "", `${ns[i]}:`), inline: true }) as ReturnType<typeof line>) : [line(ans, "", v.ask < 0 ? "Total:" : `${ns[v.ask]}:`)];
    // One labelled answer line a person, packed into rows as they fit (inline); the last is the card's last item.
    const q = oneQuestion(template, {
      ask: ask(v),
      part: partAsk,
      full: [
        line(String(v.level < 3 ? sum(v.parts) : gapParts(v)), "", v.level < 3 ? "Number of parts:" : "Difference in parts:"),
        line(amount(v, v.k), "", "One part:"),
      ],
      frame: [text(`Draw a bar for each of ${listed(ns)}.`)],
      answer: answers[answers.length - 1],
    });
    if (answers.length === 1) return q;
    // A starter slot is short: its labelled lines say what to find, so "How many does each get?" is left off (three
    // parts fit only a booklet card).
    const items = q.items.map((it, i) => (starterOf(template) && i === 0 ? text(ask(v).replace(" How many does each get?", "")) : it)) as typeof q.items;
    items.splice(items.length - 1, 0, ...answers.slice(0, -1));
    return { ...q, items };
  },
  checkTemplate: checkA4Template,
};

export const NP5_SHARE = [shareRatio] as unknown as QuestionFamily<never>[];
