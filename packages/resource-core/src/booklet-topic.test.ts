import { describe, expect, it } from "vitest";
import { validateBooklet, type Booklet } from "./booklet";
import { BOOKLET_WIDTHS, bookletFileName, issuePlace, planBooklet, renderBooklet, revisionCard, revisionColumns, revisionSplitWidths, topicLessonBooklet, topicPartBooklet, planRevision } from "./booklet-render";
import { styles } from "./style";
import { n } from "./text";
import type { Item } from "./schema";

// The four topic pages (BOOKLET-STANDARD N30, Tim 25 November 2026): cover, topic introduction,
// lessons, Know it (the fold-over page) and Do it (the revision page on the back cover).

const q = (title: string) => ({ title, items: [{ type: "text", text: "Work it out." }] });
const lesson = (title: string) => ({ title, sections: [{ kind: "practice", columns: 1, cards: [q("One")] }] });
const intro = { keywords: [{ word: "index", meaning: "how many times the base is multiplied" }] };
const retrieval = {
  title: "Know it",
  items: [
    { heading: "Words: say what each word means", question: "coefficient", answer: "the number in front of a letter" },
    { question: "subject", answer: "the letter on its own" },
    { heading: "Spot it", question: "In 4^3, which number is the index?", answer: "3" },
  ],
};
const revision = {
  title: "A4 Algebraic proficiency: revision",
  cards: [1, 2, 3].map((i) => ({ title: `Lesson ${i}`, items: [{ type: "text", text: "Example." }, { type: "text", text: "Try it: simplify 2x × 3x." }] })),
  answers: [
    { label: "1", answer: "6x^2" },
    { label: "2", answer: "h = A/5" },
  ],
};
function booklet(doc: Record<string, unknown> = {}, count = 1): Booklet {
  return validateBooklet({
    tool: "resource",
    schemaVersion: 1,
    document: { kind: "booklet-a4", title: "Algebraic proficiency", code: "A4", notation: "maths", intro, retrieval, revision, lessons: Array.from({ length: count }, (_, i) => lesson(`Lesson title ${i}`)), ...doc },
  });
}

describe("the four topic pages", () => {
  it("lists the topic introduction, lessons, Know it and Do it on the cover with their pages", () => {
    const plan = planBooklet(booklet());
    expect(plan.contents.map((c) => [c.title, c.page])).toEqual([
      ["Topic introduction", 2],
      ["Lesson title 0", 3],
      ["Know it", 4],
      ["A4 Algebraic proficiency: revision", 5],
    ]);
    expect(plan.revisionPage).toBe(5);
    expect(renderBooklet(booklet()).pages[0]).toContain("Inside this booklet");
  });

  it("prints Know it headings and the revision answers upside down in both copies", () => {
    for (const view of ["pupil", "answers"] as const) {
      const r = renderBooklet(booklet(), { view });
      expect(r.pages[3]).toContain("Spot it");
      const last = r.pages[r.pages.length - 1];
      expect(last).toContain("rotate(180");
      expect(last).toContain("Lesson 3");
    }
  });

  it("flags a side count that is not a multiple of 4 and a lesson that starts on a left-hand page", () => {
    const issues = renderBooklet(booklet({}, 2)).issues.map((i) => i.message);
    expect(issues.some((m) => m.includes("multiple of 4"))).toBe(true);
    expect(issues.some((m) => m.includes("Lesson 2 starts on page 4"))).toBe(true);
    const four = renderBooklet(booklet({}, 2)).issues.find((i) => i.message.includes("multiple of 4"));
    expect(issuePlace(four!)).not.toContain("introduction");
    // Booklets without the revision page keep their old shape and are not checked.
    expect(renderBooklet(booklet({ revision: null }, 2)).issues.some((i) => i.message.includes("multiple of 4"))).toBe(false);
  });

  it("refuses a revision page taller than one side, naming the page", () => {
    const tall = { ...revision, cards: Array.from({ length: 12 }, (_, i) => ({ title: `Lesson ${i}`, items: [{ type: "space", kind: "working", heightMm: 40 }] })) };
    const issue = renderBooklet(booklet({ revision: tall })).issues.find((i) => i.message.includes("one side"));
    expect(issue?.revision).toBe(true);
    expect(issuePlace(issue!)).toContain("revision page");
  });

  it("checks revision cards for characters the font lacks", () => {
    const odd = { ...revision, cards: [{ title: "Lesson 1", items: [{ type: "text", text: "Find ⅓ of 6" }] }] };
    expect(renderBooklet(booklet({ revision: odd, notation: "plain" })).issues.some((i) => i.revision && i.message.includes("⅓"))).toBe(true);
  });

  it("makes a one-lesson topic booklet that keeps the lesson's number in the unit", () => {
    const b = booklet({ firstLessonNumber: 0 }, 3);
    const one = topicLessonBooklet(b, 2);
    expect(planBooklet(one).contents.map((c) => c.label)).toContain("Lesson 2");
    expect(renderBooklet(one).pages).toHaveLength(5);
    // The topic introduction lists every lesson of the topic, this one highlighted.
    expect(one.document.intro?.lessons).toHaveLength(3);
    expect(one.document.intro?.highlight).toEqual([2]);
    expect(renderBooklet(one).pages[1]).toContain("Lessons in this topic");
    expect(topicLessonBooklet(b, 0, { coverNote: "Year 8." }).document.coverNote).toBe("Year 8.");
  });

  it("puts the lesson code before its title on the cover", () => {
    const b = validateBooklet({ ...booklet(), document: { ...booklet().document, lessons: [{ ...lesson("Notation"), code: "A4.01" }] } });
    expect(planBooklet(b).contents[1].title).toBe("A4.01 Notation");
  });

});

