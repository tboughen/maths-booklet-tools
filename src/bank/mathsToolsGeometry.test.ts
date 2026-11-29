import { describe, expect, it } from "vitest";
import { compassesShape, flipPaperAbout, newTracingPaper, paperLocal, paperWorld, pushOutProtractor, pushOutRuler, rad, RULER_TOP, RULER_H, PROT_BASE, PROT_R, snapAngle, snapQuarter, angleText, turnedText, turnPaperAbout } from "./mathsToolsGeometry";

describe("maths tools geometry", () => {
  it("snaps level and upright within 5° only", () => {
    expect(snapAngle(rad(4))).toBe(0);
    expect(snapAngle(rad(-3))).toBe(0);
    expect(snapAngle(rad(93))).toBeCloseTo(rad(90));
    expect(snapAngle(rad(30))).toBeCloseTo(rad(30));
    expect(angleText(rad(-90))).toBe("270°");
  });

  it("pushes a point inside the ruler out to its nearest edge", () => {
    expect(pushOutRuler([0, RULER_TOP + 1])?.point).toEqual([0, RULER_TOP]);
    expect(pushOutRuler([10, RULER_TOP + RULER_H - 2])?.point).toEqual([10, RULER_TOP + RULER_H]);
    // A stroke that met the top edge stays on it past the middle, so it never cuts across the ruler.
    const first = pushOutRuler([0, RULER_TOP + 1])!;
    expect(pushOutRuler([5, RULER_TOP + RULER_H - 1], first.edge)?.point).toEqual([5, RULER_TOP]);
    expect(pushOutRuler([0, RULER_TOP - 1])).toBeUndefined();
    expect(pushOutRuler([200, 0])).toBeUndefined();
  });

  it("pushes a point inside the protractor out to the arc or the base", () => {
    const [x, y] = pushOutProtractor([0, -PROT_R])!.point;
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(-(PROT_R + 4));
    expect(pushOutProtractor([5, PROT_BASE - 1])?.point).toEqual([5, PROT_BASE]);
    expect(pushOutProtractor([0, -PROT_R - 10])).toBeUndefined();
  });

  it("puts the compasses' pencil at the radius and keeps the radius in range", () => {
    const s = compassesShape(40, 0);
    expect(s.p[0]).toBeCloseTo(40);
    expect(s.p[1]).toBeCloseTo(0);
    expect(s.hinge[1]).toBeLessThan(0);
    // Swinging past straight down keeps the hinge on the same side of the legs.
    const before = compassesShape(40, rad(89)), after = compassesShape(40, rad(91));
    expect(Math.hypot(before.hinge[0] - after.hinge[0], before.hinge[1] - after.hinge[1])).toBeLessThan(2);
    expect(compassesShape(500, 0).r).toBe(180);
    expect(compassesShape(0, 0).r).toBe(2);
  });
});

describe("tracing paper geometry", () => {
  const paper = { ...newTracingPaper(), x: 100, y: 80 };
  it("maps between the frame and the paper both ways, flipped or not", () => {
    for (const p of [paper, { ...paper, t: rad(30), flip: -1 as const }]) {
      const w = paperWorld(p, [12, -7], 3), l = paperLocal(p, w, 3);
      expect(l[0]).toBeCloseTo(12); expect(l[1]).toBeCloseTo(-7);
    }
  });
  it("turns about a pinned point, keeping it still, and says how far", () => {
    const pivot: [number, number] = [130, 60], before = paperLocal(paper, pivot, 3);
    const turned = turnPaperAbout(paper, pivot, rad(90)), after = paperWorld(turned, before, 3);
    expect(after[0]).toBeCloseTo(130); expect(after[1]).toBeCloseTo(60);
    expect(turnedText(turned)).toBe("Turned 90° clockwise");
    expect(turnedText({ ...turned, t: rad(-90) })).toBe("Turned 90° anticlockwise");
    expect(snapQuarter(rad(87), 0)).toBeCloseTo(rad(90));
    expect(snapQuarter(rad(80), 0)).toBeCloseTo(rad(80));
  });
  it("flips over the line through the centre of rotation", () => {
    const pivot: [number, number] = [110, 90], flipped = flipPaperAbout(paper, pivot, 3);
    expect(flipped.flip).toBe(-1);
    const l = paperLocal(paper, pivot, 3), now = paperWorld(flipped, l, 3);
    expect(now[0]).toBeCloseTo(110); expect(now[1]).toBeCloseTo(90);
  });
});
