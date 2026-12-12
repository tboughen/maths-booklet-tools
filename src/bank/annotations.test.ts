import { describe, expect, it } from "vitest";
import { addPoint, movePen, annotationReducer, hasInk, isStylusEraser, layerOf, readAnnotationPreferences, saveAnnotationPreferences, localPensUpdated, pensFrom, samePens, defaultAnnotationPreferences, withTool, sizeWidth, penName, withRecent, strokePath, toolCursor, touchesStroke, type AnnotationState, type Stroke } from "./annotations";

const stroke = (id: string, points: [number, number][], size = 2): Stroke => ({ id, kind: "pen", colour: "#000", size, scale: 1, points });

describe("screen-only annotations", () => {
  it("keeps one undoable history per view and never mixes views", () => {
    let state: AnnotationState = {};
    state = annotationReducer(state, { type: "set", key: "q|question|1", strokes: [stroke("a", [[0, 0], [10, 0]])] });
    state = annotationReducer(state, { type: "set", key: "q|question|1", strokes: [...layerOf(state, "q|question|1").strokes, stroke("b", [[0, 5], [10, 5]])] });
    state = annotationReducer(state, { type: "set", key: "q|scheme|1", strokes: [stroke("c", [[1, 1]])] });
    expect(layerOf(state, "q|question|1").strokes.map(s => s.id)).toEqual(["a", "b"]);
    expect(layerOf(state, "q|scheme|1").strokes.map(s => s.id)).toEqual(["c"]);
    state = annotationReducer(state, { type: "undo", key: "q|question|1" });
    expect(layerOf(state, "q|question|1").strokes.map(s => s.id)).toEqual(["a"]);
    expect(layerOf(state, "q|scheme|1").strokes.map(s => s.id)).toEqual(["c"]);
    state = annotationReducer(state, { type: "redo", key: "q|question|1" });
    expect(layerOf(state, "q|question|1").strokes.map(s => s.id)).toEqual(["a", "b"]);
    // A new change clears redo.
    state = annotationReducer(state, { type: "undo", key: "q|question|1" });
    state = annotationReducer(state, { type: "set", key: "q|question|1", strokes: [] });
    expect(annotationReducer(state, { type: "redo", key: "q|question|1" })).toBe(state);
  });
  it("Clear all empties every view and each view can undo it", () => {
    let state: AnnotationState = {};
    state = annotationReducer(state, { type: "set", key: "one", strokes: [stroke("a", [[0, 0]])] });
    state = annotationReducer(state, { type: "set", key: "two", strokes: [stroke("b", [[0, 0]])] });
    state = annotationReducer(state, { type: "clearAll" });
    expect(hasInk(state)).toBe(false);
    state = annotationReducer(state, { type: "undo", key: "two" });
    expect(layerOf(state, "two").strokes.map(s => s.id)).toEqual(["b"]);
    expect(layerOf(state, "one").strokes).toEqual([]);
  });
  it("undo and redo with nothing to do change nothing", () => {
    const state: AnnotationState = {};
    expect(annotationReducer(state, { type: "undo", key: "x" })).toBe(state);
    expect(annotationReducer(state, { type: "redo", key: "x" })).toBe(state);
  });
  it("erases whole strokes the eraser touches, allowing for the stroke's width", () => {
    const line = stroke("a", [[0, 0], [100, 0]], 4);
    expect(touchesStroke(line, [50, 8], 6)).toBe(true);
    expect(touchesStroke(line, [50, 9], 6)).toBe(false);
    expect(touchesStroke(line, [110, 0], 9)).toBe(true);
    expect(touchesStroke(stroke("dot", [[5, 5]]), [5, 9], 3)).toBe(true);
  });
  it("draws smooth paths and drops points that are too close", () => {
    expect(strokePath([[0, 0], [10, 10]])).toBe("M0 0L10 10");
    expect(strokePath([[0, 0], [10, 0], [20, 10]])).toBe("M0 0Q10 0 15 5L20 10");
    expect(strokePath([[1, 1]])).toMatch(/^M1 1L/);
    const points: [number, number][] = [[0, 0]];
    expect(addPoint(points, [0.2, 0.2], 0.5)).toBe(points);
    expect(addPoint(points, [1, 0], 0.5)).toEqual([[0, 0], [1, 0]]);
  });
  it("treats a stylus eraser end as erasing, but not the pen tip or a mouse", () => {
    expect(isStylusEraser({ pointerType: "pen", buttons: 32, button: -1 })).toBe(true);
    expect(isStylusEraser({ pointerType: "pen", buttons: 1, button: 0 })).toBe(false);
    expect(isStylusEraser({ pointerType: "mouse", buttons: 32, button: 0 })).toBe(false);
  });
  it("remembers each pen's colour and size and which is chosen, but always starts on the pen with straight lines off", () => {
    const pens = [{ colour: "#7b3fc4", size: 5 }, { colour: "#123abc", size: 0 }, { colour: "red", size: 1 }, { colour: "#e8343a", size: 9 }];
    localStorage.setItem("qb-pens", JSON.stringify({ tool: "laser", straight: true, pens, pen: 1, highlighter: 7, recentPens: ["#123abc", 4], highlighters: [] }));
    expect(readAnnotationPreferences()).toEqual({ ...defaultAnnotationPreferences, pens: pens.slice(0, 2), pen: 1, recentPens: ["#123abc"] });
    saveAnnotationPreferences({ ...defaultAnnotationPreferences, tool: "eraser", straight: true, pen: 2 }, "2026-11-29T05:00:00.000Z");
    const saved = JSON.parse(localStorage.getItem("qb-pens")!);
    expect(localPensUpdated()).toBe("2026-11-29T05:00:00.000Z");
    expect(saved).not.toHaveProperty("tool");
    expect(saved).not.toHaveProperty("straight");
    expect(saved.pen).toBe(2);
    localStorage.setItem("qb-pens", "not json");
    expect(readAnnotationPreferences()).toEqual(defaultAnnotationPreferences);
    localStorage.removeItem("qb-pens");
  });
  it("reads pens saved on the site the same careful way, and compares only the pens", () => {
    const site = pensFrom({ schema: 1, updated: "x", pens: [{ colour: "#e8343a", size: 2 }, { colour: "javascript:", size: 1 }], pen: 4 }, { ...defaultAnnotationPreferences, tool: "eraser" });
    expect(site.pens).toEqual([{ colour: "#e8343a", size: 2 }]);
    expect(site.pen).toBe(0);
    expect(site.tool).toBe("eraser");
    expect(samePens(site, { ...site, tool: "laser", straight: true })).toBe(true);
    expect(samePens(site, { ...site, pen: 0, pens: [{ colour: "#e8343a", size: 3 }] })).toBe(false);
  });
  it("keeps the rail's place and the shapes' line with the pens, so the pen is set up the same everywhere", () => {
    // The old separate places are read once: Present's rail first, then the Question Bank's, and the shapes' line.
    localStorage.setItem("present-rail", JSON.stringify({ x: 40, y: 90 }));
    localStorage.setItem("qb-rail", JSON.stringify("left"));
    localStorage.setItem("qb-shape-pen", JSON.stringify({ colour: "#e8343a", size: 4 }));
    expect(readAnnotationPreferences()).toMatchObject({ rail: { x: 40, y: 90 }, shapeLine: { colour: "#e8343a", size: 4 } });
    saveAnnotationPreferences({ ...defaultAnnotationPreferences, rail: "top", shapeLine: { colour: "#1e6fe8", size: 1 } }, "2026-11-30T10:00:00.000Z");
    expect(readAnnotationPreferences()).toMatchObject({ rail: "top", shapeLine: { colour: "#1e6fe8", size: 1 } });
    // A site copy saved before these were kept leaves this device's as they are; a spoilt one is ignored.
    const base = { ...defaultAnnotationPreferences, rail: "bottom" as const };
    expect(pensFrom({ pens: [{ colour: "#e8343a", size: 2 }] }, base).rail).toBe("bottom");
    expect(pensFrom({ rail: "middle", shapeLine: { colour: "#ffffff", size: 2 } }, base)).toMatchObject({ rail: "bottom", shapeLine: defaultAnnotationPreferences.shapeLine });
    expect(samePens(base, { ...base, rail: "left" })).toBe(false);
    for (const key of ["present-rail", "qb-rail", "qb-shape-pen", "qb-pens"]) localStorage.removeItem(key);
  });
  it("moves a pen to another place in its row and keeps the chosen one chosen", () => {
    const p = { ...defaultAnnotationPreferences, pen: 2 }, names = (q: typeof p) => q.pens.map(t => t.colour);
    const moved = movePen(p, "pen", 0, 3);
    expect(names(moved).slice(0, 4)).toEqual([p.pens[1], p.pens[2], p.pens[3], p.pens[0]].map(t => t.colour));
    expect(moved.pens[moved.pen]).toEqual(p.pens[2]);
    expect(movePen(p, "pen", 2, 0).pen).toBe(0);
    expect(movePen(p, "pen", 4, 1).pen).toBe(3);
    expect(movePen(p, "pen", 0, 99)).toBe(p);
    const h = movePen({ ...p, highlighter: 1 }, "highlighter", 1, 0);
    expect(h.highlighter).toBe(0);
    expect(h.highlighters[0]).toEqual(p.highlighters[1]);
  });
  it("keeps sparkle pens only as pens, never as highlighters", () => {
    localStorage.setItem("qb-pens", JSON.stringify({ pens: [{ colour: "rainbow", size: 2 }, { colour: "toString", size: 2 }], highlighters: [{ colour: "galaxy", size: 2 }], recentHighlighters: ["rainbow", "#00f900"] }));
    const p = readAnnotationPreferences();
    expect(p.pens).toEqual([{ colour: "rainbow", size: 2 }]);
    expect(p.highlighters).toEqual(defaultAnnotationPreferences.highlighters);
    expect(p.recentHighlighters).toEqual(["#00f900"]);
    expect(decodeURIComponent(toolCursor("pen", "rainbow", 3.5, 1)!)).not.toContain("rainbow");
    localStorage.removeItem("qb-pens");
  });
  it("erases a highlighter only where its upright chisel band is", () => {
    const upright: Stroke = { id: "h", kind: "highlighter", colour: "#fffc00", size: 40, scale: 1, points: [[100, 0], [100, 100]] };
    expect(touchesStroke(upright, [100, 50], 2)).toBe(true);
    expect(touchesStroke(upright, [106, 50], 2)).toBe(true);
    expect(touchesStroke(upright, [118, 50], 2)).toBe(false);
    const across: Stroke = { ...upright, points: [[0, 100], [100, 100]] };
    expect(touchesStroke(across, [50, 118], 2)).toBe(true);
    expect(touchesStroke(across, [50, 125], 2)).toBe(false);
  });
  it("gives sizes in printed millimetres, names pens by colour and size, and keeps six recent colours", () => {
    expect(sizeWidth("pen", 5)).toBeCloseTo(3 * 72 / 25.4);
    expect(sizeWidth("highlighter", 0)).toBeCloseTo(3 * 72 / 25.4);
    expect(penName("pen", { colour: "#e8343a", size: 3 })).toBe("Red pen, thick");
    expect(penName("highlighter", { colour: "#abcdef", size: 0 })).toBe("Custom colour highlighter, extra thin");
    expect(penName("pen", { colour: "galaxy", size: 1 })).toBe("Galaxy sparkle pen, thin");
    expect(withRecent(["#111111", "#222222", "#333333", "#444444", "#555555", "#666666"], "#333333")).toEqual(["#333333", "#111111", "#222222", "#444444", "#555555", "#666666"]);
    expect(withRecent(["#111111", "#222222", "#333333", "#444444", "#555555", "#666666"], "#777777")).toHaveLength(6);
  });
  it("turns straight lines off when the tool changes, and only then", () => {
    const on = { ...defaultAnnotationPreferences, straight: true };
    expect(withTool(on, "highlighter")).toMatchObject({ tool: "highlighter", straight: false });
    expect(withTool(on, "pen")).toBe(on);
  });
  it("draws a pointer for each tool, and none for Move", () => {
    const pen = decodeURIComponent(toolCursor("pen", "#e8343a", 3.5, 2)!);
    expect(pen).toContain("#e8343a");
    expect(pen).toMatch(/\) 16 16, crosshair$/);
    expect(decodeURIComponent(toolCursor("highlighter", "#fffc00", 18, 1)!)).toContain("#fffc00");
    expect(toolCursor("eraser", "", 0, 1)).toMatch(/\) 6 6, cell$/);
    expect(toolCursor("laser", "", 0, 1)).toContain("crosshair");
    expect(toolCursor("hand", "", 0, 1)).toBeUndefined();
  });
});
