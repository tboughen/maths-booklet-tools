import { describe, expect, it } from "vitest";
import { create, hasSavedAnswer, setSlot } from "../../packages/function-machine-core/src";
import { drawMachines, machinesText, readMachines } from "./typeMaths";

describe("function machines: type the maths", () => {
  it("reads start, boxes and end; ? is a blank for pupils and nothing is worked out", () => {
    const r = readMachines("7 → x4 → +3 → ?");
    expect(r.error).toBeUndefined();
    expect(r.machines[0]).toEqual({ start: "7", steps: [{ op: "x4", out: null }, { op: "+3", out: null }], end: "" });
    const e = drawMachines(create(), r);
    expect(e.document.machines[0].end).toEqual({ text: "", show: "show" });
    expect(machinesText(e)).toBe("7 → x4 → +3 → ?");
  });
  it("reads a value between two boxes and several machines", () => {
    const r = readMachines("12 -> ÷4 -> 3 -> +6 -> ?\nx -> ×3 -> ?");
    expect(r.machines).toHaveLength(2);
    expect(r.machines[0].steps[0].out).toBe("3");
  });
  it("gives a teacher-worded reason for text it cannot read", () => {
    expect(readMachines("7 → banana → ?").error).toMatch(/not an operation/);
    expect(readMachines("7 → ?").error).toMatch(/at least one box/);
  });
  it("keeps a pupil space retyped as a pupil space, from the diagram when typing began", () => {
    let start = drawMachines(create(), readMachines("7 → ×4 → +3 → 31"));
    start = setSlot(start, "m1", "end", { show: "hidden" });
    const typed = drawMachines(start, readMachines("7 → ×4 → +3 → 31"), start);
    expect(typed.document.machines[0].end).toEqual({ text: "31", show: "hidden" });
    expect(hasSavedAnswer(typed.document.machines[0], typed.document.machines[0].end)).toBe(true);
    // Emptied: a plain blank, never a hidden blank.
    const emptied = drawMachines(start, readMachines("7 → ×4 → +3 → ?"), start);
    expect(emptied.document.machines[0].end.show).toBe("show");
  });
  it("matches retyped items by text first, so inserting a step never prints a hidden operation", () => {
    let start = drawMachines(create(), readMachines("7 → ×4 → +3 → ?"));
    start = setSlot(start, "m1", "op:1", { show: "hidden" });
    const typed = drawMachines(start, readMachines("7 → +1 → ×4 → +3 → ?"), start);
    const ops = typed.document.machines[0].steps.map((s) => s.op);
    expect(ops).toEqual([
      { text: "+1", show: "show" },
      { text: "×4", show: "show" },
      { text: "+3", show: "hidden" },
    ]);
  });
  it("deleting the first machine does not hand its states to the second", () => {
    let start = drawMachines(create(), readMachines("5 → ×2 → ?\n3 → +4 → 7"));
    start = setSlot(start, "m1", "start", { show: "hidden" });
    start = setSlot(start, "m2", "end", { show: "hidden" });
    const typed = drawMachines(start, readMachines("3 → +4 → 7"), start);
    const m = typed.document.machines[0];
    expect(m.id).toBe("m2");
    expect(m.start).toEqual({ text: "3", show: "show" });
    expect(m.end).toEqual({ text: "7", show: "hidden" });
    // Edited as well as moved: still continues the machine it most resembles.
    const edited = drawMachines(start, readMachines("3 → +5 → 7"), start).document.machines[0];
    expect(edited.id).toBe("m2");
    expect(edited.start.show).toBe("show");
    expect(edited.end).toEqual({ text: "7", show: "hidden" });
  });
});
