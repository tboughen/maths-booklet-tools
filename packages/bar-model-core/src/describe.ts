/**
 * "Type the maths" for bar models (campaign change 4, 22 Dec 2026). A teacher types the problem in
 * their own notation ("share £60 in the ratio 3:2", "3/8 of 48", "5 vs 3, difference 16",
 * "A : B = 2 : 7, B is 35", "3x + 5 = 26"). This reads it in the browser, with no AI, and returns
 * the STRUCTURE and LABELS only, plus chips saying how it was read. Nothing is worked out: part
 * values are found only by `workOut`, which the editor runs from an explicit teacher-only button and
 * saves as pupil spaces that keep the answer (never printed on the pupil copy).
 */
import * as legacy from "./index";
import { RENDERER_VERSION, validate, type Annotation, type Bar, type Envelope, type Part } from "./v3";

export type Chip = { name: string; value: string; assumed?: boolean };
export type Kind = "sharing" | "fraction" | "comparison" | "ratio-part" | "equation";
/** The answers an explicit "work it out" button saves: one value in each listed section, and optional extras. */
export type WorkOut = {
  button: string;
  note: string;
  parts: { barId: string; partId: string; value: string }[];
  annotations: { id: string; value: string }[];
  caption?: { id: string; text: string };
};
export type Reading = { kind: Kind; chips: Chip[]; envelope: Envelope; workOut?: WorkOut; summary: string };

/** Short examples the card offers as chips; each one reads. */
export const describeExamples = [
  "share £60 in the ratio 3:2",
  "3/8 of 48",
  "5 vs 3, difference 16",
  "A : B = 2 : 7, B is 35",
  "x + 7 = 19",
  "3x + 5 = 26",
] as const;

const UNITS = ["kg", "g", "mg", "km", "m", "cm", "mm", "ml", "l", "litres", "p", "pence", "%", "minutes", "mins", "hours", "h", "s"];
const amount = String.raw`([£$€]?)\s*(\d{1,7}(?:\.\d{1,4})?)\s*(${UNITS.join("|")})?(?![A-Za-z])`;
type Amount = { prefix: string; number: string; unit: string };
const asAmount = (m: string[], i: number): Amount => ({ prefix: m[i] ?? "", number: m[i + 1], unit: m[i + 2] ?? "" });
const show = (a: Amount, n = a.number) => `${a.prefix}${n}${a.unit ? (a.unit === "%" ? "%" : ` ${a.unit}`) : ""}`;

const blank = () => legacy.label();
const lab = (text: string) => legacy.label(text);
function bar(id: string, name: string, weights: string[], labels: string[] = []): Bar {
  return {
    id,
    name: name ? lab(name) : blank(),
    offset: "0",
    parts: weights.map((weight, i) => ({ id: `${id}p${i + 1}`, weight, labels: { inside: labels[i] ? lab(labels[i]) : blank() }, fill: "none" as Part["fill"] })),
  };
}
function envelope(bars: Bar[], annotations: Annotation[]): Envelope {
  return validate({
    kind: "bar-model",
    schemaVersion: 3,
    rendererVersion: RENDERER_VERSION,
    styleProfile: "lesson-v3",
    document: { bars, annotations, captions: [], presentation: { unitMm: 10, barHeightMm: 12, fontPt: 12, titlePt: 14, output: "grey" } },
  });
}
const range = (id: string, b: Bar, from: number, to: number, text: string, placement: "above" | "below", label?: legacy.Label): Annotation => ({
  id,
  scope: { kind: "range", from: { barId: b.id, partId: b.parts[from].id, edge: "start" }, to: { barId: b.id, partId: b.parts[to].id, edge: "end" } },
  label: label ?? (text ? lab(text) : blank()),
  decoration: "brace",
  placement,
});
const whole = (id: string, b: Bar, text: string, placement: "above" | "below"): Annotation => ({
  id,
  scope: { kind: "whole", barId: b.id },
  label: text ? lab(text) : blank(),
  decoration: "brace",
  placement,
});

