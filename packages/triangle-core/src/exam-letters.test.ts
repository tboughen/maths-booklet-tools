import { describe, expect, it } from "vitest";
import * as core from "./index";
import * as ti from "./interchange";
import { examples } from "./examples";

/** Exam parity (22 December 2026): italic letters in side labels, units upright. Absent, nothing changes. */
const spec = (more: Record<string, unknown> = {}) =>
  ti.create({ spec: { shape: "right", labels: [{ ref: "e:AB", label: { text: "8", state: "value", unit: "cm" } }, { ref: "e:BC", label: { text: "x", state: "symbol" } }, { ref: "e:AC", label: { text: "2y + 1", state: "symbol" } }], ...more } });
const label = (svg: string, ref: string) => svg.match(new RegExp(`data-triangle-label="${ref}"[^>]*>.*?<text[^>]*>(.*?)</text>`))![1];

describe("Triangle italic letters", () => {
  it("leaves examples and plain diagrams unchanged", () => {
    for (const x of examples) expect(core.canonical(x.build())).not.toContain("labelLetters");
    const svg = core.renderSvg(spec());
    expect(svg).not.toContain("<tspan font-style");
  });

  it("prints letters italic and numbers and units upright", async () => {
    const e = spec({ labelLetters: "italic" });
    expect(e.document.labelLetters).toBe("italic");
    const svg = core.renderSvg(e);
    expect(label(svg, "e:AC")).toMatch(/^2<tspan font-style="italic">y<\/tspan> \+ 1( cm)?$/);
    expect(label(svg, "e:AB")).not.toContain("italic");
    expect(label(svg, "e:BC")).toMatch(/^<tspan font-style="italic">x<\/tspan>( cm)?$/);
    // Revising back to upright removes the field.
    const back = await ti.revise({ envelope: e, baseHash: await ti.hash(e), operations: [{ op: "set_print", labelLetters: "upright" }] });
    expect(core.canonical(back)).not.toContain("labelLetters");
    expect(core.canonical(spec({ labelLetters: "upright" }))).not.toContain("labelLetters");
  });
});
