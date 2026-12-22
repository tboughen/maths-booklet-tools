// Exam diagram options, batch 2 (Dec 2026): a shaded bar (gauge), × markers and ticks above the
// line. Each is optional; lines without them print exactly as before.
import { describe, expect, it } from "vitest";
import { apply, canonical, create, describe as describeLine, hash, metrics, renderSvg, revise, validate } from "./index";

const axis = { minimum: "0", maximum: "1", step: "1/4", numberFormat: "fraction", variable: "" };

describe("shaded bar", () => {
  it("draws the line as a closed bar shaded 25% grey between two values", () => {
    const e = create({ axis, shade: { from: "0", to: "3/4" }, widthCm: 10 });
    const svg = renderSvg(e);
    expect(svg).toContain('data-shade=""');
    expect(svg).toContain('fill="#bfbfbf" stroke="none"');
    expect(svg).toContain("data-bar");
    const m = metrics(e.document);
    expect(m.barTop).toBeGreaterThan(0);
    expect(describeLine(e)).toContain("bar shaded from 0 to 3/4");
    expect(JSON.parse(canonical(e)).document.shade).toEqual({ from: "0", to: "3/4" });
  });
  it("refuses a backwards shade, a shade off the line and shading with markers", () => {
    expect(() => create({ axis, shade: { from: "1/2", to: "1/4" } })).toThrow(/smaller value/);
    expect(() => create({ axis, shade: { from: "0", to: "2" } })).toThrow(/visible range/);
    expect(() => create({ axis, shade: { from: "0", to: "1/2" }, markers: [{ id: "a", value: "1/4" }] })).toThrow(/on its own/);
  });
  it("adds, changes and removes the shade by revision", async () => {
    const e = create({ axis });
    const shaded = await revise({ envelope: e, baseHash: await hash(e), operations: [{ op: "set_shade", shade: { from: "0", to: "1/2" } }] });
    expect(shaded.document.shade).toEqual({ from: "0", to: "1/2" });
    expect(apply(shaded, [{ op: "set_shade", shade: null }]).document.shade).toBeUndefined();
  });
});

describe("× markers", () => {
  it("prints a cross on the line with the label above it", () => {
    const e = create({ axis: { minimum: "0", maximum: "10", variable: "" }, markers: [{ id: "a", value: "3", label: "A", style: "cross" }], widthCm: 12 });
    const svg = renderSvg(e);
    expect(svg).toContain('data-style="cross"');
    expect(svg).toContain(">A</text>");
    const m = metrics(e.document);
    const y = Number(/data-style="cross">.*?<text x="[\d.]+" y="([\d.]+)"/.exec(svg)![1]);
    expect(y).toBeLessThan(m.axisY - 1.1);
  });
  it("switches style by revision and keeps arrows by default", () => {
    const e = create({ axis: { minimum: "0", maximum: "10", variable: "" }, markers: [{ id: "a", value: "3", label: "A" }] });
    expect(renderSvg(e)).not.toContain("data-style");
    const crossed = apply(e, [{ op: "set_marker", id: "a", style: "cross" }]);
    expect(crossed.document.markers![0].style).toBe("cross");
    expect(apply(crossed, [{ op: "set_marker", id: "a", style: "arrow" }]).document.markers![0].style).toBeUndefined();
  });
});

describe("ticks above the line", () => {
  it("draws every tick above the line, clear of stacked fractions", () => {
    const below = renderSvg(create({ axis, widthCm: 10 }));
    const above = renderSvg(create({ axis: { ...axis, ticksAbove: true }, widthCm: 10 }));
    const m = metrics(create({ axis, widthCm: 10 }).document);
    expect(below).toContain(`v2"/>`);
    const ticks = [...above.matchAll(/<path d="M[\d.]+ ([\d.]+)V([\d.]+)"\/>/g)];
    expect(ticks.length).toBe(5);
    for (const t of ticks) expect(Number(t[2])).toBeCloseTo(m.axisY);
  });
  it("is dropped when turned off, so the saved file is as before", () => {
    const e = create({ axis: { ...axis, ticksAbove: true } });
    const off = apply(e, [{ op: "set_axis", axis: { ticksAbove: false } }]);
    expect(off.document.axis.ticksAbove).toBeUndefined();
    expect(canonical(off)).toBe(canonical(validate(create({ axis }))));
  });
});
