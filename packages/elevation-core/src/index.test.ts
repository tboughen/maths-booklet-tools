import { describe, expect, it } from "vitest";
import * as c from "./index";
import * as io from "./interchange";
import { examples } from "./examples";

const doc = (heights: number[][]) => {
  const e = c.blank();
  e.document.heights = heights;
  return c.validate(e).document;
};
const filledCount = (f: c.Flat) => f.filled.flat().filter(Boolean).length;

describe("plans and elevations", () => {
  it("reads the plan, front and side views from the height map", () => {
    const d = doc([[2, 1, 1], [3, 0, 0]]); // row 0 is the front
    const plan = c.flatView(d, "plan"),
      front = c.flatView(d, "front"),
      side = c.flatView(d, "side");
    expect([plan.across, plan.up, filledCount(plan)]).toEqual([3, 2, 4]);
    expect([front.across, front.up, filledCount(front)]).toEqual([3, 3, 5]);
    // From the left the back row (height 3) is on the left, the front row (2) on the right.
    expect(side.filled.map((col) => col.filter(Boolean).length)).toEqual([3, 2]);
  });

  it("draws a line where the surface steps, and none between level squares", () => {
    const plan = c.flatView(doc([[1, 1]]), "plan");
    expect(plan.edges.some((e) => e.x1 === 1 && e.x2 === 1)).toBe(false);
    const stepped = c.flatView(doc([[2, 1]]), "plan");
    expect(stepped.edges.some((e) => e.x1 === 1 && e.x2 === 1)).toBe(true);
    // The front elevation of a front cube and a taller one behind it shows the step back.
    const front = c.flatView(doc([[1], [2]]), "front");
    expect(front.edges.some((e) => e.y1 === 1 && e.y2 === 1)).toBe(true);
  });

  it("paints only visible isometric faces, far ones first", () => {
    const faces = c.isoFaces(doc([[1, 1]]));
    expect(faces).toHaveLength(5); // two tops, two fronts, one left side
    for (let i = 1; i < faces.length; i++) expect(faces[i - 1].key).toBeGreaterThanOrEqual(faces[i].key);
  });

  it("prints grids at the cube edge size and keeps answers off the pupil copy", () => {
    const e = c.create();
    const pupil = c.renderSvg(e),
      answer = c.renderSvg(c.forView(e, "answer"));
    expect(pupil).not.toContain('stroke-width="0.5"');
    expect(answer).toContain('stroke-width="0.5"');
    // The revealed views print in the answer colour; the given isometric drawing stays black.
    expect(c.renderSvg(e, "answer")).toContain(`stroke="${c.ANSWER_COLOUR}" stroke-width="0.5"`);
    expect(c.renderSvg(e, "answer")).toContain('fill="white" stroke="black"');
    // A file already turned into its answers form (a worked example) prints black, the same as after a reload.
    expect(c.renderSvg(c.forView(e, "answer"), "pupil")).not.toContain(c.ANSWER_COLOUR);
    expect(c.renderSvg(c.validate(JSON.parse(JSON.stringify(c.forView(e, "answer")))), "pupil")).not.toContain(c.ANSWER_COLOUR);
    const two = c.validate({ ...e, document: { ...e.document, unitCm: 2, panels: [c.panel("front", "blank")] } });
    expect(c.layout(two).placed[0].b.width).toBe(2 * 10 * (3 + 2)); // 3 columns plus a spare square each side, 2 cm each
  });

  it("refuses ragged or empty solids", () => {
    const e = c.blank();
    e.document.heights = [[1, 2], [1]];
    expect(() => c.validate(e)).toThrow(/same number/);
    e.document.heights = [[0]];
    expect(() => c.validate(e)).toThrow(/at least one/);
  });

  it("round-trips examples through files and links", () => {
    for (const x of examples)
      for (const worked of [false, true]) {
        const e = x.make(worked);
        expect(c.parseFile(JSON.stringify(e))).toEqual(e);
        expect(c.decodeLinkHash(c.linkHash(e))).toEqual(e);
        expect(c.exportIssue(e), x.id).toBeNull();
      }
    expect(c.editorLink(c.create(), "https://mathsdock.co.uk/")).toMatch(/^https:\/\/mathsdock\.co\.uk\/tools\/elevations#elevations=/);
  });

  it("builds and revises through the connector adapter", async () => {
    const e = io.create({ spec: { heights: [[1, 2]], panels: [{ view: "isometric" }, { view: "plan", state: "answer" }], settings: { unitCm: 2 } } });
    expect(e.document.panels[1]).toMatchObject({ view: "plan", state: "answer", label: { text: "Plan" } });
    const out = await io.revise({
      envelope: e,
      baseHash: await c.hash(e),
      operations: [{ op: "set_height", row: 0, column: 0, height: 3 }, { op: "set_panel", index: 1, panel: { state: "drawn" } }],
    });
    expect(out.document.heights![0][0]).toBe(3);
    expect(out.document.panels[1].state).toBe("drawn");
    await expect(io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "set_height", row: 4, column: 0, height: 1 }] })).rejects.toThrow(/rows/);
    for (const example of io.exampleIds) expect(c.exportIssue(io.create({ spec: { example } }))).toBeNull();
  });
});

