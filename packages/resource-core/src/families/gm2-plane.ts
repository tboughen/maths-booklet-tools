/**
 * GM2 families gm2.01, gm2.02 and gm2.03 (Year 7, engine-first GM2, 12 Dec 2026): naming special triangles and
 * quadrilaterals from their marks, labelling notation, and parallel and perpendicular lines and sides on a grid.
 *
 * Every picture is the construction tool's (as the GM2.01 to GM2.03 lessons draw them): equal-side dashes and
 * parallel arrows are short segments, right angles the tool's small squares, so a "mark the shape" question can hold
 * its marks as answers that print on the answers copy only.
 *
 * Template options, as the A4 families (./a4-helpers.ts):
 * - `help`: "full" (the default: the help the lesson's first Your turn of that type prints), "frame" (the lesson's
 *   emptied version: the Our turn's bare steps, or the second Your turn's shorter prompt), "none". A family whose
 *   lesson cards print no help prints the same card for every help.
 * - `form`: "card" (the default: the card asks its own question) or "part" (the question line is left off, so a
 *   booklet section's instruction asks it, as the lessons' Your turn cards do). Families whose question is the
 *   description itself print the same card in both forms.
 * The values, key and answer of a seed never change with `help` or `form`.
 *
 * Year 7 limits (unit-info "later"): no angle facts or angle sums, no diagonals, no symmetry, no coordinates (lines
 * on a grid are described by their moves). GM2.01 and GM2.02 never use the word perpendicular.
 *
 * Each answer is worked out from the values; each check reads the printed card (the marks and lengths the picture
 * shows, or the description's words) or measures the drawn coordinates, and works the answer out again.
 */
import type { QuestionFamily } from "../engine/family";
import type { Random } from "../engine/random";
import type { Card } from "../schema";
import { checkA4Template, formOf, helpOf, starterBeside, starterOf } from "./a4-helpers";
import { answerLine, card, diagram, text, working } from "./gm8-helpers";

type Item = Card["items"][number];
type Pt = { x: number; y: number };

/* ------------------------------------------------------------------------------------------------------------ */
/* Small geometry and card pieces                                                                               */

const r3 = (n: number) => Math.round(n * 1000) / 1000;
const sub = (a: Pt, b: Pt): Pt => ({ x: a.x - b.x, y: a.y - b.y });
const add = (a: Pt, b: Pt): Pt => ({ x: a.x + b.x, y: a.y + b.y });
const mul = (a: Pt, k: number): Pt => ({ x: a.x * k, y: a.y * k });
const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;
const cross = (a: Pt, b: Pt) => a.x * b.y - a.y * b.x;
const len = (a: Pt) => Math.hypot(a.x, a.y);
const dist = (a: Pt, b: Pt) => len(sub(a, b));
const unit = (a: Pt): Pt => mul(a, 1 / len(a));
const rotate = (p: Pt, deg: number): Pt => {
  const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
  return { x: p.x * c - p.y * s, y: p.x * s + p.y * c };
};
/** The angle at v between v→a and v→b, in degrees. */
const angleAt = (v: Pt, a: Pt, b: Pt) => {
  const u = sub(a, v), w = sub(b, v);
  return (Math.acos(Math.max(-1, Math.min(1, dot(u, w) / (len(u) * len(w))))) * 180) / Math.PI;
};
/** Distance from p to the segment ab. */
function segDist(p: Pt, a: Pt, b: Pt): number {
  const d = sub(b, a), t = Math.max(0, Math.min(1, dot(sub(p, a), d) / dot(d, d)));
  return dist(p, add(a, mul(d, t)));
}
/** Smallest distance between segments ab and cd (0 when they cross). */
function segSegDist(a: Pt, b: Pt, c: Pt, d: Pt): number {
  const o = (p: Pt, q: Pt, r: Pt) => Math.sign(cross(sub(q, p), sub(r, p)));
  if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return 0;
  return Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
}
const near = (a: number, b: number, tol = 1e-6) => Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));

const NB = " ";
const part = (t: string, items: Item[] = []): Item => ({ type: "part", text: t, items }) as Item;
const steps = (labels: string[]): Item => ({ type: "steps", steps: labels.map((t, i) => ({ label: String(i + 1), text: t })) }) as Item;
const it = (s: string) => `*${s}*`;
/** Letters of the alphabet in runs with no I or O (a letter that reads as a number). */
const runs = (n: number) => {
  const out: string[] = [];
  const abc = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (let i = 0; i + n <= abc.length; i++) {
    const s = abc.slice(i, i + n);
    if (!/[IO]/.test(s)) out.push(s);
  }
  return out;
};
const TRIPLES = runs(3), QUADS = runs(4), FIVES = runs(5);

/** For every family: refuses an unknown help or form once, before any draw. */
const checkTemplate = (template?: Card) => checkA4Template(template);

/* ------------------------------------------------------------------------------------------------------------ */
/* Shapes drawn with the construction tool                                                                      */

type Vert = { id: string; label: string; p: Pt };
type ShapeSpec = {
  verts: Vert[];
  /** Dashes on side i (verts[i] to verts[i + 1]). */
  ticks?: number[];
  /** Arrows on side i: sides with the same count point the same way. */
  arrows?: number[];
  /** A small square at vertex i. */
  rights?: boolean[];
  /** A length printed on side i. */
  lengths?: (string | undefined)[];
  /** The marks print on the answers copy only (a pupil draws them). */
  answerMarks?: boolean;
  notAccurate?: boolean;
  /** Space round the shape, cm. */
  margin: number;
  /** A silent starter's sketch: the shape is drawn no taller than this many cm (and up to 2.6 times as wide), marked not accurately drawn. */
  sketch?: number;
};
type SpecPoint = { id: string; x: number; y: number; label: string; labelAt?: string; mark: string; answer?: boolean };
type SpecObject = { type: string; from?: string; to?: string; at?: string; style?: string; label?: string; answer?: boolean; x?: number; y?: number; text?: string; italic?: boolean };
type Spec = { widthCm: number; heightCm: number; grid: "none" | "cm"; border: false; notAccurate?: boolean; points: SpecPoint[]; objects: SpecObject[] };

const TICK = 0.18, GAP = 0.13;
/** A silent starter draws a shape pupils name (never measure) at most this many cm tall (Tim, 13 Dec 2026). */
const STARTER_SKETCH_CM = 1.3;
/** How much wider than tall a starter sketch may be. */
const STARTER_SKETCH_WIDE = 2.6;
/** The shortest side a starter sketch draws, so its dashes and arrows stay clear of each other and the corners. */
const STARTER_SIDE_CM = 1;
const sketchOf = (template?: Card) => (starterOf(template) ? STARTER_SKETCH_CM : undefined);
/**
 * A silent starter's card: the question in the card's header strip, the sketch, then what to write. No working space:
 * the answer is a word or a few letters, written on its line.
 */
const starterCard = (question: string, sketch: Item, ...rest: Item[]): Card => ({ title: question, items: [sketch, ...rest] }) as Card;
/** The same, with the first line beside the sketch (a wide slot). */
const starterCardBeside = (question: string, sketch: Item, first: Item, ...rest: Item[]): Card => ({ title: question, items: [sketch, { ...first, inline: false, beside: true }, ...rest] }) as Card;
/** Only a short answer line goes beside the sketch: a long name or sentence needs the full width. */
const bare = (item: Item) => {
  if (item.type !== "answerLine") return false;
  const a = item as { prefix?: string; suffix?: string; answer?: string };
  return `${a.prefix ?? ""}${a.answer ?? ""}${a.suffix ?? ""}`.replace(/\*/g, "").length <= 24;
};
const starterOn = (template?: Card) => (question: string, sketch: Item, first: Item, ...rest: Item[]) =>
  starterBeside(template) && bare(first) ? starterCardBeside(question, sketch, first, ...rest) : starterCard(question, sketch, first, ...rest);
const COMPASS = ["e", "ne", "n", "nw", "w", "sw", "s", "se"];
const compassOf = (d: Pt) => COMPASS[Math.round((((Math.atan2(d.y, d.x) * 180) / Math.PI + 360) % 360) / 45) % 8];

/** The construction spec for a closed shape with its marks, moved to sit in the middle of its drawing. */
function shapeSpec(given: ShapeSpec): Spec {
  // A starter sketch scales the corners only: dashes, arrows, squares and labels keep their printed size.
  const span = (vs: ShapeSpec["verts"], d: "x" | "y") => Math.max(...vs.map((v) => v.p[d])) - Math.min(...vs.map((v) => v.p[d]));
  const side = (vs: ShapeSpec["verts"]) => Math.min(...vs.map((v, i) => Math.hypot(vs[(i + 1) % vs.length].p.x - v.p.x, vs[(i + 1) % vs.length].p.y - v.p.y)));
  // A starter slot is wide and short: the sketch keeps to the height and may use more of the width, but no side gets
  // so short that its marks crowd (a card then too tall for its slot is left out by the slot's own check).
  const k = given.sketch
    ? Math.min(1, Math.max(STARTER_SIDE_CM / side(given.verts), Math.min(given.sketch / span(given.verts, "y"), (given.sketch * STARTER_SKETCH_WIDE) / span(given.verts, "x"))))
    : 1;
  const s: ShapeSpec = k < 1 ? { ...given, verts: given.verts.map((v) => ({ ...v, p: { x: v.p.x * k, y: v.p.y * k } })), notAccurate: true } : given;
  const n = s.verts.length;
  const xs = s.verts.map((v) => v.p.x), ys = s.verts.map((v) => v.p.y);
  // The construction tool draws nothing smaller than 2 cm by 2 cm: a small sketch sits in the middle of that.
  const w = Math.max(2, Math.ceil((Math.max(...xs) - Math.min(...xs) + 2 * s.margin) * 10) / 10);
  const h = Math.max(2, Math.ceil((Math.max(...ys) - Math.min(...ys) + 2 * s.margin) * 10) / 10);
  const dx = (w - (Math.max(...xs) - Math.min(...xs))) / 2 - Math.min(...xs);
  const dy = (h - (Math.max(...ys) - Math.min(...ys))) / 2 - Math.min(...ys);
  const at = s.verts.map((v) => ({ x: r3(v.p.x + dx), y: r3(v.p.y + dy) }));
  const mid = { x: at.reduce((t, p) => t + p.x, 0) / n, y: at.reduce((t, p) => t + p.y, 0) / n };
  const points: SpecPoint[] = s.verts.map((v, i) => ({ id: v.id, x: at[i].x, y: at[i].y, label: v.label, ...(v.label ? { labelAt: compassOf(sub(at[i], mid)) } : {}), mark: "none" }));
  const objects: SpecObject[] = s.verts.map((v, i) => {
    const o: SpecObject = { type: "segment", from: v.id, to: s.verts[(i + 1) % n].id };
    const l = s.lengths?.[i];
    if (l) o.label = l;
    return o;
  });
  const answer = s.answerMarks ? { answer: true } : {};
  let m = 0;
  const bare = (p: Pt) => {
    const id = `m${++m}`;
    points.push({ id, x: r3(p.x), y: r3(p.y), label: "", mark: "none", ...answer });
    return id;
  };
  const sideAt = (i: number) => ({ p: at[i], q: at[(i + 1) % n] });
  // Arrows: the first side with each count sets the way that count points.
  const way = new Map<number, Pt>();
  const arrowed = new Set<number>();
  (s.arrows ?? []).forEach((k, i) => {
    if (!k) return;
    arrowed.add(i);
    const { p, q } = sideAt(i);
    let u = unit(sub(q, p));
    const ref = way.get(k);
    if (ref && dot(ref, u) < 0) u = mul(u, -1);
    if (!ref) way.set(k, u);
    const nv = { x: -u.y, y: u.x };
    const c = mul(add(p, q), 0.5);
    for (let j = 0; j < k; j++) {
      const tip = add(c, mul(u, (j - (k - 1) / 2) * 0.22 + 0.1));
      const t = bare(tip);
      for (const sgn of [1, -1]) {
        const e = bare(add(add(tip, mul(u, -0.2)), mul(nv, sgn * 0.14)));
        objects.push({ type: "segment", from: t, to: e, ...answer });
      }
    }
  });
  (s.ticks ?? []).forEach((k, i) => {
    if (!k) return;
    const { p, q } = sideAt(i);
    const u = unit(sub(q, p)), nv = { x: -u.y, y: u.x };
    const c = add(p, mul(sub(q, p), arrowed.has(i) ? 0.28 : 0.5));
    for (let j = 0; j < k; j++) {
      const m0 = add(c, mul(u, (j - (k - 1) / 2) * GAP));
      const e1 = bare(add(m0, mul(nv, -TICK))), e2 = bare(add(m0, mul(nv, TICK)));
      objects.push({ type: "segment", from: e1, to: e2, ...answer });
    }
  });
  (s.rights ?? []).forEach((r, i) => {
    if (r) objects.push({ type: "angle", at: s.verts[i].id, from: s.verts[(i + n - 1) % n].id, to: s.verts[(i + 1) % n].id, style: "right", ...answer });
  });
  return { widthCm: w, heightCm: h, grid: "none", border: false, ...(s.notAccurate ? { notAccurate: true } : {}), points, objects };
}

