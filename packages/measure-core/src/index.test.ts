import { describe, expect, it } from "vitest";
import * as m from "./index";
import * as io from "./interchange";
import { examples, plainSets } from "./examples";

const svgSize = (svg: string) => {
  const [, w, h] = svg.match(/width="([\d.]+)mm" height="([\d.]+)mm"/)!;
  const box = svg.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/)!;
  return { w: Number(w), h: Number(h), vw: Number(box[1]), vh: Number(box[2]) };
};

describe("measures core", () => {
  it("draws the ruler true size: centimetre ticks exactly 10 mm apart, one user unit per millimetre", () => {
    for (const lengthCm of [3, 10, 15, 20]) {
      const e = m.envelopeOf({ ...m.newRuler("line", 2, lengthCm), mm: true });
      const g = m.layout(e);
      expect(g.cmTicks).toHaveLength(lengthCm + 1);
      g.cmTicks.slice(1).forEach((x, k) => expect(x - g.cmTicks[k]).toBeCloseTo(10, 9));
      const s = svgSize(m.renderSvg(e));
      expect(s.w).toBe(s.vw);
      expect(s.h).toBe(s.vh);
      // Every tick in the SVG: millimetre ticks 1 mm apart, numbers under each centimetre.
      const ticks = [...m.renderSvg(e).matchAll(/M([\d.]+) [\d.]+V/g)].map((t) => Number(t[1])).filter((x) => x >= g.cmTicks[0] - 1e-9);
      const unique = [...new Set(ticks)].sort((a, b) => a - b);
      expect(unique).toHaveLength(lengthCm * 10 + 1);
      unique.slice(1).forEach((x, k) => expect(x - unique[k]).toBeCloseTo(1, 2));
    }
  });

  it("puts the object exactly over its centimetres, from 0 or further along", () => {
    const at0 = m.layout(m.envelopeOf(m.newRuler("pencil", 7)));
    expect(at0.object!.x0).toBe(at0.cmTicks[0]);
    expect(at0.object!.x1).toBeCloseTo(at0.cmTicks[7], 9);
    const along = m.layout(m.envelopeOf({ ...m.newRuler("crayon", 6), startCm: 2 }));
    expect(along.object!.x0).toBeCloseTo(along.cmTicks[2], 9);
    expect(along.object!.x1).toBeCloseTo(along.cmTicks[8], 9);
    // Each object's drawing ends exactly at its two ends.
    for (const kind of m.OBJECTS) {
      const xs = [...m.objectSvg(kind, 20, 5, 70).matchAll(/(?:[MLH]|\sx=")([\d.]+)/g)].map((x) => Number(x[1]));
      const rect = m.objectSvg(kind, 20, 5, 70).match(/<rect x="[\d.]+" y="[\d.]+" width="([\d.]+)"/);
      expect(Math.min(...xs)).toBeCloseTo(20, 6);
      expect(rect ? 20 + Number(rect[1]) : Math.max(...xs)).toBeCloseTo(90, 6);
    }
    // Without the ruler the line is still true size: 8 cm is 80 mm.
    const line = m.layout(m.envelopeOf({ ...m.newRuler("line", 8), ruler: false }));
    expect(line.object!.x1 - line.object!.x0).toBe(80);
    expect(line.cmTicks).toEqual([]);
  });

  it("refuses an object past the ruler's end, half-step positions and off-tick pointers", () => {
    expect(() => m.envelopeOf({ ...m.newRuler("pencil", 8), startCm: 3 })).toThrow(/past the end/);
    expect(() => m.envelopeOf({ ...m.newRuler("pencil", 7.3) })).toThrow(/whole or half/);
    expect(() => m.envelopeOf(m.newDial("kg", 10, 1, 2, 4.3))).toThrow(/sit on a tick/);
    expect(() => m.envelopeOf(m.newDial("kg", 10, 3, 2, 3))).toThrow(/whole number of numbered steps/);
    expect(() => m.envelopeOf(m.newDial("kg", 10, 1, 2, 4.5))).not.toThrow();
    expect(() => m.envelopeOf(m.newCompare("towers", [3, 11]))).toThrow();
  });

  it("keeps blank, hidden and left-out readings distinct; the pupil copy never shows a hidden reading", () => {
    const e = examples.find((x) => x.id === "ruler-pencil")!.make(false);
    const pupil = m.renderSvg(m.forView(e, "pupil", true));
    expect(pupil).not.toContain(m.ANSWER_COLOUR);
    expect(pupil).toContain('stroke-dasharray="0.1 0.9"');
    expect(pupil.split(">7<").length - 1).toBe(1); // only the ruler number 7
    const answer = m.renderSvg(m.forView(e, "answer", true));
    expect(answer).toContain(`fill="${m.ANSWER_COLOUR}">7<`);
    expect(m.layout(m.forView(e, "answer", true)).height).toBe(m.layout(e).height);
    const omitted = m.setReading(e, { show: "omit" });
    expect(m.renderSvg(omitted)).not.toContain("stroke-dasharray");
    expect(() => m.setReading(m.create(), { show: "hidden" })).toThrow(/blank cannot hold a hidden answer/);
    // A worked copy shows the reading as ordinary text the teacher edits on.
    expect(m.readingOf(m.forView(e, "answer").document.picture)).toEqual({ text: "7", show: "show" });
  });

  it("rings letters on both copies or only on the answers copy", () => {
    const e = examples.find((x) => x.id === "tallest-tower")!.make(false);
    expect(m.renderSvg(e)).not.toContain("<circle");
    expect(m.renderSvg(m.forView(e, "answer", true))).toContain(`stroke="${m.ANSWER_COLOUR}"`);
    let n = m.setRing(e, 0, m.nextRing(m.ringState(e.document.picture, 0), false));
    expect(n.document.picture).toMatchObject({ ringed: [0], answer: [2] });
    n = m.setRing(n, 2, "none");
    expect(n.document.picture).toMatchObject({ ringed: [0], answer: [] });
    expect(() => m.setRing(m.create(), 0, "ringed")).toThrow(/compare and balance/);
    const worked = m.forView(e, "answer");
    expect(worked.document.picture).toMatchObject({ ringed: [2], answer: [] });
  });

  it("tilts the balance to the heavier side and keeps the dial's pointer on its value", () => {
    const left = m.renderSvg(m.envelopeOf(m.newBalance(["ball", "box"], "left")));
    const level = m.renderSvg(m.envelopeOf(m.newBalance(["ball", "box"], "level")));
    expect(left).not.toBe(level);
    expect(m.dialAngle(m.newDial("kg", 10, 1, 2, 0), 0)).toBe(-150);
    expect(m.dialAngle(m.newDial("kg", 10, 1, 2, 0), 10)).toBe(150);
    expect(m.dialAngle(m.newDial("kg", 10, 1, 2, 0), 5)).toBe(0);
  });

  it("notes a typed reading that disagrees with the picture, and keeps it", () => {
    const e = m.setReading(m.create(), { text: "8" });
    expect(m.warnings(e).join(" ")).toMatch(/says 8 but the picture shows 7 cm/);
    expect(m.readingOf(e.document.picture)!.text).toBe("8");
    expect(m.drawnValue(m.create().document.picture)).toBe("7");
  });

  it("round-trips files and editor links", () => {
    for (const x of [...examples.flatMap((x) => [x.make(false), x.make(true)]), ...plainSets.map((p) => p.make())]) {
      expect(m.parseFile(JSON.stringify(x))).toEqual(x);
      expect(m.decodeLinkHash(m.linkHash(x))).toEqual(x);
      expect(m.exportIssue(x)).toBeNull();
    }
    expect(m.editorLink(m.create(), "https://mathsdock.co.uk/")).toMatch(/^https:\/\/mathsdock\.co\.uk\/tools\/measures#measures=/);
  });

  it("connector create and revise use the same schema", async () => {
    const e = io.create({ spec: { picture: { type: "ruler", objectCm: 6, startCm: 2, object: "crayon", reading: { text: "6", hidden: true } } } });
    expect(e.document.picture).toMatchObject({ type: "ruler", startCm: 2, objectCm: 6, lengthCm: 10, reading: { text: "6", show: "hidden" } });
    const r = await io.revise({ envelope: e, baseHash: await m.hash(e), operations: [{ op: "set_reading", show: "show" }, { op: "set_settings", settings: { lines: "bold" } }] });
    expect(m.readingOf(r.document.picture)!.show).toBe("show");
    expect(r.document.lines).toBe("bold");
    const c = await io.revise({ envelope: r, baseHash: await m.hash(r), operations: [{ op: "set_picture", picture: { type: "compare", sizes: [4, 6], style: "towers" } }, { op: "set_ring", letter: 1, state: "answer" }] });
    expect(c.document.picture).toMatchObject({ type: "compare", style: "towers", answer: [1] });
    await expect(io.revise({ envelope: e, baseHash: "0".repeat(64), operations: [] })).rejects.toThrow(/stale_hash/);
    expect(m.readingOf(io.create({ spec: { example: "kitchen-scale-kg", worked: true } }).document.picture)!.show).toBe("show");
    expect(io.create({ spec: { picture: { type: "dial", max: 5, major: 1, value: 3 } } }).document.picture).toMatchObject({ unit: "kg", minor: 2 });
  });
});

describe("the picture's words in the pupil copy (review USE-01)", () => {
  const label = (e: m.Envelope) => m.renderSvg(e).match(/aria-label="([^"]*)"/)![1];
  it("never give a reading the pupil writes, blank or hidden", () => {
    const blank = m.create();
    expect(label(blank)).toBe("Measures: a pencil on a 10 cm ruler, from 0 cm, to measure");
    expect(label(m.setReading(blank, { text: "7", show: "hidden" }))).not.toMatch(/7/);
    expect(label(m.setReading(blank, { text: "7", show: "show" }))).toContain("to 7 cm");
    const dial = m.envelopeOf(m.newDial());
    expect(label(dial)).toBe("Measures: a scale dial from 0 to 10 kg, to read");
    expect(label(m.setReading(dial, { text: "4", show: "hidden" }))).not.toMatch(/pointer/);
    expect(label(m.setReading(dial, { text: "4", show: "show" }))).toContain("pointer at 4 kg");
    expect(label(m.envelopeOf({ ...m.newRuler(), ruler: false }))).not.toMatch(/7/);
  });
});
