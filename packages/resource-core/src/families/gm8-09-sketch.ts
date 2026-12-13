/**
 * Question family for GM8.09, constructing a solid from its plans and elevations (13 Dec 2026). Edexcel asks it one
 * way: the views of a prism or a cylinder on a centimetre grid, then "In the space below, draw a sketch of the solid
 * shape. Give the dimensions of the solid on your sketch." (June 2019 1F Q25 / 1H Q4 cylinder; Mock Set 7 2F Q19
 * triangular prism; Mock Set 5 1F Q23 / 1H Q4 pentagonal prism from its front and side elevations.) The mark scheme
 * wants a 3D sketch of the right solid with its lengths (radius or diameter and height; base, height and length).
 * Pupils sketch in blank space, never on isometric paper (no Edexcel question says isometric).
 *
 * gm8.09-sketch-from-views  Levels: 1 plan, front and side elevations of a cuboid, cylinder or triangular prism;
 *                           2 only the front and side elevations of a prism with a harder cross-section;
 *                           3 the same with a scale (1 cm represents k m), so the lengths on the sketch are real ones.
 *
 * The views and the answer sketch are the elevations Diagram Tool's own drawings (packages/elevation-core shapes):
 * the sketch prints only on the answers copy, with its lengths.
 */
import type { QuestionFamily } from "../engine/family";
import { lengthsCollide, shapeLines, type ElevationDocument, type Shape } from "../../../elevation-core/src/index";
import { answerLine, card, diagram, text, num } from "./gm8-helpers";

export type SectionKind = "rectangle" | "isosceles" | "right" | "house" | "lshape" | "trapezium";
export type SketchValues =
  | { solid: "cylinder"; r: number; h: number; scale: number }
  | { solid: "prism"; section: SectionKind; w: number; h: number; e: number; depth: number; scale: number };

type View = "plan" | "front" | "side";
const VIEW_LABEL: Record<View, string> = { plan: "Plan", front: "Front elevation", side: "Side elevation" };
const NAME: Record<SectionKind, string> = {
  rectangle: "cuboid",
  isosceles: "triangular prism",
  right: "triangular prism",
  house: "pentagonal prism",
  lshape: "L-shaped prism",
  trapezium: "trapezium prism",
};
const L1_SECTIONS: SectionKind[] = ["rectangle", "isosceles", "right"];
const L2_SECTIONS: SectionKind[] = ["isosceles", "right", "house", "lshape", "trapezium"];
/** The drawing's width across a booklet page (cards print full width, as the paper does). */
const WIDE_CM = 18;
/** Scales a building drawing uses: 1 cm represents k m. */
const SCALES = [2, 3, 4, 5];

/** The front face of a prism (across, up), grid squares; e is the second height (house eaves, L step, trapezium short side). */
export function sectionOf(v: Extract<SketchValues, { solid: "prism" }>): number[][] {
  const { w, h, e } = v;
  switch (v.section) {
    case "rectangle":
      return [[0, 0], [w, 0], [w, h], [0, h]];
    case "isosceles":
      return [[0, 0], [w, 0], [w / 2, h]];
    case "right":
      return [[0, 0], [w, 0], [0, h]];
    case "house":
      return [[0, 0], [w, 0], [w, e], [w / 2, h], [0, e]];
    case "lshape":
      return [[0, 0], [w, 0], [w, e], [e, e], [e, h], [0, h]];
    case "trapezium":
      return [[0, 0], [w, 0], [w, e], [0, h]];
  }
}
export function shapeOf(v: SketchValues): Shape {
  if (v.solid === "cylinder") return { type: "cylinder", at: { x: v.r, y: v.r, z: 0 }, r: v.r, h: v.h, axis: "z" };
  return { type: "prism", at: { x: 0, y: 0, z: 0 }, section: sectionOf(v), axis: "y", length: v.depth };
}
const viewsOf = (level: number): View[] => (level === 1 ? ["plan", "front", "side"] : ["front", "side"]);
const unit = (v: SketchValues) => (v.scale === 1 ? "cm" : "m");
const real = (v: SketchValues, squares: number) => `${num(Math.round(squares * v.scale * 10) / 10)}${" "}${unit(v)}`;

