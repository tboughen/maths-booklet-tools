/**
 * Exam-first geometry and statistics families, batch 7 (20 Dec 2026; ./exam-helpers.ts): time series, a cone on a
 * hemisphere, naming polygons and rotational symmetry, drawing histograms, surface area of cuboids and cubes, arc
 * length, set notation, conditional probability, the interquartile range of a list, volumes of spheres and cones,
 * the cosine rule and the area of a trapezium. Charts come from the Charts tool, solids from the solids tool and
 * shapes from the Area tool. Probabilities are never simplified (N15); listed answers use a comma and a wide gap (N47).
 */
import { create as createChart, validate as validateChart, type Envelope as ChartEnvelope } from "../../../chart-core/src/index";
import { GROUPED_DEFAULTS, blankTimePoint } from "../../../chart-core/src/shared";
import type { Features } from "../engine/family";
import { decimalOf, examFamily, line, longDivide, NB, num, sum, text, type Item, type Shown } from "./exam-helpers";
import { diagram } from "./gm8-helpers";

const chartItem = (e: ChartEnvelope): Item => ({ type: "diagram", diagram: { tool: "charts", envelope: e } }) as unknown as Item;
const cellOf = (t: string) => ({ text: t, state: "supplied" as const });
const tableItem = (columns: string[], rows: string[][]): Item => ({ type: "table", columns, rows: rows.map((r) => r.map(cellOf)) }) as unknown as Item;
const join = (xs: readonly (number | string)[]) => xs.join(",   ");
const cm = (n: number | string) => `${typeof n === "number" ? num(n) : n}${NB}cm`;
const gcdOf = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcdOf(b, a % b));
/** A value rounded to 3 significant figures. */
const sf3 = (x: number) => (Math.abs(x) >= 100 ? num(Number(x.toPrecision(3))) : x.toPrecision(3)); // 7.00 keeps its zeros
const nearEdge3sf = (x: number) => { const m = x / 10 ** (Math.floor(Math.log10(x)) - 2); return Math.abs((m % 1) - 0.5) < 0.05; };
const oneDp = (x: number) => (Math.round(x * 10) / 10).toFixed(1);
const nearEdge1dp = (x: number) => Math.abs(((x * 10) % 1) - 0.5) < 0.05;
const piFraction = (n: number, d: number) => { const g = gcdOf(n, d); const a = n / g, b = d / g; return b === 1 ? `${a === 1 ? "" : a}π` : `{${a}/${b}}π`; };
/** Simpson's rule on [a, b] with one panel: exact for polynomials up to cubics (the solids' slice areas). */
const simpson = (f: (x: number) => number, a: number, b: number) => ((b - a) / 6) * (f(a) + 4 * f((a + b) / 2) + f(b));
const frac = (n: number, d: number) => `{${n}/${d}}`;

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp8.02-time-series: SP8.02 Interpret graphs of time series (Year 10). Exam parts: MOCK SET 04 3F Q7a (a monthly gas
 * graph: count the months below 20 units), NOV 2017 2F Q8b (the trend of a time series graph), JUN 2019 3F Q27.
 * Answer, two ways: from the values the graph was drawn from; and the values read back from the chart's own points.
 */
