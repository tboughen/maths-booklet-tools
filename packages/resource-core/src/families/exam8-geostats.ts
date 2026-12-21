/**
 * Exam-first geometry and statistics families, batch 8 (21 Dec 2026; ./exam-helpers.ts): the graphs of sin and cos,
 * compound bar charts, sorting information into a Venn diagram, trigonometry on a calculator, painting a surface,
 * the sine rule for an angle, exact trigonometric values, naming types of angle and angles on a straight line.
 * Graphs come from the Graph tool, charts from the Charts tool, Venn diagrams from the Venn tool and angle pictures
 * from the Angle tool. Probabilities are never simplified (N15); listed answers use a comma and a wide gap (N47).
 */
import { create as createChart, validate as validateChart, type Envelope as ChartEnvelope } from "../../../chart-core/src/index";
import type { Features } from "../engine/family";
import { examFamily, line, money, NB, num, text, type Item, type Shown } from "./exam-helpers";
import { diagram } from "./gm8-helpers";

const DEG = Math.PI / 180;
const chartItem = (e: ChartEnvelope): Item => ({ type: "diagram", diagram: { tool: "charts", envelope: e } }) as unknown as Item;
const join = (xs: readonly (number | string)[]) => xs.join(",   ");
const cm = (n: number | string) => `${typeof n === "number" ? num(n) : n}${NB}cm`;
const gcdOf = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcdOf(b, a % b));
/** A value rounded to 3 significant figures; 7.00 keeps its zeros. */
const sf3 = (x: number) => (Math.abs(x) >= 100 ? num(Number(x.toPrecision(3))) : x.toPrecision(3));
const nearEdge3sf = (x: number) => { const m = Math.abs(x) / 10 ** (Math.floor(Math.log10(Math.abs(x))) - 2); return Math.abs((m % 1) - 0.5) < 0.05; };
const oneDp = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const nearEdge1dp = (x: number) => Math.abs(((x * 10) % 1) - 0.5) < 0.05;
const minus = (s: string) => s.replace(/^-/, "−");
/** A decimal to 3 places with a true minus, as a calculator shows it rounded: 0.643, −0.5. */
/** A tenth is written exactly (0.5, −0.6); anything else to 3 decimal places with its zeros (0.940), as a calculator rounds it. */
const exactTenth = (x: number) => Math.abs(x * 10 - Math.round(x * 10)) < 1e-9;
const dp3 = (x: number) => minus(exactTenth(x) ? String(Math.round(x * 10) / 10) : x.toFixed(3));
const deg = (x: number | string) => `${typeof x === "number" ? minus(String(x)) : x}°`;

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * a22.02-sin-graph and a22.03-cos-graph: A22.02 / A22.03 Plot and use the key features of the graph of y = sin x and
 * y = cos x (Year 11). Exam parts: NOV 2022 1H Q21 and MOCK SET 01 1H Q22c (the minimum point of y = cos x), MOCK SET
 * 05 1H Q20b (cos 300 from cos 60, an angle with cosine −0.5), JUN 2024 1H Q22b (2 sin x = −1 from sin 30 = ½), NOV
 * 2021 2H Q18a (sin x = 0.6 to 720°), NOV 2023 1H Q19b (sin(x + 20) = 0).
 * Answer, two ways: the symmetry rules of the graph (180 − x, 180 + x, 360 − x and the period 360); and a scan of
 * every whole degree (or tenth of a degree) in the range for the same value of the function.
 */
