import { describe, expect, it } from "vitest";
import { liveTitle, questionBox } from "./liveQuestion";

const open = { url: "https://mathsdock.co.uk/live-tools?live=graph", side: 3, box: { x: 450, y: 100, w: 110, h: 15 }, label: "Live tool y = 2x + 1" };
const page = { width: 595, height: 842 };

describe("the live board's question card", () => {
  it("runs from the heading to the foot of the section's cards when the plan is known", () => {
    const b = questionBox(open, page, { url: open.url, title: "Plot it", side: 3, x: 15, y: 45, w: 180, h: 60 });
    expect(b.y).toBe(96);
    expect(b.y + b.h).toBeCloseTo((45 + 60) * (72 / 25.4) + 3);
  });
  it("otherwise runs from the heading to the foot of the side", () => {
    const b = questionBox(open, page);
    expect(b).toMatchObject({ x: 26, y: 96, w: 595 - 52 });
    expect(b.y + b.h).toBe(842 - 26);
  });
  it("is headed by the section, or by the chip's words", () => {
    expect(liveTitle(open)).toBe("y = 2x + 1");
    expect(liveTitle({ ...open, label: undefined })).toBe("Live tool");
    expect(liveTitle(open, { url: open.url, title: "Plot it", side: 3, x: 0, y: 0, w: 1, h: 1 })).toBe("Plot it");
  });
});
