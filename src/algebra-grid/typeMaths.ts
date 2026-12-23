/**
 * Type the maths for expanding and factorising grids (ALG-10, ALG-21, campaign change 4, Dec 2026).
 *
 * - `formatQuestion` typesets the question as exam papers print it: "(x + 5)(x − 2)", "x² + 5x + 6", "23 × 47".
 * - `readHeadings` reads the grid's structure from the question: "3(x + 4)" gives a row heading 3 and column
 *   headings x, +4; "(x + 5)(x − 2)" gives x, +5 down the side and x, −2 along the top; "23 × 47" gives place-value
 *   parts. Only the headings are set up; the product cells stay blank (they are the pupils' work), so nothing is
 *   revealed. A factorising question gives no headings (they are the answer): the grid is only sized for it.
 */
import { MAX_TERMS, create, expandedExpression, fillProducts, normalTerm, polynomial, validate, type Envelope } from "../../packages/algebra-grid-core/src";
import { normalNumber, numericFactors, numberText, placeValueParts } from "../../packages/algebra-grid-core/src/numeric";

type Mode = Envelope["document"]["mode"];

/** Spaces round + and − between terms, a true minus, × between numbers. Brackets and powers stay as typed. */
export function formatQuestion(text: string, mode: Mode): string {
  const s = text.trim().replace(/\s+/g, "");
  if (mode === "multiply") return s.replace(/[x×*]/gi, " × ");
  return s
    .replace(/-/g, "−")
    .replace(/(?<=[^(^×÷*/])([+−])/g, " $1 ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface GridReading {
  /** Row headings (down the side), then column headings (along the top), in the core's saved form. */
  left: string[];
  top: string[];
  chips: { key: string; text: string; ok: boolean }[];
  error?: string;
}

const show = (t: string) => t.replace(/-/g, "−").replace(/\^2/g, "²").replace(/\^3/g, "³");
/** "x+5" → ["x", "+5"]; "−2x+3" → ["-2x", "+3"]. */
function terms(bracket: string): string[] {
  const s = bracket.replace(/\s+/g, "").replace(/−/g, "-").replace(/²/g, "^2").replace(/³/g, "^3");
  const parts = s.match(/[+-]?[^+-]+/g);
  if (!parts || parts.join("") !== s) throw Error(`Check the signs in "${bracket}".`);
  return parts.map((p, i) => {
    const t = normalTerm(p);
    return i === 0 ? t.replace(/^\+/, "") : /^[+-]/.test(t) ? t : `+${t}`;
  });
}

/** The headings a question gives, or why it gives none. */
export function readHeadings(text: string, mode: Mode): GridReading {
  const raw = text.trim();
  if (!raw) return { left: [], top: [], chips: [], error: "Type the question, such as (x + 5)(x − 2)." };
  try {
    if (mode === "multiply") {
      const [a, b] = numericFactors(raw);
      const top = placeValueParts(a).map(normalNumber),
        left = placeValueParts(b).map(normalNumber);
      if (top.length > MAX_TERMS || left.length > MAX_TERMS) throw Error(`Use numbers with at most ${MAX_TERMS} parts.`);
      return { left, top, chips: [{ key: "Top", text: `${numberText(a)} → ${top.join(", ")}`, ok: true }, { key: "Side", text: `${numberText(b)} → ${left.join(", ")}`, ok: true }] };
    }
    if (mode === "factorise") {
      const p = polynomial(raw);
      const degree = p.reduce((d, c, i) => (c !== 0n ? i : d), 0);
      return {
        left: [],
        top: [],
        chips: [
          { key: "To factorise", text: show(formatQuestion(raw, mode)), ok: true },
          { key: "", text: degree >= 2 ? "a quadratic: a 2 by 2 grid" : "a common factor: a 1 by 2 grid", ok: true },
        ],
      };
    }
    // Expanding: k(…), (…)(…) or (…)(…)(…) (three brackets: the first two are multiplied in the grid's two sides only
    // when there are two factors).
    expandedExpression(raw);
    const s = raw.replace(/\s+/g, "");
    const first = s.indexOf("(");
    if (first < 0) throw Error("Type brackets to expand, such as 3(x + 4) or (x + 2)(x − 3).");
    const prefix = s.slice(0, first),
      groups = s.slice(first).match(/\([^()]+\)/g) ?? [];
    let factors: string[][];
    if (prefix && groups.length === 1) factors = [terms(prefix), terms(groups[0].slice(1, -1))];
    else if (!prefix && groups.length === 2) factors = groups.map((g) => terms(g.slice(1, -1)));
    else throw Error("A grid has two sides: type one number or term times a bracket, or two brackets.");
    let [left, top] = factors;
    // The longer factor goes along the top, as on the cubic example.
    if (left.length > top.length) [left, top] = [top, left];
    if (left.length > MAX_TERMS || top.length > MAX_TERMS) throw Error(`Use at most ${MAX_TERMS} terms in each bracket.`);
    return {
      left,
      top,
      chips: [
        { key: "Side", text: left.map(show).join("  "), ok: true },
        { key: "Top", text: top.map(show).join("  "), ok: true },
      ],
    };
  } catch (err) {
    return { left: [], top: [], chips: [], error: err instanceof Error ? err.message : String(err) };
  }
}

/** True when the grid's headings already match a reading (the chip has nothing to offer). */
export function headingsMatch(e: Envelope, r: GridReading) {
  const d = e.document;
  return (
    d.rows.length === r.left.length + 1 &&
    d.columns.length === r.top.length + 1 &&
    r.left.every((v, i) => d.rows[i + 1].cells[0].value === v) &&
    r.top.every((v, i) => d.rows[0].cells[i + 1].value === v)
  );
}

/**
 * Sets up the grid from a reading: the headings shown, every product blank. Settings, the question and the answer
 * lines are kept; cell sizes are kept for the columns that stay.
 */
export function setUpGrid(e: Envelope, r: GridReading): Envelope {
  if (r.error || !r.top.length || !r.left.length) throw Error(r.error ?? "This question gives no headings.");
  const fresh = create(r.left.length + 1, r.top.length + 1);
  const n = structuredClone(e);
  n.document.columns = fresh.document.columns.map((c) => ({ ...c, widthMm: n.document.cellMm }));
  n.document.rows = fresh.document.rows;
  r.top.forEach((v, i) => (n.document.rows[0].cells[i + 1] = { value: v, hidden: false }));
  r.left.forEach((v, i) => (n.document.rows[i + 1].cells[0] = { value: v, hidden: false }));
  n.document.sourceId = null;
  return validate(n);
}

/** An empty grid of the size a factorising question needs: 2 by 2 for a quadratic, 1 by 2 for a common factor. */
export function sizeForFactorising(e: Envelope, text: string): Envelope {
  const p = polynomial(text);
  const degree = p.reduce((d, c, i) => (c !== 0n ? i : d), 0);
  const rows = degree >= 2 ? 3 : 2;
  const fresh = create(rows, 3);
  const n = structuredClone(e);
  n.document.columns = fresh.document.columns.map((c) => ({ ...c, widthMm: n.document.cellMm }));
  n.document.rows = fresh.document.rows;
  n.document.sourceId = null;
  return validate(n);
}

/**
 * Fill products (ALG-11), an explicit teacher action: every product cell gets its product. With `asPupilSpaces`,
 * only what the fill writes (a cell that was empty, or whose value it changes) becomes a pupil space; a given cell
 * the fill leaves as it was keeps exactly what pupils saw of it (shown, a pupil space or left out).
 */
export function fillProductsAs(e: Envelope, asPupilSpaces: boolean): Envelope {
  const next = structuredClone(fillProducts(e));
  next.document.rows.forEach((row, r) =>
    row.cells.forEach((cell, c) => {
      if (!r || !c || cell.value === null) return;
      const was = e.document.rows[r].cells[c];
      if (was.value !== null && sameValue(e.document.mode, was.value, cell.value)) row.cells[c] = structuredClone(was);
      else cell.hidden = asPupilSpaces || was.hidden;
    }),
  );
  return validate(next);
}
/** The same value however it is written: "+2x" and "2x", "x^2" and "1x^2"; numbers by value. */
function sameValue(mode: Envelope["document"]["mode"], a: string, b: string) {
  if (a === b) return true;
  try {
    const plain = (t: string) => t.trim().replace(/^\+/, "");
    return mode === "multiply" ? normalNumber(plain(a)) === normalNumber(plain(b)) : normalTerm(plain(a)) === normalTerm(plain(b));
  } catch {
    return false;
  }
}
