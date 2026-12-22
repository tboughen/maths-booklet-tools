import { describe, expect, it } from "vitest";
import { create, forView, layout, parseFile, canonical, renderSvg, type Envelope } from "./index";
import { pieLayout } from "./pie";
import * as io from "./interchange";

function pie(values: [string, "show" | "hidden"][], categories = values.map((_, i) => `c${i + 1}`)): Envelope {
  const e = create();
  e.document.kind = "pie";
  e.document.categories = categories;
  e.document.series = [{ name: "f", fill: "white", values: values.map(([value, show]) => ({ value, show })) }];
  return e;
}
const PINK = "#cc0000";

describe("pie charts", () => {
  it("draws exact sectors clockwise from the upward radius in category order", () => {
    const g = pieLayout(pie([["11", "show"], ["17", "show"], ["8", "show"]]));
    expect(g.issues).toEqual([]);
    expect(g.sectors.map((s) => [s.start, s.end])).toEqual([[0, 110], [110, 280], [280, 360]]);
    expect(g.edges.map((x) => x.angle)).toEqual([0, 110, 280]);
    expect(g.notes).toEqual([]);
  });

  it("a fully hidden pie prints only the circle and starting radius; the answers copy draws the rest in pink", () => {
    const e = pie([["11", "hidden"], ["17", "hidden"], ["8", "hidden"]], ["burger", "pie", "hot dog"]);
    const pupil = renderSvg(e);
    expect(pupil).toContain("<circle");
    expect((pupil.match(/L/g) ?? []).length).toBe(1);
    expect(pupil).not.toContain(">burger<");
    expect(pupil).not.toContain(PINK);
    const answer = renderSvg(forView(e, "answer", true));
    expect(answer).toContain(`stroke="${PINK}"`);
    expect(answer).toContain(`fill="${PINK}">burger`);
    // The starting radius stays black.
    expect(answer).toMatch(/<path d="M[\d.]+,[\d.]+L[\d.]+,[\d.]+" stroke="black"/);
    // Pupil and answers copies are the same size.
    expect(layout(forView(e, "answer", true))).toMatchObject({ width: layout(e).width, height: layout(e).height });
    // The answer view never changes the saved document.
    expect(e.document.series[0].values.every((c) => c.show === "hidden")).toBe(true);
  });

  it("an edge next to a drawn sector prints in black; edges between hidden sectors print only on answers", () => {
    const e = pie([["24", "show"], ["15", "show"], ["12", "hidden"], ["9", "hidden"]]);
    const answer = pieLayout(forView(e, "answer", true));
    expect(answer.edges.map((x) => [x.angle, x.revealed])).toEqual([[0, false], [144, false], [234, false], [306, true]]);
    expect(pieLayout(e).edges.map((x) => x.angle)).toEqual([0, 144, 234]);
  });

  it("blank, non-numeric and negative values are specific errors; zero is a value", () => {
    expect(pieLayout(pie([["", "show"], ["3", "show"]])).issues[0]).toMatch(/c1: enter a number\. A pie chart needs every value/);
    expect(pieLayout(pie([["x", "show"], ["3", "show"]])).issues).toEqual(["c1: enter a number."]);
    expect(pieLayout(pie([["-1", "show"], ["3", "show"]])).issues).toEqual(["c1: values cannot be negative."]);
    expect(pieLayout(pie([["0", "show"], ["0", "show"]])).issues).toEqual(["The values must add up to more than 0."]);
    const zero = pieLayout(pie([["0", "show"], ["3", "show"]]));
    expect(zero.issues).toEqual([]);
    expect(zero.labels.map((l) => l.category)).toEqual([1]);
  });

  it("ignores the bar-chart axis and notes angles that are not whole numbers", () => {
    const e = pie([["1", "show"], ["2", "show"], ["4", "show"]]);
    e.document.axis = { min: "5", max: "1", step: "0", minor: 1 };
    const g = layout(e);
    expect(g.issues).toEqual([]);
    expect(g.notes.join(" ")).toMatch(/not whole numbers/);
  });

  it("labels print the name, angle or percentage, inside when they fit and outside otherwise", () => {
    const e = pie([["35", "show"], ["1", "show"]], ["football", "a very long name"]);
    e.document.pie = { radiusMm: 40, labels: "name-angle" };
    const g = pieLayout(e);
    expect(g.labels[0].lines).toEqual(["football", "350°"]);
    const inside = (l: (typeof g.labels)[number]) => Math.hypot(l.x - g.cx, l.y - g.cy) < g.r && Math.hypot(l.x + l.width - g.cx, l.y + l.height - g.cy) < g.r;
    expect(inside(g.labels[0])).toBe(true);
    expect(inside(g.labels[1])).toBe(false);
    e.document.pie.labels = "name-percent";
    expect(pieLayout(e).labels[1].lines).toEqual(["a very long name", "2.8%"]);
    e.document.pie.labels = "none";
    expect(renderSvg(e)).not.toContain("<text");
  });

  it("the radius is true size and saved settings round-trip", () => {
    const e = pie([["1", "show"], ["1", "show"]]);
    e.document.pie = { radiusMm: 60, labels: "none" };
    const g = pieLayout(e);
    expect(g.r).toBe(60);
    expect(g.width).toBeCloseTo(124, 1);
    expect(parseFile(canonical(e))).toEqual(e);
    expect(() => parseFile(canonical({ ...e, document: { ...e.document, pie: { radiusMm: 80, labels: "none" } } }))).toThrow(/radius from 25 to 70/);
  });

  it("the connector merges pie settings and keeps hidden sectors", async () => {
    const e = io.create({ spec: { example: "pie-snacks" } });
    expect(e.document.kind).toBe("pie");
    expect(e.document.series[0].values.every((c) => c.show === "hidden")).toBe(true);
    const r = await io.revise({ envelope: e, baseHash: await io.hash(e), operations: [{ op: "set_presentation", presentation: { pie: { labels: "name-angle" } } }] });
    expect(r.document.pie).toEqual({ radiusMm: 50, labels: "name-angle" });
    expect(io.printFacts(r).referenceFeatures.gridPitchMm).toEqual([]);
  });
});

