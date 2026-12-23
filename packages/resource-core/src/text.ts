import { advance, MATHS_FONT, MATHS_SCALE, type FontStyle } from "./metrics";
import { PROSE_WORDS } from "./prose-words";

/** SVG attributes for a maths letter: the exam paper's serif italic. */
const MATHS_ATTR = ` font-family="'${MATHS_FONT}'" font-style="italic"`;

/**
 * A run of text in one style. Markup: **bold** and *italic*; everything else prints as typed.
 * With maths notation on (a worksheet's `notation: "maths"`), {3/4} is a stacked fraction: a run
 * whose `frac` holds the numerator and denominator, printed one above the other; and a power
 * x^5, x^-2, x^n or x^{2n} is a raised run (`sup`), printed smaller above the baseline; and a subscript
 * h_n, x_1 or h_{n+1} on a single letter is a lowered run (`sub`), printed smaller below it; a recurring-decimal digit
 * dot{4} (0.3dot{4}dot{6} is 0.3464646...) is a run marked `dot`, printed with a dot above it; and a vector vec{CA}
 * (or a typeset *CA* followed by the combining arrow U+20D7) is a maths-letter run marked `arrow`, printed with one
 * arrow across all its letters; and a square root sqrt{43.56} is a run marked `root` holding the radicand, printed
 * after a drawn radical sign whose bar (vinculum) runs across the whole radicand.
 */
export type Run = {
  text: string;
  style: FontStyle;
  /**
   * A stacked fraction or column vector; `paren` puts it in tall round brackets (paren{a/b}), `root` puts the whole fraction
   * under a radical (sqrt{{a/b}}), `index` is its root index.
   */
  frac?: { num: string; den: string; vector?: true; paren?: true; root?: true; index?: string };
  sup?: boolean;
  sub?: boolean;
  /** A power of a power (12^{50^2}): raised again, smaller, above a raised run. Always with `sup`. */
  sup2?: true;
  /**
   * A fractional index (27^{2/3}): a small stacked fraction in the exponent. Always with `sup`; `text` holds the index written
   * flat ("2/3"), which is what a reader that does not draw it prints.
   */
  ifrac?: { num: string; den: string; sign?: string };
  dot?: true;
  arrow?: true;
  root?: true;
  /** An answer box (box{}): `text` holds its saved symbol, printed on the answers copy only. */
  box?: true;
};
export type Line = Run[];

/** Stacked fractions: digits at this share of the body size, with this much side padding (mm). */
export const FRAC_SCALE = 1;
export const FRAC_PAD = 0.8;
/** A paragraph holding a stacked fraction has lines this many body sizes high (ordinary: 1.4). */
export const FRAC_LINE = 2.4;
/**
 * Room below a lettered option that holds a fraction. Word draws a denominator a little below
 * its exact line and clips it at the foot of a table cell (real-Word check, 11 November 2026).
 */
export const FRAC_FOOT = 1;
/**
 * One piece of a fraction part: a character other than a brace or slash, or a braced power or subscript (^{1/2}, _{n+1}),
 * or a root, a root with an index or an upright stretch (sqrt{3}, sqrt[3]{x}, up{cm}), each with its braces.
 */
const FRACTION_PIECE = "(?:[^{}/]|[\\^_]\\{(?:[^{}]|\\{[^{}]{1,8}\\}){1,12}\\}|(?<![A-Za-z])\\\\?(?:sqrt(?:\\[[^[\\]{}]{1,3}\\])?|up)\\{[^{}/]{1,30}\\})";
/**
 * {numerator/denominator}: one slash at the top level, up to 30 pieces a side (FRACTION_PIECE: a power, subscript, root or
 * upright stretch counts as one). Before 22 Dec 2026 a side was 12 characters with no braces.
 */
export const FRACTION = new RegExp(`\\{(${FRACTION_PIECE}{1,30})\\/(${FRACTION_PIECE}{1,30})\\}`, "g");
/**
 * A column vector with maths notation on: [3;−2] prints as an exam paper's column vector, its two entries stacked in
 * one pair of tall brackets (translations, GM13.01). Each entry is a number (up to three digits, optionally with up
 * to two decimal places) or a single letter, each with an optional minus sign, so ordinary text with square
 * brackets ([see;also], [ab;cd]) is never read as one. It is a stacked pair like a fraction (a `frac` run marked `vector`), with
 * brackets in place of the bar, so it takes a fraction's line height everywhere.
 */
export const COLUMN_VECTOR = /\[([−-]?(?:\d{1,3}(?:\.\d{1,2})?|[a-z]));([−-]?(?:\d{1,3}(?:\.\d{1,2})?|[a-z]))\]/g;
/** One column vector anywhere in a text (not global, so it is safe to `test`). */
const HAS_VECTOR = new RegExp(COLUMN_VECTOR.source);
/** Room each side of a column vector for its bracket (mm, at 11 pt). */
export const VECTOR_BRACKET = 1.3;
/** A raised power prints at this share of the text size, its baseline this share of the size up. */
export const SUP_SCALE = 0.7;
export const SUP_RAISE = 0.36;
/** A power with maths notation on: ^5, ^-2, ^n, or a braced one such as ^{2n} or ^{-1}. */
const POWER = /\^(?:\{((?:[^{}]|\{[^{}]{1,6}\}){1,12})\}|([−-]?\d{1,3}(?!\d)|[−-]?[a-z](?![a-z])))/g;
/** A subscript prints at a raised power's size, its baseline this share of the text size down. */
export const SUB_DROP = 0.2;
/**
 * A subscript with maths notation on: _n, _1, _12, or a braced one such as _{n+1}. It counts only straight after a single
 * letter (h_n, x_1, u_{n−1}, *h*_*n*, 0.45h_n), never inside a word, so snake_case words (total_score, x_axis, file_2)
 * print as typed.
 */
const SCRIPT = new RegExp(`${POWER.source}|_(?:\\{([^{}]{1,8})\\}|(\\d{1,2}(?!\\d)|[a-z](?![a-z])))`, "g");
/**
 * A lone letter at the end of a run's text: no letter or underscore before it, though a number may be (0.45h_n, 2x_1), as
 * long as that number does not follow a letter (h2o_x stays as typed).
 */
const LONE_BASE = /(?<![A-Za-z_][\d.]*)[A-Za-z]$/;
/** A subscript's typeset letters on a lone (or typeset) letter: x_*n*, *h*_{*n*+1}. */
const SUB_BASE_ITALIC = /((?<![A-Za-z_][\d.]*)\*[A-Za-z]\*|(?<![A-Za-z_][\d.]*)[A-Za-z])_\*([a-z])\*/g;
const SUB_BASE_BRACED = /((?<![A-Za-z_][\d.]*)\*[A-Za-z]\*|(?<![A-Za-z_][\d.]*)[A-Za-z])_\{([^{}]{1,16})\}/g;
/** Splits each plain run at its powers and subscripts: each becomes a raised or lowered run in the same style. */
function powerRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    if (r.frac || r.root || !/[\^_]/.test(r.text)) {
      out.push(r);
      continue;
    }
    let at = 0;
    for (const m of r.text.matchAll(SCRIPT)) {
      const sub = m[0][0] === "_";
      let before = r.text.slice(at, m.index);
      if (sub) {
        // The base is a lone letter just before the underscore in this run, or a typeset letter (*h*) that is the run before.
        const prev = out[out.length - 1];
        const inText = LONE_BASE.test(r.text.slice(0, m.index));
        const typesetBase = m.index === 0 && !!prev && !prev.frac && !prev.sup && !prev.sub && (prev.style === "italic" || prev.style === "maths") && /^[A-Za-z]$/.test(prev.text);
        if (!inText && !typesetBase) continue;
        if (inText) {
          // The base letter prints as a maths letter, as a typeset letter does.
          if (before.length > 1) out.push({ text: before.slice(0, -1), style: r.style });
          out.push({ text: before.slice(-1), style: r.style === "bold" ? "bold" : "maths" });
          before = "";
        }
      }
      if (before) out.push({ text: before, style: r.style });
      // Letters in a power or subscript print in italic, as maths letters do; digits and signs stay upright.
      const script = sub ? m[3] ?? m[4] : m[1] ?? m[2];
      if (!sub && m[1] !== undefined) {
        out.push(...indexRuns(script, r.style));
        at = m.index + m[0].length;
        continue;
      }
      for (const piece of script.replace(/-/g, "−").match(/[A-Za-z]+|[^A-Za-z]+/g) ?? [])
        out.push({ text: piece, style: /[A-Za-z]/.test(piece) ? "maths" : r.style, ...(sub ? { sub: true } : { sup: true }) });
      at = m.index + m[0].length;
    }
    if (at < r.text.length) out.push({ text: r.text.slice(at), style: r.style });
  }
  return out;
}

