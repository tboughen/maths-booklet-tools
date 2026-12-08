/**
 * Exact fractions for the question engine: answers are worked out exactly and never rounded. A fraction is always
 * kept in lowest terms with a positive denominator. Numbers stay well inside safe whole numbers for school questions;
 * anything larger is refused rather than rounded.
 */

export type Fraction = { readonly n: number; readonly d: number };

const gcd = (a: number, b: number): number => {
  a = Math.abs(a); b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};

const safe = (x: number) => {
  if (!Number.isSafeInteger(x)) throw new Error(`The number ${x} is too large to keep exact.`);
  return x;
};

/** The fraction n/d in lowest terms. */
export function frac(n: number, d = 1): Fraction {
  if (!Number.isInteger(n) || !Number.isInteger(d)) throw new Error(`A fraction needs whole numbers, not ${n}/${d}.`);
  if (d === 0) throw new Error("A fraction cannot have a denominator of 0.");
  const g = gcd(n, d) || 1;
  const s = d < 0 ? -1 : 1;
  return { n: safe((s * n) / g) || 0, d: safe((s * d) / g) };
}

export const add = (a: Fraction, b: Fraction) => frac(safe(safe(a.n * b.d) + safe(b.n * a.d)), safe(a.d * b.d));
export const sub = (a: Fraction, b: Fraction) => frac(safe(safe(a.n * b.d) - safe(b.n * a.d)), safe(a.d * b.d));
export const mul = (a: Fraction, b: Fraction) => frac(safe(a.n * b.n), safe(a.d * b.d));
export const div = (a: Fraction, b: Fraction) => {
  if (b.n === 0) throw new Error("Cannot divide by 0.");
  return frac(safe(a.n * b.d), safe(a.d * b.n));
};
export const equals = (a: Fraction, b: Fraction) => a.n === b.n && a.d === b.d;
export const isWhole = (a: Fraction) => a.d === 1;
export const compare = (a: Fraction, b: Fraction) => Math.sign(safe(a.n * b.d) - safe(b.n * a.d));

/** Plain text, "3/4" or "2"; a minus sign is the true minus (−), as the booklets print it. */
export function fractionText(a: Fraction): string {
  const sign = a.n < 0 ? "−" : "";
  return a.d === 1 ? `${sign}${Math.abs(a.n)}` : `${sign}${Math.abs(a.n)}/${a.d}`;
}

/** Booklet answer text: a whole number as it is, a fraction stacked ("{3/4}"), never a decimal. */
export function answerText(a: Fraction): string {
  const sign = a.n < 0 ? "−" : "";
  return a.d === 1 ? `${sign}${Math.abs(a.n)}` : `${sign}{${Math.abs(a.n)}/${a.d}}`;
}
