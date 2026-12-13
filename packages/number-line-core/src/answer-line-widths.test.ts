// Answer-line tick blanks (Tim's P3): long enough to hand-write the value they hide, never shorter than the old
// 5 mm blank, never reaching a neighbour, and never making validate() refuse a line it used to accept.
import { describe, expect, it } from "vitest";
import { fractionString, rational } from "../../ratio-table-core/src/numbers";
import { forAll } from "../../../src/testing/random";
import { create, documentSchema, RENDERER_VERSION, labelKey, labelled, position, printFacts, renderSvg, ticks, tickLabelWidths, validate, type LineDocument } from "./index";

const blanks = (...values: string[]) => Object.fromEntries(values.map((v) => [labelKey(v), "answer-line"]));
const widthAt = (d: LineDocument, v: string) => tickLabelWidths(d).get(labelKey(v))!;

/** The tick-label rules validate() applied when every answer-line blank was 5 mm long. */
function fitsWithFiveMmBlanks(d: LineDocument) {
  const widths = tickLabelWidths(d);
  let previous: { x: number; w: number } | undefined;
  for (const v of ticks(d)) {
    const state = d.teaching.labels[labelKey(v)] ?? "value";
    if (!labelled(d, v) || state === "hidden") continue;
    const w = state === "answer-line" ? 5 : widths.get(v)!,
      x = position(d, v);
    if (previous && x - previous.x < (previous.w + w) / 2 + 1.3) return false;
    if (x - w / 2 < 0.5 || x + w / 2 > d.widthCm * 10 - 0.5) return false;
    if (d.axis.variable && d.axis.variableBelow && x + w / 2 > d.widthCm * 10 - 7) return false;
    previous = { x, w };
  }
  return true;
}

describe("answer-line tick blank widths", () => {
  it("a blank hiding 0.865 is longer than 5 mm: one and a half times the printed value", () => {
    const axis = { minimum: "0.86", maximum: "0.87", step: "0.005" };
    const shown = create({ axis, widthCm: 12 }).document;
    const e = create({ axis, widthCm: 12, teaching: { labels: blanks("0.865") } });
    const w = widthAt(e.document, "0.865");
    expect(w).toBeGreaterThan(5);
    expect(w).toBeCloseTo(1.5 * widthAt(shown, "0.865"), 6);
    // The drawn dashed line and the reported answer-line length are that width.
    const x = position(e.document, "173/200");
    expect(renderSvg(e)).toContain(`<path d="M${x - w / 2} `);
    expect(renderSvg(e)).toContain(`h${w}" stroke-dasharray=".4 .7"`);
    expect(printFacts(e.document).referenceFeatures.answerLineLengthsMm).toContain(Math.round(w * 10) / 10);
  });

  it("is capped between close neighbours, so it never reaches the next label", () => {
    const axis = { minimum: "0.84", maximum: "0.88", step: "0.01" };
    const wide = create({ axis, widthCm: 8, teaching: { labels: blanks("0.85", "0.86") } }).document;
    const narrow = create({ axis, widthCm: 6, teaching: { labels: blanks("0.85", "0.86") } }).document;
    expect(widthAt(wide, "0.85")).toBeCloseTo(1.5 * widthAt(wide, "0.84"), 6);
    for (const v of ["0.85", "0.86"]) {
      const w = widthAt(narrow, v);
      expect(w).toBeLessThan(widthAt(wide, v));
      expect(w).toBeGreaterThanOrEqual(5);
    }
    // Two neighbouring blanks share the gap between them, keeping the 1.3 mm clearance.
    const gap = position(narrow, labelKey("0.86")) - position(narrow, labelKey("0.85"));
    expect((widthAt(narrow, "0.85") + widthAt(narrow, "0.86")) / 2 + 1.3).toBeLessThanOrEqual(gap);
    // A blank beside a shown value leaves that value its room too.
    const gapToValue = position(narrow, labelKey("0.85")) - position(narrow, labelKey("0.84"));
    expect((widthAt(narrow, "0.85") + widthAt(narrow, "0.84")) / 2 + 1.3).toBeLessThanOrEqual(gapToValue);
  });

  it("is never shorter than 5 mm, even for a one-digit value", () => {
    const e = create({ teaching: { labels: blanks("0", "1", "-3") } });
    for (const v of ["0", "1", "-3"]) expect(widthAt(e.document, v)).toBeGreaterThanOrEqual(5);
    expect(widthAt(e.document, "1")).toBe(5);
  });

  it("validate never newly refuses a line that was valid with 5 mm blanks", () => {
    let checked = 0;
    forAll(400, (r) => {
      const sn = r.big(1n, 12n), sd = r.pick([1n, 2n, 4n, 5n, 10n, 100n, 1000n]), start = r.big(-40n, 40n), n = r.big(2n, 24n);
      const at = (k: bigint) => fractionString(rational(k * sn, sd));
      const d = documentSchema.parse({
        axis: { minimum: at(start), maximum: at(start + n), step: at(1n), labelEvery: r.int(1, 3), variableBelow: r.int(0, 3) === 0, numberFormat: r.pick(["decimal", "decimal", "fraction"] as const) },
        widthCm: r.pick([6, 8, 10, 12, 14, 18]),
      });
      for (const v of ticks(d)) {
        const pick = r.int(0, 3);
        if (pick === 1) d.teaching.labels[labelKey(v)] = "answer-line";
        if (pick === 2) d.teaching.labels[labelKey(v)] = "hidden";
      }
      const widths = tickLabelWidths(d);
      for (const v of ticks(d))
        if (d.teaching.labels[labelKey(v)] === "answer-line" && labelled(d, v)) expect(widths.get(v)!).toBeGreaterThanOrEqual(5);
      if (!fitsWithFiveMmBlanks(d)) return;
      checked++;
      const envelope = { schemaVersion: 1, rendererVersion: RENDERER_VERSION, styleProfile: "examination-v1", kind: "number-line", document: d };
      expect(() => validate(envelope)).not.toThrow();
    });
    expect(checked).toBeGreaterThan(50);
  });
});