/** What a printed shape shows, read back from its spec: per side its dashes, arrows and length; per vertex a square. */
type Read = { n: number; ticks: number[]; arrows: number[]; lengths: (string | undefined)[]; rights: boolean[]; at: Pt[] };
function readSpec(spec: Spec, ids: string[]): Read {
  const P = new Map(spec.points.map((p) => [p.id, { x: p.x, y: p.y }]));
  const n = ids.length;
  const at = ids.map((id) => P.get(id)!);
  const sideOf = (a: string, b: string) => ids.findIndex((id, i) => (id === a && ids[(i + 1) % n] === b) || (id === b && ids[(i + 1) % n] === a));
  const ticks = Array(n).fill(0), arrows = Array(n).fill(0), lengths: (string | undefined)[] = Array(n).fill(undefined), rights = Array(n).fill(false);
  const marks: { a: string; b: string }[] = [];
  for (const o of spec.objects) {
    if (o.type === "segment" && ids.includes(o.from!) && ids.includes(o.to!)) {
      const i = sideOf(o.from!, o.to!);
      if (i >= 0) lengths[i] = o.label;
    } else if (o.type === "segment") marks.push({ a: o.from!, b: o.to! });
    else if (o.type === "angle" && o.style === "right") rights[ids.indexOf(o.at!)] = true;
  }
  const onSide = (p: Pt) => at.findIndex((q, i) => segDist(p, q, at[(i + 1) % n]) < 0.02);
  // A chevron is two mark segments sharing a tip; a dash is a mark segment alone.
  const uses = new Map<string, number>();
  for (const m of marks) for (const e of [m.a, m.b]) uses.set(e, (uses.get(e) ?? 0) + 1);
  const tips = new Set<string>();
  for (const m of marks) {
    const shared = [m.a, m.b].find((e) => uses.get(e) === 2);
    if (shared) tips.add(shared);
    else {
      const i = onSide(mul(add(P.get(m.a)!, P.get(m.b)!), 0.5));
      if (i >= 0) ticks[i]++;
    }
  }
  for (const t of tips) {
    const i = onSide(P.get(t)!);
    if (i >= 0) arrows[i]++;
  }
  return { n, ticks, arrows, lengths, rights, at };
}

/** Groups of sides the marks or lengths say are equal (lengths first, as a pupil reads them). */
function equalGroups(r: Read): number[][] {
  const groups = new Map<string, number[]>();
  for (let i = 0; i < r.n; i++) {
    const k = r.lengths[i] ? `l:${r.lengths[i]}` : r.ticks[i] ? `t:${r.ticks[i]}` : "";
    if (!k) continue;
    groups.set(k, [...(groups.get(k) ?? []), i]);
  }
  // Lengths and dashes never mix on one shape here; a side with neither is known to be different only if the
  // other sides all carry lengths.
  return [...groups.values()].filter((g) => g.length > 1);
}

/** A triangle's name from what its picture shows. */
function triangleNameFromRead(r: Read): string {
  const eq = Math.max(1, ...equalGroups(r).map((g) => g.length));
  const sides = eq === 3 ? "equilateral" : eq === 2 ? "isosceles" : "scalene";
  return r.rights.some(Boolean) ? `right-angled ${sides} triangle` : `${sides} triangle`;
}

/** A quadrilateral's name from what its picture shows. */
function quadNameFromRead(r: Read): string {
  const allEq = r.ticks.every((t) => t === r.ticks[0] && t > 0);
  if (r.rights.filter(Boolean).length === 4) return allEq ? "square" : "rectangle";
  const pairs = [0, 1].filter((i) => r.arrows[i] > 0 && r.arrows[i] === r.arrows[i + 2]).length;
  if (pairs === 2) return allEq ? "rhombus" : "parallelogram";
  if (pairs === 1) return "trapezium";
  const adj = [0, 1, 2, 3].filter((i) => r.ticks[i] > 0 && r.ticks[i] === r.ticks[(i + 1) % 4]).length;
  if (adj === 2 && r.ticks[0] !== r.ticks[2]) return "kite";
  return "quadrilateral";
}

/** The three corners of a triangle with sides a (P0P1), b (P1P2), c (P2P0), P2 above P0P1 (anticlockwise). */
function sss(a: number, b: number, c: number): Pt[] {
  const x = (a * a + c * c - b * b) / (2 * a);
  return [{ x: 0, y: 0 }, { x: a, y: 0 }, { x, y: Math.sqrt(Math.max(0, c * c - x * x)) }];
}
const turn = (pts: Pt[], deg: number, flip: boolean) => pts.map((p) => rotate(flip ? { x: p.x, y: -p.y } : p, deg));
/** Smallest angle of a polygon, degrees. */
const minAngle = (pts: Pt[]) => Math.min(...pts.map((p, i) => angleAt(p, pts[(i + pts.length - 1) % pts.length], pts[(i + 1) % pts.length])));
const angles = (pts: Pt[]) => pts.map((p, i) => angleAt(p, pts[(i + pts.length - 1) % pts.length], pts[(i + 1) % pts.length]));
const sideLens = (pts: Pt[]) => pts.map((p, i) => dist(p, pts[(i + 1) % pts.length]));

/** A drawing must fit a two-column card at printed size. */
const MAX_W = 8, MAX_H = 6;
const fitProblems = (spec: Spec): string[] => (spec.widthCm > MAX_W || spec.heightCm > MAX_H ? [`The drawing is ${spec.widthCm} cm by ${spec.heightCm} cm: at most ${MAX_W} by ${MAX_H} to fit a card.`] : []);

/** Draws again (up to 80 times) until the values keep the rules: a family's kind is picked before, so it stays fair. */
function until<V>(make: () => V | null, ok: (v: V) => boolean): V | null {
  for (let t = 0; t < 80; t++) {
    const v = make();
    if (v && ok(v)) return v;
  }
  return null;
}
const ROTS = [0, 15, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 345];
const half = (r: Random, lo: number, hi: number) => r.int(lo * 2, hi * 2) / 2;
const cm = (n: number) => `${n} cm`;

/* ------------------------------------------------------------------------------------------------------------ */
/* gm2.01-name-triangle                                                                                          */

type TriKind = "equilateral" | "isosceles" | "scalene" | "riso" | "rs";
export type NameTriV = { level: number; kind: TriKind; show: "marks" | "lengths"; sides: number[]; scale: number; rot: number; flip: boolean };

const TRI_NAME: Record<TriKind, string> = {
  equilateral: "equilateral triangle",
  isosceles: "isosceles triangle",
  scalene: "scalene triangle",
  riso: "right-angled isosceles triangle",
  rs: "right-angled scalene triangle",
};
/** Pythagorean triples as [leg, hypotenuse, leg]: 3, 4, 5 drawn at true size, the rest scaled and marked not accurate. */
const RIGHT_TRIPLES = [[3, 5, 4], [4, 5, 3], [6, 10, 8], [8, 10, 6], [9, 15, 12], [12, 15, 9], [5, 13, 12], [12, 13, 5], [8, 17, 15], [15, 17, 8], [12, 20, 16], [16, 20, 12]];

/** The corners as drawn (cm): the right angle, when there is one, is at corner 0. */
const nameTriPoints = (v: NameTriV) => turn(sss(v.sides[0] * v.scale, v.sides[1] * v.scale, v.sides[2] * v.scale), v.rot, v.flip);
const isRight = (k: TriKind) => k === "riso" || k === "rs";

function nameTriSpec(v: NameTriV, sketch?: number): Spec {
  const pts = nameTriPoints(v);
  const verts = pts.map((p, i) => ({ id: `v${i + 1}`, label: "", p }));
  const eq = (i: number, j: number) => v.sides[i] === v.sides[j];
  const ticks = [0, 1, 2].map((i) => (v.kind === "equilateral" || [0, 1, 2].some((j) => j !== i && eq(i, j)) ? 1 : 0));
  const right = isRight(v.kind);
  return shapeSpec({
    verts,
    ticks: v.show === "marks" ? ticks : undefined,
    // A right-angled isosceles triangle shows only its two equal legs, as the lesson's Our turn (4 cm, 4 cm, a square).
    lengths: v.show === "lengths" ? v.sides.map((s, i) => (v.kind === "riso" && i === 1 ? undefined : cm(s))) : undefined,
    rights: right ? [true, false, false] : undefined,
    notAccurate: v.scale !== 1,
    margin: v.show === "lengths" ? 0.9 : 0.5,
    sketch,
  });
}

function drawPlainTriangle(r: Random, kind: TriKind, show: "marks" | "lengths"): number[] {
  const whole = show === "lengths";
  if (kind === "equilateral") {
    const s = whole ? r.int(3, 5) : half(r, 3, 4.5);
    return [s, s, s];
  }
  if (kind === "isosceles") {
    const e = whole ? r.int(3, 6) : half(r, 3, 5);
    const b = whole ? r.int(2, 6) : half(r, 2.5, 5.5);
    const k = r.int(0, 2);
    return [0, 1, 2].map((i) => (i === k ? b : e));
  }
  return r.shuffle([...r.pick(SCALENE_SETS)]);
}
/** Whole-centimetre scalene triangles with no angle within 10° of 90° and none under 28° (the only such sets up to
 * 9 cm). Few whole-number triangles keep clear of a right angle, so the set is listed. */
const SCALENE_SETS = [[2, 3, 4], [4, 5, 7], [4, 6, 8], [5, 6, 7], [5, 6, 9], [6, 7, 8], [6, 8, 9], [7, 8, 9]];
/** A scalene triangle is drawn true size when its longest side is at most 5 cm, otherwise scaled down (its longest
 * side 5.5 cm) and marked not accurate: the pupil reads the lengths, so the picture only has to fit the card. */
const scaleneScale = (sides: number[]) => (Math.max(...sides) <= 5 ? 1 : r3(5.5 / Math.max(...sides)));