type TrigFn = "sin" | "cos";
type TrigValues = { level: number; kind: number; a: number; k: number; c: number; range: number };
const fnOf = (fn: TrigFn) => (x: number) => (fn === "sin" ? Math.sin(x * DEG) : Math.cos(x * DEG));
/** Level 1's ranges: [from, to]. */
const RANGES: readonly [number, number][] = [[0, 360], [-180, 180]];
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
/** The principal angle for f(x) = s, to 1 decimal place: sin in −90..90, cos in 0..180. */
const principal = (fn: TrigFn, s: number) => Math.round((fn === "sin" ? Math.asin(s) : Math.acos(s)) / DEG * 10) / 10;
/** Every solution of f(x) = f(p) in [0, 720] from the symmetry rules, ascending, in tenths. */
function symmetric(fn: TrigFn, p: number): number[] {
  const out = new Set<number>();
  for (let k = -1; k <= 2; k++) for (const x of fn === "sin" ? [p + 360 * k, 180 - p + 360 * k] : [p + 360 * k, -p + 360 * k]) { const t = Math.round(x * 10) / 10; if (t >= 0 && t <= 720) out.add(t); }
  return [...out].sort((a, b) => a - b);
}
const tenths = (x: number) => (Number.isInteger(x) ? String(x) : x.toFixed(1));
/** Level 2's asks: 0 f(180 − a), 1 f(180 + a), 2 f(360 − a), 3 another angle in 0..360 with f(x) = f(a), 4 an angle with f(x) = −f(a). */
function trigGraph(fn: TrigFn, id: string, objective: string) {
  const f = fnOf(fn);
  const F = fn === "sin" ? "sin" : "cos";
  const eq = `*y* = ${F}${NB}*x*`;
  /** Level 1: the key feature asked, from its range: kind 0 maximum, 1 minimum, 2 zeros, 3 crossing the y-axis. */
  function features(v: TrigValues): string {
    const [lo, hi] = RANGES[v.range];
    if (v.kind === 3) return `(0, ${fn === "sin" ? 0 : 1})`;
    const xs: number[] = [];
    for (let x = lo; x <= hi; x += 90) if (v.kind === 2 ? near(f(x), 0) : near(f(x), v.kind === 0 ? 1 : -1)) xs.push(x);
    return v.kind === 2 ? join(xs.map((x) => minus(String(x)))) : xs.map((x) => `(${minus(String(x))}, ${v.kind === 0 ? 1 : "−1"})`).join(",   ");
  }
  /** Level 2: the angle in the ask (kinds 0-2) and its answer; kinds 3-4 the angle found. */
  const L2_ANGLE = (v: TrigValues) => [180 - v.a, 180 + v.a, 360 - v.a][v.kind];
  function level2(v: TrigValues): string {
    const s = f(v.a);
    if (v.kind <= 2) {
      // f(180 − a), f(180 + a), f(360 − a): sin + − −, cos − − +.
      const sign = fn === "sin" ? [1, -1, -1][v.kind] : [-1, -1, 1][v.kind];
      return dp3((sign * Math.round(s * 1000)) / 1000);
    }
    if (v.kind === 3) return deg(fn === "sin" ? 180 - v.a : 360 - v.a);
    return deg(fn === "sin" ? 180 + v.a : 180 - v.a);
  }
  /** Level 3: kind 0 every other solution in 0..720 from one given; kind 1 k f(x) = m from the exact value; kind 2 f(x + c) = 0. */
  function level3(v: TrigValues): string {
    if (v.kind === 0) { const p = principal(fn, v.a / 10); const all = symmetric(fn, p); return join(all.slice(1).map((x) => `${tenths(x)}°`)); }
    if (v.kind === 1) {
      const half = v.c < 0 ? -0.5 : 0.5; // f(x) = ±½
      const base = fn === "sin" ? 30 : 60;
      const sols = fn === "sin" ? (half > 0 ? [base, 180 - base] : [180 + base, 360 - base]) : half > 0 ? [base, 360 - base] : [180 - base, 180 + base];
      return join(sols.map((x) => `${x}°`));
    }
    const zeros = fn === "sin" ? [180 - v.c, 360 - v.c] : [90 - v.c, 270 - v.c];
    return join(zeros.map((x) => `${x}°`));
  }
  const graph = (lo: number, hi: number, sketch: boolean): Item => {
    const per = hi - lo > 360 ? 45 : 30; // 1 cm = 30°, or 45° on 0 to 720, so every number is a multiple of 90
    const x = { negativeSquares: Math.round(-lo / per), positiveSquares: Math.round(hi / per), unitsPerSquare: per, labelEvery: 90 / per };
    const y = { negativeSquares: 2, positiveSquares: 2, unitsPerSquare: 0.5 };
    return diagram("graph", { axes: { x, y }, grid: sketch ? "none" : "2mm", originLabel: "O", objects: [{ id: "f", kind: "function", equation: { family: "trig", fn, amplitude: 1, multiplier: 1, shift: 0, c: 0 }, from: lo, to: hi }] });
  };
  const fam = examFamily<TrigValues>({
    id,
    version: 1,
    objective,
    columns: 1,
    title: `The graph of ${F}${NB}*x*`,
    levels: [
      { level: 1, name: "Key features", adds: fn === "sin" ? "y = sin x has its maximum at (90, 1), its minimum at (270, −1) and crosses the x-axis at 0, 180 and 360." : "y = cos x has its maximum at (0, 1), its minimum at (180, −1) and crosses the x-axis at 90 and 270." },
      { level: 2, name: "Symmetry", adds: fn === "sin" ? "sin(180 − x) = sin x; sin(180 + x) = sin(360 − x) = −sin x." : "cos(360 − x) = cos x; cos(180 − x) = cos(180 + x) = −cos x." },
      { level: 3, name: "Solve an equation", adds: fn === "sin" ? "From one solution, or from sin 30 = ½, every solution in a range; sin(x + 20) = 0 from the zeros of the graph." : "From one solution, or from cos 60 = ½, every solution in a range; cos(x + 20) = 0 from the zeros of the graph." },
    ],
    draw(r, level) {
      if (level === 1) return { level, kind: r.int(0, 3), a: 0, k: 0, c: 0, range: r.int(0, 1) };
      if (level === 2) return { level, kind: r.int(0, 4), a: r.int(1, 8) * 10, k: 0, c: 0, range: 0 };
      const kind = r.int(0, 2);
      if (kind === 0) return { level, kind, a: r.pick([-1, 1]) * r.int(1, 9), k: 0, c: 0, range: 0 }; // f(x) = a/10
      if (kind === 1) return { level, kind, a: 0, k: r.pick([2, 4, 6]), c: r.pick([-1, 1]), range: r.int(0, 1) }; // k f(x) = c × k/2
      return { level, kind, a: 0, k: 0, c: r.int(1, 8) * 10, range: 0 };
    },
    problems(v) {
      const out: string[] = [];
      if (v.level === 1 && v.kind <= 1 && features(v).includes(",   ")) out.push("A maximum or minimum asked only where there is one in the range.");
      if (v.level === 1 && v.kind === 3 && v.range === 0) out.push("The y-axis crossing only on −180 to 180 (0 to 360 starts at the axis).");
      if (v.level === 1 && v.kind === 3 && fn === "cos") out.push("No y-axis crossing for cos (it is the maximum point).");
      return out;
    },
    answer(v) {
      if (v.level === 1) return features(v);
      if (v.level === 2) return level2(v);
      return level3(v);
    },
    check(v) {
      if (v.level === 1) {
        // Scan every whole degree of the range.
        const [lo, hi] = RANGES[v.range];
        if (v.kind === 3) return `(0, ${Math.round(f(0))})`;
        const xs: number[] = [];
        for (let x = lo; x <= hi; x++) { const y = f(x); if (v.kind === 2 ? Math.abs(y) < 1e-9 : Math.abs(y - (v.kind === 0 ? 1 : -1)) < 1e-12) xs.push(x); }
        return v.kind === 2 ? join(xs.map((x) => minus(String(x)))) : xs.map((x) => `(${minus(String(x))}, ${v.kind === 0 ? 1 : "−1"})`).join(",   ");
      }
      if (v.level === 2) {
        const given = Math.round(f(v.a) * 1000) / 1000;
        if (v.kind <= 2) { const t = L2_ANGLE(v); return dp3(Math.sign(f(t)) * given); }
        // An angle in 0..360 (kind 3, not a) or in the quadrant asked (kind 4) with the value wanted.
        const want = v.kind === 3 ? f(v.a) : -f(v.a);
        const [lo, hi] = v.kind === 3 ? [0, 360] : fn === "sin" ? [180, 270] : [90, 180];
        for (let x = lo; x <= hi; x++) if (x !== v.a && near(f(x), want)) return deg(x);
        return "?";
      }
      if (v.kind === 0) {
        const p = principal(fn, v.a / 10);
        const first = symmetric(fn, p)[0];
        const target = f(first);
        const out: string[] = [];
        for (let i = 0; i <= 7200; i++) { const x = i / 10; if (x !== first && Math.abs(f(x) - target) < 1e-9) out.push(`${tenths(x)}°`); }
        return join(out);
      }
      const out: string[] = [];
      for (let x = 0; x <= 360; x++) {
        if (v.kind === 1 ? near(v.k * f(x), v.c * (v.k / 2)) : near(f(x + v.c), 0)) out.push(`${x}°`);
      }
      return join(out);
    },
    key: (v) => `${v.level}|${v.kind}|${v.a}|${v.k}|${v.c}|${v.range}`,
    features: (v): Features => ({ kind: v.kind }),
    show(v): Shown {
      if (v.level === 1) {
        const [lo, hi] = RANGES[v.range];
        const intro = text(`Here is a sketch of the graph of ${eq} for ${minus(String(lo))} ≤ *x* ≤ ${hi}.`.replace(/ ≤ /g, `${NB}≤${NB}`));
        const ask = ["Write down the coordinates of the maximum point of the graph.", "Write down the coordinates of the minimum point of the graph.", "Write down all the values of *x* for which *y* = 0.", "Write down the coordinates of the point where the graph crosses the *y*-axis."][v.kind];
        return { before: [intro, graph(lo, hi, true)], ask, answer: line(fam.answer(v)) };
      }
      const pic = graph(0, 360, false);
      const intro = text(`Here is the graph of ${eq} for 0${NB}≤${NB}*x*${NB}≤${NB}360.`);
      if (v.level === 2) {
        const s = f(v.a);
        const given = `${F}${NB}${v.a}° = ${dp3(s)}${exactTenth(s) ? "" : " correct to 3 decimal places"}.`;
        if (v.kind <= 2) return { before: [intro, pic], ask: `${given} Use the graph to write down the value of ${F}${NB}${L2_ANGLE(v)}°.`, answer: line(fam.answer(v)) };
        if (v.kind === 3) return { before: [intro, pic], ask: `${given} Use the graph to find another value of *x* between 0 and 360 for which ${F}${NB}*x* = ${dp3(s)}.`, answer: line(fam.answer(v), "", "*x* =") };
        const [lo, hi] = fn === "sin" ? [180, 270] : [90, 180];
        return { before: [intro, pic], ask: `${given} Use the graph to find the value of *x* between ${lo} and ${hi} for which ${F}${NB}*x* = ${dp3(-s)}.`, answer: line(fam.answer(v), "", "*x* =") };
      }
      if (v.kind === 0) {
        const p = principal(fn, v.a / 10);
        const first = symmetric(fn, p)[0];
        const wide = graph(0, 720, false);
        return {
          before: [text(`Here is the graph of ${eq} for 0${NB}≤${NB}*x*${NB}≤${NB}720.`), wide],
          ask: `One solution of ${F}${NB}*x* = ${dp3(v.a / 10)} is *x* = ${tenths(first)}. Find all the other solutions of ${F}${NB}*x* = ${dp3(v.a / 10)} for 0${NB}≤${NB}*x*${NB}≤${NB}720.`,
          answer: line(fam.answer(v)),
        };
      }
      if (v.kind === 1) {
        const m = v.c * (v.k / 2);
        const exact = fn === "sin" ? `sin${NB}30° = {1/2}` : `cos${NB}60° = {1/2}`;
        const lhs = `${v.k}${NB}${F}${NB}*x*`;
        const eqText = v.range === 0 ? `${lhs} = ${minus(String(m))}` : `${lhs} ${m < 0 ? "+" : "−"} ${Math.abs(m)} = 0`;
        return { before: [intro, pic], ask: `Given that ${exact}, solve ${eqText} for 0${NB}≤${NB}*x*${NB}≤${NB}360.`, answer: line(fam.answer(v), "", "*x* =") };
      }
      return { before: [intro, pic], ask: `Use the graph to solve ${F}(*x* + ${v.c}) = 0 for 0${NB}≤${NB}*x*${NB}≤${NB}360.`, answer: line(fam.answer(v), "", "*x* =") };
    },
  });
  return fam;
}
export const sinGraph = trigGraph("sin", "a22.02-sin-graph", "A22.02");
export const cosGraph = trigGraph("cos", "a22.03-cos-graph", "A22.03");

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp8.03-compound-bar: SP8.03 Construct and interpret compound bar charts (Year 10). Exam parts: JUN 2018 1F Q12a (read
 * the bottom section of a bar), Q12b (the laptop sections of all three bars, by subtracting readings, added), NOV 2022
 * 1F Q13a/b (the men section; the children section 210 − 160).
 * Answer, two ways: from the values the chart was drawn from; and the running tops of each bar (the readings a pupil
 * takes off the scale) subtracted in pairs.
 */
