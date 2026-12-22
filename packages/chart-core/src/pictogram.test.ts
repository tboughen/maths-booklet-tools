import { describe, expect, it } from "vitest";
import { canonical, create, forView, hasHidden, layout, parseFile, renderSvg, setAllShown, type Envelope } from "./index";
import { pictogramLayout } from "./pictogram";
import { examples } from "./examples";
import * as io from "./interchange";

const PINK = "#cc0000";
function pictogram(values: [string, "show" | "hidden"][], symbol: "circle" | "square" = "square", key = "8", keyShow: "show" | "hidden" = "show"): Envelope {
  const e = create();
  e.document.kind = "pictogram";
  e.document.xTitle = "";
  e.document.yTitle = "";
  e.document.categories = values.map((_, i) => `c${i + 1}`);
  e.document.series = [{ name: "f", fill: "white", values: values.map(([value, show]) => ({ value, show })) }];
  e.document.pictogram = { symbol, symbolMm: 10, key: { value: key, show: keyShow }, unit: "pictures" };
  return e;
}

describe("pictograms", () => {
  it("draws value ÷ key symbols with exact parts", () => {
    const g = pictogramLayout(pictogram([["24", "show"], ["28", "show"], ["20", "show"], ["2", "show"]]));
    expect(g.issues).toEqual([]);
    expect(g.rows.map((r) => [r.whole, r.part])).toEqual([[3, 0], [3, 0.5], [2, 0.5], [0, 0.25]]);
  });

  it("part squares are closed rectangles; part circles are left sectors", () => {
    const sq = renderSvg(pictogram([["12", "show"]]));
    expect(sq).toContain(`width="5" height="10" fill="white"`);
    expect(sq).not.toMatch(/<path d="M[\d.]+,[\d.]+H[\d.]+V[\d.]+H[\d.]+" fill="none"/);
    const half = renderSvg(pictogram([["2", "show"]], "circle", "4"));
    // The half circle's arc ends at the bottom of the circle, left of 12 o'clock, sweeping anticlockwise.
    expect(half).toMatch(/A5,5 0 0 0 /);
  });

  it("blank is an empty row, zero draws nothing, hidden rows are answers drawn in pink", () => {
    const e = pictogram([["", "show"], ["0", "show"], ["16", "hidden"]]);
    const g = pictogramLayout(e);
    expect(g.rows.map((r) => r.category)).toEqual([1, 2]);
    expect(g.rows[1].drawn).toBe(false);
    expect(renderSvg(e)).not.toContain(PINK);
    const a = renderSvg(forView(e, "answer", true));
    expect((a.match(new RegExp(`stroke="${PINK}"`, "g")) ?? []).length).toBe(2);
    expect(layout(forView(e, "answer", true)).width).toBe(layout(e).width);
  });

  it("a hidden key value leaves an answer line and keeps its width on the answers copy", () => {
    const e = pictogram([["8", "show"]], "square", "8", "hidden");
    const pupil = renderSvg(e);
    expect(pupil).toContain("stroke-dasharray");
    expect(pupil).not.toContain(">8<");
    expect(hasHidden(e)).toBe(true);
    const answer = forView(e, "answer", true);
    expect(renderSvg(answer)).toContain(`fill="${PINK}">8<`);
    expect(layout(answer).width).toBe(layout(e).width);
    expect(layout(forView(e, "answer")).width).toBe(layout(e).width);
    // The size survives a clone of the answer view.
    expect(layout(structuredClone(answer)).width).toBe(layout(e).width);
    expect(setAllShown(e, "show").document.pictogram?.key.show).toBe("show");
    expect(setAllShown(e, "hidden").document.pictogram?.key.show).toBe("hidden");
    expect(e.document.pictogram?.key.show).toBe("hidden");
  });

  it("names specific errors and notes hard-to-read parts", () => {
    expect(pictogramLayout(pictogram([["8", "show"]], "square", "")).issues[0]).toMatch(/Enter what one symbol represents/);
    expect(pictogramLayout(pictogram([["8", "show"]], "square", "", "hidden")).issues[0]).toMatch(/hidden key still needs its value/);
    expect(hasHidden(pictogram([["8", "show"]], "square", "", "hidden"))).toBe(true);
    expect(pictogramLayout(pictogram([["8", "show"]], "square", "0")).issues[0]).toMatch(/positive number/);
    expect(pictogramLayout(pictogram([["x", "show"]])).issues).toEqual(["c1: enter a number, or leave it blank."]);
    expect(pictogramLayout(pictogram([["-8", "show"]])).issues).toEqual(["c1: values cannot be negative."]);
    expect(pictogramLayout(pictogram([["200", "show"]])).issues[0]).toMatch(/needs 25 symbols/);
    expect(pictogramLayout(pictogram([["1", "show"]], "circle", "3")).notes.join(" ")).toMatch(/not a whole number of quarters/);
    // The bar-chart axis does not apply.
    const e = pictogram([["8", "show"]]);
    e.document.axis = { min: "4", max: "1", step: "x", minor: 1 };
    expect(layout(e).issues).toEqual([]);
  });

  it("puts the key under the table when side by side would be wider than 18 cm", () => {
    const e = pictogram([["152", "show"]]);
    e.document.pictogram!.symbolMm = 6;
    const g = pictogramLayout(e);
    expect(g.issues).toEqual([]);
    expect(g.width).toBeLessThanOrEqual(180);
    expect(g.key.y).toBeGreaterThan(g.y0 + g.rowH);
  });

  it("examples round-trip and the connector merges pictogram settings", async () => {
    for (const id of ["pictogram-pictures", "pictogram-cycles"]) {
      const e = examples.find((x) => x.id === id)!.make(false);
      expect(parseFile(canonical(e))).toEqual(e);
      expect(layout(e).issues).toEqual([]);
    }
    const e = io.create({ spec: { example: "pictogram-cycles" } });
    expect(e.document.pictogram?.key.show).toBe("hidden");
    const r = await io.revise({ envelope: e, baseHash: await io.hash(e), operations: [{ op: "set_presentation", presentation: { pictogram: { symbolMm: 8 } } }] });
    expect(r.document.pictogram).toEqual({ symbol: "circle", symbolMm: 8, key: { value: "4", show: "hidden" }, unit: "cycles" });
    expect(() => parseFile(canonical({ ...r, document: { ...r.document, pictogram: { ...r.document.pictogram!, symbolMm: 20 } } }))).toThrow(/circle, square, grid/);
  });

  it("a square in quarters draws whole small closed squares for quarter parts", () => {
    const e = pictogram([["8", "show"], ["2", "show"], ["4", "show"], ["6", "show"]], "square", "8");
    e.document.pictogram!.symbol = "grid";
    const g = pictogramLayout(e);
    expect(g.issues).toEqual([]);
    const svg = renderSvg(e);
    // A quarter is one small square, a half two, three quarters three; each 5 mm and closed.
    expect((svg.match(/width="5" height="5" fill="white"/g) ?? []).length).toBe(1 + 2 + 3);
    // A whole symbol (and the key's) has its quarter lines.
    expect((svg.match(/V[\d.]+M[\d.]+,[\d.]+H[\d.]+" fill="none"/g) ?? []).length).toBe(2);
    expect(pictogramLayout(pictogram([["1", "show"]], "square", "3")).notes.join(" ")).not.toMatch(/quarters/);
    const odd = pictogram([["1", "show"]], "square", "3");
    odd.document.pictogram!.symbol = "grid";
    expect(pictogramLayout(odd).notes.join(" ")).toMatch(/not a whole number of quarters/);
  });

  it("an empty key box prints only Key: for pupils and the whole key in pink on answers copies", () => {
    const e = pictogram([["8", "show"]], "circle", "8");
    e.document.pictogram!.emptyKey = true;
    expect(parseFile(canonical(e))).toEqual(e);
    const pupil = renderSvg(e);
    expect(pupil).toContain(">Key:<");
    expect(pupil).not.toContain("represents");
    expect(hasHidden(e)).toBe(true);
    const answer = forView(e, "answer", true);
    const a = renderSvg(answer);
    expect(a).toContain(`fill="${PINK}">represents<`);
    expect(a).toContain(`fill="${PINK}">8<`);
    expect(layout(answer).width).toBe(layout(e).width);
    // No value and no data yet: nothing to complain about; data without a key still needs it.
    const blank = pictogram([["", "show"]], "circle", "");
    blank.document.pictogram!.emptyKey = true;
    expect(pictogramLayout(blank).issues).toEqual([]);
    expect(renderSvg(forView(blank, "answer", true))).not.toContain("represents");
    blank.document.series[0].values[0].value = "4";
    expect(pictogramLayout(blank).issues[0]).toMatch(/Enter what one symbol represents/);
    // Absent and false draw the same as before.
    const plainKey = pictogram([["8", "show"]], "circle", "8");
    const off = structuredClone(plainKey);
    off.document.pictogram!.emptyKey = false;
    expect(renderSvg(off)).toBe(renderSvg(plainKey));
  });
});

describe("exam pictogram quarters", () => {
  it("a circle in quarters draws its dividing lines; its parts are whole quarters anticlockwise from 12", () => {
    const e = pictogram([["8", "show"], ["6", "show"]], "circle", "8");
    e.document.pictogram!.symbol = "quartered";
    const g = pictogramLayout(e);
    expect(g.issues).toEqual([]);
    const svg = renderSvg(e);
    // Whole symbols (row 1 and the key) are circles with a cross.
    expect((svg.match(/<circle [^>]*\/><path d="M[\d.]+,[\d.]+V[\d.]+M[\d.]+,[\d.]+H[\d.]+"/g) ?? []).length).toBe(2);
    // Three quarters: three white quarter sectors.
    expect((svg.match(/A5,5 0 0 1 [\d.]+,[\d.]+Z" fill="white" stroke="none"/g) ?? []).length).toBe(3);
  });

  it("chosen quarters set which quarters a part symbol shows, for circles and squares", () => {
    const e = pictogram([["2", "show"], ["4", "show"], ["6", "show"]], "circle", "8");
    e.document.pictogram!.parts = [
      { category: 0, quarters: ["top-right"] },
      { category: 1, quarters: ["top-left", "top-right"] },
      { category: 2, quarters: ["top-right", "bottom-right", "bottom-left"] },
    ];
    expect(parseFile(canonical(e))).toEqual(e);
    const g = pictogramLayout(e);
    expect(g.issues).toEqual([]);
    expect(g.rows.map((r) => r.quarters)).toEqual([["top-right"], ["top-left", "top-right"], ["top-right", "bottom-right", "bottom-left"]]);
    const svg = renderSvg(e);
    // The top half: one straight edge (two radii in one line) and two arcs; no radius up the middle.
    const outlines = [...svg.matchAll(/<path d="([^"]+)" fill="none" stroke="black" stroke-width="0.3" stroke-linecap="round"\/>/g)].map((m) => m[1]);
    expect(outlines).toHaveLength(3);
    expect((outlines[1].match(/A/g) ?? []).length).toBe(2);
    expect((outlines[1].match(/L/g) ?? []).length).toBe(2);
    expect((outlines[0].match(/L/g) ?? []).length).toBe(2);
    // Squares: the top-right quarter is a closed small square.
    e.document.pictogram!.symbol = "square";
    const sq = renderSvg(e);
    const edges = [...sq.matchAll(/<path d="([^"]+)" fill="none" stroke="black" stroke-width="0.3" stroke-linecap="square"\/>/g)].map((m) => m[1]);
    expect(edges[0].split("M").length - 1).toBe(4);
    // The top half of a square is one rectangle: 6 edges of 5 mm, none down the middle.
    expect(edges[1].split("M").length - 1).toBe(6);
    // In a square in quarters the middle line stays.
    e.document.pictogram!.symbol = "grid";
    const gr = renderSvg(e);
    const gEdges = [...gr.matchAll(/<path d="([^"]+)" fill="none" stroke="black" stroke-width="0.3" stroke-linecap="square"\/>/g)].map((m) => m[1]);
    expect(gEdges[1].split("M").length - 1).toBe(7);
  });

  it("names chosen quarters that do not match the part", () => {
    const e = pictogram([["4", "show"], ["8", "show"]], "circle", "8");
    e.document.pictogram!.parts = [{ category: 0, quarters: ["top-left"] }, { category: 1, quarters: ["top-left"] }, { category: 5, quarters: ["top-left"] }];
    expect(pictogramLayout(e).issues).toEqual([
      "c1: the part symbol is a half, so choose 2 different quarters.",
      "c2: chosen quarters need a part symbol of a quarter, a half or three quarters; 8 needs whole symbols only.",
      "Chosen quarters 6: there is no category 6.",
    ]);
  });
});
