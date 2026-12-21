/**
 * Exam-first number and algebra families, batch 8 (21 Dec 2026; ./exam-helpers.ts): direct proportion, written
 * addition, rationalising a denominator, quadratics rearranged first, quadratic inequalities, simultaneous equations
 * from a context, completing the square, double inequalities and equations with fractions that become quadratics. The
 * exam parts each family copies are named on it.
 */
import type { Features } from "../engine/family";
import { add, answerText, div, frac, mul, type Fraction } from "../engine/fraction";
import { examFamily, line, money, NAMES, num, signed, type Shown } from "./exam-helpers";

const gcdOf = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcdOf(b, a % b));
/** A term after the first: " + 3*x*", " − *y*", "" for 0. */
function term(k: number, letter: string, first = false): string {
  if (k === 0) return "";
  const size = Math.abs(k) === 1 && letter ? "" : String(Math.abs(k));
  if (first) return `${k < 0 ? "−" : ""}${size}${letter}`;
  return ` ${k < 0 ? "−" : "+"} ${size}${letter}`;
}
const quad = (a: number, b: number, c: number) => `${term(a, "*x*²", true)}${term(b, "*x*")}${term(c, "")}`.trim();
const rootsText = (roots: Fraction[]) => [...roots].sort((p, q) => p.n / p.d - q.n / q.d).map((r) => `*x* = ${answerText(r)}`).join(" or ");

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np5.05-ratio-table: NP5.05 Set up a ratio table in a situation involving direct proportion (Year 7). Exam parts: JUN
 * 2018 1F Q8 (3 kg cost £54: 1 kg, then 2 kg), JUN 2019 3F Q11a (one parcel scaled up to 12), JUN 2017 1F Q17.
 * Answer, two ways: the cost of one, then times the number wanted; and a ratio table through the highest common
 * factor of the two amounts (no unit cost).
 */
