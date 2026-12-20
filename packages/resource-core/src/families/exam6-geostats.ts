/**
 * Exam-first geometry and statistics families, batch 6 (20 Dec 2026; ./exam-helpers.ts): surface area of pyramids,
 * cones and hemispheres, adding and subtracting column vectors, cumulative frequency tables and graphs, vertical line
 * charts, the multiplication law of probability, the words of probability and the volume of a prism. Solids come from
 * the solids tool and charts from the Charts tool. Probabilities are never simplified (N15); listed answers use a
 * comma and a wide gap (N47).
 */
import { create as createChart, validate as validateChart, type Envelope as ChartEnvelope } from "../../../chart-core/src/index";
import { GROUPED_DEFAULTS } from "../../../chart-core/src/shared";
import type { Features } from "../engine/family";
import { frac } from "../engine/fraction";
import { examFamily, line, NB, num, signed, sum, text, type Item, type Shown } from "./exam-helpers";
import { diagram } from "./gm8-helpers";
import { dec } from "./np17-review-helpers";

const chartItem = (e: ChartEnvelope): Item => ({ type: "diagram", diagram: { tool: "charts", envelope: e } }) as unknown as Item;
const cellOf = (t: string, hidden = false) => ({ text: t, state: hidden ? ("hidden" as const) : ("supplied" as const) });
const join = (xs: readonly (number | string)[]) => xs.join(",   ");
const cm = (n: number) => `${num(n)}${NB}cm`;
/** A value rounded to 3 significant figures, printed without grouping problems. */
const sf3 = (x: number) => num(Number(x.toPrecision(3)));
/** True when x is close to a 3 s.f. rounding edge (so a small slip in π would change the answer). */
const nearEdge3sf = (x: number) => { const m = x / 10 ** (Math.floor(Math.log10(x)) - 2); return Math.abs((m % 1) - 0.5) < 0.05; };

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm14.03-surface-area: GM14.03 Find the surface area of spheres, cones and pyramids (Year 10). Exam parts: JUN 2018
 * 1F Q23b / 1H Q5b (a square-based pyramid from four triangles and the base), NOV 2025 2F Q25 / 2H Q8 (a cone's total
 * surface area from the given formula πrl plus the base, to 3 significant figures), JUN 2026 3H Q16 (a hemisphere's
 * total surface area, half a sphere plus a circle).
 * Answer, two ways: the formulas; and another route to each face: the pyramid's triangles by Heron's formula from
 * their slant edges, the cone's curved face as a sector (½ × l × arc length) and its base as ½ × r × circumference,
 * the hemisphere's curved face added up ring by ring.
 */
