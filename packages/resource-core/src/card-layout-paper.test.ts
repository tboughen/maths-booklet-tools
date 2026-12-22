import { describe, expect, it } from "vitest";
import type { ExamMaker } from "./exam-records/maker";
import { paperHtml, totalLine } from "./exam-records/paper-html";
import { classSetQuestions, examRecordSchema } from "./exam-records/record";

// The exam-records paper script (scripts/exam-records/records.mjs paper and blind): page-break rules for the total
// line, and class sets that give each pupil a different variant. Made-up records and makers only.

describe("the printed paper keeps each total line with its question", () => {
  const svg = (tag: string) => `<svg xmlns="http://www.w3.org/2000/svg" width="190mm" height="100mm"><clipPath id="c"/><text>${tag}</text></svg>`;
  const html = paperHtml(
    [
      { number: 1, marks: 1, pictures: [svg("one")] },
      { number: 2, marks: 4, pictures: [svg("two-a"), svg("two-b")] },
      { number: 3, marks: 2, pictures: [null] },
    ],
    { title: "Practice paper", subtitle: "Answer every question." },
  );
  const cards = [...html.matchAll(/<div class="card( next)?">(.*?)<\/div>(?=<div class="card|<\/section>)/g)];

  it("puts the total inside the last card's unbreakable block, never after it", () => {
    expect(cards).toHaveLength(4);
    expect(cards[0][2]).toContain(`<div class="total">${totalLine(1, 1)}</div>`);
    expect(cards[1][2]).not.toContain("Total for Question");
    expect(cards[2][1]).toBe(" next");
    expect(cards[2][2]).toContain(`<div class="total">${totalLine(2, 4)}</div>`);
    expect(cards[3][2]).toContain("[cannot draw]");
    expect(cards[3][2]).toContain(totalLine(3, 2));
    expect(html).not.toMatch(/<\/div>\s*<div class="total">/);
    expect(totalLine(1, 1)).toBe("(Total for Question 1 is 1 mark)");
  });

  it("never lets a card, or the rule under a question, break; nothing is scaled", () => {
    expect(html).toMatch(/\.card \{[^}]*break-inside: avoid/);
    expect(html).toMatch(/\.card\.next \{ break-before: page; \}/);
    expect(html).toMatch(/\.card:last-child \{[^}]*border-bottom/);
    expect(html).not.toMatch(/break-inside: auto|scale\(|zoom/);
  });

  it("keeps the number in the first card and gives every picture its own ids", () => {
    expect(cards[0][2]).toContain('<div class="num">1</div>');
    expect(cards[2][2]).not.toContain('class="num"');
    const ids = [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

type V = { n: number };
const record = examRecordSchema.parse({
  kind: "exam-record",
  schemaVersion: 1,
  question: "TEST_PAPER_Q3",
  paper: "TEST_PAPER",
  number: 3,
  makerVersion: 1,
  marks: 1,
  parts: [{ label: "", marks: 1, answer: "1" }],
  pinned: { n: 1 },
  template: { title: "Made up", items: [{ type: "text", text: "Write {{n}}." }] },
  scheme: [{ part: "", mark: "B1", text: "{{n}}" }],
});
const maker = (pool: number, extra: Partial<ExamMaker<V>> = {}): ExamMaker<V> => ({
  question: "TEST_PAPER_Q3",
  version: 1,
  title: "Made up",
  draw: (random) => ({ n: random.int(1, pool + 1) }),
  problems: () => [],
  answers: ({ n }) => ({ "": String(n) }),
  checks: ({ n }) => ({ "": String(n) }),
  key: ({ n }) => String(n),
  features: () => ({}),
  slots: ({ n }) => ({ n }),
  ...extra,
});
const keys = (qs: { values: V }[]) => qs.map((q) => q.values.n);

describe("a class set gives each pupil a different variant", () => {
  it("has no two pupils with the same variant while the pool allows, and is the same every time", () => {
    const a = classSetQuestions(maker(40), record, 36, "S");
    expect(new Set(keys(a.questions)).size).toBe(36);
    expect(a.spread).toMatchObject({ distinct: 36, pupils: 36, mostUses: 1, leastUses: 1, fixed: false });
    expect(keys(classSetQuestions(maker(40), record, 36, "S").questions)).toEqual(keys(a.questions));
    expect(keys(classSetQuestions(maker(40), record, 36, "T").questions)).not.toEqual(keys(a.questions));
  });

  it("keeps the old seed for a pupil whose first try is new, and records the seed it used", () => {
    const { questions } = classSetQuestions(maker(40), record, 36, "S");
    expect(questions[0].seed).toBe("S-1-Q3");
    for (const [i, q] of questions.entries()) expect(q.seed).toMatch(new RegExp(`^S-${i + 1}-Q3(\\.\\d+)?$`));
    expect(questions.some((q) => q.seed!.includes("."))).toBe(true);
  });

  it("spreads repeats evenly when the maker has fewer variants than pupils, and reports it", () => {
    const { questions, spread } = classSetQuestions(maker(10), record, 36, "S");
    const counts = new Map<number, number>();
    for (const n of keys(questions)) counts.set(n, (counts.get(n) ?? 0) + 1);
    expect(counts.size).toBe(10);
    expect(Math.max(...counts.values()) - Math.min(...counts.values())).toBeLessThanOrEqual(1);
    expect(spread).toMatchObject({ distinct: 10, pupils: 36, leastUses: 3, mostUses: 4 });
  });

  it("counts two keys with the same answers as the same variant", () => {
    const m = maker(80, { answers: ({ n }) => ({ "": String(Math.ceil(n / 2)) }), checks: ({ n }) => ({ "": String(Math.ceil(n / 2)) }) });
    const answers = classSetQuestions(m, record, 36, "S").questions.map((q) => q.answers[""]);
    expect(new Set(answers).size).toBe(36);
  });

  it("gives every pupil the faithful copy of a fixed question and says so", () => {
    const { questions, spread } = classSetQuestions(maker(10, { fixed: true }), record, 5, "S");
    expect(questions.every((q) => q.seed === null && q.values.n === 1)).toBe(true);
    expect(spread).toMatchObject({ fixed: true, distinct: 1 });
  });
});