export const nameTriangle: QuestionFamily<NameTriV> = {
  id: "gm2.01-name-triangle",
  version: 1,
  objective: "GM2.01",
  title: "Name a triangle from its marks or lengths",
  starterForm: true,
  levels: [
    { level: 1, name: "Equal-side marks", adds: "Dashes show the equal sides: isosceles or equilateral, turned any way." },
    { level: 2, name: "Side lengths", adds: "Lengths in centimetres instead of dashes, so scalene (three different lengths) comes in too." },
    { level: 3, name: "Right angles", adds: "A small square may show a right angle: right-angled isosceles or scalene." },
  ],
  draw(r, level) {
    // The kind and how it shows are chosen first; only the sizes and turn are drawn again until they fit, so a kind
    // that is harder to fit is not drawn less often.
    const ok = (v: NameTriV) => !this.problems(v, level).length;
    if (level === 1) {
      const kind: TriKind = r.chance(0.7) ? "isosceles" : "equilateral";
      return until(() => ({ level, kind, show: "marks", sides: drawPlainTriangle(r, kind, "marks"), scale: 1, rot: r.pick(ROTS), flip: r.chance(0.5) }), ok);
    }
    if (level === 2) {
      // About a third scalene, so "Are any lengths the same?" is sometimes no.
      const kind: TriKind = r.pick(["scalene", "scalene", "isosceles", "isosceles", "isosceles", "equilateral"] as const);
      return until(() => {
        const sides = drawPlainTriangle(r, kind, "lengths");
        return { level, kind, show: "lengths", sides, scale: kind === "scalene" ? scaleneScale(sides) : 1, rot: r.pick(ROTS), flip: r.chance(0.5) };
      }, ok);
    }
    const turn3 = () => r.pick([0, 90, 180, 270]) + r.pick([0, 0, 20, -20]);
    const pick = r.int(1, 6);
    if (pick <= 2) {
      const show = pick === 1 ? "marks" : "lengths";
      return until(() => {
        const e = show === "lengths" ? r.int(3, 4) : half(r, 2.5, 4);
        return { level, kind: "riso", show, sides: [e, e * Math.SQRT2, e], scale: 1, rot: turn3(), flip: r.chance(0.5) };
      }, ok);
    }
    if (pick <= 4) {
      return until(() => {
        const t = r.pick(RIGHT_TRIPLES);
        return { level, kind: "rs", show: "lengths", sides: [...t], scale: t[1] === 5 ? 1 : r3(5 / t[1]), rot: turn3(), flip: r.chance(0.5) };
      }, ok);
    }
    // A third of level 3 has no right angle, so the square has to be looked for: a plain scalene triangle (lengths)
    // stands beside the right-angled scalene ones, as isosceles and equilateral stand beside right-angled isosceles.
    const kind: TriKind = r.pick(["scalene", "isosceles", "isosceles", "equilateral"] as const);
    const show = kind === "scalene" ? "lengths" : r.pick(["marks", "lengths"] as const);
    return until(() => {
      const sides = drawPlainTriangle(r, kind, show);
      return { level, kind, show, sides, scale: kind === "scalene" ? scaleneScale(sides) : 1, rot: r.pick(ROTS), flip: r.chance(0.5) };
    }, ok);
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1 && (v.show !== "marks" || !["isosceles", "equilateral"].includes(v.kind))) out.push("Level 1 is isosceles or equilateral from dashes.");
    if (level === 2 && (v.show !== "lengths" || isRight(v.kind))) out.push("Level 2 is lengths with no right angle.");
    const pts = nameTriPoints(v);
    const drawn = sideLens(pts);
    v.sides.forEach((s, i) => {
      if (!near(drawn[i], s * v.scale, 1e-3)) out.push("The drawing does not have the sides it shows.");
    });
    const a = angles(pts);
    // A scalene triangle keeps 10° clear of a right angle (whole-centimetre sides allow few that keep 12°).
    const clear = v.kind === "scalene" ? 10 : 12;
    if (isRight(v.kind) ? !near(a[0], 90, 1e-6) : a.some((x) => Math.abs(x - 90) < clear)) out.push(isRight(v.kind) ? "The right angle is not 90°." : "A triangle with no square has no angle near 90°.");
    if (v.kind === "scalene" && v.scale !== scaleneScale(v.sides)) out.push("A scalene triangle is true size only when its longest side is at most 5 cm.");
    if (!isRight(v.kind) && v.kind !== "scalene" && v.scale !== 1) out.push("An isosceles or equilateral triangle is drawn true size.");
    if (minAngle(pts) < (v.kind === "rs" ? 22 : 28)) out.push("Every angle is at least 28°, so the triangle is not thin.");
    const distinct = new Set(v.sides).size;
    if (v.kind === "scalene" && (distinct !== 3 || Math.min(...v.sides.flatMap((s, i) => v.sides.slice(i + 1).map((t) => Math.abs(s - t)))) < 1)) out.push("A scalene triangle's sides differ by at least 1 cm.");
    if (v.kind === "isosceles") {
      const [x, y, z] = [...v.sides].sort((p, q) => p - q);
      const odd = x === y ? z : x;
      const e = x === y ? x : z;
      if (distinct !== 2 || Math.abs(odd - e) < 1) out.push("An isosceles triangle's third side differs by at least 1 cm, so it never looks equilateral.");
    }
    out.push(...fitProblems(nameTriSpec(v)));
    return out;
  },
  answer: (v) => TRI_NAME[v.kind],
  check: (v) => triangleNameFromRead(readSpec(nameTriSpec(v), ["v1", "v2", "v3"])),
  key: (v) => `${v.kind}|${v.show}|${v.sides.join(",")}|${v.rot}|${v.flip ? 1 : 0}`,
  features: (v) => ({ kind: v.kind, show: v.show, turned: v.rot % 180 === 0 ? (v.rot === 0 ? "base down" : "upside down") : "tilted" }),
  card(v, template, level) {
    const help = helpOf(template), lv = level ?? v.level;
    if (starterOf(template)) return starterOn(template)("Name this triangle.", diagram("construction", nameTriSpec(v, sketchOf(template) && (v.show === "lengths" ? STARTER_SKETCH_CM - 0.3 : STARTER_SKETCH_CM))), answerLine(TRI_NAME[v.kind]));
    const items: Item[] = [];
    if (formOf(template) === "card") items.push(text("Write down the name of this triangle."));
    items.push(diagram("construction", nameTriSpec(v, sketchOf(template))));
    if (help === "full") items.push(text(lv === 1 ? "Count the dashes." : lv === 2 ? "Are any lengths the same?" : "Count the equal sides. Look for a right angle."));
    if (help === "frame") items.push(steps(["Sides:", "Angles:", "Name it:"]));
    items.push(working(8), answerLine(TRI_NAME[v.kind]));
    return card(items);
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* Lettered triangles: gm2.01-mark-triangle, gm2.01-triangle-notation, gm2.01-measure-triangle                 */

/** A lettered triangle: corner `apex` holds the equal sides or the right angle. Sides e (two through the apex, or the
 * first leg) and b (the base, or the second leg). */
type LetteredTri = { letters: string; apex: number; e: number; b: number; right: boolean; rot: number; flip: boolean };

/** The corners in letter order (cm). */
function letteredPoints(t: LetteredTri): Pt[] {
  // Local corners Q0 (apex), Q1, Q2 anticlockwise.
  const q = t.right ? sss(t.e, Math.hypot(t.e, t.b), t.b) : sss(t.e, t.b, t.e);
  const local = turn(q, t.rot, t.flip);
  const out: Pt[] = [];
  for (let i = 0; i < 3; i++) out[(t.apex + i) % 3] = local[i];
  return out;
}
const triVerts = (t: LetteredTri, pts = letteredPoints(t)): Vert[] => pts.map((p, i) => ({ id: t.letters[i], label: t.letters[i], p }));
/** Side i joins letter i and letter i + 1, named in letter order round the triangle (DE, EF, FD) or alphabetically. */
const sideRound = (letters: string, i: number) => letters[i] + letters[(i + 1) % letters.length];
const sideAlpha = (letters: string, i: number) => [letters[i], letters[(i + 1) % letters.length]].sort().join("");
/** The angle at corner k named with three letters, the other two in alphabetical order (GHI, KJL, LNM). */
const angleName = (letters: string, k: number) => {
  const o = [0, 1, 2].filter((i) => i !== k).map((i) => letters[i]).sort();
  return o[0] + letters[k] + o[1];
};
/** The two sides through corner k: side k and side k − 1. */
const sidesThrough = (k: number, n = 3) => [k, (k + n - 1) % n];

/* gm2.01-mark-triangle */

type MarkTriKind = "iso" | "right" | "riso" | "equi";
export type MarkTriV = LetteredTri & { level: number; kind: MarkTriKind; style: "round" | "apex" };

const MARK_TRI_NAME: Record<MarkTriKind, string> = { iso: "isosceles triangle", right: "right-angled triangle", riso: "right-angled isosceles triangle", equi: "equilateral triangle" };

/** The equal sides as the description writes them. */
function markTriEqualNames(v: MarkTriV): string[] {
  if (v.kind === "right") return [];
  if (v.kind === "equi") return [0, 1, 2].map((i) => sideRound(v.letters, i));
  const [s1, s2] = sidesThrough(v.apex);
  if (v.style === "apex") {
    const a = v.letters[v.apex];
    return [s1, s2].map((s) => a + sideRound(v.letters, s).replace(a, ""));
  }
  return [s1, s2].sort((x, y) => x - y).map((s) => sideAlpha(v.letters, s));
}
function markTriDescription(v: MarkTriV): string {
  const T = `Triangle ${it(v.letters)}`;
  const eqs = markTriEqualNames(v).map(it).join(" = ");
  const ang = `angle ${it(angleName(v.letters, v.apex))}${NB}=${NB}90°`;
  if (v.kind === "iso" || v.kind === "equi") return `${T} has ${eqs}.`;
  if (v.kind === "right") return `${T} has ${ang}.`;
  return `${T} has ${eqs} and ${ang}.`;
}
function markTriSpec(v: MarkTriV, sketch?: number): Spec {
  const ticks = [0, 1, 2].map((i) => (v.kind === "equi" || ((v.kind === "iso" || v.kind === "riso") && sidesThrough(v.apex).includes(i)) ? 1 : 0));
  const rights = [0, 1, 2].map((i) => (v.kind === "right" || v.kind === "riso") && i === v.apex);
  return shapeSpec({ verts: triVerts(v), ticks, rights, answerMarks: true, margin: 0.55, sketch });
}
/** The description read back word by word: equal sides joined by "=", and an angle of 90°. */
function nameFromTriangleWords(words: string): string {
  const plain = words.replace(/\*/g, "").replace(/\u00a0/g, " ");
  const right = /angle [A-Z]{3} = 90°/.test(plain);
  const eqRun = plain.replace(/angle [A-Z]{3} = 90°/, "").match(/[A-Z]{2}( = [A-Z]{2})+/);
  const eq = eqRun ? eqRun[0].split(" = ").length : 1;
  const sides = eq >= 3 ? "equilateral" : eq === 2 ? "isosceles" : "";
  if (right) return sides ? `right-angled ${sides} triangle` : "right-angled triangle";
  return `${sides || "scalene"} triangle`;
}

export const markTriangle: QuestionFamily<MarkTriV> = {
  id: "gm2.01-mark-triangle",
  version: 1,
  objective: "GM2.01",
  title: "Mark a triangle from its notation, then name it",
  levels: [
    { level: 1, name: "One fact", adds: "AB = AC (two dashes) or angle ABC = 90° (a square at the middle letter), then the name." },
    { level: 2, name: "Two facts or three equal sides", adds: "Equal sides and a right angle to mark (right-angled isosceles), or AB = BC = CA." },
  ],
  draw(r, level) {
    const letters = r.pick(TRIPLES), apex = r.int(0, 2), flip = r.chance(0.5);
    const style = r.chance(0.5) ? "round" : "apex";
    if (level === 1) {
      const kind: MarkTriKind = r.chance(0.5) ? "iso" : "right";
      return until(() => (kind === "iso"
        ? { level, kind, letters, apex, e: half(r, 3, 4.5), b: half(r, 2.5, 5.5), right: false, rot: r.pick([0, 0, 90, 180, 270, 20, -20, 160, 200]), flip, style }
        : { level, kind, letters, apex, e: half(r, 2.5, 4.5), b: half(r, 2.5, 4.5), right: true, rot: r.pick([0, 0, 90, 180, 270, 20, -20, 160, 200]), flip, style }), (v) => !this.problems(v, level).length);
    }
    const kind: MarkTriKind = r.chance(0.6) ? "riso" : "equi";
    return until(() => {
      const e = kind === "riso" ? half(r, 2.5, 3.5) : half(r, 3, 4);
      return { level, kind, letters, apex, e, b: e, right: kind === "riso", rot: r.pick([0, 0, 90, 180, 270, 20, -20, 160, 200]), flip, style };
    }, (v) => !this.problems(v, level).length);
  },
  problems(v, level) {
    const out: string[] = [];
    const want: Record<number, MarkTriKind[]> = { 1: ["iso", "right"], 2: ["riso", "equi"] };
    if (v.level !== level || !want[level].includes(v.kind)) out.push("The values are for another level.");
    const pts = letteredPoints(v);
    const L = sideLens(pts), A = angles(pts);
    const said = new Set(markTriEqualNames(v).map((s) => [...s].sort().join("")));
    const saidIdx = [0, 1, 2].filter((i) => said.has(sideAlpha(v.letters, i)));
    if (saidIdx.length !== (v.kind === "equi" ? 3 : v.kind === "right" ? 0 : 2)) out.push("The description names the wrong sides.");
    if (saidIdx.some((i) => !near(L[i], L[saidIdx[0]], 1e-6))) out.push("Sides said to be equal are not drawn equal.");
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (!(saidIdx.includes(i) && saidIdx.includes(j)) && Math.abs(L[i] - L[j]) < 0.6) out.push("Sides not said to be equal differ by at least 6 mm, so the picture never shows more than it says.");
    if (v.right && !near(A[v.apex], 90)) out.push("The right angle is not 90°.");
    if (!v.right && A.some((a) => Math.abs(a - 90) < 12)) out.push("A triangle with no right angle has no angle near 90°.");
    if (minAngle(pts) < 28) out.push("Every angle is at least 28°.");
    out.push(...fitProblems(markTriSpec(v)));
    return out;
  },
  answer: (v) => MARK_TRI_NAME[v.kind],
  check: (v) => nameFromTriangleWords(markTriDescription(v)),
  key: (v) => `${v.kind}|${v.letters}|${v.apex}|${v.e}|${v.b}|${v.rot}|${v.flip ? 1 : 0}|${v.style}`,
  features: (v) => ({ kind: v.kind, apex: v.apex, style: v.style }),
  card(v, template) {
    const help = helpOf(template);
    const first = markTriEqualNames(v)[0];
    const hint: Record<MarkTriKind, string> = {
      iso: `Mark the equal sides. Find side ${it(first)} first.`,
      right: "Mark the right angle. The middle letter is the vertex.",
      riso: "Mark the equal sides and the right angle.",
      equi: "Mark the equal sides.",
    };
    const markPart = help === "full" ? part(hint[v.kind]) : help === "frame" ? part("Mark the triangle.", [steps(["Find each side.", "Equal sides.", "Right angle."])]) : part("Mark the triangle.");
    return card([
      text(markTriDescription(v)),
      diagram("construction", markTriSpec(v)),
      markPart,
      part("Write down the name of the triangle.", [working(8), answerLine(MARK_TRI_NAME[v.kind])]),
    ]);
  },
  checkTemplate,
};

/* gm2.01-triangle-notation */

export type TriNotationV = LetteredTri & { level: number; given: number };

function triNotationSpec(v: TriNotationV, sketch?: number): Spec {
  const ticks = [0, 1, 2].map((i) => (v.level === 1 && sidesThrough(v.apex).includes(i) ? 1 : 0));
  const rights = [0, 1, 2].map((i) => v.level === 2 && i === v.apex);
  return shapeSpec({ verts: triVerts(v), ticks, rights, margin: 0.55, sketch });
}
const givenSide = (v: TriNotationV) => sidesThrough(v.apex)[v.given];
const otherSide = (v: TriNotationV) => sidesThrough(v.apex)[1 - v.given];

export const triangleNotation: QuestionFamily<TriNotationV> = {
  id: "gm2.01-triangle-notation",
  version: 1,
  objective: "GM2.01",
  title: "Read a triangle's marks in notation",
  starterForm: true,
  levels: [
    { level: 1, name: "Equal sides", adds: "Read the dashes: side PR = side QR." },
    { level: 2, name: "The right angle", adds: "Name the marked right angle with three letters, the vertex in the middle." },
    { level: 3, name: "The angle at a vertex", adds: "Name the angle at a given corner with three letters, with no mark to help." },
  ],
  draw(r, level) {
    const letters = r.pick(TRIPLES), apex = r.int(0, 2), rot = r.pick([0, 0, 90, 180, 270, 20, -20, 160, 200]), flip = r.chance(0.5);
    if (level === 1) return { level, letters, apex, e: half(r, 3, 4.5), b: half(r, 2.5, 5.5), right: false, rot, flip, given: r.int(0, 1) };
    if (level === 2) return { level, letters, apex, e: half(r, 2.5, 4.5), b: half(r, 2.5, 4.5), right: true, rot, flip, given: 0 };
    return { level, letters, apex, e: half(r, 3, 4.5), b: half(r, 2.5, 5.5), right: false, rot, flip, given: 0 };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const pts = letteredPoints(v), L = sideLens(pts), A = angles(pts);
    if (level !== 2 && A.some((a) => Math.abs(a - 90) < 12)) out.push("No angle near 90° unless it is marked.");
    if (level === 2 && v.e === v.b) out.push("The right-angled triangle has two different legs.");
    if (minAngle(pts) < 28) out.push("Every angle is at least 28°.");
    const s = sidesThrough(v.apex);
    const base = [0, 1, 2].find((i) => !s.includes(i))!;
    if (level === 1 && Math.abs(L[base] - L[s[0]]) < 0.8) out.push("The third side differs by at least 8 mm.");
    if (level === 3 && Math.min(Math.abs(L[0] - L[1]), Math.abs(L[1] - L[2]), Math.abs(L[0] - L[2])) < 0.6 && v.e !== v.b) out.push("Sides look clearly equal or clearly not.");
    out.push(...fitProblems(triNotationSpec(v)));
    return out;
  },
  answer(v) {
    if (v.level === 1) return it(sideAlpha(v.letters, otherSide(v)));
    return it(angleName(v.letters, v.apex));
  },
  check(v) {
    const pts = letteredPoints(v), L = sideLens(pts);
    if (v.level === 1) {
      // The side drawn the same length as the given one, named by its end letters in alphabetical order.
      const g = givenSide(v);
      const i = [0, 1, 2].find((j) => j !== g && near(L[j], L[g], 1e-6));
      return i === undefined ? "none" : it([v.letters[i], v.letters[(i + 1) % 3]].sort().join(""));
    }
    // Level 2: the corner where the drawn sides meet at 90°; level 3: the corner asked for. The two ways of writing
    // its three-letter name (either end first), the first alphabetically.
    const k = v.level === 2 ? [0, 1, 2].find((j) => near(angles(pts)[j], 90)) : v.apex;
    if (k === undefined) return "none";
    const prev = v.letters[(k + 2) % 3], next = v.letters[(k + 1) % 3];
    return it([prev + v.letters[k] + next, next + v.letters[k] + prev].sort()[0]);
  },
  key: (v) => `${v.level}|${v.letters}|${v.apex}|${v.e}|${v.b}|${v.rot}|${v.flip ? 1 : 0}|${v.given}`,
  features: (v) => ({ apex: v.apex, given: v.given }),
  card(v, template) {
    const help = helpOf(template);
    const sketch = diagram("construction", triNotationSpec(v, sketchOf(template)));
    if (starterOf(template))
      return v.level === 1
        ? starterOn(template)("Complete the sentence.", sketch, answerLine(this.answer(v), "", `Side ${it(sideAlpha(v.letters, givenSide(v)))} = side`))
        : starterOn(template)(v.level === 2 ? "Name the right angle." : `Name the angle at ${it(v.letters[v.apex])}.`, sketch, answerLine(this.answer(v), v.level === 2 ? `${NB}=${NB}90°` : "", "Angle"));
    const items: Item[] = [sketch];
    if (v.level === 1) {
      items.push(text("Use the marks to complete the sentence."));
      if (help === "full") items.push(text("The same dashes show equal sides."));
      items.push(working(8), answerLine(this.answer(v), "", `Side ${it(sideAlpha(v.letters, givenSide(v)))} = side`));
    } else {
      items.push(text(v.level === 2 ? "Use three letters to name the right angle." : `Use three letters to name the angle at ${it(v.letters[v.apex])}.`));
      if (help === "full") items.push(text("The vertex goes in the middle."));
      items.push(working(8), answerLine(this.answer(v), v.level === 2 ? `${NB}=${NB}90°` : "", "Angle"));
    }
    return card(items);
  },
  checkTemplate,
};

/* gm2.01-measure-triangle */

export type MeasureTriV = { level: number; letters: string; sides: number[]; rot: number; flip: boolean };

const measureTriPoints = (v: MeasureTriV) => turn(sss(v.sides[0], v.sides[1], v.sides[2]), v.rot, v.flip);
const measureTriSpec = (v: MeasureTriV) => shapeSpec({ verts: measureTriPoints(v).map((p, i) => ({ id: v.letters[i], label: v.letters[i], p })), margin: 0.6 });
const kindOfLengths = (s: number[]) => {
  const eq = Math.max(...s.map((x) => s.filter((y) => Math.abs(x - y) < 1e-9).length));
  return eq === 3 ? "equilateral" : eq === 2 ? "isosceles" : "scalene";
};
const measureAnswer = (letters: string, s: number[], name: string) => `${s.map((x, i) => `${it(sideRound(letters, i))} = ${x} cm`).join(", ")}, ${name}`;

export const measureTriangle: QuestionFamily<MeasureTriV> = {
  id: "gm2.01-measure-triangle",
  version: 1,
  objective: "GM2.01",
  title: "Measure the sides of a triangle, then name it",
  levels: [
    { level: 1, name: "Whole centimetres", adds: "Every side is a whole number of centimetres." },
    { level: 2, name: "Half centimetres", adds: "Some sides end in half a centimetre (5 mm)." },
  ],
  draw(r, level) {
    const kind = r.pick(["isosceles", "isosceles", "scalene", "scalene", "equilateral"] as const);
    const pick = () => (level === 1 ? r.int(3, 6) : half(r, 2.5, 6));
    return until(() => {
      let sides: number[];
      if (kind === "equilateral") { const s = pick(); sides = [s, s, s]; }
      else if (kind === "isosceles") { const e = pick(), b = pick(); const k = r.int(0, 2); sides = [0, 1, 2].map((i) => (i === k ? b : e)); }
      else sides = [pick(), pick(), pick()];
      return { level, letters: r.pick(TRIPLES), sides, rot: r.pick([0, 0, 0, 10, -10, 180, 90, 270]), flip: r.chance(0.5) };
    }, (v) => !this.problems(v, level).length && kindOfLengths(v.sides) === kind);
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (level === 1 && v.sides.some((s) => !Number.isInteger(s))) out.push("Level 1 sides are whole centimetres.");
    if (level === 2 && v.sides.every((s) => Number.isInteger(s))) out.push("Level 2 has a side ending in half a centimetre.");
    const kind = kindOfLengths(v.sides);
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) if (v.sides[i] !== v.sides[j] && Math.abs(v.sides[i] - v.sides[j]) < (kind === "scalene" ? 0.5 : 1)) out.push("Different sides differ clearly (1 cm beside an equal pair, 5 mm in a scalene triangle).");
    const pts = measureTriPoints(v);
    if (minAngle(pts) < 30) out.push("Every angle is at least 30°, so every side is easy to measure.");
    if (angles(pts).some((a) => Math.abs(a - 90) < 10)) out.push("No angle near 90° (no right angle is marked).");
    out.push(...fitProblems(measureTriSpec(v)));
    return out;
  },
  answer: (v) => measureAnswer(v.letters, v.sides, `${kindOfLengths(v.sides)} triangle`),
  check(v) {
    // Measure the drawing to the nearest millimetre, then name it from the measured lengths.
    const m = sideLens(measureTriPoints(v)).map((x) => Math.round(x * 10) / 10);
    return measureAnswer(v.letters, m, `${kindOfLengths(m)} triangle`);
  },
  key: (v) => `${v.letters}|${v.sides.join(",")}|${v.rot}|${v.flip ? 1 : 0}`,
  features: (v) => ({ kind: kindOfLengths(v.sides), turned: v.rot === 0 ? "base down" : "turned" }),
  card(v) {
    return card([
      text("This triangle is drawn accurately."),
      diagram("construction", measureTriSpec(v)),
      part("Measure each side.", v.sides.map((s, i) => answerLine(String(s), " cm", `${it(sideRound(v.letters, i))} =`))),
      part("Write down the name of the triangle.", [working(8), answerLine(`${kindOfLengths(v.sides)} triangle`)]),
    ]);
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* Quadrilaterals                                                                                                */

type QuadKind = "square" | "rectangle" | "parallelogram" | "rhombus" | "trapezium" | "kite";
const QUAD_KINDS: QuadKind[] = ["square", "rectangle", "parallelogram", "rhombus", "trapezium", "kite"];

/** A quadrilateral's shape: corners anticlockwise from corner 0, before turning. */
type QuadShape = { kind: QuadKind; a: number; b: number; c: number; d: number };

/**
 * Corners (cm), anticlockwise. Side i joins corner i and corner i + 1.
 * square a; rectangle a by b; parallelogram base a, slant side b at c°; rhombus side a at c°;
 * trapezium base a, top b, height c, top starting d along; kite top length a, bottom length b, half width c.
 */
function quadLocal(s: QuadShape): Pt[] {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  switch (s.kind) {
    case "square": return [{ x: 0, y: 0 }, { x: s.a, y: 0 }, { x: s.a, y: s.a }, { x: 0, y: s.a }];
    case "rectangle": return [{ x: 0, y: 0 }, { x: s.a, y: 0 }, { x: s.a, y: s.b }, { x: 0, y: s.b }];
    case "parallelogram": {
      const o = { x: s.b * Math.cos(rad(s.c)), y: s.b * Math.sin(rad(s.c)) };
      return [{ x: 0, y: 0 }, { x: s.a, y: 0 }, add({ x: s.a, y: 0 }, o), o];
    }
    case "rhombus": {
      const o = { x: s.a * Math.cos(rad(s.c)), y: s.a * Math.sin(rad(s.c)) };
      return [{ x: 0, y: 0 }, { x: s.a, y: 0 }, add({ x: s.a, y: 0 }, o), o];
    }
    case "trapezium": return [{ x: 0, y: 0 }, { x: s.a, y: 0 }, { x: s.d + s.b, y: s.c }, { x: s.d, y: s.c }];
    case "kite": return [{ x: 0, y: s.a }, { x: -s.c, y: 0 }, { x: 0, y: -s.b }, { x: s.c, y: 0 }];
  }
}
/** The marks each kind carries: dashes, arrows and squares per side or corner. */
function quadMarks(kind: QuadKind): { ticks: number[]; arrows: number[]; rights: boolean[] } {
  const none = [0, 0, 0, 0], no = [false, false, false, false], all = [true, true, true, true];
  switch (kind) {
    case "square": return { ticks: [1, 1, 1, 1], arrows: none, rights: all };
    case "rectangle": return { ticks: [1, 2, 1, 2], arrows: none, rights: all };
    case "parallelogram": return { ticks: [1, 2, 1, 2], arrows: [1, 2, 1, 2], rights: no };
    case "rhombus": return { ticks: [1, 1, 1, 1], arrows: [1, 2, 1, 2], rights: no };
    case "trapezium": return { ticks: none, arrows: [1, 0, 1, 0], rights: no };
    case "kite": return { ticks: [1, 2, 2, 1], arrows: none, rights: no };
  }
}
function drawQuadShape(r: Random, kind: QuadKind): QuadShape {
  switch (kind) {
    case "square": return { kind, a: half(r, 2.5, 3.5), b: 0, c: 0, d: 0 };
    case "rectangle": return { kind, a: half(r, 3.5, 5), b: half(r, 2, 3), c: 0, d: 0 };
    case "parallelogram": return { kind, a: half(r, 3, 4.5), b: half(r, 2, 3), c: r.pick([55, 60, 65, 70, 110, 115, 120, 125]), d: 0 };
    case "rhombus": return { kind, a: half(r, 2.5, 3.5), b: 0, c: r.pick([55, 60, 65, 70, 110, 115, 120, 125]), d: 0 };
    case "trapezium": return { kind, a: half(r, 4, 5.5), b: half(r, 1.5, 3.5), c: half(r, 2, 3), d: half(r, 0.5, 2.5) };
    case "kite": return { kind, a: half(r, 1, 2), b: half(r, 2.5, 3.5), c: half(r, 1.5, 2), d: 0 };
  }
}
/** Every rule a quadrilateral's shape keeps: it is the kind it says, and looks no more special than its marks. */
function quadShapeProblems(s: QuadShape, pts: Pt[]): string[] {
  const out: string[] = [];
  const L = sideLens(pts), A = angles(pts);
  const m = quadMarks(s.kind);
  const dir = (i: number) => sub(pts[(i + 1) % 4], pts[i]);
  for (let i = 0; i < 4; i++)
    for (let j = i + 1; j < 4; j++) {
      const sameTick = m.ticks[i] > 0 && m.ticks[i] === m.ticks[j];
      if (sameTick && !near(L[i], L[j])) out.push("Sides with the same dashes are not equal.");
      if (!sameTick && Math.abs(L[i] - L[j]) < 0.5) out.push("Sides with different marks differ by at least 5 mm.");
      const par = Math.abs(cross(unit(dir(i)), unit(dir(j))));
      const sameArrow = m.arrows[i] > 0 && m.arrows[i] === m.arrows[j];
      if (sameArrow && par > 1e-9) out.push("Sides with the same arrows are not parallel.");
      if ((s.kind === "trapezium" || s.kind === "kite") && !sameArrow && j === i + 2 && par < 0.17) out.push("Sides with no arrows are clearly not parallel.");
    }
  A.forEach((a, i) => {
    if (m.rights[i] && !near(a, 90)) out.push("A marked right angle is not 90°.");
    if (!m.rights[i] && Math.abs(a - 90) < 15) out.push("An angle with no square is at least 15° from 90°.");
  });
  if (minAngle(pts) < 35) out.push("Every angle is at least 35°.");
  return out;
}

/* gm2.02-name-quadrilateral */

export type NameQuadV = QuadShape & { level: number; rot: number; flip: boolean };

const nameQuadPoints = (v: NameQuadV) => turn(quadLocal(v), v.rot, v.flip);
function nameQuadSpec(v: NameQuadV, sketch?: number): Spec {
  const m = quadMarks(v.kind);
  return shapeSpec({ verts: nameQuadPoints(v).map((p, i) => ({ id: `v${i + 1}`, label: "", p })), ...m, margin: 0.5, sketch });
}
const NAME_QUAD_KINDS: Record<number, QuadKind[]> = { 1: ["square", "rectangle"], 2: ["trapezium", "parallelogram"], 3: ["rhombus", "kite"], 4: QUAD_KINDS };

export const nameQuadrilateral: QuestionFamily<NameQuadV> = {
  id: "gm2.02-name-quadrilateral",
  version: 1,
  objective: "GM2.02",
  title: "Name a quadrilateral from its marks",
  starterForm: true,
  levels: [
    { level: 1, name: "Right angles", adds: "Squares and rectangles: read the dashes and the small squares." },
    { level: 2, name: "Parallel sides", adds: "Arrows show parallel sides: one pair (trapezium) or two (parallelogram)." },
    { level: 3, name: "Equal sides", adds: "Rhombus or kite: which sides the equal dashes are on." },
    { level: 4, name: "Any of the six, turned", adds: "All six names, turned any way (a square on its corner is still a square)." },
  ],
  draw(r, level) {
    const kind = r.pick(NAME_QUAD_KINDS[level]);
    return until(() => ({ ...drawQuadShape(r, kind), level, rot: level === 4 ? r.pick([...ROTS, 45, 135]) : r.pick([0, 0, 0, 180, 90, 15, -15]), flip: r.chance(0.5) }), (v) => !this.problems(v, level).length);
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level || !NAME_QUAD_KINDS[level].includes(v.kind)) out.push("The values are for another level.");
    out.push(...quadShapeProblems(v, nameQuadPoints(v)), ...fitProblems(nameQuadSpec(v)));
    return out;
  },
  answer: (v) => v.kind,
  check: (v) => quadNameFromRead(readSpec(nameQuadSpec(v), ["v1", "v2", "v3", "v4"])),
  key: (v) => `${v.kind}|${v.a}|${v.b}|${v.c}|${v.d}|${v.rot}|${v.flip ? 1 : 0}`,
  features: (v) => ({ kind: v.kind, turned: v.rot % 90 === 0 ? "square on" : "tilted" }),
  card(v, template, level) {
    const help = helpOf(template), lv = level ?? v.level;
    if (starterOf(template)) return starterOn(template)("Name this quadrilateral.", diagram("construction", nameQuadSpec(v, sketchOf(template))), answerLine(v.kind));
    const items: Item[] = [];
    if (formOf(template) === "card") items.push(text("Write down the name of this quadrilateral."));
    items.push(diagram("construction", nameQuadSpec(v, sketchOf(template))));
    if (help === "full") items.push(text(lv === 1 ? "Count the dashes and the squares." : "Read the dashes, arrows and squares."));
    if (help === "frame") items.push(steps(["Sides:", "Parallel:", "Angles:", "Name it:"]));
    items.push(working(8), answerLine(v.kind));
    return card(items);
  },
  checkTemplate,
};

/* Lettered quadrilaterals: gm2.02-mark-quadrilateral, gm2.02-quadrilateral-notation, gm2.02-quadrilateral-words */

export type LetteredQuad = QuadShape & { letters: string; start: number; rot: number; flip: boolean };

/** Corners in letter order: letter 0 goes on shape corner `start`, then on round anticlockwise. */
function letteredQuadPoints(v: LetteredQuad): Pt[] {
  const local = turn(quadLocal(v), v.rot, v.flip);
  return [0, 1, 2, 3].map((i) => local[(v.start + i) % 4]);
}
/** The shape's marks moved to letter order. */
function letteredQuadMarks(v: LetteredQuad) {
  const m = quadMarks(v.kind);
  const mv = <T,>(xs: T[]) => [0, 1, 2, 3].map((i) => xs[(v.start + i) % 4]);
  return { ticks: mv(m.ticks), arrows: mv(m.arrows), rights: mv(m.rights) };
}
const quadSide = (letters: string, i: number) => letters[i] + letters[(i + 1) % 4];
/** Side i named from its far end (DC for side CD): a parallel side read the same way as the side it matches. */
const quadSideBack = (letters: string, i: number) => letters[(i + 1) % 4] + letters[i];

/** The description a "mark it" card gives, in the lesson's words (GM2.02 stage 2). */
function quadDescription(v: LetteredQuad, longer = false): string {
  const L = v.letters, s = (i: number) => it(quadSide(L, i)), sb = (i: number) => it(quadSideBack(L, i));
  const m = letteredQuadMarks(v);
  switch (v.kind) {
    case "square": return `${s(0)} = ${s(1)} = ${s(2)} = ${s(3)}. All four angles are${NB}90°.`;
    case "rectangle": {
      const long = sideLens(letteredQuadPoints(v))[0] > sideLens(letteredQuadPoints(v))[1] ? 0 : 1;
      const tail = longer ? ` ${s(long)} is longer than ${s(1 - long)}.` : "";
      return `${s(0)} = ${s(2)} and ${s(1)} = ${s(3)}. All four angles are${NB}90°.${tail}`;
    }
    case "rhombus": return `${s(0)} = ${s(1)} = ${s(2)} = ${s(3)}. No angle${NB}is${NB}90°.`;
    case "parallelogram": return parallelogramWords(v);
    case "trapezium": {
      const p = m.arrows.findIndex((a) => a > 0);
      const q = (p + 1) % 4;
      return `${s(p)} is parallel to ${sb((p + 2) % 4)}, but ${s(q)} and ${sb((q + 2) % 4)} are not.`;
    }
    case "kite": {
      // The two corners where equal sides meet: sides k − 1 and k carry the same dashes.
      const k = [0, 1, 2, 3].find((i) => m.ticks[i] === 1 && m.ticks[(i + 3) % 4] === 1)!;
      const k2 = (k + 2) % 4;
      return `${it(L[k] + L[(k + 1) % 4])} = ${it(L[k] + L[(k + 3) % 4])} and ${it(L[(k + 1) % 4] + L[k2])} = ${it(L[(k + 3) % 4] + L[k2])}.`;
    }
  }
}
function parallelogramWords(v: LetteredQuad): string {
  const L = v.letters, s = (i: number) => it(quadSide(L, i)), sb = (i: number) => it(quadSideBack(L, i));
  const len = sideLens(letteredQuadPoints(v));
  const long = len[0] > len[1] ? 0 : 1;
  return `${s(0)} is parallel to ${sb(2)}. ${sb(3)} is parallel to ${s(1)}. ${s(long)} is longer than ${s(1 - long)}. No angle${NB}is${NB}90°.`;
}

/** Reads a description back: which sides are equal, parallel, how many right angles. Then names the shape. */
function nameFromQuadWords(words: string, letters: string): string {
  const plain = words.replace(/\*/g, "").replace(/\u00a0/g, " ");
  const sideIdx = (s: string) => [0, 1, 2, 3].find((i) => [quadSide(letters, i), quadSideBack(letters, i)].includes(s)) ?? -1;
  const eqGroups: number[][] = [];
  for (const sentence of plain.split(/\.\s*|,\s*| and /)) {
    const m = sentence.match(/^\s*([A-Z]{2})( = [A-Z]{2})+\s*$/);
    if (m) eqGroups.push(sentence.trim().split(" = ").map(sideIdx));
  }
  const parallel = [...plain.matchAll(/([A-Z]{2}) is parallel to ([A-Z]{2})/g)].map((m) => [sideIdx(m[1]), sideIdx(m[2])]);
  const notParallel = /but ([A-Z]{2}) and ([A-Z]{2}) are not/.test(plain);
  const fourRight = /All four angles are 90°/.test(plain);
  const allEq = eqGroups.some((g) => g.length === 4);
  if (fourRight) return allEq ? "square" : "rectangle";
  const parPairs = parallel.length;
  if (allEq) return "rhombus";
  if (parPairs === 2) return "parallelogram";
  if (parPairs === 1 && notParallel) return "trapezium";
  const adjacentPairs = eqGroups.filter((g) => g.length === 2 && (Math.abs(g[0] - g[1]) === 1 || Math.abs(g[0] - g[1]) === 3)).length;
  if (adjacentPairs === 2) return "kite";
  return "quadrilateral";
}

/* gm2.02-mark-quadrilateral */

export type MarkQuadV = LetteredQuad & { level: number };
const MARK_QUAD_KINDS: Record<number, QuadKind[]> = { 1: ["square", "rectangle"], 2: ["kite", "trapezium"], 3: ["rhombus", "parallelogram"] };

function markQuadSpec(v: MarkQuadV, sketch?: number): Spec {
  const m = letteredQuadMarks(v);
  // A rhombus's description gives only its equal sides and no right angles, so only the dashes are its marks.
  const arrows = v.kind === "rhombus" ? [0, 0, 0, 0] : m.arrows;
  const ticks = v.kind === "parallelogram" ? [0, 0, 0, 0] : m.ticks;
  return shapeSpec({ verts: letteredQuadPoints(v).map((p, i) => ({ id: v.letters[i], label: v.letters[i], p })), ticks, arrows, rights: m.rights, answerMarks: true, margin: 0.6, sketch });
}

export const markQuadrilateral: QuestionFamily<MarkQuadV> = {
  id: "gm2.02-mark-quadrilateral",
  version: 1,
  objective: "GM2.02",
  title: "Mark a quadrilateral from its notation, then name it",
  levels: [
    { level: 1, name: "Square and rectangle", adds: "Equal sides and four right angles to mark." },
    { level: 2, name: "Kite and trapezium", adds: "Equal sides next to each other, or one pair of parallel sides." },
    { level: 3, name: "Rhombus and parallelogram", adds: "Four equal sides or two pairs of parallel sides, with no right angles." },
  ],
  draw(r, level) {
    const kind = r.pick(MARK_QUAD_KINDS[level]);
    return until(() => ({ ...drawQuadShape(r, kind), level, letters: r.pick(QUADS), start: r.int(0, 3), rot: r.pick([0, 0, 0, 180, 90, 15, -15]), flip: r.chance(0.5) }), (v) => !this.problems(v, level).length);
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level || !MARK_QUAD_KINDS[level].includes(v.kind)) out.push("The values are for another level.");
    const pts = letteredQuadPoints(v);
    out.push(...quadShapeProblems(v, pts), ...fitProblems(markQuadSpec(v)));
    // Letters go round the shape in order (anticlockwise or, flipped, clockwise): never across the inside.
    if (Math.abs(cross(sub(pts[1], pts[0]), sub(pts[2], pts[1]))) < 1e-9) out.push("The letters do not go round the shape.");
    return out;
  },
  answer: (v) => v.kind,
  check: (v) => nameFromQuadWords(quadDescription(v), v.letters),
  key: (v) => `${v.kind}|${v.a}|${v.b}|${v.c}|${v.d}|${v.letters}|${v.start}|${v.rot}|${v.flip ? 1 : 0}`,
  features: (v) => ({ kind: v.kind, start: v.start }),
  card(v, template) {
    const help = helpOf(template);
    const first = it(quadSide(v.letters, 0));
    const markPart = help === "full" ? part(`Mark the quadrilateral. Start with side ${first}.`) : help === "frame" ? part("Mark the quadrilateral.", [steps(["Find each side.", "Equal sides.", "Parallel sides.", "Right angles."])]) : part("Mark the quadrilateral.");
    return card([
      text(quadDescription(v)),
      diagram("construction", markQuadSpec(v)),
      markPart,
      part("Write down its name.", [working(8), answerLine(v.kind)]),
    ]);
  },
  checkTemplate,
};

