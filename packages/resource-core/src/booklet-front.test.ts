import { describe, expect, it } from "vitest";
import { validateBooklet, type Booklet } from "./booklet";
import { renderBooklet, singleLessonBooklet, topicLessonBooklet, topicPartBooklet } from "./booklet-render";
import { resolveBookletDiagrams } from "./booklet";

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

  it("gives every word picture its own SVG ids, so a taller grid keeps its own clip path", () => {
    const f = { ...front(2), words: [{ word: "short", meaning: "A short grid.", picture: [graph(2)] }, { word: "tall", meaning: "A tall grid.", picture: [graph(4)] }] };
    const r = renderBooklet(booklet(f));
    const words = r.pages[1];
    const ids = [...words.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids).size).toBe(ids.length);
    // The cover picture's ids differ from the words' too.
    const coverIds = new Set([...r.pages[0].matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]));
    expect(ids.filter((i) => coverIds.has(i))).toEqual([]);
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

  it("trims the route titles to a derived booklet's own lessons", () => {
    const b = booklet();
    // The last part inherits the unit's front with only its own route titles.
    const last = topicPartBooklet(b, 1, 1, { n: 2, of: 2 }, {});
    expect(last.document.front?.routeTitles).toEqual([""]);
    expect(renderBooklet(last).pages[0]).not.toContain("Plot lines");
    expect(topicLessonBooklet(b, 1).document.front?.routeTitles).toEqual([""]);
    // A lesson printed alone has no front pages.
    expect(singleLessonBooklet(b, 1).booklet.document.front).toBeNull();
  });

  it("saves front pictures as envelopes, never specs", () => {
    const saved = resolveBookletDiagrams(booklet());
    const pic = saved.document.front!.picture[0] as { diagram: { envelope?: unknown; spec?: unknown } };
    expect(pic.diagram.envelope).toBeDefined();
    expect(pic.diagram.spec).toBeUndefined();
    const word = saved.document.front!.words[0].picture[0] as { diagram: { envelope?: unknown } };
    expect(word.diagram.envelope).toBeDefined();
  });

  it("reports a character the font lacks in the goal and in a word's meaning, on its own page", () => {
    const f = { ...front(1), goal: "Find the gradient \u{1F600}", words: [{ word: "axes", meaning: "Across \u{1F600}", picture: [graph(2)] }] };
    const issues = renderBooklet(booklet(f)).issues.filter((i) => /font does not have/.test(i.message));
    expect(issues.some((i) => i.page === 1)).toBe(true);
    expect(issues.some((i) => i.page === 2)).toBe(true);
  });
  it("raises powers on a You have met line and in a route title, and reports a fraction there", () => {
    const f = { ...front(), met: [{ code: "NP10", text: "Standard form: 35 000 = 3.5 × 10^4" }], routeTitles: ["Powers of 10^n", ""] };
    const r = renderBooklet(booklet(f));
    expect(r.issues.filter((i) => i.page === 1)).toEqual([]);
    // The power is a raised tspan, never the typed caret.
    expect(r.pages[0]).not.toContain("10^4");
    expect(r.pages[0]).toMatch(/<tspan[^>]*dy="-[^"]+"[^>]*>4<\/tspan>/);
    expect(r.pages[0]).not.toContain("10^n");
    const frac = renderBooklet(booklet({ ...front(), met: [{ code: "NP4", text: "Fractions like {3/4}" }] }));
    expect(frac.issues.some((i) => i.page === 1 && /cannot stack/.test(i.message))).toBe(true);
  });

  it("prints the ELC profile's front pages larger, and names a Topic check on the route", () => {
    const make = (profile: "elc" | null) =>
      validateBooklet({
        ...booklet(),
        document: {
          ...booklet().document,
          profile: profile ?? undefined,
          revision: { title: "Topic check", kind: "check", cards: [{ title: "One", items: [{ type: "text", text: "Count them." }] }] },
        },
      });
    const plain = renderBooklet(make(null)).pages[0];
    const elc = renderBooklet(make("elc")).pages[0];
    const size = (svg: string, text: string) => Number(/font-size="([0-9.]+)"/.exec(svg.slice(svg.lastIndexOf("<text ", svg.indexOf(text))))?.[1]);
    expect(size(elc, "Plot lines")).toBeGreaterThan(size(plain, "Plot lines"));
    expect(elc).toContain("end of topic check");
    expect(elc).not.toContain("revision page");
  });
  it("gives a word with a wide true-size picture a whole row, and still pairs the half cards", () => {
    const wideGraph = { type: "diagram", diagram: { tool: "graph", spec: { axes: { x: { negativeSquares: 0, positiveSquares: 7, unitsPerSquare: 1 }, y: { negativeSquares: 0, positiveSquares: 2, unitsPerSquare: 1 } }, originLabel: "O", objects: [] } } };
    const f = front(3);
    f.words.splice(1, 0, { word: "wide word", meaning: "A wide picture.", picture: [wideGraph] });
    const r = renderBooklet(booklet(f));
    expect(r.issues.filter((i) => i.page === 2)).toEqual([]);
    // Three half cards: two pair up around the wide row, the third sits beside the key.
    expect(r.pages[1]).toContain("I can explain it");
  });
});

// Unit and topic booklet versions (Tim, 11 December 2026): "v4" as the lesson booklets print theirs, at the right of side 1's title band.
describe("booklet version mark", () => {
  const withVersion = (v?: number) => validateBooklet({ ...booklet(), document: { ...booklet().document, version: v } });
  it("prints v4 once, on the cover, in the lesson mark's size and colour", () => {
    const r = renderBooklet(withVersion(4));
    expect(r.pages[0]).toMatch(/fill="#9fb0cf"[^>]*>v4</);
    expect(r.pages.slice(1).join("")).not.toContain(">v4<");
    expect(renderBooklet(withVersion()).pages.join("")).not.toMatch(/>v\d+</);
  });
  it("prints on the answers cover too, and on the older contents cover", () => {
    expect(renderBooklet(withVersion(4), { view: "answers" }).pages[0]).toMatch(/fill="#9fb0cf"[^>]*>v4</);
    const old = validateBooklet({ ...booklet(null), document: { ...booklet(null).document, version: 7 } });
    const r = renderBooklet(old);
    expect(r.pages[0]).toContain("Inside this booklet");
    expect(r.pages[0]).toMatch(/fill="#9fb0cf"[^>]*>v7</);
    expect(r.pages.slice(1).join("")).not.toContain(">v7<");
  });
  it("keeps a long title clear of the mark", () => {
    const long = validateBooklet({ ...booklet(), document: { ...booklet().document, title: "Straight line graphs and gradients of lines and more", version: 12 } });
    const plain = validateBooklet({ ...booklet(), document: { ...booklet().document, title: "Straight line graphs and gradients of lines and more" } });
    expect(renderBooklet(long).issues).toEqual(renderBooklet(plain).issues);
  });
  it("is dropped by a part or a lesson taken out, which are library items of their own", () => {
    const b = withVersion(4);
    expect(topicPartBooklet(b, 0, 1, { n: 2, of: 2 }).document.version).toBeUndefined();
    expect(topicLessonBooklet(b, 1).document.version).toBeUndefined();
    expect(singleLessonBooklet(b, 0).booklet.document.version).toBeUndefined();
  });
  it("refuses a version that is not a whole number from 1", () => {
    expect(() => withVersion(0)).toThrow();
    expect(() => withVersion(1.5)).toThrow();
    expect(() => withVersion(1000)).toThrow();
    expect(withVersion().document.version).toBeUndefined();
  });
});
