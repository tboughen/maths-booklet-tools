import { describe, expect, it } from "vitest";
import { compassesShape, flipPaperAbout, newTracingPaper, paperLocal, paperWorld, pushOutProtractor, pushOutRuler, rad, RULER_TOP, RULER_H, PROT_BASE, PROT_R, snapAngle, snapQuarter, angleText, turnedText, turnPaperAbout, keepOnPaper, clipToBox, paperSides, resizePaperBox, rulerPivot, rulerPivotText, turnRulerAbout, rot, noMathsTools, compassesTagAt, rulerAt, rulerMark, rulerOverflow, swingAt, RULER, nextLoupe, loupeHandleAngle } from "./mathsToolsGeometry";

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
    const [x, y] = pushOutProtractor([0, 4 - PROT_R])!.point;
    expect(x).toBeCloseTo(0);
    expect(y).toBeCloseTo(-PROT_R);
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

  it("flips the compasses left to right about the needle, the hinge staying on top", () => {
    const a = rad(-20), s = compassesShape(50, a), m = compassesShape(50, Math.PI - a, -1);
    for (const k of ["p", "hinge", "top"] as const) {
      expect(m[k][0]).toBeCloseTo(-s[k][0]);
      expect(m[k][1]).toBeCloseTo(s[k][1]);
    }
    expect(m.hinge[1]).toBeLessThan(0);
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

  it("keeps a centre of rotation on the paper, sliding along an edge when dragged past it", () => {
    expect(keepOnPaper(paper.box, [90, 10])).toEqual([60, 10]);
    expect(keepOnPaper(paper.box, [-20, -70])).toEqual([-20, -45]);
    expect(keepOnPaper(paper.box, [100, 100])).toEqual([60, 45]);
    expect(keepOnPaper([-60, -45, 100, 45], [90, 10])).toEqual([90, 10]);
  });

  it("cuts ink exactly at the sheet's edges for putting it down", () => {
    const box: [number, number, number, number] = [-10, -10, 10, 10];
    expect(clipToBox([[0, 0], [20, 0]], box)).toEqual([[[0, 0], [10, 0]]]);
    // In, out and back in: two parts, each cut at the edge.
    expect(clipToBox([[-5, 0], [20, 0], [20, 5], [5, 5]], box)).toEqual([[[-5, 0], [10, 0]], [[10, 5], [5, 5]]]);
    // Both ends hidden but crossing the sheet; a hidden dot; a dot on the sheet.
    expect(clipToBox([[-20, 0], [20, 0]], box)).toEqual([[[-10, 0], [10, 0]]]);
    expect(clipToBox([[30, 30]], box)).toEqual([]);
    expect(clipToBox([[1, 1]], box)).toEqual([[[1, 1]]]);
  });

  it("resizes from an edge or corner, keeping the other edges still, between its smallest and A3", () => {
    expect(resizePaperBox(paper.box, 1, 0, [100, 0])).toEqual([-60, -45, 100, 45]);
    expect(resizePaperBox(paper.box, -1, -1, [-80, -60])).toEqual([-80, -60, 60, 45]);
    // Never smaller than 80 × 40 mm, never larger than A3.
    expect(resizePaperBox(paper.box, 1, 1, [-100, -100])).toEqual([-60, -45, 20, -5]);
    expect(resizePaperBox(paper.box, -1, 0, [-1000, 0])).toEqual([-360, -45, 60, 45]);
    // A centre of rotation stays on the sheet.
    expect(resizePaperBox(paper.box, 1, 0, [-10, 0], [20, 0])).toEqual([-60, -45, 20, 45]);
    // Flipped over, the sheet's left edge as drawn is its right edge as inked.
    expect(paperSides({ ...paper, box: [-60, -45, 100, 45], flip: -1 })).toEqual({ l: -100, t: -45, r: 60, b: 45 });
  });

  it("keeps the ruler's centre of rotation on the ruler, on whole millimetres, catching on its edge and middle", () => {
    expect(rulerPivot([12.4, 0.8])).toEqual([12, 0]);
    expect(rulerPivot([30.6, RULER_TOP + 1.2])).toEqual([31, RULER_TOP]);
    // Past an end it slides up and down that end; past the top or bottom it slides along.
    expect(rulerPivot([200, 6])).toEqual([75, 6]);
    expect(rulerPivot([-20, -60])).toEqual([-20, RULER_TOP]);
    expect(rulerPivot([5, 50])).toEqual([5, RULER_TOP + RULER_H]);
    expect(rulerPivotText([-75, RULER_TOP])).toBe("Turns about 0.0 cm");
    expect(rulerPivotText([-32, RULER_TOP])).toBe("Turns about 4.3 cm");
  });

  it("turns the ruler about its centre of rotation, which stays still", () => {
    const ruler = { x: 300, y: 200, t: 0, c: [-40, RULER_TOP] as [number, number] }, k = 3;
    const where = (r: { x: number; y: number; t: number; c?: [number, number] }) => { const w = rot(r.c ?? [0, 0], r.t); return [r.x + w[0] * k, r.y + w[1] * k]; };
    const turned = turnRulerAbout(ruler, rad(70), k);
    expect(turned.t).toBeCloseTo(rad(70));
    const [a, b] = [where(ruler), where(turned)];
    expect(b[0]).toBeCloseTo(a[0]); expect(b[1]).toBeCloseTo(a[1]);
    // With no centre chosen it turns about its middle.
    expect(turnRulerAbout({ x: 300, y: 200, t: 0 }, 1, k)).toMatchObject({ x: 300, y: 200, t: 1 });
  });

  it("starts with the magnifier off", () => {
    expect(noMathsTools.loupe).toBe(false);
  });

  it("goes round off, on the pointer, put down, off; other tools stay", () => {
    const ruler = { x: 1, y: 2, t: 0 };
    const following = nextLoupe({ ...noMathsTools, ruler });
    expect(following).toEqual({ loupe: true, ruler });
    const down = nextLoupe(following);
    expect(down.loupe).toBe(true);
    expect(down.loupeDown?.every(Number.isNaN)).toBe(true);
    expect(nextLoupe({ ...down, loupeDown: [50, 60] })).toEqual({ loupe: false, ruler });
  });

  it("points the handle down and right unless it would leave the question area", () => {
    const size = 190, room: [number, number] = [1000, 700];
    expect(loupeHandleAngle([300, 300], room, size)).toBeCloseTo(Math.PI / 4);
    expect(loupeHandleAngle([950, 300], room, size)).toBeCloseTo(3 * Math.PI / 4);
    expect(loupeHandleAngle([300, 680], room, size)).toBeCloseTo(-Math.PI / 4);
    expect(loupeHandleAngle([950, 680], room, size)).toBeCloseTo(-3 * Math.PI / 4);
    // A room too small either way keeps the usual way.
    expect(loupeHandleAngle([100, 100], [200, 200], size)).toBeCloseTo(Math.PI / 4);
  });
});