type SurfaceValues = { level: number; s: number; t: number };
// Level 1: square base s cm, triangle height t cm. Level 2: cone radius s, slant height t. Level 3: radius s, with t
// 0 a hemisphere given its radius, 1 a hemisphere given its diameter, 2 a sphere given its diameter.
export const surfaceArea = examFamily<SurfaceValues>({
  id: "gm14.03-surface-area",
  version: 1,
  objective: "GM14.03",
  title: "Surface area of pyramids, cones and hemispheres",
  columns: 1,
  levels: [
    { level: 1, name: "A square-based pyramid", adds: "The base square plus four triangles, each ½ × base × height of the triangle." },
    { level: 2, name: "A cone", adds: "The curved surface πrl (the formula is given) plus the circular base πr², to 3 significant figures." },
    { level: 3, name: "A sphere or hemisphere", adds: "A sphere is 4πr²; a solid hemisphere is half of that plus the flat circle πr². In terms of π, halving a diameter first." },
  ],
  draw(r, level) {
    if (level === 1) { const s = r.int(4, 12); return { level, s, t: r.int(Math.floor(s / 2) + 2, s + 6) }; }
    if (level === 2) { const s = r.int(2, 12); return { level, s, t: r.int(s + 2, s + 14) }; }
    return { level, s: r.int(2, 15), t: r.int(0, 2) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 1 && 2 * v.t <= v.s + 2) out.push("A triangle taller than half the base (with room for the pyramid's height).");
    if (v.level === 2) {
      if (v.t <= v.s + 1) out.push("The slant height is longer than the radius.");
      if (nearEdge3sf(Math.PI * v.s * (v.s + v.t))) out.push("Not close to a rounding edge.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 1) return `${num(v.s * v.s + 2 * v.s * v.t)}${NB}cm²`;
    if (v.level === 2) return `${sf3(Math.PI * v.s * v.t + Math.PI * v.s * v.s)}${NB}cm²`;
    return `${num((v.t === 2 ? 4 : 3) * v.s * v.s)}π${NB}cm²`;
  },
  check(v) {
    if (v.level === 1) {
      // Each triangle from its three sides: the base s and two slant edges e = √(t² + (s/2)²), by Heron's formula.
      const e = Math.sqrt(v.t * v.t + (v.s / 2) ** 2), p = (v.s + 2 * e) / 2;
      const tri = Math.sqrt(p * (p - v.s) * (p - e) * (p - e));
      return `${num(Math.round(v.s * v.s + 4 * tri))}${NB}cm²`;
    }
    if (v.level === 2) {
      // The curved face opened out is a sector of radius l and arc 2πr: ½ × l × arc. The base: ½ × r × circumference.
      const arc = 2 * Math.PI * v.s;
      return `${sf3(0.5 * v.t * arc + 0.5 * v.s * arc)}${NB}cm²`;
    }
    // Rings from the top down: 2π(r sin θ) × r dθ, added up (to the rim of a dome, or right round a sphere); then a
    // hemisphere's flat circle. Counted in units of π.
    const end = v.t === 2 ? Math.PI : Math.PI / 2, n = 4000;
    let curved = 0;
    for (let i = 0; i < n; i++) { const th = ((i + 0.5) / n) * end; curved += 2 * v.s * Math.sin(th) * v.s * (end / n); }
    return `${num(Math.round(curved + (v.t === 2 ? 0 : v.s * v.s)))}π${NB}cm²`;
  },
  key: (v) => `${v.level}|${v.s}|${v.t}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) {
      const k = 44 / v.s, h = Math.sqrt(v.t * v.t - (v.s / 2) ** 2) * k, S = v.s * k;
      const pic = diagram("solids", {
        solids: [{ id: "p", type: "pyramid", at: { x: 0, y: 0, z: 0 }, base: [{ x: 0, y: 0 }, { x: S, y: 0 }, { x: S, y: S }, { x: 0, y: S }], apex: { x: S / 2, y: Math.round(Math.min(Math.max(h, 32), 66) * 100) / 100, z: -S / 2 }, top: 0 }],
        points: [{ id: "m", place: { type: "along", a: "p1", b: "p2", t: 0.5 }, show: "none" }],
        lines: [{ id: "vm", a: "pt", b: "m", style: "dotted" }],
        dims: [
          { id: "ab", a: "p2", b: "p3", label: { text: cm(v.s) }, side: "right" },
          { id: "s", a: "pt", b: "m", label: { text: cm(v.t) }, side: "left" },
        ],
        settings: { view: { type: "oblique", angle: 45, scale: 0.6 }, notToScale: true },
      });
      return {
        before: [text(`The diagram shows a solid square-based pyramid. The base is a square of side ${cm(v.s)}. Each triangular face has a height of ${cm(v.t)}.`), pic],
        ask: "Work out the total surface area of the pyramid.",
        answer: line(surfaceArea.answer(v)),
      };
    }
    if (v.level === 2) {
      // Not to scale: a 25 mm radius, the height in proportion but kept between 30 and 70 mm.
      const R = 25, H = Math.round(Math.min(70, Math.max(30, (R * Math.sqrt(v.t * v.t - v.s * v.s)) / v.s)) * 100) / 100;
      const pic = diagram("solids", {
        solids: [{ id: "k", type: "cone", at: { x: 0, y: 0, z: 0 }, r: R, h: H, top: 0, axis: "y" }],
        points: [{ id: "e", place: { type: "rim", solid: "k", end: "base", deg: 0 }, show: "none" }],
        lines: [{ id: "rad", a: "ko", b: "e", style: "solid" }],
        dims: [
          { id: "r", a: "ko", b: "e", label: { text: cm(v.s) }, side: "left" },
          { id: "l", a: "e", b: "kt", label: { text: cm(v.t) }, side: "right" },
        ],
        settings: { view: { type: "turned", turn: 0, tilt: 14 }, notToScale: true },
      });
      return {
        before: [text(`A solid cone has a base radius of ${cm(v.s)} and a slant height of ${cm(v.t)}.`), pic, text("Curved surface area of a cone = π*rl*")],
        ask: "Work out the total surface area of the cone. Give your answer correct to 3 significant figures.",
        answer: line(surfaceArea.answer(v)),
      };
    }
    const solid = v.t === 2 ? { id: "h", type: "sphere", at: { x: 0, y: 0, z: 0 }, r: 28, equator: true } : { id: "h", type: "hemisphere", at: { x: 0, y: 0, z: 0 }, r: 30, flat: "down" };
    const across = v.t > 0;
    const pic = diagram("solids", {
      solids: [solid],
      points: [{ id: "e", place: { type: "rim", solid: "h", end: "base", deg: 0 }, show: "none" }, { id: "w", place: { type: "rim", solid: "h", end: "base", deg: 180 }, show: "none" }],
      lines: [across ? { id: "dia", a: "w", b: "e", style: "solid" } : { id: "rad", a: "ho", b: "e", style: "solid" }],
      dims: [across ? { id: "d", a: "w", b: "e", label: { text: cm(2 * v.s) }, side: "left" } : { id: "r", a: "ho", b: "e", label: { text: cm(v.s) }, side: "left" }],
      settings: { view: { type: "turned", turn: 0, tilt: 16 }, notToScale: true },
    });
    const thing = v.t === 2 ? "sphere" : "hemisphere";
    return {
      before: [text(`A solid ${thing} has a ${across ? `diameter of ${cm(2 * v.s)}` : `radius of ${cm(v.s)}`}.`), pic, text("Surface area of a sphere = 4π*r*²")],
      ask: `Work out the total surface area of the ${thing}. Give your answer in terms of π.`,
      answer: line(surfaceArea.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm16.02-add-vectors: GM16.02 Add and subtract vectors (Year 10). Exam parts: NOV 2022 3F Q30ai (a + b with a
 * negative component), JUN 2026 2F Q26 (a − b, subtracting a negative component), MOCK SET 03 1H Q10b (a vector
 * between two points from two others).
 * Answer, two ways: component by component; and the journey one unit step at a time.
 */
type AddVecValues = { level: number; a: [number, number]; b: [number, number] };
const vec = (x: number, y: number) => `[${signed(x)};${signed(y)}]`;
const addVecOf = (v: AddVecValues): [number, number] => (v.level === 1 ? [v.a[0] + v.b[0], v.a[1] + v.b[1]] : v.level === 2 ? [v.a[0] - v.b[0], v.a[1] - v.b[1]] : [v.b[0] - v.a[0], v.b[1] - v.a[1]]);
export const addVectors = examFamily<AddVecValues>({
  id: "gm16.02-add-vectors",
  version: 1,
  objective: "GM16.02",
  title: "Adding and subtracting column vectors",
  starterForm: true,
  levels: [
    { level: 1, name: "Add", adds: "Write **a** + **b** as a column vector: add the tops, then the bottoms." },
    { level: 2, name: "Subtract", adds: "Write **a** − **b** as a column vector, including taking away a negative number." },
    { level: 3, name: "Between two points", adds: "From vectors AB and AC, write BC: go back along AB, then along AC." },
  ],
  draw(r, level) {
    const c = () => r.pick([-7, -6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6, 7, 8]);
    return { level, a: [c(), c()], b: [c(), c()] };
  },
  problems(v, level) {
    const out: string[] = [];
    const ans = addVecOf(v);
    if (v.a[0] === v.b[0] && v.a[1] === v.b[1]) out.push("Two different vectors.");
    if (ans.some((x) => x === 0)) out.push("No zero component in the answer.");
    if (![...v.a, ...v.b].some((x) => x < 0)) out.push("A negative component in the question.");
    if (level === 2 && !v.b.some((x) => x < 0)) out.push("Level 2 takes away a negative component.");
    return out;
  },
  answer: (v) => { const [x, y] = addVecOf(v); return vec(x, y); },
  check(v) {
    // Unit steps: walk each vector (backwards for one taken away), counting where you end up.
    let x = 0, y = 0;
    const walk = (p: [number, number], dir: number) => {
      for (let i = 0; i < Math.abs(p[0]); i++) x += dir * Math.sign(p[0]);
      for (let i = 0; i < Math.abs(p[1]); i++) y += dir * Math.sign(p[1]);
    };
    if (v.level === 3) { walk(v.a, -1); walk(v.b, 1); } else { walk(v.a, 1); walk(v.b, v.level === 1 ? 1 : -1); }
    return vec(x, y);
  },
  key: (v) => `${v.level}|${v.a}|${v.b}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 3) return { ask: `*A*, *B* and *C* are points. The vector from *A* to *B* is ${vec(...v.a)}. The vector from *A* to *C* is ${vec(...v.b)}. Write the vector from *B* to *C* as a column vector.`, answer: line(addVectors.answer(v)) };
    return { ask: `**a** = ${vec(...v.a)} and **b** = ${vec(...v.b)}. Write **a** ${v.level === 1 ? "+" : "−"} **b** as a column vector.`, answer: line(addVectors.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp10.09-cf-table: SP10.09 Construct a cumulative frequency curve (Year 11, Higher). Exam parts: JUN 2019 2H Q11a/b,
 * MOCK SET 05 2H Q10a/b, JUN 2022 1H Q10a/b (complete the cumulative frequency table, then draw the graph at the upper
 * class boundaries), NOV 2019 1H Q10a (draw the graph from a given table).
 * Level 1 completes the table; level 2 draws the graph on the Charts tool's empty grid (the curve is the hidden
 * answer), the answer line naming the points plotted.
 * Answer, two ways: running totals; and for each class, every frequency up to it added afresh.
 */
type CfValues = { level: number; start: number; width: number; f: number[]; ctx: number };
const CF_CTX: readonly [string, string, string][] = [
  ["the times, in minutes, some people took to finish a puzzle", "Time (*t* minutes)", "t"],
  ["the heights, in cm, of some plants", "Height (*h* cm)", "h"],
  ["the masses, in grams, of some apples", "Mass (*m* grams)", "m"],
];
const runningOf = (f: readonly number[]) => { const out: number[] = []; let t = 0; for (const x of f) { t += x; out.push(t); } return out; };
const CF_RANGE: readonly [number[], number[]][] = [[[0, 10], [5, 10]], [[0, 10, 20], [5, 10]], [[60, 80, 100], [10, 20]]];
function cfEnvelope(v: CfValues): ChartEnvelope {
  const e = createChart();
  e.document.kind = "cumulative";
  const n = sum(v.f), top = Math.ceil(n / 10) * 10;
  const [title, axis, letter] = CF_CTX[v.ctx];
  e.document.grouped = {
    ...structuredClone(GROUPED_DEFAULTS),
    variable: letter,
    classes: v.f.map((f, i) => ({ lower: String(v.start + i * v.width), upper: String(v.start + (i + 1) * v.width), frequency: String(f), table: "show", graph: "hidden", frequency2: "", graph2: "show" })),
    xAxis: { min: String(v.start), max: String(v.start + v.f.length * v.width), step: String(v.width), stepMm: 20, title: axis.replace(/\*/g, "") },
    table: "none",
    cumulative: { yAxis: { min: "0", max: String(top), step: "10", stepMm: 10, title: "Cumulative frequency" }, curve: "smooth", fromZero: true, crosses: true, readings: [] },
  };
  void title;
  return validateChart(e);
}
const classText = (v: CfValues, i: number) => `${v.start + i * v.width} < *${CF_CTX[v.ctx][2]}* ≤ ${v.start + (i + 1) * v.width}`;
export const cfTable = examFamily<CfValues>({
  id: "sp10.09-cf-table",
  version: 1,
  objective: "SP10.09",
  title: "Cumulative frequency tables and graphs",
  columns: 1,
  levels: [
    { level: 1, name: "Complete the table", adds: "Each cumulative frequency is the running total of the frequencies so far." },
    { level: 2, name: "Draw the graph", adds: "Plot each cumulative frequency at the upper class boundary, start at (lowest boundary, 0) and join with a smooth curve." },
  ],
  draw(r, level) {
    const ctx = r.int(0, CF_CTX.length - 1);
    const [starts, widths] = CF_RANGE[ctx];
    const k = r.int(5, 6);
    // Frequencies that rise then fall, as real data does.
    const peak = r.int(1, k - 2);
    const f = Array.from({ length: k }, (_, i) => Math.max(1, r.int(2, 6) + (i === peak ? r.int(8, 14) : Math.abs(i - peak) === 1 ? r.int(3, 8) : 0)));
    return { level, start: r.pick(starts), width: r.pick(widths), f, ctx };
  },
  problems(v) {
    const out: string[] = [];
    const n = sum(v.f);
    if (n < 30 || n > 80) out.push("A total from 30 to 80.");
    if (new Set(v.f).size < v.f.length - 1) out.push("Mostly different frequencies.");
    return out;
  },
  answer(v) {
    const cf = runningOf(v.f);
    if (v.level === 1) return join(cf);
    return join(cf.map((c, i) => `(${v.start + (i + 1) * v.width}, ${c})`));
  },
  check(v) {
    // Every class's total added afresh from the first class.
    const cf = v.f.map((_, i) => { let t = 0; for (let j = 0; j <= i; j++) t += v.f[j]; return t; });
    if (v.level === 1) return join(cf);
    const doc = cfEnvelope(v).document.grouped!;
    return join(cf.map((c, i) => `(${doc.classes[i].upper}, ${c})`));
  },
  key: (v) => `${v.level}|${v.start}|${v.width}|${v.f.join(",")}|${v.ctx}`,
  features: (v): Features => ({ ctx: String(v.ctx) }),
  show(v): Shown {
    const [about, axis] = CF_CTX[v.ctx];
    const cf = runningOf(v.f);
    if (v.level === 1) {
      const table = { type: "table", columns: [axis, "Frequency", "Cumulative frequency"], rows: v.f.map((f, i) => [cellOf(classText(v, i)), cellOf(String(f)), cellOf(String(cf[i]), true)]) } as unknown as Item;
      return { before: [text(`The table shows information about ${about}.`), table], ask: "Complete the cumulative frequency column of the table. Write the cumulative frequencies in order.", answer: line(cfTable.answer(v)) };
    }
    const table = { type: "table", columns: [axis, "Cumulative frequency"], rows: v.f.map((_, i) => [cellOf(`${v.start} < *${CF_CTX[v.ctx][2]}* ≤ ${v.start + (i + 1) * v.width}`), cellOf(String(cf[i]))]) } as unknown as Item;
    return {
      before: [text(`The cumulative frequency table shows information about ${about}.`), table, chartItem(cfEnvelope(v))],
      ask: "On the grid, draw a cumulative frequency graph for this information. Write down the points you plot.",
      answer: line(cfTable.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp2.04-vertical-line-chart: SP2.04 Construct and interpret vertical line charts (Year 7). Exam parts: JUN 2024 3F
 * Q7a (the mode), Q7b (the difference of two lines), MOCK SET 08 3F Q8a (read a line), JUN 2019 1F Q7a (a missing
 * frequency from the total). Drawn by the Charts tool (kind vline); level 3's missing line is a hidden answer.
 * Answer, two ways: the values the chart was drawn from; and the chart's own series read back.
 */
type VlineValues = { level: number; vals: number[]; ctx: number; ask: [number, number] };
// [categories, horizontal title, vertical title, what is counted (plural), sentence for category i]
const VLINE_CTX: readonly { cats: string[]; x: string; y: string; who: string; has: (c: string) => string; asWord: (c: string) => string }[] = [
  { cats: ["0", "1", "2", "3", "4", "5"], x: "Number of pets", y: "Number of families", who: "families", has: (c) => `have ${c} ${c === "1" ? "pet" : "pets"}`, asWord: (c) => `${c} ${c === "1" ? "pet" : "pets"}` },
  { cats: ["0", "1", "2", "3", "4", "5"], x: "Goals scored", y: "Number of matches", who: "matches", has: (c) => `had ${c} ${c === "1" ? "goal" : "goals"} scored`, asWord: (c) => `${c} ${c === "1" ? "goal" : "goals"}` },
  { cats: ["blue", "grey", "white", "red", "black"], x: "Colour of car", y: "Number of cars", who: "cars", has: (c) => `are ${c}`, asWord: (c) => c },
];
function vlineEnvelope(v: VlineValues): ChartEnvelope {
  const e = createChart();
  const c = VLINE_CTX[v.ctx];
  e.document.kind = "vline";
  e.document.categories = c.cats.slice(0, v.vals.length);
  e.document.series = [{ name: c.who, fill: "black", values: v.vals.map((x, i) => ({ value: String(x), show: v.level === 3 && i === v.ask[0] ? ("hidden" as const) : ("show" as const) })) }];
  const top = Math.ceil((Math.max(...v.vals) + 1) / 2) * 2;
  e.document.axis = { min: "0", max: String(top), step: "2", minor: 2 };
  e.document.xTitle = c.x;
  e.document.yTitle = c.y;
  e.document.grid = "fine";
  e.document.key = false;
  e.document.heightMm = Math.min(80, Math.max(50, top * 4));
  e.document.barMm = 12;
  return validateChart(e);
}
const modeOf = (xs: readonly number[]) => xs.indexOf(Math.max(...xs));
export const verticalLineChart = examFamily<VlineValues>({
  id: "sp2.04-vertical-line-chart",
  version: 1,
  objective: "SP2.04",
  title: "Vertical line charts",
  columns: 1,
  levels: [
    { level: 1, name: "Read a line", adds: "Read one line's height on a scale going up in 2s (it may stop between the numbered lines)." },
    { level: 2, name: "The mode or a difference", adds: "The mode is the tallest line; or how many more for one value than another." },
    { level: 3, name: "A missing line", adds: "The total is given and one line is missing: the total take away the other lines." },
  ],
  draw(r, level) {
    const ctx = r.int(0, VLINE_CTX.length - 1);
    const n = VLINE_CTX[ctx].cats.length - (ctx < 2 ? r.int(0, 1) : 0);
    const vals = Array.from({ length: n }, () => r.int(1, 15));
    const [a, b] = r.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, 2);
    // Level 2: half the cards ask the mode (ask[1] = −1), half a difference.
    return { level, vals, ctx, ask: [a, level === 2 && r.int(0, 1) === 0 ? -1 : b] };
  },
  problems(v, level) {
    const out: string[] = [];
    if (new Set(v.vals).size < v.vals.length - 1) out.push("Mostly different heights.");
    if (!v.vals.some((x) => x % 2)) out.push("Some odd heights.");
    if (level === 1 && v.vals[v.ask[0]] % 2 === 0) out.push("Level 1 reads an odd line (between the numbered lines).");
    if (level === 2 && v.ask[1] === -1 && v.vals.filter((x) => x === Math.max(...v.vals)).length > 1) out.push("One tallest line.");
    if (level === 2 && v.ask[1] >= 0 && v.vals[v.ask[0]] === v.vals[v.ask[1]]) out.push("Two different lines.");
    return out;
  },
  answer(v) {
    const c = VLINE_CTX[v.ctx];
    if (v.level === 1 || v.level === 3) return String(v.vals[v.ask[0]]);
    if (v.ask[1] === -1) return c.cats[modeOf(v.vals)];
    return String(Math.abs(v.vals[v.ask[0]] - v.vals[v.ask[1]]));
  },
  check(v) {
    const doc = vlineEnvelope(v).document;
    const read = doc.series[0].values.map((x) => Number(x.value));
    if (v.level === 3) { let rest = 0; read.forEach((x, i) => { if (i !== v.ask[0]) rest += x; }); return String(sum(v.vals) - rest); }
    if (v.level === 1) return String(read[v.ask[0]]);
    if (v.ask[1] === -1) { let best = 0; for (let i = 1; i < read.length; i++) if (read[i] > read[best]) best = i; return doc.categories[best]; }
    const [p, q] = [read[v.ask[0]], read[v.ask[1]]];
    return String(p > q ? p - q : q - p);
  },
  key: (v) => `${v.level}|${v.vals.join(",")}|${v.ctx}|${v.ask.join(",")}`,
  features: (v): Features => ({ ctx: String(v.ctx) }),
  show(v): Shown {
    const c = VLINE_CTX[v.ctx];
    const intro = v.ctx === 0 ? "The vertical line chart shows the number of pets some families have." : v.ctx === 1 ? "The vertical line chart shows the number of goals scored in some football matches." : "The vertical line chart shows the colours of some cars in a car park.";
    const pic = chartItem(vlineEnvelope(v));
    const name = (i: number) => c.cats[i];
    if (v.level === 1) return { before: [text(intro), pic], ask: `How many ${c.who} ${c.has(name(v.ask[0]))}?`, answer: line(verticalLineChart.answer(v)) };
    if (v.level === 2) {
      if (v.ask[1] === -1) return { before: [text(intro), pic], ask: v.ctx === 2 ? "Write down the mode of the colours." : `Write down the mode of the number of ${v.ctx === 0 ? "pets" : "goals"}.`, answer: line(verticalLineChart.answer(v)) };
      const [hi, lo] = v.vals[v.ask[0]] > v.vals[v.ask[1]] ? v.ask : [v.ask[1], v.ask[0]];
      return { before: [text(intro), pic], ask: `How many more ${c.who} ${c.has(name(hi))} than ${c.has(name(lo))}?`, answer: line(verticalLineChart.answer(v)) };
    }
    const total = sum(v.vals);
    const stem = v.ctx === 0 ? `${total} families were asked.` : v.ctx === 1 ? `${total} matches were played.` : `There are ${total} cars in the car park.`;
    return { before: [text(`${intro} ${stem} The line for ${c.asWord(name(v.ask[0]))} has not been drawn.`), pic], ask: `How many ${c.who} ${c.has(name(v.ask[0]))}?`, answer: line(verticalLineChart.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp7.02-multiplication-law: SP7.02 Know and use the multiplication law of probability (Year 9). Exam parts: NOV 2018
 * 2F Q14b (a six on both throws, 1/6 × 1/6), JUN 2023 2H Q10a / NOV 2022 1H Q10a (a probability estimated from
 * relative frequency, then used for two independent spins), NOV 2017 3F Q26b.
 * Answer, two ways: the probabilities multiplied; and every pair of equally likely outcomes counted.
 */
type MultValues = { level: number; nA: number; kA: number; nB: number; kB: number; ctx: number };
// Level 1: two fair objects (n equally likely outcomes, k of them wanted). Level 2: k out of n trials, used twice.
// Level 3: P(A) = kA tenths, P(B) = kB tenths; ctx 0 both, 1 A and not B.
const OBJECTS: readonly { name: string; n: number; events: [string, number][] }[] = [
  { name: "fair six-sided dice", n: 6, events: [["a 6", 1], ["an even number", 3], ["a number greater than 4", 2], ["a 1 or a 2", 2]] },
  { name: "fair coin", n: 2, events: [["heads", 1]] },
  { name: "fair spinner with 5 equal sections numbered 1 to 5", n: 5, events: [["a 5", 1], ["an odd number", 3], ["a number less than 3", 2]] },
  { name: "fair 4-sided spinner numbered 1 to 4", n: 4, events: [["a 4", 1], ["an even number", 2], ["a number greater than 1", 3]] },
];
export const multiplicationLaw = examFamily<MultValues>({
  id: "sp7.02-multiplication-law",
  version: 1,
  objective: "SP7.02",
  title: "The multiplication law of probability",
  levels: [
    { level: 1, name: "Two fair objects", adds: "Independent events: P(A and B) = P(A) × P(B), such as a dice and a coin." },
    { level: 2, name: "From relative frequency", adds: "Estimate a probability from results, then multiply it by itself for two more independent goes." },
    { level: 3, name: "Decimals", adds: "Decimal probabilities, including P(A and not B) = P(A) × (1 − P(B))." },
  ],
  draw(r, level) {
    if (level === 1) {
      const [i, j] = r.shuffle([0, 1, 2, 3]).slice(0, 2);
      const a = r.pick(OBJECTS[i].events), b = r.pick(OBJECTS[j].events);
      return { level, nA: i, kA: OBJECTS[i].events.indexOf(a), nB: j, kB: OBJECTS[j].events.indexOf(b), ctx: 0 };
    }
    if (level === 2) { const n = r.pick([20, 40, 50, 60, 100]); return { level, nA: n, kA: r.int(2, n / 2), nB: 0, kB: 0, ctx: r.int(0, 2) }; }
    return { level, nA: 10, kA: r.int(1, 9), nB: 10, kB: r.int(1, 9), ctx: r.int(0, 1) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 2 && v.kA % 5 && v.nA === 100) out.push("A count in fives out of 100.");
    if (v.level === 3 && v.kA === v.kB) out.push("Two different probabilities.");
    if (v.level === 1 && OBJECTS[v.nA].name.includes("spinner") && OBJECTS[v.nB].name.includes("spinner")) out.push("Two different kinds of object.");
    return out;
  },
  answer(v) {
    if (v.level === 1) {
      const A = OBJECTS[v.nA], B = OBJECTS[v.nB];
      return `{${A.events[v.kA][1] * B.events[v.kB][1]}/${A.n * B.n}}`;
    }
    if (v.level === 2) return `{${v.kA * v.kA}/${v.nA * v.nA}}`;
    const b = v.ctx === 0 ? v.kB : 10 - v.kB;
    return dec(frac(v.kA * b, 100));
  },
  check(v) {
    // Every pair of equally likely outcomes (first × second), counting the wanted pairs.
    let wanted = 0, all = 0;
    const [nA, kA, nB, kB] = v.level === 1 ? [OBJECTS[v.nA].n, OBJECTS[v.nA].events[v.kA][1], OBJECTS[v.nB].n, OBJECTS[v.nB].events[v.kB][1]] : v.level === 2 ? [v.nA, v.kA, v.nA, v.kA] : [10, v.kA, 10, v.ctx === 0 ? v.kB : 10 - v.kB];
    for (let i = 0; i < nA; i++) for (let j = 0; j < nB; j++) { all++; if (i < kA && j < kB) wanted++; }
    if (v.level === 3) return dec(frac(wanted, all));
    return `{${wanted}/${all}}`;
  },
  key: (v) => `${v.level}|${v.nA}|${v.kA}|${v.nB}|${v.kB}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) {
      const A = OBJECTS[v.nA], B = OBJECTS[v.nB];
      // Each object with its own verb: a dice is thrown, a coin flipped, a spinner spun.
      const verb = (o: { name: string }) => (o.name.includes("spinner") ? "spins" : o.name.includes("coin") ? "flips" : "throws");
      const short = (o: { name: string }) => (o.name.includes("spinner") ? "spinner" : o.name.includes("coin") ? "coin" : "dice");
      return { ask: `Sam ${verb(A)} a ${A.name} and ${verb(B)} a ${B.name}. Work out the probability that Sam gets ${A.events[v.kA][0]} on the ${short(A)} and ${B.events[v.kB][0]} on the ${short(B)}.`, answer: line(multiplicationLaw.answer(v)) };
    }
    if (v.level === 2) {
      const [did, thing, landed, goes, again, both] = [
        ["spun", "a biased spinner", "landed on 5", "spins", "spin", "it lands on 5"],
        ["threw", "a biased dice", "landed on a 6", "throws", "throw", "it lands on a 6"],
        ["dropped", "a drawing pin", "landed point up", "drops", "drop", "it lands point up"],
      ][v.ctx];
      return { ask: `Kai ${did} ${thing} ${v.nA} times. It ${landed} on ${v.kA} of these ${again}s. Kai ${goes} ${thing.replace(/^a /, "the ")} two more times. Work out an estimate for the probability that ${both} both times.`, answer: line(multiplicationLaw.answer(v)) };
    }
    const p = dec(frac(v.kA, 10)), q = dec(frac(v.kB, 10));
    const ask = v.ctx === 0 ? "both A and B happen" : "A happens and B does not happen";
    return { ask: `A and B are independent events. P(A) = ${p} and P(B) = ${q}. Work out the probability that ${ask}.`, answer: line(multiplicationLaw.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp3.01-probability-words: SP3.01 Know and use the vocabulary of probability (Year 8). Exam parts: NOV 2023 2F Q11a/b
 * (the word for a 3, or an odd number, on a fair dice), JUN 2023 3F Q7a/b (evens and certain on a spinner), MOCK SET
 * 07 2F Q9a(i) (the most likely letter on some cards).
 * Answer, two ways: the probability as a fraction compared with 0, a half and 1; and the outcomes listed one by one and
 * counted.
 */
type WordValues = { level: number; ev: number; k: number; counts: number[]; ctx: number };
const PWORDS = ["impossible", "unlikely", "evens", "likely", "certain"] as const;
// Dice events: [words, test]. k is the number in the event.
const DICE_EV: readonly [string, (d: number, k: number) => boolean][] = [
  ["a {k}", (d, k) => d === k],
  ["a number less than {k}", (d, k) => d < k],
  ["a number greater than {k}", (d, k) => d > k],
  ["an odd number", (d) => d % 2 === 1],
  ["an even number", (d) => d % 2 === 0],
];
const COLOURS = ["red", "blue", "green", "yellow"] as const;
// Each word has one most common letter.
const CARD_WORDS = ["PARALLEL", "BANANA", "PEPPER", "SUCCESS", "TOMORROW", "ADDED", "GEOMETRY", "ASSESS", "CHEESE", "EXCELLENT", "BUBBLE", "CANADA", "BALLOT", "PUPPY", "DIVIDED", "INDIVIDUAL", "MAMMAL", "ATTEMPT", "REFEREE", "WOODWORK", "SAUSAGES", "LOLLIPOP", "ALGEBRA"] as const;
const wordFor = (k: number, n: number) => (k === 0 ? 0 : k === n ? 4 : 2 * k === n ? 2 : 2 * k < n ? 1 : 3);
function wordCount(v: WordValues): [number, number] {
  if (v.level === 1) { let c = 0; for (let d = 1; d <= 6; d++) if (DICE_EV[v.ev][1](d, v.k)) c++; return [c, 6]; }
  const n = sum(v.counts);
  return [v.ev < v.counts.length ? v.counts[v.ev] : 0, n];
}
export const probabilityWords = examFamily<WordValues>({
  id: "sp3.01-probability-words",
  version: 1,
  objective: "SP3.01",
  title: "The words of probability",
  starterForm: true,
  levels: [
    { level: 1, name: "A fair dice", adds: "Pick impossible, unlikely, evens, likely or certain for an event on a fair dice." },
    { level: 2, name: "A spinner", adds: "Pick the word for landing on a colour, from how many of the equal sections it has." },
    { level: 3, name: "Most likely", adds: "Letter cards: which letter is most likely to be picked?" },
  ],
  draw(r, level) {
    if (level === 1) {
      // The word first, so the five words come up evenly, then an event with that word.
      const want = r.pick([0, 1, 1, 2, 2, 3, 3, 4]);
      for (let tries = 0; tries < 40; tries++) {
        const ev = r.int(0, DICE_EV.length - 1), k = ev === 0 ? r.pick([1, 2, 3, 4, 5, 6, 7]) : ev < 3 ? r.int(1, 7) : 0;
        let c = 0; for (let d = 1; d <= 6; d++) if (DICE_EV[ev][1](d, k)) c++;
        if (wordFor(c, 6) === want) return { level, ev, k, counts: [], ctx: 0 };
      }
      return null;
    }
    if (level === 2) {
      const n = r.pick([4, 6, 8, 10]);
      const want = r.pick([0, 1, 1, 2, 2, 3, 3, 4]);
      if (want === 0) { const a = r.int(1, n - 1); return { level, ev: 3, k: 0, counts: [a, n - a], ctx: r.int(0, 1) }; }
      if (want === 4) return { level, ev: 0, k: 0, counts: [n], ctx: r.int(0, 1) };
      const k = want === 2 ? n / 2 : want === 1 ? r.int(1, n / 2 - 1) : r.int(n / 2 + 1, n - 1);
      const rest = n - k, a = r.int(rest > 1 ? 1 : rest, rest);
      const counts = [k, a, rest - a].filter((x, i) => i === 0 || x > 0);
      return { level, ev: 0, k: 0, counts, ctx: r.int(0, 1) };
    }
    return { level, ev: r.int(0, CARD_WORDS.length - 1), k: 0, counts: [], ctx: 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 2 && v.counts.length > 3) out.push("At most three colours.");
    return out;
  },
  answer(v) {
    if (v.level === 3) {
      const w = CARD_WORDS[v.ev], tally = new Map<string, number>();
      for (const ch of w) tally.set(ch, (tally.get(ch) ?? 0) + 1);
      return [...tally].sort((a, b) => b[1] - a[1])[0][0];
    }
    const [k, n] = wordCount(v);
    return PWORDS[wordFor(k, n)];
  },
  check(v) {
    if (v.level === 3) {
      // Letters sorted, then the longest run.
      const s = [...CARD_WORDS[v.ev]].sort();
      let best = s[0], run = 0, bestRun = 0;
      for (let i = 0; i < s.length; i++) { run = i > 0 && s[i] === s[i - 1] ? run + 1 : 1; if (run > bestRun) { bestRun = run; best = s[i]; } }
      return best;
    }
    // Outcomes listed one by one: the event as a fraction compared with 0, ½ and 1 by cross-multiplying.
    const outcomes: boolean[] = [];
    if (v.level === 1) for (let d = 1; d <= 6; d++) outcomes.push(DICE_EV[v.ev][1](d, v.k));
    else v.counts.forEach((c, i) => { for (let j = 0; j < c; j++) outcomes.push(i === v.ev); });
    const yes = outcomes.filter(Boolean).length, n = outcomes.length;
    return yes === 0 ? "impossible" : yes === n ? "certain" : yes * 2 === n ? "evens" : yes * 2 < n ? "unlikely" : "likely";
  },
  key: (v) => `${v.level}|${v.ev}|${v.k}|${v.counts.join(",")}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const choose = "Choose from: impossible, unlikely, evens, likely, certain.";
    if (v.level === 1) return { ask: `A fair six-sided dice is thrown once. Which word describes the probability that it lands on ${DICE_EV[v.ev][0].replace("{k}", String(v.k))}? ${choose}`, answer: line(probabilityWords.answer(v)) };
    if (v.level === 2) {
      const n = sum(v.counts);
      const cols = v.counts.map((c, i) => `${c} ${COLOURS[i]}`);
      const list = cols.length === 1 ? `all ${n} are ${COLOURS[0]}` : `${cols.slice(0, -1).join(", ")} and ${cols[cols.length - 1]}`;
      const which = COLOURS[v.ev];
      return { ask: `A fair spinner has ${n} equal sections: ${list}. The spinner is spun once. Which word describes the probability that it lands on ${which}? ${choose}`, answer: line(probabilityWords.answer(v)) };
    }
    const w = CARD_WORDS[v.ev];
    return { ask: `Each letter of the word ${w} is written on a card. The ${w.length} cards are put in a bag and one card is taken at random. Which letter is most likely to be taken?`, answer: line(probabilityWords.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm6.04-prism-volume: GM6.04 Calculate the volume of a right prism (Year 8). Exam parts: NOV 2025 3F Q17 (an L-shaped
 * prism, cross-section area × length), JUN 2018 2F Q26 (a triangular prism), NOV 2021 1F Q25 / 1H Q6 (the triangle's
 * height from the volume).
 * Answer, two ways: the cross-section's area (split into rectangles or half a rectangle) × the length; and the area
 * by the shoelace formula from the section's corners × the length (for the height, heights tried until it fits).
 */
type PrismValues = { level: number; b: number; h: number; l: number; t: number; a: number };
// Level 1/3: right-angled triangle legs b (base) and h (height), length l. Level 2: an L of width b, height h, foot
// thickness t and upright width a, length l. All in cm.
const sectionOf = (v: PrismValues): [number, number][] =>
  v.level === 2 ? [[0, 0], [v.b, 0], [v.b, v.t], [v.a, v.t], [v.a, v.h], [0, v.h]] : [[0, 0], [v.b, 0], [0, v.h]];
const areaOf = (v: PrismValues) => (v.level === 2 ? v.b * v.t + v.a * (v.h - v.t) : (v.b * v.h) / 2);
export const prismVolume = examFamily<PrismValues>({
  id: "gm6.04-prism-volume",
  version: 1,
  objective: "GM6.04",
  title: "Volume of a prism",
  columns: 1,
  levels: [
    { level: 1, name: "A triangular prism", adds: "The area of the right-angled triangle (½ × base × height) × the length." },
    { level: 2, name: "An L-shaped prism", adds: "Split the L into two rectangles for the cross-section's area, then × the length." },
    { level: 3, name: "A missing height", adds: "From the volume and the length, the triangle's area; then its height." },
  ],
  draw(r, level) {
    if (level === 2) { const b = r.int(6, 14), h = r.int(6, 14); return { level, b, h, l: r.int(5, 20), t: r.int(2, Math.floor(h / 2)), a: r.int(2, Math.floor(b / 2)) }; }
    return { level, b: r.int(3, 14), h: r.int(3, 14), l: r.int(5, 25), t: 0, a: 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level !== 2 && (v.b * v.h) % 2) out.push("A whole-number triangle area.");
    if (v.level !== 2 && v.b === v.h) out.push("Two different legs.");
    if (Math.max(v.b, v.h, v.l) > 4 * Math.min(v.b, v.h, v.l)) out.push("Lengths within 4 times each other (a clear drawing).");
    if (v.level === 2 && (v.a === v.t || v.b === v.h)) out.push("An L with different widths.");
    return out;
  },
  answer(v) {
    if (v.level === 3) return `${num(v.h)}${NB}cm`;
    return `${num(areaOf(v) * v.l)}${NB}cm³`;
  },
  check(v) {
    // Shoelace area of the cross-section from its corners.
    const pts = sectionOf(v);
    let twice = 0;
    for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; twice += x1 * y2 - x2 * y1; }
    const vol = (Math.abs(twice) / 2) * v.l;
    if (v.level === 3) { let h = 1; while ((v.b * h * v.l) / 2 < vol - 1e-9) h++; return `${num(h)}${NB}cm`; }
    return `${num(vol)}${NB}cm³`;
  },
  key: (v) => `${v.level}|${v.b}|${v.h}|${v.l}|${v.t}|${v.a}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const k = 40 / Math.max(v.b, v.h, v.l);
    const mm = (x: number) => Math.round(x * k * 100) / 100;
    const section = sectionOf(v).map(([x, y]) => ({ x: mm(x), y: mm(y) }));
    const dim = (id: string, a: string, b: string, t: string, side: "left" | "right") => ({ id, a, b, label: { text: t }, side });
    const dims =
      v.level === 2
        ? [dim("w", "p1", "p2", cm(v.b), "right"), dim("h", "p1", "p6", cm(v.h), "left"), dim("t", "p2", "p3", cm(v.t), "right"), dim("a", "p5", "p6", cm(v.a), "right"), dim("l", "p2", "pb2", cm(v.l), "right")]
        : [dim("w", "p1", "p2", cm(v.b), "right"), dim("h", "p1", "p3", v.level === 3 ? "h cm" : cm(v.h), "left"), dim("l", "p2", "pb2", cm(v.l), "right")];
    const pic = diagram("solids", {
      solids: [{ id: "p", type: "prism", at: { x: 0, y: 0, z: 0 }, section, length: mm(v.l), axis: "z" }],
      dims,
      settings: { view: { type: "oblique", angle: 40, scale: 0.6 }, notToScale: true },
    });
    if (v.level === 3) {
      const vol = areaOf(v) * v.l;
      return { before: [text(`The diagram shows a prism. The cross-section of the prism is a right-angled triangle. The volume of the prism is ${num(vol)}${NB}cm³.`), pic], ask: "Work out the value of *h*.", answer: line(prismVolume.answer(v)) };
    }
    return { before: [text(`The diagram shows a prism. The cross-section of the prism is ${v.level === 1 ? "a right-angled triangle" : "an L-shape"}.`), pic], ask: "Work out the volume of the prism.", answer: line(prismVolume.answer(v)) };
  },
});

export const EXAM6_GEOSTATS = [surfaceArea, addVectors, cfTable, verticalLineChart, multiplicationLaw, probabilityWords, prismVolume] as const;