/** An exact quotient as teachers write it: a whole number, a short decimal, or a fraction. */
export function exactText(n: bigint, d: bigint): string {
  if (d < 0n) [n, d] = [-n, -d];
  const g = (a: bigint, b: bigint): bigint => (b ? g(b, a % b) : a < 0n ? -a : a);
  const k = g(n, d) || 1n;
  n /= k;
  d /= k;
  if (d === 1n) return String(n);
  for (let places = 1; places <= 4; places++) {
    const scale = 10n ** BigInt(places);
    if ((scale % d) === 0n) {
      const v = (n * scale) / d,
        s = (v < 0n ? -v : v).toString().padStart(places + 1, "0");
      return `${v < 0n ? "-" : ""}${s.slice(0, -places)}.${s.slice(-places)}`;
    }
  }
  return `${n}/${d}`;
}
const q = (s: string) => legacy.exact(s);
const quotient = (a: string, by: bigint) => {
  const x = q(a);
  return exactText(x.n, x.d * by);
};

function tidy(input: string) {
  return input
    .replace(/[∶︓：]/g, ":")
    .replace(/[−–—]/g, "-")
    .replace(/[×]/g, "x")
    .replace(/\s+/g, " ")
    .trim();
}
const NAME = String.raw`([A-Z][A-Za-z'-]{0,15})`;
const ratioOf = (s: string) => s.split(":").map((x) => Number(x.trim()));
const okRatio = (r: number[], max = 24) => r.length >= 2 && r.length <= 6 && r.every((n) => Number.isInteger(n) && n >= 1) && r.reduce((a, b) => a + b, 0) <= max;

function sharing(text: string): Reading | string | null {
  // "share £60 (between Tim and Jason) in the ratio 3:2", "£60 in the ratio 3:2:5", "3:2 total 60", "3:2 = £60"
  let total: Amount | null = null,
    ratio: number[] | null = null,
    names: string[] = [];
  const r = text.match(/(\d+(?:\s*:\s*\d+){1,5})/);
  if (!r) return null;
  const rest = text.replace(r[0], " ");
  const t1 = rest.match(new RegExp(String.raw`(?:share|shared|divide|divided|split|total(?:\s+of)?|=|altogether|is)\s*` + amount, "i"));
  const t0 = t1 ?? rest.match(new RegExp(String.raw`^\s*` + amount + String.raw`\s+(?:in|between|among)`, "i"));
  if (!t0) return null;
  total = asAmount(t0, 1);
  ratio = ratioOf(r[1]);
  const between = text.match(new RegExp(String.raw`between\s+${NAME}((?:\s*,\s*${NAME})*)\s+and\s+${NAME}`));
  if (between) names = [between[1], ...between[2].split(",").map((s) => s.trim()).filter(Boolean), between.at(-1)!];
  if (!okRatio(ratio)) return "Use a ratio of 2 to 6 whole numbers with at most 24 parts in all, such as 3:2.";
  if (names.length && names.length !== ratio.length) names = [];
  const shown = names.length ? names : ratio.map((_, i) => String.fromCharCode(65 + i));
  const sum = ratio.reduce((a, b) => a + b, 0);
  const b = bar("b1", "", Array(sum).fill("1"));
  let start = 0;
  const groups = ratio.map((n, i) => {
    const a = range(`share${i + 1}`, b, start, start + n - 1, shown[i], "above");
    start += n;
    return a;
  });
  const e = envelope([b], [...groups, whole("total", b, show(total), "below")]);
  return {
    kind: "sharing",
    summary: `${ratio.join(" : ")} · total ${show(total)}`,
    chips: [
      { name: "Ratio", value: ratio.join(" : ") },
      { name: "Total", value: show(total) },
      { name: "Equal parts", value: String(sum) },
      { name: names.length ? "Names" : "Shares named", value: shown.join(", "), assumed: !names.length },
    ],
    envelope: e,
    workOut: {
      button: "Make each part a pupil space",
      note: "Teacher only. Works out one part, saves it in every part as a hidden answer and gives pupils an answer line in each. Undo puts it back.",
      parts: b.parts.map((p) => ({ barId: b.id, partId: p.id, value: show(total!, quotient(total!.number, BigInt(sum))) })),
      annotations: [],
    },
  };
}

