/**
 * Calculator displays: the display panel and keys of a generic modern scientific calculator (no brand, no logo), for
 * NP14.04 "Use standard form on a scientific calculator, including interpreting the standard-form display" and any
 * lesson that teaches a key sequence or reads a display. Built 13 December 2026 (Tim: every picture comes from a
 * Diagram Tool). Edexcel asks pupils to type standard form and give the answer in standard form (June 2017 2F Q15,
 * June 2018 3F Q18, Nov 2025 3F Q21, June 2018 3H Q9 to 3 significant figures); the display and keys are for teaching:
 * worked examples, "what does this display mean?", "what would the display show?" and key sequences.
 *
 * - The display panel has an input line (left, natural display: ×, ÷, powers raised, stacked fractions, brackets and
 *   true minus signs) and a result line (right): natural standard form (3.2 × 10⁵), a plain decimal, or the older
 *   E notation (3.2E5, 3.2E−05). Optional D and Math indicators, off by default.
 * - A key strip shows a key sequence, each key a true-size cap (9 mm × 6.5 mm).
 * - Every line, the result's number and its power, and every key are shown, a pupil blank (nothing saved), or hidden
 *   (a pupil blank whose saved answer prints only on the answers copy, in the answer colour). Blank, hidden and a shown
 *   zero are different states. Nothing is ever calculated, rounded or filled for pupils.
 * - Physical size is fixed: text never shrinks; a display grows wider to hold a long line, never narrower.
 */
import { z } from "zod";
import { sha256Hex, toBase64Url } from "../../envelope-core/src/index";
import { aboutShape } from "../../envelope-core/src/about";
import { boldLines, LINE_WEIGHTS } from "../../envelope-core/src/house-style";
import { glyphAdvance } from "../../ratio-table-core/src/font-metrics";

