import { describe, expect, it } from "vitest";
import { compassesShape, pushOutProtractor, pushOutRuler, rad, RULER_TOP, RULER_H, PROT_BASE, PROT_R, snapAngle, angleText } from "./mathsToolsGeometry";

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
