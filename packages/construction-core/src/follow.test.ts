import { describe, expect, it } from "vitest";
import * as c from "./index";
import { examples } from "./examples";
import { movePointWithConstructions, recipeOf } from "./follow";

const groupsOf = (e: c.Envelope) => [...new Set([...e.document.points, ...e.document.objects].map((x) => x.group).filter((g): g is string => !!g))];

describe("constructions follow their points (GEO-20)", () => {
  it("moving B in the starting drawing redraws the perpendicular bisector through the new midpoint", () => {
    const e = c.create();
    const r = movePointWithConstructions(e, "B", 10.5, 4.5);
    if ("refused" in r) throw Error(r.refused);
    expect(r.redrawn).toEqual(["pb1"]);
    const d = r.envelope.document;
    const p = d.points.find((q) => q.id === "pb1-p")!;
    expect(p.x).toBeCloseTo(6.5, 6);
    // Roles stay as saved: the bisector is still the hidden answer.
    expect(d.objects.filter((o) => o.group === "pb1").every((o) => o.role === "answer")).toBe(true);
    expect(d.objects.length).toBe(e.document.objects.length);
  });
  it("every example's constructions are recognised", () => {
    for (const ex of examples) {
      for (const answers of [false, true]) {
        const e = ex.make(answers);
        for (const g of groupsOf(e)) expect(recipeOf(e, g), `${ex.title} ${g}`).not.toBeNull();
      }
    }
  });
  it("every example's points can be nudged and the constructions follow", () => {
    for (const ex of examples) {
      const e = ex.make(true);
      for (const p of e.document.points.filter((q) => !q.group)) {
        const r = movePointWithConstructions(e, p.id, p.x + 0.2, p.y + 0.1);
        if ("refused" in r) continue; // a move can fail honestly (for example a locus too large for the shape)
        expect(() => c.validate(r.envelope)).not.toThrow();
      }
    }
  });
  it("first step and angle bisector keep their given parts", () => {
    let e = c.blank(12, 9);
    e.document.points.push(c.newPoint("V", 2, 2), c.newPoint("P", 9, 2), c.newPoint("Q", 6, 7));
    e = c.angleBisector(e, { at: "V", from: "P", to: "Q", firstStep: true });
    const r = movePointWithConstructions(e, "Q", 5, 7.5);
    if ("refused" in r) throw Error(r.refused);
    const arc1 = r.envelope.document.objects.find((o) => o.id === "ab1-arc1")!;
    expect(arc1.role).toBe("given");
  });
  it("refuses to move a construction's own hidden point, in teacher words", () => {
    const r = movePointWithConstructions(c.create(), "pb1-p", 1, 1);
    expect("refused" in r && r.refused).not.toMatch(/pb1/);
  });
});

describe("a bearing is one well-formed unit (GEO-23)", () => {
  const base = () => {
    const e = c.blank(12, 9);
    e.document.points.push(c.newPoint("A", 3, 3), c.newPoint("B", 8, 6));
    return e;
  };
  it("draws its own north line and the line A to B when neither is there", () => {
    const e = c.addBearing(base(), { from: "A", to: "B", role: "answer" });
    const b = e.document.objects.find((o) => o.type === "bearing")!;
    expect(b.type === "bearing" && b.northLine).toBe(true);
    const s = e.document.objects.find((o) => o.type === "segment")!;
    expect(s.role).toBe("answer");
  });
  it("reuses a north line already at A and an existing line AB", () => {
    const e0 = base();
    e0.document.objects.push({ id: "nA", type: "north", at: "A", length: 4, role: "given" }, c.segment("AB", "A", "B"));
    const e = c.addBearing(e0, { from: "A", to: "B", role: "answer" });
    const b = e.document.objects.find((o) => o.type === "bearing")!;
    expect(b.type === "bearing" && b.northLine).toBe(false);
    expect(e.document.objects.filter((o) => o.type === "segment")).toHaveLength(1);
  });
  it("teacher notes have no rule codes", () => {
    const e = c.addBearing(base(), { from: "A", to: "B" });
    for (const w of c.warnings(e)) expect(w).not.toMatch(/rule|N43/);
  });
});

describe("labels that disagree with the true-size drawing (GEO-27)", () => {
  it("names a length labelled 8 cm but drawn 7 cm, and is quiet once the note is printed", () => {
    const e = c.create();
    const ab = e.document.objects.find((o) => o.id === "AB")!;
    if (ab.type === "segment") ab.label = c.label("8 cm");
    expect(c.drawnMismatches(e)).toEqual(["AB is labelled 8 cm but drawn 7 cm long."]);
    e.document.notAccurate = true;
    expect(c.drawnMismatches(e)).toEqual([]);
  });
  it("never measures a pupil space", () => {
    const e = c.create();
    const ab = e.document.objects.find((o) => o.id === "AB")!;
    if (ab.type === "segment") ab.label = c.label("8 cm", "hidden");
    expect(c.drawnMismatches(e)).toEqual([]);
  });
  it("never quotes a point name left as a pupil space", () => {
    const e = c.create();
    const ab = e.document.objects.find((o) => o.id === "AB")!;
    if (ab.type === "segment") ab.label = c.label("8 cm");
    const b = e.document.points.find((p) => p.label.text === "B")!;
    b.label = c.label("B", "hidden");
    expect(c.drawnMismatches(e)).toEqual(["A line is labelled 8 cm but drawn 7 cm long."]);
  });
});
