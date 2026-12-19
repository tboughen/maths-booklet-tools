import { describe, expect, it } from "vitest";
import * as p from "./index";
import * as io from "./interchange";
import { examples, plainSets } from "./examples";

const ex = (id: string) => examples.find((x) => x.id === id)!.make(false);
const growing = (e: p.Envelope) => e.document.pattern as p.Growing;

describe("patterns core", () => {
  it("draws pattern number n from the rule: linear arms and quadratic rectangles", () => {
    const g = growing(ex("grey-white-squares"));
    expect([1, 2, 3, 4].map((n) => p.countOf(g, n))).toEqual([3, 5, 7, 9]);
    expect([1, 2, 3].map((n) => p.countOf(growing(ex("tile-cross")), n))).toEqual([5, 9, 13]);
    expect([1, 2, 3].map((n) => p.countOf(growing(ex("matchstick-squares")), n))).toEqual([4, 7, 10]);
    expect([1, 2, 3].map((n) => p.countOf(growing(ex("dot-pattern")), n))).toEqual([4, 7, 10]);
    expect([1, 2, 3, 4].map((n) => p.countOf(growing(ex("rectangle-quadratic")), n))).toEqual([2, 6, 12, 20]);
  });

  it("prints at the saved tile size, nothing shrunk", () => {
    const e = ex("grey-white-squares");
    const g = p.layout(e);
    expect(g.placed[0].w).toBe(3 * p.CELL_MM.default);
    expect(g.placed[2].w).toBe(7 * p.CELL_MM.default);
    expect(p.renderSvg(e)).toMatch(/Pattern number 3/);
  });

  it("keeps patterns to draw blank for pupils and draws them only on the answers copy", () => {
    const e = ex("draw-pattern-4");
    expect(p.hasHidden(e)).toBe(true);
    const pupil = p.renderSvg(p.forView(e, "pupil", true));
    expect(pupil).not.toContain(p.ANSWER_COLOUR);
    const answer = p.renderSvg(p.forView(e, "answer", true));
    expect(answer).toContain(p.ANSWER_COLOUR);
    expect(p.layout(p.forView(e, "answer", true)).height).toBe(p.layout(e).height);
    // A worked copy turns the pattern to draw into an ordinary drawn pattern.
    expect(growing(p.forView(e, "answer")).steps.every((s) => s.state === "drawn")).toBe(true);
  });

  it("keeps repeating-pattern gaps and next boxes blank for pupils", () => {
    const e = ex("fill-the-gap");
    expect(p.renderSvg(e)).not.toContain(p.ANSWER_COLOUR);
    expect(p.renderSvg(e).split("stroke-dasharray").length - 1).toBe(2);
    const answer = p.renderSvg(p.forView(e, "answer", true));
    expect(answer.split(`stroke="${p.ANSWER_COLOUR}"`).length - 1).toBe(2);
    // Answer shapes keep their real shade (only the outline is in the answer colour), so shade-only patterns stay clear.
    expect(answer).not.toContain(`fill="${p.ANSWER_COLOUR}"`);
    const shades = (fill: "white" | "grey" | "black") => {
      const e2 = structuredClone(e);
      const pat = e2.document.pattern as p.Repeating;
      pat.unit = [{ shape: "square", fill }, { shape: "square", fill: fill === "black" ? "grey" : "black" }];
      pat.gaps = [];
      pat.next = 1;
      pat.length = 4;
      return p.renderSvg(p.forView(e2, "answer", true)).match(new RegExp(`<path [^>]*stroke="${p.ANSWER_COLOUR}"[^>]*>`, "g")) ?? [];
    };
    expect(shades("black")[0]).toContain('fill="#1a1a1a"');
    expect(shades("grey")[0]).toContain(`fill="${p.SHADE}"`);
    expect(shades("white")[0]).toContain('fill="white"');
    const next = ex("what-comes-next");
    expect(p.layout(next).hits).toHaveLength(8);
    const worked = p.forView(next, "answer").document.pattern as p.Repeating;
    expect(worked).toMatchObject({ length: 8, next: 0, gaps: [] });
  });

  it("refuses broken files with specific errors", () => {
    const e = ex("grey-white-squares");
    expect(() => p.setPattern(e, (x) => void ((x as p.Growing).steps = [{ n: 1, state: "drawn" }, { n: 1, state: "draw" }]))).toThrow(/appears once/);
    expect(() => p.setPattern(ex("fill-the-gap"), (x) => void ((x as p.Repeating).gaps = [12]))).toThrow(/Gaps are places/);
    expect(() => p.validate({ ...e, document: { pattern: { ...e.document.pattern, tile: "brick" } } })).toThrow(/made of/);
    expect(() => p.setPattern(e, (x) => void ((x as p.Growing).rule = { type: "rectangle", columns: { a: 0, b: 0 }, rows: { a: 1, b: 0 }, shade: "white" }))).toThrow(/no tiles/);
  });

  it("round-trips links and files; every example and plain set validates", async () => {
    for (const x of [...examples, ...plainSets]) {
      const e = x.make(false);
      expect(p.decodeLinkHash(p.linkHash(e))).toEqual(e);
      expect(p.parseFile(JSON.stringify(e))).toEqual(e);
      expect(p.renderSvg(e)).toMatch(/^<svg/);
    }
    expect(p.editorLink(p.create(), "https://mathsdock.co.uk/")).toMatch(/\/tools\/patterns#patterns=/);
  });

  it("connector create and revise use the same schema", async () => {
    const e = io.create({ spec: { pattern: { mode: "growing", tile: "counter", rule: { type: "arms", core: [{ x: 0, y: 0 }], coreShade: "grey", arms: [] }, steps: [{ n: 1, state: "drawn" }] } } });
    expect(growing(e).tile).toBe("counter");
    const r = await io.revise({ envelope: e, baseHash: await p.hash(e), operations: [{ op: "set_steps", steps: [{ n: 1, state: "drawn" }, { n: 2, state: "draw" }] }] });
    expect(growing(r).steps).toHaveLength(2);
    await expect(io.revise({ envelope: e, baseHash: "0".repeat(64), operations: [] })).rejects.toThrow(/stale_hash/);
    expect(io.create({ spec: { example: "fill-the-gap", worked: true } }).document.pattern).toMatchObject({ gaps: [] });
  });
});
