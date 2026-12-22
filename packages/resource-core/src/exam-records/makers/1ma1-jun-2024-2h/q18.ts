/**
 * June 2024 2H Q18: a bag holds a counters of colour A, b of colour B and c of colour C. Three are taken at random
 * (without replacement). Find the probability that afterwards more of colour B than colour A are left in the bag.
 * Difficulty kept: a = b + 1 always, so the only qualifying draws are two A and one C (three orders) and three A, the
 * exam's four products added; three draws; the third colour has 1 to 3 counters; the bag holds 6 to 13 counters; the
 * answer is an exact fraction. a = b would add more cases (harder), a = b + 2 would leave only AAA (easier).
 * Variants never use the exam's counts, nor counts whose answer equals the exam's.
 */
import type { ExamMaker } from "../../maker";
import { add, answerText, frac, mul, type Fraction } from "../../../engine/fraction";

type V = { name: string; colours: [string, string, string]; b: number; c: number };

const NAMES = ["Tony", "Amir", "Bella", "Chen", "Dev", "Ellie", "Femi", "Grace", "Hugo", "Isla", "Jack", "Kofi", "Lena", "Maya", "Noah", "Priya", "Sam", "Zara"];
/** Colours with different first letters, so RRG-style labels never clash. */
const COLOURS = ["red", "yellow", "green", "blue", "white", "orange", "purple"];

const total = (v: V) => 2 * v.b + 1 + v.c;
const a = (v: V) => v.b + 1;

/** The answer by adding the products of the qualifying orders (as a pupil does). */
function byProducts(v: V): Fraction {
  const A = a(v), N = total(v);
  const p = (...ns: number[]) => ns.reduce((acc, n, i) => mul(acc, frac(n, N - i)), frac(1));
  const aac = p(A, A - 1, v.c), aca = p(A, v.c, A - 1), caa = p(v.c, A, A - 1), aaa = p(A, A - 1, A - 2);
  return add(add(aac, aca), add(caa, aaa));
}

/** The answer by listing every ordered draw of three separate counters and counting those that qualify. */
function byListing(v: V): Fraction {
  const A = a(v), N = total(v);
  const colour = (i: number) => (i < A ? 0 : i < A + v.b ? 1 : 2);
  let good = 0, all = 0;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (let k = 0; k < N; k++) {
    if (i === j || j === k || i === k) continue;
    all++;
    const taken = [0, 0, 0];
    for (const x of [i, j, k]) taken[colour(x)]++;
    if (v.b - taken[1] > A - taken[0]) good++;
  }
  return frac(good, all);
}

const EXAM_ANSWER = "5/28";

const maker: ExamMaker<V> = {
  question: "1MA1_JUN_2024_2H_Q18",
  version: 1,
  title: "Probability of what is left after taking three counters without replacement",
  // Nine sets of counts; 1/5 and 2/11 each come from two of them.
  maxAnswerShare: 0.3,
  draw(r) {
    const b = r.int(2, 5), c = r.int(1, 3);
    const cols = r.shuffle(COLOURS).slice(0, 3) as [string, string, string];
    const v: V = { name: r.pick(NAMES), colours: cols, b, c };
    if (b === 3 && c === 1) return null;
    const ans = byProducts(v);
    if (`${ans.n}/${ans.d}` === EXAM_ANSWER) return null;
    return v;
  },
  problems(v) {
    const out: string[] = [];
    if (!NAMES.includes(v.name)) out.push("The name is not one of the list.");
    if (v.colours.length !== 3 || new Set(v.colours).size !== 3 || !v.colours.every((c) => COLOURS.includes(c))) out.push("The colours are not three different colours from the list.");
    if (!Number.isInteger(v.b) || v.b < 2 || v.b > 5) out.push("The second colour's count is not 2 to 5.");
    if (!Number.isInteger(v.c) || v.c < 1 || v.c > 3) out.push("The third colour's count is not 1 to 3.");
    if (total(v) > 13) out.push("The bag holds more than 13 counters.");
    return out;
  },
  answers: (v) => ({ "18": answerText(byProducts(v)) }),
  checks: (v) => ({ "18": answerText(byListing(v)) }),
  key: (v) => `${v.b}|${v.c}|${v.colours.join(",")}`,
  features: (v) => ({
    draws: 3,
    // a = b + 1 is what makes exactly AAC (three orders) and AAA qualify.
    counts: a(v) === v.b + 1 && v.c >= 1 && v.c <= 3 ? "first = second + 1, third 1 to 3" : "other",
    cases: "AAC in three orders and AAA",
    answer: byProducts(v).d > 1 ? "fraction" : "other",
  }),
  slots(v) {
    const A = a(v), N = total(v);
    const [ca, cb, cc] = v.colours;
    const L = (s: string) => s[0].toUpperCase();
    const la = L(ca), lc = L(cc);
    const f = (n: number, d: number) => `{${n}/${d}}`;
    const prod = (x: number, y: number, z: number) => `${f(x, N)} × ${f(y, N - 1)} × ${f(z, N - 2)}`;
    const den = N * (N - 1) * (N - 2);
    const one = A * (A - 1) * v.c, three = A * (A - 1) * (A - 2);
    const sumNum = 3 * one + three;
    const ans = byProducts(v);
    return {
      name: v.name,
      aText: `${A} ${ca} counters`,
      bText: `${v.b} ${cb} counters`,
      cText: v.c === 1 ? `1 ${cc} counter` : `${v.c} ${cc} counters`,
      colA: ca,
      colB: cb,
      colC: cc,
      AAC: `${la}${la}${lc}`,
      ACA: `${la}${lc}${la}`,
      CAA: `${lc}${la}${la}`,
      AAA: `${la}${la}${la}`,
      second: [...new Set([A - 1, A, v.c])].map((n) => f(n, N - 1)).join(" or "),
      third: [...new Set([A - 2, A - 1, v.c])].map((n) => f(n, N - 2)).join(" or "),
      pAAC: prod(A, A - 1, v.c),
      pACA: prod(A, v.c, A - 1),
      pCAA: prod(v.c, A, A - 1),
      pAAA: prod(A, A - 1, A - 2),
      oneNum: String(one),
      threeNum: String(three),
      den: String(den),
      sumNum: String(sumNum),
      raw: f(sumNum, den),
      answer: answerText(ans),
      // With replacement (a common slip): (3 × a²c + a³) / N³.
      repl: f(3 * A * A * v.c + A * A * A, N * N * N),
    };
  },
};
export default maker;