/** Raised runs for a power's text: letters as maths letters, digits and signs in the run's style. */
const raised = (text: string, style: FontStyle, extra: Partial<Run> = {}): Run[] =>
  (text.replace(/-/g, "−").match(/[A-Za-z]+|[^A-Za-z]+/g) ?? []).map((piece) => ({ text: piece, style: /[A-Za-z]/.test(piece) ? "maths" : style, sup: true, ...extra }));
/** A fractional index: an optional sign, then a number or a letter over a number or a letter (2/3, −1/2, 1/n). */
const INDEX_FRACTION = /^([−-]?)(\d{1,3}|[a-z])\/(\d{1,3}|[a-z])$/;
/**
 * A braced power ^{...}: a fractional index (27^{2/3}) is one raised run marked `ifrac`, drawn as a small stacked fraction;
 * a power of a power (12^{50^2}, 2^{3^{n}}) is raised once and its own power raised again (`sup2`); anything else is raised
 * as written, as before.
 */
function indexRuns(script: string, style: FontStyle): Run[] {
  const f = script.replace(/\s+/g, "").match(INDEX_FRACTION);
  if (f) {
    const sign = f[1] ? "−" : "";
    return [{ text: `${sign}${f[2]}/${f[3]}`, style, sup: true, ifrac: { num: f[2], den: f[3], ...(sign ? { sign } : {}) } }];
  }
  const nested = script.match(/^([^^{}]+)\^(?:\{([^{}]{1,6})\}|([^{}^]{1,6}))$/);
  if (nested) return [...raised(nested[1], style), ...raised(nested[2] ?? nested[3], style, { sup2: true })];
  return raised(script, style);
}

/**
 * Recurring-decimal dots and vector arrows with maths notation on, written as worked-core writes them: dot{4} is one
 * digit with a dot above it (0.3dot{4}dot{6} prints 0.346 with dots over the 4 and the 6), vec{CA} is one to four
 * letters with a single arrow across them all. A leading backslash (\dot{4}, \vec{CA}) is allowed and dropped. Neither
 * counts straight after a letter, so words such as "anecdot{" never match.
 */
const ACCENT = /(?<![A-Za-z])\\?(?:dot\{(\d)\}|vec\{([A-Za-z]{1,4})\})/g;
/** The combining right arrow above (U+20D7) that some sources type after a vector's letters (*CA*⃗). */
const COMBINING_ARROW = "\u20d7";
/** Splits plain runs at dot{d} and vec{AB}, and turns a typeset vector followed by U+20D7 into one arrow run. */
function accentRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  const plain = (r: Run) => !r.frac && !r.sup && !r.sub && !r.dot && !r.arrow && !r.root;
  for (const r of runs) {
    let text = r.text;
    if (plain(r) && text.startsWith(COMBINING_ARROW)) {
      // The arrow follows typeset letters: *CA*, or *A*\u2060*T* (letters kept apart by a word joiner).
      const letterRun = (x: Run) => plain(x) && (x.style === "italic" || x.style === "maths") && /^[A-Za-z]{1,4}$/.test(x.text);
      let k = out.length;
      if (k > 0 && letterRun(out[k - 1])) {
        k--;
        while (k >= 2 && out[k - 1].text === "\u2060" && letterRun(out[k - 2])) k -= 2;
      }
      const letters = out.slice(k).filter((x) => x.text !== "\u2060").map((x) => x.text).join("");
      if (k < out.length && /^[A-Za-z]{1,4}$/.test(letters)) {
        out.splice(k, out.length - k, { text: letters, style: "maths", arrow: true });
        text = text.slice(1);
        if (!text) continue;
      }
    }
    if (!plain(r) || !/dot\{|vec\{|\u20d7/.test(text)) {
      // Runs this pass does not change (fractions, which have no text, included) are kept as they are.
      if (text === r.text) out.push(r);
      else if (text) out.push({ ...r, text });
      continue;
    }
    // Plain letters typed straight before the combining arrow (CA⃗) are a vector too.
    const re = new RegExp(`${ACCENT.source}|(?<![A-Za-z])([A-Za-z]{1,4})${COMBINING_ARROW}`, "g");
    let at = 0;
    for (const m of text.matchAll(re)) {
      if (m.index > at) out.push({ text: text.slice(at, m.index), style: r.style });
      if (m[1] !== undefined) out.push({ text: m[1], style: r.style, dot: true });
      else out.push({ text: m[2] ?? m[3], style: r.style === "bold" ? "bold" : "maths", arrow: true });
      at = m.index + m[0].length;
    }
    if (at < text.length) out.push({ text: text.slice(at), style: r.style });
  }
  return out;
}
/**
 * Square roots with maths notation on: sqrt{43.56} (or \sqrt{43.56}) prints √ with a bar across the whole radicand, in
 * running text and inside a stacked fraction's parts ({sqrt{2}/2}). The radicand is 1 to 16 characters with no braces
 * (and no slash inside a fraction); its letters print as maths letters and its powers raised, as a fraction part's do.
 * parseRuns rewrites each root to the radicand between ROOT_OPEN and ROOT_CLOSE (private-use characters), so a root
 * passes through the fraction pattern as ordinary characters; rootRuns then makes each one in running text a `root` run.
 */
const ROOT_MARKUP = /(?<![A-Za-z])\\?sqrt(?:\[([^[\]{}]{1,3})\])?\{((?:[^{}\ue000\ue001]|[\^_]\{[^{}]{1,8}\}){1,24})\}/g;
export const ROOT_OPEN = "\ue000";
export const ROOT_CLOSE = "\ue001";
/**
 * A root's index (sqrt[3]{x}, the cube root; sqrt[n]{x}) is written between INDEX_OPEN and INDEX_CLOSE straight after
 * ROOT_OPEN, and prints small above the radical's hook.
 */
export const INDEX_OPEN = "\ue002";
export const INDEX_CLOSE = "\ue003";
/**
 * Upright text with maths notation on: up{cm}, up{f}(x), up{sin} prints its letters upright (regular, or bold in bold text),
 * never as maths letters, wherever it is: in running text, a power, a fraction part or a root. parseRuns writes it between
 * UP_OPEN and UP_CLOSE; uprightRuns and fracPieces read the markers.
 */
const UP_MARKUP = /(?<![A-Za-z])\\?up\{([^{}]{1,40})\}/g;
export const UP_OPEN = "\ue004";
export const UP_CLOSE = "\ue005";
/** A root written for the pieces reader: its index (if any), then its radicand, letters unmarked. */
const rootMarkup = (index: string | undefined, radicand: string) =>
  ROOT_OPEN + (index ? INDEX_OPEN + index.replace(/\*/g, "") + INDEX_CLOSE : "") + radicand.replace(/\*/g, "") + ROOT_CLOSE;
const ROOT_RUN = /\ue000([^\ue001]*)\ue001/g;
/** Splits plain runs at each root: the radicand becomes a `root` run in the run's weight. */
function rootRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    if (r.frac || !r.text.includes(ROOT_OPEN)) {
      out.push(r);
      continue;
    }
    let at = 0;
    for (const m of r.text.matchAll(ROOT_RUN)) {
      if (m.index > at) out.push({ text: r.text.slice(at, m.index), style: r.style });
      out.push({ text: m[1], style: r.style === "bold" ? "bold" : "regular", root: true });
      at = m.index + m[0].length;
    }
    if (at < r.text.length) out.push({ text: r.text.slice(at), style: r.style });
  }
  return out;
}
/**
 * A small answer box with maths notation on: box{} is an empty square in running text where the pupil writes one symbol
 * (<, >, = or a digit), as exam papers print "3 □ 5". box{<} keeps the saved symbol (up to 3 characters, no braces),
 * which prints in the box on the answers copy only: renderers empty every box on the pupil copy (pupilBoxes). parseRuns
 * rewrites each box to its symbol between BOX_OPEN and BOX_CLOSE; boxRuns makes each a `box` run. A line holding a box
 * takes a fraction's line height (hasFraction), so the square has handwriting room above and below the words.
 */