/** The lengths a correct sketch gives (the mark scheme's dimensions), worked out from the values. */
function dims(v: SketchValues): [string, number][] {
  if (v.solid === "cylinder") return [["diameter", 2 * v.r], ["height", v.h]];
  const out: [string, number][] = [["width", v.w], ["height", v.h]];
  if (v.section === "house") out.push(["wall height", v.e]);
  if (v.section === "lshape") out.push(["thickness", v.e]);
  if (v.section === "trapezium") out.push(["short height", v.e]);
  out.push(["length", v.depth]);
  return out;
}
const solidName = (v: SketchValues) => (v.solid === "cylinder" ? "cylinder" : NAME[v.section]);
const describe = (v: SketchValues, d: [string, number][]) => `${solidName(v)}: ${d.map(([k, n]) => `${k} ${real(v, n)}`).join(", ")}`;

/** The same lengths read off the elevations tool's own drawings of the views (their extents on the grid). */
function measured(v: SketchValues): [string, number][] {
  const doc = { shapes: [shapeOf(v)], panels: [], unitCm: 1, arrows: false, isoDots: false, maxWidthCm: 26 } as unknown as ElevationDocument;
  const ext = (view: View) => {
    const l = shapeLines(doc, view);
    return { across: Math.round((l.max.x - l.min.x) * 2) / 2, up: Math.round((l.max.y - l.min.y) * 2) / 2 };
  };
  const front = ext("front"), side = ext("side"), plan = ext("plan");
  if (v.solid === "cylinder") return [["diameter", plan.across], ["height", front.up]];
  const out: [string, number][] = [["width", front.across], ["height", front.up]];
  // The second height is where the front elevation's outline turns: the right-hand side's top corner.
  if (v.section === "house" || v.section === "lshape" || v.section === "trapezium") {
    const doc2 = shapeLines(doc, "front");
    const pts = doc2.strokes.flatMap((s) => s.pts);
    const minX = Math.min(...pts.map((p) => p.x)), maxX = Math.max(...pts.map((p) => p.x)), minY = Math.min(...pts.map((p) => p.y));
    const rightTop = Math.max(...pts.filter((p) => Math.abs(p.x - maxX) < 1e-6).map((p) => p.y)) - minY;
    const name = v.section === "house" ? "wall height" : v.section === "lshape" ? "thickness" : "short height";
    out.push([name, Math.round(rightTop * 2) / 2]);
    void minX;
  }
  out.push(["length", side.across]);
  return out;
}

/**
 * Lengths printed on the answer sketch, between corners of the solid (x right, y back, z up). The sketch shows the
 * front, top and left of the solid, and the tool prints a length on the outside of an outline edge, so each length goes
 * on an outline edge: the width along the front bottom, the length along the left bottom, heights on the right-hand
 * front edge or the back left edge. A triangle or house face has no upright edge for its full height, so its height is
 * written out ("height 16 m") beside the back sloping edge: pupils read heights off the grid, never work out a sloping
 * edge (no Pythagoras in GM8.09). A cylinder's lengths are named (d =, h =), because no line marks the diameter.
 */
function sketchLengths(v: SketchValues) {
  const P = (x: number, y: number, z: number) => ({ x, y, z });
  if (v.solid === "cylinder") {
    const { r, h } = v;
    // Across the top through its centre, level on the page; the height just outside the right-hand outline.
    const right = r === 1 ? P(2, 0.5, 0) : P(3, 0.5, 0);
    return [
      { a: P(0, 2 * r, h), b: P(2 * r, 0, h), text: `d = ${real(v, 2 * r)}`, hidden: true },
      { a: right, b: { ...right, z: h }, text: `h = ${real(v, h)}`, hidden: true },
    ];
  }
  const { w, h, e, depth } = v;
  const L = [{ a: P(0, 0, 0), b: P(w, 0, 0), text: real(v, w), hidden: true }];
  if (v.section === "isosceles") L.push({ a: P(0, depth, 0), b: P(w / 2, depth, h), text: `height ${real(v, h)}`, hidden: true });
  else if (v.section === "house") {
    L.push({ a: P(w, 0, 0), b: P(w, 0, e), text: real(v, e), hidden: true });
    L.push({ a: P(0, depth, e), b: P(w / 2, depth, h), text: `height ${real(v, h)}`, hidden: true });
  } else if (v.section === "rectangle") L.push({ a: P(w, 0, 0), b: P(w, 0, h), text: real(v, h), hidden: true });
  else {
    L.push({ a: P(0, depth, 0), b: P(0, depth, h), text: real(v, h), hidden: true });
    if (v.section !== "right") L.push({ a: P(w, 0, 0), b: P(w, 0, e), text: real(v, e), hidden: true });
  }
  L.push({ a: P(0, 0, 0), b: P(0, depth, 0), text: real(v, depth), hidden: true });
  return L;
}
/** The answer sketch's document, as the tool reads it, to test that no two lengths print over each other. */
function sketchDoc(v: SketchValues) {
  const lengths = sketchLengths(v).map((l) => ({ a: l.a, b: l.b, text: l.text, show: "hidden" as const }));
  return { shapes: [shapeOf(v)], lengths, panels: [], unitCm: 1, arrows: false, isoDots: false, maxWidthCm: WIDE_CM } as unknown as ElevationDocument;
}

