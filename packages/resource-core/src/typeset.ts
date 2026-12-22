/**
 * Maths typesetting for question text (worksheet and booklet `notation: "maths"`).
 *
 * A teacher or a model types maths with an ordinary keyboard: x^2, -3, <=, sqrt 16, pi, 3 x 4.
 * With typesetting on, that text prints as a maths paper prints it: x², −3, ≤, √16, π, 3 × 4, and
 * lower-case letters used as maths (x, 2n + 1, f(x)) in italic. It is a pure rewrite of the text
 * into characters and markup the renderers already print ({3/4} fractions and *italic*), so the
 * SVG pages, PDF and Word file all print the same thing, and nothing is calculated or changed in
 * the saved file: only the printed copy is typeset.
 *
 * The rules are deliberately cautious. Prose stays as typed: hyphenated words, ranges (3-5),
 * point labels (A, ABC), units after a number (5 m, 3 cm), ordinals (2nd), part labels ((a)) and
 * function names (sin) stay upright. A power other than 2 or 3 keeps its caret (x^4), because
 * Inter holds no other superscript digits.
 */
import { COLUMN_VECTOR, FRACTION, pupilBoxes } from "./text";
import { advance } from "./metrics";
import { UPRIGHT, WORDS } from "./prose-words";

const OPERATOR = "=+−×÷<>≤≥≠±";
const OPERATOR_TOKEN = new RegExp(`^[${OPERATOR}]$`);



