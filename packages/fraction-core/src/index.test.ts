import { describe, expect, it } from "vitest";
import * as f from "./index";
import * as io from "./interchange";
import { examples, plainSets } from "./examples";

const one = (i: f.Item) => f.validate({ kind: "fraction-shapes", schemaVersion: 1, rendererVersion: f.RENDERER_VERSION, document: f.documentOf([i]) });

describe("fraction shapes core", () => {
  it("cuts each shape into its equal parts, numbered from 0", () => {
    expect(f.partShapes(f.newCircle("f1", 5))).toHaveLength(5);
    expect(f.partShapes(f.newPolygon("f1", 10))).toHaveLength(10);
    expect(f.partShapes(f.newRectangle("f1", 10, 10))).toHaveLength(100);
    expect(f.partShapes(f.newObjects("f1", 7))).toHaveLength(7);
    // Polygon triangles all meet at the centre and have equal area.
    const tri = f.partShapes({ ...f.newPolygon("f1", 6), sizeMm: 40 } as f.Item);
    const area = (d: string) => {
      const p = d.slice(1, -1).split("L").map((s) => s.split(" ").map(Number));
      return Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[0][1]) - (p[2][0] - p[0][0]) * (p[1][1] - p[0][1])) / 2;
    };
    const areas = tri.map((t) => area(t.d));
    for (const a of areas) expect(Math.abs(a - areas[0])).toBeLessThan(0.05);
  });

  it("prints at its saved size: a 40 mm circle, 10 mm cells, a polygon sized by its width", () => {
    expect(f.layout(one(f.newCircle("f1"))).placed[0].w).toBe(40);
    const r = one({ ...f.newRectangle("f1", 5, 4), cellMm: { w: 10, h: 10 } } as f.Item);
    expect(f.layout(r).placed[0]).toMatchObject({ w: 50, h: 40 });
    const p = f.layout(one({ ...f.newPolygon("f1", 10), sizeMm: 50 } as f.Item)).placed[0];
    expect(p.w).toBeCloseTo(50, 6);
    expect(f.renderSvg(r)).toMatch(/width="52mm"/);
  });

  it("keeps shading, hidden shading and white parts distinct; the pupil copy never shows hidden shading", () => {
    const e = examples.find((x) => x.id === "shade-a-fifth")!.make(false);
    const pupil = f.renderSvg(f.forView(e, "pupil", true));
    expect(pupil).not.toContain(f.ANSWER_COLOUR);
    expect(pupil).not.toContain(f.SHADE);
    const answer = f.renderSvg(f.forView(e, "answer", true));
    expect(answer.split(`fill="${f.ANSWER_COLOUR}"`).length - 1).toBe(4);
    // A worked copy turns hidden shading into ordinary shading, so the teacher edits on it.
    const worked = f.forView(e, "answer");
    expect(worked.document.items[0].shaded).toEqual([0, 1, 2, 3]);
    expect(worked.document.items[0].answer).toEqual([]);
    // Both copies are the same size.
    expect(f.layout(f.forView(e, "answer", true)).height).toBe(f.layout(e).height);
  });

  it("keeps blank, hidden and left-out labels distinct and refuses a hidden blank", () => {
    const e = examples.find((x) => x.id === "decagon-shaded")!.make(false);
    expect(f.renderSvg(e)).not.toContain("3/10");
    // Fractions print stacked: numerator, bar, denominator, in the answer colour on the answers copy.
    const ans = f.renderSvg(f.forView(e, "answer", true));
    expect(ans).toContain(`fill="${f.ANSWER_COLOUR}">3<`);
    expect(ans).toContain(`fill="${f.ANSWER_COLOUR}">10<`);
    expect(ans).toContain(`stroke="${f.ANSWER_COLOUR}" stroke-width="0.3"`);
    expect(f.layout(f.forView(e, "answer", true)).height).toBe(f.layout(e).height);
    expect(f.renderSvg(one({ ...f.newCircle("f1"), label: f.value() } as f.Item))).toContain('stroke-dasharray="0.1 0.9"');
    expect(() => one({ ...f.newCircle("f1"), label: f.value("", "hidden") } as f.Item)).toThrow(/blank cannot hold a hidden answer/);
  });

  it("refuses parts outside the shape, twice, or both shaded and hidden", () => {
    expect(() => one({ ...f.newCircle("f1", 4), shaded: [4] } as f.Item)).toThrow(/parts 0 to 3/);
    expect(() => one({ ...f.newCircle("f1", 4), shaded: [1, 1] } as f.Item)).toThrow(/once/);
    expect(() => one({ ...f.newCircle("f1", 4), shaded: [1], answer: [1] } as f.Item)).toThrow(/not both/);
  });

  it("clicking cycles white, shaded (or hidden), white; a smaller shape drops shading outside it", () => {
    let e = one(f.newRectangle("f1", 4, 2));
    e = f.setParts(e, "f1", [7], f.nextState(f.partState(e.document.items[0], 7), false));
    expect(e.document.items[0].shaded).toEqual([7]);
    e = f.setParts(e, "f1", [7], f.nextState(f.partState(e.document.items[0], 7), true));
    expect(e.document.items[0].shaded).toEqual([]);
    e = f.setParts(e, "f1", [2], "answer");
    expect(e.document.items[0].answer).toEqual([2]);
    e = f.setParts(e, "f1", [7], "shaded");
    e = f.updateItem(e, "f1", (i) => {
      if (i.type === "rectangle") i.rows = 1;
    });
    expect(e.document.items[0].shaded).toEqual([]);
    expect(e.document.items[0].answer).toEqual([2]);
  });

  it("round-trips files and editor links", () => {
    for (const x of [...examples.map((x) => x.make(false)), ...plainSets.map((p) => p.make())]) {
      expect(f.parseFile(JSON.stringify(x))).toEqual(x);
      expect(f.decodeLinkHash(f.linkHash(x))).toEqual(x);
      expect(f.exportIssue(x)).toBeNull();
    }
    expect(f.editorLink(f.create(), "https://mathsdock.co.uk/")).toMatch(/^https:\/\/mathsdock\.co\.uk\/tools\/fraction-shapes#fractions=/);
  });

  it("connector create and revise use the same schema", async () => {
    const e = io.create({ spec: { items: [{ type: "polygon", sides: 10, shaded: [0, 1, 2], label: { text: "3/10", hidden: true } }, { type: "rectangle", columns: 5, rows: 4, answer: [0, 1, 2, 3] }] } });
    expect(e.document.items).toHaveLength(2);
    const r = await io.revise({ envelope: e, baseHash: await f.hash(e), operations: [{ op: "set_parts", itemId: "f2", parts: [4], state: "answer" }, { op: "set_settings", settings: { letters: true } }] });
    expect(r.document.items[1].answer).toEqual([0, 1, 2, 3, 4]);
    expect(r.document.letters).toBe(true);
    await expect(io.revise({ envelope: e, baseHash: "0".repeat(64), operations: [] })).rejects.toThrow(/stale_hash/);
    expect(io.create({ spec: { example: "hundred-square", worked: true } }).document.items[0].label.show).toBe("show");
  });
});
