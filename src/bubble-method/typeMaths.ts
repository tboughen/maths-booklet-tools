/**
 * Type the maths for the bubble method (campaign change 4, Dec 2026): the teacher types the question line the way
 * it is written, "5x − 4 = 21" or "2x + 1 ≥ 9", and the first line is drawn as they type. Only the two sides and the
 * sign are read. Nothing is solved: the bubbles and the lines under it are left as they were.
 */
import { matchPrior } from "../editor-kit/matchPrior";
import { MAX_SIDE, RELATIONS, validate, type Envelope, type Relation } from "../../packages/bubble-method-core/src";

export interface Reading {
  lhs: string;
  rel: Relation;
  rhs: string;
  error?: string;
}

const SIGNS: [RegExp, Relation][] = [
  [/<=|≤|=</, "≤"],
  [/>=|≥|=>/, "≥"],
  [/</, "<"],
  [/>/, ">"],
  [/=/, "="],
];

/** Reads "5x − 4 = 21" into its sides and sign. */
export function readQuestion(text: string): Reading {
  const t = text.trim();
  const empty = { lhs: "", rel: "=" as Relation, rhs: "" };
  if (!t) return { ...empty, error: "Type an equation such as 5x − 4 = 21." };
  for (const [pattern, rel] of SIGNS) {
    const m = t.match(pattern);
    if (!m || m.index === undefined) continue;
    const lhs = t.slice(0, m.index).trim(),
      rhs = t.slice(m.index + m[0].length).trim();
    if (/[=<>≤≥]/.test(rhs) || /[=<>≤≥]/.test(lhs)) return { ...empty, error: "Type one equals sign or inequality sign, with a side on each side of it." };
    if (!lhs || !rhs) return { lhs, rel, rhs, error: `Type something on both sides of the ${rel} sign.` };
    const long = [lhs, rhs].find((s) => s.length > MAX_SIDE);
    if (long) return { lhs, rel, rhs, error: `Each side can be at most ${MAX_SIDE} characters long.` };
    return { lhs, rel, rhs };
  }
  return { ...empty, lhs: t, error: "Type the sign too: =, <, >, ≤ (<=) or ≥ (>=)." };
}

/** The question line as typed text. */
export const questionText = (e: Envelope) => {
  const f = e.document.first;
  return f.lhs.text || f.rhs.text ? `${f.lhs.text} ${f.rel} ${f.rhs.text}`.trim() : "";
};

/**
 * Draws the question line. Each side keeps what pupils see from `before` (the diagram when typing began), so a side
 * left as a pupil space stays one; a side emptied is a plain blank. Blank lines under it that had the old sign take
 * the new one; nothing else changes.
 */
export function drawQuestion(current: Envelope, reading: Reading, before: Envelope = current): Envelope {
  if (reading.error) throw Error(reading.error);
  if (!RELATIONS.includes(reading.rel)) throw Error("Use =, <, >, ≤ or ≥.");
  const n = structuredClone(current),
    was = before.document.first;
  const oldRel = n.document.first.rel;
  // Sides follow their text first (10 = x + 3 typed over x + 3 = 10 keeps each side's state), then their place.
  type Side = typeof was.lhs;
  const [l, r] = matchPrior([was.lhs, was.rhs], [reading.lhs, reading.rhs], (v) => v.text);
  const keep = (text: string, prior: Side | undefined): Side => ({
    text,
    show: !prior ? "show" : text ? prior.show : prior.show === "omit" ? "omit" : "show",
  });
  n.document.first = { lhs: keep(reading.lhs, l), rel: reading.rel, rhs: keep(reading.rhs, r) };
  for (const s of n.document.steps) if (!s.line.lhs.text && !s.line.rhs.text && s.line.rel === oldRel) s.line.rel = reading.rel;
  return validate(n);
}

/** Steps whose bubbles and line are all empty. */
export const emptySteps = (e: Envelope) =>
  e.document.steps.filter((s) => !s.left.op.text && !s.right.op.text && !s.line.lhs.text && !s.line.rhs.text).length;
