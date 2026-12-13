import { RENDERER_VERSION, documentOf, forView, newCircle, newObjects, newPolygon, newRectangle, validate, value, type Envelope, type FractionDocument, type Item, type Value } from "./index";

/** "?3/10" is a hidden answer; "" is a pupil blank; "-" prints nothing. */
const v = (t: string): Value => (t === "-" ? value("", "omit") : t.startsWith("?") ? value(t.slice(1), "hidden") : value(t));
const range = (a: number, b: number) => Array.from({ length: b - a }, (_, k) => a + k);
function doc(items: Item[], extra: Partial<FractionDocument> = {}): Envelope {
  return validate({ kind: "fraction-shapes", schemaVersion: 1, rendererVersion: RENDERER_VERSION, document: documentOf(items, extra) });
}
const finish = (e: Envelope, worked: boolean) => (worked ? forView(e, "answer") : e);
const shade = (i: Item, shaded: number[], answer: number[] = [], label = "-"): Item => ({ ...i, shaded, answer, label: v(label) }) as Item;

/**
 * Editable starting points, each from a real question: Edexcel GCSE (June 2023 1F Q2 decagon; Mock Set 6 2F Q3 and
 * Mock Set 8 2F Q3 shade a fraction of a grid; Nov 2023 3F Q4 rectangle of squares) and Entry Level (halves and
 * quarters of shapes, half of a set of objects). Hidden shading and hidden labels stay blank for pupils.
 */
export const examples: { id: string; title: string; note: string; make: (worked: boolean) => Envelope }[] = [
  {
    id: "decagon-shaded",
    title: "What fraction is shaded? (decagon)",
    note: "A regular decagon cut into 10 equal triangles, 3 shaded (June 2023 1F Q2 form). The fraction is a hidden answer.",
    make: (worked) => finish(doc([shade(({ ...newPolygon("f1", 10), sizeMm: 50 } as Item), [0, 1, 2], [], "?3/10")]), worked),
  },
  {
    id: "shade-a-fifth",
    title: "Shade 1/5 of the grid",
    note: "A 4 by 5 grid of squares, nothing shaded for pupils (Mock Set 6 2F Q3 form). The answers copy shades 4 squares.",
    make: (worked) => finish(doc([shade(newRectangle("f1", 5, 4), [], [0, 1, 2, 3])]), worked),
  },
  {
    id: "shade-three-quarters",
    title: "Shade 3/4 of the shape",
    note: "A rectangle of 8 squares to shade 3/4 of (Mock Set 8 2F Q3 form). The answers copy shades 6 squares.",
    make: (worked) => finish(doc([shade(newRectangle("f1", 4, 2), [], [0, 1, 2, 4, 5, 6])]), worked),
  },
  {
    id: "grid-simplest-form",
    title: "Fraction shaded, simplest form",
    note: "A rectangle of 12 squares with 4 shaded (Nov 2023 3F Q4 form). Pupils give 4/12 = 1/3; the label holds 1/3.",
    make: (worked) => finish(doc([shade(newRectangle("f1", 6, 2), [0, 1, 6, 7], [], "?1/3")]), worked),
  },
  {
    id: "hundred-square",
    title: "Percentage shaded (hundred square)",
    note: "A 10 by 10 hundred square, 37 squares shaded, for percentage and decimal questions (NP6). 37% is hidden.",
    make: (worked) => {
      const sq = { ...newRectangle("f1", 10, 10), cellMm: { w: 6, h: 6 } } as Item;
      return finish(doc([shade(sq, [...range(0, 30), ...range(30, 37)], [], "?37%")]), worked);
    },
  },
  {
    id: "halves-and-quarters",
    title: "Halves and quarters",
    note: "Entry Level: a circle in halves, a square in quarters and a bar in quarters, each with one part shaded and a blank.",
    make: (worked) =>
      finish(
        doc([shade(newCircle("f1", 2), [0], [], "?1/2"), shade(({ ...newPolygon("f2", 4), sizeMm: 40 } as Item), [0], [], "?1/4"), shade(newRectangle("f3", 4, 1), [0], [], "?1/4")], { letters: true }),
        worked,
      ),
  },
  {
    id: "equal-or-not",
    title: "Which show a half?",
    note: "Four shapes in equal parts, some with half shaded. Pupils pick the ones showing 1/2 (ELC and KS2 style); letters A to D.",
    make: (worked) =>
      finish(
        doc([shade(newCircle("f1", 4), [0, 1]), shade(newRectangle("f2", 3, 1), [0]), shade(({ ...newPolygon("f3", 6), sizeMm: 40 } as Item), [0, 1, 2]), shade(newRectangle("f4", 4, 2), [0, 1, 2, 3])], {
          letters: true,
        }),
        worked,
      ),
  },
  {
    id: "half-of-a-set",
    title: "Half of the counters",
    note: "Eight counters; pupils shade half of them (Entry Level). The answers copy shades 4.",
    make: (worked) => finish(doc([shade(newObjects("f1", 8, "circle"), [], [0, 1, 2, 3])]), worked),
  },
  {
    id: "ratio-shaded",
    title: "Shaded to unshaded",
    note: "A bar of 10 parts with 4 shaded, for ratio of shaded to unshaded (NP5). The ratio 4 : 6 is hidden.",
    make: (worked) => finish(doc([shade({ ...newRectangle("f1", 10, 1), cellMm: { w: 12, h: 12 } } as Item, [0, 1, 2, 3], [], "?4 : 6")]), worked),
  },
];
/** Plain starting points for the gallery: one of each shape. */
export const plainSets: { id: string; title: string; note: string; make: () => Envelope }[] = [
  { id: "plain-circle", title: "Circle in parts", note: "A circle cut into 6 equal parts, nothing shaded.", make: () => doc([newCircle("f1", 6)]) },
  { id: "plain-polygon", title: "Polygon in triangles", note: "A regular octagon cut into 8 equal triangles from its centre.", make: () => doc([newPolygon("f1", 8)]) },
  { id: "plain-grid", title: "Grid of squares", note: "A 6 by 4 grid of 1 cm squares, nothing shaded.", make: () => doc([newRectangle("f1", 6, 4)]) },
  { id: "plain-objects", title: "Group of objects", note: "Twelve stars in two rows, nothing shaded.", make: () => doc([newObjects("f1", 12, "star")]) },
];