describe("pie chart review fixes", () => {
  it("outside labels of small neighbouring sectors never overlap, or the chart says so", () => {
    const e = pie([["100", "show"], ["2", "show"], ["2", "show"], ["2", "show"]], ["most", "a", "b", "c"]);
    e.document.pie = { radiusMm: 40, labels: "name-angle" };
    const g = pieLayout(e);
    const clash = g.labels.some((a, i) => g.labels.some((b, j) => i < j && a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height));
    expect(clash && !g.issues.some((x) => /overlap/.test(x))).toBe(false);
    // Outside labels clear the circle.
    for (const l of g.labels.slice(1)) {
      const nx = Math.max(l.x - g.cx, 0, g.cx - (l.x + l.width)), ny = Math.max(l.y - g.cy, 0, g.cy - (l.y + l.height));
      expect(Math.hypot(nx, ny)).toBeGreaterThanOrEqual(g.r);
    }
  });
  it("a wide outside label near 12 o'clock clears the circle", () => {
    const e = pie([["5", "show"], ["90", "show"]], ["a long label here", "rest"]);
    const g = pieLayout(e);
    const l = g.labels[0];
    expect(l.y + l.height).toBeLessThanOrEqual(g.cy - g.r);
  });
  it("notes a hidden sector whose edges both print", () => {
    const e = pie([["24", "show"], ["15", "show"], ["12", "hidden"], ["9", "show"]], ["football", "tennis", "rugby", "swimming"]);
    expect(pieLayout(e).notes.join(" ")).toMatch(/rugby: both edges of this hidden sector print/);
    const end = pie([["24", "show"], ["15", "hidden"], ["12", "hidden"]]);
    expect(pieLayout(end).notes.join(" ")).not.toMatch(/both edges/);
    // A lone hidden last sector still has both edges (the last one is the starting radius).
    expect(pieLayout(pie([["24", "show"], ["15", "show"], ["12", "hidden"]])).notes.join(" ")).toMatch(/c3: both edges/);
    // A zero sector shares its edge with the sector beyond it.
    expect(pieLayout(pie([["5", "hidden"], ["0", "hidden"], ["5", "show"]])).notes.join(" ")).toMatch(/c1: both edges/);
    // A single hidden sector is a full circle with no second edge.
    expect(pieLayout(pie([["5", "hidden"]])).notes.join(" ")).not.toMatch(/both edges/);
  });
  it("zero sectors have no click target", () => {
    expect(pieLayout(pie([["0", "show"], ["3", "show"]])).targets.map((t) => t.category)).toEqual([1]);
  });
});

describe("pie chart radius for measuring (rule N43)", () => {
  it("keeps the 40 mm default quiet for a pie pupils only read", () => {
    const e = pie([["11", "show"], ["17", "show"], ["8", "show"]]);
    e.document.pie = { radiusMm: 40, labels: "name" };
    expect(pieLayout(e).notes.filter((n) => /protractor/.test(n))).toEqual([]);
    const drawn = pie([["11", "show"], ["17", "hidden"], ["8", "show"]]);
    drawn.document.pie = { radiusMm: 40, labels: "name" };
    expect(pieLayout(drawn).notes).toContainEqual(expect.stringMatching(/radius is 40 mm.*at least 50 mm/));
    e.document.pie = { radiusMm: 40, labels: "name-angle" };
    expect(pieLayout(e).notes.filter((n) => /protractor/.test(n))).toEqual([]);
    e.document.pie = { radiusMm: 50, labels: "none" };
    expect(pieLayout(e).notes.filter((n) => /protractor/.test(n))).toEqual([]);
  });
});

