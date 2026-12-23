/**
 * Type the maths for function machines (campaign change 4, Dec 2026): the teacher types a machine the way it is
 * written on the board, "7 → ×4 → +3 → ?", and the boxes are drawn as they type. This only reads structure: the
 * start, the operations, any value written between boxes and the end. It never works anything out; "?" (or nothing)
 * is a blank for pupils, and Work the machines out stays a separate button.
 */
import { matchPrior } from "../editor-kit/matchPrior";
import { MAX_MACHINES, MAX_STEPS, MAX_TEXT, opLabel, readOp, validate, value, values, type Envelope, type Machine, type Value } from "../../packages/function-machine-core/src";

export interface ReadMachine {
  start: string;
  steps: { op: string; out: string | null }[];
  end: string;
}
export interface Reading {
  machines: ReadMachine[];
  /** What was read, for the chips under the field. */
  chips: { key: string; text: string; ok: boolean }[];
  /** A teacher-worded reason the text cannot be drawn, or undefined. */
  error?: string;
}

const BLANK = /^(\?|_+|…|\.\.\.|blank)$/i;
const blankOf = (t: string) => (BLANK.test(t) ? "" : t);
const SEPARATOR = /\s*(?:→|->|=>|⟶|➝)\s*/;

/** Reads the typed machines: one per line or separated by ";". */
export function readMachines(text: string): Reading {
  const chips: Reading["chips"] = [];
  const lines = text
    .split(/[\n;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { machines: [], chips, error: "Type a machine such as 7 → ×4 → +3 → ?" };
  if (lines.length > MAX_MACHINES) return { machines: [], chips, error: `Type up to ${MAX_MACHINES} machines, one on each line.` };
  const machines: ReadMachine[] = [];
  for (const [li, line] of lines.entries()) {
    const name = lines.length > 1 ? `Machine ${li + 1}: ` : "";
    const tokens = line.split(SEPARATOR).map((t) => t.trim());
    if (tokens.length < 3 || tokens.some((t, i) => !t && i > 0 && i < tokens.length - 1))
      return { machines, chips, error: `${name}type the start, at least one box and the end, with arrows between: 7 → ×4 → +3 → ?` };
    const start = blankOf(tokens[0]),
      end = blankOf(tokens.at(-1)!);
    const steps: ReadMachine["steps"] = [];
    const middle = tokens.slice(1, -1);
    for (const [k, raw] of middle.entries()) {
      const t = blankOf(raw);
      const isOp = !t || !!readOp(t);
      // A value between two boxes: not an operation, after a box and before another box.
      if (!isOp) {
        const last = steps.at(-1);
        const nextIsOp = k + 1 < middle.length && (!blankOf(middle[k + 1]) || !!readOp(blankOf(middle[k + 1])));
        if (!last || last.out !== null || !nextIsOp)
          return { machines, chips, error: `${name}"${raw}" is not an operation. Type one such as × 3, + 2, − 5 or ÷ 4.` };
        last.out = t;
        continue;
      }
      // "?" between two values reads as a box left blank.
      steps.push({ op: t, out: null });
    }
    if (!steps.length) return { machines, chips, error: `${name}type at least one box, such as × 3.` };
    if (steps.length > MAX_STEPS) return { machines, chips, error: `${name}use at most ${MAX_STEPS} boxes.` };
    const long = [start, end, ...steps.flatMap((s) => [s.op, s.out ?? ""])].find((t) => t.length > MAX_TEXT);
    if (long) return { machines, chips, error: `"${long}" is too long: use at most ${MAX_TEXT} characters in each box.` };
    machines.push({ start, steps, end });
    const where = lines.length > 1 ? `${li + 1}` : "";
    chips.push({ key: where ? `M${where}` : "In", text: start || "blank for pupils", ok: true });
    for (const s of steps) {
      chips.push({ key: "Box", text: s.op ? opLabel(s.op) : "blank for pupils", ok: true });
      if (s.out !== null) chips.push({ key: "Then", text: s.out || "blank for pupils", ok: true });
    }
    chips.push({ key: "Out", text: end || "blank for pupils", ok: true });
  }
  return { machines, chips };
}

/** The diagram as the teacher would type it (hidden answers are written: the field is teacher-only). */
export function machinesText(e: Envelope): string {
  return e.document.machines
    .map((m) => {
      const parts = [m.start.text || "?"];
      for (const s of m.steps) {
        parts.push(s.op.text || "?");
        if (s.out) parts.push(s.out.text || "?");
      }
      parts.push(m.end.text || "?");
      return parts.join(" → ");
    })
    .join("\n");
}

/** A machine's values in reading order: start, each operation and the value after it, end. */
const flat = (m: Machine): Value[] => [m.start, ...m.steps.flatMap((s) => (s.out ? [s.op, s.out] : [s.op])), m.end];
const flatRead = (r: ReadMachine): string[] => [r.start, ...r.steps.flatMap((s) => (s.out === null ? [s.op] : [s.op, s.out])), r.end];

/**
 * Draws a reading over the diagram. Each item keeps what pupils see from `before` (the diagram when typing began):
 * machines and items are matched by text first, then by position (see matchPrior), so a pupil space stays a pupil
 * space wherever its text lands, and inserting or deleting a step or a machine does not move states onto other
 * items. An item emptied becomes a blank. Settings (box shape, lines, direction) are kept.
 */
export function drawMachines(current: Envelope, reading: Reading, before: Envelope = current): Envelope {
  if (reading.error || !reading.machines.length) throw Error(reading.error ?? "Type a machine such as 7 → ×4 → +3 → ?");
  const n = structuredClone(current);
  const old = before.document.machines;
  const keep = (was: Value | null | undefined, text: string): Value => {
    if (!was || !text) return value(text, was && !text && was.show === "omit" ? "omit" : "show");
    return value(text, was.show);
  };
  const lineOf = (m: Machine) => flat(m).map((v) => v.text).join("→");
  const priors = matchPrior(
    old,
    reading.machines.map((r) => flatRead(r).join("→")),
    lineOf,
    (m, line) => {
      const texts = new Set(flat(m).map((v) => v.text).filter(Boolean));
      return line.split("→").filter((t) => t && texts.has(t)).length;
    },
  );
  const ids = new Set(old.map((m) => m.id));
  n.document.machines = reading.machines.map((r, i): Machine => {
    const prior = priors[i];
    const id = prior?.id ?? uniqueId(i, ids);
    ids.add(id);
    const texts = flatRead(r);
    const was = prior ? matchPrior(flat(prior), texts, (v) => v.text) : texts.map(() => undefined);
    let k = 0;
    const next = () => keep(was[k], texts[k++]);
    const start = next();
    const steps = r.steps.map((s) => {
      const op = next();
      return { op, out: s.out === null ? null : next() };
    });
    return {
      id,
      direction: prior?.direction ?? "right",
      start,
      steps,
      end: next(),
    };
  });
  return validate(n);
}
function uniqueId(i: number, ids: Set<string>) {
  let k = i + 1;
  while (ids.has(`m${k}`)) k++;
  return `m${k}`;
}

/** How many items a reading would leave for pupils as blanks (for the summary line). */
export const blanksOf = (e: Envelope) => e.document.machines.reduce((n, m) => n + values(m).filter((v) => !v.text).length, 0);
