/**
 * Checks that each written line follows from the line above and its bubbles, so an edited
 * question never keeps an old answer without a teacher note (review MCB-04: 3x − 5 = 16 revised
 * to = 19 kept the hidden lines 3x = 21 and x = 7). Only sides that read as linear expressions
 * with exact numbers are checked: 3x − 5, (y − 2)/3, 2(a + 4), x/4 + 1. Squares, roots, products
 * of letters and anything else are left alone, so the check never guesses. Nothing is calculated
 * into the diagram: the result is only a note for the teacher.
 */
import * as Q from "../../function-machine-core/src/rational";
import { typesetOp, typesetSide } from "./maths";

/** A linear expression: letter → coefficient, with "" for the constant. */
export type Linear = Map<string, Q.Q>;

const ZERO = Q.q(0n);
const constant = (x: Q.Q): Linear => new Map([["", x]]);
const isConstant = (a: Linear) => [...a.keys()].every((k) => k === "" || Q.eq(a.get(k)!, ZERO));
const constOf = (a: Linear) => a.get("") ?? ZERO;
function combine(a: Linear, b: Linear, sign: 1 | -1): Linear {
  const out = new Map(a);
  for (const [k, v] of b) out.set(k, (sign === 1 ? Q.add : Q.sub)(out.get(k) ?? ZERO, v));
  return out;
}
const scale = (a: Linear, by: Q.Q): Linear => new Map([...a].map(([k, v]) => [k, Q.mul(v, by)]));
export function sameLinear(a: Linear, b: Linear): boolean {
  for (const k of new Set([...a.keys(), ...b.keys()])) if (!Q.eq(a.get(k) ?? ZERO, b.get(k) ?? ZERO)) return false;
  return true;
}

class Unreadable extends Error {}

/** Reads a typeset side as a linear expression, or null when it is not one (or not certain). */
export function readLinear(text: string): Linear | null {
  const t = typesetSide(text);
  // A mixed number (1 1/2) would read as a product; leave it alone.
  if (!t || /\d\s+\d/.test(t)) return null;
  const tokens = t.match(/\d+(?:\.\d+)?|[A-Za-z]|[+−×÷/()]|\S/g) ?? [];
  let i = 0;
  const peek = () => tokens[i];
  const atomStarts = (tok: string | undefined) => !!tok && (/^\d/.test(tok) || /^[A-Za-z]$/.test(tok) || tok === "(");
  function expr(): Linear {
    let a = term();
    while (peek() === "+" || peek() === "−") {
      const sign = tokens[i++] === "+" ? 1 : -1;
      a = combine(a, term(), sign);
    }
    return a;
  }
  function product(a: Linear, b: Linear): Linear {
    if (isConstant(a)) return scale(b, constOf(a));
    if (isConstant(b)) return scale(a, constOf(b));
    throw new Unreadable();
  }
  function term(): Linear {
    let a = unary();
    for (;;) {
      const tok = peek();
      if (tok === "×") {
        i++;
        a = product(a, unary());
      } else if (tok === "÷" || tok === "/") {
        i++;
        const b = unary();
        if (!isConstant(b) || Q.eq(constOf(b), ZERO)) throw new Unreadable();
        a = scale(a, Q.div(Q.q(1n), constOf(b)));
      } else if (atomStarts(tok)) {
        // 3x, 2(x + 1), (x + 1)(x + 2) is refused by product() as not linear.
        a = product(a, atom());
      } else return a;
    }
  }
  function unary(): Linear {
    if (peek() === "−") {
      i++;
      return scale(unary(), Q.q(-1n));
    }
    if (peek() === "+") {
      i++;
      return unary();
    }
    return atom();
  }
  function atom(): Linear {
    const tok = tokens[i++];
    if (tok === undefined) throw new Unreadable();
    if (/^\d/.test(tok)) {
      const n = Q.parse(tok);
      if (!n) throw new Unreadable();
      return constant(n);
    }
    if (/^[A-Za-z]$/.test(tok)) return new Map([[tok, Q.q(1n)]]);
    if (tok === "(") {
      const a = expr();
      if (tokens[i++] !== ")") throw new Unreadable();
      return a;
    }
    throw new Unreadable();
  }
  try {
    const out = expr();
    return i === tokens.length ? out : null;
  } catch {
    // Unreadable, or a division by zero inside the numbers.
    return null;
  }
}

/** Applies a bubble (+5, −3x, ×2, ÷3) to a side; null for a square, root or anything unread. */
export function applyBubble(side: Linear, op: string): Linear | null {
  const t = typesetOp(op);
  const m = t.match(/^([+−×÷])(.+)$/);
  if (!m) return null;
  const by = readLinear(m[2]);
  if (!by) return null;
  if (m[1] === "+") return combine(side, by, 1);
  if (m[1] === "−") return combine(side, by, -1);
  if (!isConstant(by)) return null;
  const k = constOf(by);
  if (m[1] === "×") return scale(side, k);
  if (Q.eq(k, ZERO)) return null;
  return scale(side, Q.div(Q.q(1n), k));
}

/** A written decimal that is the exact value rounded to its own places (x = 2.33 for 7/3) is not wrong. */
function roundedTo(exact: Linear, written: string): boolean {
  const m = typesetSide(written).match(/^−?\d+\.(\d+)$/);
  if (!m || !isConstant(exact)) return false;
  const v = constOf(exact),
    places = m[1].length;
  const value = Number(v.n) / Number(v.d);
  return Math.abs(value - Number(typesetSide(written).replace("−", "-"))) <= 0.5 * 10 ** -places + 1e-12;
}

const shown = (lhs: string, rel: string, rhs: string) => `${typesetSide(lhs)} ${rel} ${typesetSide(rhs)}`;

/**
 * Notes for lines that do not follow from the line above and its bubbles. Each side is checked
 * on its own; a blank side or bubble (a pupil space with no saved answer) stops the check for that
 * side until the next written line.
 */
export function lineNotes(d: {
  first: { lhs: { text: string }; rel: string; rhs: { text: string } };
  steps: { left: { op: { text: string } }; right: { op: { text: string } }; line: { lhs: { text: string }; rel: string; rhs: { text: string } } }[];
}): string[] {
  const out: string[] = [];
  let above = d.first;
  d.steps.forEach((s, i) => {
    const where = d.steps.length > 1 ? `Step ${i + 1}: ` : "";
    const wrong = (["lhs", "rhs"] as const).some((side) => {
      const op = (side === "lhs" ? s.left : s.right).op.text;
      const from = above[side].text ? readLinear(above[side].text) : null;
      const written = s.line[side].text ? readLinear(s.line[side].text) : null;
      if (!op || !from || !written) return false;
      const expected = applyBubble(from, op);
      return !!expected && !sameLinear(expected, written) && !roundedTo(expected, s.line[side].text);
    });
    if (wrong) {
      const ops = [s.left.op.text, s.right.op.text].filter(Boolean).map(typesetOp).join(" and ");
      const said = `"${shown(s.line.lhs.text, s.line.rel, s.line.rhs.text)}" does not follow from "${shown(above.lhs.text, above.rel, above.rhs.text)}" with ${ops}. If the question changed, check the saved answers.`;
      out.push(where ? where + said : said);
    }
    above = s.line;
  });
  return out;
}