/* gm2.02-quadrilateral-notation */

export type QuadNotationV = LetteredQuad & { level: number; given: number; back: boolean };
const NOTATION_KINDS: Record<number, QuadKind[]> = { 1: ["trapezium", "parallelogram"], 2: ["kite", "rectangle", "parallelogram"], 3: ["parallelogram"] };

function quadNotationSpec(v: QuadNotationV, sketch?: number): Spec {
  const m = letteredQuadMarks(v);
  return shapeSpec({ verts: letteredQuadPoints(v).map((p, i) => ({ id: v.letters[i], label: v.letters[i], p })), ...m, margin: 0.6, sketch });
}
/** The given side as printed (in letter order, or read from its far end). */
const givenName = (v: QuadNotationV, i: number) => (v.back ? quadSideBack(v.letters, i) : quadSide(v.letters, i));
/** A partner side named to match the given one: an opposite side read the same way; a side next to it from the
 * corner they share (KL = KN). */
function partnerName(v: QuadNotationV, given: number, partner: number, pts: Pt[]): string {
  const L = v.letters;
  const g = v.back ? [(given + 1) % 4, given] : [given, (given + 1) % 4];
  if ((partner + 2) % 4 === given) {
    const gd = sub(pts[g[1]], pts[g[0]]);
    const pd = sub(pts[(partner + 1) % 4], pts[partner]);
    return dot(gd, pd) > 0 ? quadSide(L, partner) : quadSideBack(L, partner);
  }
  const shared = [partner, (partner + 1) % 4].find((c) => c === given || c === (given + 1) % 4)!;
  const other = shared === partner ? (partner + 1) % 4 : partner;
  return L[shared] + L[other];
}
/** The questions a card asks: the side with the same arrows, the side with the same dashes. */
function notationAsks(v: QuadNotationV): { kind: "parallel" | "equal"; given: number; partner: number }[] {
  const m = letteredQuadMarks(v);
  const partnerBy = (marks: number[], g: number) => [0, 1, 2, 3].find((j) => j !== g && marks[j] > 0 && marks[j] === marks[g]) ?? -1;
  const withArrow = [0, 1, 2, 3].filter((i) => m.arrows[i] > 0);
  const withTick = [0, 1, 2, 3].filter((i) => m.ticks[i] > 0);
  if (v.level === 1) { const g = withArrow[v.given % withArrow.length]; return [{ kind: "parallel", given: g, partner: partnerBy(m.arrows, g) }]; }
  if (v.level === 2) { const g = withTick[v.given % withTick.length]; return [{ kind: "equal", given: g, partner: partnerBy(m.ticks, g) }]; }
  const g = v.given % 4, h = (g + 1) % 4;
  return [{ kind: "parallel", given: g, partner: partnerBy(m.arrows, g) }, { kind: "equal", given: h, partner: partnerBy(m.ticks, h) }];
}

