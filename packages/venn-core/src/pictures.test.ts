import { describe, expect, it } from "vitest";
import {
  changeArrangement,
  changeSets,
  create,
  forView,
  geometry,
  layout,
  lostPictures,
  parseFile,
  renderSvg,
  validate,
  VENN_ANSWER_COLOUR,
  type Envelope,
  type Picture,
} from "./index";
import { apply, createVenn } from "./interchange";
import { plainShapes } from "./examples";
import { OBJECT_MM, TONES } from "../../early-number-core/src/pictures";

/** Sorting with pictures (tooling map item 7, 18 Dec 2026). */
function sorting(pictures: Picture[], sets: 1 | 2 = 2): Envelope {
  const e = create(sets);
  e.document.pictures = pictures;
  return validate(e);
}
const star = (mask: number, place: Picture["place"] = "sort", tone: Picture["tone"] = "dark"): Picture => ({
  object: "star",
  tone,
  mask,
  place,
});
const stars = (svg: string) => (svg.match(/<path d="M0 -/g) ?? []).length;

describe("Venn sorting pictures", () => {
  it("keeps files saved before pictures exactly as they were", () => {
    const old = create(2);
    expect(validate(old)).toEqual(old);
    expect(geometry(old).tray.height).toBe(0);
    expect(renderSvg(old)).not.toContain("data-sort-pictures");
    expect(Object.keys(validate(old).document)).not.toContain("pictures");
  });

  it("prints pictures to sort under the diagram on both copies, and in their regions on the answers copy only", () => {
    const e = sorting([star(1), star(3, "region"), star(0)]);
    const pupil = renderSvg(e),
      answer = renderSvg(forView(e, "answer", true));
    // Pupil: two under the diagram and the one given picture.
    expect(stars(pupil)).toBe(3);
    expect(pupil).not.toContain(VENN_ANSWER_COLOUR);
    // Answers: the same two, the given one and the two sorted ones, each sorted one ringed in the answer colour.
    expect(stars(answer)).toBe(5);
    expect(answer.match(new RegExp(`stroke="${VENN_ANSWER_COLOUR}"`, "g"))).toHaveLength(2);
    // The pupil and answers copies are the same size; the tray adds height, never shrinks the diagram.
    expect(geometry(e).height).toBe(geometry(forView(e, "answer")).height);
    expect(geometry(e).height).toBeGreaterThan(geometry(create(2)).height);
    expect(geometry(e).box.height).toBe(geometry(create(2)).box.height);
    // The saved document is never changed by the answer view.
    expect(e.document.pictures?.every((p) => p.place !== "region" || p.mask === 3)).toBe(true);
  });

  it("draws every picture at the early number size, inside its own region, clear of the loops", () => {
    const e = sorting([star(1), star(2), star(3), star(0), star(1), star(2)]);
    const v = forView(e, "answer"),
      g = layout(v);
    expect(g.issues).toEqual([]);
    const placed = [...renderSvg(v).matchAll(/<g transform="translate\(([\d.]+) ([\d.]+)\)"><path d="M0 -([\d.]+)/g)].map((m) => ({
      x: Number(m[1]),
      y: Number(m[2]),
      r: Number(m[3]),
    }));
    expect(placed).toHaveLength(12);
    for (const p of placed) expect(p.r * 2).toBeGreaterThan(OBJECT_MM * 0.99);
    // The six in the diagram sit in their own regions.
    const inside = placed.filter((p) => p.y < g.box.y + g.box.height);
    const masks = inside.map((p) =>
      g.circles.reduce((m, c, i) => m | (((p.x - c.x) / c.rx) ** 2 + ((p.y - c.y) / c.ry) ** 2 <= 1 ? 1 << i : 0), 0),
    );
    expect(masks.sort()).toEqual([0, 1, 1, 2, 2, 3]);
  });

  it("prints labels at the diagram's text size and uses the colour print only when asked", () => {
    const e = sorting([{ ...star(1), label: "7" }]);
    expect(renderSvg(e)).toMatch(/font-size="[\d.]+"[^>]*>7<\/text>/);
    const size = Number(/font-size="([\d.]+)"[^>]*>7<\/text>/.exec(renderSvg(e))?.[1]);
    expect(size).toBeCloseTo((e.document.fontPt * 25.4) / 72);
    expect(renderSvg(e)).toContain(TONES.grey.a);
    e.document.pictureColours = "colour";
    expect(renderSvg(e)).toContain(TONES.colour.a);
  });

  it("refuses pictures in a missing region, beside text, too many, or with a long label", () => {
    expect(() => sorting([star(4)])).toThrow(/region this layout does not have/);
    const text = create(2);
    text.document.regions[1] = { kind: "members", text: "1,2", visibility: "show", shade: "none" };
    text.document.pictures = [star(1)];
    expect(() => validate(text)).toThrow(/cannot also hold text/);
    expect(() => sorting(Array.from({ length: 21 }, () => star(1)))).toThrow(/at most 20 pictures/);
    expect(() => sorting([{ ...star(1), label: "toolong" }])).toThrow(/at most 6 characters/);
    expect(() => sorting([{ ...star(1), label: "<b>" }])).toThrow(/ordinary text/);
  });

  it("reports pictures that do not fit rather than shrinking them", () => {
    const e = sorting(Array.from({ length: 20 }, () => star(3)));
    expect(layout(forView(e, "answer")).issues.join(" ")).toMatch(/pictures in .* do not fit/);
    expect(layout(e).issues.join(" ")).toMatch(/do not fit/);
  });

  it("drops only the pictures a layout change removes, and says how many", () => {
    const e = sorting([star(1), star(2), star(3)]);
    const separate = changeArrangement(e, "separate");
    expect(separate.document.pictures).toHaveLength(2);
    expect(lostPictures(e, separate)).toBe(1);
    const one = changeSets(e, 1);
    expect(one.document.pictures).toBeUndefined();
    expect(lostPictures(e, one)).toBe(3);
    expect(changeSets(e, 3).document.pictures).toHaveLength(3);
  });

  it("round-trips through the editable file", () => {
    const e = sorting([{ ...star(1), label: "red" }, star(0, "region", "light")]);
    e.document.pictureColours = "colour";
    expect(parseFile(JSON.stringify(e))).toEqual(e);
  });

  it("creates and revises pictures through the connector", () => {
    const e = createVenn({ spec: { sets: 1, pictures: [star(1), star(0)] } });
    expect(e.document.pictures).toHaveLength(2);
    expect(e.document.pictureColours).toBeUndefined();
    const revised = apply(e, [{ op: "set_pictures", pictures: [star(1, "region")], pictureColours: "colour" }]);
    expect(revised.document.pictures).toEqual([star(1, "region")]);
    expect(revised.document.pictureColours).toBe("colour");
    const cleared = apply(revised, [{ op: "set_pictures", pictures: [] }]);
    expect(cleared.document.pictures).toBeUndefined();
    expect(cleared.document.pictureColours).toBeUndefined();
    const two = createVenn({ spec: { pictures: [star(3)] } });
    expect(() => apply(two, [{ op: "set_layout", arrangement: "separate" }])).toThrow(/discard/);
    expect(apply(two, [{ op: "set_layout", arrangement: "separate", discardIncompatible: true }]).document.pictures).toBeUndefined();
  });

  it("has a plain gallery example with pictures to sort", () => {
    const e = plainShapes.find((x) => x.id === "sorting-pictures")!.make();
    expect(layout(e).issues).toEqual([]);
    expect(layout(forView(e, "answer")).issues).toEqual([]);
    expect(e.document.pictures?.every((p) => p.place === "sort")).toBe(true);
  });
});
