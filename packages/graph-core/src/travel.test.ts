// @vitest-environment node
// Distance–time and speed–time graphs from a journey typed as stages (7 Dec 2026).
import { describe, expect, it } from "vitest";
import { isDiagramDocument } from "./legacy-validation";
import { gradientTriangleProblem } from "./gradient-triangle";
import { getBounds } from "./diagram";
import { renderDiagramSvg } from "./svg";
import { formatTime } from "./axes";
import { buildTravelGraph, travelGraphProblems, type TravelGraphSpec } from "./travel";

const walk: TravelGraphSpec = {
  kind: "distance",
  time: "minutes",
  unit: "km",
  place: "home",
  startValue: 0,
  stages: [
    { duration: 30, value: 12 },
    { duration: 20, value: 12 },
    { duration: 40, value: 0, pupilDraws: true, working: true },
  ],
};

describe("travel graphs", () => {
  it("sets Edexcel axes, a 2 mm grid and a scale that fits the journey", () => {
    const graph = buildTravelGraph(walk);
    expect(isDiagramDocument(graph)).toBe(true);
    expect(graph.grid).toBe("2mm");
    expect(graph.originLabel).toBe("O");
    // The time axis ends on a numbered line one step past a journey that reaches its end (ALG-18).
    expect(graph.axes.x).toMatchObject({ negativeSquares: 0, positiveSquares: 10, unitsPerSquare: 10, title: "Time (minutes)" });
    expect(graph.axes.y).toMatchObject({ negativeSquares: 0, positiveSquares: 6, unitsPerSquare: 2, title: "Distance from home (km)" });
  });

  it("draws one segment per stage, joined end to end, and hides the pupils' stages", () => {
    const segments = buildTravelGraph(walk).objects;
    expect(segments.map((o) => o.kind === "straight" && [o.start, o.end])).toEqual([
      [{ x: 0, y: 0 }, { x: 30, y: 12 }],
      [{ x: 30, y: 12 }, { x: 50, y: 12 }],
      [{ x: 50, y: 12 }, { x: 90, y: 0 }],
    ]);
    expect(segments.map((o) => o.answerOnly)).toEqual([undefined, undefined, true]);
  });

  it("adds a blank gradient triangle for speed working, and none on a rest", () => {
    const graph = buildTravelGraph({ ...walk, stages: walk.stages.map((s) => ({ ...s, working: true })) });
    const [up, rest, back] = graph.objects;
    if (up.kind !== "straight" || rest.kind !== "straight" || back.kind !== "straight") throw Error("segments expected");
    expect(up.gradientTriangle).toEqual({ x: 0, run: 30, labels: "blank" });
    expect(rest.gradientTriangle).toBeUndefined();
    expect(back.gradientTriangle).toEqual({ x: 50, run: 40, labels: "blank" });
    expect(gradientTriangleProblem(up, getBounds(graph))).toBeNull();
    expect(gradientTriangleProblem(back, getBounds(graph))).toBeNull();
  });

  it("numbers a clock axis with times of day from the start time", () => {
    const graph = buildTravelGraph({ ...walk, time: "clock", startTime: 9 * 60 });
    expect(graph.axes.x).toMatchObject({ origin: 540, format: "time", unitsPerSquare: 10, labelEvery: 3, title: "Time" });
    expect(graph.objects[0]).toMatchObject({ start: { x: 540, y: 0 }, end: { x: 570, y: 12 } });
    expect(renderDiagramSvg(graph, "pupil")).toContain(`>${formatTime(570)}<`);
  });

  it("starts a clock axis on the half hour before the start, so numbers fall on half hours", () => {
    const graph = buildTravelGraph({ ...walk, time: "clock", startTime: 9 * 60 + 10 });
    expect(graph.axes.x).toMatchObject({ origin: 540, unitsPerSquare: 10, positiveSquares: 12, labelEvery: 3 });
    expect(graph.objects[0]).toMatchObject({ start: { x: 550, y: 0 } });
    const late = renderDiagramSvg(buildTravelGraph({ ...walk, time: "clock", startTime: 23 * 60, stages: [{ duration: 55, value: 3 }] }), "pupil");
    expect(late).not.toContain(`>${formatTime(0)}<`);
    // 22 10 to 23 40 fits on a finer scale that stops before midnight.
    const evening = buildTravelGraph({ ...walk, time: "clock", startTime: 22 * 60 + 10 });
    expect(evening.axes.x.origin! + evening.axes.x.positiveSquares * evening.axes.x.unitsPerSquare).toBeLessThan(24 * 60);
  });

  it("shades the area under speed–time stages beneath the line", () => {
    const graph = buildTravelGraph({
      kind: "speed",
      time: "seconds",
      unit: "m/s",
      quantity: "Velocity",
      startValue: 0,
      stages: [
        { duration: 10, value: 20, working: true },
        { duration: 30, value: 20, working: true },
        { duration: 5, value: 0 },
      ],
    });
    expect(graph.axes.y.title).toBe("Velocity (m/s)");
    expect(graph.axes.x).toMatchObject({ unitsPerSquare: 5, positiveSquares: 10, title: "Time (seconds)" });
    const [first, second] = graph.objects;
    expect(first).toMatchObject({ kind: "polygon", shaded: true, vertices: [{ x: 0, y: 0 }, { x: 10, y: 20 }, { x: 10, y: 0 }] });
    expect(second).toMatchObject({ kind: "polygon", vertices: [{ x: 10, y: 0 }, { x: 10, y: 20 }, { x: 40, y: 20 }, { x: 40, y: 0 }] });
    expect(graph.objects.slice(2).every((o) => o.kind === "straight")).toBe(true);
    expect(isDiagramDocument(graph)).toBe(true);
  });

  it("explains each problem instead of drawing", () => {
    expect(travelGraphProblems({ ...walk, stages: [{ duration: 0, value: -1 }] })).toEqual([
      "Stage 1: the time taken must be more than 0.",
      "Stage 1: the distance must be 0 or more.",
    ]);
    expect(travelGraphProblems({ ...walk, startValue: Number.NaN, stages: [{ duration: Number.NaN, value: 3 }] })).toEqual([
      "Type the starting distance as a number, such as 0.",
      "Stage 1: type the time taken as a number, such as 30.",
    ]);
    expect(travelGraphProblems({ ...walk, time: "clock" })).toEqual(["Type the start time, such as 09 00."]);
    expect(travelGraphProblems({ ...walk, stages: [{ duration: 5, value: 0 }] })).toEqual(["At least one distance must be more than 0."]);
    expect(travelGraphProblems({ ...walk, time: "clock", startTime: 23 * 60 })).toEqual(["The journey runs past midnight."]);
    expect(travelGraphProblems({ ...walk, unit: "m", stages: [{ duration: 5, value: 6000000 }] })).toEqual([
      "The distances are too large for one graph: the largest is 6000000. Use larger units.",
    ]);
    expect(travelGraphProblems({ ...walk, stages: [{ duration: 5, value: -2 }] })).toEqual(["Stage 1: the distance must be 0 or more."]);
    expect(() => buildTravelGraph({ ...walk, stages: [] })).toThrow("Add at least one stage.");
  });
});