export const quadrilateralNotation: QuestionFamily<QuadNotationV> = {
  id: "gm2.02-quadrilateral-notation",
  version: 1,
  objective: "GM2.02",
  title: "Read a quadrilateral's marks in notation",
  starterForm: true,
  levels: [
    { level: 1, name: "Parallel sides", adds: "Read the arrows: AB is parallel to DC." },
    { level: 2, name: "Equal sides", adds: "Read the dashes: AD = BC, or KL = KN on a kite." },
    { level: 3, name: "Both", adds: "Two sentences from one parallelogram: a parallel side and an equal side." },
  ],
  draw(r, level) {
    const kind = r.pick(NOTATION_KINDS[level]);
    return until(() => ({ ...drawQuadShape(r, kind), level, letters: r.pick(QUADS), start: r.int(0, 3), rot: r.pick([0, 0, 0, 180, 90, 15, -15]), flip: r.chance(0.5), given: r.int(0, 3), back: r.chance(0.25) }), (v) => !this.problems(v, level).length);
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level || !NOTATION_KINDS[level].includes(v.kind)) out.push("The values are for another level.");
    out.push(...quadShapeProblems(v, letteredQuadPoints(v)), ...fitProblems(quadNotationSpec(v)));
    if (notationAsks(v).some((a) => a.partner < 0)) out.push("Every side asked about has a partner.");
    return out;
  },
  answer(v) {
    const pts = letteredQuadPoints(v);
    return notationAsks(v).map((a) => it(partnerName(v, a.given, a.partner, pts))).join(" and ");
  },
  check(v) {
    // Measured from the drawing: the side parallel to (or as long as) the given one, among the other three.
    const pts = letteredQuadPoints(v), L = sideLens(pts);
    const dir = (i: number) => unit(sub(pts[(i + 1) % 4], pts[i]));
    return notationAsks(v)
      .map((a) => {
        const found = [0, 1, 2, 3].filter((j) => j !== a.given && (a.kind === "parallel" ? Math.abs(cross(dir(j), dir(a.given))) < 1e-9 : near(L[j], L[a.given])));
        return found.length === 1 ? it(partnerName(v, a.given, found[0], pts)) : "unclear";
      })
      .join(" and ");
  },
  key: (v) => `${v.level}|${v.kind}|${v.a}|${v.b}|${v.c}|${v.d}|${v.letters}|${v.start}|${v.rot}|${v.flip ? 1 : 0}|${notationAsks(v).map((a) => a.given).join(",")}|${v.back ? 1 : 0}`,
  features: (v) => ({ kind: v.kind, back: v.back ? 1 : 0 }),
  card(v, template) {
    const help = helpOf(template);
    const pts = letteredQuadPoints(v);
    const asks = notationAsks(v);
    if (starterOf(template)) {
      const lines = asks.map((a) => answerLine(it(partnerName(v, a.given, a.partner, pts)), "", a.kind === "parallel" ? `${it(givenName(v, a.given))} is parallel to` : `${it(givenName(v, a.given))} =`));
      return starterOn(template)(asks.length > 1 ? "Complete each sentence." : "Complete the sentence.", diagram("construction", quadNotationSpec(v, sketchOf(template))), lines[0], ...lines.slice(1));
    }
    const items: Item[] = [diagram("construction", quadNotationSpec(v, sketchOf(template))), text(asks.length > 1 ? "Use the marks to complete each sentence." : "Use the marks to complete the sentence.")];
    if (help === "full") items.push(text(v.level === 1 ? "The same arrows show parallel sides." : v.level === 2 ? "The same dashes show equal sides." : "Arrows: parallel. Dashes: equal."));
    items.push(working(8));
    for (const a of asks) items.push(answerLine(it(partnerName(v, a.given, a.partner, pts)), "", a.kind === "parallel" ? `${it(givenName(v, a.given))} is parallel to` : `${it(givenName(v, a.given))} =`));
    return card(items);
  },
  checkTemplate,
};

