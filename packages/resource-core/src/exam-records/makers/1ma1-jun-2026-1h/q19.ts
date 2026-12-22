/**
 * June 2026 1H Q19: a histogram of five classes of unequal width (0-15, 15-25, 25-30, 30-50, 50-70) drawn on 2 mm
 * graph paper with NO frequency density scale. One sentence says how many more are in the narrow 25-30 class than in
 * the first 0-15 class. Pupils use that difference to fix the scale (people per square), then find every class's
 * frequency and the total.
 * Difficulty kept: the exam's classes and grid (1 cm = 5 years across, 9 cm high); the two compared bars (classes 1
 * and 3) and class 4 sit on 1 cm lines while classes 2 and 5 need small-square readings; the difference is a whole
 * number of square centimetres (2 to 5 cm²) and the scale is always 1 cm² = 5 people (so 1 small square = 0.2 people,
 * every frequency whole), exactly as in the exam; one hump with the narrow class tallest and the last class shortest;
 * the tallest bar stays a centimetre below the top of the grid. Only the bar heights (and so the difference and the
 * total) change.
 */
import type { ExamMaker } from "../../maker";
import type { Features } from "../../../engine/family";
import { add, div, frac, mul, sub, type Fraction } from "../../../engine/fraction";

/** h: the five bar heights in 2 mm squares (5 to a centimetre), in class order. */
type V = { h: number[] };

const EDGES = [0, 15, 25, 30, 50, 70];
const WIDTHS = EDGES.slice(1).map((e, i) => e - EDGES[i]);
/** People in one 2 mm square (1 year wide, 0.2 frequency density high): the exam's scale. */
const PER_SMALL = frac(1, 5);
const NB = "\u00a0";
const X = `${NB}×${NB}`;
const on = (h: number) => h % 5 === 0;
const dec = (n: number, d: number) => String(Math.round((n / d) * 1000) / 1000);

/** Frequency of each class: width (years) × height (small squares) × people per small square. */
const freqs = (v: V) => v.h.map((h, i) => mul(frac(WIDTHS[i] * h), PER_SMALL));
const diff = (v: V) => sub(freqs(v)[2], freqs(v)[0]);

/** First way: the equation 15 × h1 × s + D = 5 × h3 × s for s (people per small square), then each class added. */
function byEquation(v: V): Fraction {
  const D = diff(v);
  const s = div(D, frac(WIDTHS[2] * v.h[2] - WIDTHS[0] * v.h[0]));
  return v.h.reduce((t, h, i) => add(t, mul(frac(WIDTHS[i] * h), s)), frac(0));
}
/** Second way: areas in square centimetres (1 cm = 5 years, 1 cm = 5 small squares), people per cm² from the difference. */
function byArea(v: V): Fraction {
  const cm2 = v.h.map((h, i) => mul(frac(WIDTHS[i], 5), frac(h, 5)));
  const perCm2 = div(diff(v), sub(cm2[2], cm2[0]));
  return mul(cm2.reduce((t, a) => add(t, a), frac(0)), perCm2);
}
const whole = (f: Fraction) => (f.d === 1 ? String(f.n) : "?");

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2026_1H_Q19",
  version: 1,
  title: "Total frequency from a histogram with no density scale",
  draw(r) {
    const h1 = r.pick([5, 10]);
    const h3 = r.pick([30, 35, 40]);
    const D = h3 - 3 * h1;
    if (D < 10 || D > 25) return null;
    const h4 = 5 * r.int(Math.max(2, h1 / 5 + 1), 5);
    const h2 = r.int(h4 + 1, h3 - 1);
    const h5 = r.int(1, Math.min(9, h1 - 1));
    const v = { h: [h1, h2, h3, h4, h5] };
    if (maker.problems(v).length) return null;
    // Never the exam's published answer.
    if (whole(byEquation(v)) === "202") return null;
    return v;
  },
  problems(v) {
    const out: string[] = [];
    const h = v.h;
    if (h.length !== 5 || h.some((x) => !Number.isInteger(x) || x < 1)) return ["Five whole bar heights in 2 mm squares."];
    const [h1, h2, h3, h4, h5] = h;
    if (!on(h1) || !on(h3) || !on(h4)) out.push("Classes 1, 3 and 4 end on 1 cm lines.");
    if (on(h2) || on(h5)) out.push("Classes 2 and 5 need small-square readings (not on a 1 cm line).");
    if (!(h3 > h2 && h2 > h4 && h4 > h1 && h1 > h5)) out.push("Bar order as in the exam: class 3 tallest, then 2, 4, 1, 5.");
    if (h3 > 40) out.push("The tallest bar stays at least 1 cm below the top of the 9 cm grid.");
    if (h3 < 30) out.push("The tallest bar is at least 6 cm high.");
    const D = h3 - 3 * h1;
    if (D < 10 || D > 25) out.push("The difference is 10 to 25 people (2 to 5 cm² at 1 cm² = 5 people).");
    return out;
  },
  answers: (v) => ({ "19": whole(byEquation(v)) }),
  checks: (v) => ({ "19": whole(byArea(v)) }),
  key: (v) => v.h.join(","),
  features(v): Features {
    const [h1, , h3] = v.h;
    const D = diff(v);
    return {
      classes: WIDTHS.join(","),
      onLines: v.h.filter(on).length,
      comparedOnLines: on(h1) && on(h3) ? "yes" : "no",
      differenceCm2: D.d === 1 && D.n % 5 === 0 && D.n >= 10 && D.n <= 25 ? "2 to 5 whole" : "other",
      perCm2: "5",
      wholeFrequencies: freqs(v).every((f) => f.d === 1) ? "yes" : "no",
      tallest: v.h.indexOf(Math.max(...v.h)) === 2 ? "narrow class" : "other",
    };
  },
  slots(v) {
    const f = freqs(v).map((x) => x.n);
    const D = diff(v).n;
    const cm2 = v.h.map((h, i) => (WIDTHS[i] / 5) * (h / 5));
    const total = f.reduce((s, x) => s + x, 0);
    const small = v.h.reduce((s, h, i) => s + WIDTHS[i] * h, 0);
    const s: Record<string, string | number> = {
      D,
      diffCm2: dec(D, 5),
      total: String(total),
      eqn: `${WIDTHS[0] * v.h[0]}*x*${NB}+${NB}${D} = ${WIDTHS[2] * v.h[2]}*x*`,
      freqWork: v.h.map((h, i) => `${dec(WIDTHS[i], 5)}${X}${dec(h, 5)}${X}5 (= ${f[i]})`).join(" or "),
      areaSum: v.h.map((h, i) => `${dec(WIDTHS[i], 5)}${X}${dec(h, 5)}`).join(" + ") + ` (= ${dec(Math.round(cm2.reduce((a, b) => a + b, 0) * 100), 100)})`,
      smallSum: v.h.map((h, i) => `${WIDTHS[i]}${X}${h}`).join(" + ") + ` (= ${small})`,
      cm2Total: dec(Math.round(cm2.reduce((a, b) => a + b, 0) * 100), 100),
      smallTotal: small,
      freqList: f.join(" + "),
    };
    v.h.forEach((h, i) => {
      s[`y${i + 1}`] = h / 5;
      s[`f${i + 1}`] = f[i];
    });
    return s;
  },
};
export default maker;