describe("compasses tag and ruler fit (Tim, 19 Dec 2026)", () => {
  it("puts the radius tag beside the swing handle on the pencil's side, away from the flip button", () => {
    for (const [a, flip] of [[rad(-20), 1], [rad(200), -1], [rad(60), 1], [rad(120), -1]] as const) {
      const { p, hinge, top } = compassesShape(45, a, flip), swing = swingAt(hinge, top, 1), { at } = compassesTagAt(45, a, flip, 1);
      expect(Math.hypot(at[0] - swing[0], at[1] - swing[1])).toBeCloseTo(8, 5);
      // Nearer the pencil leg's side of the compasses' axis than the swing handle is.
      const axis = [top[0] - hinge[0], top[1] - hinge[1]], side = (q: number[]) => Math.sign(axis[0] * (q[1] - hinge[1]) - axis[1] * (q[0] - hinge[0]));
      expect(side(at)).toBe(side(p));
    }
  });
  it("tags read leftwards when they sit to the left", () => {
    const right = compassesTagAt(45, rad(-20), 1, 1), left = compassesTagAt(45, rad(200), -1, 1);
    expect(right.end).toBe(right.at[0] < swingAt(compassesShape(45, rad(-20), 1).hinge, compassesShape(45, rad(-20), 1).top, 1)[0]);
    expect(left.end).not.toBe(right.end);
  });
  it("places the ruler by an edge mark and measures how far it leaves a box", () => {
    const c = rulerAt([200, 300], 0.3, 2, 40);
    const mark = rulerMark(c, 0.3, 2, 40);
    expect(mark[0]).toBeCloseTo(200, 6); expect(mark[1]).toBeCloseTo(300, 6);
    expect(rulerOverflow([500, 500], 0, 2, { left: 0, top: 0, right: 1000, bottom: 1000 })).toBe(0);
    expect(rulerOverflow([500, 500], 0, 2, { left: 400, top: 0, right: 1000, bottom: 1000 })).toBeGreaterThan(0);
    expect(RULER).toBe(150);
  });
});