/* gm2.02-quadrilateral-words */

export type QuadWordsV = LetteredQuad & { level: number; phrase: number };
/** Level 1 descriptions in words, as the check-in cards write them. */
const WORDS: Record<QuadKind, string[]> = {
  square: ["4 equal sides, 4 right angles", "4 right angles and all sides equal", "all four sides equal and every angle 90°", "every angle 90° and 4 equal sides"],
  rectangle: ["4 right angles, only opposite sides equal", "every angle 90°, two long sides and two short sides", "4 right angles, not all sides equal", "every angle 90°, not all sides equal"],
  rhombus: ["4 equal sides, no right angles", "all four sides equal and no angle 90°", "4 equal sides, two pairs of parallel sides, no right angles", "no right angles and all four sides equal"],
  parallelogram: ["two pairs of parallel sides, no right angles, not all sides equal", "opposite sides parallel and equal, no right angles, not all sides equal", "no right angles, two pairs of parallel sides, not all sides equal"],
  trapezium: ["exactly one pair of parallel sides", "one pair of parallel sides, the other pair not parallel", "4 sides, only one pair of parallel sides"],
  kite: ["two pairs of equal sides next to each other, no parallel sides", "two short equal sides next to each other and two long equal sides next to each other", "no parallel sides, two pairs of equal sides next to each other"],
};
/** Level 1 words read back: what each phrase says, then the name. */
function nameFromPlainWords(w: string): string {
  const right = /4 right angles|every angle 90°/.test(w);
  const allEq = /4 equal sides|all sides equal|all four sides equal/.test(w) && !/not all sides equal/.test(w);
  if (right) return allEq ? "square" : "rectangle";
  if (allEq) return "rhombus";
  if (/two pairs of parallel sides|opposite sides parallel/.test(w)) return "parallelogram";
  if (/one pair of parallel sides/.test(w)) return "trapezium";
  if (/next to each other/.test(w)) return "kite";
  return "quadrilateral";
}

export const quadrilateralWords: QuestionFamily<QuadWordsV> = {
  id: "gm2.02-quadrilateral-words",
  version: 1,
  objective: "GM2.02",
  title: "Name a quadrilateral from a description",
  levels: [
    { level: 1, name: "In words", adds: "The facts in words: 4 equal sides, 4 right angles." },
    { level: 2, name: "In notation", adds: "The facts in notation: ABCD has AB = DC, AB is parallel to DC." },
  ],
  draw(r, level) {
    const kind = r.pick(QUAD_KINDS);
    return until(() => ({ ...drawQuadShape(r, kind), level, letters: r.pick(QUADS), start: r.int(0, 3), rot: 0, flip: false, phrase: r.int(0, WORDS[kind].length - 1) }), (v) => !this.problems(v, level).length);
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    if (v.phrase >= WORDS[v.kind].length) out.push("No such phrase.");
    if (level === 2) out.push(...quadShapeProblems(v, letteredQuadPoints(v)));
    return out;
  },
  answer: (v) => v.kind,
  check: (v) => (v.level === 1 ? nameFromPlainWords(WORDS[v.kind][v.phrase]) : nameFromQuadWords(quadDescription(v, true), v.letters)),
  key: (v) => (v.level === 1 ? `1|${v.kind}|${v.phrase}` : `2|${quadDescription(v, true)}|${v.letters}`),
  features: (v) => ({ kind: v.kind }),
  card(v, template) {
    const ask = formOf(template) === "card" ? [text("Write down the name of this quadrilateral.")] : [];
    const facts = v.level === 1 ? WORDS[v.kind][v.phrase].replace(/^./, (c) => c.toUpperCase()) + "." : `${it(v.letters)}: ${quadDescription(v, true)}`;
    return card([...ask, text(facts), working(8), answerLine(v.kind)]);
  },
  checkTemplate,
};

/* gm2.02-measure-kite: measure a kite, rhombus or parallelogram drawn true size, then name it from the lengths */

type MeasureQuadKind = "kite" | "rhombus" | "parallelogram";
/**
 * kite: short sides a, long sides b, half width c (cm). rhombus: sides a, angle c (degrees, b = a).
 * parallelogram: sides a and b, angle c (degrees). The letters start at corner `start` of the shape as drawn.
 */
export type MeasureKiteV = { level: number; kind: MeasureQuadKind; letters: string; start: number; a: number; b: number; c: number; rot: number; flip: boolean };
/** A kite with short sides a and long sides b, half width c: top (0, √(a²−c²)), bottom (0, −√(b²−c²)). */
const kiteFromSides = (a: number, b: number, c: number): Pt[] => [{ x: 0, y: Math.sqrt(a * a - c * c) }, { x: -c, y: 0 }, { x: 0, y: -Math.sqrt(b * b - c * c) }, { x: c, y: 0 }];
/** A parallelogram with sides a (along the base) and b, the angle at the first corner c degrees. */
const parallelogramFrom = (a: number, b: number, c: number): Pt[] => {
  const d = rotate({ x: b, y: 0 }, c);
  return [{ x: 0, y: 0 }, { x: a, y: 0 }, add({ x: a, y: 0 }, d), d];
};
const measureQuadLocal = (v: MeasureKiteV): Pt[] => (v.kind === "kite" ? kiteFromSides(v.a, v.b, v.c) : parallelogramFrom(v.a, v.kind === "rhombus" ? v.a : v.b, v.c));
/** Side lengths of the shape round from corner 0 as built: kite a, b, b, a; parallelogram a, b, a, b. */
const measureQuadSides = (v: MeasureKiteV): number[] => (v.kind === "kite" ? [v.a, v.b, v.b, v.a] : v.kind === "rhombus" ? [v.a, v.a, v.a, v.a] : [v.a, v.b, v.a, v.b]);
const kitePoints = (v: MeasureKiteV): Pt[] => {
  const local = turn(measureQuadLocal(v), v.rot, v.flip);
  return [0, 1, 2, 3].map((i) => local[(v.start + i) % 4]);
};
const kiteSpec = (v: MeasureKiteV) => shapeSpec({ verts: kitePoints(v).map((p, i) => ({ id: v.letters[i], label: v.letters[i], p })), margin: 0.6 });
const kiteLengths = (v: MeasureKiteV) => [0, 1, 2, 3].map((i) => measureQuadSides(v)[(v.start + i) % 4]);
/** A quadrilateral's name from its measured sides (cm, to 1 mm) and angles: the second way of naming it. */
function quadNameFromMeasures(m: number[], ang: number[]): string {
  const square = ang.every((x) => Math.abs(x - 90) < 1);
  if (m.every((x) => x === m[0])) return square ? "square" : "rhombus";
  if (m[0] === m[2] && m[1] === m[3]) return square ? "rectangle" : "parallelogram";
  if ([0, 1, 2, 3].filter((i) => m[i] === m[(i + 1) % 4]).length === 2 && m[0] !== m[2]) return "kite";
  return "quadrilateral";
}
const MEASURE_ROTS = Array.from({ length: 24 }, (_, i) => i * 15);

export const measureKite: QuestionFamily<MeasureKiteV> = {
  id: "gm2.02-measure-kite",
  version: 1,
  objective: "GM2.02",
  title: "Measure the sides of a quadrilateral, then name it",
  levels: [
    { level: 1, name: "Whole centimetres", adds: "Every side is a whole number of centimetres (2 to 6 cm): a kite, rhombus or parallelogram, named from its lengths." },
    { level: 2, name: "Half centimetres", adds: "Some sides end in half a centimetre (5 mm)." },
  ],
  draw(r, level) {
    // The kind is chosen first (a third each), so a kind that is harder to fit is not drawn less often.
    const kind = r.pick(["kite", "rhombus", "parallelogram"] as const);
    const len = (lo: number, hi: number) => (level === 1 ? r.int(lo, hi) : half(r, lo, hi));
    return until(() => {
      const base = { level, kind, letters: r.pick(QUADS), start: r.int(0, 3), flip: r.chance(0.5) };
      // A kite's half width is not measured, so it is any whole millimetre that keeps the corners clear.
      if (kind === "kite") return { ...base, a: len(2, 5), b: len(3, 6), c: r.int(10, 25) / 10, rot: r.pick(MEASURE_ROTS) };
      // A rhombus with sides over 4.5 cm and corners clear of 90° does not fit a card.
      const a = kind === "rhombus" ? len(2, level === 1 ? 4 : 4.5) : len(2, 6), b = kind === "rhombus" ? a : len(2, 6);
      return { ...base, a, b, c: r.pick([50, 55, 60, 65, 70, 75, 105, 110, 115, 120, 125, 130]), rot: r.pick(MEASURE_ROTS) };
    }, (v) => !this.problems(v, level).length);
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const sides = measureQuadSides(v);
    if (sides.some((x) => x < 2 || x > 6)) out.push("Sides are 2 to 6 cm.");
    if (level === 1 && sides.some((x) => !Number.isInteger(x))) out.push("Level 1 sides are whole centimetres.");
    if (level === 2 && sides.every((x) => Number.isInteger(x))) out.push("Level 2 has a side ending in half a centimetre.");
    if (sides.some((x) => !Number.isInteger(x * 2))) out.push("Sides are whole or half centimetres.");
    if (v.kind === "kite") {
      if (v.b - v.a < 1) out.push("The long sides are at least 1 cm longer than the short ones.");
      if (v.c >= v.a - 0.3) out.push("The kite's half width is less than its short side.");
    } else {
      if (v.kind === "rhombus" && v.b !== v.a) out.push("A rhombus has four equal sides.");
      if (v.kind === "parallelogram" && Math.abs(v.a - v.b) < 1) out.push("A parallelogram's sides differ by at least 1 cm, so it never looks like a rhombus.");
    }
    const pts = kitePoints(v);
    const drawn = sideLens(pts);
    kiteLengths(v).forEach((x, i) => {
      if (!near(drawn[i], x, 1e-6)) out.push("The drawing does not have the sides the answer gives.");
    });
    // Angles clearly not 90°, so a rhombus is never a square and a parallelogram never a rectangle.
    if (minAngle(pts) < 35 || angles(pts).some((x) => Math.abs(x - 90) < 10)) out.push("No thin corners and no corner near 90°.");
    out.push(...fitProblems(kiteSpec(v)));
    return out;
  },
  answer: (v) => `${kiteLengths(v).map((x, i) => `${it(quadSide(v.letters, i))} = ${x} cm`).join(", ")}, ${v.kind}`,
  check(v) {
    // Measure the drawn shape to the nearest millimetre, then name it from the measures alone.
    const pts = kitePoints(v);
    const m = sideLens(pts).map((x) => Math.round(x * 10) / 10);
    return `${m.map((x, i) => `${it(quadSide(v.letters, i))} = ${x} cm`).join(", ")}, ${quadNameFromMeasures(m, angles(pts))}`;
  },
  key: (v) => `${v.kind}|${v.letters}|${v.start}|${v.a}|${v.b}|${v.c}|${v.rot}|${v.flip ? 1 : 0}`,
  features: (v) => ({ kind: v.kind, start: v.start, turned: v.rot === 0 ? "upright" : "turned" }),
  card(v) {
    // GM2.02 Q6 "Measure, then name": the lesson's card prints no help, so every help and form print this card.
    return card([
      text("This quadrilateral is drawn accurately."),
      diagram("construction", kiteSpec(v)),
      part("Measure each side.", kiteLengths(v).map((x, i) => answerLine(String(x), " cm", `${it(quadSide(v.letters, i))} =`))),
      part("Write down the name of the quadrilateral.", [answerLine(v.kind)]),
    ]);
  },
  checkTemplate,
};

