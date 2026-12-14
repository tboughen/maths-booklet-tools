import { describe, expect, it } from "vitest";
import { a7Booklet } from "./booklet-fixtures";
import { lessonChecks, POINT_MOVES, scriptChecks, svgPlainText } from "./booklet-checks";
import { renderBooklet, singleLessonBooklet } from "./booklet-render";
import { lessonLabels, validateBooklet, type Booklet } from "./booklet";
import * as angles from "../../angle-core/src/index";

const one = (): Booklet => validateBooklet(singleLessonBooklet(a7Booklet, 0).booklet);

describe("booklet build checks, shared by the build script and the Booklet builder", () => {
  it("names a retrieval heading that says From earlier (N13)", () => {
    const b = structuredClone(one());
    b.document.lessons[0].sections[0].title = "From earlier";
    const r = scriptChecks({ source: { working: [] }, lesson: b.document.lessons[0], lessonNumber: 3, pages: {} });
    expect(r.findings.some((f) => f.check === "N13" && /From earlier/.test(f.message))).toBe(true);
  });

  it("names a listed answer with only spaces between outcomes, and passes one with commas (N47)", () => {
    const b = structuredClone(one());
    const card = b.document.lessons[0].sections[1].cards[0] as { items: unknown[] };
    const run = (answer: string) => {
      card.items.push({ type: "answerLine", label: "", answer });
      const r = scriptChecks({ source: { working: [] }, lesson: b.document.lessons[0], lessonNumber: 3, pages: {} });
      card.items.pop();
      return r.findings.filter((f) => f.check === "N47");
    };
    expect(run("CV CM CS CL")).toHaveLength(1);
    expect(run("CV,   CM,   CS,   CL")).toHaveLength(0);
    expect(run("CV, CM, CS, CL")).toHaveLength(1);
    expect(run("258, 285, 528")).toHaveLength(1);
    expect(run("1 000 000")).toHaveLength(0);
    expect(run("1,000,000")).toHaveLength(0);
    expect(run("4 + 3 + 2 + 1 = 10")).toHaveLength(0);
    expect(run("She repeated yellow and pink.")).toHaveLength(0);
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

  it("N54: the decimal point never moves, the digits do (Tim, 14 Dec 2026)", () => {
    for (const said of ["The point moves: 4 places left", "the point moves 5 places right", "Move the decimal point two places.", "the decimal point moves",
      "moves the point the wrong way", "count the places the point moves 3", "I count the places the point moves."])
      expect(POINT_MOVES.test(said), said).toBe(true);
    for (const fine of ["The digits move: 4 places left", "A point moves so that it is always 3 cm from A.", "the point goes on B", "Plot the point (2, 3).", "after the decimal point"])
      expect(POINT_MOVES.test(fine), fine).toBe(false);
    const b = structuredClone(one());
    b.document.lessons[0].sections[0].instruction = "The point moves 2 places right.";
    expect(lessonChecks({ booklet: b, working: [] }, 0).findings.some((f) => f.check === "N54")).toBe(true);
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

  it("asks for lines long enough to measure at the lesson's level, and lets the Challenge use Exam level (N43)", () => {
    const angle = (sizeMm: number) => {
      const e = angles.blank({ type: "straight-line", rays: [62] });
      e.document.sizeMm = sizeMm;
      e.document.notToScale = false;
      e.document.angles = [angles.angle("s1", angles.label("x", "symbol"))];
      return e;
    };
    const withAngle = (sizeMm: number, challenge = false) => {
      const b = structuredClone(one());
      const lesson = b.document.lessons[0];
      const s = lesson.sections.find((x) => x.kind === "practice" && x.cards.length)!;
      if (challenge) s.kind = "challenge";
      s.cards[0].items.push({ type: "diagram", diagram: { tool: "angles", envelope: angle(sizeMm) } } as never);
      return lesson;
    };
    const n43 = (lesson: ReturnType<typeof withAngle>, source: Record<string, unknown>) =>
      scriptChecks({ source: { working: [], ...source }, lesson, lessonNumber: 1, pages: {} });
    // Arms 50 mm each: Exam level only.
    expect(n43(withAngle(100), { year: 10 }).findings.filter((f) => f.check === "N43")).toEqual([]);
    const y7 = n43(withAngle(100), { year: 7 }).findings.filter((f) => f.check === "N43");
    expect(y7).toHaveLength(1);
    expect(y7[0].message).toMatch(/angle x has arms of 50 and 50 mm; Supported level needs both arms at least 55 mm/i);
    expect(n43(withAngle(100), { year: 8 }).findings.some((f) => f.check === "N43")).toBe(true);
    expect(n43(withAngle(100), { measureLevel: "exam", year: 7 }).findings.some((f) => f.check === "N43")).toBe(false);
    expect(n43(withAngle(100), { year: "Y7" }).findings.some((f) => f.check === "N43")).toBe(true);
    expect(n43(withAngle(100), { code: "Y7-GM3" }).findings.some((f) => f.check === "N43")).toBe(true);
    // The Challenge is checked at Exam level whatever the year.
    expect(n43(withAngle(100, true), { year: 7 }).findings.some((f) => f.check === "N43")).toBe(false);
    // Too short for any level, and no year: Exam level, with a warning to give the year.
    const none = n43(withAngle(70), {});
    expect(none.findings.some((f) => f.check === "N43")).toBe(true);
    expect(none.warnings.some((w) => w.check === "N43" && /source.year/.test(w.message))).toBe(true);
    // A diagram not accurately drawn is never measured.
    const sketch = withAngle(70);
    for (const s of sketch.sections) for (const c of s.cards) for (const i of c.items as { type: string; diagram?: { envelope: { document: { notToScale: boolean } } } }[]) if (i.type === "diagram" && i.diagram) i.diagram.envelope.document.notToScale = true;
    expect(n43(sketch, { year: 7 }).findings.some((f) => f.check === "N43")).toBe(false);
  });
});

describe("N51 Model boards ship with the lesson (Tim, 10 Dec 2026)", () => {
  const lesson = {
    sections: [
      { kind: "check-in", title: "", endBanner: "End of check-in", cards: [] },
      { kind: "worked", title: "Skill one", startBanner: "Stage 1", cards: [] },
      { kind: "practice", title: "First steps", cards: [] },
      { kind: "practice", title: "Your turn", cards: [] },
      { kind: "diagnostic", title: "", endBanner: "End of stage 1", cards: [] },
      { kind: "worked", title: "Skill two", startBanner: "Stage 2", cards: [] },
      { kind: "practice", title: "Your turn", cards: [] },
      { kind: "challenge", title: "", cards: [] },
    ],
  };
  const n51 = (launches: unknown[], lessons = [lesson], made: unknown[] = [{ family: "x" }]) =>
    scriptChecks({ source: { working: [], booklet: { document: { lessons } }, launches, made }, lesson, lessonNumber: 1, pages: {} }).findings.filter((f) => f.check === "N51");
  it("fails each skill with no board, and passes once each has one (past First steps too)", () => {
    expect(n51([]).map((f) => f.where)).toEqual(['"Skill one" (section 2)', '"Skill two" (section 6)']);
    expect(n51([{ lesson: 0, section: 3, card: 0 }]).map((f) => f.where)).toEqual(['"Skill two" (section 6)']);
    expect(n51([{ lesson: 0, section: 2, card: 0 }, { lesson: 0, section: 6, card: 0 }])).toEqual([]);
  });
  it("leaves unit booklets alone: they gather their lessons' boards", () => {
    expect(n51([], [lesson, lesson])).toEqual([]);
  });
  it("leaves lessons built before engine-first (no `made`) to their next rebuild", () => {
    expect(n51([], [lesson], [])).toEqual([]);
  });
});
