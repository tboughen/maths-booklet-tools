import { describe, expect, it } from "vitest";
import { a7Booklet } from "./booklet-fixtures";
import { renderBooklet } from "./index";

describe("marks for typing on the page", () => {
  it("are never in what prints, and only wrap what prints when asked for", () => {
    const plain = renderBooklet(a7Booklet);
    const marked = renderBooklet(a7Booklet, { marks: true });
    expect(plain.pages.join("")).not.toMatch(/data-(item|card)=/);
    expect(marked.issues).toEqual(plain.issues);
    expect(marked.cards).toEqual(plain.cards);
    // Taking the marks out leaves the same drawing.
    const strip = (s: string) => s.replace(/<g data-(?:item|card)="[^"]*">/g, "").replace(/<\/?g[^>]*>/g, "");
    expect(marked.pages.map(strip)).toEqual(plain.pages.map(strip));
    for (const c of marked.cards) expect(marked.pages[c.page - 1]).toContain(`data-card="${c.lesson}.${c.section}.${c.card}"`);
    expect(marked.pages.join("")).toMatch(/data-item="title"/);
  });
});
