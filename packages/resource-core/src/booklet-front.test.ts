import { describe, expect, it } from "vitest";
import { validateBooklet, type Booklet } from "./booklet";
import { renderBooklet, topicPartBooklet } from "./booklet-render";

// N50 front pages (Tim, 9 December 2026, option C v5 of the A7a mock-ups): a route cover with one tool picture,
// and "Words you need" on page 2 with a tool picture for every word.

const q = (title: string) => ({ title, items: [{ type: "text", text: "Work it out." }] });
const lesson = (title: string, code: string) => ({ title, code, sections: [{ kind: "practice", columns: 2, cards: [q("One"), q("Two")] }] });
const graph = (yTop: number) => ({
  type: "diagram",
  diagram: { tool: "graph", spec: { axes: { x: { negativeSquares: 0, positiveSquares: 3, unitsPerSquare: 1 }, y: { negativeSquares: 0, positiveSquares: yTop, unitsPerSquare: 1 } }, originLabel: "O", objects: [{ kind: "line", start: { x: 0, y: 0 }, end: { x: 1, y: 2 } }] } },
});
const front = (words = 3, yTop = 2) => ({
  goal: "Find the gradient of a straight line.",
  goalDetail: "Count across, then up or down.",
  met: [{ code: "A6", text: "Solving equations like 2*x* + 5 = 11" }],
  picture: [graph(5)],
  routeTitles: ["Plot lines", ""],
  next: "Next: A7b.",
  need: "You need a pencil and a ruler.",
  school: "Our school · Mathematics",
  words: Array.from({ length: words }, (_, i) => ({ word: `word ${i + 1}`, meaning: "What it means.", picture: [graph(yTop)] })),
});
function booklet(f: Record<string, unknown> | null = front()): Booklet {
  return validateBooklet({
    tool: "resource",
    schemaVersion: 1,
    document: { kind: "booklet-a4", title: "Straight line graphs", code: "A7", group: "Year 9 · Algebra", nameLine: true, notation: "maths", front: f, lessons: [lesson("Plot straight-line graphs", "A7.01"), lesson("Find the gradient", "A7.02")] },
  });
}

describe("N50 front pages", () => {
  it("keeps the older cover and introduction when front is null", () => {
    const r = renderBooklet(booklet(null));
    expect(r.pages[0]).toContain("Inside this booklet");
    expect(r.pages[0]).not.toContain("Your route");
  });

  it("prints a route cover and Words you need, with each lesson's page and the short titles", () => {
    const r = renderBooklet(booklet());
    expect(r.issues.filter((i) => i.page === 1 || i.page === 2)).toEqual([]);
    expect(r.pages[0]).toContain("Your route");
    expect(r.pages[0]).toContain("Plot lines");
    // An empty short title falls back to the lesson's own title.
    expect(r.pages[0]).toContain("Find the gradient");
    expect(r.pages[0]).not.toContain("Inside this booklet");
    expect(r.pages[1]).toContain("Words you need");
    // Three words: the fourth cell explains the tick box, so it is never left empty.
    expect(r.pages[1]).toContain("I can explain it");
    expect(r.lessonPages).toEqual([3, 4]);
  });

  it("prints the ANSWERS band in place of the name line on the answers copy", () => {
    const pupil = renderBooklet(booklet());
    const answers = renderBooklet(booklet(), { view: "answers" });
    expect(pupil.pages[0]).toContain("Teacher");
    expect(answers.pages[0]).not.toContain("Teacher");
    expect(answers.pages[0]).toContain("ANSWERS");
    expect(answers.issues.filter((i) => i.page === 1)).toEqual([]);
  });

  it("reports a page 2 that runs past one side, and never shrinks it", () => {
    const r = renderBooklet(booklet(front(11, 6)));
    expect(r.issues.some((i) => i.page === 2 && /Words you need runs/.test(i.message))).toBe(true);
  });

  it("asks for a picture on the cover and on every word", () => {
    const f = { ...front(1), picture: [], words: [{ word: "axes", meaning: "Across and up.", picture: [] }] };
    const messages = renderBooklet(booklet(f)).issues.map((i) => i.message).join(" ");
    expect(messages).toMatch(/cover has no picture/);
    expect(messages).toMatch(/"axes" has no picture/);
  });

  it("gives an earlier part only its own front pages", () => {
    const b = booklet();
    const part = topicPartBooklet(b, 0, 0, { n: 1, of: 2 }, { retrieval: null, revision: null });
    expect(part.document.front).toBeNull();
    const own = topicPartBooklet(b, 0, 0, { n: 1, of: 2 }, { retrieval: null, revision: null, front: b.document.front });
    expect(renderBooklet(own).pages[0]).toContain("Your route");
  });
});