type PropValues = { level: number; n1: number; unit: number; n2: number; ctx: number };
// [the thing (plural), its count word, price range of one in pence [low, high]]
const PROP_CTX: readonly [string, string, [number, number]][] = [
  ["pens", "pens", [35, 120]],
  ["kg of apples", "kg", [150, 320]],
  ["bus tickets", "tickets", [180, 450]],
  ["packets of seeds", "packets", [90, 250]],
];
export const ratioTable = examFamily<PropValues>({
  id: "np5.05-ratio-table",
  version: 1,
  objective: "NP5.05",
  title: "Direct proportion with a ratio table",
  starterForm: true,
  levels: [
    { level: 1, name: "Scale up", adds: "3 kg cost £5.40, so 6 kg cost twice as much: multiply both sides of the table by the same number." },
    { level: 2, name: "Through one", adds: "7 pens cost £4.20: one pen costs 60p, so 5 pens cost £3." },
    { level: 3, name: "How many?", adds: "6 tickets cost £15: how many tickets can you buy with £40? Find one first, then divide." },
  ],
  draw(r, level) {
    // Level 3 counts whole things, so never kg of apples there.
    const ctx = level === 3 ? r.pick([0, 2, 3]) : r.int(0, PROP_CTX.length - 1), [lo, hi] = PROP_CTX[ctx][2];
    const unit = 5 * r.int(Math.ceil(lo / 5), Math.floor(hi / 5)), n1 = r.int(2, 9);
    if (level === 1) return { level, n1, unit, n2: n1 * r.int(2, 5), ctx };
    return { level, n1, unit, n2: r.int(2, 15), ctx };
  },
  problems(v) {
    const out: string[] = [];
    if (v.n2 === v.n1) out.push("A different amount.");
    if (v.level >= 2 && v.n2 % v.n1 === 0) out.push("Not a whole-number multiple (needs one first).");
    if (v.level >= 2 && v.n1 % v.n2 === 0) out.push("Not a simple fraction of the first amount.");
    if (v.level === 3 && v.n2 < 4) out.push("At least four to buy.");
    if (v.level === 3 && v.ctx === 1) out.push("Whole things to count at level 3.");
    return out;
  },
  answer: (v) => (v.level === 3 ? String(v.n2) : money(v.unit * v.n2)),
  check(v) {
    const g = gcdOf(v.n1, v.n2), cost = v.unit * v.n1;
    if (v.level === 3) {
      // How many fit in the money: count up in steps of g items.
      const spend = v.unit * v.n2 + Math.floor(v.unit / 2), money2 = spend - (spend % 5); // the amount printed
      let n = 0;
      while ((cost / v.n1) * (n + g) <= money2) n += g;
      while ((cost / v.n1) * (n + 1) <= money2) n += 1;
      return String(n);
    }
    return money(((cost / (v.n1 / g)) * v.n2) / g);
  },
  key: (v) => `${v.level}|${v.n1}|${v.unit}|${v.n2}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const [thing, word] = PROP_CTX[v.ctx];
    const first = `${v.n1} ${thing} cost ${money(v.unit * v.n1)}.`;
    if (v.level === 3) {
      // Money that buys n2 with a little change (less than one more).
      const spend = v.unit * v.n2 + Math.floor(v.unit / 2);
      return { ask: `${first} Ali has ${money(spend - (spend % 5))}. What is the greatest number of ${word} Ali can buy?`, answer: line(ratioTable.answer(v)) };
    }
    return { ask: `${first} Work out the cost of ${v.n2} ${thing}.`, answer: line(ratioTable.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np2.01-written-add: NP2.01 Add numbers up to six digits using a formal written method (Year 7). Exam parts: NOV
 * 2019 1F Q12a (60 + 3 × 25 + 80 against £200), JUN 2022 3F Q7 (totals from a table), JUN 2024 3F Q8 (1993 + 18).
 * Answer, two ways: the sum; and column addition digit by digit with carries.
 */
type AddValues = { level: number; xs: number[]; ctx: number };
const ADD_CTX = [
  ["A cinema sold {a} tickets on Friday, {b} tickets on Saturday and {c} tickets on Sunday. How many tickets did it sell altogether?", ""],
  ["A farm has {a} sheep, {b} cows and {c} chickens. How many animals are on the farm altogether?", ""],
  ["A charity raised £{a} in March, £{b} in April and £{c} in May. How much did it raise altogether?", "£"],
] as const;
function carries(xs: number[]): number {
  let carry = 0, count = 0;
  const len = Math.max(...xs.map((x) => String(x).length));
  for (let i = 0; i < len; i++) {
    const s = xs.reduce((t, x) => t + (Math.floor(x / 10 ** i) % 10), 0) + carry;
    carry = Math.floor(s / 10);
    if (carry) count++;
  }
  return count;
}
export const writtenAdd = examFamily<AddValues>({
  id: "np2.01-written-add",
  version: 1,
  objective: "NP2.01",
  title: "Written addition",
  starterForm: true,
  levels: [
    { level: 1, name: "Two numbers", adds: "4572 + 869: line up the digits, add each column, carry tens." },
    { level: 2, name: "Three numbers", adds: "Three numbers in a context, several carries." },
    { level: 3, name: "Up to six digits", adds: "Five- and six-digit numbers with carries in most columns." },
  ],
  draw(r, level) {
    if (level === 1) return { level, xs: [r.int(1000, 9999), r.int(100, 999)], ctx: 3 };
    if (level === 2) { const ctx = r.int(0, 2); const hi = ctx === 1 ? 900 : 2000; return { level, xs: [r.int(100, hi), r.int(100, hi), r.int(100, hi)], ctx }; }
    return { level, xs: [r.int(10000, 499999), r.int(10000, 99999)], ctx: 3 };
  },
  problems(v) {
    const out: string[] = [];
    const c = carries(v.xs);
    if (v.level === 1 && (c < 1 || c > 2)) out.push("One or two carries.");
    if (v.level === 2 && c < 2) out.push("At least two carries.");
    if (v.level === 3 && c < 3) out.push("At least three carries.");
    if (v.xs.some((x) => x % 10 === 0)) out.push("No number ending in 0.");
    return out;
  },
  answer: (v) => `${ADD_CTX[v.ctx]?.[1] ?? ""}${num(v.xs.reduce((a, b) => a + b, 0))}`,
  check(v) {
    const digits: number[] = [];
    let carry = 0;
    const len = Math.max(...v.xs.map((x) => String(x).length));
    for (let i = 0; i < len || carry; i++) {
      const s = v.xs.reduce((t, x) => t + (Number(String(x).split("").reverse()[i] ?? 0)), 0) + carry;
      digits.unshift(s % 10);
      carry = Math.floor(s / 10);
    }
    return `${ADD_CTX[v.ctx]?.[1] ?? ""}${num(Number(digits.join("")))}`;
  },
  key: (v) => `${v.level}|${v.xs.join(",")}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.ctx === 3) return { ask: `Work out ${v.xs.map(num).join(" + ")}`, answer: line(writtenAdd.answer(v)) };
    return { ask: ADD_CTX[v.ctx][0].replace("{a}", num(v.xs[0])).replace("{b}", num(v.xs[1])).replace("{c}", num(v.xs[2])), answer: line(writtenAdd.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * np16.12-rationalise: NP16.12 Rationalise the denominator of a simple surd expression (Year 10). Exam parts: JUN 2019
 * 1H Q18b (a single-term surd denominator), MOCK SET 02 1H Q18 (1/√3), JUN 2018 2H Q20b (5/√12).
 * Answer, two ways: multiply top and bottom by the surd and cancel; and a search for the smallest denominator d and
 * whole c with c√p/d equal to the value (p the square-free part of the root, found by trying square factors).
 */
type RatValues = { level: number; a: number; k: number; m: number };
const SQUARE_FREE = [2, 3, 5, 6, 7, 10, 11, 13] as const;
function ratParts(v: RatValues): [number, number, number] {
  // a / (k √m) with m = s² p: = a / (k s √p) = a √p / (k s p).
  let s = 1, p = v.m;
  for (let t = 2; t * t <= p; t++) while (p % (t * t) === 0) { p /= t * t; s *= t; }
  const top = v.a, bottom = v.k * s * p, g = gcdOf(top, bottom);
  return [top / g, bottom / g, p];
}
const surdOver = (c: number, d: number, p: number) => { const n = `${c === 1 ? "" : c}√${p}`; return d === 1 ? n : `{${n}/${d}}`; };
export const rationalise = examFamily<RatValues>({
  id: "np16.12-rationalise",
  version: 1,
  objective: "NP16.12",
  title: "Rationalising the denominator",
  levels: [
    { level: 1, name: "a over √p", adds: "6/√3: multiply top and bottom by √3 to get 6√3/3 = 2√3." },
    { level: 2, name: "a over k√p", adds: "10/(2√5): multiply by √5, then cancel: 10√5/10 = √5." },
    { level: 3, name: "Simplify the surd too", adds: "5/√12 = 5/(2√3) = 5√3/6." },
  ],
  draw(r, level) {
    const p = r.pick(SQUARE_FREE);
    if (level === 1) return { level, a: r.int(1, 30), k: 1, m: p };
    if (level === 2) return { level, a: r.int(1, 40), k: r.int(2, 6), m: p };
    return { level, a: r.int(1, 30), k: 1, m: p * r.pick([4, 9, 16, 25]) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 2 && gcdOf(v.a, v.k) === v.k) out.push("Not a whole-number multiple of k on top (cancel later, not first).");
    const [c] = ratParts(v);
    if (c > 30) out.push("A small answer.");
    return out;
  },
  answer: (v) => { const [c, d, p] = ratParts(v); return surdOver(c, d, p); },
  check(v) {
    const value = v.a / (v.k * Math.sqrt(v.m));
    let p = v.m;
    for (let t = Math.floor(Math.sqrt(v.m)); t >= 2; t--) if (v.m % (t * t) === 0) { p = v.m / (t * t); break; }
    for (let d = 1; d <= 500; d++) {
      const c = Math.round((value * d) / Math.sqrt(p));
      if (c > 0 && Math.abs((c * Math.sqrt(p)) / d - value) < 1e-9) return surdOver(c, d, p);
    }
    return "?";
  },
  key: (v) => `${v.level}|${v.a}|${v.k}|${v.m}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const den = `${v.k === 1 ? "" : v.k}√${v.m}`;
    return { ask: `Rationalise the denominator of {${v.a}/${den}}. Give your answer in its simplest form.`, answer: line(rationalise.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a14.04-rearrange-factorise: A14.04 Solve a quadratic equation by rearranging and factorising (Year 10). Exam parts:
 * NOV 2021 1H Q8 (x² = 5x + 24), JUN 2019 1H Q17 (2x² = 3x + 5 from a ratio), NOV 2022 2H Q19 (6x² + 5x − 6 = 0).
 * Answer, two ways: from the roots the equation was built on; and the quadratic formula with the square root of the
 * discriminant found by counting up.
 */
type RfValues = { level: number; a: number; p: number; q: number; s: number };
// The equation is a(x − p/s… ): level 1–2 a = 1, roots p, q; level 3 (s x − p)(x − q) = 0.
function rfCoeffs(v: RfValues): [number, number, number] {
  if (v.level === 3) return [v.s, -(v.p + v.s * v.q), v.p * v.q];
  return [1, -(v.p + v.q), v.p * v.q];
}
export const rearrangeFactorise = examFamily<RfValues>({
  id: "a14.04-rearrange-factorise",
  version: 1,
  objective: "A14.04",
  title: "Rearrange, then factorise",
  levels: [
    { level: 1, name: "x² = bx + c", adds: "x² = 5x + 24: make one side 0 (x² − 5x − 24 = 0), then factorise." },
    { level: 2, name: "Expand first", adds: "x(x + 3) = 28: expand, make one side 0, then factorise." },
    { level: 3, name: "A number of x²", adds: "2x² = 3x + 5: 2x² − 3x − 5 = 0, so (2x − 5)(x + 1) = 0." },
  ],
  draw(r, level) {
    if (level === 3) return { level, a: 1, p: r.pick([-1, 1]) * r.int(1, 9), q: r.int(-6, 6), s: r.pick([2, 3, 5]) };
    return { level, a: 1, p: r.int(-9, 9), q: r.int(-9, 9), s: 1 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.p === 0 || v.q === 0) out.push("No root at 0.");
    if (v.level < 3 && v.p >= v.q) out.push("p < q (each pair once).");
    if (v.level < 3 && v.p === -v.q) out.push("An x term.");
    if (v.level === 3 && gcdOf(v.p, v.s) !== 1) out.push("A fraction root (s x − p with no common factor).");
    const [, b, c] = rfCoeffs(v);
    if (b === 0 || c === 0) out.push("Three terms.");
    if (v.level === 2 && v.p + v.q >= 0) out.push("x(x + k) with k positive (a positive bracket).");
    if (Math.abs(c) > 72) out.push("A small number term.");
    return out;
  },
  answer: (v) => rootsText(v.level === 3 ? [frac(v.p, v.s), frac(v.q)] : [frac(v.p), frac(v.q)]),
  check(v) {
    const [A, B, C] = rfCoeffs(v), D = B * B - 4 * A * C;
    let s = 0;
    while (s * s < D) s++;
    return rootsText([frac(-B - s, 2 * A), frac(-B + s, 2 * A)]);
  },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.s}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const [A, B, C] = rfCoeffs(v);
    if (v.level === 2) {
      // x² + Bx + C = 0 written x(x + B) = −C.
      return { ask: `Solve *x*(*x* + ${B}) = ${signed(-C)}`, answer: line(rearrangeFactorise.answer(v)) };
    }
    const lead = A === 1 ? "*x*²" : `${A}*x*²`;
    const rhs = `${term(-B, "*x*", true)}${term(-C, "")}`;
    return { ask: `Solve ${lead} = ${rhs}`, answer: line(rearrangeFactorise.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a21.01-quadratic-inequality: A21.01 Solve a quadratic inequality (Year 11). Exam parts: JUN 2019 3H Q18b (square
 * root both sides: two critical values), NOV 2018 2H Q19 (81 < m² < 121), JUN 2018 1H Q20 (n² − 6n + 5 < 0).
 * Answer, two ways: the critical values and the shape of the graph (between for <, outside for >); and numbers either
 * side of each critical value tested in the inequality.
 */
type QiValues = { level: number; p: number; q: number; op: number };
const QI_OPS = ["<", "≤", ">", "≥"] as const;
const qiAnswer = (p: number, q: number, op: number) => {
  const strict = op === 0 || op === 2, s = strict ? "<" : "≤";
  return op < 2 ? `${signed(p)} ${s} *x* ${s} ${signed(q)}` : `*x* ${strict ? "<" : "≤"} ${signed(p)} or *x* ${strict ? ">" : "≥"} ${signed(q)}`;
};
export const quadraticInequality = examFamily<QiValues>({
  id: "a21.01-quadratic-inequality",
  version: 1,
  objective: "A21.01",
  title: "Quadratic inequalities",
  levels: [
    { level: 1, name: "x² < k", adds: "x² < 16: −4 < x < 4. x² > 16: x < −4 or x > 4." },
    { level: 2, name: "Factorised", adds: "(x − 2)(x + 5) < 0: critical values −5 and 2; below the axis between them." },
    { level: 3, name: "Factorise first", adds: "x² − 6x + 5 < 0: factorise to (x − 1)(x − 5) < 0, so 1 < x < 5." },
  ],
  draw(r, level) {
    if (level === 1) { const k = r.int(2, 12); return { level, p: -k, q: k, op: r.int(0, 3) }; }
    return { level, p: r.int(-9, 8), q: r.int(-8, 9), op: r.int(0, 3) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.p >= v.q) out.push("p < q.");
    if (v.level > 1 && v.p === -v.q) out.push("An x term (not x² < k, level 1).");
    if (v.level > 1 && (v.p === 0 || v.q === 0)) out.push("No critical value at 0.");
    return out;
  },
  answer: (v) => qiAnswer(v.p, v.q, v.op),
  check(v) {
    const f = (x: number) => (x - v.p) * (x - v.q);
    const holds = (x: number) => { const y = f(x); return [y < 0, y <= 0, y > 0, y >= 0][v.op]; };
    // Between or outside: test the middle; inclusive: test a critical value.
    const between = holds((v.p + v.q) / 2), incl = holds(v.p);
    const op = between ? (incl ? 1 : 0) : incl ? 3 : 2;
    return qiAnswer(v.p, v.q, op);
  },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.op}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const o = QI_OPS[v.op];
    if (v.level === 1) return { ask: `Solve *x*² ${o} ${v.q * v.q}`, answer: line(quadraticInequality.answer(v)) };
    const br = (k: number) => `(*x* ${k > 0 ? "−" : "+"} ${Math.abs(k)})`;
    if (v.level === 2) return { ask: `Solve ${br(v.p)}${br(v.q)} ${o} 0`, answer: line(quadraticInequality.answer(v)) };
    return { ask: `Solve ${quad(1, -(v.p + v.q), v.p * v.q)} ${o} 0`, answer: line(quadraticInequality.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a11.09-derive-simultaneous: A11.09 Derive and solve two simultaneous equations (Year 9). Exam parts: NOV 2017 1H
 * Q11 (3t + 2c = 7.80 and 5t + 4c = 14.20), MOCK SET 05 1H Q11 (from a context, multiply one and subtract), NOV 2021 3H
 * Q13.
 * Answer, two ways: from the prices the context was built on; and Cramer's rule on the two totals (in pence).
 */
type DsValues = { level: number; a: number; b: number; c: number; d: number; x: number; y: number; ctx: number; ask: number[] };
// [first thing, second thing, plural first, plural second, place, price ranges [lo, hi] in pence, step]
const DS_CTX: readonly [string, string, string, string, string, [number, number], [number, number], number][] = [
  ["tea", "coffee", "teas", "coffees", "a café", [120, 250], [150, 350], 5],
  ["adult ticket", "child ticket", "adult tickets", "child tickets", "a cinema", [600, 1200], [400, 900], 50],
  ["pen", "pencil", "pens", "pencils", "a shop", [60, 150], [20, 80], 5],
  ["burger", "drink", "burgers", "drinks", "a snack bar", [250, 600], [80, 250], 5],
];
export const deriveSimultaneous = examFamily<DsValues>({
  id: "a11.09-derive-simultaneous",
  version: 1,
  objective: "A11.09",
  title: "Simultaneous equations from a context",
  levels: [
    { level: 1, name: "Multiply one", adds: "3 teas and 2 coffees, 5 teas and 4 coffees: double the first, subtract, find each price." },
    { level: 2, name: "Multiply both", adds: "Prices where both equations must be multiplied before you subtract." },
    { level: 3, name: "Then a new total", adds: "Find both prices, then the cost of a different number of each." },
  ],
  draw(r, level) {
    const ctx = r.int(0, DS_CTX.length - 1), [, , , , , [xl, xh], [yl, yh], st] = DS_CTX[ctx];
    const x = st * r.int(Math.ceil(xl / st), Math.floor(xh / st)), y = st * r.int(Math.ceil(yl / st), Math.floor(yh / st));
    const a = r.int(1, 5), b = r.int(1, 5);
    if (level === 1) { const k = r.int(2, 3); return { level, a, b, c: k * a, d: k * b + r.pick([1, 2, -1]), x, y, ctx, ask: [] }; }
    return { level, a, b, c: r.int(2, 6), d: r.int(2, 6), x, y, ctx, ask: level === 3 ? [r.int(1, 6), r.int(1, 6)] : [] };
  },
  problems(v) {
    const out: string[] = [];
    if (v.x === v.y) out.push("Two different prices.");
    if (v.a * v.d - v.b * v.c === 0) out.push("One solution.");
    if (v.d < 1 || v.c < 1) out.push("Positive numbers of each.");
    if (v.level === 1 && v.d === v.b) out.push("Not already a shared coefficient (pupils must multiply).");
    if (v.level === 1 && v.c % v.a !== 0 && v.a % v.c !== 0 && v.d % v.b !== 0 && v.b % v.d !== 0) out.push("One equation multiplied is enough.");
    if (v.level >= 2) {
      const mult = (p: number, q: number) => p % q === 0 || q % p === 0;
      if (mult(v.a, v.c) || mult(v.b, v.d)) out.push("Both equations must be multiplied.");
    }
    if (v.level === 3 && ((v.ask[0] === v.a && v.ask[1] === v.b) || (v.ask[0] === v.c && v.ask[1] === v.d))) out.push("A new combination.");
    return out;
  },
  answer(v) {
    const [one, two] = DS_CTX[v.ctx];
    if (v.level === 3) return money(v.ask[0] * v.x + v.ask[1] * v.y);
    return `${one} ${money(v.x)},   ${two} ${money(v.y)}`;
  },
  check(v) {
    const e = v.a * v.x + v.b * v.y, f = v.c * v.x + v.d * v.y, det = v.a * v.d - v.b * v.c;
    const x = (e * v.d - v.b * f) / det, y = (v.a * f - e * v.c) / det;
    const [one, two] = DS_CTX[v.ctx];
    if (v.level === 3) return money(v.ask[0] * x + v.ask[1] * y);
    return `${one} ${money(x)},   ${two} ${money(y)}`;
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}|${v.d}|${v.x}|${v.y}|${v.ctx}|${v.ask.join(",")}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const [one, two, ones, twos, place] = DS_CTX[v.ctx];
    const [n1, n2] = [NAMES[(v.x + v.y) % NAMES.length], NAMES[(v.x + 2 * v.y + 3) % NAMES.length]];
    const what = (p: number, q: number) => `${p} ${p === 1 ? one : ones} and ${q} ${q === 1 ? two : twos}`;
    const stem = `At ${place}, ${n1} pays ${money(v.a * v.x + v.b * v.y)} for ${what(v.a, v.b)}. ${n2 === n1 ? "Sam" : n2} pays ${money(v.c * v.x + v.d * v.y)} for ${what(v.c, v.d)}.`;
    if (v.level === 3) return { ask: `${stem} Work out the cost of ${what(v.ask[0], v.ask[1])}.`, answer: line(deriveSimultaneous.answer(v)) };
    return { ask: `${stem} Work out the cost of one ${one} and the cost of one ${two}.`, answer: line(deriveSimultaneous.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a19.01-complete-square: A19.01 Complete the square for a quadratic expression with a = 1 (Year 11). Exam parts: JUN
 * 2019 1H Q19(i) (x² − 6x + 1), NOV 2023 3H Q17a(i) (x² − 8x + 3), MOCK SET 03 2H Q18 (expand (x − 8)(x + 4) first).
 * Answer, two ways: half the x coefficient, then take its square away; and the expression's own values: p from
 * (f(1) − f(−1)) ÷ 4 and q as f(−p).
 */
type CsValues = { level: number; b: number; c: number };
function csText(p: Fraction, q: Fraction): string {
  const pt = answerText(frac(Math.abs(p.n), p.d)), qt = answerText(frac(Math.abs(q.n), q.d));
  const br = p.n === 0 ? "*x*²" : `(*x* ${p.n < 0 ? "−" : "+"} ${pt})²`;
  return q.n === 0 ? br : `${br} ${q.n < 0 ? "−" : "+"} ${qt}`;
}
export const completeSquare = examFamily<CsValues>({
  id: "a19.01-complete-square",
  version: 1,
  objective: "A19.01",
  title: "Completing the square",
  levels: [
    { level: 1, name: "Even x coefficient", adds: "x² + 6x + 2 = (x + 3)² − 9 + 2 = (x + 3)² − 7." },
    { level: 2, name: "Negative x coefficient", adds: "x² − 8x + 3 = (x − 4)² − 13: the bracket takes the sign of the x term." },
    { level: 3, name: "Odd x coefficient", adds: "x² + 5x + 1 = (x + {5/2})² − {21/4}: halve 5, square {5/2}." },
  ],
  draw(r, level) {
    if (level === 1) return { level, b: 2 * r.int(1, 7), c: r.int(-12, 15) };
    if (level === 2) return { level, b: -2 * r.int(1, 7), c: r.int(-12, 15) };
    return { level, b: r.pick([-1, 1]) * (2 * r.int(0, 5) + 1), c: r.int(-9, 9) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.c === 0) out.push("A number term.");
    if (v.level < 3 && v.c === (v.b / 2) ** 2) out.push("Not already a perfect square.");
    return out;
  },
  answer(v) {
    const p = frac(v.b, 2);
    return csText(p, add(frac(v.c), mul(frac(-1), mul(p, p))));
  },
  check(v) {
    const f = (x: Fraction) => add(add(mul(x, x), mul(frac(v.b), x)), frac(v.c));
    const p = div(add(f(frac(1)), mul(frac(-1), f(frac(-1)))), frac(4));
    return csText(p, f(mul(frac(-1), p)));
  },
  key: (v) => `${v.level}|${v.b}|${v.c}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    return { ask: `Write ${quad(1, v.b, v.c)} in the form (*x* + *a*)² + *b*, where *a* and *b* are numbers.`, answer: line(completeSquare.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a10.07-double-inequality: A10.07 Solve a double inequality, e.g. −3 < 2x + 1 ≤ 7 (Year 9). Exam parts: JUN 2019 2H
 * Q1b (−2 < x + 3 ≤ 4), JUN 2025 1H Q7c (9 < 2y + 4 < 12), JUN 2026 2H Q11 (1 ≤ 4x + 7 < 23).
 * Answer, two ways: the same operation on all three parts; and the boundaries found by testing values in hundredths
 * either side of each end.
 */
type DiValues = { level: number; a: number; b: number; lo: number; hi: number; los: number; his: number; letter: number };
const DI_LETTERS = ["x", "y", "n", "t"] as const;
/** A tidy decimal: 2.5, −1, 0.25. */
const tidy = (x: number) => signed(Math.round(x * 100) / 100);
function diAnswer(L: string, a: number, b: number, lo: number, hi: number, los: number, his: number): string {
  // a x + b between lo and hi; dividing by a negative a turns the signs round.
  const e1 = (lo - b) / a, e2 = (hi - b) / a;
  const [left, right, ls, rs] = a > 0 ? [e1, e2, los, his] : [e2, e1, his, los];
  return `${tidy(left)} ${ls ? "<" : "≤"} ${L} ${rs ? "<" : "≤"} ${tidy(right)}`;
}
export const doubleInequality = examFamily<DiValues>({
  id: "a10.07-double-inequality",
  version: 1,
  objective: "A10.07",
  title: "Double inequalities",
  starterForm: true,
  levels: [
    { level: 1, name: "One step", adds: "−2 < x + 3 ≤ 4: take 3 from all three parts, so −5 < x ≤ 1." },
    { level: 2, name: "Two steps", adds: "9 < 2y + 4 < 12: take 4, then halve all three parts: 2.5 < y < 4." },
    { level: 3, name: "A negative x term", adds: "−3 < 5 − 2x ≤ 9: dividing by −2 turns both signs round: −2 ≤ x < 4." },
  ],
  draw(r, level) {
    const letter = r.int(0, DI_LETTERS.length - 1), los = r.int(0, 1), his = r.int(0, 1);
    const a = level === 1 ? 1 : level === 2 ? r.int(2, 5) : -r.int(2, 4), b = r.int(-9, 9);
    const lo = r.int(-15, 10);
    return { level, a, b, lo, hi: lo + r.int(3, 16), los, his, letter };
  },
  problems(v) {
    const out: string[] = [];
    if (v.b === 0) out.push("A number term.");
    const ends = [(v.lo - v.b) / v.a, (v.hi - v.b) / v.a];
    if (ends.some((e) => Math.abs(e * 2 - Math.round(e * 2)) > 1e-9)) out.push("Ends that are whole numbers or halves.");
    return out;
  },
  answer: (v) => diAnswer(`*${DI_LETTERS[v.letter]}*`, v.a, v.b, v.lo, v.hi, v.los, v.his),
  check(v) {
    // Scan x in hundredths for where a x + b is inside; read off the ends and whether each is included.
    const inside = (x: number) => { const y = v.a * x + v.b; return (v.los ? y > v.lo : y >= v.lo) && (v.his ? y < v.hi : y <= v.hi); };
    let first = NaN, last = NaN;
    for (let i = -6000; i <= 6000; i++) { const x = i / 100; if (inside(x)) { if (Number.isNaN(first)) first = x; last = x; } }
    const lInc = inside(first) && !inside(first - 0.01) && Math.abs(v.a * first + v.b - (v.a > 0 ? v.lo : v.hi)) < 1e-9;
    const rInc = Math.abs(v.a * last + v.b - (v.a > 0 ? v.hi : v.lo)) < 1e-9;
    const left = lInc ? first : first - 0.01, right = rInc ? last : last + 0.01;
    return `${tidy(left)} ${lInc ? "≤" : "<"} *${DI_LETTERS[v.letter]}* ${rInc ? "≤" : "<"} ${tidy(right)}`;
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.lo}|${v.hi}|${v.los}|${v.his}|${v.letter}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const L = `*${DI_LETTERS[v.letter]}*`;
    const mid = v.level === 3 ? `${v.b} − ${Math.abs(v.a)}${L}` : `${v.a === 1 ? "" : v.a}${L} ${v.b < 0 ? "−" : "+"} ${Math.abs(v.b)}`;
    return { ask: `Solve ${signed(v.lo)} ${v.los ? "<" : "≤"} ${mid} ${v.his ? "<" : "≤"} ${signed(v.hi)}`, answer: line(doubleInequality.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a14.09-fraction-quadratic: A14.09 Solve equations involving fractions that can be rearranged into ax² + bx + c = 0
 * (Year 10). Exam parts: JUN 2023 3H Q21 (clear the fractions, then factorise 2x² + 7x + 6 = 0), JUN 2022 1H Q19,
 * MOCK SET 02 3H Q21c.
 * Answer, two ways: from the roots the equation was built on; and every whole number from −60 to 60 tried in the
 * printed equation with exact fractions.
 */
type FqValues = { level: number; p: number; q: number; k: number; a: number; b: number };
function fqHolds(v: FqValues, x: number): boolean {
  const X = frac(x);
  if (v.level === 1) return x !== 0 && equalsF(add(X, div(frac(v.a), X)), frac(v.b));
  if (v.level === 2) return x !== -v.k && equalsF(div(frac(v.a), frac(x + v.k)), frac(x - v.b));
  return x !== 0 && x !== -v.k && equalsF(add(div(frac(v.a), X), div(frac(v.b), frac(x + v.k))), frac(1));
}
const equalsF = (a: Fraction, b: Fraction) => a.n === b.n && a.d === b.d;
/** Level 3's roots p < q and k with a = −pq/k and b = k − a + p + q whole and from 1 to 40 (rare by chance). */
const FQ3: [number, number, number][] = [];
for (let p = -8; p <= 8; p++) for (let q = p + 1; q <= 8; q++) for (let k = 1; k <= 6; k++) {
  const a = (-p * q) / k, b = k - a + p + q;
  if (p !== 0 && q !== 0 && p !== -k && q !== -k && Number.isInteger(a) && a >= 1 && a <= 40 && b >= 1 && b <= 40) FQ3.push([p, q, k]);
}
export const fractionQuadratic = examFamily<FqValues>({
  id: "a14.09-fraction-quadratic",
  version: 1,
  objective: "A14.09",
  title: "Equations with fractions to quadratics",
  levels: [
    { level: 1, name: "x + c/x = b", adds: "x + 6/x = 5: multiply by x, so x² − 5x + 6 = 0, x = 2 or x = 3." },
    { level: 2, name: "A bracket underneath", adds: "12/(x + 1) = x − 3: multiply by (x + 1), expand, make one side 0." },
    { level: 3, name: "Two fractions", adds: "3/x + 2/(x + 4) = 1: multiply by x(x + 4), so x² − x − 12 = 0 = (x − 4)(x + 3)." },
  ],
  draw(r, level) {
    const p = r.int(-8, 8), q = r.int(-8, 8);
    if (level === 1) return { level, p, q, k: 0, a: p * q, b: p + q };
    const k = r.int(1, 6);
    // Level 2: a/(x + k) = x − b  <=>  x² + (k − b)x − (kb + a) = 0 = (x − p)(x − q).
    if (level === 2) { const b = k + p + q; return { level, p, q, k, a: -(k * b) - p * q, b }; }
    // Level 3: a/x + b/(x + k) = 1  <=>  x² + (k − a − b)x − ak = 0, from the list of tidy ones.
    const [p3, q3, k3] = r.pick(FQ3);
    const a = (-p3 * q3) / k3;
    return { level, p: p3, q: q3, k: k3, a, b: k3 - a + p3 + q3 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.p >= v.q) out.push("p < q.");
    if (v.p === 0 || v.q === 0) out.push("No root at 0.");
    if (!Number.isInteger(v.a) || !Number.isInteger(v.b)) out.push("Whole numbers in the equation.");
    if (v.level === 1 && (v.a === 0 || v.b === 0)) out.push("Non-zero numbers.");
    if (v.level >= 2 && (v.p === -v.k || v.q === -v.k)) out.push("No root where a denominator is 0.");
    if (v.level >= 2 && (v.a < 1 || v.a > 40)) out.push("A positive numerator up to 40.");
    if (v.level === 2 && v.b === 0) out.push("x − b with b not 0.");
    if (v.level === 3 && (v.b < 1 || v.b > 40)) out.push("A positive second numerator up to 40.");
    return out;
  },
  answer: (v) => rootsText([frac(v.p), frac(v.q)]),
  check(v) {
    const roots: Fraction[] = [];
    for (let x = -60; x <= 60; x++) if (fqHolds(v, x)) roots.push(frac(x));
    return rootsText(roots);
  },
  key: (v) => `${v.level}|${v.p}|${v.q}|${v.k}|${v.a}|${v.b}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) return { ask: `Solve *x* ${v.a < 0 ? "−" : "+"} {${Math.abs(v.a)}/*x*} = ${signed(v.b)}`, answer: line(fractionQuadratic.answer(v)) };
    if (v.level === 2) return { ask: `Solve {${v.a}/*x* + ${v.k}} = *x* ${v.b < 0 ? "+" : "−"} ${Math.abs(v.b)}`, answer: line(fractionQuadratic.answer(v)) };
    return { ask: `Solve {${v.a}/*x*} + {${v.b}/*x* + ${v.k}} = 1`, answer: line(fractionQuadratic.answer(v)) };
  },
});

export const EXAM8_NUMALG = [ratioTable, writtenAdd, rationalise, rearrangeFactorise, quadraticInequality, deriveSimultaneous, completeSquare, doubleInequality, fractionQuadratic] as const;