/** Private-use markers: \ue000–\ue001 roots, \ue002–\ue003 root indices, \ue004–\ue005 upright text, \ue006–\ue007 answer boxes. */
const BOX_MARKUP = /(?<![A-Za-z])\\?box\{([^{}\ue006\ue007]{0,3})\}/g;
export const BOX_OPEN = "\ue006";
export const BOX_CLOSE = "\ue007";
const BOX_RUN = /\ue006([^\ue007]*)\ue007/g;
/** The pupil copy's text: every box{…} emptied, so a saved symbol never prints there. */
export const pupilBoxes = (source: string) => (source.includes("box{") ? source.replace(BOX_MARKUP, (m) => m.replace(/\{.*\}$/, "{}")) : source);
/** An answer box as shares of the text size: its side, the gap each side of it, its foot below the baseline and stroke. */
export const ANSWER_BOX = { side: 1.5, gap: 0.2, foot: 0.32, stroke: 0.09 } as const;
/** Splits plain runs at each answer box: the box becomes a `box` run holding its saved symbol (maybe empty). */
function boxRuns(runs: Run[]): Run[] {
  const out: Run[] = [];
  for (const r of runs) {
    if (r.frac || !r.text.includes(BOX_OPEN)) {
      out.push(r);
      continue;
    }
    let at = 0;
    for (const m of r.text.matchAll(BOX_RUN)) {
      if (m.index > at) out.push({ text: r.text.slice(at, m.index), style: r.style });
      out.push({ text: m[1].replace(/-/g, "−"), style: "regular", box: true });
      at = m.index + m[0].length;
    }
    if (at < r.text.length) out.push({ text: r.text.slice(at), style: r.style });
  }
  return out;
}
/**
 * A stacked fraction in tall round brackets with maths notation on: paren{3/4} prints (3 over 4) with brackets as tall as
 * the fraction, as in paren{2/3}^2. It is a `frac` run marked `paren`. Plain ({3/4}) keeps ordinary brackets.
 */
const PAREN_FRACTION = /(?<![A-Za-z])paren\{([^{}/]{1,12})\/([^{}/]{1,12})\}/;

/**
 * A drawn radical sign, as shares of the text size: the room before the radicand (`sign`), the bar's overhang after it
 * (`after`), the bar's height above the baseline (`top`; `raisedTop` when the radicand holds a power) and the stroke.
 */
export const RADICAL = { sign: 0.56, after: 0.1, top: 0.8, raisedTop: 0.97, stroke: 0.06 } as const;
/** A denominator holding a root moves down this far (mm), so the radical's bar clears the fraction bar. */
export const ROOT_DEN_DROP = 0.35;

/** A recurring-decimal dot: its radius and the height of its centre above the baseline, as shares of the text size. */
export const DOT_RADIUS = 0.06;
export const DOT_RISE = 0.9;
/** A vector arrow: its height above the baseline, stroke and head, as shares of the text size. */
export const ARROW_RISE = 0.93;
export const ARROW_STROKE = 0.065;
export const ARROW_HEAD = { length: 0.22, half: 0.1 } as const;

const VULGAR = /[½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞⅑⅒]/;
const SLASHED = /(?<![\w./{])\d+ ?\/ ?\d+(?![\w/}]|\.\d)/;
/**
 * A fraction that will not print stacked: 1/2 or ½ typed inline, or {1/2} while maths notation is
 * off (it would print with its braces). With maths notation off, a column vector [3;−2] is found too (it would
 * print as typed). Returns the first one found, or null.
 */
export function inlineFraction(source: string, maths: boolean): string | null {
  // Printed text may hold no-break spaces (keepTogether): read them as ordinary spaces.
  source = source.replace(/\u00a0/g, " ");
  const rest = maths ? source.replace(FRACTION, " ") : source;
  const m = rest.match(SLASHED) ?? rest.match(VULGAR) ?? (maths ? null : source.match(FRACTION) ?? source.match(HAS_VECTOR));
  return m ? m[0] : null;
}

const VULGAR_PARTS: Record<string, string> = {
  "½": "1/2", "⅓": "1/3", "⅔": "2/3", "¼": "1/4", "¾": "3/4", "⅕": "1/5", "⅖": "2/5", "⅗": "3/5", "⅘": "4/5",
  "⅙": "1/6", "⅚": "5/6", "⅛": "1/8", "⅜": "3/8", "⅝": "5/8", "⅞": "7/8", "⅑": "1/9", "⅒": "1/10",
};
/**
 * Answer-line text with maths notation on: a fraction typed inline (1/3, 2 1/2, 2½, ½) is written
 * as {1/3} or 2{1/2}, so it prints stacked like every other fraction. Text that is not a number
 * fraction (m/s, 1/2/2026, 0.5) is left as typed.
 */