type CbValues = { level: number; ctx: number; vals: number[][]; s: number; c: number };
// [y title, categories, series names, unit of the values, the people or things counted, step per major line, minor]
const CB_CTX: readonly { title: string; cats: string[]; series: string[]; unit: number; who: string; step: number; max: number }[] = [
  { title: "Number sold", cats: ["2021", "2022", "2023"], series: ["desktops", "laptops", "tablets"], unit: 20, who: "the numbers of desktops, laptops and tablets a shop sold in each of three years", step: 100, max: 800 },
  { title: "Number of people", cats: ["Friday", "Saturday", "Sunday"], series: ["men", "women", "children"], unit: 10, who: "the numbers of men, women and children who visited a museum on three days", step: 50, max: 400 },
  { title: "Number of students", cats: ["Year 7", "Year 8", "Year 9"], series: ["walk", "bus", "car"], unit: 10, who: "how the students in three year groups travel to school", step: 50, max: 300 },
];
const FILLS = ["black", "hatch", "grey"] as const;
function cbEnvelope(v: CbValues): ChartEnvelope {
  const c = CB_CTX[v.ctx];
  const e = createChart();
  e.document = {
    ...e.document,
    kind: "composite",
    categories: [...c.cats],
    axis: { min: "0", max: String(c.max), step: String(c.step), minor: 5 },
    yTitle: c.title,
    xTitle: "",
    grid: "fine",
    key: true,
    heightMm: 80,
    barMm: 12,
    series: c.series.map((name, i) => ({ name, fill: FILLS[i], values: v.vals[i].map((n) => ({ value: String(n), show: "show" as const })) })),
  } as unknown as ChartEnvelope["document"];
  return validateChart(e);
}
const cbSum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
export const compoundBar = examFamily<CbValues>({
  id: "sp8.03-compound-bar",
  version: 1,
  objective: "SP8.03",
  title: "Compound bar charts",
  columns: 1,
  levels: [
    { level: 1, name: "Read the chart", adds: "The bottom section of a bar, or the total, read straight off the scale." },
    { level: 2, name: "A section higher up", adds: "A section above the bottom one: its top reading minus its bottom reading." },
    { level: 3, name: "One section in every bar", adds: "The same section in all three bars, each found by subtracting, then added." },
  ],
  draw(r, level) {
    const ctx = r.int(0, CB_CTX.length - 1);
    const c = CB_CTX[ctx];
    const vals = [0, 1, 2].map(() => [0, 1, 2].map(() => c.unit * r.int(3, Math.floor(c.max / c.unit / 3.6))));
    if (level === 1) return { level, ctx, vals, s: r.pick([0, 3]), c: r.int(0, 2) }; // s 3 = the total
    if (level === 2) return { level, ctx, vals, s: r.int(1, 2), c: r.int(0, 2) };
    return { level, ctx, vals, s: r.int(1, 2), c: 0 };
  },
  problems(v) {
    const out: string[] = [];
    const c = CB_CTX[v.ctx];
    if ([0, 1, 2].some((j) => cbSum(v.vals.map((s) => s[j])) > c.max)) out.push("Every bar inside the scale.");
    if (new Set(v.vals[v.s === 3 ? 0 : v.s]).size < 3) out.push("The section asked differs from bar to bar.");
    if (v.level > 1 && v.vals[v.s][v.c] === v.vals[v.s - 1][v.c]) out.push("Not the same as the section below it.");
    return out;
  },
  answer(v) {
    if (v.s === 3) return num(cbSum(v.vals.map((s) => s[v.c])));
    if (v.level < 3) return num(v.vals[v.s][v.c]);
    return num(cbSum(v.vals[v.s]));
  },
  check(v) {
    // The tops of each section, as read off the scale, subtracted.
    const tops = [0, 1, 2].map((j) => { let t = 0; return v.vals.map((s) => (t += s[j])); });
    const section = (s: number, j: number) => tops[j][s] - (s === 0 ? 0 : tops[j][s - 1]);
    if (v.s === 3) return num(tops[v.c][2]);
    if (v.level < 3) return num(section(v.s, v.c));
    return num(section(v.s, 0) + section(v.s, 1) + section(v.s, 2));
  },
  key: (v) => `${v.level}|${v.ctx}|${v.vals.map((s) => s.join(",")).join(";")}|${v.s}|${v.c}`,
  features: (v): Features => ({ ctx: v.ctx }),
  show(v): Shown {
    const c = CB_CTX[v.ctx];
    const before = [text(`The compound bar chart shows ${c.who}.`), chartItem(cbEnvelope(v))];
    const cat = c.cats[v.c];
    const travel = v.ctx === 2;
    const sectionWords = (s: number) => (travel ? `students in ${cat} ${["walk", "travel by bus", "travel by car"][s]} to school` : v.ctx === 1 ? `${c.series[s]} visited the museum on ${cat}` : `${c.series[s]} did the shop sell in ${cat}`);
    if (v.s === 3) return { before, ask: travel ? `How many students are there in ${cat}?` : v.ctx === 1 ? `How many people visited the museum on ${cat}?` : `How many desktops, laptops and tablets did the shop sell altogether in ${cat}?`, answer: line(compoundBar.answer(v)) };
    if (v.level < 3) return { before, ask: `How many ${sectionWords(v.s)}?`, answer: line(compoundBar.answer(v)) };
    const all = travel ? `How many students ${["walk", "travel by bus", "travel by car"][v.s]} to school altogether in the three year groups?` : v.ctx === 1 ? `Work out the total number of ${c.series[v.s]} who visited the museum on the three days.` : `Work out the total number of ${c.series[v.s]} the shop sold in the three years.`;
    return { before, ask: all, answer: line(compoundBar.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp9.03-venn-sort: SP9.03 Use a Venn diagram to sort information in a probability problem (Year 10). Exam parts: MOCK
 * SET 01 2F Q23a / 2H Q1a (both, French only, Spanish total and 60 overall into a two-set Venn diagram), JUN 2018 3H
 * Q20 (Spanish only, then a probability), JUN 2022 2H Q16a.
 * Answer, two ways: the four regions filled from the inside out; and inclusion–exclusion on the totals, with "both"
 * found by trying every value.
 */
type VsValues = { level: number; ctx: number; n: number; a: number; b: number; both: number; ask: number };
// [the people, set A words, set B words, letters, "who" verb]
const VS_CTX: readonly { people: string; A: string; B: string; letters: [string, string]; one: string }[] = [
  { people: "students in a year group", A: "study French", B: "study Spanish", letters: ["F", "S"], one: "student" },
  { people: "people at a sports club", A: "play tennis", B: "play squash", letters: ["T", "S"], one: "person" },
  { people: "children at a party", A: "have a cat", B: "have a dog", letters: ["C", "D"], one: "child" },
  { people: "people in an office", A: "drink tea", B: "drink coffee", letters: ["T", "C"], one: "person" },
];
const regionsOf = (v: VsValues) => [v.n - v.a - v.b + v.both, v.a - v.both, v.b - v.both, v.both]; // neither, A only, B only, both
export const vennSort = examFamily<VsValues>({
  id: "sp9.03-venn-sort",
  version: 1,
  objective: "SP9.03",
  title: "Sorting information in a Venn diagram",
  levels: [
    { level: 1, name: "How many in neither", adds: "Put both in the middle first, then A only, B only, and what is left is neither." },
    { level: 2, name: "A probability", adds: "Sort the information, then the probability of one region, such as only one of the two." },
    { level: 3, name: "Work back from the totals", adds: "Both = A total + B total + neither − everyone; or neither from both, A only and the B total." },
  ],
  draw(r, level) {
    const n = r.int(4, 12) * 5;
    const both = r.int(2, Math.floor(n / 6));
    const a = both + r.int(3, Math.floor(n / 3));
    const b = both + r.int(3, Math.floor(n / 3));
    return { level, ctx: r.int(0, VS_CTX.length - 1), n, a, b, both, ask: level === 2 ? r.int(0, 3) : level === 3 ? r.int(0, 1) : 0 };
  },
  problems(v) {
    const out: string[] = [];
    const [neither] = regionsOf(v);
    if (neither < 2) out.push("At least two in neither.");
    if (v.a === v.b) out.push("Different totals for the two sets.");
    return out;
  },
  answer(v) {
    const [neither, aOnly, bOnly, both] = regionsOf(v);
    if (v.level === 1) return num(neither);
    if (v.level === 2) return `{${[aOnly + bOnly, aOnly, neither, aOnly + bOnly + both][v.ask]}/${v.n}}`;
    return v.ask === 0 ? num(both) : num(neither);
  },
  check(v) {
    if (v.level === 3 && v.ask === 0) { for (let x = 0; x <= Math.min(v.a, v.b); x++) if (v.a + v.b - x + (v.n - v.a - v.b + v.both) === v.n) return num(x); return "?"; }
    // Everyone in at least one set, by inclusion–exclusion, then the regions by subtraction.
    const inOne = v.a + v.b - v.both;
    const neither = v.n - inOne;
    if (v.level === 1 || v.level === 3) return num(neither);
    const counts = [inOne - v.both, v.a - v.both, neither, inOne];
    return `{${counts[v.ask]}/${v.n}}`;
  },
  key: (v) => `${v.level}|${v.ctx}|${v.n}|${v.a}|${v.b}|${v.both}|${v.ask}`,
  features: (v): Features => ({ ask: v.ask }),
  show(v): Shown {
    const c = VS_CTX[v.ctx];
    const [neither, aOnly] = regionsOf(v);
    const pic = diagram("venn", {
      sets: 2,
      labels: [{ set: "universe", label: { text: "ξ" } }, { set: "A", label: { text: c.letters[0] } }, { set: "B", label: { text: c.letters[1] } }],
      regions: [],
      widthCm: 8.5,
    });
    const venn = text(`You may use the Venn diagram to help you. ξ${NB}=${NB}all ${v.n} ${c.people}, ${c.letters[0]}${NB}=${NB}those who ${c.A}, ${c.letters[1]}${NB}=${NB}those who ${c.B}.`);
    const facts = `There are ${v.n} ${c.people}. ${v.a} of them ${c.A}. ${v.b} of them ${c.B}. ${v.both} of them ${c.A.split(" ")[0]} ${c.A.split(" ").slice(1).join(" ")} and ${c.B.split(" ").slice(1).join(" ")}.`;
    if (v.level === 1) return { before: [text(facts), venn, pic], ask: `How many of the ${c.people.split(" ")[0]} ${c.A.startsWith("have") ? "have neither" : `${c.A.split(" ")[0]} neither`} ${c.A.split(" ").slice(1).join(" ")} nor ${c.B.split(" ").slice(1).join(" ")}?`, answer: line(vennSort.answer(v)) };
    if (v.level === 2) {
      const verb = c.A.split(" ")[0], x = c.A.split(" ").slice(1).join(" "), y = c.B.split(" ").slice(1).join(" ");
      const v3 = verb === "study" ? "studies" : verb === "have" ? "has" : `${verb}s`;
      const what = [`${v3} exactly one of ${x} and ${y}`, `${v3} ${x} but not ${y}`, `${v3} neither ${x} nor ${y}`, `${v3} ${x} or ${y} or both`][v.ask];
      return { before: [text(facts), venn, pic], ask: `One of the ${c.people.split(" ")[0]} is chosen at random. Work out the probability that this ${c.one} ${what}.`, answer: line(vennSort.answer(v)) };
    }
    const verb = c.A.split(" ")[0], x = c.A.split(" ").slice(1).join(" "), y = c.B.split(" ").slice(1).join(" ");
    if (v.ask === 0) {
      const facts3 = `There are ${v.n} ${c.people}. ${v.a} of them ${c.A}. ${v.b} of them ${c.B}. ${neither} of them ${verb} neither ${x} nor ${y}.`;
      return { before: [text(facts3), venn, pic], ask: `How many of the ${c.people.split(" ")[0]} ${verb} both ${x} and ${y}?`, answer: line(vennSort.answer(v)) };
    }
    const facts3 = `There are ${v.n} ${c.people}. ${v.both} of them ${verb} both ${x} and ${y}. ${aOnly} of them ${verb} ${x} but not ${y}. ${v.b} of them ${c.B}.`;
    return { before: [text(facts3), venn, pic], ask: `How many of the ${c.people.split(" ")[0]} ${verb} neither ${x} nor ${y}?`, answer: line(vennSort.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm11.06-calculator-trig: GM11.06 Use a calculator to find the sine, cosine and tangent of an angle (Year 9). Exam
 * parts: NOV 2017 2F Q23a / 2H Q8a (sines and cosines in a fraction under a square root), JUN 2019 3H Q7 (a sine, a
 * square and a square root, to 3 significant figures), MOCK SET 05 3F Q19 / 3H Q1.
 * Answer, two ways: the expression on the calculator; and the same with sin x = cos(90 − x), cos x = sin(90 − x) and
 * tan x = sin x ÷ cos x.
 */
type CtValues = { level: number; fn: number; x: number; y: number; z: number; a: number; b: number };
const FN_NAMES = ["sin", "cos", "tan"] as const;
const trigOf = (fn: number, x: number) => [Math.sin, Math.cos, Math.tan][fn](x * DEG);
function ctValue(v: CtValues): number {
  if (v.level === 1) return trigOf(v.fn, v.x);
  if (v.level === 2) return (v.a * Math.sin(v.x * DEG)) / Math.tan(v.z * DEG) + Math.cos(v.y * DEG);
  return Math.sqrt(v.a * v.a + v.b * Math.sin(v.x * DEG) * Math.cos(v.y * DEG));
}
export const calculatorTrig = examFamily<CtValues>({
  id: "gm11.06-calculator-trig",
  version: 1,
  objective: "GM11.06",
  title: "Sine, cosine and tangent on a calculator",
  levels: [
    { level: 1, name: "One value", adds: "sin, cos or tan of an angle on the calculator, to 3 significant figures." },
    { level: 2, name: "Several values", adds: "Divide before you add: 7 sin 51° ÷ tan 25° + cos 67°, keyed in that order." },
    { level: 3, name: "Under a square root", adds: "A square, a sine and a cosine under a square root: close the bracket before =." },
  ],
  draw(r, level) {
    if (level === 1) return { level, fn: r.int(0, 2), x: r.int(5, 85), y: 0, z: 0, a: 0, b: 0 };
    if (level === 2) return { level, fn: 0, x: r.int(10, 80), y: r.int(10, 80), z: r.int(15, 75), a: r.int(2, 9), b: 0 };
    return { level, fn: 0, x: r.int(10, 80), y: r.int(10, 80), z: 0, a: r.int(3, 12), b: r.int(2, 9) };
  },
  problems(v) {
    const out: string[] = [];
    if (nearEdge3sf(ctValue(v))) out.push("Not near a rounding edge.");
    if (v.level === 1 && [30, 45, 60].includes(v.x)) out.push("Not an exact-value angle.");
    if (v.level > 1 && v.x === v.y) out.push("Two different angles.");
    return out;
  },
  answer: (v) => sf3(ctValue(v)),
  check(v) {
    const s = (x: number) => Math.cos((90 - x) * DEG), c = (x: number) => Math.sin((90 - x) * DEG), t = (x: number) => s(x) / c(x);
    if (v.level === 1) return sf3([s, c, t][v.fn](v.x));
    if (v.level === 2) return sf3((v.a * s(v.x)) / t(v.z) + c(v.y));
    return sf3(Math.sqrt(v.a * v.a + v.b * s(v.x) * c(v.y)));
  },
  key: (v) => `${v.level}|${v.fn}|${v.x}|${v.y}|${v.z}|${v.a}|${v.b}`,
  features: (v): Features => ({ fn: v.level === 1 ? FN_NAMES[v.fn] : `level ${v.level}` }),
  show(v): Shown {
    const tail = "Give your answer correct to 3 significant figures.";
    if (v.level === 1) return { ask: `Use your calculator to work out ${FN_NAMES[v.fn]}${NB}${v.x}°. ${tail}`, answer: line(calculatorTrig.answer(v)) };
    if (v.level === 2) return { before: [text("Use your calculator to work out"), text(`${v.a} sin ${v.x}° ÷ tan ${v.z}° + cos ${v.y}°`.replace(/ /g, NB))], ask: tail, answer: line(calculatorTrig.answer(v)) };
    return { before: [text("Use your calculator to work out"), text(`√(${v.a}² + ${v.b} sin ${v.x}° × cos ${v.y}°)`.replace(/ /g, NB))], ask: tail, answer: line(calculatorTrig.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm3.13-paint-surface: GM3.13 Apply surface area to complex problems, e.g. the cost of paint (Year 8). Exam parts: MOCK
 * SET 02 3F Q19a / 3H Q3a (six cuboid cushions, the area in m², cans covering 4 m²), NOV 2018 2F Q24 (tins of paint
 * for a floor), NOV 2019 2F Q29.
 * Answer, two ways: 2(lw + wh + lh), then divide and round up; and the six faces listed and added, then tins counted
 * up until they cover it.
 */
type PsValues = { level: number; l: number; w: number; h: number; n: number; cover: number; price: number; ctx: number };
// Levels 1-2: lengths in half metres. Level 3: cushions in cm.
const psArea = (v: PsValues) => 2 * (v.l * v.w + v.w * v.h + v.l * v.h) * v.n; // quarter m² (levels 1-2) or cm² (level 3)
const psSquareMetres = (v: PsValues) => (v.level === 3 ? psArea(v) / 10000 : psArea(v) / 4);
const psTins = (v: PsValues) => Math.ceil(psSquareMetres(v) / v.cover - 1e-9);
const metres = (halves: number) => `${num(halves / 2)}${NB}m`;
// [thing, coat, [l, w, h] ranges in half metres, what one tin covers (m²)]
const PS_CTX: readonly { thing: string; coat: string; l: [number, number]; w: [number, number]; h: [number, number]; cover: number[] }[] = [
  { thing: "wooden storage box", coat: "paint", l: [3, 5], w: [2, 3], h: [1, 2], cover: [1, 2, 3] },
  { thing: "garden shed", coat: "wood stain", l: [4, 6], w: [3, 5], h: [4, 5], cover: [5, 6, 8, 10] },
  { thing: "metal shipping container", coat: "paint", l: [10, 12], w: [4, 5], h: [4, 5], cover: [8, 10, 12, 15] },
];
export const paintSurface = examFamily<PsValues>({
  id: "gm3.13-paint-surface",
  version: 1,
  objective: "GM3.13",
  title: "Surface area problems: tins of paint",
  levels: [
    { level: 1, name: "How many tins", adds: "Total surface area of the cuboid, divided by what one tin covers, rounded up." },
    { level: 2, name: "The cost", adds: "The number of tins, rounded up, then the total cost." },
    { level: 3, name: "Change cm² to m²", adds: "Several cuboids measured in cm: 10 000 cm² = 1 m², then the number of cans." },
  ],
  draw(r, level) {
    if (level === 3) return { level, l: r.int(4, 10) * 10, w: r.int(3, 8) * 10, h: r.pick([5, 10, 15, 20]), n: r.int(4, 12), cover: r.pick([2, 3, 4]), price: 0, ctx: 0 };
    const ctx = r.int(0, PS_CTX.length - 1), c = PS_CTX[ctx];
    return { level, l: r.int(...c.l), w: r.int(...c.w), h: r.int(...c.h), n: 1, cover: r.pick(c.cover), price: level === 2 ? r.pick([899, 1250, 1499, 1875, 2299, 2450]) : 0, ctx };
  },
  problems(v) {
    const out: string[] = [];
    if (v.l <= v.w) out.push("Length longer than width.");
    const t = psSquareMetres(v) / v.cover;
    if (Number.isInteger(Math.round(t * 1e9) / 1e9)) out.push("A part tin needed (round up).");
    if (t < 1.5 || t > 15) out.push("Two to fifteen tins.");
    return out;
  },
  answer: (v) => (v.level === 2 ? money(psTins(v) * v.price) : String(psTins(v))),
  check(v) {
    // Six faces in metres (or cm), added, then tins counted up until they cover it.
    const k = v.level === 3 ? 1 : 0.5;
    const [L, W, H] = [v.l * k, v.w * k, v.h * k];
    const faces = [L * W, L * W, W * H, W * H, L * H, L * H];
    const total = (faces.reduce((a, b) => a + b, 0) * v.n) / (v.level === 3 ? 10000 : 1);
    let tins = 0;
    while (tins * v.cover < total - 1e-9) tins++;
    return v.level === 2 ? money(tins * v.price) : String(tins);
  },
  key: (v) => `${v.level}|${v.l}|${v.w}|${v.h}|${v.n}|${v.cover}|${v.price}|${v.ctx}`,
  features: (v): Features => ({ level: v.level, ctx: v.ctx }),
  show(v): Shown {
    if (v.level === 3) {
      return {
        ask: `Jo is making ${v.n} cushions. Each cushion is a cuboid ${cm(v.l)} long, ${cm(v.w)} wide and ${cm(v.h)} high. Jo is going to cover every face of all ${v.n} cushions with a fabric spray. One can of spray covers ${v.cover}${NB}m². Work out the number of cans Jo needs.`,
        answer: line(paintSurface.answer(v)),
      };
    }
    const { thing, coat } = PS_CTX[v.ctx];
    const box = `A ${thing} is a cuboid ${metres(v.l)} long, ${metres(v.w)} wide and ${metres(v.h)} high. All six outside faces are going to be covered with ${coat}. One tin of ${coat} covers ${v.cover}${NB}m².`;
    if (v.level === 1) return { ask: `${box} How many tins of ${coat} are needed?`, answer: line(paintSurface.answer(v)) };
    return { ask: `${box} Each tin costs ${money(v.price)}. Work out the total cost of the tins needed.`, answer: line(paintSurface.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm17.10-sine-rule-angle: GM17.10 Use the sine rule to find a missing angle in a non-right-angled triangle (Year 11).
 * Exam parts: MOCK SET 06 2H Q16 (a missing angle by the sine rule), JUN 2023 2H Q13 (the sine rule, then the angle
 * sum, to 1 decimal place), NOV 2022 1H Q22 (sin 30 = ½ gives sin ABC as a fraction).
 * Answer, two ways: sin B = b sin A ÷ a; and the third side c from the cosine rule (a quadratic in c), then cos B from
 * the cosine rule.
 */
type SrValues = { level: number; a: number; b: number; A: number; names: number };
const TRI_NAMES = ["ABC", "PQR", "XYZ", "DEF", "LMN"] as const;
const srB = (v: SrValues) => Math.asin((v.b * Math.sin(v.A * DEG)) / v.a) / DEG;
export const sineRuleAngle = examFamily<SrValues>({
  id: "gm17.10-sine-rule-angle",
  version: 1,
  objective: "GM17.10",
  title: "Sine rule: a missing angle",
  levels: [
    { level: 1, name: "A missing angle", adds: "sin B / b = sin A / a, so sin B = b sin A ÷ a, then the inverse sine, to 1 decimal place." },
    { level: 2, name: "Then the third angle", adds: "The sine rule for one angle, then the angle sum of a triangle for the third." },
    { level: 3, name: "With sin 30° = ½", adds: "Without a calculator: sin B = b × ½ ÷ a, as a fraction." },
  ],
  draw(r, level) {
    const a = r.int(6, 20);
    return { level, a, b: r.int(3, a - 1), A: level === 3 ? 30 : r.int(5, 28) * 5, names: r.int(0, TRI_NAMES.length - 1) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level < 3 && [30, 90].includes(v.A)) out.push("Not 30° or 90°.");
    const B = srB(v);
    if (v.level < 3 && (B < 10 || nearEdge1dp(v.level === 2 ? 180 - v.A - B : B))) out.push("An angle of 10° or more, not near a rounding edge.");
    if (v.level === 3 && gcdOf(v.b, 2 * v.a) === v.b) out.push("A fraction with a numerator above 1.");
    return out;
  },
  answer(v) {
    if (v.level === 3) { const g = gcdOf(v.b, 2 * v.a); return `{${v.b / g}/${(2 * v.a) / g}}`; }
    const B = srB(v);
    return `${oneDp(v.level === 2 ? 180 - v.A - B : B)}°`;
  },
  check(v) {
    // c² − 2bc cos A + (b² − a²) = 0, the positive root; then cos B = (a² + c² − b²) ÷ 2ac.
    const cosA = Math.cos(v.A * DEG);
    const c = v.b * cosA + Math.sqrt(v.a * v.a - v.b * v.b * (1 - cosA * cosA));
    const cosB = (v.a * v.a + c * c - v.b * v.b) / (2 * v.a * c);
    const B = Math.acos(cosB) / DEG;
    if (v.level === 3) {
      // sin B as the simplest fraction n/d with d up to 2a.
      const sinB = Math.sqrt(1 - cosB * cosB);
      for (let d = 1; d <= 2 * v.a; d++) { const n = Math.round(sinB * d); if (Math.abs(n / d - sinB) < 1e-9) return `{${n}/${d}}`; }
      return "?";
    }
    return `${oneDp(v.level === 2 ? 180 - v.A - B : B)}°`;
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.A}|${v.names}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const [P, Q, R] = TRI_NAMES[v.names].split("");
    const given = `In triangle *${P}${Q}${R}*, *${Q}${R}* = ${cm(v.a)}, *${P}${R}* = ${cm(v.b)} and angle *${Q}${P}${R}* = ${v.A}°.`;
    if (v.level === 3) return { ask: `${given} Given that sin${NB}30° = {1/2}, find the value of sin *${P}${Q}${R}*. Give your answer as a fraction in its simplest form.`, answer: line(sineRuleAngle.answer(v), "", `sin *${P}${Q}${R}* =`) };
    const want = v.level === 2 ? `angle *${P}${R}${Q}*` : `angle *${P}${Q}${R}*`;
    return { ask: `${given} Work out the size of ${want}. Give your answer correct to 1 decimal place.`, answer: line(sineRuleAngle.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm11.04-exact-trig: GM11.04 Establish the exact values of sin θ and cos θ for θ = 0°, 30°, 45°, 60° and 90° and use
 * them to solve trigonometric problems (Year 9). Exam parts: JUN 2023 1F Q30 and JUN 2026 1F Q27 (the exact value of
 * cos 60°), JUN 2022 1F Q30 and JUN 2026 1H Q9a (sin 30), MOCK SET 08 1H Q9a.
 * Answer, two ways: the table of exact values; and the special triangles (half an equilateral triangle of side 2,
 * sides 1, √3, 2; half a square of side 1, sides 1, 1, √2) read as opposite, adjacent and hypotenuse.
 */
type EtValues = { level: number; fn: number; angle: number; h: number; kind: number; names: number };
const EXACT: Record<string, string> = {
  "sin0": "0", "sin30": "{1/2}", "sin45": "{√2/2}", "sin60": "{√3/2}", "sin90": "1",
  "cos0": "1", "cos30": "{√3/2}", "cos45": "{√2/2}", "cos60": "{1/2}", "cos90": "0",
  "tan0": "0", "tan30": "{√3/3}", "tan45": "1", "tan60": "√3",
};
const surd = (k: number, p: number) => `${k === 1 ? "" : k}√${p}`;
export const exactTrig = examFamily<EtValues>({
  id: "gm11.04-exact-trig",
  version: 1,
  objective: "GM11.04",
  title: "Exact values of sin and cos",
  levels: [
    { level: 1, name: "Recall", adds: "sin 30° = ½, cos 60° = ½, sin 45° = √2/2, sin 60° = √3/2 and the rest of the table." },
    { level: 2, name: "A side with ½ or 1", adds: "Opposite 30° = ½ × hypotenuse; next to 60° = ½ × hypotenuse; with 45°, the two shorter sides are equal." },
    { level: 3, name: "An exact side with a surd", adds: "Opposite 60° = hypotenuse × √3/2; opposite 45° = hypotenuse × √2/2; next to 30° = hypotenuse × √3/2." },
  ],
  draw(r, level) {
    const names = 0; // always triangle ABC
    if (level === 1) return { level, fn: r.int(0, 1), angle: r.pick([0, 30, 45, 60, 90]), h: 0, kind: 0, names: 0 }; // sin and cos (tan is GM11.05)
    return { level, fn: 0, angle: 0, h: r.int(2, 15) * 2, kind: r.int(0, 2), names };
  },
  problems() {
    return [];
  },
  answer(v) {
    if (v.level === 1) return EXACT[`${FN_NAMES[v.fn]}${v.angle}`];
    if (v.level === 2) return cm(v.h / 2);
    return cm(v.kind === 0 ? surd(v.h / 2, 3) : v.kind === 1 ? surd(v.h / 2, 2) : surd(v.h / 2, 3));
  },
  check(v) {
    if (v.level === 1) {
      // The special triangles: [opposite, adjacent, hypotenuse] for each angle.
      const tri: Record<number, [string, string, string]> = { 30: ["1", "√3", "2"], 45: ["1", "1", "√2"], 60: ["√3", "1", "2"] };
      if (v.angle === 0) return v.fn === 1 ? "1" : "0";
      if (v.angle === 90) return v.fn === 0 ? "1" : "0";
      const [o, a, h] = tri[v.angle];
      const tidy = (n: string, d: string) => {
        if (n === d) return "1";
        if (d === "1") return n;
        if (d === "√2") return n === "1" ? "{√2/2}" : "?"; // 1/√2 = √2/2
        if (d === "√3") return n === "1" ? "{√3/3}" : "?";
        return `{${n}/${d}}`;
      };
      return v.fn === 0 ? tidy(o, h) : v.fn === 1 ? tidy(a, h) : tidy(o, a);
    }
    // The length as a decimal, then k√p (p = 1, 2 or 3) with whole k.
    const len = v.kind === 0 ? v.h * Math.sin((v.level === 2 ? 30 : 60) * DEG) : v.kind === 1 ? (v.level === 2 ? v.h / 2 : v.h * Math.sin(45 * DEG)) : v.level === 2 ? (v.h / 2) * Math.tan(45 * DEG) : v.h * Math.cos(30 * DEG);
    for (const p of [1, 2, 3]) { const k = len / Math.sqrt(p); if (Math.abs(k - Math.round(k)) < 1e-9) return cm(p === 1 ? String(Math.round(k)) : surd(Math.round(k), p)); }
    return "?";
  },
  key: (v) => `${v.level}|${v.fn}|${v.angle}|${v.h}|${v.kind}|${v.names}`,
  features: (v): Features => ({ level: v.level, kind: v.kind }),
  show(v): Shown {
    if (v.level === 1) return { ask: `Write down the exact value of ${FN_NAMES[v.fn]}${NB}${v.angle}°.`, answer: line(exactTrig.answer(v)) };
    // Always triangle ABC with the right angle at B and the angle given at A, as the other trigonometry families.
    const right = `*ABC* is a right-angled triangle with angle${NB}*ABC*${NB}=${NB}90°.`;
    const tail = v.level === 2 ? "Do not use a calculator." : "Give your answer as an exact value in its simplest form. Do not use a calculator.";
    const ask = (angle: number, side: string, len: number, want: string) => ({ ask: `${right} Angle${NB}*BAC*${NB}=${NB}${angle}° and *${side}*${NB}=${NB}${cm(len)}. Work out the length of *${want}*. ${tail}`, answer: line(exactTrig.answer(v)) });
    if (v.level === 2) return [ask(30, "AC", v.h, "BC"), ask(60, "AC", v.h, "AB"), ask(45, "AB", v.h / 2, "BC")][v.kind];
    return [ask(60, "AC", v.h, "BC"), ask(45, "AC", v.h, "BC"), ask(30, "AC", v.h, "AB")][v.kind];
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm1.07-angle-types: GM1.07 Label angles, name angles, estimate angles (Year 7). Exam parts: JUN 2025 1F Q5 (a 53°
 * angle is acute), JUN 2024 1F Q3 (name a reflex angle), NOV 2024 1F Q7b, JUN 2023 1F Q8b (why 50° is acute, not
 * obtuse).
 * Answer, two ways: the size against 90°, 180° and 360°; and the direction of the second arm (the signs of the cosine
 * and sine of the angle).
 */
type AtValues = { level: number; angles: number[]; type: number };
const TYPES = ["acute", "right angle", "obtuse", "reflex"] as const;
const typeOf = (a: number) => (a < 90 ? 0 : a === 90 ? 1 : a < 180 ? 2 : 3);
const typeBySigns = (a: number) => { const c = Math.cos(a * DEG), s = Math.sin(a * DEG); return Math.abs(c) < 1e-9 && s > 0 ? 1 : s < -1e-9 ? 3 : c > 0 ? 0 : 2; };
export const angleTypes = examFamily<AtValues>({
  id: "gm1.07-angle-types",
  version: 1,
  objective: "GM1.07",
  title: "Types of angle",
  starterForm: true,
  levels: [
    { level: 1, name: "Name the type", adds: "Acute is less than 90°, obtuse between 90° and 180°, reflex between 180° and 360°." },
    { level: 2, name: "From a picture", adds: "The marked angle's size against 90°, 180° and 360°, as on a diagram." },
    { level: 3, name: "Pick them out", adds: "From a list of angles, write down every one of a given type." },
  ],
  draw(r, level) {
    if (level === 1) { const t = r.chance(0.1) ? 1 : r.pick([0, 2, 3]); const a = [r.int(5, 85), 90, r.int(95, 175), r.int(185, 355)][t]; return { level, angles: [a], type: t }; }
    if (level === 2) { const t = r.pick([0, 2, 3]); const a = t === 0 ? r.int(20, 70) : t === 2 ? r.int(110, 160) : r.int(200, 340); return { level, angles: [a], type: t }; }
    const angles = [0, 1, 2, 3, 4].map(() => r.int(1, 35) * 10 - r.pick([0, 3, 5, 7]));
    return { level, angles, type: r.pick([0, 2, 3]) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.angles.some((a) => a === 180 || a <= 0 || a >= 360)) out.push("No straight line, full turn or zero.");
    if (v.level === 3) {
      const n = v.angles.filter((a) => typeOf(a) === v.type).length;
      if (n < 1 || n > 3) out.push("One to three angles of the type asked.");
      if (new Set(v.angles).size < 5) out.push("Five different angles.");
      if (v.angles.includes(90)) out.push("No right angle in the list.");
      if (new Set(v.angles.map(typeOf)).size < 3) out.push("At least three types in the list.");
    }
    return out;
  },
  answer(v) {
    if (v.level < 3) return TYPES[typeOf(v.angles[0])];
    return join(v.angles.filter((a) => typeOf(a) === v.type).map((a) => `${a}°`));
  },
  check(v) {
    if (v.level < 3) return TYPES[typeBySigns(v.angles[0])];
    return join(v.angles.filter((a) => typeBySigns(a) === v.type).map((a) => `${a}°`));
  },
  key: (v) => `${v.level}|${v.angles.join(",")}|${v.type}`,
  features: (v): Features => ({ type: TYPES[v.level === 3 ? v.type : typeOf(v.angles[0])] }),
  show(v): Shown {
    if (v.level === 1) return { ask: `What type of angle is ${v.angles[0]}°?`, answer: line(angleTypes.answer(v)) };
    if (v.level === 2) {
      const pic = diagram("angles", { figure: { type: "point", rays: [15, 15 + v.angles[0]] }, angles: [{ id: "s1", text: String(v.angles[0]) }], settings: { notToScale: true, sizeMm: 45 } });
      return { before: [pic], ask: "Write down the type of angle marked in the diagram.", answer: line(angleTypes.answer(v)) };
    }
    const word = ["acute", "", "obtuse", "reflex"][v.type];
    return { before: [text("Here are five angles."), text(v.angles.map((a) => `${a}°`).join(NB.repeat(4)))], ask: `Write down all the ${word} angles.`, answer: line(angleTypes.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm7.02-straight-line: GM7.02 Identify angles that meet at a point on a line (Year 8). Exam parts: NOV 2019 1F Q9
 * (180 − (100 + 35)), NOV 2020 2F Q8a and JUN 2025 2F Q9 (an angle on a straight line, with the reason), MOCK SET 01
 * 2F Q9 (146 + 32 = 178, so not a straight line).
 * Answer, two ways: 180 minus the angles given; and turning along the line from one end, angle by angle, to 180°.
 */
type SlValues = { level: number; given: number[]; p: number; q: number; s: number; t: number; x: number };
const ABC_NAMES = [{ point: "left", text: "A" }, { point: "o", text: "B" }, { point: "right", text: "C" }];
const REASON = "angles on a straight line sum to 180°";
const term = (k: number, c: number) => `${k === 1 ? "" : k}x${c ? ` ${c < 0 ? "−" : "+"} ${Math.abs(c)}` : ""}`;
export const straightLine = examFamily<SlValues>({
  id: "gm7.02-straight-line",
  version: 1,
  objective: "GM7.02",
  title: "Angles on a straight line",
  starterForm: true,
  levels: [
    { level: 1, name: "Two angles", adds: "x = 180° − the angle given." },
    { level: 2, name: "Three angles, with a reason", adds: "x = 180° − the two angles given; the reason: angles on a straight line add up to 180°." },
    { level: 3, name: "In algebra", adds: "(3x + 5) + 4x = 180, so 7x = 175 and x = 25." },
  ],
  draw(r, level) {
    if (level === 1) { const a = r.int(15, 165); return { level, given: [a], p: 0, q: 0, s: 0, t: 0, x: 180 - a }; }
    if (level === 2) { const a = r.int(20, 120), b = r.int(20, 140); return { level, given: [a, b], p: 0, q: 0, s: 0, t: 0, x: 180 - a - b }; }
    const p = r.int(2, 6), s = r.int(1, 5), q = r.pick([-1, 1]) * r.int(0, 20), x = r.int(5, 30);
    return { level, given: [], p, q, s, t: 180 - (p + s) * x - q, x };
  },
  problems(v) {
    const out: string[] = [];
    const all = v.level === 3 ? [v.p * v.x + v.q, v.s * v.x + v.t] : [...v.given, v.x];
    if (all.some((a) => a < 20 || a > 160)) out.push("Every angle from 20° to 160°.");
    if (v.level === 3 && Math.abs(v.t) > 30) out.push("A small number term in the second angle.");
    if (all.includes(90)) out.push("No right angle.");
    if (v.level === 3 && v.p === v.s) out.push("Different numbers of x.");
    return out;
  },
  answer: (v) => (v.level === 3 ? String(v.x) : v.level === 2 ? `${v.x}°,   ${REASON}` : `${v.x}°`),
  check(v) {
    // Turn along the line from the left end; the unknown is what is left of the half turn.
    if (v.level === 3) { for (let x = 1; x < 180; x++) if (v.p * x + v.q + v.s * x + v.t === 180) return String(x); return "?"; }
    let turned = 0;
    for (const a of v.given) turned += a;
    let x = 0;
    while (turned + x < 180) x++;
    return v.level === 2 ? `${x}°,   ${REASON}` : `${x}°`;
  },
  key: (v) => `${v.level}|${v.given.join(",")}|${v.p}|${v.q}|${v.s}|${v.t}|${v.x}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 3) {
      const a = v.p * v.x + v.q;
      const pic = diagram("angles", { figure: { type: "straight-line", rays: [a] }, angles: [{ id: "s1", text: term(v.p, v.q) }, { id: "s2", text: term(v.s, v.t) }], names: ABC_NAMES, settings: { notToScale: true, sizeMm: 70 } });
      return { before: [text("*ABC* is a straight line."), pic], ask: "Work out the value of *x*.", answer: line(String(v.x), "", "*x* =") };
    }
    const sizes = [...v.given, v.x];
    const rays: number[] = [];
    let at = 0;
    for (const s of sizes.slice(0, -1)) { at += s; rays.push(at); }
    const angles = sizes.map((s, i) => (i === sizes.length - 1 ? { id: `s${i + 1}`, text: "x", state: "symbol" } : { id: `s${i + 1}`, text: String(s) }));
    const pic = diagram("angles", { figure: { type: "straight-line", rays }, angles, names: ABC_NAMES, settings: { notToScale: true, sizeMm: 60 } });
    if (v.level === 1) return { before: [text("*ABC* is a straight line."), pic], ask: "Work out the size of the angle marked *x*.", answer: line(`${v.x}°`, "", "*x* =") };
    return {
      before: [text("*ABC* is a straight line."), pic],
      ask: "(i) Work out the size of the angle marked *x*. (ii) Give a reason for your answer.",
      more: [line(`${v.x}°`, "", "(i)")],
      answer: line(REASON, "", "(ii)"),
    };
  },
});

export const EXAM8_GEOSTATS = [sinGraph, cosGraph, compoundBar, vennSort, calculatorTrig, paintSurface, sineRuleAngle, exactTrig, angleTypes, straightLine] as const;