export const RENDERER_VERSION = "calculator-display-1" as const;
export const ANSWER_COLOUR = "#cc0000";
const PT = 25.4 / 72;
/** Input line and keys: booklet text size (11 pt). */
export const INPUT_PT = 11;
/** Result line: larger, as a display's answer is. */
export const RESULT_PT = 14;
/** Indicators and key words (ANS, DEL): the house minimum, 10 pt. */
export const SMALL_PT = 10;
export const FAMILY = "STIX Two Text,serif";
export const PANEL_FILL = "#e8eee2";
export const WIDTH_MM = { min: 40, max: 120, default: 60 } as const;
export const KEY_MM = { width: 9, height: 6.5, gap: 1.6 } as const;
export const ROW_MM = 180;
export const MAX_KEYS = 24;
/** Most keys in a row: 16 keys (168 mm) sit inside the 180 mm row; a full row and the keysPerRow cap are both 16. */
export const MAX_PER_ROW = 16;
export const STATES = ["shown", "hidden", "blank"] as const;
export type State = (typeof STATES)[number];
export const FORMATS = ["standard", "decimal", "e"] as const;
export type Format = (typeof FORMATS)[number];
/** Keys a strip can show; the label each prints is in keyFace. */
export const KEYS = ["0", "1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "×", "÷", "+", "-", "(", ")", "×10^x", "x^2", "x^y", "^", "(-)", "=", "S<>D", "Ans", "DEL", "AC"] as const;
export type KeyId = (typeof KEYS)[number];
export const KEY_NAMES: Record<KeyId, string> = {
  "0": "0", "1": "1", "2": "2", "3": "3", "4": "4", "5": "5", "6": "6", "7": "7", "8": "8", "9": "9", ".": "decimal point",
  "×": "multiply", "÷": "divide", "+": "add", "-": "subtract", "(": "open bracket", ")": "close bracket", "×10^x": "times ten to the power",
  "x^2": "square", "x^y": "power", "^": "power (caret)", "(-)": "negative", "=": "equals", "S<>D": "S to D", Ans: "answer", DEL: "delete", AC: "all clear",
};

/* ---------- Schema ---------- */

const INPUT_CHARS = /^[0-9A-Za-z .,+\-−×÷*/()^{}=]*$/;
const MANTISSA = /^-?\d{1,10}(\.\d{1,9})?$/;
const DECIMAL = /^-?\d{1,12}(\.\d{1,11})?$/;
const EXPONENT = /^-?\d{1,2}$/;
const digitCount = (s: string) => s.replace(/[^0-9]/g, "").length;
/** One printed part: its saved text and whether pupils see it. A blank saves no text. */
export const partSchema = z.object({ text: z.string().max(60), state: z.enum(STATES) }).strict();
export type Part = z.infer<typeof partSchema>;
export const resultSchema = z.discriminatedUnion("format", [
  z.object({ format: z.literal("standard"), mantissa: partSchema, exponent: partSchema }).strict(),
  z.object({ format: z.literal("e"), mantissa: partSchema, exponent: partSchema, pad: z.boolean() }).strict(),
  z.object({ format: z.literal("decimal"), value: partSchema }).strict(),
]);
export type Result = z.infer<typeof resultSchema>;
export const displaySchema = z
  .object({
    input: partSchema.nullable(),
    result: resultSchema.nullable(),
    indicators: z.boolean(),
    /** The panel's least width; it grows to hold a long line, never shrinks text. */
    widthMm: z.number().min(WIDTH_MM.min).max(WIDTH_MM.max),
  })
  .strict();
export type Display = z.infer<typeof displaySchema>;
/** A key cap: shown, hidden (pupils fill it; the answers copy prints it) or blank (an empty cap, nothing saved). */
export const keySchema = z.object({ key: z.union([z.enum(KEYS), z.literal("")]), state: z.enum(STATES) }).strict();
export type Key = z.infer<typeof keySchema>;
export const documentSchema = z
  .object({
    display: displaySchema.nullable(),
    keys: z.array(keySchema).max(MAX_KEYS),
    /** Keys in each row before the strip wraps; left out, a row holds MAX_PER_ROW (16) keys. */
    keysPerRow: z.number().int().min(1).max(MAX_PER_ROW).optional(),
    lines: z
      .enum(LINE_WEIGHTS)
      .transform((v) => (v === "bold" ? v : undefined))
      .optional(),
  })
  .strict();
export const envelopeSchema = z
  .object({ kind: z.literal("calculator-display"), schemaVersion: z.literal(1), rendererVersion: z.literal(RENDERER_VERSION), document: documentSchema, ...aboutShape })
  .strict();
export type Envelope = z.infer<typeof envelopeSchema>;
export type CalculatorDocument = Envelope["document"];

/* ---------- Maths text on the input line ---------- */

/** A run of text or a stacked fraction on the input line. */
type Run = { kind: "text"; text: string; sup: boolean } | { kind: "frac"; num: Run[]; den: Run[] };
/**
 * Reads the input line's maths markup: × or *, ÷ or /, - or − (printed as a true minus), ^5, ^-3 or ^{...} for a
 * raised power, and {a/b} for a stacked fraction (its top and bottom may hold powers, not other fractions).
 */
export function parseInput(source: string): Run[] {
  if (!INPUT_CHARS.test(source)) throw Error("The input line uses digits, letters, + − × ÷ ( ) = , . and ^ for powers.");
  const out: Run[] = [];
  let i = 0;
  const push = (text: string, sup: boolean) => {
    const last = out[out.length - 1];
    if (last && last.kind === "text" && last.sup === sup) last.text += text;
    else out.push({ kind: "text", text, sup });
  };
  const norm = (c: string) => (c === "*" ? "×" : c === "-" ? "−" : c === "/" ? "÷" : c);
  while (i < source.length) {
    const c = source[i];
    if (c === "{") {
      // Match the fraction's own closing brace, so a braced power inside it ({a^{2}/b}) is read whole.
      let close = -1;
      for (let j = i + 1, depth = 1; j < source.length; j++) {
        if (source[j] === "{") depth++;
        else if (source[j] === "}" && --depth === 0) {
          close = j;
          break;
        }
      }
      const body = close < 0 ? "" : source.slice(i + 1, close);
      let slash = -1;
      for (let j = 0, depth = 0; j < body.length && slash < 0; j++) {
        if (body[j] === "{") depth++;
        else if (body[j] === "}") depth--;
        else if (body[j] === "/" && depth === 0) slash = j;
      }
      if (close < 0 || slash < 0) throw Error("Write a fraction as {top/bottom}, for example {8.4×10^4/3.2×10^5}.");
      const num = parseInput(body.slice(0, slash).replace(/\//g, "÷")),
        den = parseInput(body.slice(slash + 1));
      if (!num.length || !den.length) throw Error("A fraction needs a top and a bottom.");
      if ([...num, ...den].some((r) => r.kind === "frac")) throw Error("A fraction cannot hold another fraction.");
      out.push({ kind: "frac", num, den });
      i = close + 1;
      continue;
    }
    if (c === "}") throw Error("A } has no matching {.");
    if (c === "^") {
      const rest = source.slice(i + 1);
      const braced = rest.match(/^\{([^{}]{1,8})\}/),
        plain = rest.match(/^[-−]?(\d{1,3}|[A-Za-z])/);
      const power = braced ? braced[1] : plain ? plain[0] : null;
      if (!power || power.includes("/") || power.includes("^")) throw Error("A power follows ^, for example 10^5, 10^-3 or x^{2n}.");
      push([...power].map(norm).join(""), true);
      i += 1 + (braced ? braced[0].length : power.length);
      continue;
    }
    push(norm(c), false);
    i++;
  }
  return out;
}

/* ---------- Validation ---------- */

const minus = (s: string) => s.replace(/−/g, "-").trim();
function checkPart(p: Part, what: string, pattern?: RegExp, explain?: string) {
  if (p.state === "blank") {
    if (p.text !== "") throw Error(`${what} is a blank for pupils, so it saves no answer. Choose "Pupils fill it" to keep ${p.text}.`);
    return;
  }
  if (p.text === "") throw Error(`${what} is empty. Type it, or make it a blank for pupils.`);
  if (pattern && !pattern.test(p.text)) throw Error(explain ?? `${what} is not a number.`);
}
export function validate(input: unknown): Envelope {
  const parsed = envelopeSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0],
      path = issue?.path ?? [];
    const leaf = path.at(-1);
    if (leaf === "widthMm") throw Error(`A display is ${WIDTH_MM.min} to ${WIDTH_MM.max} mm wide.`);
    if (path.includes("keys") && leaf === "key") throw Error(`A key is one of ${KEYS.join(" ")}.`);
    if (path.includes("keys")) throw Error(`A key strip has at most ${MAX_KEYS} keys.`);
    if (leaf === "state") throw Error("A part is shown, hidden (pupils fill it) or blank.");
    if (leaf === "format") throw Error("A result is in standard form, a decimal or E notation.");
    if (leaf === "text") throw Error("A line has at most 60 characters.");
    throw Error("This is not a supported calculator display file (version 1 is supported).");
  }
  const e = parsed.data,
    d = e.document;
  if (!d.display && d.keys.length === 0) throw Error("Show a display, keys or both.");
  if (d.display) {
    const { input, result } = d.display;
    if (!input && !result) throw Error("A display needs an input line, a result line or both.");
    if (input) {
      checkPart(input, "The input line");
      if (input.text) parseInput(input.text);
    }
    if (result) {
      if (result.format === "decimal") {
        result.value.text = minus(result.value.text);
        checkPart(result.value, "The result", DECIMAL, "The result is a decimal such as 400000 or 21612903.23 (up to 12 digits).");
        if (digitCount(result.value.text) > 12) throw Error("A display shows at most 12 digits.");
      } else {
        result.mantissa.text = minus(result.mantissa.text);
        result.exponent.text = minus(result.exponent.text);
        checkPart(result.mantissa, "The result's number", MANTISSA, "The result's number is a decimal such as 3.2 (up to 10 digits).");
        checkPart(result.exponent, "The power of 10", EXPONENT, "The power of 10 is a whole number from −99 to 99.");
      }
    }
  }
  d.keys.forEach((k, j) => {
    if (k.state === "blank" && k.key !== "") throw Error(`Key ${j + 1} is a blank for pupils, so it saves no key. Choose "Pupils fill it" to keep ${keyText(k.key as KeyId)}.`);
    if (k.state !== "blank" && k.key === "") throw Error(`Key ${j + 1} has no key. Choose one, or make it a blank for pupils.`);
  });
  return e;
}
export const canonical = (e: Envelope) => JSON.stringify(validate(e));
export function parseFile(text: string) {
  if (text.length > 40000) throw Error("This editable file is too large.");
  return validate(JSON.parse(text));
}
export async function hash(e: Envelope) {
  return sha256Hex(canonical(e));
}
/** Every part of the display and every key, in printed order, with its id (for the editor and answer slots). */
export function partsOf(e: Envelope): { id: string; name: string; part: Part }[] {
  const out: { id: string; name: string; part: Part }[] = [];
  const d = e.document.display;
  if (d?.input) out.push({ id: "input", name: "Input line", part: d.input });
  if (d?.result?.format === "decimal") out.push({ id: "value", name: "Result", part: d.result.value });
  else if (d?.result) out.push({ id: "mantissa", name: "Result's number", part: d.result.mantissa }, { id: "exponent", name: "Power of 10", part: d.result.exponent });
  e.document.keys.forEach((k, j) => out.push({ id: `key${j}`, name: `Key ${j + 1}`, part: { text: k.key, state: k.state } }));
  return out;
}
export const hasHidden = (e: Envelope) => partsOf(e).some((p) => p.part.state === "hidden");

/* ---------- Building ---------- */

export const part = (text: string, state: State = "shown"): Part => ({ text: state === "blank" ? "" : text, state });
export function newDisplay(): Display {
  return { input: part("3.2×10^5×4.1×10^6"), result: { format: "standard", mantissa: part("1.312"), exponent: part("12") }, indicators: false, widthMm: WIDTH_MM.default };
}
const envelopeOf = (document: CalculatorDocument): Envelope => validate({ kind: "calculator-display", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document });
export const create = () => envelopeOf({ display: newDisplay(), keys: [] });
/** Keys from a typed sequence: "3.2 ×10^x 5 =" gives 3 . 2 ×10^x 5 =; numbers split into digit keys. */
export function keysFromSequence(sequence: string): Key[] {
  const aliases: Record<string, KeyId> = { "*": "×", x: "×", "/": "÷", "−": "-", "(−)": "(-)", "×10ˣ": "×10^x", "x10^x": "×10^x", "x²": "x^2", "xʸ": "x^y", ans: "Ans", ANS: "Ans", "S⇔D": "S<>D", del: "DEL", ac: "AC" };
  const names: [string, KeyId][] = [...KEYS.map((k) => [k, k] as [string, KeyId]), ...Object.entries(aliases)].sort((a, b) => b[0].length - a[0].length);
  const out: Key[] = [];
  for (const token of sequence.trim().split(/\s+/).filter(Boolean)) {
    let rest = token;
    while (rest) {
      const found = names.find(([n]) => rest.startsWith(n));
      if (!found) throw Error(`"${token}" is not a key. Keys are ${KEYS.join(" ")}.`);
      out.push({ key: found[1], state: "shown" });
      rest = rest.slice(found[0].length);
    }
  }
  if (out.length > MAX_KEYS) throw Error(`A key strip has at most ${MAX_KEYS} keys.`);
  return out;
}
export function setDocument(e: Envelope, update: (d: CalculatorDocument) => CalculatorDocument | void): Envelope {
  const n = structuredClone(e);
  const got = update(n.document);
  if (got) n.document = got;
  return validate(n);
}
export function setLines(e: Envelope, lines: "normal" | "bold"): Envelope {
  return setDocument(e, (d) => {
    if (lines === "bold") d.lines = "bold";
    else delete d.lines;
  });
}
/** A part's state changed; a blank keeps no text, and a part made visible again starts from `fallback`. */
export function withState(p: Part, state: State, fallback = ""): Part {
  if (state === "blank") return { text: "", state };
  return { text: p.text || fallback, state };
}

/* ---------- Views ---------- */

const REVEALED = new WeakSet<object>();
/**
 * The answers copy prints each hidden part in the answer colour (with `mark`). Without `mark` (a worked copy the
 * teacher edits on) hidden parts become shown. Blanks stay blank on every copy.
 */
export function forView(e: Envelope, view: "pupil" | "answer", mark = false): Envelope {
  if (view === "pupil") return e;
  const n = structuredClone(e);
  if (mark) {
    REVEALED.add(n.document);
    return n;
  }
  const d = n.document;
  const show = (p: Part | null | undefined) => {
    if (p && p.state === "hidden") p.state = "shown";
  };
  if (d.display) {
    show(d.display.input);
    const r = d.display.result;
    if (r?.format === "decimal") show(r.value);
    else if (r) {
      show(r.mantissa);
      show(r.exponent);
    }
  }
  for (const k of d.keys) if (k.state === "hidden") k.state = "shown";
  return n;
}

/* ---------- Measuring ---------- */

const num = (v: number) => String(Math.round(v * 1000) / 1000);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const EXTRA: Record<string, number> = { "(": 0.343, ")": 0.343, "+": 0.72, "=": 0.72, "^": 0.48, ",": 0.25 };
const italicLetter = (c: string) => /[a-z]/.test(c);
const advance = (c: string) => EXTRA[c] ?? glyphAdvance(c, italicLetter(c));
/** Width of plain text at `size` mm, in mm (STIX Two Text metrics; lowercase letters italic). */
export const textWidth = (t: string, size: number) => [...t].reduce((a, c) => a + advance(c), 0) * size;
const SUP = 0.7;
const RAISE = 0.42;
const ASC = 0.72;
const DESC = 0.24;
const AXIS = 0.26;
const FRAC_GAP = 0.18;
/** Operators get a little room either side, as natural display prints them; a sign after an operator does not. */
function spaced(text: string, first: boolean): { c: string; pad: boolean }[] {
  const chars = [...text];
  return chars.map((c, k) => {
    const prev = k ? chars[k - 1] : first ? "" : "x";
    const unary = c === "−" && (prev === "" || /[(×÷+−=^E]/.test(prev));
    return { c, pad: /[×÷+−=]/.test(c) && !unary };
  });
}
const OP_PAD = 0.12;
function runWidth(runs: Run[], size: number): number {
  let w = 0;
  runs.forEach((r, k) => {
    if (r.kind === "frac") w += Math.max(runWidth(r.num, size), runWidth(r.den, size)) + size * 0.3;
    else for (const ch of spaced(r.text, k === 0)) w += advance(ch.c) * size * (r.sup ? SUP : 1) + (ch.pad && !r.sup ? 2 * OP_PAD * size : 0);
  });
  return w;
}
function runExtent(runs: Run[], size: number): { up: number; down: number } {
  let up = ASC * size,
    down = DESC * size;
  for (const r of runs) {
    if (r.kind === "text" && r.sup) up = Math.max(up, (RAISE + SUP * ASC) * size);
    if (r.kind === "frac") {
      const n = runExtent(r.num, size),
        d = runExtent(r.den, size);
      up = Math.max(up, AXIS * size + FRAC_GAP * size + n.down + n.up);
      down = Math.max(down, -AXIS * size + FRAC_GAP * size + d.up + d.down);
    }
  }
  return { up, down };
}
function runSvg(runs: Run[], x0: number, y: number, size: number, ink: string): { svg: string; w: number } {
  const out: string[] = [];
  let x = x0;
  runs.forEach((r, k) => {
    if (r.kind === "frac") {
      const nw = runWidth(r.num, size),
        dw = runWidth(r.den, size),
        w = Math.max(nw, dw) + size * 0.3;
      const bar = y - AXIS * size;
      const n = runExtent(r.num, size),
        d = runExtent(r.den, size);
      out.push(runSvg(r.num, x + (w - nw) / 2, bar - FRAC_GAP * size - n.down, size, ink).svg);
      out.push(runSvg(r.den, x + (w - dw) / 2, bar + FRAC_GAP * size + d.up, size, ink).svg);
      out.push(`<line x1="${num(x + size * 0.08)}" y1="${num(bar)}" x2="${num(x + w - size * 0.08)}" y2="${num(bar)}" stroke="${ink}" stroke-width="${num(size * 0.06)}"/>`);
      x += w;
      return;
    }
    const s = r.sup ? size * SUP : size,
      yy = r.sup ? y - RAISE * size : y;
    let chunk = "",
      cx = x,
      italic = false;
    const flush = () => {
      if (chunk.trim()) out.push(`<text x="${num(cx)}" y="${num(yy)}" font-family="${FAMILY}" font-size="${num(s)}"${italic ? ' font-style="italic"' : ""} fill="${ink}">${esc(chunk)}</text>`);
      chunk = "";
    };
    for (const ch of spaced(r.text, k === 0)) {
      const it = italicLetter(ch.c),
        pad = ch.pad && !r.sup ? OP_PAD * size : 0;
      if (it !== italic || pad || ch.c === " ") {
        flush();
        italic = it;
      }
      x += pad;
      if (!chunk) cx = x;
      if (ch.c !== " ") chunk += ch.c;
      x += advance(ch.c) * s;
      if (pad) {
        flush();
        x += pad;
      }
    }
    flush();
  });
  return { svg: out.join(""), w: x - x0 };
}

/* ---------- Layout ---------- */

const MARGIN = 1;
const PAD = 2.2;
const LINE = 0.35;
const IN = INPUT_PT * PT;
const RES = RESULT_PT * PT;
const SMALL = SMALL_PT * PT;
const BOX_H = 7.5;
const POWER_BOX_H = 5.2;
const KEYS_GAP = 4;

/** Pieces of the result line, left to right. */
type Piece = { id: "mantissa" | "exponent" | "value" | "fixed"; text: string; sup: boolean; state: State; w: number; box?: { w: number; h: number } };
const show = (s: string) => s.replace(/-/g, "−");
function resultPieces(r: Result): Piece[] {
  const piece = (id: Piece["id"], p: Part, sup: boolean, least: number): Piece => {
    const size = sup ? RES * SUP : RES,
      text = show(p.text),
      w = textWidth(text, size);
    if (p.state === "shown") return { id, text, sup, state: p.state, w };
    const bw = Math.max(least, w + 3);
    return { id, text, sup, state: p.state, w: bw, box: { w: bw, h: sup ? POWER_BOX_H : BOX_H } };
  };
  if (r.format === "decimal") return [piece("value", r.value, false, 24)];
  if (r.format === "e") {
    const ex = r.pad && r.exponent.state !== "blank" ? { ...r.exponent, text: r.exponent.text.replace(/^(-?)(\d)$/, (_m, sign: string, digit: string) => `${sign}0${digit}`) } : r.exponent;
    return [piece("mantissa", r.mantissa, false, 16), { id: "fixed", text: "E", sup: false, state: "shown", w: textWidth("E", RES) + 0.4 }, piece("exponent", ex, false, 9)];
  }
  // A little room after 10 so a raised power (or its box) never touches the 0.
  const times = { id: "fixed" as const, text: "×10", sup: false, state: "shown" as const, w: textWidth("×", RES) + 2 * OP_PAD * RES + textWidth("10", RES) + (r.exponent.state === "shown" ? 0.2 : 0.7) };
  return [piece("mantissa", r.mantissa, false, 16), times, piece("exponent", r.exponent, true, 7)];
}

export type Hit = { id: string; x: number; y: number; width: number; height: number };
export type Placed = { kind: "key"; index: number; x: number; y: number } | { kind: "panel"; x: number; y: number; w: number; h: number };
export function layout(e: Envelope) {
  const d = e.document,
    hits: Hit[] = [],
    issues: string[] = [];
  let width = 0,
    y = MARGIN;
  let panel: { x: number; y: number; w: number; h: number; indicatorsY: number; inputY: number; resultY: number; inputBox: boolean; pieces: Piece[]; runs: Run[] } | null = null;
  if (d.display) {
    const disp = d.display;
    const runs = disp.input && disp.input.state !== "blank" ? parseInput(disp.input.text) : [];
    const inW = disp.input ? (disp.input.state === "shown" ? runWidth(runs, IN) : Math.max(runWidth(runs, IN) + 3, 30)) : 0;
    const inExt = runs.length ? runExtent(runs, IN) : { up: ASC * IN, down: DESC * IN };
    const inputBox = !!disp.input && disp.input.state !== "shown";
    const inRow = disp.input ? (inputBox ? Math.max(BOX_H, inExt.up + inExt.down + 1.2) : Math.max(5.2, inExt.up + inExt.down + 0.6)) : 0;
    const pieces = disp.result ? resultPieces(disp.result) : [];
    const resW = pieces.reduce((a, p) => a + p.w, 0) + (disp.result?.format === "standard" ? 0.6 : 0);
    const resUp = pieces.some((p) => p.box && !p.sup) ? BOX_H * 0.78 : pieces.some((p) => p.sup) ? (RAISE + SUP * ASC) * RES + (pieces.some((p) => p.sup && p.box) ? 1.6 : 0) : ASC * RES;
    const resDown = pieces.some((p) => p.box && !p.sup) ? BOX_H * 0.22 : DESC * RES;
    const resRow = disp.result ? Math.max(7, resUp + resDown + 0.6) : 0;
    const indRow = disp.indicators ? SMALL * 1.05 : 0;
    const w = Math.max(disp.widthMm, inW + 2 * PAD, resW + 2 * PAD);
    if (w > ROW_MM) issues.push(`The display is ${Math.round(w)} mm wide, over the ${ROW_MM} mm page width. Shorten the input line.`);
    const top = y,
      indicatorsY = top + PAD + SMALL * 0.78;
    let cursor = top + PAD + indRow + (indRow ? 0.6 : 0);
    const inputY = cursor + (inputBox ? inRow / 2 + IN * 0.3 : inExt.up + 0.3);
    if (disp.input) hits.push({ id: "input", x: MARGIN + PAD - 0.6, y: cursor, width: w - 2 * PAD + 1.2, height: inRow });
    cursor += inRow + (disp.input && disp.result ? 1 : 0);
    const resultY = cursor + resUp + 0.3;
    if (disp.result) {
      let x = MARGIN + w - PAD - resW;
      pieces.forEach((p, k) => {
        if (p.id !== "fixed") {
          const h = p.box ? p.box.h : p.sup ? RES * SUP * 1.1 : RES * 1.05;
          const by = p.box ? (p.sup ? resultY - RAISE * RES - POWER_BOX_H * 0.68 : resultY - BOX_H * 0.78) : p.sup ? resultY - RAISE * RES - RES * SUP * ASC - 0.3 : resultY - RES * ASC - 0.3;
          hits.push({ id: p.id, x, y: by, width: p.w, height: h });
        }
        x += p.w + (k === 0 && pieces.length > 1 && disp.result!.format === "standard" ? 0.6 : 0);
      });
    }
    cursor += resRow;
    const h = cursor + PAD - top;
    panel = { x: MARGIN, y: top, w, h, indicatorsY, inputY, resultY, inputBox, pieces, runs };
    width = w;
    y = top + h;
  }
  const keyAt: { index: number; x: number; y: number }[] = [];
  if (d.keys.length) {
    if (d.display) y += KEYS_GAP;
    const perRow = d.keysPerRow ?? MAX_PER_ROW;
    d.keys.forEach((_, j) => {
      const col = j % perRow,
        row = Math.floor(j / perRow);
      const kx = MARGIN + col * (KEY_MM.width + KEY_MM.gap),
        ky = y + row * (KEY_MM.height + KEY_MM.gap);
      keyAt.push({ index: j, x: kx, y: ky });
      hits.push({ id: `key${j}`, x: kx, y: ky, width: KEY_MM.width, height: KEY_MM.height });
    });
    const rows = Math.ceil(d.keys.length / perRow),
      cols = Math.min(d.keys.length, perRow);
    width = Math.max(width, cols * KEY_MM.width + (cols - 1) * KEY_MM.gap);
    y += rows * KEY_MM.height + (rows - 1) * KEY_MM.gap;
  }
  return { width: width + 2 * MARGIN, height: y + MARGIN, panel, keyAt, hits, issues };
}
export const exportIssue = (e: Envelope) => layout(e).issues[0] ?? null;
export function warnings(e: Envelope): string[] {
  const out: string[] = [];
  const r = e.document.display?.result;
  if (r && r.format !== "decimal" && r.mantissa.state === "shown") {
    const a = Math.abs(Number(r.mantissa.text));
    if (!(a >= 1 && a < 10)) out.push(`The result ${show(r.mantissa.text)} is not between 1 and 10, so it is not standard form. A calculator never shows this; it is kept as typed.`);
  }
  const d = e.document.display;
  if (d && layout(e).panel!.w > d.widthMm + 0.01) out.push(`The display grew to ${Math.round(layout(e).panel!.w)} mm wide to hold its lines. Nothing is shrunk.`);
  return out;
}

/* ---------- Drawing ---------- */

/** A key cap's face: its label at a fixed size, powers raised, and S⇔D's arrow drawn. */
function keyFace(id: KeyId, cx: number, cy: number, ink: string): string {
  const base = cy + IN * 0.33;
  const text = (t: string, x: number, yy: number, size: number, italic = false, anchor = "middle") =>
    `<text x="${num(x)}" y="${num(yy)}" font-family="${FAMILY}" font-size="${num(size)}"${italic ? ' font-style="italic"' : ""} text-anchor="${anchor}" fill="${ink}">${esc(t)}</text>`;
  if (id === "×10^x") {
    const w = textWidth("×10", SMALL) + textWidth("x", SMALL * SUP);
    const x = cx - w / 2;
    return text("×10", x, base, SMALL, false, "start") + text("x", x + textWidth("×10", SMALL), base - RAISE * SMALL, SMALL * SUP, true, "start");
  }
  if (id === "x^2" || id === "x^y") {
    const p = id === "x^2" ? "2" : "y";
    const w = textWidth("x", IN) + textWidth(p, IN * SUP);
    const x = cx - w / 2;
    return text("x", x, base, IN, true, "start") + text(p, x + textWidth("x", IN) + 0.15, base - RAISE * IN, IN * SUP, p === "y", "start");
  }
  if (id === "S<>D") {
    const sw = textWidth("S", SMALL),
      dw = textWidth("D", SMALL),
      aw = 2.6,
      x = cx - (sw + aw + dw + 0.6) / 2,
      ay = base - SMALL * 0.3;
    const ax = x + sw + 0.3;
    const arrow = `<path d="M${num(ax + 0.7)} ${num(ay - 0.75)}L${num(ax)} ${num(ay - 0.3)}L${num(ax + 0.7)} ${num(ay + 0.15)}M${num(ax)} ${num(ay - 0.3)}H${num(ax + aw)}M${num(ax + aw - 0.7)} ${num(ay - 0.75)}L${num(ax + aw)} ${num(ay - 0.3)}L${num(ax + aw - 0.7)} ${num(ay + 0.15)}" fill="none" stroke="${ink}" stroke-width="0.25" stroke-linecap="round" stroke-linejoin="round"/>`;
    return text("S", x, base, SMALL, false, "start") + arrow + text("D", ax + aw + 0.3, base, SMALL, false, "start");
  }
  const label = id === "-" ? "−" : id === "(-)" ? "(−)" : id === "Ans" ? "Ans" : id;
  return text(label, cx, base, label.length > 1 && id !== "(-)" ? SMALL : IN);
}
export const keyText = (id: KeyId) => (id === "-" ? "−" : id === "(-)" ? "(−)" : id === "×10^x" ? "×10ˣ" : id === "x^2" ? "x²" : id === "x^y" ? "xʸ" : id === "S<>D" ? "S⇔D" : id);
const box = (x: number, y: number, w: number, h: number) =>
  `<rect x="${num(x)}" y="${num(y)}" width="${num(w)}" height="${num(h)}" rx="0.6" fill="white" stroke="black" stroke-width="0.3" stroke-dasharray="1.2 0.8"/>`;
const ariaText = (p: Part, marked: boolean, words: (t: string) => string) => (p.state === "shown" || (p.state === "hidden" && marked) ? words(p.text) : "a blank for pupils");
const inputWords = (t: string) => t.replace(/[*×]/g, " × ").replace(/\//g, " ÷ ").replace(/-/g, "−").replace(/\s+/g, " ").trim();

export function renderSvg(e: Envelope): string {
  const d = e.document,
    g = layout(e),
    marked = REVEALED.has(d),
    out: string[] = [`<rect width="${num(g.width)}" height="${num(g.height)}" fill="white"/>`];
  const words: string[] = [];
  if (g.panel && d.display) {
    const p = g.panel,
      disp = d.display;
    out.push(`<rect x="${num(p.x)}" y="${num(p.y)}" width="${num(p.w)}" height="${num(p.h)}" rx="1.6" fill="${PANEL_FILL}" stroke="black" stroke-width="${LINE}"/>`);
    if (disp.indicators)
      out.push(
        `<text x="${num(p.x + PAD)}" y="${num(p.indicatorsY)}" font-family="${FAMILY}" font-size="${num(SMALL)}" fill="#333333">D</text><text x="${num(p.x + PAD + textWidth("D", SMALL) + 1.5)}" y="${num(p.indicatorsY)}" font-family="${FAMILY}" font-size="${num(SMALL)}" fill="#333333">Math</text>`,
      );
    if (disp.input) {
      const inp = disp.input;
      if (inp.state === "shown") out.push(runSvg(p.runs, p.x + PAD, p.inputY, IN, "black").svg);
      else {
        const hit = g.hits.find((h) => h.id === "input")!;
        const bw = Math.max(runWidth(p.runs, IN) + 3, 30);
        // The box fills the input row, which is sized for its content (a stacked fraction is taller than BOX_H).
        out.push(box(p.x + PAD, hit.y, bw, hit.height));
        if (inp.state === "hidden" && marked) out.push(runSvg(p.runs, p.x + PAD + 1.5, p.inputY, IN, ANSWER_COLOUR).svg);
      }
      words.push(`input ${ariaText(inp, marked, inputWords)}`);
    }
    if (disp.result) {
      const gapAfter = disp.result.format === "standard" ? 0.6 : 0;
      let x = p.x + p.w - PAD - p.pieces.reduce((a, q) => a + q.w, 0) - gapAfter;
      const res: string[] = [];
      p.pieces.forEach((q, k) => {
        const size = q.sup ? RES * SUP : RES,
          yy = q.sup ? p.resultY - RAISE * RES : p.resultY;
        if (q.box) {
          const by = q.sup ? p.resultY - RAISE * RES - POWER_BOX_H * 0.68 : p.resultY - BOX_H * 0.78;
          out.push(box(x, by, q.box.w, q.box.h));
          if (q.state === "hidden" && marked) out.push(`<text x="${num(x + q.box.w / 2)}" y="${num(yy)}" font-family="${FAMILY}" font-size="${num(size)}" text-anchor="middle" fill="${ANSWER_COLOUR}">${esc(q.text)}</text>`);
        } else if (q.id === "fixed" && q.text === "×10") {
          out.push(`<text x="${num(x + OP_PAD * RES)}" y="${num(yy)}" font-family="${FAMILY}" font-size="${num(size)}" fill="black">×</text>`);
          out.push(`<text x="${num(x + textWidth("×", RES) + 2 * OP_PAD * RES)}" y="${num(yy)}" font-family="${FAMILY}" font-size="${num(size)}" fill="black">10</text>`);
        } else out.push(`<text x="${num(x)}" y="${num(yy)}" font-family="${FAMILY}" font-size="${num(size)}" fill="black">${esc(q.text)}</text>`);
        res.push(q.id === "fixed" ? (q.text === "E" ? "E" : "× 10 to the power") : q.state === "shown" || (q.state === "hidden" && marked) ? q.text : "a blank for pupils");
        x += q.w + (k === 0 ? gapAfter : 0);
      });
      words.push(`result ${res.join(" ")}`);
    }
  }
  if (d.keys.length) {
    const kw: string[] = [];
    for (const k of g.keyAt) {
      const key = d.keys[k.index],
        cx = k.x + KEY_MM.width / 2,
        cy = k.y + KEY_MM.height / 2;
      const dashed = key.state !== "shown";
      out.push(`<rect x="${num(k.x)}" y="${num(k.y)}" width="${KEY_MM.width}" height="${KEY_MM.height}" rx="1.2" fill="white" stroke="black" stroke-width="${dashed ? 0.3 : LINE}"${dashed ? ' stroke-dasharray="1.2 0.8"' : ""}/>`);
      if (key.state === "shown") out.push(keyFace(key.key as KeyId, cx, cy, "black"));
      else if (key.state === "hidden" && marked) out.push(keyFace(key.key as KeyId, cx, cy, ANSWER_COLOUR));
      kw.push(key.state === "shown" || (key.state === "hidden" && marked) ? keyText(key.key as KeyId) : "a blank key");
    }
    words.push(`keys ${kw.join(", ")}`);
  }
  const label = `Calculator ${d.display ? "display" : "keys"}: ${words.join("; ")}`;
  return boldLines(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${num(g.width)}mm" height="${num(g.height)}mm" viewBox="0 0 ${num(g.width)} ${num(g.height)}" role="img" aria-label="${esc(label)}">${out.join("")}</svg>`,
    d.lines,
  );
}

/* ---------- Editor links ---------- */

export const MAX_LINK_LENGTH = 16_000;
export const LINK_PREFIX = "#calculator-display=";
export const linkHash = (e: Envelope) => LINK_PREFIX + toBase64Url(canonical(e));
export function editorLink(e: Envelope, base: string): string | null {
  const url = new URL(base);
  url.pathname = url.pathname.replace(/(\/tools(\/[^/]*)?)?\/?$/, "/") + "tools/calculator-display";
  url.search = "";
  url.hash = linkHash(e);
  return url.href.length <= MAX_LINK_LENGTH ? url.href : null;
}
export function decodeLinkHash(hashText: string): Envelope {
  if (!hashText.startsWith(LINK_PREFIX) || !/^[A-Za-z0-9_-]+$/.test(hashText.slice(LINK_PREFIX.length)) || hashText.length > MAX_LINK_LENGTH)
    throw Error("This is not a supported calculator display link. Open an editable file instead.");
  try {
    const binary = atob(hashText.slice(LINK_PREFIX.length).replaceAll("-", "+").replaceAll("_", "/"));
    return parseFile(new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(binary, (c) => c.charCodeAt(0))));
  } catch {
    throw Error("This calculator display link could not be read. Open an editable file instead.");
  }
}
