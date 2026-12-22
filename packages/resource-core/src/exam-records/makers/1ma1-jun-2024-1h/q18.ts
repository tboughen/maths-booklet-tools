/**
 * June 2024 1H Q18: show that the sum of two recurring decimals, one with a two-digit repeat from the first decimal
 * place (0.ab recurring) and one with a single digit before a two-digit repeat (0.c then de recurring), can be written as
 * a fraction with a given denominator, m over 66, with m a whole number.
 * Difficulty kept: the first decimal is k/33 (99ths that cancel by 3 only), the second x/22 (990ths that cancel by 45),
 * so both conversions, the cancelling and the common denominator 66 are the exam's; the sum is below 1 and m/66 is in
 * lowest terms, as in the exam. Only k and x change; draws never reuse the exam's k or x, so neither decimal repeats.
 * Until the card renderer prints recurring dots, the decimals are written out, which is easier than dot notation.
 */
import type { ExamMaker } from "../../maker";
import { add, frac, type Fraction } from "../../../engine/fraction";

type V = { k: number; x: number };

/** k/33 with a two-digit repeat that does not start with 0 and cancels from 99ths by exactly 3. */
const KS = Array.from({ length: 32 }, (_, i) => i + 1).filter((k) => 3 * k >= 10 && k % 3 !== 0 && k % 11 !== 0);
/** x/22 with a non-zero digit before the repeat (x = 1 gives 0.0454...). */
const XS = [3, 5, 7, 9, 13, 15, 17, 19, 21];

/** The first n decimal digits of n/d (0 < n/d < 1) by long division. */
function digitsOf(n: number, d: number, count: number): number[] {
  const out: number[] = [];
  let r = n % d;
  for (let i = 0; i < count; i++) { r *= 10; out.push(Math.floor(r / d)); r %= d; }
  return out;
}

/** The printed digits: the first decimal's repeat p q, the second's digit c and repeat e f. */
function printed(v: V) {
  const [p, q] = digitsOf(v.k, 33, 2);
  const [c, e, f] = digitsOf(v.x, 22, 3);
  return { p, q, c, e, f };
}

/** A recurring decimal's digits written out to `count` places: before the repeat, then the repeat over and over. */
const expand = (pre: number[], rep: number[], count: number) =>
  Array.from({ length: count }, (_, i) => (i < pre.length ? pre[i] : rep[(i - pre.length) % rep.length]));

const m66 = (s: Fraction) => (66 % s.d === 0 ? s.n * (66 / s.d) : NaN);

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_1H_Q18",
  version: 2,
  title: "Add two recurring decimals as fractions over a given denominator",
  // Never the exam's own k or x (5 and 5), so no variant repeats either of the exam's decimals.
  draw: (r) => ({ k: r.pick(KS.filter((k) => k !== 5)), x: r.pick(XS.filter((x) => x !== 5)) }),
  problems(v) {
    const out: string[] = [];
    if (!KS.includes(v.k)) out.push("The first decimal is not 0.ab recurring over 33 (cancelling from 99ths by 3 only, no leading 0).");
    if (!XS.includes(v.x)) out.push("The second decimal is not 0.c then de recurring over 22 with c not 0.");
    const m = 2 * v.k + 3 * v.x;
    if (m >= 66) out.push("The sum is not below 1.");
    if (m % 11 === 0) out.push("The sum over 66 would cancel.");
    const d = printed(v);
    // The printed digits must be the fractions: 0.pq recurring = pq/99 and 0.c(ef) = (cef − c)/990.
    if (10 * d.p + d.q !== 3 * v.k) out.push("The first decimal's digits do not match k/33.");
    if (100 * d.c + 10 * d.e + d.f - d.c !== 45 * v.x) out.push("The second decimal's digits do not match x/22.");
    if (d.c === d.f) out.push("The second decimal would be written with its repeat starting at the first place.");
    return out;
  },
  answers(v) {
    // Each decimal to a fraction from its printed digits (100a − a and 1000b − 10b), then added exactly.
    const d = printed(v);
    const a = frac(10 * d.p + d.q, 99);
    const b = frac(100 * d.c + 10 * d.e + d.f - d.c, 990);
    return { "18": `{${m66(add(a, b))}/66}` };
  },
  checks(v) {
    // Second way: add the two decimals written out digit by digit (12 places), read the sum's digits t1 t2 t3, and
    // convert the sum as one recurring decimal (1000s − 10s = t1t2t3 − t1 over 990).
    const d = printed(v);
    const A = expand([], [d.p, d.q], 12), B = expand([d.c], [d.e, d.f], 12);
    const sum = BigInt(A.join("")) + BigInt(B.join(""));
    const t = sum.toString().padStart(12, "0").split("").map(Number);
    const s = frac(100 * t[0] + 10 * t[1] + t[2] - t[0], 990);
    return { "18": `{${m66(s)}/66}` };
  },
  key: (v) => `${v.k}|${v.x}`,
  features(v) {
    const m = 2 * v.k + 3 * v.x;
    return {
      first: KS.includes(v.k) ? "0.ab recurring = k/33" : "other",
      second: XS.includes(v.x) ? "0.c(de) recurring = x/22" : "other",
      target: 66,
      sum: m < 66 && m % 11 !== 0 ? "below 1, m/66 in lowest terms" : "other",
    };
  },
  slots(v) {
    const d = printed(v);
    const ab = `${d.p}${d.q}`, cef = `${d.c}${d.e}${d.f}`;
    const m = 2 * v.k + 3 * v.x;
    const sd = digitsOf(m, 66, 3);
    // Three repeats, as on the card.
    const rep = (pre: string, r: string) => `${pre}${r}${r}${r}...`;
    return {
      // Written out with three repeats: the card renderer has no recurring-dot markup (combining dots misprint).
      a: `0.${ab}${ab}${ab}...`,
      b: `0.${d.c}${d.e}${d.f}${d.e}${d.f}${d.e}${d.f}...`,
      aLong: `0.${rep("", ab)}`,
      bLong: `0.${rep(`${d.c}`, `${d.e}${d.f}`)}`,
      sumLong: `0.${rep(`${sd[0]}`, `${sd[1]}${sd[2]}`)}`,
      a100: `${ab}.${ab}${ab}${ab}...`,
      aNum: ab,
      aSimp: `{${v.k}/33}`,
      b10: `${d.c}.${d.e}${d.f}${d.e}${d.f}${d.e}${d.f}...`,
      b1000: `${cef}.${d.e}${d.f}${d.e}${d.f}${d.e}${d.f}...`,
      bNum: String(45 * v.x),
      bSimp: `{${v.x}/22}`,
      s10: `${sd[0]}.${sd[1]}${sd[2]}${sd[1]}${sd[2]}${sd[1]}${sd[2]}...`,
      s1000: `${sd.join("")}.${sd[1]}${sd[2]}${sd[1]}${sd[2]}${sd[1]}${sd[2]}...`,
      // 100s − s = 99m/66 = 1.5m, a terminating decimal (the other accepted route).
      s100diff: (1.5 * m).toString(),
      sNum: String(100 * sd[0] + 10 * sd[1] + sd[2] - sd[0]),
      a66: String(2 * v.k),
      b66: String(3 * v.x),
      m: String(m),
      answer: `{${m}/66}`,
    };
  },
};
export default maker;
