import { describe, expect, it } from "vitest";
import { canonical, changeSets, create, geometry, layout, membership, parseFile, renderSvg, validate, type Envelope } from "./index";
import { apply, createVenn } from "./interchange";

/** A Venn diagram with a number in every region, as frequency questions print them. */
function numbers(sets: 2 | 3): Envelope {
  const e = create(sets);
  const masks = sets === 2 ? [0, 1, 2, 3] : [0, 1, 2, 3, 4, 5, 6, 7];
  for (const m of masks) e.document.regions[m] = { kind: "number", text: String(10 + m), visibility: "show", shade: "none" };
  return e;
}

describe("Venn exam placements", () => {
  it("absent options draw exactly as before", () => {
    for (const sets of [2, 3] as const) {
      const e = numbers(sets),
        before = renderSvg(e);
      e.document.outsidePlace = undefined;
      expect(renderSvg(validate(JSON.parse(canonical(e))))).toBe(before);
    }
  });

  it("the number outside every set goes where it is asked, still outside every loop", () => {
    for (const place of ["bottom", "bottom-left", "bottom-right", "top-right", "left", "right"] as const) {
      const e = numbers(2);
      e.document.outsidePlace = place;
      expect(parseFile(canonical(e))).toEqual(e);
      const g = layout(e);
      expect(g.issues, place).toEqual([]);
      const a = g.anchors[0];
      expect(membership(g, a.x, a.y)).toBe(0);
      expect(a.x).toBeGreaterThan(g.box.x);
      expect(a.x).toBeLessThan(g.box.x + g.box.width);
      expect(a.y).toBeLessThan(g.box.y + g.box.height);
    }
    const e = numbers(2);
    e.document.outsidePlace = "bottom-right";
    const g = geometry(e);
    expect(g.anchors[0].x).toBeGreaterThan(g.width * 0.8);
    expect(g.anchors[0].y).toBeGreaterThan(g.box.y + g.box.height * 0.85);
  });

  it("a box aspect ratio sets the box shape and keeps the loops whole and centred", () => {
    const e = numbers(2);
    e.document.boxAspect = 2;
    const g = layout(e);
    expect(g.issues).toEqual([]);
    expect(g.box.width / g.box.height).toBeCloseTo(2, 5);
    const top = Math.min(...g.circles.map((c) => c.y - c.ry)),
      bottom = Math.max(...g.circles.map((c) => c.y + c.ry));
    expect(top).toBeGreaterThan(g.box.y);
    expect(bottom).toBeLessThan(g.box.y + g.box.height);
    // A taller box than standard.
    e.document.boxAspect = 1;
    expect(geometry(e).box.height).toBeCloseTo(geometry(e).box.width, 5);
    // Too short for the loops: made just tall enough, never cutting a loop.
    const t = numbers(3);
    t.document.boxAspect = 2.5;
    const h = geometry(t);
    expect(h.box.width / h.box.height).toBeLessThan(2.5);
    expect(Math.max(...h.circles.map((c) => c.y + c.ry))).toBeLessThan(h.box.y + h.box.height);
  });

  it("the third set's label can sit centred under its loop, moving the outside number aside", () => {
    const e = numbers(3);
    e.document.labels[3].text = "C";
    e.document.thirdLabel = "bottom";
    const g = layout(e);
    expect(g.issues).toEqual([]);
    const c = g.circles[2];
    expect(g.labelPoints[3].x).toBeCloseTo(c.x, 5);
    expect(g.labelPoints[3].y).toBeGreaterThan(c.y + c.ry);
    expect(g.anchors[0].x).toBeGreaterThan(c.x + c.rx);
    expect(() => validate({ ...numbers(2), document: { ...numbers(2).document, thirdLabel: "bottom" } })).toThrow(/three-set/);
    expect(changeSets(e, 2).document.thirdLabel).toBeUndefined();
  });

  it("the connector sets and clears each option", () => {
    const e = createVenn({ spec: { sets: 3, thirdLabel: "bottom", outsidePlace: "top-right", boxAspect: 1.5 } });
    expect(e.document).toMatchObject({ thirdLabel: "bottom", outsidePlace: "top-right", boxAspect: 1.5 });
    const back = apply(e, [
      { op: "set_layout", outsidePlace: null, thirdLabel: null },
      { op: "set_print", boxAspect: null },
    ]);
    expect(back.document.outsidePlace).toBeUndefined();
    expect(back.document.thirdLabel).toBeUndefined();
    expect(back.document.boxAspect).toBeUndefined();
    expect(renderSvg(back)).toBe(renderSvg(createVenn({ spec: { sets: 3 } })));
  });
});