export function stackAnswerText(source: string): string {
  // Text already in braces ({4w + 2/5 − w}, ^{2n}) is left as written: a digit pair inside a braced fraction is part
  // of its top or bottom, never a fraction of its own.
  return source
    .split(/(\{[^{}]*\})/)
    .map((part, i) =>
      i % 2 ? part : part.replace(/(?<![\w./{])(\d+) ?\/ ?(\d+)(?![\w/}]|\.\d)/g, "{$1/$2}").replace(new RegExp(VULGAR.source, "gu"), (c) => `{${VULGAR_PARTS[c]}}`),
    )
    .join("")
    .replace(/(\d) +\{/g, "$1{");
}
/** True when answer-line text prints a stacked fraction (maths notation only). */
export const answerHasFraction = (source: string, maths: boolean) =>
  maths && !!source && parseRuns(stackAnswerText(source), "regular", true).some((r) => r.frac);
/**
 * An answer row holding a stacked fraction is this much taller (mm), in both copies, so a raised
 * fraction answer stays inside its row with its denominator clear of the line.
 */
export const FRAC_ANSWER_EXTRA = 1.8;
/** A table row holding a stacked fraction (maths notation) is this high (mm): one fraction line. */
export const FRAC_TABLE_ROW = 11 * (25.4 / 72) * FRAC_LINE;
/** A circle-one row holding a stacked fraction (maths notation) is this high (mm); ordinary rows are 8.5. */
export const FRAC_CIRCLE_ROW = 11;
/** A saved fraction answer's baseline sits this far above an ordinary answer's (mm), clear of the line. */
export const FRAC_ANSWER_RAISE = 1.8;

function plainRuns(source: string, base: FontStyle): Run[] {
  const runs: Run[] = [];
  const re = /\*\*(.+?)\*\*|\*(.+?)\*/g;
  let at = 0;
  for (let m = re.exec(source); m; m = re.exec(source)) {
    if (m.index > at) runs.push({ text: source.slice(at, m.index), style: base });
    runs.push({ text: m[1] ?? m[2], style: m[1] !== undefined ? "bold" : "italic" });
    at = m.index + m[0].length;
  }
  if (at < source.length) runs.push({ text: source.slice(at), style: base });
  return runs;
}

/** **bold** text that holds a stacked fraction: the fraction prints bold too ("**Gradient = {1/2}**"). */
/** Bold pairs in reading order, so the closing ** of one run never pairs with the opening ** of the next. */
const BOLD_PAIR = /\*\*((?:(?!\*\*).)+?)\*\*/g;
const HAS_FRACTION = new RegExp(FRACTION.source);
/**
 * A fraction under a root, written sqrt{{a/b}} (or sqrt[3]{{a/b}} with an index): the radical's bar spans the whole stacked
 * fraction. parseRuns leaves it alone when it rewrites ordinary roots, as its radicand starts with a brace.
 */
const ROOTED_FRACTION = `(?<![A-Za-z])\\\\?sqrt(?:\\[([^[\\]{}]{1,3})\\])?\\{${FRACTION.source}\\}`;
/**
 * A bracketed fraction, a fraction under a root, a fraction or a column vector, in reading order. A braced fraction straight
 * after ^ is a fractional index (27^{−2/3}, NP16.07): it stays in the text, and powerRuns raises it as a small stacked fraction.
 * Capture groups: paren 1–2, rooted fraction 3 (index), 4–5, fraction 6–7, column vector 8–9.
 */
const STACKED = new RegExp(`${PAREN_FRACTION.source}|${ROOTED_FRACTION}|(?<!\\^)${FRACTION.source}|${COLUMN_VECTOR.source}`, "g");

function fractionRuns(source: string, base: FontStyle, bold: boolean): Run[] {
  const runs: Run[] = [];
  let at = 0;
  for (const m of source.matchAll(STACKED)) {
    if (m.index > at) runs.push(...plainRuns(source.slice(at, m.index), base));
    const style = bold ? "bold" : "regular";
    if (m[1] !== undefined) runs.push({ text: "", style, frac: { num: m[1].trim(), den: m[2].trim(), paren: true } });
    else if (m[4] !== undefined) runs.push({ text: "", style, frac: { num: m[4].trim(), den: m[5].trim(), root: true, ...(m[3] ? { index: m[3].replace(/\*/g, "") } : {}) } });
    else if (m[6] !== undefined) runs.push({ text: "", style, frac: { num: m[6].trim(), den: m[7].trim() } });
    else runs.push({ text: "", style, frac: { num: m[8].replace(/-/g, "−"), den: m[9].replace(/-/g, "−"), vector: true } });
    at = m.index + m[0].length;
  }
  if (at < source.length) runs.push(...plainRuns(source.slice(at), base));
  return runs;
}

export function parseRuns(source: string, base: FontStyle = "regular", maths = false): Run[] {
  if (!maths) return plainRuns(source, base);
  // A power's letters may come italicised by typesetting (x^*n*, 5^{2*n*}): the power styles its own letters.
  // A typed ² or ³ prints raised like every other power, so all powers on a page share one size and weight.
  // Straight before a letter or digit (a title's untypeset x²y) the glyph stays: ^2y would not read as a power.
  source = source.replace(/([²³])(?![A-Za-z\d])/g, (c) => (c === "²" ? "^2" : "^3"));
  source = source.replace(/\^\*([a-z])\*/g, "^$1").replace(/\^\{([^{}]{1,16})\}/g, (_, p: string) => `^{${p.replace(/\*/g, "")}}`);
  // A subscript's letters too (*h*_*n*, *h*_{*n*+1}): only after a letter, so a word's underscore is left alone.
  source = source.replace(SUB_BASE_ITALIC, "$1_$2").replace(SUB_BASE_BRACED, (_, b: string, p: string) => `${b}_{${p.replace(/\*/g, "")}}`);
  // A vector's letters may come typeset (vec{*CA*}): the arrow run styles its own letters.
  source = source.replace(/(vec\{)([^{}]{1,16})\}/g, (_, v: string, p: string) => `${v}${p.replace(/\*/g, "")}}`);
  // Upright text (up{cm}) is marked first, so it is upright inside roots, powers and fraction parts too; its letters lose any typesetting.
  if (source.includes("up{")) source = source.replace(UP_MARKUP, (_, p: string) => UP_OPEN + p.replace(/\*/g, "") + UP_CLOSE);
  // A square root's radicand may come typeset too (sqrt{2*x*}): the root styles its own letters.
  if (source.includes("sqrt")) source = source.replace(ROOT_MARKUP, (_, index: string | undefined, p: string) => rootMarkup(index, p));
  // An answer box's symbol may come typeset (box{*x*}): it prints upright in the box.
  if (source.includes("box{")) source = source.replace(BOX_MARKUP, (_, p: string) => BOX_OPEN + p.replace(/\*/g, "") + BOX_CLOSE);
  const runs: Run[] = [];
  let at = 0;
  for (const m of source.matchAll(BOLD_PAIR)) {
    // A bold run without a fraction or column vector stays in the plain text, which prints its ** marks as bold.
    if (!HAS_FRACTION.test(m[1]) && !HAS_VECTOR.test(m[1])) continue;
    if (m.index > at) runs.push(...fractionRuns(source.slice(at, m.index), base, false));
    runs.push(...fractionRuns(m[1], "bold", true));
    at = m.index + m[0].length;
  }
  if (at < source.length) runs.push(...fractionRuns(source.slice(at), base, false));
  return uprightRuns(mathsLetters(accentRuns(powerRuns(boxRuns(rootRuns(runs))))));
}

/**
 * Text marked upright (up{...}, between UP_OPEN and UP_CLOSE) prints in the text's own upright weight: maths letters and
 * italic become regular, bold stays bold. Fractions and roots read the markers themselves (fracPieces); here the markers
 * are dropped from every other run.
 */
function uprightRuns(runs: Run[]): Run[] {
  if (!runs.some((r) => !r.frac && !r.root && /[\ue004\ue005]/.test(r.text))) return runs;
  const out: Run[] = [];
  let up = false;
  for (const r of runs) {
    if (r.frac || r.root || r.ifrac || r.box) {
      out.push(r);
      continue;
    }
    for (const piece of r.text.split(/([\ue004\ue005])/)) {
      if (piece === UP_OPEN || piece === UP_CLOSE) {
        up = piece === UP_OPEN;
        continue;
      }
      if (!piece) continue;
      out.push(up && (r.style === "maths" || r.style === "italic") ? { ...r, text: piece, style: "regular" } : { ...r, text: piece });
    }
  }
  return out;
}

/**
 * A typeset maths letter (*x*, *mx*) prints in the maths font. Longer italic words, and short English
 * words a teacher italicised for emphasis (*not*, *one*), stay in the prose italic. An italic run of two to ten
 * capitals is always a point name (*AN*, *ABCD*, *OACB*, *ABCDEFGH*), never a word, so it prints in the maths font too.
 */
const POINT_NAME = /^[A-Z]{2,10}$/;
function mathsLetters(runs: Run[]): Run[] {
  return runs.map((r) =>
    r.style === "italic" && !r.frac && ((/^[A-Za-z]{1,3}$/.test(r.text) && (r.text.length === 1 || !PROSE_WORDS.has(r.text.toLowerCase()))) || POINT_NAME.test(r.text)) ? { ...r, style: "maths" } : r,
  );
}

/**
 * With maths notation on, a heading or card title (which never takes fraction markup) still prints its typeset letters in the maths font,
 * so "Make *x* the subject" matches the questions below it (rule N16). Nothing else changes.
 */
export const titleRuns = (source: string, maths: boolean, base: FontStyle = "bold"): Run[] =>
  maths ? mathsLetters(parseRuns(source, base)) : parseRuns(source, base);

/**
 * One line of front-page text (a "You have met" line, a route title): typeset letters in the maths font and, with
 * maths notation on, powers raised (10^4, x^n, 3.5 × 10^{−3}) as in the booklet's questions. A fraction would stack
 * taller than the line, so callers report one rather than print it.
 */
export const lineRuns = (source: string, maths: boolean, base: FontStyle = "bold"): Run[] =>
  maths ? parseRuns(source, base, true) : titleRuns(source, false, base);
/** A line's stacked fractions written flat (3/4), so a reported fraction never spills out of its one-line row. */
export const flatFractions = (runs: Run[]): Run[] => runs.map((r) => (r.frac ? { text: flatStacked(r.frac), style: r.style } : r));
/** A fraction written flat (3/4), or a column vector written as a row in brackets ((3, −2)). */
export const flatStacked = (f: NonNullable<Run["frac"]>) => (f.vector ? `(${f.num}, ${f.den})` : f.paren ? `(${f.num}/${f.den})` : `${f.num}/${f.den}`);

const textWidth = (text: string, style: FontStyle, size: number) => [...text].reduce((w, c) => w + advance(c, style), 0) * size;
/** Letters in a fraction print in italic, as maths letters do; digits and signs stay upright. */
export const fracStyle = (c: string): FontStyle => (/[A-Za-z]/.test(c) ? "maths" : "regular");
/**
 * A fraction part's characters, each marked raised when it belongs to a power (x^6, a², 5^n), and marked `root` when it
 * is under a square root (between ROOT_OPEN and ROOT_CLOSE, which are not printed).
 */
export type Piece = {
  c: string;
  sup: boolean;
  /** Lowered: a subscript (_1, _{n+1}). */
  sub?: true;
  root?: true;
  /** Printed upright, never as a maths letter: up{...}, or a function name or unit word (sin, cos, cm) in the part. */
  up?: true;
  /** The root index (sqrt[3]{x}), carried by the first piece under that root. */
  index?: string;
};
/** Function names that print upright in a fraction part or a root, as in running text; any other upright letters are written up{…}. */
const UPRIGHT_WORD = /[A-Za-z]+/g;
const FUNCTION_WORDS = new Set(["sin", "cos", "tan", "log", "ln", "exp"]);
export function fracPieces(s: string): Piece[] {
  const out: Piece[] = [];
  const t = s.replace(/\*/g, "").replace(/([²³])(?![A-Za-z\d])/g, (c) => (c === "²" ? "^2" : "^3"));
  let under = false;
  let up = false;
  let index: string | undefined;
  const push = (c: string, sup: boolean, sub = false) => {
    const p: Piece = { c, sup };
    if (sub) p.sub = true;
    if (under) p.root = true;
    if (up) p.up = true;
    if (index !== undefined) {
      p.index = index;
      index = undefined;
    }
    out.push(p);
  };
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === ROOT_OPEN || c === ROOT_CLOSE) {
      under = c === ROOT_OPEN;
      continue;
    }
    if (c === UP_OPEN || c === UP_CLOSE) {
      up = c === UP_OPEN;
      continue;
    }
    if (c === INDEX_OPEN) {
      const end = t.indexOf(INDEX_CLOSE, i);
      index = t.slice(i + 1, end < 0 ? t.length : end);
      i = end < 0 ? t.length : end;
      continue;
    }
    // The same powers as inline text (POWER): ^5, ^-2, ^n, never ^1000 or ^ab; and a braced power or subscript (^{1/2},
    // _{n+1}) raised or lowered whole. A subscript counts after a letter only (x_1), as in running text.
    const braced = c === "^" || (c === "_" && /[A-Za-z]/.test(t[i - 1] ?? "")) ? t.slice(i + 1).match(/^\{([^{}]{1,12})\}/) : null;
    const m = braced ?? (c === "^" ? t.slice(i + 1).match(/^([−-]?\d{1,3}(?!\d)|[−-]?[a-z](?![a-z]))/) : c === "_" && /[A-Za-z]/.test(t[i - 1] ?? "") ? t.slice(i + 1).match(/^(\d{1,2}(?!\d)|[a-z](?![a-z]))/) : null);
    if (m) {
      for (const d of m[1]) push(d, c === "^", c === "_");
      i += m[0].length;
    } else push(c, false);
  }
  // Function names (sin, cos, tan, log) and words (force, area: four letters or more) print upright, as they do in running
  // text; single letters and short products (x, ab) stay maths letters.
  const plain = out.map((p) => (p.sup || p.sub ? " " : p.c)).join("");
  for (const w of plain.matchAll(UPRIGHT_WORD))
    if (FUNCTION_WORDS.has(w[0]) || w[0].length >= 4) for (let k = w.index; k < w.index + w[0].length; k++) out[k].up = true;
  return out;
}
/** A piece's font: upright pieces in the text's own weight, letters in the maths font, digits and signs upright. */
export const pieceStyle = (p: Piece, bold = false): FontStyle => (p.up ? (bold ? "bold" : "regular") : bold && fracStyle(p.c) === "regular" ? "bold" : fracStyle(p.c));
const pieceAdvance = (p: Piece, bold: boolean) => advance(p.c, pieceStyle(p, bold)) * (p.sup || p.sub ? SUP_SCALE : 1);
/** A root index prints at this share of the text size; past INDEX_ROOM (shares of the size) it widens the radical's room. */
export const INDEX_SCALE = 0.6;
const INDEX_ROOM = 0.3;
const indexWidth = (index: string) => [...index].reduce((w, c) => w + advance(c, fracStyle(c)), 0) * INDEX_SCALE;
/** Extra room (shares of the size) a root index needs before the radical sign. */
const indexExtra = (index: string | undefined) => (index ? Math.max(0, indexWidth(index) - INDEX_ROOM) : 0);
/** Pieces' width (mm at this size): their characters, and a radical sign before and a bar overhang after each root. */
export function piecesWidth(pieces: Piece[], size: number, bold = false) {
  let w = 0;
  pieces.forEach((p, i) => {
    if (p.root && !pieces[i - 1]?.root) w += RADICAL.sign + indexExtra(p.index);
    w += pieceAdvance(p, bold);
    if (p.root && !pieces[i + 1]?.root) w += RADICAL.after;
  });
  return w * size * FRAC_SCALE;
}
const fracPartWidth = (s: string, size: number, bold = false) => piecesWidth(fracPieces(s), size, bold);
/** A root run's pieces: its radicand, every character under the root. */
const rootPieces = (r: Run) => fracPieces(ROOT_OPEN + r.text + ROOT_CLOSE);
/**
 * A fraction's width allows its parts at full body size, wider than they print, because Word and
 * LibreOffice set equations with their own spacing: the layout must never under-measure a line.
 */
