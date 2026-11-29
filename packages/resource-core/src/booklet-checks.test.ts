import { describe, expect, it } from "vitest";
import { a7Booklet } from "./booklet-fixtures";
import { lessonChecks, scriptChecks, svgPlainText } from "./booklet-checks";
import { renderBooklet, singleLessonBooklet } from "./booklet-render";
import { lessonLabels, validateBooklet, type Booklet } from "./booklet";

const one = (): Booklet => validateBooklet(singleLessonBooklet(a7Booklet, 0).booklet);

describe("booklet build checks, shared by the build script and the Booklet builder", () => {
  it("names a retrieval heading that says From earlier (N13)", () => {
    const b = structuredClone(one());
    b.document.lessons[0].sections[0].title = "From earlier";
    const r = scriptChecks({ source: { working: [] }, lesson: b.document.lessons[0], lessonNumber: 3, pages: {} });
    expect(r.findings.some((f) => f.check === "N13" && /From earlier/.test(f.message))).toBe(true);
  });

  it("reports printed questions with no stored working (M1)", () => {
    const b = one();
    const r = scriptChecks({ source: { working: [] }, lesson: b.document.lessons[0], lessonNumber: 1, pages: {} });
    expect(r.findings.some((f) => f.check === "M1" && /No stored working/.test(f.message))).toBe(true);
  });

  it("runs every lesson check without files: sides, cycles and the script checks", () => {
    const b = one();
    const r = lessonChecks({ booklet: b, working: [], sides: 99 }, 0);
    expect(r.pages.pupil.length).toBeGreaterThan(0);
    expect(r.pages.pupil.length).toBe(r.pages.answers.length);
    expect(r.findings.some((f) => f.check === "B2" && /exactly 99/.test(f.message))).toBe(true);
    expect(r.findings.some((f) => f.check === "M1")).toBe(true);
  });

  it("asks every stage for a spot the mistake or explain why card (N35)", () => {
    const b = structuredClone(one());
    const lesson = b.document.lessons[0];
    let n = 0;
    for (const s of lesson.sections) if (s.kind === "worked") s.startBanner = `Stage ${++n}`;
    const stages = lesson.sections.filter((s) => s.startBanner).length;
    const n35 = (l: typeof lesson) => scriptChecks({ source: { working: [] }, lesson: l, lessonNumber: 1, pages: {} }).findings.filter((f) => f.check === "N35");
    for (const s of lesson.sections) if (s.kind === "mistake") s.kind = "practice";
    for (const s of lesson.sections) if (s.kind !== "worked") s.cards = s.cards.filter((c) => !/spot the mistake|explain|correct\?|says|thinks|claims/i.test(JSON.stringify(c)));
    expect(stages).toBeGreaterThan(0);
    expect(n35(lesson)).toHaveLength(stages);
    lesson.sections.forEach((s) => {
      if (s.startBanner) s.kind = "mistake";
    });
    expect(n35(lesson)).toHaveLength(0);
  });

  it("allows extra our turns only with a reason (N39)", () => {
    const b = structuredClone(one());
    const w = b.document.lessons[0].sections.find((s) => s.kind === "worked")!;
    w.cards.push(structuredClone(w.cards[w.cards.length - 1]));
    if (w.cards.length < 3) w.cards.push(structuredClone(w.cards[1]));
    const n39 = () => lessonChecks({ booklet: b, working: [] }, 0).findings.filter((f) => f.check === "N39");
    expect(n39()).toHaveLength(1);
    w.ourTurnsReason = "Easier version for 9X: pupils need more modelling.";
    expect(n39()).toHaveLength(0);
  });

  it("numbers the helped question beside a New step and checks where it sits (N38)", () => {
    const b = structuredClone(one());
    const lesson = b.document.lessons[0];
    const wi = lesson.sections.findIndex((s) => s.kind === "worked");
    const step = structuredClone(lesson.sections[wi]);
    step.startBanner = "";
    step.cards = [{ ...structuredClone(step.cards[0]), newStep: true }, structuredClone(lesson.sections.find((s) => s.kind === "practice" && s.cards.length)!.cards[0])];
    lesson.sections.splice(wi + 1, 0, step);
    const labels = lessonLabels(lesson)[wi + 1];
    expect(labels[0]).toBeNull();
    expect(typeof labels[1]).toBe("number");
    const n38 = lessonChecks({ booklet: b, working: [] }, 0).findings.filter((f) => f.check === "N38").map((f) => f.message);
    expect(n38.some((m) => /stage 2/.test(m))).toBe(true);
    expect(n38.some((m) => /exactly one step/.test(m))).toBe(true);
    const svg = renderBooklet(b, { view: "pupil", style: "mathsdock" }).pages.join("");
    expect(svg).toContain("New step");
  });

  it("prints a new step's maths letters in the maths font, never its asterisks, and allows NEW only there (N38)", () => {
    const b = structuredClone(one());
    const lesson = b.document.lessons[0];
    const wi = lesson.sections.findIndex((s) => s.kind === "worked");
    const step = structuredClone(lesson.sections[wi]);
    step.startBanner = "";
    step.cards = [{ type: "card", title: "Draw *y* = 2*x*", newStep: true, items: [{ type: "steps", steps: [{ label: "", text: "Divide both sides by *x*", isNew: true }] }] } as never, structuredClone(lesson.sections.find((s) => s.kind === "practice" && s.cards.length)!.cards[0])];
    lesson.sections.splice(wi + 1, 0, step);
    const svg = svgPlainText(renderBooklet(b, { view: "pupil", style: "mathsdock" }).pages);
    expect(svg).toMatch(/Divide both sides by\s*x/);
    expect(svg).not.toMatch(/\*x|\*y/);
    const other = lesson.sections.find((s) => s.kind === "practice" && s.cards.length)!;
    other.cards[0].items.push({ type: "part", text: "Then", items: [{ type: "steps", steps: [{ label: "", text: "Add", isNew: true }] }] } as never);
    expect(lessonChecks({ booklet: b, working: [] }, 0).findings.some((f) => f.check === "N38" && /Only a New step's worked example/.test(f.message))).toBe(true);
  });

  it("does not take an error interval or 'the table says' for a mistake card (N35)", () => {
    const b = structuredClone(one());
    const lesson = b.document.lessons[0];
    lesson.sections.forEach((s, i) => { if (s.kind === "worked") s.startBanner = `Stage ${i}`; if (s.kind === "mistake") s.kind = "practice"; });
    for (const s of lesson.sections) if (s.kind !== "worked") s.cards = s.cards.filter((c) => !/spot the mistake|explain|correct\?|says|thinks|claims|mistake|error/i.test(JSON.stringify(c)));
    for (const s of lesson.sections) if (s.kind === "practice") s.title = "Error intervals: the table says";
    const n35 = scriptChecks({ source: { working: [] }, lesson, lessonNumber: 1, pages: {} }).findings.filter((f) => f.check === "N35");
    expect(n35.length).toBeGreaterThan(0);
    for (const s of lesson.sections) if (s.kind === "practice") s.title = "Leah says";
    expect(scriptChecks({ source: { working: [] }, lesson, lessonNumber: 1, pages: {} }).findings.filter((f) => f.check === "N35").length).toBeLessThan(n35.length);
  });

  it("reads the printed words off the pages for the wording rules", () => {
    expect(svgPlainText(['<svg><text x="1">Go <tspan font-style="italic">x</tspan> &amp; y</text><text>across</text></svg>'])).toBe("Go x & y\nacross");
    const b = structuredClone(one());
    b.document.lessons[0].sections[0].instruction = "Count across the grid.";
    expect(lessonChecks({ booklet: b, working: [] }, 0).findings.some((f) => f.check === "L14")).toBe(true);
  });
});

describe("where each card is drawn, for editing on the page", () => {
  it("places every lesson card once, inside its A4 page", () => {
    const r = renderBooklet(a7Booklet);
    const cards = a7Booklet.document.lessons.reduce((n, l) => n + l.sections.reduce((k, s) => k + s.cards.length, 0), 0);
    expect(r.cards.length).toBe(cards);
    const keys = new Set(r.cards.map((c) => `${c.lesson}.${c.section}.${c.card}`));
    expect(keys.size).toBe(cards);
    for (const c of r.cards) {
      expect(c.page).toBeGreaterThan(1);
      expect(c.page).toBeLessThanOrEqual(r.pages.length);
      expect(c.x).toBeGreaterThanOrEqual(0);
      expect(c.y).toBeGreaterThanOrEqual(0);
      expect(c.x + c.w).toBeLessThanOrEqual(210.01);
      expect(c.y + c.h).toBeLessThanOrEqual(297.01);
    }
  });

  it("puts each card on a page of its own lesson", () => {
    const r = renderBooklet(a7Booklet);
    for (const c of r.cards) {
      const first = r.lessonPages[c.lesson];
      const next = r.lessonPages[c.lesson + 1] ?? r.pages.length + 1;
      expect(c.page).toBeGreaterThanOrEqual(first);
      expect(c.page).toBeLessThan(next);
    }
  });
});