type TsValues = { level: number; ctx: number; vals: number[]; m: number };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"] as const;
// [axis title, the graph's subject, the question's thing, the month of the peak]
const TS_CTX: readonly [string, string, string, number][] = [
  ["Gas used (units)", "the number of units of gas a family used each month last year", "units of gas did the family use", 0],
  ["Number of weddings", "the number of weddings held in a town each month last year", "weddings were held in the town", 5],
  ["Rainfall (mm)", "the rainfall, in mm, in a town each month last year", "mm of rain fell", 10],
];
function tsEnvelope(v: TsValues): ChartEnvelope {
  const e = createChart();
  e.document.kind = "timeseries";
  (e.document as unknown as { timeseries: unknown }).timeseries = {
    points: v.vals.map((value, i) => ({ ...blankTimePoint(), label: MONTHS[i], value: String(value) })),
    slotMm: 10,
    xTitle: "Month",
    yAxis: { min: "0", max: "60", step: "10", stepMm: 10, title: TS_CTX[v.ctx][0] },
    yBreak: false,
    join: "straight",
    bridge: false,
    second: false,
    names: ["", ""],
  };
  return validateChart(e);
}
/** m > 0: months below m; m < 0: months above −m. */
const countMonths = (vals: number[], m: number) => vals.filter((x) => (m > 0 ? x < m : x > -m)).length;
/** Level 2's "how many more" question: m = 100 + 12 × first month + second month. */
const pairOf = (m: number): [number, number] => [Math.floor((m - 100) / 12), (m - 100) % 12];
const tsRead = (v: TsValues) => ((tsEnvelope(v).document as unknown as { timeseries: { points: { value: string }[] } }).timeseries.points.map((p) => Number(p.value)));
export const timeSeries = examFamily<TsValues>({
  id: "sp8.02-time-series",
  version: 1,
  objective: "SP8.02",
  title: "Time series graphs",
  columns: 1,
  levels: [
    { level: 1, name: "Read a value", adds: "Read one month's value from the time series graph." },
    { level: 2, name: "Count or compare", adds: "In how many months was the value less than (or more than) 20? Or how many more in one month than another?" },
    { level: 3, name: "The biggest increase", adds: "Between which two months did the value go up the most? The steepest line going up." },
  ],
  draw(r, level) {
    const ctx = r.int(0, TS_CTX.length - 1), peak = TS_CTX[ctx][3], mid = r.int(18, 40), amp = r.int(8, 22);
    const vals = MONTHS.map((_, i) => {
      const raw = mid + amp * Math.cos((2 * Math.PI * (i - peak)) / 12) + r.int(-5, 5);
      return Math.max(2, Math.min(58, 2 * Math.round(raw / 2)));
    });
    if (level === 2 && r.chance(0.5)) { const i = r.int(0, 11), j = r.int(0, 11); return { level, ctx, vals, m: 100 + 12 * i + j }; }
    return { level, ctx, vals, m: level === 1 ? r.int(0, 11) : level === 2 ? r.pick([-1, 1]) * r.pick([10, 20, 30, 40, 50]) : 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 2 && v.m >= 100) {
      const [i, j] = pairOf(v.m);
      if (v.vals[i] - v.vals[j] < 6) out.push("The first month at least 6 more than the second.");
    } else if (v.level === 2) {
      const n = countMonths(v.vals, v.m);
      if (n < 2 || n > 9) out.push("Two to nine months to count.");
      if (v.vals.some((x) => Math.abs(x - Math.abs(v.m)) <= 2)) out.push("No value within 2 of the line (a clear reading).");
    }
    if (v.level === 3) {
      const ups = v.vals.slice(1).map((x, i) => x - v.vals[i]).sort((a, b) => b - a);
      if (ups[0] < ups[1] + 4) out.push("One clear biggest increase.");
    }
    return out;
  },
  answer(v) {
    if (v.level === 1) return String(v.vals[v.m]);
    if (v.level === 2 && v.m >= 100) { const [i, j] = pairOf(v.m); return String(v.vals[i] - v.vals[j]); }
    if (v.level === 2) return String(countMonths(v.vals, v.m));
    const ups = v.vals.slice(1).map((x, i) => x - v.vals[i]), i = ups.indexOf(Math.max(...ups));
    return `${MONTH_NAMES[i]} and ${MONTH_NAMES[i + 1]}`;
  },
  check(v) {
    const vals = tsRead(v);
    if (v.level === 1) return String(vals[v.m]);
    if (v.level === 2 && v.m >= 100) { const i = Math.floor((v.m - 100) / 12), j = (v.m - 100) % 12; return String(vals[i] - vals[j]); }
    if (v.level === 2) { let n = 0; for (const x of vals) if (v.m > 0 ? x < v.m : x > -v.m) n++; return String(n); }
    let best = 0;
    for (let i = 1; i < 11; i++) if (vals[i + 1] - vals[i] > vals[best + 1] - vals[best]) best = i;
    return `${MONTH_NAMES[best]} and ${MONTH_NAMES[best + 1]}`;
  },
  key: (v) => `${v.level}|${v.ctx}|${v.vals.join(",")}|${v.m}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const before = [text(`The time series graph shows ${TS_CTX[v.ctx][1]}.`), chartItem(tsEnvelope(v))];
    const thing = TS_CTX[v.ctx][2];
    if (v.level === 1) return { before, ask: `How many ${thing} in ${MONTH_NAMES[v.m]}?`, answer: line(timeSeries.answer(v)) };
    if (v.level === 2 && v.m >= 100) {
      const [i, j] = pairOf(v.m);
      const more = v.ctx === 0 ? "units of gas did the family use" : v.ctx === 1 ? "weddings were held in the town" : "mm of rain fell";
      return { before, ask: `How many more ${more} in ${MONTH_NAMES[i]} than in ${MONTH_NAMES[j]}?`, answer: line(timeSeries.answer(v)) };
    }
    if (v.level === 2) {
      const t = Math.abs(v.m), less = v.m > 0;
      const what = v.ctx === 0 ? `did the family use ${less ? "less" : "more"} than ${t} units of gas` : v.ctx === 1 ? `were ${less ? "fewer" : "more"} than ${t} weddings held in the town` : `did ${less ? "less" : "more"} than ${t}${NB}mm of rain fall`;
      return { before, ask: `In how many months ${what}?`, answer: line(timeSeries.answer(v)) };
    }
    return { before, ask: "Between which two months was the biggest increase?", answer: line(timeSeries.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm14.05-composite-solid: GM14.05 Find the volume of a composite solid (Year 10). Exam parts: JUN 2019 1H Q15 (a cone
 * on a hemisphere, the volume in terms of π), JUN 2022 2H Q17a (the cone's height from a total volume of 120π), MOCK
 * SET 04 3H Q19.
 * Answer, two ways: the two formulas added; and Simpson's rule on the slice areas down the axis (exact here, since
 * every slice area is a quadratic).
 */
type CompValues = { level: number; r: number; h: number };
const compThirds = (v: CompValues) => 2 * v.r ** 3 + v.r * v.r * v.h; // volume = (this / 3) π
function compVolumeOverPi(v: CompValues): number {
  const hemi = simpson((y) => v.r * v.r - y * y, -v.r, 0);
  const cone = simpson((y) => (v.r * (1 - y / v.h)) ** 2, 0, v.h);
  return hemi + cone;
}
export const compositeSolid = examFamily<CompValues>({
  id: "gm14.05-composite-solid",
  version: 1,
  objective: "GM14.05",
  title: "Volume of a composite solid",
  columns: 1,
  levels: [
    { level: 1, name: "In terms of π", adds: "Cone {1/3}πr²h plus hemisphere {2/3}πr³, the total in terms of π." },
    { level: 2, name: "From the diameter", adds: "Halve the diameter first; give the volume to 3 significant figures." },
    { level: 3, name: "Find the height", adds: "Total volume 120π: take away the hemisphere, then solve for the cone's height." },
  ],
  draw(r, level) {
    return { level, r: r.int(2, 9), h: r.int(3, 15) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.h <= v.r) out.push("The cone taller than the radius.");
    if (v.level !== 2 && compThirds(v) % 3 !== 0) out.push("A whole number of π (or a tidy fraction) for the total.");
    if (v.level === 2 && nearEdge3sf((compThirds(v) / 3) * Math.PI)) out.push("Not near a rounding edge.");
    if (compThirds(v) / 3 > 2000) out.push("A moderate volume.");
    return out;
  },
  answer(v) {
    if (v.level === 3) return cm(v.h);
    if (v.level === 1) return `${piFraction(compThirds(v), 3)}${NB}cm³`;
    return `${sf3((compThirds(v) / 3) * Math.PI)}${NB}cm³`;
  },
  check(v) {
    const vp = compVolumeOverPi(v);
    if (v.level === 3) {
      // Solve (2r³ + r²h)/3 = total for h, from the total read as a whole number of π.
      const total = Math.round(vp * 3) / 3;
      return cm(Math.round(((3 * total - 2 * v.r ** 3) / (v.r * v.r)) * 1000) / 1000);
    }
    if (v.level === 1) return `${piFraction(Math.round(vp * 3), 3)}${NB}cm³`;
    return `${sf3(vp * Math.PI)}${NB}cm³`;
  },
  key: (v) => `${v.level}|${v.r}|${v.h}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const R = 22, H = Math.round(Math.min(66, Math.max(26, (R * v.h) / v.r)) * 100) / 100;
    const across = v.level === 2;
    const pic = diagram("solids", {
      solids: [
        { id: "k", type: "cone", at: { x: 0, y: 0, z: 0 }, r: R, h: H, top: 0, axis: "y" },
        { id: "h", type: "hemisphere", at: { x: 0, y: 0, z: 0 }, r: R, flat: "up" },
      ],
      points: [
        { id: "l", place: { type: "rim", solid: "k", end: "base", deg: 180 }, show: "none" },
        { id: "e", place: { type: "rim", solid: "k", end: "base", deg: 0 }, show: "none" },
        { id: "s", place: { type: "at", x: R, y: H, z: 0 }, show: "none" },
      ],
      lines: across ? [] : [{ id: "rad", a: "ko", b: "e", style: "solid" }],
      dims: [
        across ? { id: "d", a: "l", b: "e", label: { text: cm(2 * v.r) }, side: "left", kind: "arrow" } : { id: "rr", a: "ko", b: "e", label: { text: cm(v.r) }, side: "left", kind: "arrow" },
        ...(v.level === 3 ? [] : [{ id: "ht", a: "e", b: "s", label: { text: cm(v.h) }, side: "right", kind: "arrow", offset: 8, gap: true }]),
      ],
      settings: { view: { type: "turned", turn: 0, tilt: 10 }, notToScale: true },
    });
    const formulas = [text("Volume of a cone = {1/3}π*r*²*h*"), text("Volume of a sphere = {4/3}π*r*³")];
    const size = across ? `The diameter of the hemisphere is ${cm(2 * v.r)}` : `The radius of the hemisphere is ${cm(v.r)}`;
    if (v.level === 3) {
      return {
        before: [text(`The diagram shows a solid made from a cone on top of a hemisphere. The cone and the hemisphere both have radius ${cm(v.r)}. The volume of the solid is ${piFraction(compThirds(v), 3)}${NB}cm³.`), pic, ...formulas],
        ask: "Work out the height of the cone.",
        answer: line(compositeSolid.answer(v)),
      };
    }
    return {
      before: [text(`The diagram shows a solid made from a cone on top of a hemisphere. ${size}. The cone has the same radius as the hemisphere and a height of ${cm(v.h)}.`), pic, ...formulas],
      ask: `Work out the volume of the solid. ${v.level === 1 ? "Give your answer in terms of π." : "Give your answer correct to 3 significant figures."}`,
      answer: line(compositeSolid.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm3.04-polygon-symmetry: GM3.04 Identify rotational symmetry in polygons and name polygons (Year 8). Exam parts:
 * MOCK SET 07 2F Q5 (name an eight-sided polygon), JUN 2022 2F Q7a (hexagon), JUN 2022 3F Q6 (rotational symmetry of
 * order 2, no lines of symmetry).
 * Answer, two ways: the name or order looked up; and the shape's corners rotated about their centre, counting the
 * turns that land the corners on themselves (names from a list of Greek counting words).
 */
type PolyValues = { level: number; n: number; shape: number };
const POLY_NAMES = ["", "", "", "triangle", "quadrilateral", "pentagon", "hexagon", "heptagon", "octagon", "nonagon", "decagon"] as const;
const GREEK: Record<number, string> = { 5: "pent", 6: "hex", 7: "hept", 8: "oct", 9: "non", 10: "dec" };
const regular = (n: number): [number, number][] => Array.from({ length: n }, (_, i) => [Math.cos((2 * Math.PI * i) / n), Math.sin((2 * Math.PI * i) / n)]);
// [name, corners, order]
const SYM_SHAPES: readonly [string, [number, number][], number][] = [
  ["square", [[1, 1], [-1, 1], [-1, -1], [1, -1]], 4],
  ["rectangle", [[2, 1], [-2, 1], [-2, -1], [2, -1]], 2],
  ["parallelogram", [[0, 0], [3, 0], [4, 1], [1, 1]], 2],
  ["rhombus", [[0, 1], [2, 0], [0, -1], [-2, 0]], 2],
  ["kite", [[0, 2], [1, 0], [0, -3], [-1, 0]], 1],
  ["isosceles trapezium", [[-2, 0], [2, 0], [1, 1], [-1, 1]], 1],
  ["equilateral triangle", regular(3), 3],
  ["regular pentagon", regular(5), 5],
  ["regular hexagon", regular(6), 6],
  ["regular octagon", regular(8), 8],
];
function turnsOnto(corners: [number, number][]): number {
  const cx = sum(corners.map((c) => c[0])) / corners.length, cy = sum(corners.map((c) => c[1])) / corners.length;
  let order = 1;
  for (let k = 2; k <= 12; k++) {
    const t = (2 * Math.PI) / k;
    const ok = corners.every(([x, y]) => {
      const X = cx + (x - cx) * Math.cos(t) - (y - cy) * Math.sin(t), Y = cy + (x - cx) * Math.sin(t) + (y - cy) * Math.cos(t);
      return corners.some(([p, q]) => Math.abs(p - X) < 1e-9 && Math.abs(q - Y) < 1e-9);
    });
    if (ok) order = k;
  }
  return order;
}
export const polygonSymmetry = examFamily<PolyValues>({
  id: "gm3.04-polygon-symmetry",
  version: 1,
  objective: "GM3.04",
  title: "Naming polygons and rotational symmetry",
  starterForm: true,
  levels: [
    { level: 1, name: "Name the polygon", adds: "5 sides pentagon, 6 hexagon, 7 heptagon, 8 octagon, 9 nonagon, 10 decagon." },
    { level: 2, name: "Order of rotational symmetry", adds: "How many times the shape fits onto itself in one full turn: a rectangle 2, a kite 1." },
    { level: 3, name: "From the order", adds: "A regular polygon with rotational symmetry of order 8 has 8 sides: an octagon." },
  ],
  draw(r, level) {
    if (level === 2) return { level, n: 0, shape: r.int(0, SYM_SHAPES.length - 1) };
    return { level, n: r.int(5, 10), shape: 0 };
  },
  problems: () => [],
  answer: (v) => (v.level === 2 ? String(SYM_SHAPES[v.shape][2]) : POLY_NAMES[v.n]),
  check: (v) => (v.level === 2 ? String(turnsOnto(SYM_SHAPES[v.shape][1])) : `${GREEK[turnsOnto(regular(v.n))]}agon`),
  key: (v) => `${v.level}|${v.n}|${v.shape}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) return { ask: `A polygon has ${v.n} sides. Write down the mathematical name of this polygon.`, answer: line(polygonSymmetry.answer(v)) };
    if (v.level === 2) return { ask: `Write down the order of rotational symmetry of ${/^[aeiou]/.test(SYM_SHAPES[v.shape][0]) ? "an" : "a"} ${SYM_SHAPES[v.shape][0]}.`, answer: line(polygonSymmetry.answer(v)) };
    return { ask: `A regular polygon has rotational symmetry of order ${v.n}. Write down the mathematical name of this polygon.`, answer: line(polygonSymmetry.answer(v), "", "Regular") };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp11.02-histogram-draw: SP11.02 Construct histograms for grouped data with unequal class intervals (Year 11). Exam
 * parts: NOV 2017 2H Q17a, NOV 2018 3H Q17a, JUN 2022 3H Q17a, JUN 2024 1H Q13a (frequency densities from a grouped
 * table, then the histogram).
 * Answer, two ways: frequency ÷ class width; and long division by hand in hundredths.
 */
type HdValues = { level: number; edges: number[]; freq: number[]; ctx: number };
// [variable name for the table and axis, letter, subject]
const HD_CTX: readonly [string, string, string][] = [
  ["Time (*t* minutes)", "t", "the times, in minutes, that some people waited at a doctor's surgery"],
  ["Height (*h* cm)", "h", "the heights, in cm, of some plants"],
  ["Age (*a* years)", "a", "the ages, in years, of some people living in a village"],
];
/** The density axis step: every density must sit on a 2 mm line (a fifth of a 10 mm step). */
const onLine = (x: number, step: number) => Math.abs(Math.round((x * 5) / step) - (x * 5) / step) < 1e-9;
const hdStep = (fd: number[]) => { const top = Math.max(...fd); return [0.2, 0.5, 1, 2].find((s) => top <= s * 10 && fd.every((x) => onLine(x, s))) ?? 2; };
/** The x axis: 10 units per 20 mm up to 60, else 25 per 20 mm, so every class edge (a multiple of 5) is on a 2 mm line. */
const hdXStep = (xmax: number) => (xmax <= 60 ? 10 : 25);
const HD_MAX = [60, 120, 90] as const;
const fdText = (f: number, w: number) => decimalOf(Math.round((f * 100) / w), 2);
function hdEnvelope(v: HdValues): ChartEnvelope {
  const e = createChart();
  e.document.kind = "histogram";
  const fd = v.freq.map((f, i) => f / (v.edges[i + 1] - v.edges[i]));
  const top = Math.max(...fd), step = hdStep(fd);
  const xmax = v.edges[v.edges.length - 1], xstep = hdXStep(xmax);
  e.document.grouped = {
    ...structuredClone(GROUPED_DEFAULTS),
    variable: HD_CTX[v.ctx][1],
    xAxis: { min: "0", max: String(Math.ceil(xmax / xstep) * xstep), step: String(xstep), stepMm: 20, title: HD_CTX[v.ctx][0].replace(/\*/g, "") },
    table: "none",
    histogram: { yAxis: { min: "0", max: String(Math.round((Math.ceil(top / step) * step + step) * 10) / 10), step: String(step), stepMm: 10, title: "Frequency density" }, fill: "grey" },
    classes: v.freq.map((f, i) => ({ lower: String(v.edges[i]), upper: String(v.edges[i + 1]), frequency: String(f), table: "show" as const, graph: "hidden" as const, frequency2: "", graph2: "show" as const })),
  };
  return validateChart(e);
}
export const histogramDraw = examFamily<HdValues>({
  id: "sp11.02-histogram-draw",
  version: 1,
  objective: "SP11.02",
  title: "Drawing a histogram",
  columns: 1,
  levels: [
    { level: 1, name: "Whole-number densities", adds: "Frequency density = frequency ÷ class width; here every density is a whole number." },
    { level: 2, name: "Decimal densities", adds: "Densities such as 1.6 or 0.5: divide carefully, then plot each bar's height." },
    { level: 3, name: "Five classes", adds: "Five classes with widths such as 5, 15 and 30: a density for every class." },
  ],
  draw(r, level) {
    const n = level === 3 ? 5 : 4;
    const widths = Array.from({ length: n }, () => r.pick(level === 1 ? [10, 10, 20] : level === 2 ? [5, 10, 10, 20] : [5, 10, 15, 20, 30]));
    const start = r.pick([0, 0, 10, 20]);
    const edges = widths.reduce((acc, w) => [...acc, acc[acc.length - 1] + w], [start]);
    const per = level === 1 ? [1, 2, 3, 4] : [0.2, 0.4, 0.5, 0.6, 0.8, 1.2, 1.4, 1.5, 1.6, 1.8, 2.4];
    return { level, edges, freq: widths.map((w) => Math.round(w * r.pick(per))), ctx: r.int(0, HD_CTX.length - 1) };
  },
  problems(v) {
    const out: string[] = [];
    const ws = v.edges.slice(1).map((e, i) => e - v.edges[i]);
    if (new Set(ws).size < 2) out.push("Unequal class widths.");
    if (v.freq.some((f, i) => f < 1 || (f * 100) % ws[i] !== 0)) out.push("Whole frequencies and densities with at most 2 decimal places.");
    if (v.level > 1 && v.freq.every((f, i) => f % ws[i] === 0)) out.push("At least one decimal density.");
    if (new Set(v.freq.map((f, i) => f / ws[i])).size < 3) out.push("At least three different densities.");
    if (v.edges[v.edges.length - 1] > HD_MAX[v.ctx]) out.push("A believable top class (waits to 60 minutes, heights to 120 cm, ages to 90).");
    const mmPer = 20 / hdXStep(v.edges[v.edges.length - 1]);
    if (v.edges.some((e) => Math.abs((e * mmPer) / 2 - Math.round((e * mmPer) / 2)) > 1e-9)) out.push("Every class edge on a 2 mm line.");
    const fd = v.freq.map((f, i) => f / ws[i]);
    if (!fd.every((x) => onLine(x, hdStep(fd)))) out.push("Every density on a 2 mm line of the axis.");
    return out;
  },
  answer: (v) => join(v.freq.map((f, i) => fdText(f, v.edges[i + 1] - v.edges[i]))),
  check(v) {
    return join(v.freq.map((f, i) => { const { q } = longDivide(f * 100, v.edges[i + 1] - v.edges[i]); return decimalOf(q, 2); }));
  },
  key: (v) => `${v.level}|${v.edges.join(",")}|${v.freq.join(",")}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const [head, x, about] = HD_CTX[v.ctx];
    const rows = v.freq.map((f, i) => [`${v.edges[i]} < *${x}* ≤ ${v.edges[i + 1]}`, String(f)]);
    return {
      before: [text(`The table gives information about ${about}.`), tableItem([head, "Frequency"], rows), chartItem(hdEnvelope(v))],
      ask: "Work out the frequency density of each class, in the order of the table. Then draw a histogram for the information in the table.",
      answer: line(histogramDraw.answer(v), "", "Frequency densities:"),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm3.11-cuboid-surface: GM3.11 Find the surface area of cuboids, including cubes (Year 8). Exam parts: JUN 2017 3F
 * Q12b(ii) (the surface area of a cuboid), MOCK SET 07 1F Q23 / 1H Q3 (a cube's edge from its volume, then its total
 * surface area), JUN 2023 1F Q22 (back from a total surface area of 150 cm²).
 * Answer, two ways: 2(ab + bc + ca) or 6a²; and the six faces listed and added, with the cube's edge found by trying
 * whole numbers.
 */
type CubValues = { level: number; a: number; b: number; c: number };
export const cuboidSurface = examFamily<CubValues>({
  id: "gm3.11-cuboid-surface",
  version: 1,
  objective: "GM3.11",
  title: "Surface area of cuboids and cubes",
  starterForm: true,
  levels: [
    { level: 1, name: "A cuboid", adds: "Three pairs of faces: 2 × (length × width + width × height + length × height)." },
    { level: 2, name: "A cube from its volume", adds: "Volume 64 cm³: the edge is the cube root of 64, 4 cm, so the surface area is 6 × 4² = 96 cm²." },
    { level: 3, name: "A cube from its surface area", adds: "Surface area 150 cm²: one face is 25 cm², the edge 5 cm, the volume 125 cm³." },
  ],
  draw(r, level) {
    if (level === 1) return { level, a: r.int(3, 15), b: r.int(2, 10), c: r.int(1, 9) };
    const a = r.int(2, 15);
    return { level, a, b: a, c: a };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 1 && (v.a === v.b || v.b === v.c || v.a === v.c)) out.push("Three different lengths.");
    if (v.level === 1 && v.a <= v.b) out.push("Length longer than width.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return `${num(2 * (v.a * v.b + v.b * v.c + v.a * v.c))}${NB}cm²`;
    if (v.level === 2) return `${num(6 * v.a * v.a)}${NB}cm²`;
    return `${num(v.a ** 3)}${NB}cm³`;
  },
  check(v) {
    if (v.level === 1) return `${num(sum([v.a * v.b, v.a * v.b, v.b * v.c, v.b * v.c, v.a * v.c, v.a * v.c]))}${NB}cm²`;
    const given = v.level === 2 ? v.a * v.a * v.a : 6 * v.a * v.a;
    let e = 1;
    while ((v.level === 2 ? e * e * e : 6 * e * e) < given) e++;
    return v.level === 2 ? `${num(sum([1, 2, 3, 4, 5, 6].map(() => e * e)))}${NB}cm²` : `${num(e * e * e)}${NB}cm³`;
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.c}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) return { ask: `A cuboid is ${cm(v.a)} long, ${cm(v.b)} wide and ${cm(v.c)} high. Work out the total surface area of the cuboid.`, answer: line(cuboidSurface.answer(v)) };
    if (v.level === 2) return { ask: `A cube has a volume of ${num(v.a ** 3)}${NB}cm³. Work out the total surface area of the cube.`, answer: line(cuboidSurface.answer(v)) };
    return { ask: `A cube has a total surface area of ${num(6 * v.a * v.a)}${NB}cm². Work out the volume of the cube.`, answer: line(cuboidSurface.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm10.02-arc-length: GM10.02 Calculate the arc length of a sector, including exactly with multiples of π (Year 9).
 * Exam parts: MOCK SET 06 1H Q19 (exact arc lengths in terms of π), MOCK SET 05 3H Q14a, JUN 2017 3H Q18 (an arc
 * length to a given accuracy).
 * Answer, two ways: angle/360 × 2πr; and radius × the angle in radians (exact: angle × r / 180 lots of π, cancelled
 * by trying every common divisor).
 */
type ArcValues = { level: number; r: number; angle: number };
const arcLen = (v: ArcValues) => (v.angle / 360) * 2 * Math.PI * v.r;
export const arcLength = examFamily<ArcValues>({
  id: "gm10.02-arc-length",
  version: 1,
  objective: "GM10.02",
  title: "Arc length",
  levels: [
    { level: 1, name: "Arc length", adds: "Arc = angle/360 × 2πr, to 1 decimal place." },
    { level: 2, name: "In terms of π", adds: "120° of radius 9: 120/360 × 18π = 6π." },
    { level: 3, name: "Perimeter of a sector", adds: "Perimeter = arc length + two radii." },
  ],
  draw(r, level) {
    return { level, r: r.int(3, 15), angle: r.pick(level === 2 ? [30, 40, 45, 60, 72, 80, 90, 120, 135, 150, 210, 240, 270, 300] : [35, 40, 50, 65, 70, 75, 80, 100, 110, 115, 130, 140, 160, 200, 250, 290, 310]) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level !== 2 && nearEdge1dp(arcLen(v) + (v.level === 3 ? 2 * v.r : 0))) out.push("Not near a rounding edge.");
    return out;
  },
  answer(v) {
    if (v.level === 2) return `${piFraction(v.angle * v.r, 180)}${NB}cm`;
    return cm(oneDp(arcLen(v) + (v.level === 3 ? 2 * v.r : 0)));
  },
  check(v) {
    const rad = (v.angle * Math.PI) / 180;
    if (v.level === 2) {
      let n = v.angle * v.r, d = 180;
      for (let k = Math.min(n, d); k > 1; k--) if (n % k === 0 && d % k === 0) { n /= k; d /= k; }
      return `${d === 1 ? (n === 1 ? "" : String(n)) : `{${n}/${d}}`}π${NB}cm`;
    }
    return cm(oneDp(v.r * rad + (v.level === 3 ? v.r + v.r : 0)));
  },
  key: (v) => `${v.level}|${v.r}|${v.angle}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const pic = diagram("area", { shape: { type: "circle", part: "sector", radiusMm: 30, angleDeg: v.angle }, labels: [{ id: "r", text: cm(v.r) }, { id: "angle", text: `${v.angle}°` }], settings: { notToScale: true } });
    const intro = `The diagram shows a sector of a circle of radius ${cm(v.r)}. The angle of the sector is ${v.angle}°.`;
    if (v.level === 3) return { before: [pic], ask: `${intro} Work out the perimeter of the sector. Give your answer correct to 1 decimal place.`, answer: line(arcLength.answer(v)) };
    return { before: [pic], ask: `${intro} Work out the arc length of the sector. ${v.level === 1 ? "Give your answer correct to 1 decimal place." : "Give your answer in terms of π."}`, answer: line(arcLength.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp5.04-set-notation: SP5.04 Understand intersections and unions of sets, in notation and Venn (Year 9). Exam parts:
 * JUN 2018 1F Q18a/b (the members of a union and an intersection from set notation), MOCK SET 04 2H Q2a(ii)/(iii)
 * (X ∩ Y and X ∪ Z).
 * Answer, two ways: each number tested against the two rules; and the sets built separately (counting on in steps,
 * trial division, squaring) and combined as lists.
 */
type SetValues = { level: number; n: number; a: number; b: number; op: number };
// [name, test, the set built another way, up to n]
const SET_RULES: readonly [string, (x: number) => boolean, (n: number) => number[]][] = [
  ["even numbers", (x) => x % 2 === 0, (n) => { const o: number[] = []; for (let x = 2; x <= n; x += 2) o.push(x); return o; }],
  ["odd numbers", (x) => x % 2 === 1, (n) => { const o: number[] = []; for (let x = 1; x <= n; x += 2) o.push(x); return o; }],
  ["multiples of 3", (x) => x % 3 === 0, (n) => { const o: number[] = []; for (let x = 3; x <= n; x += 3) o.push(x); return o; }],
  ["multiples of 4", (x) => x % 4 === 0, (n) => { const o: number[] = []; for (let x = 4; x <= n; x += 4) o.push(x); return o; }],
  ["multiples of 5", (x) => x % 5 === 0, (n) => { const o: number[] = []; for (let x = 5; x <= n; x += 5) o.push(x); return o; }],
  ["factors of 24", (x) => 24 % x === 0, (n) => [1, 2, 3, 4, 6, 8, 12, 24].filter((x) => x <= n)],
  ["factors of 36", (x) => 36 % x === 0, (n) => [1, 2, 3, 4, 6, 9, 12, 18, 36].filter((x) => x <= n)],
  ["square numbers", (x) => Number.isInteger(Math.sqrt(x)), (n) => { const o: number[] = []; for (let k = 1; k * k <= n; k++) o.push(k * k); return o; }],
  ["prime numbers", (x) => { if (x < 2) return false; for (let d = 2; d * d <= x; d++) if (x % d === 0) return false; return true; }, (n) => {
    const keep = Array.from({ length: n + 1 }, (_, i) => i >= 2);
    for (let p = 2; p * p <= n; p++) if (keep[p]) for (let m = p * p; m <= n; m += p) keep[m] = false;
    return keep.flatMap((k, i) => (k ? [i] : []));
  }],
];
// 0 A ∩ B, 1 A ∪ B, 2 A′, 3 A ∩ B′, 4 (A ∪ B)′
const SET_OPS = ["*A* ∩ *B*", "*A* ∪ *B*", "*A*′", "*A* ∩ *B*′", "(*A* ∪ *B*)′"] as const;
const inOp = (op: number, a: boolean, b: boolean) => [a && b, a || b, !a, a && !b, !(a || b)][op];
const setMembers = (v: SetValues) => Array.from({ length: v.n }, (_, i) => i + 1).filter((x) => inOp(v.op, SET_RULES[v.a][1](x), SET_RULES[v.b][1](x)));
export const setNotation = examFamily<SetValues>({
  id: "sp5.04-set-notation",
  version: 1,
  objective: "SP5.04",
  title: "Set notation",
  levels: [
    { level: 1, name: "Intersection", adds: "A ∩ B: the members in both A and B." },
    { level: 2, name: "Union", adds: "A ∪ B: the members in A or B or both, each written once." },
    { level: 3, name: "Complements", adds: "A′ is everything in ξ not in A; also A ∩ B′ and (A ∪ B)′." },
  ],
  draw(r, level) {
    return { level, n: r.int(12, 20), a: r.int(0, SET_RULES.length - 1), b: r.int(0, SET_RULES.length - 1), op: level === 1 ? 0 : level === 2 ? 1 : r.int(2, 4) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.a === v.b) out.push("Two different sets.");
    const k = setMembers(v).length;
    if (k < 2 || k > 9) out.push("Two to nine members in the answer.");
    const A = SET_RULES[v.a][2](v.n), B = SET_RULES[v.b][2](v.n);
    if (A.every((x) => B.includes(x)) || B.every((x) => A.includes(x))) out.push("Neither set inside the other.");
    if (v.op >= 3 && !A.some((x) => B.includes(x))) out.push("A and B share a member (so B matters).");
    return out;
  },
  answer: (v) => join(setMembers(v)),
  check(v) {
    const A = SET_RULES[v.a][2](v.n), B = SET_RULES[v.b][2](v.n), all = Array.from({ length: v.n }, (_, i) => i + 1);
    const lists = [A.filter((x) => B.includes(x)), [...A, ...B.filter((x) => !A.includes(x))].sort((p, q) => p - q), all.filter((x) => !A.includes(x)), A.filter((x) => !B.includes(x)), all.filter((x) => !A.includes(x) && !B.includes(x))];
    return join(lists[v.op]);
  },
  key: (v) => `${v.level}|${v.n}|${v.a}|${v.op === 2 ? "" : v.b}|${v.op}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    return {
      before: [text(`ξ = {whole numbers from 1 to ${v.n}}`), text(`*A* = {${SET_RULES[v.a][0]}}`), ...(v.op === 2 ? [] : [text(`*B* = {${SET_RULES[v.b][0]}}`)])],
      ask: `List the members of the set ${SET_OPS[v.op]}.`,
      answer: line(setNotation.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp9.08-conditional: SP9.08 Calculate conditional probabilities using different representations (Year 10). Exam
 * parts: JUN 2018 2H Q8 (a two-way table, the probability among the females only), JUN 2022 2H Q16b (B given A from a
 * Venn diagram), MOCK SET 07 2H Q16, JUN 2025 3H Q18b ("given that the person likes coffee").
 * Answer, two ways: the cell over its row (or set) total; and the same totals found from the grand total by taking
 * away the other parts. Never simplified (N15).
 */
type CondValues = { level: number; ctx: number; f: number[]; ask: number };
// Two-way tables: [row names, column names, people, the given row's words, column words]
const TW_CTX: readonly [[string, string], [string, string, string], string][] = [
  [["Boys", "Girls"], ["Football", "Netball", "Swimming"], "students chose their favourite sport"],
  [["Year 10", "Year 11"], ["Bus", "Car", "Walk"], "students travel to school"],
  [["Adults", "Children"], ["Comedy", "Action", "Cartoon"], "people chose a film to watch"],
];
// Venn diagrams: [the two sets, people, likes words]
const CV_CTX: readonly [[string, string], string][] = [
  [["Tea", "Coffee"], "people were asked if they like tea (T) or coffee (C)"],
  [["Science fiction", "Horror"], "people were asked if they like science fiction films (S) or horror films (H)"],
  [["French", "Spanish"], "students were asked if they study French (F) or Spanish (S)"],
];
function condParts(v: CondValues): [number, number] {
  if (v.level === 1) { const row = Math.floor(v.ask / 3), col = v.ask % 3; return [v.f[row * 3 + col], sum(v.f.slice(row * 3, row * 3 + 3))]; }
  // f: [neither, A only, B only, both]
  if (v.level === 2) return v.ask === 0 ? [v.f[3], v.f[1] + v.f[3]] : [v.f[3], v.f[2] + v.f[3]];
  return v.ask === 0 ? [v.f[1], v.f[1] + v.f[0]] : [v.f[2], v.f[2] + v.f[0]];
}
export const conditional = examFamily<CondValues>({
  id: "sp9.08-conditional",
  version: 1,
  objective: "SP9.08",
  title: "Conditional probability",
  columns: 1,
  levels: [
    { level: 1, name: "From a two-way table", adds: "Given that the student is a girl: the girls' row is the whole, so divide by the girls' total." },
    { level: 2, name: "From a Venn diagram", adds: "Given that the person likes tea: the T circle is the whole, both over everything in T." },
    { level: 3, name: "Given not", adds: "Given that the person does not like coffee: only the parts outside C count." },
  ],
  draw(r, level) {
    if (level === 1) return { level, ctx: r.int(0, TW_CTX.length - 1), f: Array.from({ length: 6 }, () => r.int(3, 30)), ask: r.int(0, 5) };
    return { level, ctx: r.int(0, CV_CTX.length - 1), f: [r.int(2, 20), r.int(3, 30), r.int(3, 30), r.int(2, 25)], ask: r.int(0, 1) };
  },
  problems(v) {
    const out: string[] = [];
    const [a, b] = condParts(v);
    if (a === 0 || a === b) out.push("A probability between 0 and 1.");
    if (sum(v.f) > 120) out.push("At most 120 people.");
    return out;
  },
  answer: (v) => { const [a, b] = condParts(v); return frac(a, b); },
  check(v) {
    const total = sum(v.f);
    if (v.level === 1) {
      const row = Math.floor(v.ask / 3), col = v.ask % 3;
      const otherRow = sum(v.f.slice((1 - row) * 3, (1 - row) * 3 + 3));
      return frac(v.f[row * 3 + col], total - otherRow);
    }
    const [neither, aOnly, bOnly, both] = v.f;
    if (v.level === 2) return frac(both, total - neither - (v.ask === 0 ? bOnly : aOnly));
    return frac(v.ask === 0 ? aOnly : bOnly, total - both - (v.ask === 0 ? bOnly : aOnly));
  },
  key: (v) => `${v.level}|${v.ctx}|${v.f.join(",")}|${v.ask}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    if (v.level === 1) {
      const [rows, cols, who] = TW_CTX[v.ctx];
      const row = Math.floor(v.ask / 3), col = v.ask % 3;
      const table = tableItem(["", ...cols], rows.map((name, i) => [name, ...v.f.slice(i * 3, i * 3 + 3).map(String)]));
      const person = v.ctx === 2 ? "person" : "student";
      const rowWords = v.ctx === 1 ? `is in ${rows[row]}` : `is ${rows[row] === "Adults" ? "an adult" : rows[row] === "Children" ? "a child" : rows[row] === "Boys" ? "a boy" : "a girl"}`;
      const colWords = v.ctx === 0 ? `chose ${cols[col].toLowerCase()}` : v.ctx === 1 ? `travels by ${cols[col].toLowerCase()}` : `chose ${cols[col] === "Action" ? "an action film" : `a ${cols[col].toLowerCase()}`}`;
      const colFixed = v.ctx === 1 && cols[col] === "Walk" ? "walks" : colWords;
      return {
        before: [text(`The two-way table shows information about how some ${who}.`), table],
        ask: `One of the ${who.split(" ")[0]} is chosen at random. Given that the ${person} ${rowWords}, work out the probability that the ${person} ${colFixed}.`,
        answer: line(conditional.answer(v)),
      };
    }
    const [[s1, s2], who] = CV_CTX[v.ctx];
    const letters = v.ctx === 0 ? ["T", "C"] : v.ctx === 1 ? ["S", "H"] : ["F", "S"];
    const pic = diagram("venn", {
      sets: 2,
      labels: [{ set: "universe", label: { text: "ξ" } }, { set: "A", label: { text: letters[0] } }, { set: "B", label: { text: letters[1] } }],
      regions: [0, 1, 2, 3].map((mask) => ({ mask, region: { kind: "frequency" as const, text: String(v.f[mask]), visibility: "show" as const, shade: "none" as const } })),
      widthCm: 10,
    });
    const study = v.ctx === 2;
    const thing = (s: string) => (study ? `studies ${s}` : `likes ${s === "Science fiction" ? "science fiction films" : s === "Horror" ? "horror films" : s.toLowerCase()}`);
    const notThing = (s: string) => (study ? `does not study ${s}` : `does not like ${s === "Science fiction" ? "science fiction films" : s === "Horror" ? "horror films" : s.toLowerCase()}`);
    const given = v.ask === 0 ? (v.level === 2 ? thing(s1) : notThing(s2)) : v.level === 2 ? thing(s2) : notThing(s1);
    const want = v.ask === 0 ? thing(v.level === 2 ? s2 : s1) : thing(v.level === 2 ? s1 : s2);
    const person = study ? "student" : "person";
    return {
      before: [text(`Some ${who}. The Venn diagram shows the results.`), pic],
      ask: `One of the ${study ? "students" : "people"} is chosen at random. Given that the ${person} ${given}, work out the probability that the ${person} ${want}.`,
      answer: line(conditional.answer(v)),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * sp10.04-iqr-list: SP10.04 Calculate and interpret the interquartile range (Year 11). Exam parts: NOV 2025 3H Q9a (the
 * range and interquartile range of a list of 23 values), JUN 2019 1H Q11c (comparing spreads by interquartile ranges),
 * MOCK SET 04 1H Q9 (quartiles of 25 values).
 * Answer, two ways: the (n + 1)/4th and 3(n + 1)/4th values; and the medians of the lower and upper halves, sorted by
 * counting.
 */
type IqrValues = { level: number; xs: number[]; ctx: number };
const IQR_CTX: readonly [string, string][] = [
  ["the numbers of minutes some students spent on their homework last night", "minutes"],
  ["the ages, in years, of the people at a quiz night", "years"],
  ["the numbers of goals a hockey team scored in some seasons", "goals"],
  ["the times, in seconds, some students took to solve a puzzle", "seconds"],
];
const valueAt = (sorted: number[], pos: number) => (Number.isInteger(pos) ? sorted[pos - 1] : (sorted[Math.floor(pos) - 1] + sorted[Math.ceil(pos) - 1]) / 2);
export const iqrList = examFamily<IqrValues>({
  id: "sp10.04-iqr-list",
  version: 1,
  objective: "SP10.04",
  title: "Interquartile range of a list",
  levels: [
    { level: 1, name: "In order", adds: "11 values in order: the lower quartile is the 3rd value, the upper quartile the 9th." },
    { level: 2, name: "Order first", adds: "15 or 19 values not in order: write them in order first, then the (n + 1)/4th and 3(n + 1)/4th values." },
    { level: 3, name: "Between two values", adds: "9 or 13 values: the quartile is halfway between two values." },
  ],
  draw(r, level) {
    const n = level === 1 ? 11 : level === 2 ? r.pick([15, 19]) : r.pick([9, 13]);
    const lo = r.int(5, 30), spread = r.int(15, 40);
    const xs = Array.from({ length: n }, () => r.int(lo, lo + spread));
    return { level, xs: level === 1 ? [...xs].sort((a, b) => a - b) : xs, ctx: r.int(0, IQR_CTX.length - 1) };
  },
  problems(v) {
    const out: string[] = [];
    const s = [...v.xs].sort((a, b) => a - b), n = s.length;
    if (v.level > 1 && v.xs.every((x, i) => i === 0 || x >= v.xs[i - 1])) out.push("Not already in order.");
    if (v.level === 3 && Number.isInteger(valueAt(s, (n + 1) / 4)) && Number.isInteger(valueAt(s, (3 * (n + 1)) / 4))) out.push("A quartile halfway between two different values.");
    if (new Set(v.xs).size < n - 3) out.push("Mostly different values.");
    return out;
  },
  answer(v) {
    const s = [...v.xs].sort((a, b) => a - b), n = s.length;
    return num(valueAt(s, (3 * (n + 1)) / 4) - valueAt(s, (n + 1) / 4));
  },
  check(v) {
    // Counting sort, then the median of each half (the middle value left out).
    const counts = new Map<number, number>();
    for (const x of v.xs) counts.set(x, (counts.get(x) ?? 0) + 1);
    const s: number[] = [];
    for (let x = Math.min(...v.xs); x <= Math.max(...v.xs); x++) for (let k = 0; k < (counts.get(x) ?? 0); k++) s.push(x);
    const half = (s.length - 1) / 2;
    const median = (xs: number[]) => (xs.length % 2 ? xs[(xs.length - 1) / 2] : (xs[xs.length / 2 - 1] + xs[xs.length / 2]) / 2);
    return num(median(s.slice(half + 1)) - median(s.slice(0, half)));
  },
  key: (v) => `${v.level}|${v.xs.join(",")}|${v.ctx}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const [about, unit] = IQR_CTX[v.ctx];
    return {
      before: [text(`Here are ${about}.`), text(join(v.xs))],
      ask: `Work out the interquartile range of these ${unit === "years" ? "ages" : unit === "goals" ? "numbers of goals" : "times"}.`,
      answer: line(iqrList.answer(v), unit),
    };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm14.04-volume-solids: GM14.04 Find the volume of spheres, cones and pyramids (Year 10). Exam parts: NOV 2019 2H Q19
 * (halve the diameter, the sphere formula, then half for a hemisphere), MOCK SET 02 1H Q14a (the sphere formula), NOV
 * 2019 3H Q23 (the cone volume formula).
 * Answer, two ways: the formula; and Simpson's rule on the slice areas (exact here: every slice area is a quadratic).
 */
type VolValues = { level: number; r: number; h: number };
const volOf = (v: VolValues) => (v.level === 1 ? (4 / 3) * Math.PI * v.r ** 3 : v.level === 2 ? (1 / 3) * Math.PI * v.r * v.r * v.h : (2 / 3) * Math.PI * v.r ** 3);
export const volumeSolids = examFamily<VolValues>({
  id: "gm14.04-volume-solids",
  version: 1,
  objective: "GM14.04",
  title: "Volume of spheres and cones",
  levels: [
    { level: 1, name: "A sphere", adds: "Volume = {4/3}πr³ with the radius cubed first, to 3 significant figures." },
    { level: 2, name: "A cone", adds: "Volume = {1/3}πr²h, to 3 significant figures." },
    { level: 3, name: "A hemisphere from its diameter", adds: "Halve the diameter for r, then half of {4/3}πr³." },
  ],
  draw(r, level) {
    return { level, r: level === 1 ? r.int(4, 50) / 2 : level === 3 ? r.int(5, 40) / 2 : r.int(2, 15), h: level === 2 ? r.int(4, 20) : 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (nearEdge3sf(volOf(v))) out.push("Not near a rounding edge.");
    if (v.level === 2 && v.h <= v.r) out.push("The cone taller than its radius.");
    return out;
  },
  answer: (v) => `${sf3(volOf(v))}${NB}cm³`,
  check(v) {
    const disc = (rr: (y: number) => number) => (y: number) => Math.PI * rr(y) ** 2;
    if (v.level === 2) return `${sf3(simpson(disc((y) => v.r * (1 - y / v.h)), 0, v.h))}${NB}cm³`;
    const hemi = simpson(disc((y) => Math.sqrt(Math.max(0, v.r * v.r - y * y))), 0, v.r);
    return `${sf3(v.level === 1 ? hemi * 2 : hemi)}${NB}cm³`;
  },
  key: (v) => `${v.level}|${v.r}|${v.h}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const tail = "Give your answer correct to 3 significant figures.";
    if (v.level === 1) return { before: [text("Volume of a sphere = {4/3}π*r*³")], ask: `A sphere has a radius of ${cm(v.r)}. Work out the volume of the sphere. ${tail}`, answer: line(volumeSolids.answer(v)) };
    if (v.level === 2) return { before: [text("Volume of a cone = {1/3}π*r*²*h*")], ask: `A solid cone has a base radius of ${cm(v.r)} and a vertical height of ${cm(v.h)}. Work out the volume of the cone. ${tail}`, answer: line(volumeSolids.answer(v)) };
    return { before: [text("Volume of a sphere = {4/3}π*r*³")], ask: `A solid hemisphere has a diameter of ${cm(2 * v.r)}. Work out the volume of the hemisphere. ${tail}`, answer: line(volumeSolids.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm17.12-cosine-rule-side: GM17.12 Use the cosine rule to find a missing side (Year 11). Exam parts: NOV 2021 2H Q15a
 * (the side opposite a known angle, to 3 significant figures), MOCK SET 06 3H Q15b, JUN 2022 2H Q18 (the cosine rule
 * for QR first).
 * Answer, two ways: a² = b² + c² − 2bc cos A; and coordinates: one side along an axis, the other end placed with sine
 * and cosine, then the distance between the ends.
 */
type CosValues = { level: number; b: number; c: number; A: number; names: number };
const TRI_NAMES = ["ABC", "PQR", "XYZ", "DEF", "LMN"] as const;
const cosSide = (v: CosValues) => Math.sqrt(v.b * v.b + v.c * v.c - 2 * v.b * v.c * Math.cos((v.A * Math.PI) / 180));
export const cosineRuleSide = examFamily<CosValues>({
  id: "gm17.12-cosine-rule-side",
  version: 1,
  objective: "GM17.12",
  title: "Cosine rule: a missing side",
  levels: [
    { level: 1, name: "An acute angle", adds: "a² = b² + c² − 2bc cos A, then the square root, to 3 significant figures." },
    { level: 2, name: "An obtuse angle", adds: "cos A is negative for an obtuse angle, so a² is more than b² + c²." },
    { level: 3, name: "The perimeter", adds: "Find the third side with the cosine rule, then add all three sides." },
  ],
  draw(r, level) {
    return { level, b: r.int(4, 15), c: r.int(4, 15), A: level === 2 ? r.int(19, 30) * 5 : r.int(5, 17) * 5, names: r.int(0, TRI_NAMES.length - 1) };
  },
  problems(v) {
    const out: string[] = [];
    if (v.b === v.c) out.push("Two different sides.");
    if (v.level === 3 && v.A === 90) out.push("Not a right angle.");
    if (v.A === 90 || v.A === 60) out.push("Not 60° or 90°.");
    const ans = cosSide(v) + (v.level === 3 ? v.b + v.c : 0);
    if (nearEdge3sf(ans)) out.push("Not near a rounding edge.");
    return out;
  },
  answer: (v) => cm(sf3(cosSide(v) + (v.level === 3 ? v.b + v.c : 0))),
  check(v) {
    const t = (v.A * Math.PI) / 180, B = [v.c, 0], C = [v.b * Math.cos(t), v.b * Math.sin(t)];
    const a = Math.hypot(B[0] - C[0], B[1] - C[1]);
    return cm(sf3(a + (v.level === 3 ? v.b + v.c : 0)));
  },
  key: (v) => `${v.level}|${v.b}|${v.c}|${v.A}|${v.names}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const [P, Q, R] = TRI_NAMES[v.names].split("");
    const given = `In triangle *${P}${Q}${R}*, *${P}${Q}* = ${cm(v.c)}, *${P}${R}* = ${cm(v.b)} and angle *${Q}${P}${R}* = ${v.A}°.`;
    const want = v.level === 3 ? `Work out the perimeter of triangle *${P}${Q}${R}*.` : `Work out the length of *${Q}${R}*.`;
    return { ask: `${given} ${want} Give your answer correct to 3 significant figures.`, answer: line(cosineRuleSide.answer(v)) };
  },
});

/* ------------------------------------------------------------------------------------------------------------ */
/**
 * gm3.08-trapezium-area: GM3.08 Find the area of a trapezium (Year 8). Exam parts: JUN 2018 3F Q21 / 3H Q3 (a trapezium
 * on a grid), NOV 2018 2F Q24 / 2H Q5 (a trapezium floor, then tins of paint), MOCK SET 05 1H Q7.
 * Answer, two ways: ½(a + b)h; and a rectangle on the shorter side plus the triangles left over, (longer − shorter) ×
 * h ÷ 2.
 */
type TrapValues = { level: number; a: number; b: number; h: number; cover: number };
const trapHalves = (v: TrapValues) => (v.a + v.b) * v.h; // twice the area
const halvesText = (n: number) => (n % 2 ? `${num((n - 1) / 2)}.5` : num(n / 2));
export const trapeziumArea = examFamily<TrapValues>({
  id: "gm3.08-trapezium-area",
  version: 1,
  objective: "GM3.08",
  title: "Area of a trapezium",
  starterForm: true,
  levels: [
    { level: 1, name: "The area", adds: "Area = ½(a + b)h: add the parallel sides, halve, times the height." },
    { level: 2, name: "Tins of paint", adds: "The area of a trapezium floor, then how many tins: always round up." },
    { level: 3, name: "Find the height", adds: "Area 45 cm², parallel sides 7 cm and 11 cm: 9 × h = 45, so h = 5 cm." },
  ],
  draw(r, level) {
    const b = r.int(2, 12);
    return { level, a: b + r.int(2, 10), b, h: r.int(2, 12), cover: level === 2 ? r.pick([5, 8, 10, 12, 15]) : 0 };
  },
  problems(v) {
    const out: string[] = [];
    if (v.level === 2) {
      const area = trapHalves(v) / 2;
      if (area % v.cover === 0) out.push("A part tin needed (round up).");
      if (area / v.cover < 2 || area / v.cover > 12) out.push("Two to twelve tins.");
    }
    if (v.level === 3 && trapHalves(v) % 2 !== 0) out.push("A whole-number area.");
    return out;
  },
  answer(v) {
    if (v.level === 1) return `${halvesText(trapHalves(v))}${NB}cm²`;
    if (v.level === 2) return String(Math.ceil(trapHalves(v) / 2 / v.cover));
    return cm(v.h);
  },
  check(v) {
    // Twice the area: rectangle b × h twice, plus the leftover triangles (a − b) × h.
    const twice = 2 * v.b * v.h + (v.a - v.b) * v.h;
    if (v.level === 1) return `${halvesText(twice)}${NB}cm²`;
    if (v.level === 2) { let tins = 0; while (tins * v.cover * 2 < twice) tins++; return String(tins); }
    let h = 1;
    while ((2 * v.b * h + (v.a - v.b) * h) < (v.a + v.b) * v.h) h++;
    return cm(h);
  },
  key: (v) => `${v.level}|${v.a}|${v.b}|${v.h}|${v.cover}`,
  features: (v): Features => ({ level: v.level }),
  show(v): Shown {
    const unit = v.level === 2 ? "m" : "cm";
    const L = (n: number) => `${n}${NB}${unit}`;
    const labels = [{ id: "e1", text: L(v.a), state: "value" }, { id: "e3", text: L(v.b), state: "value" }, ...(v.level === 3 ? [{ id: "h1", text: "h", state: "value" }] : [{ id: "h1", text: L(v.h), state: "value" }])];
    const pic = diagram("area", { preset: "trapezium", labels, settings: { notToScale: true } });
    if (v.level === 1) return { before: [pic], ask: "Work out the area of the trapezium.", answer: line(trapeziumArea.answer(v)) };
    if (v.level === 2) {
      return {
        before: [text("The diagram shows the floor of a room. The floor is a trapezium."), pic],
        ask: `Kai is going to paint the floor. One tin of paint covers ${v.cover}${NB}m². How many tins of paint does Kai need?`,
        answer: line(trapeziumArea.answer(v), "tins"),
      };
    }
    return { before: [pic], ask: `The area of the trapezium is ${halvesText(trapHalves(v))}${NB}cm². Work out the height, *h*, of the trapezium.`, answer: line(trapeziumArea.answer(v), "", "*h* =") };
  },
});

export const EXAM7_GEOSTATS = [timeSeries, compositeSolid, polygonSymmetry, histogramDraw, cuboidSurface, arcLength, setNotation, conditional, iqrList, volumeSolids, cosineRuleSide, trapeziumArea] as const;
