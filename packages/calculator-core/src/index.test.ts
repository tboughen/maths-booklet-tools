import { describe, expect, it } from "vitest";
import * as c from "./index";
import * as io from "./interchange";
import { examples, plainSets } from "./examples";

const ex = (id: string) => examples.find((x) => x.id === id)!.make(false);

describe("calculator display core", () => {
  it("prints at true size: a 60 mm panel, 9 mm × 6.5 mm keys, booklet text never shrunk", () => {
    const g = c.layout(ex("standard-form-display"));
    expect(g.panel!.w).toBe(60);
    expect(g.panel!.h).toBeGreaterThan(16);
    expect(g.panel!.h).toBeLessThan(21);
    const svg = c.renderSvg(ex("key-sequence"));
    expect(svg).toContain('width="9" height="6.5"');
    const sizes = [...svg.matchAll(/font-size="([\d.]+)"/g)].map((m) => Number(m[1]) * (72 / 25.4));
    // Powers print at 70 % of 11 pt as every MathsDock power does; everything else is 10 pt or more.
    const powers = [c.INPUT_PT, c.RESULT_PT, c.SMALL_PT].map((p) => p * 0.7);
    expect(Math.min(...sizes.filter((s) => !powers.some((p) => Math.abs(p - s) < 0.01)))).toBeGreaterThanOrEqual(9.99);
  });

  it("grows a display to hold a long input line, never shrinking its text", () => {
    const e = c.setDocument(c.create(), (d) => void (d.display!.input = c.part("(2.4×10^3)×(9.5×10^5)÷(3.1×10^-2)+(4.4×10^-6)")));
    expect(c.layout(e).panel!.w).toBeGreaterThan(60);
    expect(c.warnings(e).join(" ")).toMatch(/grew/);
  });

  it("reads natural display: powers, fractions, true minus signs", () => {
    expect(c.parseInput("6.3×10^8÷1.4×10^-3")).toEqual([
      { kind: "text", text: "6.3×10", sup: false },
      { kind: "text", text: "8", sup: true },
      { kind: "text", text: "÷1.4×10", sup: false },
      { kind: "text", text: "−3", sup: true },
    ]);
    expect(c.parseInput("{8.4×10^4/3.2×10^5}")[0].kind).toBe("frac");
    expect(() => c.parseInput("{1/{2/3}}")).toThrow(/fraction/);
    expect(() => c.parseInput("3 % 4")).toThrow(/input line uses/);
    expect(c.renderSvg(ex("e-notation-padded"))).toContain(">−05<");
  });

  it("reads a braced power inside a fraction, matching the fraction's own closing brace", () => {
    const runs = c.parseInput("{a^{2}/b}+1");
    expect(runs[0]).toEqual({ kind: "frac", num: [{ kind: "text", text: "a", sup: false }, { kind: "text", text: "2", sup: true }], den: [{ kind: "text", text: "b", sup: false }] });
    expect(runs[1]).toEqual({ kind: "text", text: "+1", sup: false });
    expect(c.parseInput("{2/x^{2n}}")[0].kind).toBe("frac");
    expect(() => c.parseInput("{{1/2}/3}")).toThrow(/fraction/);
    expect(() => c.parseInput("{a^{2}/b")).toThrow(/top\/bottom/);
  });

  it("draws a hidden or blank input box tall enough for a stacked fraction", () => {
    for (const state of ["hidden", "blank"] as const) {
      const e = c.setDocument(c.create(), (d) => void (d.display!.input = { text: state === "blank" ? "" : "{8.4×10^4/3.2×10^5}", state }));
      const row = c.layout(e).hits.find((h) => h.id === "input")!;
      const rect = c.renderSvg(c.forView(e, "pupil", true)).match(/<rect x="[\d.]+" y="([\d.]+)" width="[\d.]+" height="([\d.]+)" rx="0.6"[^>]*stroke-dasharray/)!;
      expect(Number(rect[2])).toBeCloseTo(row.height, 2);
      expect(Number(rect[1])).toBeCloseTo(row.y, 2);
    }
    const frac = c.setDocument(c.create(), (d) => void (d.display!.input = { text: "{8.4×10^4/3.2×10^5}", state: "hidden" }));
    const h = Number(c.renderSvg(frac).match(/height="([\d.]+)" rx="0.6"/)![1]);
    expect(h).toBeGreaterThan(7.5);
  });

  it("caps a key row at MAX_PER_ROW (16) everywhere", () => {
    expect(c.MAX_PER_ROW).toBe(16);
    const keys = Array.from({ length: 20 }, () => ({ key: "1" as const, state: "shown" as const }));
    const e = c.setDocument(c.create(), (d) => void (d.keys = keys));
    expect(c.layout(e).keyAt[16]).toMatchObject({ x: c.layout(e).keyAt[0].x });
    expect(() => c.validate({ ...e, document: { ...e.document, keysPerRow: 17 } })).toThrow();
    expect(c.validate({ ...e, document: { ...e.document, keysPerRow: 16 } }).document.keysPerRow).toBe(16);
  });

  it("keeps blank, hidden and a shown zero distinct; hidden prints only on the answers copy", () => {
    const e = ex("fraction-display");
    expect(c.hasHidden(e)).toBe(true);
    const pupil = c.renderSvg(c.forView(e, "pupil", true));
    expect(pupil).not.toContain(c.ANSWER_COLOUR);
    expect(pupil).not.toContain("2.625");
    const answer = c.renderSvg(c.forView(e, "answer", true));
    expect(answer).toContain(c.ANSWER_COLOUR);
    expect(answer).toContain("2.625");
    expect(c.layout(c.forView(e, "answer", true)).height).toBe(c.layout(e).height);
    // A worked copy shows the hidden parts as ordinary text.
    const worked = c.forView(e, "answer");
    expect(c.hasHidden(worked)).toBe(false);
    // A blank saves nothing and prints nothing on either copy.
    const blank = c.setDocument(e, (d) => {
      const r = d.display!.result!;
      if (r.format === "standard") r.exponent = c.withState(r.exponent, "blank");
    });
    expect(c.renderSvg(c.forView(blank, "answer", true))).not.toContain("−1");
    expect(() => c.setDocument(e, (d) => void (d.display!.result = { format: "decimal", value: { text: "4", state: "blank" } }))).toThrow(/saves no answer/);
    // Zero is a value, shown like any other.
    const zero = c.setDocument(e, (d) => void (d.display!.result = { format: "decimal", value: c.part("0") }));
    expect(c.renderSvg(zero)).toMatch(/>0</);
  });

  it("hides and blanks keys; the answers copy prints hidden keys in red", () => {
    const e = ex("type-a-number");
    const pupil = c.renderSvg(e);
    expect(pupil.split("stroke-dasharray").length - 1).toBe(4);
    expect(pupil).not.toContain(c.ANSWER_COLOUR);
    expect(c.renderSvg(c.forView(e, "answer", true)).split(`fill="${c.ANSWER_COLOUR}"`).length - 1).toBeGreaterThanOrEqual(4);
    expect(c.keysFromSequence("2.5 ×10^x (-) 4 =").map((k) => k.key)).toEqual(["2", ".", "5", "×10^x", "(-)", "4", "="]);
    expect(c.keysFromSequence("3 x 4 S⇔D").map((k) => k.key)).toEqual(["3", "×", "4", "S<>D"]);
    expect(() => c.keysFromSequence("3 % 4")).toThrow(/not a key/);
  });

  it("warns, never corrects, when a result is not standard form", () => {
    const e = c.setDocument(c.create(), (d) => void (d.display!.result = { format: "standard", mantissa: c.part("12"), exponent: c.part("4") }));
    expect(c.warnings(e).join(" ")).toMatch(/not standard form/);
    expect(c.renderSvg(e)).toContain(">12<");
  });

  it("refuses broken files with specific errors", () => {
    const e = c.create();
    expect(() => c.setDocument(e, (d) => void (d.display = null))).toThrow(/display, keys or both/);
    expect(() => c.setDocument(e, (d) => void ((d.display!.result as { mantissa: c.Part }).mantissa = c.part("3.2.1")))).toThrow(/decimal such as 3.2/);
    expect(() => c.setDocument(e, (d) => void ((d.display!.result as { exponent: c.Part }).exponent = c.part("123")))).toThrow(/−99 to 99/);
    expect(() => c.setDocument(e, (d) => void (d.keys = [{ key: "", state: "shown" }]))).toThrow(/has no key/);
    expect(() => c.validate({ ...e, document: { ...e.document, keys: [{ key: "sin", state: "shown" }] } })).toThrow(/A key is one of/);
  });

  it("round-trips links and files; every example and plain set validates", () => {
    for (const e of [...examples.flatMap((x) => [x.make(false), x.make(true)]), ...plainSets.map((x) => x.make())]) {
      expect(c.decodeLinkHash(c.linkHash(e))).toEqual(e);
      expect(c.parseFile(JSON.stringify(e))).toEqual(e);
      expect(c.renderSvg(e)).toMatch(/^<svg/);
      expect(c.exportIssue(e)).toBeNull();
    }
    expect(c.editorLink(c.create(), "https://mathsdock.co.uk/")).toMatch(/\/tools\/calculator-display#calculator-display=/);
  });

  it("connector create and revise use the same schema", async () => {
    const e = io.create({ spec: { display: { input: "2.5×10^4×3.6×10^5", result: { format: "standard", mantissa: { text: "9", state: "hidden" }, exponent: { text: "9", state: "hidden" } } }, sequence: "2.5 ×10^x 4 × 3.6 ×10^x 5 =" } });
    expect(e.document.keys).toHaveLength(12);
    const r = await io.revise({ envelope: e, baseHash: await c.hash(e), operations: [{ op: "set_state", part: "key3", state: "hidden" }, { op: "set_state", part: "exponent", state: "shown" }] });
    expect(r.document.keys[3].state).toBe("hidden");
    await expect(io.revise({ envelope: e, baseHash: "0".repeat(64), operations: [] })).rejects.toThrow(/stale_hash/);
    expect(c.hasHidden(io.create({ spec: { example: "fraction-display", worked: true } }))).toBe(false);
    expect(io.create({ spec: { sequence: "1 =" } }).document.display).toBeNull();
  });
});