/* ------------------------------------------------------------------------------------------------------------ */
/* GM2.03 lines and sides on a centimetre grid                                                                  */

const GRID_W = 8;
/** A drawing on a centimetre grid: points at whole centimetres. */
function gridSpec(w: number, h: number, points: SpecPoint[], objects: SpecObject[]): Spec {
  return { widthCm: w, heightCm: h, grid: "cm", border: false, points, objects };
}
/** Moves written as a pupil counts them: "4 right, 1 up", "3 up", "2 right, 3 down". */
function movesText(m: Pt): string {
  const parts: string[] = [];
  if (m.x) parts.push(`${Math.abs(m.x)} ${m.x > 0 ? "right" : "left"}`);
  if (m.y) parts.push(`${Math.abs(m.y)} ${m.y > 0 ? "up" : "down"}`);
  return parts.join(", ");
}
const gcd = (a: number, b: number): number => (b === 0 ? Math.abs(a) : gcd(b, a % b));
/** A direction going right (or straight up): (2, −1) not (−2, 1). */
const rightward = (m: Pt): Pt => (m.x < 0 || (m.x === 0 && m.y < 0) ? mul(m, -1) : m);

/* gm2.03-parallel-perpendicular-lines */

type GridLine = { name: string; p: Pt; q: Pt; label: Pt };
export type LinesV = { level: number; lines: GridLine[]; par: string; perp: string; h: number };

const SLANTS: Pt[] = [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }, { x: 3, y: 1 }, { x: 1, y: 3 }, { x: 3, y: 2 }, { x: 2, y: 3 }];
const LINES_H = 5;
/** Moves long enough to see (at least 2 cm): 1 right 1 up becomes 2 or 3 right and up, as the lesson draws it. */
const long = (r: Random, m: Pt): Pt => (len(m) >= 2 ? m : mul(m, r.int(2, 3)));

/** Places four lines with these moves on the grid, none touching another, each letter by one end. */
function placeLines(r: Random, moves: Pt[], names: string[], h: number): GridLine[] | null {
  const lines: GridLine[] = [];
  for (let n = 0; n < moves.length; n++) {
    const m = moves[n];
    let ok: GridLine | null = null;
    for (let t = 0; t < 40 && !ok; t++) {
      const p = { x: r.int(Math.max(0, -m.x), Math.min(GRID_W, GRID_W - m.x)), y: r.int(Math.max(0, -m.y), Math.min(h, h - m.y)) };
      const q = add(p, m);
      if (onEdge(p, q, h) || lines.some((l) => segSegDist(p, q, l.p, l.q) < 0.9 || segDist(l.label, p, q) < 0.6)) continue;
      const u = unit(m);
      for (const [end, s] of [[p, -1], [q, 1]] as const) {
        const label = add(end, mul(u, s * 0.45));
        if (label.x < 0.25 || label.x > GRID_W - 0.25 || label.y < 0.3 || label.y > h - 0.3) continue;
        if ([...lines.map((l) => [l.p, l.q] as const), [p, q] as const].some(([a, b], i) => segDist(label, a, b) < (i === lines.length ? 0.3 : 0.6))) continue;
        if (lines.some((l) => dist(l.label, label) < 0.8)) continue;
        ok = { name: names[n], p, q, label: { x: r3(label.x), y: r3(label.y) } };
        break;
      }
    }
    if (!ok) return null;
    lines.push(ok);
  }
  return lines;
}
const sameWay = (a: Pt, b: Pt) => cross(a, b) === 0;
/** A line lying along the grid's outer edge, where it is hard to see. */
const onEdge = (p: Pt, q: Pt, h: number) => (p.x === q.x && (p.x === 0 || p.x === GRID_W)) || (p.y === q.y && (p.y === 0 || p.y === h));
const atRight = (a: Pt, b: Pt) => dot(a, b) === 0;

export const parallelPerpendicularLines: QuestionFamily<LinesV> = {
  id: "gm2.03-parallel-perpendicular-lines",
  version: 1,
  objective: "GM2.03",
  title: "Find parallel and perpendicular lines on a grid",
  levels: [
    { level: 1, name: "Straight across and up", adds: "Line a goes straight across or straight up; the parallel line may be a different length." },
    { level: 2, name: "Slanting lines", adds: "Line a slants: count its moves right and up (or down)." },
    { level: 3, name: "Near misses and doubles", adds: "The other line nearly matches (one square out), and the parallel line may be double the moves." },
  ],
  draw(r, level) {
    let a: Pt, par: Pt, perp: Pt, other: Pt;
    if (level === 1) {
      const across = r.chance(0.5);
      a = across ? { x: r.int(3, 6), y: 0 } : { x: 0, y: r.int(3, 4) };
      par = across ? { x: r.int(2, 6), y: 0 } : { x: 0, y: r.int(2, 4) };
      perp = across ? { x: 0, y: r.int(2, 4) } : { x: r.int(2, 6), y: 0 };
      const s = r.pick(SLANTS);
      other = long(r, { x: s.x, y: r.chance(0.5) ? s.y : -s.y });
    } else {
      const s = r.pick(SLANTS);
      const base = { x: s.x, y: r.chance(0.5) ? s.y : -s.y };
      a = long(r, base);
      par = level === 3 && r.chance(0.5) ? mul(a, 2) : a;
      perp = long(r, rightward({ x: -base.y, y: base.x }));
      if (level === 2) {
        const s2 = r.pick(SLANTS);
        other = long(r, { x: s2.x, y: r.chance(0.5) ? s2.y : -s2.y });
      } else {
        // One square out from the parallel or the perpendicular moves.
        const near1 = r.chance(0.5) ? a : perp;
        const nudge = r.pick([{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }]);
        other = rightward(add(near1, nudge));
      }
    }
    if (other.x === 0 && other.y === 0) return null;
    const names = r.shuffle(["b", "c", "d"]);
    const order = r.shuffle([0, 1, 2, 3]);
    const moves = [a, par, perp, other];
    const named = ["a", ...names];
    const placed = placeLines(r, order.map((i) => moves[i]), order.map((i) => named[i]), LINES_H);
    if (!placed) return null;
    const lines = ["a", "b", "c", "d"].map((nm) => placed.find((l) => l.name === nm)!);
    return { level, lines, par: names[0], perp: names[1], h: LINES_H };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const m = (l: GridLine) => sub(l.q, l.p);
    const a = m(v.lines[0]);
    const others = v.lines.slice(1);
    if (others.filter((l) => sameWay(m(l), a)).length !== 1) out.push("Exactly one line is parallel to a.");
    if (others.filter((l) => atRight(m(l), a)).length !== 1) out.push("Exactly one line is perpendicular to a.");
    if (level === 1 && a.x !== 0 && a.y !== 0) out.push("Level 1 line a goes straight across or up.");
    if (level >= 2 && (a.x === 0 || a.y === 0)) out.push("Line a slants at levels 2 and 3.");
    const neither = others.find((l) => l.name !== v.par && l.name !== v.perp)!;
    const nm = m(neither);
    if (level === 3) {
      const close = (x: Pt, y: Pt) => Math.abs(x.x - y.x) + Math.abs(x.y - y.y) === 1;
      const per = rightward({ x: -a.y, y: a.x });
      if (!close(rightward(nm), rightward(a)) && !close(rightward(nm), per)) out.push("Level 3's other line is one square out from parallel or perpendicular.");
    }
    for (const l of v.lines) for (const k of v.lines) if (l !== k && segSegDist(l.p, l.q, k.p, k.q) < 0.9) out.push("Lines stay at least 9 mm apart.");
    for (const l of v.lines) if (len(m(l)) < 2) out.push("Every line is at least 2 cm long.");
    for (const l of v.lines) if (onEdge(l.p, l.q, v.h)) out.push("No line lies along the edge of the grid.");
    return out;
  },
  answer: (v) => `parallel ${it(v.par)}, perpendicular ${it(v.perp)}`,
  check(v) {
    const m = (l: GridLine) => sub(l.q, l.p);
    const a = m(v.lines[0]);
    const par = v.lines.slice(1).filter((l) => sameWay(m(l), a)).map((l) => l.name).join("");
    const perp = v.lines.slice(1).filter((l) => atRight(m(l), a)).map((l) => l.name).join("");
    return `parallel ${it(par)}, perpendicular ${it(perp)}`;
  },
  key: (v) => v.lines.map((l) => `${l.name}${l.p.x},${l.p.y},${l.q.x},${l.q.y}`).join("|"),
  features: (v) => {
    const a = sub(v.lines[0].q, v.lines[0].p);
    const par = sub(v.lines.find((l) => l.name === v.par)!.q, v.lines.find((l) => l.name === v.par)!.p);
    return { a: a.x === 0 ? "up" : a.y === 0 ? "across" : a.y * a.x > 0 ? "slant up" : "slant down", par: v.par, perp: v.perp, double: len(par) > len(a) * 1.5 ? 1 : 0 };
  },
  card(v, template) {
    const help = helpOf(template);
    const points: SpecPoint[] = v.lines.flatMap((l) => [
      { id: `${l.name}1`, x: l.p.x, y: l.p.y, label: "", labelAt: "auto", mark: "none" },
      { id: `${l.name}2`, x: l.q.x, y: l.q.y, label: "", labelAt: "auto", mark: "none" },
    ]);
    const objects: SpecObject[] = [
      ...v.lines.map((l) => ({ type: "segment", from: `${l.name}1`, to: `${l.name}2` })),
      ...v.lines.map((l) => ({ type: "text", x: l.label.x, y: l.label.y, text: l.name, italic: true })),
    ];
    const items: Item[] = [];
    if (formOf(template) === "card") items.push(text("Here are four lines on a grid. Write the letter of each line."));
    items.push(diagram("construction", gridSpec(GRID_W, v.h, points, objects)));
    const [pa, pe] =
      help === "full" ? [`Parallel (same moves as ${it("a")}): line`, `Perpendicular (right angle with ${it("a")}):`]
      : help === "frame" ? [`Parallel to ${it("a")} (same moves): line`, `Perpendicular to ${it("a")}: line`]
      : [`Parallel to line ${it("a")}: line`, `Perpendicular to line ${it("a")}: line`];
    items.push(answerLine(it(v.par), "", pa), answerLine(it(v.perp), "", pe));
    return card(items);
  },
  checkTemplate,
};

/* gm2.03-parallel-perpendicular-sides */

