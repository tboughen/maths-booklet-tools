import { describe, expect, it } from "vitest";
import { dropPlace } from "./railPlace";

describe("where a dragged pen rail lands", () => {
  const frame = { width: 1000, height: 800 };
  it("floats where it is let go when it touches no side", () => {
    expect(dropPlace({ x: 300, y: 100, w: 110, h: 480 }, frame, { x: 320, y: 110 })).toEqual({ x: 300, y: 100 });
  });
  it("docks at the bottom as soon as the bottom of the rail touches the bottom", () => {
    expect(dropPlace({ x: 300, y: 310, w: 110, h: 480 }, frame, { x: 320, y: 330 })).toEqual({ x: 300, y: 310 });
    expect(dropPlace({ x: 300, y: 320, w: 110, h: 480 }, frame, { x: 320, y: 340 })).toBe("bottom");
  });
  it("docks at a side or the top it touches", () => {
    expect(dropPlace({ x: 0, y: 100, w: 110, h: 480 }, frame, { x: 20, y: 110 })).toBe("left");
    expect(dropPlace({ x: 300, y: 0, w: 110, h: 480 }, frame, { x: 320, y: 5 })).toBe("top");
  });
  it("in a corner docks at the side nearer the pointer", () => {
    expect(dropPlace({ x: 890, y: 0, w: 110, h: 480 }, frame, { x: 990, y: 300 })).toBe("right");
    expect(dropPlace({ x: 890, y: 0, w: 110, h: 480 }, frame, { x: 960, y: 5 })).toBe("top");
  });
});

describe("a rail nearly as tall as its frame", () => {
  const frame = { width: 1400, height: 800 };
  it("floats when the pointer is away from the top and bottom, though the outline touches one", () => {
    expect(dropPlace({ x: 600, y: 20, w: 90, h: 780 }, frame, { x: 640, y: 200 })).toEqual({ x: 600, y: 20 });
  });
  it("still docks at the top or bottom when the pointer comes close to it", () => {
    expect(dropPlace({ x: 600, y: 20, w: 90, h: 780 }, frame, { x: 640, y: 770 })).toBe("bottom");
    expect(dropPlace({ x: 600, y: 0, w: 90, h: 780 }, frame, { x: 640, y: 10 })).toBe("top");
  });
  it("docks at the left or right as before", () => {
    expect(dropPlace({ x: 0, y: 20, w: 90, h: 780 }, frame, { x: 40, y: 400 })).toBe("left");
  });
});
