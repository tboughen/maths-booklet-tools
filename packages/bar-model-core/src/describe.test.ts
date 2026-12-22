import { describe as group, it, expect } from "vitest";
import { describe, describeExamples, workOut, exactText, type Reading } from "./describe";
import * as v3 from "./v3";
import * as c from "./versioned";
import * as api from "./versioned-interchange";

const read = (s: string) => {
  const r = describe(s);
  if (typeof r === "string") throw Error(`Not read: ${s}: ${r}`);
  return r as Reading;
};
const texts = (e: v3.Envelope) => JSON.stringify(e);

group("Type the maths", () => {
  it.each(describeExamples)("reads the offered example %s into a valid model that prints", (s) => {
    const r = read(s);
    expect(v3.exportIssue(r.envelope)).toBe("");
    expect(r.chips.length).toBeGreaterThan(1);
  });
  it("share £60 in 3:2 draws one bar of 5 equal parts, shares braced above and £60 below, nothing worked out", () => {
    const r = read("Share £60 between Tim and Jason in the ratio 3:2");
    const d = r.envelope.document;
    expect(d.bars).toHaveLength(1);
    expect(d.bars[0].parts).toHaveLength(5);
    expect(new Set(d.bars[0].parts.map((p) => p.weight))).toEqual(new Set(["1"]));
    expect(d.annotations.map((a) => [a.placement, a.label.text])).toEqual([["above", "Tim"], ["above", "Jason"], ["below", "£60"]]);
    expect(texts(r.envelope)).not.toMatch(/£12|£36|£24/);
    expect(r.chips.map((c) => c.value)).toContain("3 : 2");
  });
  it("3/8 of 48 shades 3 of 8 and leaves an empty answer line under them", () => {
    const r = read("3/8 of 48");
    const d = r.envelope.document;
    expect(d.bars[0].parts.filter((p) => p.fill !== "none")).toHaveLength(3);
    const shaded = d.annotations.find((a) => a.id === "shaded")!;
    expect(shaded.label).toEqual({ text: "", state: "line" });
    expect(texts(r.envelope)).not.toMatch(/"18"|"6"/);
  });
  it("a comparison difference is anchored to the bar ends and follows an added section (NUM-01)", () => {
    const r = read("Mia 3 Jack 1 difference 16");
    const diff = r.envelope.document.annotations[0];
    expect(diff.scope).toEqual({ kind: "range", from: { barId: "b2", edge: "bar-end" }, to: { barId: "b1", edge: "bar-end" } });
    const before = v3.layout(r.envelope).annotations[0];
    const next = api.apply(r.envelope, [{ op: "append_section", barId: "b1", part: { id: "extra", weight: "1", labels: { inside: v3.label() }, fill: "none" } }]);
    const after = v3.layout(next).annotations[0];
    expect(after.x2 - before.x2).toBeCloseTo(next.document.presentation.unitMm);
    expect(after.x1).toBeCloseTo(before.x1);
  });
  it("reads A : B = 2 : 7, B is 35 as two bars with B's 35 given", () => {
    const r = read("A : B = 2 : 7, B is 35");
    expect(r.envelope.document.bars.map((b) => [b.name.text, b.parts.length])).toEqual([["A", 2], ["B", 7]]);
    expect(r.envelope.document.annotations[0]).toMatchObject({ scope: { kind: "whole", barId: "b2" }, label: { text: "35" } });
  });
  it.each([
    ["x + 7 = 19", 1, ["x", "7"], "19"],
    ["3x + 5 = 26", 1, ["x", "x", "x", "5"], "26"],
    ["2y = 18", 1, ["y", "y"], "18"],
  ])("draws %s as a bar of the left side with the total above", (s, bars, labels, total) => {
    const r = read(s);
    expect(r.envelope.document.bars).toHaveLength(bars);
    expect(r.envelope.document.bars[0].parts.map((p) => p.labels.inside.text)).toEqual(labels);
    expect(r.envelope.document.annotations[0].label.text).toBe(total);
  });
  it("draws both sides of 4x + 3 = 2x + 11 as bars of one length", () => {
    const r = read("4x + 3 = 2x + 11");
    const g = v3.layout(r.envelope);
    expect(g.rows).toHaveLength(2);
    expect(g.rows[0].width).toBeCloseTo(g.rows[1].width);
  });
  it("gives teacher-worded reasons, never a silent guess", () => {
    expect(describe("share 60 in the ratio 20:20")).toMatch(/at most 24/);
    expect(describe("9/8 of 40")).toMatch(/no bigger than 1/);
    expect(describe("hello")).toMatch(/Not read/);
  });
  group("the explicit work-it-out button", () => {
    it("saves one part in every part as an answer line that keeps it; the pupil copy never prints it", () => {
      const r = read("share £60 in the ratio 3:2");
      const e = workOut(r.envelope, r.workOut!)!;
      expect(e.document.bars[0].parts.map((p) => p.labels.inside)).toEqual(Array(5).fill({ text: "£12", state: "line" }));
      expect(v3.renderSvg(e)).not.toContain("£12");
      expect(c.renderSvg(c.forView(e, "answer", true))).toContain("#cc0000");
      expect(v3.exportIssue(e)).toBe("");
    });
    it("3/8 of 48 saves 6 in each part and 18 under the bracket", () => {
      const r = read("3/8 of 48");
      const e = workOut(r.envelope, r.workOut!)!;
      expect(e.document.bars[0].parts[0].labels.inside).toEqual({ text: "6", state: "line" });
      expect(e.document.annotations.find((a) => a.id === "shaded")!.label).toEqual({ text: "18", state: "line" });
    });
    it("keeps labels the teacher typed and refuses when the sections are gone", () => {
      const r = read("5 vs 3, difference 16");
      const e = structuredClone(r.envelope);
      e.document.bars[0].parts[0].labels.inside = v3.label("mine");
      expect(workOut(e, r.workOut!)!.document.bars[0].parts.map((p) => p.labels.inside.text)).toEqual(["mine", "8", "8", "8", "8"]);
      e.document.bars[1].parts = e.document.bars[1].parts.slice(0, 1);
      expect(workOut(v3.validate(e), r.workOut!)).toBeNull();
    });
    it("equations add an answer line for the letter", () => {
      const r = read("3x + 5 = 26");
      const e = workOut(r.envelope, r.workOut!)!;
      expect(e.document.captions[0].label).toEqual({ text: "x = 7", state: "line" });
      expect(read("4x + 3 = 2x + 11").workOut!.caption!.text).toBe("x = 4");
    });
  });
  it("writes exact values as teachers do", () => {
    expect(exactText(60n, 5n)).toBe("12");
    expect(exactText(50n, 4n)).toBe("12.5");
    expect(exactText(50n, 7n)).toBe("50/7");
  });
});