/** Character rewrites that are safe anywhere printed text appears, fractions and bold included. */
export function typesetSymbols(s: string): string {
  return (
    s
      .replace(/<=/g, "≤")
      .replace(/>=/g, "≥")
      .replace(/!=/g, "≠")
      .replace(/\+\/-|\+-(?=\s|\d)/g, "±")
      .replace(/\bsqrt\s*(?=[\d(a-zπ])/g, "√")
      .replace(/(?<![A-Za-z])pi(?![A-Za-z-])/g, "π")
      .replace(/\^(?:\(2\)|2(?!\d))/g, "²")
      .replace(/\^(?:\(3\)|3(?!\d))/g, "³")
      // 3 x 4: a lone x between two numbers is a times sign.
      .replace(/(\d) x (?=\d)/g, "$1 × ")
      // A sign: at the start, after a space, a bracket, a slash or an operator, before a number,
      // a bracket, a root, π or a short letter run (-x, -ab). Not inside words (well-known).
      .replace(new RegExp(`(^|[\\s([{/${OPERATOR}])-(?=[\\d.(√π{]|[a-z]{1,2}(?![a-z]))`, "g"), "$1−")
      // A spaced binary minus between maths atoms: 7 - 3, x - 2, (x + 1) - 4.
      .replace(/(\d|\)|\}|[²³]|(?<![A-Za-z])[a-z]) - (?=[\d(√π{−]|[a-z](?![a-z]))/g, "$1 − ")
      // An unspaced minus after a letter or bracket: x-3, 2x-1, (x+1)-y. A digit-digit hyphen is a range.
      .replace(/((?<![A-Za-z])[a-z]|\)|\}|[²³])-(?=\d|\(|\{|[a-z](?![a-z]))/g, "$1−")
  );
}

/** Italic markup for the maths letters in one stretch of plain text (no markup or fractions in it). */
const UNIT_LETTERS = "(?:mm|cm|m|km|g|kg|mg|ml|cl|l|s|h|N|W|mW)[²³]?";
/** A stacked fraction or mixed number as typed: {3/4}, 2{1/2}. */
const STACKED_NUMBER = /^[−-]?\d*\{\d+\/\d+\}$/;
const COMPOUND_UNIT = new RegExp(`^${UNIT_LETTERS}(\\/${UNIT_LETTERS})?$`);
/** A rate with a word before the slash: newtons/m², litres/min, people/km². */
const WORD_RATE = new RegExp(`^[A-Za-z]{4,}\\/(?:${UNIT_LETTERS}|min|hour|day|week|year)$`);
/**
 * An answer line's suffix that is all units prints upright: cm³, g/cm³, p, newtons/m², g per m², litres per minute, m/s².
 * Each word is a unit (UNIT_LETTERS or p), a word of four or more letters, "per", or a rate of those.
 */
const SUFFIX_UNIT_WORD = new RegExp(`^(?:${UNIT_LETTERS}|p|per|[A-Za-z]{4,})(?:\\/(?:${UNIT_LETTERS}|[A-Za-z]{3,}))?$`);
const unitSuffix = (v: string) => {
  const words = v.trim().split(/\s+/);
  return words.length <= 4 && words.every((w) => SUFFIX_UNIT_WORD.test(w));
};

function italicLetters(s: string, offset = 0, event: boolean[] = [], before = "", fn: FunctionNames = { at: [], letters: new Set() }): string {
  const tokens = s.split(/(\s+)/);
  const words = tokens.map((t, i) => ({ t, i })).filter((w) => w.t && !/^\s+$/.test(w.t));
  const out = [...tokens];
  const starts: number[] = [];
  tokens.reduce((pos, t, i) => ((starts[i] = pos), pos + t.length), 0);
  words.forEach((w, k) => {
    // The first word's previous word may be the protected run just before this stretch (a fraction: {1/2} m).
    const prev = words[k - 1]?.t ?? (/^\s/.test(s) ? before : "");
    const next = words[k + 1]?.t ?? "";
    const m = w.t.match(/^([([“‘]*)(.*?)([.,;:?!)\]”’]*)$/)!;
    const [, lead, core, tail] = m;
    if (!core) return;
    const byOperator = OPERATOR_TOKEN.test(prev) || OPERATOR_TOKEN.test(next);
    // Part labels such as (a) and (ii) stay upright.
    if (lead === "(" && tail.startsWith(")") && /^([a-z]|[ivx]+)$/.test(core) && !byOperator) return;
    // x-axis, y-coordinate, x-value: the letter is maths.
    const axis = core.match(/^([a-z])-(axis|axes|coordinate|coordinates|value|values|intercept)$/);
    if (axis) {
      out[w.i] = `${lead}*${axis[1]}*-${axis[2]}${tail}`;
      return;
    }
    // A unit stays upright: any rate (g/cm³, m/s), and a plain unit (g, cm³) after a number. An answer
    // line's suffix that is only a unit is handled in typesetValue. Density pages printed g in the
    // maths serif (22 Nov 2026).
    const unit = core.match(COMPOUND_UNIT);
    // A stacked fraction or mixed number ({3/4} m, 2{1/2} kg) is a number too (NP9 engine families, 15 Dec 2026).
    if (unit && (unit[1] || /^[−-]?[\d.,]*\d$/.test(prev) || (STACKED_NUMBER.test(prev) && !byOperator))) return;
    // A rate named with a word (newtons/m², pounds/kg), and a unit beside "per" (g per m², 300 g per m²), is upright (22 Dec 2026).
    if (WORD_RATE.test(core) || (unit && !byOperator && (/^per$/i.test(prev) || /^per$/i.test(next)))) return;
    // Thousands of pounds (£000s, $000s) and money amounts with an s are units, not × s.
    if (/^[£$€]\d*0s$/.test(core)) return;
    // A square or cubic metre named on its own (to get m², 1000 cm² used as m²) is a unit when the same text names
    // other area or volume units (cm², 6 m², N/m²); without them, or beside an operator, m² is algebra (NP17.14 teacher
    // note printed an italic m, 16 Dec 2026).
    if (/^m[²³]$/.test(core) && !byOperator && /(?:\d\s?|[ckm])m[²³]|\/m[²³]/.test(s)) return;
    // Tens and decades (How many 10s?, the 1990s) are words, not 10 × s (NP14.03 teacher note, 16 Dec 2026); "to get
    // 10s" after collecting 4s + 6s stays algebra.
    if (!byOperator && (/^\d{3}0s$/.test(core) || (/^\d*0s$/.test(core) && /^(many|the|in|of|few|some|several)$/i.test(prev)))) return;
    // An amount in pence (40p, 2.5p) is not maths; beside an operator (3p + 2, 2p = 10) it is algebra.
    if (/^\d+(\.\d+)?p$/.test(core) && !byOperator) return;
    // A short product of letters beside an operator (mx ± c, ab = 6) is maths; a short word is not.
    if (/^[a-z]{2,3}$/.test(core) && byOperator && !/^[−-]?[\d.,]*\d$/.test(prev) && !event[offset + starts[w.i] + lead.length] && !WORDS.has(core) && !UPRIGHT.has(core)) {
      out[w.i] = `${lead}*${core}*${tail}`;
      return;
    }
    // A function's name on its own ("the function f") prints upright, as its calls do.
    if (/^[fgh]$/.test(core) && fn.letters.has(core) && !byOperator) return;
    if (/^[a-z]$/.test(core)) {
      // A unit after a number (5 m, 3 g) stays upright; so does the word "a" unless it is maths (a = 3).
      // After a fraction only when no operator is beside it: {1/2} x + 3 is algebra, 2{1/2} m is a length.
      const afterNumber = /^[−-]?[\d.,]*\d%?$/.test(prev) || (STACKED_NUMBER.test(prev) && !byOperator);
      // A part or option named in prose (part b, Option c) is a label.
      const named = /^(part|option)$/i.test(prev);
      if ((core === "a" && !byOperator) || afterNumber || named) return;
      out[w.i] = `${lead}*${core}*${tail}`;
      return;
    }
    // A question or paper label (Q3a, A4) is not maths.
    if (/^[A-Z]+\d/.test(core)) return;
    const mathsy = /\d/.test(core) || new RegExp(`[${OPERATOR}²³√π^]`).test(core) || /[a-z]\(/.test(core);
    if (!mathsy) return;
    const body = core.replace(/[a-z]+/g, (run, at: number, whole: string) => {
      if (run.length > 3 || UPRIGHT.has(run)) return run;
      // A function's name (f(x), fg(3)) stays upright.
      if (fn.at[offset + starts[w.i] + lead.length + at]) return run;
      if (run.length > 1 && event[offset + starts[w.i] + lead.length + at]) return run;
      // Joined to a capital or a longer word (Q3a, 3D): leave it.
      if (/[A-Z]/.test(whole[at - 1] ?? "") || /[A-Z]/.test(whole[at + run.length] ?? "")) return run;
      return `*${run}*`;
    });
    out[w.i] = `${lead}${body}${tail}`;
  });
  return out.join("");
}

/**
 * Markup segments (**bold**, *italic*), fractions, column vectors, recurring-decimal dots (dot{4}), vector arrows
 * (vec{CA}), roots (sqrt{43.56}, sqrt[3]{x}, sqrt{{a/b}}, whose radicand styles its own letters), upright text (up{cm})
 * answer boxes (box{<}), bracketed fractions (paren{a/b}) and line breaks (br{}): their letters are left as they are.
 */
const PROTECTED = new RegExp(
  `(\\*\\*.+?\\*\\*|\\*.+?\\*|(?<![A-Za-z])\\\\?(?:dot|vec|sqrt(?:\\[[^[\\]{}]{1,3}\\])?|up)\\{(?:[^{}]|\\{[^{}]{0,60}\\}){1,60}\\}|${FRACTION.source}|${COLUMN_VECTOR.source}|(?<![A-Za-z])\\\\?box\\{[^{}]{0,3}\\}|(?<![A-Za-z])paren\\{[^{}]{1,25}\\}|(?<![A-Za-z])\\\\?br\\{\\})`,
  "g",
);

/** Web addresses print exactly as typed. */
const ADDRESS = /(?:https?:\/\/|www\.)\S+/g;

/** One printed string typeset: symbols everywhere, italic maths letters outside markup and fractions. */
export function typesetText(source: string, italic = true): string {
  let out = "";
  let at = 0;
  for (const m of source.matchAll(ADDRESS)) {
    out += typesetPlain(source.slice(at, m.index), italic) + m[0];
    at = m.index + m[0].length;
  }
  return out + typesetPlain(source.slice(at), italic);
}

function typesetPlain(source: string, italic: boolean): string {
  const s = typesetSymbols(source);
  if (!italic) return s;
  const event = eventSpans(s);
  const fn = functionNames(s);
  let out = "";
  let at = 0;
  let before = "";
  for (const m of s.matchAll(PROTECTED)) {
    out += italicLetters(s.slice(at, m.index), at, event, before, fn) + m[0];
    at = m.index + m[0].length;
    before = m[0];
  }
  return out + italicLetters(s.slice(at), at, event, before, fn);
}

/**
 * The characters inside a closed P( ): the words there name an event (P(not red), P(red or blue)),
 * so they stay upright words, not maths letters (rule N16). An unclosed P( marks nothing.
 */
function eventSpans(s: string): boolean[] {
  const mask: boolean[] = [];
  for (const m of s.matchAll(/(?<![A-Za-z])P\(/g)) {
    let depth = 1;
    let end = m.index + 2;
    for (; end < s.length && depth > 0; end++) depth += s[end] === "(" ? 1 : s[end] === ")" ? -1 : 0;
    if (depth === 0) for (let i = m.index + 2; i < end - 1; i++) mask[i] = true;
  }
  return mask;
}

/**
 * Function names print upright, as exam papers print them: f(x), g(3), fg(x), gf(2), ff(x), f⁻¹(x), f^-1(x). A name is one
 * to three of the letters f, g and h straight before a bracket (or before an inverse's −1 and a bracket), not after a
 * letter, and only when the bracket does not hold the same letter on its own: h(h + 3) is h times a bracket, not a
 * function. Once a letter is a function's name in a text, the letter on its own there is that function too ("The function
 * f is such that f(x) = 2x"). `at` marks the names' characters; `letters` holds the function letters.
 */
type FunctionNames = { at: boolean[]; letters: Set<string> };
const FUNCTION_CALL = /(?<![A-Za-z*])([fgh]{1,3})(?=\(|\^(?:\{[−-]1\}|[−-]1)\(|⁻¹)/g;
function functionNames(s: string): FunctionNames {
  const at: boolean[] = [];
  const letters = new Set<string>();
  for (const m of s.matchAll(FUNCTION_CALL)) {
    const open = s.indexOf("(", m.index + m[1].length);
    if (open >= 0) {
      let depth = 0;
      let end = open;
      for (; end < s.length; end++) {
        depth += s[end] === "(" ? 1 : s[end] === ")" ? -1 : 0;
        if (depth === 0) break;
      }
      const inside = s.slice(open + 1, end).replace(/\*/g, "");
      if ([...m[1]].some((c) => new RegExp(`(?<![A-Za-z])${c}(?![A-Za-z(])`).test(inside))) continue;
    }
    for (let i = 0; i < m[1].length; i++) at[m.index + i] = true;
    for (const c of m[1]) letters.add(c);
  }
  return { at, letters };
}

/** A no-break space: Word and the page layout both keep the words either side of it on one line. */
export const NBSP = "\u00a0";
/** What a token prints, without its markup: "*x*" is x, "{1/2}" is 1/2. */
const visible = (t: string) => t.replace(/\*/g, "").replace(/[{}]/g, "");
/** A number as printed: −3, 2.5, 40%, {1/2}, 2{1/2}, *x*-free. Trailing punctuation allowed. */
const NUMBER = /^[(]?[−-]?(\d+([.,]\d+)?%?|\d*\{[^{}/]+\/[^{}/]+\})[)]?[²³]?[.,;:?!]*$/;
const UNIT = /^(mm|cm|m|km|g|kg|mg|ml|cl|l|litres?|s|mins?|hours?|days?|weeks?|years?|°C?|%|p|pence|£)[.,;:?!)]*$/;
/** A maths operator token, spaced on both sides in typed text. */
const OPERATOR_SPACED = new RegExp(`^[${OPERATOR}]$`);
/** A short maths operand: a number, a maths letter or a short term such as 2*x* or *x*². */
const operand = (t: string) => visible(t).length <= 8 && (NUMBER.test(t) || /^[(]?[−-]?\d*(\*[a-z]{1,3}\*)+[²³]?[)]?[.,;:?!]*$/.test(t) || /^[(]?\d*[a-z][²³]?[)]?[.,;:?!]*$/.test(visible(t)) && t.includes("*"));
/** A glued run never grows past this many printed characters, nor past GLUE_MAX_MM at body size. */
const GLUE_MAX = 24;
/**
 * The narrowest flowing text on a sheet is about 51 mm (steps inside a part in a half-width
 * booklet card), so a glued run stays under 44 mm, measured in bold (the widest style) at 11 pt.
 */
const GLUE_MAX_MM = 44;
const BODY_MM = 11 * (25.4 / 72);
const runMm = (t: string) => [...visible(t)].reduce((w, c) => w + advance(c, "bold"), 0) * BODY_MM;

/**
 * Line breaks that read badly are prevented with no-break spaces (Tim, A7 marking, 15 Nov 2026):
 * - the last word of a paragraph never sits alone on a new line when it is a number or a short
 *   word ("… gradient of the line is" / "−2." is not allowed);
 * - a range stays together: "−1 to 1", "3 to 5";
 * - a number keeps its unit: "5 cm", "40 %";
 * - a short equation or expression stays on one line: "y = 2*x* + 1", "*x* = 3";
 * - a maths letter keeps its movement arrow: "*x* →", "*y* ↑".
 * Each glued run is at most 24 printed characters, so it still fits the narrowest card.
 */
export function keepTogether(source: string): string {
  if (source.includes("\n")) return source.split("\n").map(keepTogether).join("\n");
  // Leading and trailing spaces stay. A list's wide gap after a comma (booklet rule N47, "4,   7,   9") stays as wide as
  // it was written, and the words between gaps are kept together on their own; other repeated spaces print as one.
  const [, lead, core, trail] = source.match(/^( *)(.*?)( *)$/s)!;
  if (/, {2}/.test(core)) return lead + core.split(/(?<=,)( {2,})/).map((part, i) => (i % 2 ? part : keepTogether(part))).join("") + trail;
  if (lead || trail || / {2}/.test(core)) return lead + keepTogether(core.replace(/ {2,}/g, " ")) + trail;
  const words = source.split(" ");
  if (words.length < 2) return source;
  const glue = new Array<boolean>(words.length - 1).fill(false);
  // Ranges and units.
  for (let i = 0; i < words.length - 1; i++) {
    const [a, b, c] = [words[i], words[i + 1], words[i + 2]];
    if (NUMBER.test(a) && b === "to" && c !== undefined && NUMBER.test(c)) glue[i] = glue[i + 1] = true;
    if (/^[−-]?\d+([.,]\d+)?$/.test(a) && b !== undefined && UNIT.test(b)) glue[i] = true;
    // A movement heading keeps its arrow: "*x* →", "*y* ↑" (A7.03, 17 November 2026).
    if (/^\*[a-z]\*$/.test(a) && b !== undefined && /^[→←↑↓][.,;:?!)]*$/.test(b)) glue[i] = true;
  }
  // Short equations and expressions: operand (operator operand)+.
  for (let i = 0; i < words.length; i++) {
    if (!operand(words[i])) continue;
    let j = i;
    while (j + 2 < words.length && OPERATOR_SPACED.test(visible(words[j + 1])) && operand(words[j + 2])) j += 2;
    if (j === i) continue;
    const length = words.slice(i, j + 1).reduce((t, w) => t + visible(w).length + 1, -1);
    if (length <= GLUE_MAX) for (let k = i; k < j; k++) glue[k] = true;
    i = j;
  }
  // The last word: a number or a short word never starts a line on its own.
  const last = visible(words[words.length - 1]).replace(/[.,;:?!)"”’]+$/, "");
  const lastGlue = !!words[words.length - 1] && (NUMBER.test(words[words.length - 1]) || last.length <= 3);
  if (lastGlue) glue[words.length - 2] = true;
  // A glued run too long to fit the narrowest card is not glued at all (a half-glued equation
  // could leave its last number alone); only the last-word rule is kept, when that pair fits.
  const fits = (a: number, b: number) => {
    const joined = words.slice(a, b + 1).join(" ");
    return visible(joined).length <= GLUE_MAX && runMm(joined) <= GLUE_MAX_MM;
  };
  for (let i = 0; i < glue.length; ) {
    if (!glue[i]) {
      i++;
      continue;
    }
    let j = i;
    while (j < glue.length && glue[j]) j++;
    // Words i to j are one run.
    if (!fits(i, j)) {
      for (let k = i; k < j; k++) glue[k] = false;
      if (lastGlue && j === words.length - 1 && fits(j - 1, j)) glue[j - 1] = true;
    }
    i = j;
  }
  let out = words[0];
  for (let i = 1; i < words.length; i++) out += (glue[i - 1] ? NBSP : " ") + words[i];
  return out;
}

/** Printed keys whose text takes italic maths letters, and those that print in bold (symbols only). */
const BODY = new Set(["text", "prefix", "suffix", "answer", "before", "items", "options", "objective", "instruction", "keyIdea", "didYouKnow", "coverNote", "meaning", "remember", "learn", "next", "columns", "question", "watch", "ask"]);
/** Printed keys that wrap as paragraphs; answer lines, options, cells and headings stay as typed. */
const FLOWING = new Set(["text", "items", "objective", "instruction", "keyIdea", "didYouKnow", "coverNote", "meaning", "remember", "learn", "next", "question"]);
const HEADINGS = new Set(["title", "heading", "label", "word", "startBanner", "endBanner"]);

function typesetValue(v: unknown, key: string, maths = true): unknown {
  if (typeof v === "string") {
    if (!maths) return FLOWING.has(key) ? keepTogether(v) : v;
    // An answer line's unit suffix ("g", "cm³", "g/cm³") prints upright.
    if (key === "suffix" && (COMPOUND_UNIT.test(v.trim()) || unitSuffix(v))) return typesetSymbols(v);
    return BODY.has(key) ? (FLOWING.has(key) ? keepTogether(typesetText(v)) : typesetText(v)) : HEADINGS.has(key) ? typesetText(v, false) : v;
  }
  if (Array.isArray(v)) return v.map((x) => typesetValue(x, key, maths));
  if (v && typeof v === "object") {
    // A table cell ({text, state}) prints on one line, as typed.
    const cell = "state" in v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "diagram" || k === "working" || k === "teacherNotes" ? x : typesetValue(x, cell && k === "text" ? "answer" : k, maths)]));
  }
  return v;
}

/** Printed copies already typeset, so a renderer that calls another does not typeset twice. */
const printed = new WeakSet<object>();

/**
 * The copy of a worksheet or booklet the renderers print: with maths notation, its printed text
 * typeset. In every document, flowing text keeps short last words, ranges and short equations on
 * one line (keepTogether). The saved document is never changed.
 */
export function typesetForPrint<T extends { document: { notation?: string } }>(resource: T): T {
  if (printed.has(resource)) return resource;
  // Plain text is printed as typed, except that its line breaks never read badly (keepTogether).
  const copy = { ...resource, document: typesetValue(resource.document, "", resource.document.notation === "maths") as T["document"] };
  printed.add(copy);
  return copy;
}

function emptyBoxes(v: unknown, key = ""): unknown {
  if (typeof v === "string") return pupilBoxes(v);
  if (Array.isArray(v)) return v.map((x) => emptyBoxes(x, key));
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, k === "diagram" ? x : emptyBoxes(x, k)]));
  return v;
}
/**
 * The copy a view prints: on the pupil copy every answer box (box{<}) is emptied, so its saved symbol prints on the
 * answers copy only, wherever the box is (text, a table cell, an option). A document with no box is returned unchanged.
 */
export function boxesForView<T extends { document: unknown }>(resource: T, view: string | undefined): T {
  if (view === "answers" || !JSON.stringify(resource.document).includes("box{")) return resource;
  const copy = { ...resource, document: emptyBoxes(resource.document) as T["document"] };
  printed.add(copy);
  return copy;
}
