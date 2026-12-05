import { describe, expect, it } from "vitest";
import { isLiveTool, liveInkSide } from "./teacherNotes";

describe("live tools in Present", () => {
  it("knows a live tool link from an NCETM link", () => {
    expect(isLiveTool("https://mathsdock.co.uk/live-tools?live=nets#nets=abc")).toBe(true);
    expect(isLiveTool("https://www.ncetm.org.uk/media/x.pdf")).toBe(false);
    expect(isLiveTool("https://mathsdock.co.uk/tools/nets")).toBe(false);
    expect(isLiveTool("not a url")).toBe(false);
  });
  it("keeps a live tool's ink under its own short key, apart from the page numbers", () => {
    const a = liveInkSide("https://mathsdock.co.uk/live-tools?live=graph&m=2");
    expect(a).toMatch(/^live-[0-9a-z]+$/);
    expect(liveInkSide("https://mathsdock.co.uk/live-tools?live=graph&m=2")).toBe(a);
    expect(liveInkSide("https://mathsdock.co.uk/live-tools?live=graph&m=3")).not.toBe(a);
  });
});
