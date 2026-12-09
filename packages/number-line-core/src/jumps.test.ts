import { describe, expect, it } from "vitest";
import { apply, create, forView, metrics, renderSvg, revise, hash, NUMBER_LINE_ANSWER_COLOUR, validate } from "./index";

const track = () => create({ axis: { minimum: "0", maximum: "20", step: "1", variable: "" }, widthCm: 18 });

describe("number line jumps (ELC Entry 1)", () => {
  it("keeps lines without jumps byte-identical", () => {
    const plain = track();
    expect(plain.document).not.toHaveProperty("jumps");
    expect(renderSvg(plain)).not.toContain("data-jump");
    expect(metrics(plain.document).axisY).toBe(12);
  });

  it("draws labelled hops above the line, counting on and back", () => {
    const e = apply(track(), [
      { op: "add_jump", jump: { id: "j1", from: "5", to: "8", label: "+3" } },
      { op: "add_jump", jump: { id: "j2", from: "15", to: "14", label: "-1" } },
    ]);
    const svg = renderSvg(e);
    expect(svg.match(/data-jump=/g)).toHaveLength(2);
    expect(svg).toContain(">+3</text>");
    // A typed hyphen prints as a true minus sign.
    expect(svg).toContain(">−1</text>");
    expect(metrics(e.document).axisY).toBeGreaterThan(10);
  });

  it("keeps a shown label, a pupil line with a hidden answer, a blank line and no label distinct", () => {
    const e = apply(track(), [
      { op: "add_jump", jump: { id: "a", from: "2", to: "6", label: "+4", state: "answer-line" } },
      { op: "add_jump", jump: { id: "b", from: "10", to: "12", state: "answer-line" } },
      { op: "add_jump", jump: { id: "c", from: "14", to: "17", label: "+3", state: "hidden" } },
    ]);
    const pupil = renderSvg(e), answers = renderSvg(e, true);
    expect(pupil).not.toContain("+4");
    expect(pupil).not.toContain(NUMBER_LINE_ANSWER_COLOUR);
    expect(pupil.match(/h8" stroke-dasharray/g)).toHaveLength(2);
    expect(answers).toContain(">+4</text>");
    expect(answers).toContain(NUMBER_LINE_ANSWER_COLOUR);
    // The blank line stays a line; the hidden label never prints.
    expect(answers.match(/h8" stroke-dasharray/g)).toHaveLength(1);
    expect(answers).not.toContain("+3");
    expect(forView(e, "answer").document.jumps!.find(j => j.id === "a")).not.toHaveProperty("state");
  });

  it("edits and removes jumps, and refuses bad ones", async () => {
    let e = apply(track(), [{ op: "add_jump", jump: { id: "j1", from: "5", to: "8", label: "+3" } }]);
    e = await revise({ envelope: e, baseHash: await hash(e), operations: [{ op: "set_jump", id: "j1", to: "9", label: "+4", state: "answer-line" }] });
    expect(e.document.jumps).toEqual([{ id: "j1", from: "5", to: "9", label: "+4", state: "answer-line" }]);
    e = apply(e, [{ op: "set_jump", id: "j1", state: "show", label: "" }]);
    expect(e.document.jumps).toEqual([{ id: "j1", from: "5", to: "9" }]);
    expect(apply(e, [{ op: "remove_jump", id: "j1" }]).document).not.toHaveProperty("jumps");
    expect(() => apply(e, [{ op: "add_jump", jump: { id: "j2", from: "5", to: "25" } }])).toThrow(/visible range/);
    expect(() => apply(e, [{ op: "add_jump", jump: { id: "j2", from: "5", to: "5" } }])).toThrow(/different value/);
    expect(() => apply(e, [{ op: "add_jump", jump: { id: "j1", from: "1", to: "2" } }])).toThrow(/unique/);
    expect(() => apply(e, [{ op: "add_marker", marker: { id: "m", value: "3" } }])).toThrow(/on their own/);
    expect(() => apply(e, [{ op: "add_jump", jump: { id: "j2", from: "1", to: "2", label: "too long label" } }])).toThrow();
    // Two one-step hops side by side fit; two labels on top of each other do not.
    expect(() => apply(track(), [{ op: "add_jump", jump: { id: "a", from: "5", to: "6", label: "+1" } }, { op: "add_jump", jump: { id: "b", from: "6", to: "7", label: "+1" } }])).not.toThrow();
    expect(() => apply(track(), [{ op: "add_jump", jump: { id: "a", from: "5", to: "7", label: "+2" } }, { op: "add_jump", jump: { id: "b", from: "7", to: "5", label: "-2" } }])).toThrow(/overlap/);
    expect(() => validate({ ...e, document: { ...e.document, jumps: [] } })).toThrow();
  });
  it("takes decimal steps and gives a pupil line its full width", () => {
    expect(() => apply(track(), [{ op: "add_jump", jump: { id: "a", from: "5", to: "6", label: "+0.5" } }])).not.toThrow();
    // One step on an 18 cm line from 0 to 20 is under 9 mm: two 8 mm pupil lines side by side would touch.
    expect(() => apply(track(), [{ op: "add_jump", jump: { id: "a", from: "5", to: "6", state: "answer-line" } }, { op: "add_jump", jump: { id: "b", from: "6", to: "7", state: "answer-line" } }])).toThrow(/overlap/);
  });
});
