import { describe, expect, it } from "vitest";
import {
  blank,
  canonical,
  create,
  decodeLinkHash,
  drawingEnvelope,
  exportIssue,
  feature,
  forView,
  hasHidden,
  layout,
  linkHash,
  parseFile,
  renderSvg,
  scale,
  startingPoints,
  validate,
  withDrawing,
  wobble,
  FEATURE_TYPES,
  CLOSED,
} from "./index";
import { examples, plainMaps } from "./examples";
import * as c from "./index";
import * as io from "./interchange";

const withFeature = (type: (typeof FEATURE_TYPES)[number]) => {
  const e = blank();
  e.document.features.push(feature("f1", type, startingPoints(type, 14, 10)));
  return validate(e);
};

describe("map core", () => {
  it("prints true size: a 14 by 10 cm map is 140 mm of frame plus its margins", () => {
    const e = create();
    const g = layout(e);
    expect(g.frame.width).toBe(140);
    expect(g.frame.height).toBe(100);
    expect(renderSvg(e)).toMatch(/^<svg[^>]* width="143mm"/);
  });

  it("draws every feature type from its starting points without an export issue", () => {
    for (const type of FEATURE_TYPES) {
      const e = withFeature(type);
      expect(exportIssue(e), type).toBeNull();
      expect(layout(e).featurePaths.length, type).toBeGreaterThan(0);
    }
  });

  it("keeps the same wobble for the same seed, and a new seed draws another coastline", () => {
    const pts: [number, number][] = [[0, 0], [30, 0], [60, 10], [90, 0]];
    expect(wobble(pts, 12, 2, false)).toEqual(wobble(pts, 12, 2, false));
    expect(wobble(pts, 13, 2, false)).not.toEqual(wobble(pts, 12, 2, false));
    expect(wobble(pts, 12, 0, false)).toEqual(pts);
  });

  it("refuses closed outlines with two points and IDs used twice", () => {
    const e = blank();
    e.document.features.push(feature("f1", "lake", [[1, 1], [3, 3]]));
    expect(() => validate(e)).toThrow(/at least 3 points/);
    const f = blank();
    f.document.drawing.points.push({ id: "A", x: 1, y: 1, label: { text: "A", show: "show" }, labelAt: "auto", mark: "cross", role: "given" });
    f.document.features.push(feature("A", "road", [[0, 1], [5, 1]]));
    expect(() => validate(f)).toThrow(/used twice/);
    expect(CLOSED).toContain("island");
  });

  it("leaves a hidden scale value as a dotted gap on the pupil copy and fills it in red on the answers", () => {
    const e = blank();
    e.document.scale = scale("2 km", { value: { text: "2 km", show: "hidden" } });
    const v = validate(e);
    expect(hasHidden(v)).toBe(true);
    expect(renderSvg(v, "pupil")).not.toContain("2 km");
    expect(renderSvg(v, "pupil")).toContain("stroke-dasharray");
    expect(renderSvg(v, "answer")).toMatch(/<tspan[^>]*#cc0000[^>]*> 2 km<\/tspan>/);
    // The saved file never changes when the answers copy is drawn.
    expect(canonical(v)).toBe(canonical(e));
  });

  it("draws answer features only on the answers copy, in red", () => {
    const e = blank();
    e.document.features.push(feature("r1", "road", [[0, 2], [14, 3]], { role: "answer" }));
    const v = validate(e);
    expect(layout(v, "pupil").featurePaths).toHaveLength(0);
    expect(layout(v, "answer").featurePaths.every((p) => p.answer)).toBe(true);
    expect(forView(v, "answer").document.features[0].role).toBe("given");
  });

  it("saves no drawing caption, and a construction helper's caption never reaches the map", () => {
    const e = create();
    expect(e.document.drawing).not.toHaveProperty("caption");
    const c = drawingEnvelope(e);
    c.document.caption = { text: "Scale: 1 cm to 1 km", show: "show" };
    c.document.notAccurate = true;
    const back = withDrawing(e, c);
    expect(back.document.drawing).not.toHaveProperty("caption");
    expect(back.document.drawing).not.toHaveProperty("notAccurate");
  });

  it("reopens every example and plain map from its file and its link unchanged", () => {
    for (const x of examples)
      for (const worked of [false, true]) {
        const e = x.make(worked);
        expect(exportIssue(e), x.id).toBeNull();
        expect(canonical(parseFile(canonical(e))), x.id).toBe(canonical(e));
        expect(canonical(decodeLinkHash(linkHash(e))), x.id).toBe(canonical(e));
      }
    for (const x of plainMaps) expect(exportIssue(x.make()), x.id).toBeNull();
  });

  it("puts answers only on the worked copy of each example", () => {
    for (const x of examples) {
      const pupil = renderSvg(x.make(false), "pupil");
      expect(pupil, x.id).not.toContain("#cc0000");
    }
  });

  it("keeps a scale bar when the wording is left out, and warns when a bar shows a hidden value", () => {
    const e = blank();
    e.document.scale = scale("150 metres", { value: { text: "150 metres", show: "omit" }, bar: { per: 150, unit: "m", count: 4 } });
    const g = layout(validate(e));
    expect(g.texts.some((t) => t.text === "600")).toBe(true);
    expect(g.texts.some((t) => t.text.includes("represents"))).toBe(false);
    e.document.scale!.value.show = "hidden";
    expect(layout(validate(e)).notes.join(" ")).toMatch(/scale bar's numbers show the hidden scale value/);
  });

  it("puts a default name inside the map, even for a road along the top edge", () => {
    const e = blank();
    e.document.features.push(feature("r1", "road", [[0, 9.8], [14, 9.9]], { label: { text: "A46", show: "show" } }));
    expect(exportIssue(validate(e))).toBeNull();
  });

  it("runs a road into the cross at its end and can print the accuracy note inside the map", () => {
    const e = io.create({ spec: { widthCm: 10, heightCm: 6, points: [{ id: "A", x: 2, y: 2 }, { id: "C", x: 5, y: 5 }], features: [{ type: "road", points: [[2, 2], [5, 5]], smooth: false }], accuracy: "accurate" } });
    // No white edge is drawn over the road where it meets the cross along an arm.
    expect(c.renderSvg(e)).not.toContain('stroke="white"');
    const below = c.layout(e).texts.find((t) => t.text === c.ACCURATE)!;
    expect(below.y).toBeGreaterThan(c.layout(e).frame.y + c.layout(e).frame.height);
    const inside = io.create({ spec: { widthCm: 10, heightCm: 6, accuracy: "accurate", accuracyAt: [4.6, 0.4] } });
    const g = c.layout(inside);
    const t = g.texts.find((x) => x.text === c.ACCURATE)!;
    expect(t.x).toBeCloseTo(g.frame.x + 46);
    expect(t.y).toBeCloseTo(g.frame.y + g.frame.height - 4);
    expect(g.issues).toEqual([]);
    expect(c.layout(io.create({ spec: { widthCm: 10, heightCm: 6, accuracy: "accurate", accuracyAt: [8, 0.4] } })).issues.join(" ")).toMatch(/outside the map/);
  });
});