describe("review fixes", () => {
  it("keeps every example at one size on both copies", () => {
    for (const x of examples) {
      const e = x.make(false);
      const p = c.layout(e),
        a = c.layout(c.forView(e, "answer"));
      expect([p.width, p.height], x.id).toEqual([a.width, a.height]);
    }
  });

  it("puts the dot paper in the same place on both copies of an answer isometric panel", () => {
    const e = c.blank();
    e.document.heights = [[2, 1], [1, 1]];
    e.document.isoDots = true;
    e.document.panels = [{ ...c.panel("isometric"), state: "answer" }];
    const v = c.validate(e);
    const dots = (svg: string) => svg.match(/<circle[^>]*>/g) ?? [];
    expect(dots(c.renderSvg(v)).length).toBeGreaterThan(10);
    expect(dots(c.renderSvg(v))).toEqual(dots(c.renderSvg(c.forView(v, "answer"))));
  });

  it("fits the solid when an isometric panel sets only across", () => {
    const e = c.blank();
    e.document.heights = [[2, 1]];
    e.document.panels = [{ ...c.panel("isometric"), state: "answer", squares: { across: 5, up: 0 } }];
    expect(c.layout(c.validate(e)).height).toBeGreaterThan(30);
  });

  it("gives a panel the new view's label when its view changes", async () => {
    const e = io.create({ spec: { example: "draw-views" } });
    const i = e.document.panels.findIndex((p) => p.view === "plan");
    const r = await io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "set_panel", index: i, panel: { view: "front" } }] });
    expect(r.document.panels[i].label.text).toBe(c.DEFAULT_LABELS.front);
  });
  it("gives the same teacher notes on both copies", () => {
    const e = c.create();
    expect(c.warnings(e, "answer")).toEqual(c.warnings(e, "pupil"));
    e.document.panels[1].squares = { across: 2, up: 2 };
    expect(c.warnings(e, "pupil").some((w) => w.includes("plan grid is smaller"))).toBe(true);
    expect(c.warnings(e, "answer")).toEqual(c.warnings(e, "pupil"));
  });
});

describe("default print size (audit GEO-18 / USE-41)", () => {
  it("the starting solid and every example print on A4 portrait, with type size unchanged", async () => {
    const { sheetFor } = await import("../../resource-core/src/diagram-page");
    expect(c.blank().document.maxWidthCm).toBe(17);
    for (const e of [c.create(), ...examples.flatMap((x) => [x.make(false), x.make(true)])]) {
      const g = c.layout(e);
      expect(g.width).toBeLessThanOrEqual(180);
      expect(sheetFor(g.width, g.height).name).toBe("A4 portrait");
    }
  }, 30_000);
});

describe("building by clicking cube faces (audit GEO-19)", () => {
  it("a top face adds to that stack, a front or left face adds against it, and the front row and left column grow", () => {
    const H = [[1]];
    expect(c.clickCube(H, { x: 0, r: 0, z: 0, side: "top" })).toEqual([[2]]);
    expect(c.clickCube(H, { x: 0, r: 0, z: 0, side: "front" })).toEqual([[1], [1]]);
    expect(c.clickCube(H, { x: 0, r: 0, z: 0, side: "left" })).toEqual([[1, 1]]);
    expect(c.clickCube([[0, 3]], { x: 1, r: 0, z: 2, side: "left" })).toEqual([[3, 3]]);
  });
  it("removing takes the top cube off, but never the last cube", () => {
    expect(c.clickCube([[2, 1]], { x: 0, r: 0, z: 1, side: "top" }, true)).toEqual([[1, 1]]);
    expect(c.clickCube([[1]], { x: 0, r: 0, z: 0, side: "top" }, true)).toBeNull();
  });
  it("the isometric panel gives the editor one face per visible cube face", () => {
    const g = c.layout(c.create());
    const iso = g.placed.find((p) => p.p.view === "isometric")!;
    expect(iso.b.faces?.length).toBe(c.isoFaces(c.create().document).length);
  });
});