function fraction(text: string): Reading | string | null {
  const m = text.match(new RegExp(String.raw`^(?:find\s+|what\s+is\s+)?(\d{1,2})\s*/\s*(\d{1,2})\s+of\s+` + amount + String.raw`\s*\??$`, "i"));
  if (!m) return null;
  const a = Number(m[1]),
    d = Number(m[2]),
    total = asAmount(m, 3);
  if (d < 1 || d > 24) return "Use a denominator from 1 to 24, such as 3/8 of 48.";
  if (a < 1 || a > d) return "Use a fraction no bigger than 1, such as 3/8 of 48.";
  const b = bar("b1", "", Array(d).fill("1"));
  b.parts.slice(0, a).forEach((p) => (p.fill = "neutral"));
  const unit = quotient(total.number, BigInt(d));
  const answer = exactText(q(total.number).n * BigInt(a), q(total.number).d * BigInt(d));
  const e = envelope([b], [whole("whole", b, show(total), "above"), range("shaded", b, 0, a - 1, "", "below", legacy.label("", "line"))]);
  return {
    kind: "fraction",
    summary: `${a}/${d} of ${show(total)}`,
    chips: [
      { name: "Whole", value: show(total) },
      { name: "Equal parts", value: String(d) },
      { name: "Shaded", value: String(a) },
      { name: "Answer line", value: `under the ${a} shaded`, assumed: true },
    ],
    envelope: e,
    workOut: {
      button: "Make each part a pupil space",
      note: "Teacher only. Works out one part, saves it in every part and under the bracket as hidden answers; pupils see answer lines. Undo puts it back.",
      parts: b.parts.map((p) => ({ barId: b.id, partId: p.id, value: show(total, unit) })),
      annotations: [{ id: "shaded", value: show(total, answer) }],
    },
  };
}

function comparison(text: string): Reading | string | null {
  // "5 vs 3, difference 16", "Mia 3 Jack 1 difference 16", "Mia has 3 units, Jack has 1 unit, difference 16"
  const n1 = String.raw`(?:${NAME}\s+(?:has\s+)?)?(\d{1,2})(?:\s*units?)?`;
  const m = text.match(new RegExp(String.raw`^${n1}\s*(?:,|vs\.?|versus|v|and|compared\s+(?:to|with))?\s*${n1}\s*(?:,|;)?\s*(?:(?:the\s+)?(?:difference|diff|more|less)(?:\s+is|\s+of|\s*=)?\s*` + amount + ")?$", "i"));
  if (!m) return null;
  const [, nameA, a, nameB, b] = m;
  if (!/vs|versus|\bv\b|compared|difference|diff|more|less|,|\band\b/i.test(text) && !(nameA && nameB)) return null;
  const x = Number(a),
    y = Number(b);
  if (x < 1 || y < 1 || x > 24 || y > 24) return "Use bar lengths from 1 to 24 parts, such as 5 vs 3.";
  if (x === y) return "Make one bar longer than the other to show a difference.";
  const diff = m[6] ? asAmount(m, 5) : null;
  const A = bar("b1", nameA ?? "", Array(x).fill("1")),
    B = bar("b2", nameB ?? "", Array(y).fill("1"));
  const [short, long] = x > y ? [B, A] : [A, B];
  const difference: Annotation = {
    id: "difference",
    scope: { kind: "range", from: { barId: short.id, edge: "bar-end" }, to: { barId: long.id, edge: "bar-end" } },
    label: diff ? lab(show(diff)) : blank(),
    decoration: "dimension",
    placement: "between",
  };
  const e = envelope([A, B], [difference]);
  const gap = BigInt(Math.abs(x - y));
  return {
    kind: "comparison",
    summary: `${x} vs ${y}${diff ? ` · difference ${show(diff)}` : ""}`,
    chips: [
      { name: nameA ?? "Bar 1", value: `${x} ${x === 1 ? "part" : "parts"}` },
      { name: nameB ?? "Bar 2", value: `${y} ${y === 1 ? "part" : "parts"}` },
      ...(diff ? [{ name: "Difference", value: show(diff) }] : []),
      { name: "Difference follows", value: "the bar ends", assumed: true },
    ],
    envelope: e,
    workOut: diff
      ? {
          button: "Make each part a pupil space",
          note: "Teacher only. Works out one part from the difference, saves it in every part as a hidden answer and gives pupils an answer line in each. Undo puts it back.",
          parts: [A, B].flatMap((bb) => bb.parts.map((p) => ({ barId: bb.id, partId: p.id, value: show(diff, quotient(diff.number, gap)) }))),
          annotations: [],
        }
      : undefined,
  };
}