export const sketchFromViews: QuestionFamily<SketchValues> = {
  id: "gm8.09-sketch-from-views",
  version: 1,
  objective: "GM8.09",
  title: "Sketch a solid from its plan and elevations",
  columns: 2,
  levels: [
    { level: 1, name: "Plan and both elevations", adds: "The plan, front and side elevations of a cuboid, cylinder or triangular prism on a centimetre grid." },
    { level: 2, name: "Front and side only", adds: "No plan: pupils find the face that goes all the way through, on prisms with pentagon, L-shaped and trapezium faces." },
    { level: 3, name: "With a scale", adds: "A building drawn to a scale such as 1 cm represents 2 m, so the sketch gives the real lengths in metres." },
  ],
  draw: (r, level) => {
    const scale = level === 3 ? r.pick(SCALES) : 1;
    if (level === 1 && r.chance(0.3)) {
      const rad = r.pick([1, 1.5]);
      return { solid: "cylinder", r: rad, h: r.int(2, 4), scale };
    }
    const section = r.pick(level === 1 ? L1_SECTIONS : L2_SECTIONS);
    const even = section === "isosceles" || section === "house";
    const width = even ? r.pick([2, 4]) : section === "lshape" ? r.int(3, 5) : r.int(2, level === 1 ? 4 : 5);
    const h = section === "house" ? r.int(3, 4) : section === "lshape" ? r.int(3, 4) : r.int(2, 4);
    const e = section === "house" ? r.int(1, h - 1) : section === "lshape" ? 1 : section === "trapezium" ? r.int(1, h - 1) : 0;
    const depth = r.int(2, Math.min(5, (level === 1 ? 6 : 7) - width));
    return { solid: "prism", section, w: width, h, e, depth, scale };
  },
  problems(v, level) {
    const out: string[] = [];
    if ((level === 3) !== (v.scale !== 1)) out.push("Only level 3 has a scale.");
    if (v.scale !== 1 && !SCALES.includes(v.scale)) out.push("The scale is 1 cm represents 2, 3, 4 or 5 m.");
    if (v.solid === "cylinder") {
      if (level !== 1) out.push("A cylinder needs its plan (a circle), so it is level 1 only.");
      if (![1, 1.5].includes(v.r) || v.h < 2) out.push("Radius 1 or 1.5 squares and height at least 2.");
      if (v.h > 4) out.push("A cylinder is at most 4 tall, so the card fits a page.");
      if (2 * v.r === v.h) out.push("The height is not the diameter, so the two lengths can't be confused.");
      return out;
    }
    if (level === 1 && v.w + v.depth > 6) out.push("At level 1 the plan makes the row longer: width + length ≤ 6 squares, so the card fits a page.");
    if (v.w + v.depth > 7) out.push("Width + length ≤ 7 squares, so the card fits a page.");
    if (level === 1 && !L1_SECTIONS.includes(v.section)) out.push("Level 1 is a cuboid or a triangular prism.");
    if (level > 1 && !L2_SECTIONS.includes(v.section)) out.push("Levels 2 and 3 are prisms whose face is not a rectangle.");
    if (v.w < 2 || v.w > 5 || v.h < 2 || v.h > 4 || v.depth < 2 || v.depth > 5) out.push("Width 2 to 5, height 2 to 4 and length 2 to 5 squares.");
    if ((v.section === "isosceles" || v.section === "house") && v.w % 2) out.push("The apex sits on a grid line: an even width.");
    if (v.section === "house" && (v.e < 1 || v.e >= v.h)) out.push("The walls are lower than the roof.");
    if (v.section === "lshape" && (v.e !== 1 || v.h < 3 || v.w < 3)) out.push("The L is 1 square thick with arms of 3 or more.");
    if (v.section === "trapezium" && (v.e < 1 || v.e >= v.h)) out.push("The short side is shorter than the tall side.");
    if (v.section === "rectangle" && new Set([v.w, v.h, v.depth]).size < 3) out.push("A cuboid has three different lengths, so a cube can't stand in for it.");
    if (lengthsCollide(sketchDoc(v))) out.push("No two lengths on the answer sketch print over each other.");
    if (v.depth === v.w && v.section !== "rectangle") out.push("The length differs from the width, so the side elevation can't be mistaken for the front.");
    return out;
  },
  answer: (v) => describe(v, dims(v)),
  // A second way: read the lengths off the elevations tool's own drawings of the views.
  check: (v) => describe(v, measured(v)),
  key: (v) => (v.solid === "cylinder" ? `cyl|${v.r}|${v.h}|${v.scale}` : `${v.section}|${v.w}|${v.h}|${v.e}|${v.depth}|${v.scale}`),
  // fit: "row" when the sketch space sits beside the two elevations (a shorter card, for booklets), else "below".
  features: (v) => ({ solid: solidName(v), scale: v.scale, fit: v.solid === "prism" && v.w + v.depth <= 5 ? "row" : "below" }),
  checkTemplate: (template) => {
    const t = (template ?? {}) as { help?: unknown; name?: unknown };
    if (t.help !== undefined && t.help !== "aided") throw new Error('gm8.09-sketch-from-views: template help is "aided" or left out.');
    if (t.name !== undefined && typeof t.name !== "boolean") throw new Error("gm8.09-sketch-from-views: template name is true or false.");
  },
  // Template options (booklets): help "aided" adds a help line for a first question; name true asks for the solid's name.
  card(v, template, level) {
    const opts = (template ?? {}) as { help?: string; name?: boolean };
    const lv = level ?? (v.scale !== 1 ? 3 : v.solid === "cylinder" || v.section === "rectangle" ? 1 : 2);
    const views = viewsOf(lv);
    const what = lv === 3 ? "a building" : lv === 2 ? "a solid prism" : "a solid shape";
    const lead =
      lv === 1
        ? "The diagram shows the plan, front elevation and side elevation of a solid shape, drawn on a centimetre grid."
        : `Here are the front elevation and the side elevation of ${what}, drawn on a centimetre grid.`;
    const items = [text(lead)];
    if (lv === 3) items.push(text(`Scale: 1${" "}cm represents ${v.scale}${" "}m.`));
    if (opts.help === "aided")
      items.push(text(lv === 3 ? "Help: multiply each length on the grid by the scale." : lv === 2 ? "Help: the front elevation is the face that goes all the way through." : "Help: the plan shows the solid from above."));
    items.push(
      text(
        lv === 3
          ? "In the space marked Your sketch, draw a sketch of the building. Give its real dimensions on your sketch."
          : "In the space marked Your sketch, draw a sketch of the solid shape. Give the dimensions of the solid on your sketch.",
      ),
    );
    // The views, then the sketch space beside them where the row has room (otherwise on the next row); the sketch
    // prints on the answers copy.
    items.push(
      diagram("elevations", {
        shapes: [shapeOf(v)],
        lengths: sketchLengths(v),
        panels: [
          // Each grid leaves a square all round its view (as the paper does), so no edge of the solid sits on the grid's edge.
          ...views.map((view) => ({ view, state: "drawn", label: VIEW_LABEL[view] })),
          { view: "isometric", state: "answer", label: "Your sketch" },
        ],
        settings: { unitCm: 1, arrows: false, isoDots: false, maxWidthCm: WIDE_CM },
      }),
    );
    if (opts.name) items.push(answerLine(solidName(v), "", "Name of the solid:"));
    return { ...card(items), wide: true };
  },
};
