import { describe, expect, it } from "vitest";
import { validateBooklet, type Booklet } from "./booklet";
import { renderBooklet, startBlockHeight, startTextWidth } from "./booklet-render";

// The lesson version (Tim, 1 December 2026): "v3" small and quiet at the start block's right, nowhere else on paper.

const q = (title: string) => ({ title, items: [{ type: "text", text: "Work it out." }] });
const sections = [{ kind: "worked", columns: 2, cards: [q("Card 1"), q("Card 2")], startBanner: "Stage 1" }];
function booklet(lesson: Record<string, unknown> = {}): Booklet {
  return validateBooklet({ tool: "resource", schemaVersion: 1, document: { kind: "booklet-a4", title: "Gradient", code: "A7", lessons: [{ title: "Find the y-intercept of a straight line", code: "A7.05", sections, ...lesson }] } });
}

describe("lesson version mark", () => {
  it("prints v3 once, on side 1, and moves nothing", () => {
    const plain = booklet(), marked = booklet({ version: 3 });
    const r = renderBooklet(marked), first = r.lessonPages[0] - 1;
    expect(r.pages[first]).toContain(">v3<");
    expect(r.pages.filter((_, i) => i !== first).join("")).not.toContain(">v3<");
    expect(startBlockHeight(marked.document, marked.document.lessons[0])).toBe(startBlockHeight(plain.document, plain.document.lessons[0]));
    expect(startTextWidth(marked.document.lessons[0])).toBe(startTextWidth(plain.document.lessons[0]));
    expect(renderBooklet(plain).pages.join("")).not.toMatch(/>v\d+</);
  });
  it("leaves a cover lesson's corner to its class and room", () => {
    const cover = booklet({ version: 2, cover: { className: "10X2", room: "M4", date: "2026-11-27" } });
    expect(renderBooklet(cover).pages.join("")).not.toContain(">v2<");
  });
  it("refuses a version that is not a whole number from 1", () => {
    expect(() => booklet({ version: 0 })).toThrow();
    expect(() => booklet({ version: 1.5 })).toThrow();
  });
});
