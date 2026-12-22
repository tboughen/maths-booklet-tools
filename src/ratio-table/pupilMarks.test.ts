import { describe, expect, it } from "vitest";
import { isPupilMark } from "./pupilMarks";

describe("pupil marks (NUM-13)", () => {
  it("reads ? _ □ as a pupil space and nothing else", () => {
    for (const t of ["?", " ? ", "_", "□", "…"]) expect(isPupilMark(t)).toBe(true);
    for (const t of ["", "1", "?1", "x"]) expect(isPupilMark(t)).toBe(false);
  });
});