export const runWidth = (r: Run, size: number): number => {
  const bold = r.style === "bold";
  if (r.box) return (ANSWER_BOX.side + 2 * ANSWER_BOX.gap) * size;
  if (r.root) return piecesWidth(rootPieces(r), size, bold) / FRAC_SCALE;
  if (r.frac) {
    const w = Math.max(fracPartWidth(r.frac.num, size, bold), fracPartWidth(r.frac.den, size, bold)) / FRAC_SCALE + 2 * FRAC_PAD + (r.frac.vector || r.frac.paren ? 2 * vectorBracket(size) : 0);
    // A fraction under a root (sqrt{{a/b}}): the radical sign (and any index) before it, the bar's overhang after it.
    return r.frac.root ? w + (RADICAL.sign + indexExtra(r.frac.index) + RADICAL.after) * size : w;
  }
  if (r.ifrac) return indexFractionWidth(r.ifrac, size);
  return textWidth(r.text, r.style, size) * (r.sup2 ? SUP_SCALE * SUP_SCALE : r.sup || r.sub ? SUP_SCALE : 1);
};
/**
 * A fractional index (27^{2/3}): parts at IFRAC_SCALE of the text size, centred one above the other, with IFRAC_PAD (a share
 * of the size) each side and its sign before it.
 */
export const IFRAC_SCALE = 0.6;
const IFRAC_PAD = 0.06;
const indexFractionParts = (f: NonNullable<Run["ifrac"]>, size: number) => {
  const fs = size * IFRAC_SCALE;
  const sign = f.sign ? advance(f.sign) * fs : 0;
  const part = Math.max(piecesWidth(fracPieces(f.num), fs), piecesWidth(fracPieces(f.den), fs)) / FRAC_SCALE;
  return { fs, sign, part, pad: IFRAC_PAD * size };
};
function indexFractionWidth(f: NonNullable<Run["ifrac"]>, size: number) {
  const p = indexFractionParts(f, size);
  return p.sign + p.part + 2 * p.pad;
}
/** A column vector's bracket room at this text size (mm). */
const vectorBracket = (size: number) => VECTOR_BRACKET * (size / (11 * (25.4 / 72)));
export const lineWidth = (l: Line, size: number) => l.reduce((w, r) => w + runWidth(r, size), 0);
export const plainWidth = (s: string, size: number, style: FontStyle = "regular") => runWidth({ text: s, style }, size);

/**
 * A line break inside flowing text: a typed newline or br{} (also \br{}; not straight after a letter). Spaces either side
 * of it are dropped. Markup does not run across a break: close **bold** and *italic* before it.
 */
const HARD_BREAK = /[ \u00a0]*(?:\n|(?<![A-Za-z])\\?br\{\})[ \u00a0]*/;
export const hasHardBreak = (source: string) => HARD_BREAK.test(source);
/** Flowing text split at its line breaks (one piece when it has none). */
export const hardLines = (source: string) => source.split(new RegExp(HARD_BREAK.source, "g"));

/**
 * Greedy word wrap that keeps each word's runs together. A word wider than the line stays whole on its own line.
 * A run of spaces between two words on the same line keeps its width (a list's wide gap, booklet rule N47, "4,   7");
 * spaces at a line break are dropped.
 */
