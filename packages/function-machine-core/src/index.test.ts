import { describe, expect, it } from "vitest";
import * as fm from "./index";
import * as io from "./interchange";
import { examples } from "./examples";
import { format, parse } from "./rational";
import { pieces, typeset } from "./maths-text";

const machine = (start: string, ops: string[], end: string) =>
  io.create({ spec: { machines: [{ start, ops, end }] } });

describe("function machines", () => {
  it("creates an empty two-box machine by default and keeps blanks distinct from hidden answers", () => {
    const e = fm.create();
    expect(e.document.machines[0].steps.map((s) => s.op.text)).toEqual(["", ""]);
    expect(e.document.machines[0].start.text).toBe("input");
    expect(() => fm.setSlot(e, "m1", "op:0", { show: "hidden" })).toThrow(/blank cannot hold a hidden answer/);
    const hidden = fm.setSlot(e, "m1", "op:0", { text: "× 3", show: "hidden" });
    expect(fm.renderSvg(hidden)).not.toContain("× 3");
    expect(fm.renderSvg(fm.forView(hidden, "answer", true))).toContain(fm.ANSWER_COLOUR);
  });

  it("counts a placeholder end left for pupils as a pupil space with no saved answer (ALG-02)", () => {
    const e = fm.setSlot(fm.setSlot(fm.create(), "m1", "end", { show: "hidden" }), "m1", "op:0", { text: "× 3", show: "hidden" });
    const m = e.document.machines[0];
    expect(fm.hasSavedAnswer(m, m.end)).toBe(false);
    expect(fm.hasSavedAnswer(m, m.steps[0].op)).toBe(true);
    expect(fm.hasSavedAnswer(m, m.start)).toBe(false);
    const typed = fm.setSlot(e, "m1", "end", { text: "15", show: "hidden" });
    expect(fm.hasSavedAnswer(typed.document.machines[0], typed.document.machines[0].end)).toBe(true);
  });

  it("refuses a value after the last box", () => {
    const e = fm.create();
    expect(() => fm.setSlot(e, "m1", "out:1", { text: "4" })).toThrow(/between two boxes/);
    const bad = structuredClone(e);
    bad.document.machines[0].steps[1].out = fm.value("4");
    expect(() => fm.validate(bad)).toThrow(/last box/);
  });

  it("reads operations and writes their inverses", () => {
    expect(fm.inverseText("x3")).toBe("÷ 3");
    expect(fm.inverseText("-8")).toBe("+ 8");
    expect(fm.inverseText("÷ 1/2")).toBe("× 1/2");
    expect(fm.inverseText("square")).toBe("√");
    expect(fm.inverseText("")).toBeNull();
    expect(fm.inverseText("÷ 0")).toBeNull();
    expect(fm.inverseText("× 0")).toBeNull();
  });

  it("works forwards only when asked, keeping what is entered, as hidden answers", () => {
    const e = machine("6", ["× 3", "− 8"], "");
    expect(e.document.machines[0].end.text).toBe("");
    const done = fm.complete(e).envelope;
    expect(done.document.machines[0].steps[0].out).toEqual({ text: "18", show: "hidden" });
    expect(done.document.machines[0].end).toEqual({ text: "10", show: "hidden" });
    expect(fm.complete(e, undefined, false, false).envelope.document.machines[0].steps[0].out).toBeNull();
  });

  it("works backwards from a numeric end through the inverse operations, exactly", () => {
    const done = fm.complete(machine("", ["× 3", "− 8"], "−11")).envelope.document.machines[0];
    expect(done.start.text).toBe("−1");
    expect(fm.complete(machine("", ["× 3"], "7")).envelope.document.machines[0].start.text).toBe("7/3");
    // Nothing goes back through × 0, ÷ 0, or through √ to a negative output.
    for (const [op, end] of [["÷ 0", "5"], ["× 0", "0"], ["√", "−3"]])
      expect(fm.complete(machine("", [op], end)).envelope.document.machines[0].start.text).toBe("");
    expect(fm.complete(machine("", ["√"], "3")).envelope.document.machines[0].start.text).toBe("9");
  });

  it("treats a placeholder end left for pupils as no answer, and fills it when asked (ALG-02)", () => {
    const e = fm.setSlot(machine("6", ["× 3", "− 8"], "output"), "m1", "end", { show: "hidden" });
    const answers = fm.renderSvg(fm.forView(e, "answer", true));
    expect(answers).not.toContain("output");
    expect(fm.renderSvg(e)).not.toContain("output");
    expect(fm.hasHidden(e)).toBe(false);
    const done = fm.complete(e).envelope.document.machines[0];
    expect(done.end).toEqual({ text: "10", show: "hidden" });
    expect(done.steps[0].out).toEqual({ text: "18", show: "hidden" });
    // Kept a pupil space even when filled items are shown.
    expect(fm.complete(e, undefined, false).envelope.document.machines[0].end).toEqual({ text: "10", show: "hidden" });
    // Backwards: an "input" pupil space is filled from a numeric end.
    const back = fm.setSlot(machine("input", ["× 5", "− 2"], "28"), "m1", "start", { show: "hidden" });
    expect(fm.complete(back).envelope.document.machines[0].start).toEqual({ text: "6", show: "hidden" });
    // A shown placeholder is a label the teacher kept, and a real hidden answer still prints.
    expect(fm.renderSvg(fm.forView(machine("6", ["× 3"], "output"), "answer"))).toContain("output");
  });

  it("adds the inverse machine beneath, running right to left", () => {
    const e = fm.addInverse(machine("input", ["× 5", "− 2"], "28"), "m1");
    const inv = e.document.machines[1];
    expect(inv.direction).toBe("left");
    expect(inv.steps.map((s) => s.op.text)).toEqual(["+ 2", "÷ 5"]);
    expect(inv.start.text).toBe("28");
    expect(fm.complete(e, "m2").envelope.document.machines[1].end.text).toBe("input");
    expect(() => fm.addInverse(fm.create(), "m1")).toThrow(/no inverse/);
  });

  it("raises a teacher note for a value that does not follow, unless the error is deliberate", () => {
    const e = machine("6", ["× 3", "− 8"], "12");
    expect(fm.warnings(e)).toEqual(["6 × 3 − 8 is 10, not 12."]);
    expect(fm.warnings(io.create({ envelope: { ...e, document: { ...e.document, intentionalError: true } } }))).toEqual([]);
  });

  it("prints maths: true minus, times, italic letters and stacked fractions", () => {
    expect(typeset("x3")).toBe("× 3");
    expect(typeset("-8")).toBe("−8");
    expect(pieces("× 1/3").map((p) => p.kind)).toEqual(["text", "fraction"]);
    expect(pieces("3n + 2").some((p) => p.kind === "text" && p.italic && p.text === "n")).toBe(true);
    const svg = fm.renderSvg(machine("n", ["× 1/3"], "output"));
    expect(svg).toContain('font-style="italic"');
    expect(svg).toContain("<line");
  });

  it("reads and formats exact values", () => {
    expect(format(parse("2.5")!)).toBe("2.5");
    expect(format(parse("1 1/2")!)).toBe("1.5");
    expect(format(parse("−4/6")!)).toBe("−2/3");
    expect(parse("input")).toBeNull();
  });

  it("round-trips links, files and every example", async () => {
    for (const x of examples)
      for (const worked of [false, true]) {
        const e = x.make(worked);
        expect(fm.parseFile(fm.canonical(e))).toEqual(e);
        expect(fm.decodeLinkHash(fm.linkHash(e))).toEqual(e);
        expect(fm.exportIssue(e)).toBeNull();
        if (!x.id.startsWith("spot")) expect(fm.warnings(e), x.id).toEqual([]);
      }
    const e = examples[0].make(false);
    expect(fm.editorLink(e, "https://mathsdock.co.uk/tools/graph")).toMatch(/\/tools\/function-machine#function-machine=/);
    expect(await fm.hash(e)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("revises through the connector operations against the exact hash", async () => {
    const e = io.create({ spec: { ops: ["× 3", ""], start: "4", end: { text: "20", hidden: true } } });
    const next = await io.revise({
      envelope: e,
      baseHash: await fm.hash(e),
      operations: [
        { op: "set_item", machineId: "m1", slot: "op:1", text: "+ 8" },
        { op: "add_box", machineId: "m1", text: "÷ 2" },
        { op: "complete", machineId: "m1" },
      ],
    });
    expect(next.document.machines[0].steps.map((s) => s.op.text)).toEqual(["× 3", "+ 8", "÷ 2"]);
    expect(next.document.machines[0].steps[1].out?.text).toBe("20");
    expect(next.document.machines[0].end.text).toBe("20");
    await expect(io.revise({ envelope: e, baseHash: "0".repeat(64), operations: [] })).rejects.toThrow(/stale_hash/);
  });
  it("leaves out an item in both copies, with no blank, and keeps a blank left out", () => {
    const e0 = fm.create();
    const id = e0.document.machines[0].id;
    let e = fm.setSlot(e0, id, "end", { text: "12", show: "omit" });
    expect(fm.renderSvg(fm.forView(e, "answer", true))).not.toMatch(/>12</);
    const dots = (svg: string) => (svg.match(/stroke-dasharray/g) ?? []).length;
    e = fm.setSlot(e, id, "end", { text: "" });
    expect(e.document.machines[0].end).toEqual({ text: "", show: "omit" });
    expect(dots(fm.renderSvg(e))).toBe(dots(fm.renderSvg(fm.setSlot(e, id, "end", { show: "show" }))) - 1);
  });

  it("prints a sign before a box's pupil blank, and the saved operation on the answers copy", async () => {
    const plain = io.create({ spec: { start: "4", ops: ["", "− 3"], end: "17" } });
    const e = io.create({ spec: { start: "4", ops: [{ text: "", sign: "×" }, "− 3"], end: "17" } });
    expect(e.document.machines[0].steps[0].sign).toBe("×");
    const svg = fm.renderSvg(e);
    expect(svg).toContain("×");
    expect(fm.renderSvg(plain)).not.toContain("×");
    const back = await io.revise({ envelope: e, baseHash: await fm.hash(e), operations: [{ op: "set_item", machineId: "m1", slot: "op:0", sign: "none" }] });
    expect(fm.canonical(back)).toBe(fm.canonical(plain));
  });
});