export type SidesV = { level: number; letters: string; verts: Pt[]; ask: number; h: number };
const SIDES_H = 6;
const TILTS: Pt[] = [{ x: 2, y: 1 }, { x: 1, y: 2 }, { x: 3, y: 1 }, { x: 1, y: 3 }, { x: 1, y: 1 }];
const AXES: Pt[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

/** Corners of a right-angled trapezium or a five-sided shape built on directions u and v (v a quarter turn from u).
 * The side asked about is one of the parallel pair; exactly one side is perpendicular to it. */
function sidesShape(r: Random, u: Pt, five: boolean): { verts: Pt[]; asks: number[] } {
  const v = { x: -u.y, y: u.x };
  const big = Math.abs(u.x) + Math.abs(u.y) > 1;
  if (!five) {
    const k = big ? r.int(2, 3) : r.int(3, 6), m = big ? r.int(1, 2) : r.int(2, 4), j = r.int(1, k - 1);
    const A = { x: 0, y: 0 }, B = mul(u, k), C = add(B, mul(v, m)), D = add(mul(v, m), mul(u, j));
    return { verts: [A, B, C, D], asks: [0, 2] };
  }
  const a = big ? r.int(2, 3) : r.int(3, 5), b = big ? 1 : r.int(1, 3), c = big ? r.int(1, 2) : r.int(1, 3), t = Math.max(b, c) + (big ? 1 : r.int(1, 2)), s = r.int(1, a - 1);
  const U = { x: 0, y: 0 }, V = mul(u, a), W = add(V, mul(v, b)), X = add(mul(u, s), mul(v, t)), Y = mul(v, c);
  return { verts: [U, V, W, X, Y], asks: [1, 4] };
}
function sidesAnswers(v: SidesV): { par: number; perp: number } {
  const n = v.verts.length, d = (i: number) => sub(v.verts[(i + 1) % n], v.verts[i]);
  const others = [...Array(n).keys()].filter((i) => i !== v.ask);
  return { par: others.find((i) => sameWay(d(i), d(v.ask))) ?? -1, perp: others.find((i) => atRight(d(i), d(v.ask))) ?? -1 };
}
const sideName = (v: SidesV, i: number) => v.letters[i] + v.letters[(i + 1) % v.verts.length];
/** The parallel side named the same way as the side asked about (HG for EF, as the lesson writes it). */
function parallelName(v: SidesV, i: number): string {
  const n = v.verts.length, d = (k: number) => sub(v.verts[(k + 1) % n], v.verts[k]);
  return dot(d(i), d(v.ask)) > 0 ? sideName(v, i) : v.letters[(i + 1) % n] + v.letters[i];
}

export const parallelPerpendicularSides: QuestionFamily<SidesV> = {
  id: "gm2.03-parallel-perpendicular-sides",
  version: 1,
  objective: "GM2.03",
  title: "Parallel and perpendicular sides on a grid",
  levels: [
    { level: 1, name: "Four sides, square on", adds: "A four-sided shape with its sides along the grid lines, but one." },
    { level: 2, name: "Five sides, square on", adds: "A five-sided shape: more sides to check." },
    { level: 3, name: "Tilted shapes", adds: "The shape is turned, so parallel sides go the same moves and perpendicular sides slant." },
  ],
  draw(r, level) {
    const u = level === 3 ? (() => { const t = r.pick(TILTS); return r.chance(0.5) ? t : { x: -t.y, y: t.x }; })() : r.pick(AXES);
    const five = level === 2 || (level === 3 && r.chance(0.4));
    const { verts, asks } = sidesShape(r, u, five);
    const xs = verts.map((p) => p.x), ys = verts.map((p) => p.y);
    const w = Math.max(...xs) - Math.min(...xs), h = Math.max(...ys) - Math.min(...ys);
    if (w > GRID_W - 2 || h > SIDES_H - 2) return null;
    const off = { x: r.int(1, GRID_W - 1 - w) - Math.min(...xs), y: r.int(1, SIDES_H - 1 - h) - Math.min(...ys) };
    const placed = verts.map((p) => add(p, off));
    // Letters start at any corner and go round anticlockwise.
    const n = placed.length, s = r.int(0, n - 1);
    const rolled = [...Array(n).keys()].map((i) => placed[(s + i) % n]);
    const ask = (r.pick(asks) - s + n) % n;
    return { level, letters: r.pick(five ? FIVES : QUADS), verts: rolled, ask, h: SIDES_H };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const n = v.verts.length, d = (i: number) => sub(v.verts[(i + 1) % n], v.verts[i]);
    const others = [...Array(n).keys()].filter((i) => i !== v.ask);
    if (others.filter((i) => sameWay(d(i), d(v.ask))).length !== 1) out.push("Exactly one side is parallel to the side asked about.");
    if (others.filter((i) => atRight(d(i), d(v.ask))).length !== 1) out.push("Exactly one side is perpendicular to the side asked about.");
    if (v.verts.some((p) => p.x < 1 || p.x > GRID_W - 1 || p.y < 1 || p.y > v.h - 1)) out.push("Every corner is at least 1 cm inside the grid.");
    if ((level === 2) !== (n === 5) && level !== 3) out.push("Level 1 shapes have four sides, level 2 five.");
    const tilted = d(v.ask).x !== 0 && d(v.ask).y !== 0;
    if ((level === 3) !== tilted) out.push("Only level 3 shapes are tilted.");
    // Convex, letters round in order.
    const turns = v.verts.map((_, i) => cross(d(i), d((i + 1) % n)));
    if (!(turns.every((t) => t > 0) || turns.every((t) => t < 0))) out.push("The shape has no dents and the letters go round it.");
    return out;
  },
  answer(v) {
    const { par, perp } = sidesAnswers(v);
    return `parallel ${it(parallelName(v, par))}, perpendicular ${it(sideName(v, perp))}`;
  },
  check(v) {
    // Counted squares: each side's moves; the same moves (or a multiple, either way round) is parallel; moves
    // (r, u) and (u, −r) or (−u, r) are perpendicular.
    const n = v.verts.length;
    const mv = (i: number) => sub(v.verts[(i + 1) % n], v.verts[i]);
    const g = (m: Pt) => { const k = gcd(m.x, m.y); return { x: m.x / k, y: m.y / k }; };
    const a = g(mv(v.ask));
    let par = "", perp = "";
    for (let i = 0; i < n; i++) {
      if (i === v.ask) continue;
      const b = g(mv(i));
      if (b.x === a.x && b.y === a.y) par = sideName(v, i);
      else if (b.x === -a.x && b.y === -a.y) par = v.letters[(i + 1) % n] + v.letters[i];
      else if ((b.x === a.y && b.y === -a.x) || (b.x === -a.y && b.y === a.x)) perp = sideName(v, i);
    }
    return `parallel ${it(par)}, perpendicular ${it(perp)}`;
  },
  key: (v) => `${v.letters}|${v.verts.map((p) => `${p.x},${p.y}`).join(";")}|${v.ask}`,
  features: (v) => {
    const d = sub(v.verts[(v.ask + 1) % v.verts.length], v.verts[v.ask]);
    return { sides: v.verts.length, asked: d.x === 0 ? "up" : d.y === 0 ? "across" : "slant", start: v.letters[0] };
  },
  card(v, template) {
    const help = helpOf(template);
    const n = v.verts.length;
    const at = (i: number) => {
      const mid = { x: v.verts.reduce((t, p) => t + p.x, 0) / n, y: v.verts.reduce((t, p) => t + p.y, 0) / n };
      return compassOf(sub(v.verts[i], mid));
    };
    const points: SpecPoint[] = v.verts.map((p, i) => ({ id: v.letters[i], x: p.x, y: p.y, label: v.letters[i], labelAt: at(i), mark: "none" }));
    const objects: SpecObject[] = v.verts.map((_, i) => ({ type: "segment", from: v.letters[i], to: v.letters[(i + 1) % n] }));
    const { par, perp } = sidesAnswers(v);
    const asked = it(sideName(v, v.ask));
    const items: Item[] = [];
    if (formOf(template) === "card") items.push(text("Here is a shape on a centimetre grid."));
    items.push(diagram("construction", gridSpec(GRID_W, v.h, points, objects)));
    if (help === "full") items.push(text("Count the moves right and up for each side."));
    if (help === "frame") items.push(text("Same moves: parallel. Meet at a right angle: perpendicular."));
    items.push(
      part(`Write down the side parallel to ${asked}.`, [answerLine(it(parallelName(v, par)))]),
      part(`Write down the side perpendicular to ${asked}.`, [answerLine(it(sideName(v, perp)))]),
    );
    return card(items);
  },
  checkTemplate,
};

/* gm2.03-draw-parallel */

export type DrawParallelV = { level: number; A: Pt; B: Pt; P: Pt; h: number };
const DRAW_H = 6;

export const drawParallel: QuestionFamily<DrawParallelV> = {
  id: "gm2.03-draw-parallel",
  version: 1,
  objective: "GM2.03",
  title: "Draw a line through a point parallel to a line on a grid",
  levels: [
    { level: 1, name: "Straight across or up", adds: "AB goes straight across or straight up the grid." },
    { level: 2, name: "Slanting up", adds: "AB slants up: count its moves right and up." },
    { level: 3, name: "Slanting down", adds: "AB slants down: moves right and down." },
  ],
  draw(r, level) {
    let m: Pt;
    if (level === 1) m = r.chance(0.5) ? { x: r.int(3, 6), y: 0 } : { x: 0, y: r.int(2, 4) };
    else {
      m = { x: r.int(1, 5), y: r.int(1, 3) };
      if (level === 3) m = { x: m.x, y: -m.y };
    }
    const rangeX = [1, GRID_W - 1 - Math.max(0, m.x)], rangeY = [1 + Math.max(0, -m.y), DRAW_H - 1 - Math.max(0, m.y)];
    if (rangeX[0] > rangeX[1] || rangeY[0] > rangeY[1]) return null;
    const A = { x: r.int(rangeX[0], rangeX[1]), y: r.int(rangeY[0], rangeY[1]) };
    const P = { x: r.int(rangeX[0], rangeX[1]), y: r.int(rangeY[0], rangeY[1]) };
    return { level, A, B: add(A, m), P, h: DRAW_H };
  },
  problems(v, level) {
    const out: string[] = [];
    if (v.level !== level) out.push("The values are for another level.");
    const m = sub(v.B, v.A), Q = add(v.P, m);
    if (level === 1 && m.x !== 0 && m.y !== 0) out.push("Level 1 lines go straight across or up.");
    if (level === 2 && !(m.x > 0 && m.y > 0)) out.push("Level 2 lines slant up.");
    if (level === 3 && !(m.x > 0 && m.y < 0)) out.push("Level 3 lines slant down.");
    if (gcd(m.x, m.y) > 1 && m.x !== 0 && m.y !== 0) out.push("AB's moves are not a multiple of simpler moves (no grid point part way along).");
    if (len(m) < 2) out.push("AB is at least 2 cm long.");
    for (const p of [v.A, v.B, v.P, Q]) if (p.x < 1 || p.x > GRID_W - 1 || p.y < 1 || p.y > v.h - 1) out.push("Every point, and the end of the answer line, is at least 1 cm inside the grid.");
    // P is well off the line AB (its distance from the line, not only the segment) and the answer line stays clear of AB.
    const off = Math.abs(cross(m, sub(v.P, v.A))) / len(m);
    if (off < 1.5) out.push("P is at least 1.5 cm from the line through A and B.");
    if (segSegDist(v.A, v.B, v.P, Q) < 1) out.push("The answer line stays at least 1 cm from AB.");
    return out;
  },
  answer: (v) => `from ${it("P")}: ${movesText(sub(v.B, v.A))}`,
  check(v) {
    // Walk from P the way the grid counts AB: one square at a time in x, then y, each step checked to stay parallel.
    const m = sub(v.B, v.A);
    const Q = { x: v.P.x + Math.sign(m.x) * Math.abs(v.B.x - v.A.x), y: v.P.y + (v.B.y - v.A.y) };
    if (cross(sub(Q, v.P), m) !== 0) return "not parallel";
    return `from ${it("P")}: ${movesText(sub(Q, v.P))}`;
  },
  key: (v) => `${v.A.x},${v.A.y}|${v.B.x},${v.B.y}|${v.P.x},${v.P.y}`,
  features: (v) => {
    const m = sub(v.B, v.A);
    return { way: m.x === 0 ? "up" : m.y === 0 ? "across" : m.y > 0 ? "slant up" : "slant down", side: cross(m, sub(v.P, v.A)) > 0 ? "above" : "below" };
  },
  card(v, template) {
    const help = helpOf(template);
    const m = sub(v.B, v.A), Q = add(v.P, m);
    const lr = (p: Pt, q: Pt) => (p.x < q.x ? "w" : p.x > q.x ? "e" : p.y < q.y ? "s" : "n");
    const points: SpecPoint[] = [
      { id: "A", x: v.A.x, y: v.A.y, label: "A", labelAt: lr(v.A, v.B), mark: "none" },
      { id: "B", x: v.B.x, y: v.B.y, label: "B", labelAt: lr(v.B, v.A), mark: "none" },
      { id: "P", x: v.P.x, y: v.P.y, label: "P", labelAt: lr(v.P, Q), mark: "cross" },
      { id: "q0a", x: v.P.x, y: v.P.y, label: "", labelAt: "auto", mark: "none", answer: true },
      { id: "q0b", x: Q.x, y: Q.y, label: "", labelAt: "auto", mark: "none", answer: true },
    ];
    const objects: SpecObject[] = [{ type: "segment", from: "A", to: "B" }, { type: "segment", from: "q0a", to: "q0b", answer: true }];
    const items: Item[] = [text(`Draw a line through ${it("P")} parallel to line ${it("AB")}.`), diagram("construction", gridSpec(GRID_W, v.h, points, objects))];
    if (help === "full") items.push(movesBlanks(m));
    if (help === "frame") items.push(text(`Count the squares right and up (or down) along ${it("AB")}.`));
    if (help === "none") items.push(working(8));
    return card(items);
  },
  checkTemplate,
};
/** The lesson's count prompt: "Along AB: right … up …" with the moves as hidden answers (0 for a line straight
 * across or up, as the frame always has both blanks). */
function movesBlanks(m: Pt): Item {
  const blanks = [{ before: "", answer: String(m.x) }, { before: m.y < 0 ? "down" : "up", answer: String(Math.abs(m.y)) }];
  return { type: "answerLine", prefix: `Along ${it("AB")}: right`, suffix: "", answer: "", inline: false, blanks } as unknown as Item;
}

/* ------------------------------------------------------------------------------------------------------------ */

/** This file's families, registered in ./index.ts. */
export const GM2_PLANE: QuestionFamily<never>[] = [
  nameTriangle,
  markTriangle,
  triangleNotation,
  measureTriangle,
  nameQuadrilateral,
  markQuadrilateral,
  quadrilateralNotation,
  quadrilateralWords,
  measureKite,
  parallelPerpendicularLines,
  parallelPerpendicularSides,
  drawParallel,
] as unknown as QuestionFamily<never>[];