export function wrap(source: string, size: number, width: number, base: FontStyle = "regular", maths = false): Line[] {
  // A line break (a typed newline, or br{}) starts a new line at the paragraph's own line spacing.
  if (HARD_BREAK.test(source)) return hardLines(source).flatMap((part) => wrap(part, size, width, base, maths));
  const words: Run[][] = [[]];
  // gaps[i]: how many spaces come before words[i].
  const gaps: number[] = [0];
  for (const run of parseRuns(source, base, maths)) {
    if (run.frac || run.root || run.box || run.ifrac) {
      words[words.length - 1].push(run);
      continue;
    }
    const parts = run.text.split(/( )/);
    for (const part of parts) {
      if (part === " ") {
        if (words[words.length - 1].length) { words.push([]); gaps.push(1); }
        else gaps[gaps.length - 1]++;
      } else if (part) words[words.length - 1].push({ text: part, style: run.style, ...(run.sup ? { sup: true } : {}), ...(run.sub ? { sub: true } : {}), ...(run.dot ? { dot: true } : {}), ...(run.arrow ? { arrow: true } : {}), ...(run.sup2 ? { sup2: true as const } : {}), ...(run.ifrac ? { ifrac: run.ifrac } : {}) });
    }
  }
  const lines: Line[] = [];
  let line: Line = [];
  let w = 0;
  const space = advance(" ") * size;
  words.forEach((word, i) => {
    if (!word.length) return;
    const ww = lineWidth(word, size);
    const gap = Math.max(1, gaps[i]);
    if (line.length && w + space * gap + ww > width) {
      lines.push(line);
      line = [];
      w = 0;
    }
    if (line.length) {
      line.push({ text: " ".repeat(gap), style: "regular" });
      w += space * gap;
    }
    line.push(...word);
    w += ww;
  });
  if (line.length || !lines.length) lines.push(line);
  return lines;
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
export const n = (v: number) => String(Math.round(v * 100) / 100);

/** True when a line is drawn a fraction's height: it holds a stacked fraction or an answer box. */
export const hasFraction = (line: Line) => line.some((r) => r.frac || r.box);

/**
 * Saved answers on an answers copy (Tim, 30 November 2026, option A): red, 8% larger than the text
 * around them and bolder. The weight is a thin outline in the same red (2.5% of the size), so maths
 * letters keep STIX Two serif italic and every font thickens alike in the SVG, PNG and PDF.
 */
export const ANSWER_INK = "#cc0000";
export const ANSWER_SCALE = 1.08;
export const ANSWER_EMBOLDEN = 0.025;
const answerStroke = (fill: string, size: number) =>
  fill.toLowerCase() === ANSWER_INK ? ` stroke="${ANSWER_INK}" stroke-width="${n(size * ANSWER_EMBOLDEN)}" stroke-linejoin="round"` : "";

/**
 * One SVG text element; runs become tspans. A line holding stacked fractions is drawn in pieces.
 * Text in the answer colour is drawn in the answer style (ANSWER_SCALE larger, emboldened).
 */
export function textSvg(line: Line, x: number, y: number, size: number, fill: string, anchor: "start" | "middle" | "end" = "start") {
  return plainTextSvg(line, x, y, fill.toLowerCase() === ANSWER_INK ? size * ANSWER_SCALE : size, fill, anchor);
}

function plainTextSvg(line: Line, x: number, y: number, size: number, fill: string, anchor: "start" | "middle" | "end" = "start"): string {
  if (hasFraction(line) || line.some((r) => r.root || r.ifrac || r.dot || r.arrow)) return fractionLineSvg(line, x, y, size, fill, anchor);
  return runsTextSvg(line, x, y, size, fill, anchor);
}
/** A run's baseline above the line's own, as a share of the size: a power up, a power's power higher, a subscript down. */
const runShift = (r: Run) => (r.sup2 ? SUP_RAISE * (1 + SUP_SCALE) : r.sup ? SUP_RAISE : r.sub ? -SUB_DROP : 0);
/** One text element for runs with no fraction or root; any dot or arrow among them is drawn by accentMarks. */
function runsTextSvg(line: Line, x: number, y: number, size: number, fill: string, anchor: "start" | "middle" | "end" = "start"): string {
  // A raised power is a smaller tspan moved up by dy, a subscript one moved down; the next run moves back to the baseline.
  let shift = 0;
  const spans = line
    .map((r) => {
      let attr = r.style === "bold" ? ' font-weight="600"' : r.style === "italic" ? ' font-style="italic"' : r.style === "maths" ? MATHS_ATTR : "";
      const scale = (r.sup2 ? SUP_SCALE * SUP_SCALE : r.sup || r.sub ? SUP_SCALE : 1) * (r.style === "maths" ? MATHS_SCALE : 1);
      if (scale !== 1) attr += ` font-size="${n(size * scale)}"`;
      // shift: how far the baseline is above the line's own (a power up, a subscript down).
      const target = runShift(r);
      if (target !== shift) attr += ` dy="${n((shift - target) * size)}"`;
      shift = target;
      return attr ? `<tspan${attr}>${esc(r.text)}</tspan>` : esc(r.text);
    })
    .join("");
  return `<text x="${n(x)}" y="${n(y)}" font-size="${n(size)}" fill="${fill}"${answerStroke(fill, size)}${anchor === "start" ? "" : ` text-anchor="${anchor}"`} xml:space="preserve">${spans}</text>${accentMarks(line, x, y, size, fill, anchor)}`;
}

/**
 * The drawn marks of a line's recurring-decimal dots and vector arrows (nothing when it has none): each dot a filled
 * circle centred over its digit, each arrow one stroke with a filled head across all its letters, shifted right a little
 * for the italic lean. They sit above the letters and below the line above (DOT_RISE, ARROW_RISE). fractionLineSvg starts
 * each dotted digit and each vector in a text element of its own, at the x its mark is measured from, so kerning in the
 * text before it can never move the letters away from their mark (a dot printed a quarter of a digit right, 22 Dec 2026).
 */
function accentMarks(line: Line, x: number, y: number, size: number, fill: string, anchor: "start" | "middle" | "end"): string {
  if (!line.some((r) => r.dot || r.arrow)) return "";
  const total = lineWidth(line, size);
  let at = anchor === "start" ? x : anchor === "middle" ? x - total / 2 : x - total;
  const out: string[] = [];
  for (const r of line) {
    const w = runWidth(r, size);
    if (r.dot) out.push(`<circle data-mark="recurring" cx="${n(at + w / 2)}" cy="${n(y - DOT_RISE * size)}" r="${n(DOT_RADIUS * size)}" fill="${fill}"/>`);
    if (r.arrow) {
      const ay = y - ARROW_RISE * size, x1 = at + 0.1 * size, x2 = at + w + 0.06 * size;
      const hl = ARROW_HEAD.length * size, hh = ARROW_HEAD.half * size;
      out.push(
        `<g data-mark="vector"><line x1="${n(x1)}" y1="${n(ay)}" x2="${n(x2 - hl * 0.6)}" y2="${n(ay)}" stroke="${fill}" stroke-width="${n(ARROW_STROKE * size)}"/>` +
          `<path d="M ${n(x2)} ${n(ay)} L ${n(x2 - hl)} ${n(ay - hh)} L ${n(x2 - hl)} ${n(ay + hh)} Z" fill="${fill}"/></g>`,
      );
    }
    at += w;
  }
  return out.join("");
}

const heavy = (fill: string, bold: boolean) => bold || fill.toLowerCase() === ANSWER_INK;
/**
 * A drawn radical sign from x: a short tick, the hook down to `bottom` and the long stroke up to `top`, then the bar to
 * `end`. An index (sqrt[3]{x}) prints small above the tick, its right edge at the hook; `extra` is the room it took (mm).
 */
function radicalSvg(x: number, bottom: number, top: number, end: number, s: number, fill: string, bold: boolean, index?: string): string {
  const sw = RADICAL.stroke * s * (heavy(fill, bold) ? 1.3 : 1);
  const extra = indexExtra(index) * s;
  const x0 = x + extra;
  const path = `<path data-mark="root" d="M ${n(x0 + 0.03 * s)} ${n(bottom - 0.36 * s)} L ${n(x0 + 0.13 * s)} ${n(bottom - 0.42 * s)} L ${n(x0 + 0.28 * s)} ${n(bottom + 0.04 * s)} L ${n(x0 + 0.5 * s)} ${n(top)} L ${n(end)} ${n(top)}" fill="none" stroke="${fill}" stroke-width="${n(sw)}" stroke-linejoin="round" stroke-linecap="round"/>`;
  if (!index) return path;
  const iw = indexWidth(index) * s;
  // On a tall radical (over a fraction) the index rises with it, to about half its height.
  const rise = Math.max(0.5 * s, 0.45 * (bottom - top));
  return path + `<g data-mark="root-index">${piecesText(fracPieces(index), x0 + 0.3 * s - iw, bottom - rise, s * INDEX_SCALE, fill, bold)}</g>`;
}

/**
 * Pieces (a fraction part, or a root's radicand) drawn left to right from x on one baseline: letters in the maths font,
 * powers raised, and each run of root pieces after a drawn radical sign whose bar spans them all.
 */
function piecesSvg(pieces: Piece[], x: number, baseline: number, fs: number, fill: string, bold = false): string {
  const out: string[] = [];
  let at = x;
  for (let i = 0; i < pieces.length; ) {
    const root = !!pieces[i].root;
    let j = i + 1;
    // A root ends where the pieces leave it, or where a second root starts with its own index.
    while (j < pieces.length && !!pieces[j].root === root && pieces[j].index === undefined) j++;
    const group = pieces.slice(i, j);
    const w = group.reduce((t, p) => t + pieceAdvance(p, bold), 0) * fs;
    if (root) {
      const s = fs, index = group[0].index, start = at + (RADICAL.sign + indexExtra(index)) * s, end = start + w + RADICAL.after * s * 0.7;
      const top = baseline - (group.some((p) => p.sup) ? RADICAL.raisedTop : RADICAL.top) * s;
      out.push(radicalSvg(at, baseline, top, end, s, fill, bold, index));
      out.push(piecesText(group, start, baseline, fs, fill, bold));
      at = start + w + RADICAL.after * s;
    } else {
      out.push(piecesText(group, at, baseline, fs, fill, bold));
      at += w;
    }
    i = j;
  }
  return out.join("");
}
/**
 * Pieces as tspans: letters in the maths font, upright pieces in the text's own font, powers raised and subscripts lowered
 * by dy (never an absolute y, which would split centred text into chunks); the next piece moves back to the baseline.
 */
function pieceSpans(pieces: Piece[], fs: number): string {
  let shift = 0;
  return pieces
    .map((p) => {
      const letter = !p.up && fracStyle(p.c) === "maths";
      let attr = letter ? MATHS_ATTR : "";
      const scale = (p.sup || p.sub ? SUP_SCALE : 1) * (letter ? MATHS_SCALE : 1);
      if (scale !== 1) attr += ` font-size="${n(fs * scale)}"`;
      const target = p.sup ? SUP_RAISE : p.sub ? -SUB_DROP : 0;
      if (target !== shift) attr += ` dy="${n((shift - target) * fs)}"`;
      shift = target;
      return attr ? `<tspan${attr}>${esc(p.c)}</tspan>` : esc(p.c);
    })
    .join("");
}
/** One text element for pieces, from x (or centred on x). */
function piecesText(pieces: Piece[], x: number, baseline: number, fs: number, fill: string, bold: boolean, middle = false): string {
  return `<text x="${n(x)}" y="${n(baseline)}" font-size="${n(fs)}" fill="${fill}"${answerStroke(fill, fs)}${middle ? ' text-anchor="middle"' : ""}${bold ? ' font-weight="600"' : ""} xml:space="preserve">${pieceSpans(pieces, fs)}</text>`;
}

/** Letters whose maths italic hangs below the baseline (STIX Two Text Italic): a numerator holding one is lifted clear of the bar. */
const DESCENDER = /[fgjpqyβγμρφχψ]/;
/**
 * How far a numerator's baseline is lifted (shares of the size) so nothing in it touches the bar: a subscript, or a maths
 * letter with a descender (g, y). Brackets and digits sit clear as they are.
 */
export const numeratorLift = (pieces: Piece[]) => (pieces.some((p) => p.sub) ? 0.24 : pieces.some((p) => !p.up && !p.sup && DESCENDER.test(p.c)) ? 0.2 : 0);
/** How far a denominator's baseline drops (shares of the size) so its powers clear the bar (2^10 over 2^5). */
export const denominatorDrop = (pieces: Piece[]) => (pieces.some((p) => p.sup) ? 0.15 : 0);

/** A line with stacked fractions: plain pieces as text, each fraction as two centred parts and a bar. */
function fractionLineSvg(line: Line, x: number, y: number, size: number, fill: string, anchor: "start" | "middle" | "end") {
  const total = lineWidth(line, size);
  let at = anchor === "start" ? x : anchor === "middle" ? x - total / 2 : x - total;
  const out: string[] = [];
  let pending: Line = [];
  const flush = () => {
    if (!pending.length) return;
    out.push(runsTextSvg(pending, at, y, size, fill));
    at += lineWidth(pending, size);
    pending = [];
  };
  const fs = size * FRAC_SCALE;
  // The bar sits on the maths axis (the height of a minus sign); the parts clear it by 0.55 mm.
  const axis = y - size * 0.27;
  const part = (s: string, cx: number, baseline: number, bold = false) => piecesText(fracPieces(s), cx, baseline, fs, fill, bold, true);
  for (const r of line) {
    if (r.box) {
      // An answer box: a square on the baseline; its saved symbol centred in it (answers copy only, in the answer style).
      flush();
      const side = ANSWER_BOX.side * size, left = at + ANSWER_BOX.gap * size, foot = y + ANSWER_BOX.foot * size;
      out.push(`<g data-answer="box"><rect x="${n(left)}" y="${n(foot - side)}" width="${n(side)}" height="${n(side)}" fill="none" stroke="${fill}" stroke-width="${n(ANSWER_BOX.stroke * size)}"/>`);
      if (r.text.trim()) out.push(textSvg([{ text: r.text.trim(), style: "regular" }], left + side / 2, foot - side / 2 + size * 0.34, size, ANSWER_INK, "middle"));
      out.push("</g>");
      at += runWidth(r, size);
      continue;
    }
    if (r.root) {
      // A square root: its radical sign and bar drawn, the radicand as text.
      flush();
      out.push(`<g data-root="true">${piecesSvg(rootPieces(r), at, y, size, fill, r.style === "bold")}</g>`);
      at += runWidth(r, size);
      continue;
    }
    if (r.dot || r.arrow) {
      // A dotted digit or a vector starts a text element of its own, so its mark sits exactly over it (accentMarks).
      flush();
      out.push(runsTextSvg([r], at, y, size, fill));
      at += runWidth(r, size);
      continue;
    }
    if (r.ifrac) {
      flush();
      out.push(indexFractionSvg(r, at, y, size, fill));
      at += runWidth(r, size);
      continue;
    }
    if (!r.frac) {
      pending.push(r);
      continue;
    }
    flush();
    const w = runWidth(r, size);
    const bold = r.style === "bold";
    // A fraction under a root is drawn after the radical sign's room; the bar spans the fraction.
    const signRoom = r.frac.root ? (RADICAL.sign + indexExtra(r.frac.index)) * size : 0;
    const fw = r.frac.root ? w - signRoom - RADICAL.after * size : w;
    const cx = at + signRoom + fw / 2;
    // The bar overhangs the wider part by 0.4 mm each side.
    const half = Math.max(fracPartWidth(r.frac.num, size, bold), fracPartWidth(r.frac.den, size, bold)) / 2 + 0.4;
    if (r.frac.vector) {
      // A column vector: the entries centred one above the other, in tall round brackets, as exam papers print them.
      const top = axis - 0.55, bottom = axis + 0.55 + fs * 0.728;
      const hi = top - fs * 0.78, lo = bottom + fs * 0.22, mid = (hi + lo) / 2, b = vectorBracket(size);
      const wide = half + b * 0.35;
      const sw = heavy(fill, bold) ? 0.4 : 0.28;
      const bracket = (x0: number, dir: 1 | -1) =>
        `<path d="M ${n(x0)} ${n(hi)} Q ${n(x0 - dir * b * 0.75)} ${n(mid)} ${n(x0)} ${n(lo)}" fill="none" stroke="${fill}" stroke-width="${sw}"/>`;
      out.push(`<g data-fraction="vector">${bracket(cx - wide, 1)}${part(r.frac.num, cx, top, bold)}${part(r.frac.den, cx, bottom, bold)}${bracket(cx + wide, -1)}</g>`);
      at += w;
      continue;
    }
    if (r.frac.paren) {
      // paren{3/4}: round brackets as tall as the fraction, drawn as a column vector's are.
      const hi = axis - 0.55 - fs * 0.78, lo = axis + 0.55 + fs * 0.728 + fs * 0.22, mid = (hi + lo) / 2, b = vectorBracket(size);
      const wide = half + b * 0.35, sw = bold || fill.toLowerCase() === ANSWER_INK ? 0.4 : 0.28;
      const bracket = (x0: number, dir: 1 | -1) => `<path d="M ${n(x0)} ${n(hi)} Q ${n(x0 - dir * b * 0.75)} ${n(mid)} ${n(x0)} ${n(lo)}" fill="none" stroke="${fill}" stroke-width="${sw}"/>`;
      out.push(`<g data-fraction="brackets">${bracket(cx - wide, 1)}${bracket(cx + wide, -1)}</g>`);
    }
    // A part holding a square root is drawn piece by piece from its left edge, its radical drawn; a denominator holding
    // one moves down a little so the radical's bar clears the fraction bar, as does one holding a power. A numerator with
    // a descender or a subscript moves up, clear of the bar.
    const rooted = (s: string) => s.includes(ROOT_OPEN);
    const partSvg = (s: string, baseline: number) => (rooted(s) ? piecesSvg(fracPieces(s), cx - fracPartWidth(s, size, bold) / 2, baseline, fs, fill, bold) : part(s, cx, baseline, bold));
    const numBase = axis - 0.55 - numeratorLift(fracPieces(r.frac.num)) * fs;
    const denBase = axis + 0.55 + fs * 0.728 + Math.max(rooted(r.frac.den) ? ROOT_DEN_DROP : 0, denominatorDrop(fracPieces(r.frac.den)) * fs);
    // A bold fraction ("**Gradient = {1/2}**") has bold parts and a heavier bar, to match its words.
    const stacked = `${partSvg(r.frac.num, numBase)}<line x1="${n(cx - half)}" y1="${n(axis)}" x2="${n(cx + half)}" y2="${n(axis)}" stroke="${fill}" stroke-width="${heavy(fill, bold) ? 0.45 : 0.3}"/>${partSvg(r.frac.den, denBase)}`;
    if (r.frac.root) {
      // The radical runs from below the denominator to above the numerator, its bar across the whole fraction.
      const numPieces = fracPieces(r.frac.num);
      const top = numBase - (numPieces.some((p) => p.sup) ? 1.02 : 0.88) * fs - (rooted(r.frac.num) ? 0.2 * fs : 0);
      const radical = radicalSvg(at, denBase + 0.05 * size, top, cx + half + RADICAL.after * size * 0.7, size, fill, bold, r.frac.index);
      out.push(`<g data-fraction="stacked" data-root="true">${radical}${stacked}</g>`);
    } else out.push(`<g data-fraction="stacked">${stacked}</g>`);
    at += w;
  }
  flush();
  return out.join("");
}

/**
 * A fractional index (27^{2/3}) as exam papers print it: a small stacked fraction raised beside its base, its bar a little
 * above the middle of the digits and its sign (if any) on the bar's level. It fits the ordinary line height.
 */
export const IFRAC_BAR = 0.62;
function indexFractionSvg(r: Run, at: number, y: number, size: number, fill: string): string {
  const f = r.ifrac!;
  const bold = r.style === "bold";
  const p = indexFractionParts(f, size);
  const bar = y - IFRAC_BAR * size;
  const cx = at + p.sign + p.pad + p.part / 2;
  const half = p.part / 2 + p.pad * 0.6;
  const sign = f.sign ? `<text x="${n(at)}" y="${n(bar + 0.27 * p.fs)}" font-size="${n(p.fs)}" fill="${fill}"${answerStroke(fill, p.fs)}${bold ? ' font-weight="600"' : ""}>${esc(f.sign)}</text>` : "";
  const num = piecesText(fracPieces(f.num), cx, bar - 0.07 * size, p.fs, fill, bold, true);
  const den = piecesText(fracPieces(f.den), cx, bar + 0.07 * size + 0.728 * p.fs, p.fs, fill, bold, true);
  return `<g data-fraction="index">${sign}${num}<line x1="${n(cx - half)}" y1="${n(bar)}" x2="${n(cx + half)}" y2="${n(bar)}" stroke="${fill}" stroke-width="${heavy(fill, bold) ? 0.3 : 0.2}"/>${den}</g>`;
}

/** Gap between answer lines that share a row (mm). */
export const ANSWER_SLOT_GAP = 6;
/**
 * A lone inline answer line (inline: true, with no inline neighbours) is short: its prefix, a line
 * of about 30 mm (longer only if its saved answer needs it) and its suffix, left-aligned. A single
 * number never gets a full-width line (Tim, A7.05 marking; worksheet standard 0.3, rule P3).
 * Lines that are not inline keep the full width, for sentences.
 */
export const SHORT_ANSWER_LINE = 30;
export const loneSlot = (pre: number, post: number, answerW: number, w: number) => Math.min(w, pre + post + Math.max(SHORT_ANSWER_LINE, answerW ? answerW + 2 : 0));
/**
 * A right-hand answer line (right: true): its prefix, a line RIGHT_ANSWER_LINE mm long (or widthMm; longer only if its
 * saved answer needs it) and its suffix, together at the right margin, as Edexcel prints "Answer ........ cm³".
 */
export const RIGHT_ANSWER_LINE = 40;
export const rightSlot = (pre: number, post: number, answerW: number, w: number, widthMm = RIGHT_ANSWER_LINE) => Math.min(w, pre + post + Math.max(widthMm, answerW ? answerW + 2 : 0));
/**
 * An answer frame: fixed text with two or more short blanks on one left-aligned line, as Edexcel
 * prints "( ____ , ____ )" or "y = ____ x + ____" (Tim, A7.05 marking, 16 Nov 2026). Each blank is
 * 20 mm, longer only when its saved answer needs it. Offsets are millimetres from the frame's left
 * edge; `widthOf` measures text.
 */
export const FRAME_BLANK = 20;
export type FramePiece = { kind: "text"; x: number; text: string } | { kind: "blank"; x: number; end: number; answer: string };
/** `blankMm` (answerLine blankMm) and each blank's own widthMm replace the 20 mm; a saved answer may still lengthen a blank. */
export function answerFrame(widthOf: (s: string) => number, prefix: string, blanks: readonly { before: string; answer: string; widthMm?: number }[], suffix: string, blankMm?: number) {
  const pieces: FramePiece[] = [];
  let x = 0;
  // A comma or closing bracket sits close to the blank before it.
  const gapBefore = (t: string) => (pieces.length === 0 ? 0 : /^[,)\]]/.test(t) ? 0.8 : 1.2);
  const addText = (t: string) => {
    if (!t) return;
    x += gapBefore(t);
    pieces.push({ kind: "text", x, text: t });
    x += widthOf(t);
  };
  addText(prefix);
  for (const b of blanks) {
    addText(b.before);
    if (pieces.length) x += 1.2;
    const w = Math.max(b.widthMm ?? blankMm ?? FRAME_BLANK, b.answer ? widthOf(b.answer) + 4 : 0);
    pieces.push({ kind: "blank", x, end: x + w, answer: b.answer });
    x += w;
  }
  addText(suffix);
  return { pieces, width: x };
}
/** Shortest answer line a pupil can write on (mm). */
export const ANSWER_LINE_MIN = 18;
/**
 * Consecutive inline answer lines share a row in equal slots. Rows hold as many lines as fit: each
 * line needs its prefix, suffix and a line at least 18 mm long and as wide as its saved answer.
 * Lines that already fitted together stay on one row, exactly as before; lines that did not are
 * split into rows of equal size instead of overlapping (stress test, 14 November 2026). Maths-notation
 * (new) sheets only: older plain sheets keep their saved layout byte for byte.
 */