function ratioPart(text: string): Reading | string | null {
  // "A : B = 2 : 7, B is 35", "Tim : Jason = 3 : 2, Tim has £18", "ratio 2:7, B = 35"
  const m = text.match(new RegExp(String.raw`^(?:ratio\s+(?:of\s+)?)?${NAME}((?:\s*:\s*${NAME}){1,3})\s*(?:=|is|are|in\s+the\s+ratio)\s*(\d+(?:\s*:\s*\d+){1,3})\s*[,;.]?\s*(?:and\s+)?${NAME}\s*(?:is|=|has|gets|got|are)\s*` + amount + String.raw`\s*\.?$`));
  if (!m) return null;
  const names = [m[1], ...m[2].split(":").map((s) => s.trim()).filter(Boolean)];
  const ratio = ratioOf(m[4]);
  if (names.length !== ratio.length) return "Give one name for each number in the ratio, such as A : B = 2 : 7.";
  if (!okRatio(ratio, 24 * 6)) return "Use whole-number ratios up to 24 parts a bar.";
  if (ratio.some((n) => n > 24)) return "Use at most 24 parts in each bar.";
  const known = names.indexOf(m[m.length - 4]);
  if (known < 0) return `“${m[m.length - 4]}” is not one of ${names.join(", ")}.`;
  const value = asAmount(m, m.length - 3);
  const bars = names.map((n, i) => bar(`b${i + 1}`, n, Array(ratio[i]).fill("1")));
  const e = envelope(bars, [whole("given", bars[known], show(value), "below")]);
  return {
    kind: "ratio-part",
    summary: `${names.join(" : ")} = ${ratio.join(" : ")} · ${names[known]} is ${show(value)}`,
    chips: [
      { name: "Ratio", value: `${names.join(" : ")} = ${ratio.join(" : ")}` },
      { name: "Known", value: `${names[known]} = ${show(value)}` },
      { name: "Bars", value: `${bars.length}, equal parts the same width` },
    ],
    envelope: e,
    workOut: {
      button: "Make each part a pupil space",
      note: "Teacher only. Works out one part, saves it in every part as a hidden answer and gives pupils an answer line in each. Undo puts it back.",
      parts: bars.flatMap((bb) => bb.parts.map((p) => ({ barId: bb.id, partId: p.id, value: show(value, quotient(value.number, BigInt(ratio[known]))) }))),
      annotations: [],
    },
  };
}