// Units in parts (N33, Tim 25 November 2026): the copier finishers staple at most 60 sides (Tim, 6 December 2026).
describe("a unit in parts", () => {
  it("makes a part with its lettered code (A4b) on the cover, its own lessons, and the whole unit highlighted on page 2", () => {
    const whole = booklet({ firstLessonNumber: 0 }, 6);
    const p = topicPartBooklet(whole, 2, 5, { n: 2, of: 2 });
    expect(p.document.lessons.map((l) => l.title)).toEqual(["Lesson title 2", "Lesson title 3", "Lesson title 4", "Lesson title 5"]);
    expect(p.document.firstLessonNumber).toBe(2);
    expect(p.document.intro?.lessons).toHaveLength(6);
    expect(p.document.intro?.highlight).toEqual([2, 3, 4, 5]);
    const r = renderBooklet(p);
    expect(r.pages[0].replace(/<[^>]+>/g, "")).toContain("A4b");
    expect(r.pages[0]).not.toContain("Part");
    expect(r.pages[1]).toContain("Lesson 0: Lesson title 0");
    expect(r.pages.length % 4).toBe(0);
    expect(r.issues.filter((i) => /multiple of 4|photocopier|Part/.test(i.message))).toEqual([]);
    expect(bookletFileName(p)).toBe("A4b_Algebraic proficiency_Booklet_A4.pdf");
    expect(() => topicPartBooklet(whole, 4, 6, { n: 2, of: 2 })).toThrow(RangeError);
  });

  it("reports a booklet longer than the photocopier takes", () => {
    const issues = renderBooklet(booklet({ maxSides: 4 }, 2)).issues.map((i) => i.message);
    expect(issues.some((m) => m.includes("at most 4"))).toBe(true);
    const over = renderBooklet(booklet({ maxSides: 4 }, 2)).issues.find((i) => i.message.includes("photocopier"));
    expect(issuePlace(over!)).toContain("cover");
    expect(renderBooklet(booklet({}, 2)).issues.some((i) => i.message.includes("photocopier"))).toBe(false);
  });

  it("runs four or fewer revision cards one to a row, and more in pairs", () => {
    const base = booklet().document.revision!;
    const four = planRevision({ ...base, cards: base.cards.concat(base.cards[0]) }, () => 30, true);
    expect(four.rows.map((r) => r.cards.length)).toEqual([1, 1, 1, 1]);
    const six = planRevision({ ...base, cards: [...base.cards, ...base.cards] }, () => 30, true);
    expect(six.rows.map((r) => r.cards.length)).toEqual([2, 2, 2]);
    // Four cards too tall for one side in layout B fall back to two a row, with no report (Tim, 8 December 2026).
    const tall = planRevision({ ...base, cards: base.cards.concat(base.cards[0]) }, (_c, _w, split) => (split ? 70 : 50), true);
    expect(tall.rows.map((r) => [r.cards.length, r.split])).toEqual([[2, false], [2, false]]);
    expect(tall.over).toBe(0);
  });

  // Layout B (Tim, 8 December 2026): four or fewer Do it cards each span the page; the example, its diagram,
  // notes and Try it on the left, the numbered steps then Watch out on the right, one step to a line.
  const stepCard = {
    title: "Lesson 8: problems with bounds",
    items: [
      { type: "text", text: "A doorway is 100 cm wide, correct to the nearest 10 cm. Will a 97 cm chair fit?" },
      { type: "text", text: "1: Bounds: 95 cm to 105 cm." },
      { type: "text", text: "2: Which bound? The narrowest doorway, 95 cm." },
      { type: "table", rows: [[{ text: "Display", state: "supplied" }, { text: "3.2E16", state: "supplied" }]] },
      { type: "text", text: "3: Decide: 97 > 95, so it might not fit." },
      { type: "text", text: "Totals: bounds of each box." },
      { type: "text", text: "**Watch out:** decide with a bound, not the rounded value." },
      { type: "text", text: "Try it 8: A bag weighs 25 kg, to the nearest kg. Find the least total of 4 bags." },
    ],
  };
  const doIt = (cards: unknown[]) => booklet({ revision: { ...revision, cards } }).document.revision!;

  it("puts the example, notes and Try it on the left and the steps and Watch out on the right", () => {
    const cols = revisionColumns(doIt([stepCard]).cards[0])!;
    const texts = (l: Item[]) => l.map((i) => (i.type === "text" ? i.text.slice(0, 12) : i.type));
    expect(texts(cols.left)).toEqual(["A doorway is", "Totals: boun", "Try it 8: A "]);
    // The table read between steps 2 and 3 stays with the steps.
    expect(texts(cols.right)).toEqual(["1: Bounds: 9", "2: Which bou", "table", "3: Decide: 9", "**Watch out:"]);
    // A card with no steps or Watch out has nothing for the right column, so it prints whole.
    expect(revisionColumns(doIt([q("Plain")]).cards[0])).toBeNull();
  });

  it("switches to layout B at four cards or fewer and keeps pairs at five or more", () => {
    const few = doIt([stepCard, stepCard, stepCard]);
    const L4 = planRevision(few, (c, w, split) => revisionCard(few.cards[c], w, { st: styles.mathsdock, view: "pupil", diagrams: 0, issues: [], where: { lesson: 0 }, maths: true }, 0, split).h, true);
    expect(L4.rows.every((r) => r.wide && r.split && r.cards.length === 1)).toBe(true);
    const five = doIt([stepCard, stepCard, stepCard, stepCard, stepCard]);
    const L5 = planRevision(five, () => 30, true);
    expect(L5.rows.map((r) => [r.cards.length, r.split])).toEqual([[2, false], [2, false], [1, false]]);
  });

  it("falls back to two a row when four layout B cards are too tall", async () => {
    const tallCard = { ...stepCard, items: [...stepCard.items, { type: "space", kind: "working", heightMm: 15 }] };
    const b = booklet({ revision: { ...revision, cards: [tallCard, tallCard, tallCard, tallCard] } });
    const ctx = { st: styles.mathsdock, view: "pupil" as const, diagrams: 0, issues: [], where: { lesson: 0 }, maths: true };
    const doc = b.document.revision!;
    const L = planRevision(doc, (c, w, split) => revisionCard(doc.cards[c], w, ctx, 0, split).h, true);
    expect(L.rows.map((row) => [row.cards.length, row.split])).toEqual([[2, false], [2, false]]);
    // Layout B would not have fitted: the four cards are taller than the side.
    expect(doc.cards.reduce((k, c) => k + revisionCard(c, BOOKLET_WIDTHS.full, ctx, 0, true).h, 0)).toBeGreaterThan(L.answersTop - L.top);
    const r = renderBooklet(b);
    expect(r.issues.filter((i) => i.revision && /more height/.test(i.message))).toEqual([]);
  });

  it("prints each step on its own line in the right column of the page", async () => {
    const b = booklet({ revision: { ...revision, cards: [stepCard, stepCard] } });
    const r = renderBooklet(b);
    const page = r.pages[r.revisionPage! - 1];
    expect(r.issues.filter((i) => i.revision && !i.message.includes("multiple of 4"))).toEqual([]);
    const plain = page.replace(/<[^>]+>/g, "");
    for (const s of ["1: Bounds", "2: Which bound", "3: Decide", "Watch out", "Try it 8", "Totals"]) expect(plain).toContain(s);
    // In one card: the right column is a group at its own x, holding every step and the Watch out, and nothing from the left.
    const ctx = { st: styles.mathsdock, view: "pupil" as const, diagrams: 0, issues: [], where: { lesson: 0 }, maths: true };
    const svg = revisionCard(b.document.revision!.cards[0], BOOKLET_WIDTHS.full, ctx, 0, true).svg;
    const { rightX } = revisionSplitWidths(BOOKLET_WIDTHS.full);
    const right = svg.slice(svg.lastIndexOf(`<g transform="translate(${n(rightX)},`)).replace(/<[^>]+>/g, "");
    expect(right).toMatch(/^1: Bounds.*2: Which bound.*3: Decide.*Watch out/);
    expect(right).not.toContain("Try it");
    expect(right).not.toContain("Totals");
    // Each step is its own text line (never run on into the next).
    expect(svg.match(/<text[^>]*>(?:(?!<\/text>).)*1: Bounds(?:(?!<\/text>).)*<\/text>/)?.[0]).not.toContain("2: Which");
  });

  it("prints a card whole when a column is too narrow for its grid or diagram, never shrinking it", () => {
    const wide = { title: "Wide", items: [{ type: "text", text: "Example." }, { type: "paper", style: "squared", widthMm: 120, heightMm: 30 }, { type: "text", text: "1: First." }, { type: "text", text: "2: Second." }, { type: "text", text: "Try it 1: do it." }] };
    const b = booklet({ revision: { ...revision, cards: [wide, wide] } });
    const ctx = { st: styles.mathsdock, view: "pupil" as const, diagrams: 0, issues: [], where: { lesson: 0 }, maths: true };
    const svg = revisionCard(b.document.revision!.cards[0], BOOKLET_WIDTHS.full, ctx, 0, true).svg;
    expect(svg).not.toContain(`translate(${n(revisionSplitWidths(BOOKLET_WIDTHS.full).rightX)},`);
    expect(ctx.issues).toEqual([]);
    expect(renderBooklet(b).issues.filter((i) => i.revision && /wide/.test(i.message))).toEqual([]);
  });

  it("finds steps written in bold or as Step 1, and never takes a ratio for a step", () => {
    const ratio = { title: "Ratio", items: [{ type: "text", text: "3 : 5 is a ratio. Simplify 12 : 20." }, { type: "text", text: "**1:** Find the HCF, 4." }, { type: "text", text: "Step 2: Divide both by 4." }, { type: "text", text: "Try it 2: simplify 6 : 9." }] };
    const cols = revisionColumns(doIt([ratio]).cards[0])!;
    expect(cols.left.map((i) => (i.type === "text" ? i.text.slice(0, 6) : i.type))).toEqual(["3 : 5 ", "Try it"]);
    expect(cols.right.map((i) => (i.type === "text" ? i.text.slice(0, 6) : i.type))).toEqual(["**1:**", "Step 2"]);
  });

  it("prints a card whole when its lettered parts would fall in both columns, so the letters stay a), b), c)", () => {
    const parts = { title: "Parts", items: [{ type: "text", text: "Example." }, { type: "part", text: "Find x.", items: [] }, { type: "text", text: "1: First." }, { type: "part", text: "Find y.", items: [] }, { type: "text", text: "2: Second." }, { type: "part", text: "Try it: find z.", items: [] }] };
    expect(revisionColumns(doIt([parts]).cards[0])).toBeNull();
  });

  it("gives a layout B card's spare height to the Try it working space, as a whole card does", () => {
    const grow = { title: "Grow", items: [{ type: "text", text: "Example." }, { type: "text", text: "1: First." }, { type: "text", text: "2: Second." }, { type: "text", text: "3: Third." }, { type: "text", text: "Try it 3: do it." }, { type: "space", kind: "working", heightMm: 10 }, { type: "answerLine", prefix: "x =", answer: "4" }] };
    const c = doIt([grow]).cards[0];
    const ctx = { st: styles.mathsdock, view: "pupil" as const, diagrams: 0, issues: [], where: { lesson: 0 }, maths: true };
    const natural = revisionCard(c, BOOKLET_WIDTHS.full, ctx, 0, true);
    const tall = revisionCard(c, BOOKLET_WIDTHS.full, ctx, 40, true);
    expect(tall.h).toBeCloseTo(natural.h + 40, 1);
    // The answer line moves down with the grown working space.
    const lowest = (svg: string) => Math.max(...[...svg.matchAll(/translate\([\d.]+,([\d.]+)\)/g)].map((m) => Number(m[1])));
    expect(lowest(tall.svg) - lowest(natural.svg)).toBeGreaterThan(30);
  });

});