export function packAnswerLines<T>(lines: T[], width: number, need: (line: T) => number): T[][] {
  const most = Math.max(...lines.map(need));
  let k = lines.length;
  while (k > 1 && (width - (k - 1) * ANSWER_SLOT_GAP) / k < most) k--;
  const rows: T[][] = [];
  for (let i = 0; i < lines.length; i += k) rows.push(lines.slice(i, i + k));
  return rows;
}

/**
 * A part with one short answer puts its line on the question's last line when at least 30 mm is
 * left there and the saved answer fits on it; otherwise the answer gets a full row of its own, so
 * the answers copy never runs past the line (stress test, 14 November 2026). Maths-notation (new)
 * sheets only: older plain sheets keep their saved layout byte for byte.
 */
export const stubFits = (room: number, answer: string, size: number, maths: boolean) =>
  room >= 30 && (!maths || !answer || plainWidth(answer, size) + 2 <= room);

/**
 * A diagram's answers-copy SVG in the answer style's weight: each text element (or text-only group)
 * filled in the answer colour gains the same thin red outline as textSvg gives answers. Sizes are
 * left alone so the diagram's own layout is unchanged.
 */
export function emboldenAnswerText(svg: string): string {
  const fill = new RegExp(`\\bfill="${ANSWER_INK}"`, "i");
  // A text that sets stroke="none" (most diagrams do) takes the outline in its place; any other stroke is kept.
  const add = (tag: string, size: string | undefined) => {
    if (!size || /\bstroke="(?!none")/.test(tag)) return tag;
    const outline = `stroke="${ANSWER_INK}" stroke-width="${n(Number(size) * ANSWER_EMBOLDEN)}" stroke-linejoin="round"`;
    return /\bstroke="none"/.test(tag) ? tag.replace(/\bstroke="none"/, outline) : tag.replace(/\s*\/?>$/, (end) => ` ${outline}${end}`);
  };
  const sized = (tag: string) => tag.match(/\bfont-size="([\d.]+)(?:px)?"/)?.[1];
  // Text-only groups: <g fill=red font-size=..> <text>..</text>... </g>
  // A text's content is plain characters and tspans only, so the match is linear and stops at any other element.
  svg = svg.replace(/<g\b[^>]*>(?:\s*<text\b[^>]*>(?:[^<]|<\/?tspan\b[^>]*>)*<\/text>)+\s*<\/g>/g, (group) => {
    const open = group.match(/^<g\b[^>]*>/)![0];
    return fill.test(open) ? add(open, sized(open)) + group.slice(open.length) : group;
  });
  return svg.replace(/<text\b[^>]*>/g, (tag) => (fill.test(tag) ? add(tag, sized(tag)) : tag));
}