type Side = { x: number; k: Amount | null; sign: 1 | -1 };
function side(s: string, letter: string): Side | null {
  const t = s.replace(/\s+/g, "");
  if (!t) return null;
  const re = new RegExp(String.raw`^(?:(\d{0,2})${letter})?(?:([+-])?([£$€]?)(\d{1,7}(?:\.\d{1,4})?))?$`);
  const m = t.match(re);
  if (!m || (!m[0].includes(letter) && !m[4])) return null;
  const hasX = t.includes(letter);
  const x = hasX ? (m[1] ? Number(m[1]) : 1) : 0;
  if (!hasX && m[2] === "-") return null;
  return { x, k: m[4] ? { prefix: m[3] ?? "", number: m[4], unit: "" } : null, sign: m[2] === "-" ? -1 : 1 };
}
function equation(text: string): Reading | string | null {
  const m = text.match(/^([^=]+)=([^=]+)$/);
  if (!m) return null;
  const letter = (text.match(/[a-z]/i) ?? [])[0];
  if (!letter || /[a-z]{2,}/i.test(text.replace(/\s/g, ""))) return null;
  const L = side(m[1], letter),
    R = side(m[2], letter);
  if (!L || !R) return "Type a linear equation in one letter, such as 3x + 5 = 26 or 4x + 3 = 2x + 11.";
  if (L.x === 0 && R.x === 0) return null;
  if (L.x > 12 || R.x > 12) return "Use at most 12 of the letter on a side.";
  const sides = [L, R].filter((s) => s.x > 0);
  const bars: Bar[] = [],
    annotations: Annotation[] = [];
  const build = (s: Side, id: string) => {
    if (s.sign === -1) {
      // x - 4 = 10: x is the whole bar, made of the 10 and the 4.
      return null;
    }
    const weights = [...Array(s.x).fill("2"), ...(s.k ? ["1"] : [])];
    const labels = [...Array(s.x).fill(letter), ...(s.k ? [show(s.k)] : [])];
    return bar(id, "", weights, labels);
  };
  // a·x − k = c: the whole bar is the letters; the parts are c and k.
  if (sides.length === 1 && (L.x ? L : R).sign === -1) {
    const s = L.x ? L : R,
      o = L.x ? R : L;
    if (!o.k || o.x) return "Type a linear equation in one letter, such as 3x + 5 = 26.";
    const b = bar("b1", "", ["2", "1"], [show(o.k), show(s.k!)]);
    bars.push(b);
    annotations.push(whole("whole", b, s.x === 1 ? letter : `${s.x}${letter}`, "above"));
  } else {
    for (const [i, s] of [L, R].entries()) {
      if (!s.x) continue;
      const b = build(s, `b${bars.length + 1}`);
      if (!b) return "Type a linear equation in one letter, such as 3x + 5 = 26 or 4x + 3 = 2x + 11.";
      bars.push(b);
      const other = i ? L : R;
      if (!other.x && other.k) annotations.push(whole("whole", b, show(other.k), "above"));
    }
  }
  if (bars.length === 2) {
    // Both sides have the letter: two bars of the same total length, so one shared unit stays honest.
    const [b1, b2] = bars;
    const len = (b: Bar) => b.parts.reduce((n, p) => n + Number(p.weight), 0);
    const diff = len(b1) - len(b2);
    if (diff !== 0) {
      const target = diff > 0 ? b2 : b1;
      const last = target.parts.at(-1)!;
      if (target.parts.length && !/^[a-z]$/i.test(last.labels.inside.text)) last.weight = String(Number(last.weight) + Math.abs(diff));
      else target.parts.push({ id: `${target.id}p${target.parts.length + 1}`, weight: String(Math.abs(diff)), labels: { inside: blank() }, fill: "none" });
    }
  }
  const e = envelope(bars, annotations);
  // The letter's value, worked out only by the explicit button.
  const a = L.x - R.x,
    kq = (s: Side) => (s.k ? q(s.k.number) : { n: 0n, d: 1n }),
    l = kq(L),
    r = kq(R);
  const num = r.n * l.d * BigInt(R.sign) - l.n * r.d * BigInt(L.sign),
    den = l.d * r.d * BigInt(a);
  const valueText = a ? exactText(num, den) : "";
  const parts = text.split("=").map((s) => s.trim());
  return {
    kind: "equation",
    summary: `${parts[0]} = ${parts[1]}`,
    chips: [
      { name: "Equation", value: `${parts[0]} = ${parts[1]}` },
      { name: "Letter", value: letter },
      { name: bars.length === 2 ? "Bars" : "Bar", value: bars.length === 2 ? "one for each side, same length" : "the left side, total above" },
    ],
    envelope: e,
    workOut: a
      ? {
          button: `Add an answer line for ${letter}`,
          note: `Teacher only. Works out ${letter}, saves it as a hidden answer on an answer line under the model. Undo puts it back.`,
          parts: [],
          annotations: [],
          caption: { id: "answer", text: `${letter} = ${valueText}` },
        }
      : undefined,
  };
}

/** Reads typed teacher notation. A string result is a teacher-worded reason it could not be read. */
export function describe(input: string): Reading | string {
  const text = tidy(input);
  if (!text) return "";
  for (const read of [fraction, ratioPart, sharing, comparison, equation]) {
    let result: Reading | string | null;
    try {
      result = read(text);
    } catch (err) {
      result = err instanceof Error ? `That does not fit a bar model: ${err.message}` : null;
    }
    if (result) return result;
  }
  return "Not read yet. Try one of the examples below.";
}

/**
 * The explicit "work it out" step: saves each answer as a pupil space that keeps it (an answer line
 * with the answer saved). It never prints on the pupil copy. Labels the teacher has typed are kept.
 * Returns null when the drawing no longer holds the sections it was read into.
 */
export function workOut(e: Envelope, w: WorkOut): Envelope | null {
  const n = structuredClone(e);
  let changed = false;
  for (const t of w.parts) {
    const p = n.document.bars.find((b) => b.id === t.barId)?.parts.find((p) => p.id === t.partId);
    if (!p) return null;
    const l = p.labels.inside;
    if (l.text || l.state !== "blank") continue;
    p.labels.inside = legacy.label(t.value, "line");
    changed = true;
  }
  for (const t of w.annotations) {
    const a = n.document.annotations.find((a) => a.id === t.id);
    if (!a) return null;
    if (a.label.text) continue;
    a.label = legacy.label(t.value, "line");
    changed = true;
  }
  if (w.caption && !n.document.captions.some((c) => c.id === w.caption!.id) && n.document.captions.length < 3) {
    n.document.captions.push({ id: w.caption.id, label: legacy.label(w.caption.text, "line"), alignment: "left", format: "plain" });
    changed = true;
  }
  return changed ? validate(n) : null;
}