describe("pie chart sectors pupils draw (rule N43)", () => {
  it("checks a pie with printed angles when a sector is hidden for pupils to draw", () => {
    const e = pie([["11", "show"], ["17", "hidden"], ["8", "show"]]);
    e.document.pie = { radiusMm: 40, labels: "name-angle" };
    expect(pieLayout(e).notes).toContainEqual(expect.stringMatching(/protractor/));
    const read = pie([["11", "show"], ["17", "show"]]);
    read.document.pie = { radiusMm: 40, labels: "name-percent" };
    expect(pieLayout(read).notes.filter((n) => /protractor/.test(n))).toEqual([]);
  });

  it("angle marks: an arc at the centre with the angle inside the sector, apart from the names", () => {
    const e = pie([["11", "show"], ["17", "show"], ["8", "hidden"]], ["burger", "pie", "hot dog"]);
    const before = renderSvg(e);
    e.document.pie = { radiusMm: 40, labels: "name", angleMarks: [{ category: 0 }, { category: 1, label: "x" }, { category: 2 }] };
    expect(parseFile(canonical(e))).toEqual(e);
    const g = pieLayout(e);
    expect(g.issues).toEqual([]);
    expect(g.marks.map((m) => m.label)).toEqual(["110°", "x", "80°"]);
    // Names and angles never overlap.
    for (const m of g.marks) for (const l of g.labels) expect(m.x + m.width <= l.x || l.x + l.width <= m.x || m.y + m.height <= l.y || l.y + l.height <= m.y).toBe(true);
    const pupil = renderSvg(e);
    expect(pupil).toContain(">110°<");
    expect(pupil).toContain(">x<");
    expect(pupil).toMatch(/A5,5 0 0 1 /);
    // The hidden sector's arc and angle print only on the answers copy, in pink.
    expect(pupil).not.toContain(">80°<");
    expect(renderSvg(forView(e, "answer", true))).toContain(`fill="${PINK}">80°<`);
    // Absent marks draw exactly as before.
    delete e.document.pie.angleMarks;
    expect(renderSvg(e)).toBe(before);
    e.document.pie = { radiusMm: 25, labels: "name", angleMarks: [{ category: 7 }] };
    expect(pieLayout(e).issues.join(" ")).toMatch(/no category 8/);
  });

  it("a tiny sector's angle that cannot fit is an issue", () => {
    const e = pie([["1", "show"], ["359", "show"]]);
    e.document.pie = { radiusMm: 25, labels: "none", angleMarks: [{ category: 0 }] };
    expect(pieLayout(e).issues.join(" ")).toMatch(/c1: the angle does not fit/);
  });
});

describe("exam pie options", () => {
  it("starts the first sector at a chosen angle and draws the starting radius there", () => {
    const e = pie([["11", "show"], ["17", "show"], ["8", "show"]]);
    e.document.pie = { radiusMm: 40, labels: "name", startAngle: 90 };
    const g = pieLayout(e);
    expect(g.issues).toEqual([]);
    expect(g.sectors.map((s) => [s.start, s.end])).toEqual([[90, 200], [200, 370], [370, 450]]);
    expect(g.edges.map((x) => x.angle)).toEqual([90, 200, 370]);
    // The starting radius points right (3 o'clock).
    expect(renderSvg(e)).toContain(`M${g.cx},${g.cy}L${g.cx + 40},${g.cy}`);
    // Absent and 0 draw the same chart.
    const zero = pie([["11", "show"], ["17", "show"], ["8", "show"]]);
    const z = structuredClone(zero);
    z.document.pie = { radiusMm: 40, labels: "name", startAngle: 0 };
    expect(renderSvg(z)).toBe(renderSvg(zero));
  });

  it("an angle can print without its arc, and a 90° sector can carry a right-angle mark instead", () => {
    const e = pie([["90", "show"], ["150", "show"], ["120", "show"]], ["A", "B", "C"]);
    e.document.pie = { radiusMm: 40, labels: "name", angleMarks: [{ category: 0, right: true }, { category: 1, arc: false }, { category: 2 }] };
    const g = pieLayout(e);
    expect(g.issues).toEqual([]);
    const svg = renderSvg(e);
    expect((svg.match(/A5,5 /g) ?? []).length).toBe(1);
    expect(svg).toContain(">150°<");
    expect(svg).toContain(">120°<");
    expect(svg).not.toContain(">90°<");
    // The right-angle square's corners: 3.5 mm along each edge and the far corner between them.
    expect(svg).toMatch(new RegExp(`<path d="M${g.cx},${g.cy - 3.5}L${g.cx + 3.5},${g.cy - 3.5}L${g.cx + 3.5},${g.cy}"`));
    e.document.pie.angleMarks = [{ category: 1, right: true }];
    expect(pieLayout(e).issues).toEqual(["B: a right-angle mark needs a 90° sector; this one is 150°."]);
  });

  it("a sector name over 16 characters prints on two lines; other kinds still refuse long labels", () => {
    const e = pie([["3", "show"], ["5", "show"]], ["Science fiction books", "Crime"]);
    const g = pieLayout(e);
    expect(g.issues).toEqual([]);
    expect(g.labels[0].lines).toEqual(["Science", "fiction books"]);
    expect(g.labels[1].lines).toEqual(["Crime"]);
    expect(parseFile(canonical(e)).document.categories[0]).toBe("Science fiction books");
    const bar = structuredClone(e);
    bar.document.kind = "bar";
    expect(() => canonical(bar)).toThrow(/at most 16 characters/);
  });
});
