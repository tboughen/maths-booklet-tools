import { describe, expect, it } from "vitest";
import { applyChecks, courseSections, sectionOf, isSchemeUnit, yearGroups, yearName, yearShort, BOOKLET_PAGES, withPages, foldDay, lessonPills, lessonPlan, otherResources, runName, shelfFor, starterShelf, starterSpan, teachingSections, requestable, requestWords, oneOffs, predictFeedback, loadFeedback, loadLibrary, partRanges, readState, searchLibrary, summary, threadMap, unitOf, versionsOf, writeState, type Feedback, type Library, type Resource, type Thread } from "./model";

const file = (role: "pupil" | "answers", format: "pdf" | "docx" = "pdf") => ({ role, format, name: `x_${role}.${format}`, bytes: 1, href: `library-data/files/${"a".repeat(64)}/x_${role}.${format}` });
const res = (over: Partial<Resource>): Resource => ({ id: "r", year: 9, unit: "A7", version: "Main", title: "Gradient", type: "lesson-booklet", status: "ready", updated: "2026-11-22", files: [file("pupil")], history: [], ...over });
const lessons = ["A7.01", "A7.02", "A7.03", "A7.04"].map((code) => ({ code, title: `Planned ${code}` }));
const list: Library = {
  schema: "mathsdock-library-served/2", published: "2026-11-24T12:00:00Z",
  years: [{ year: 9, now: "A7", sections: [{ name: "Autumn term", estimate: true, units: [{ code: "A7", title: "Algebraic proficiency: visualising", lessons, parts: [{ name: "Part 1", from: "A7.01", to: "A7.02" }, { name: "Part 2", from: "A7.03", to: "A7.04" }] }, { code: "SP7", title: "Understanding risk" }] }, { name: "Also for Year 9", units: [{ code: "ONEOFFS", title: "One-offs" }] }] }],
  resources: [
    res({ id: "a", lesson: "A7.03", title: "Gradient (positive)" }),
    res({ id: "b", lesson: "A7.00", title: "Unit start", status: "waiting" }),
    res({ id: "c", lesson: "A7.01", title: "Plot", version: "Foundation", status: "waiting" }),
    res({ id: "d", type: "unit-booklet", title: "Whole A7", part: "Part 2" }),
    res({ id: "e", unit: "SP7", lesson: "SP7.02", title: "Multiplication law" }),
    res({ id: "f", unit: "ONEOFFS", type: "one-off", title: "Silent starter 2", kept: true }),
    res({ id: "g", unit: "ONEOFFS", type: "one-off", title: "Silent starter 1", status: "waiting", kept: true }),
    res({ id: "h", unit: "ONEOFFS", type: "one-off", title: "Mock revision P1", class: "11X2", used: "2026-11-30" }),
    res({ id: "i", unit: "ONEOFFS", type: "one-off", title: "Follow-up sheets", used: "2026-11-20" }),
    res({ id: "j", unit: "ONEOFFS", type: "one-off", title: "Made, no date", updated: "2026-11-24" }),
  ],
};
const thread = (over: Partial<Thread>): Thread => ({ number: 1, year: 9, unit: "A7", version: "Main", lesson: "A7.03", kind: "lesson", queued: false, agreed: false, opened: "2026-11-25T09:00:00Z", comments: [], ...over });

describe("One-offs", () => {
  it("fold into Past one-offs 7 days after they are used (or made), unless kept", () => {
    const { current, kept, past } = oneOffs(list, 9, new Date("2026-11-28T09:00:00"));
    expect(current.map((r) => r.id)).toEqual(["h", "j"]);
    expect(kept.map((r) => r.id)).toEqual(["g", "f"]);
    expect(past.map((r) => r.id)).toEqual(["i"]);
    expect(foldDay(list.resources.find((r) => r.id === "h")!)).toBe("2026-12-07");
    expect(oneOffs(list, 9, new Date("2026-12-01T09:00:00")).past.map((r) => r.id)).toEqual(["j", "i"]);
  });
});

describe("Resource library list", () => {
  it("lists planned lessons in order with made ones in place, and feedback turns a lesson violet", () => {
    const rows = lessonPlan(list, 9, "A7", "Main", threadMap([thread({})]));
    expect(rows.map((r) => [r.code, r.state])).toEqual([["A7.00", "waiting"], ["A7.01", "none"], ["A7.02", "none"], ["A7.03", "feedback"], ["A7.04", "none"]]);
    expect(rows[3].title).toBe("Planned A7.03");
    expect(summary(rows)).toBe("1 of 5 ready · 1 waiting");
    expect(summary(lessonPlan(list, 9, "SP7", "Foundation"))).toBe("Nothing yet");
    expect(lessonPlan(list, 9, "A7", "Foundation").map((r) => r.state)).toEqual(["waiting", "none", "none", "none"]);
  });
  it("gives one-offs a row each, and keeps versions and parts", () => {
    expect(lessonPlan(list, 9, "ONEOFFS", "Main").map((r) => r.title).slice(0, 2)).toEqual(["Follow-up sheets", "Made, no date"]);
    expect(versionsOf(list, 9, "A7")).toEqual(["Main", "Foundation"]);
    const rows = lessonPlan(list, 9, "A7", "Main");
    expect(partRanges(unitOf(list, 9, "A7"), rows)?.map((p) => [p.start, p.end])).toEqual([[1, 2], [3, 4]]);
    expect(partRanges(unitOf(list, 9, "SP7"), rows)).toBeNull();
  });
  it("finds booklets by code, unit title, version and status, needing every word", () => {
    expect(searchLibrary(list, "a7.03").map((r) => r.id)).toEqual(["a"]);
    expect(searchLibrary(list, "risk").map((r) => r.id)).toEqual(["e"]);
    expect(searchLibrary(list, "foundation").map((r) => r.id)).toEqual(["c"]);
    expect(searchLibrary(list, "waiting starter").map((r) => r.id)).toEqual(["g"]);
    expect(searchLibrary(list, "11x2").map((r) => r.id)).toEqual(["h"]);
    expect(searchLibrary(list, "  ")).toEqual([]);
  });
  it("keeps its state in the address", () => {
    const state = { year: 9, unit: "A7", version: "Foundation", view: "shelves" as const, q: "" };
    expect(writeState(state)).toBe("?year=9&unit=A7&version=Foundation");
    expect(writeState({ ...state, version: "Main" })).toBe("?year=9&unit=A7");
    expect(readState(writeState(state))).toEqual(state);
    expect(readState("?year=12&view=map", 8)).toEqual({ year: 8, unit: undefined, version: undefined, view: "map", q: "" });
  });
  it("explains a list it cannot load", async () => {
    await expect(loadLibrary(async () => new Response("", { status: 403 }))).rejects.toThrow(/Sign in again/);
    await expect(loadLibrary(async () => new Response("", { status: 500 }))).rejects.toThrow(/could not be loaded/);
    await expect(loadLibrary(async () => Response.json({ schema: "other", years: [{}], resources: [] }))).rejects.toThrow(/format/);
    const old = await loadLibrary(async () => Response.json({ ...list, schema: "mathsdock-library-served/1", resources: [{ ...list.resources[0], version: undefined, history: undefined, files: [file("pupil"), { ...file("answers"), role: "teacher-notes" }] }, { ...list.resources[1], type: "a3-worksheet" }] }));
    expect(old.resources).toEqual([{ ...list.resources[0], files: [file("pupil")] }]);
    await expect(loadLibrary(async () => Response.json(list))).resolves.toEqual(list);
  });
  it("treats feedback that is off or broken as off", async () => {
    await expect(loadFeedback(async () => Response.json({ error: "Feedback isn't switched on yet." }, { status: 503 }))).resolves.toEqual({ off: "Feedback isn't switched on yet." });
    await expect(loadFeedback(async () => new Response("<html>"))).resolves.toEqual({ off: "Feedback could not be loaded." });
    await expect(loadFeedback(async () => Response.json({ threads: [], canAct: true, me: "Tim" }))).resolves.toEqual({ threads: [], checks: {}, rebuilt: [], canAct: true, me: "Tim" });
  });
  it("shows a checked booklet green only at the version that was checked", () => {
    const base = { schema: "mathsdock-library-served/2", published: "", years: [], resources: [{ id: "a", year: 9, unit: "A7", lesson: "A7.01", version: "Main", title: "", type: "lesson-booklet", status: "waiting", updated: "2026-11-25", files: [], history: [] }] } as unknown as Library;
    const check = { updated: "2026-11-25", by: "Tim Boughen", at: "" };
    expect(applyChecks(base, { a: check }).resources[0]).toMatchObject({ status: "ready", checked: check });
    expect(applyChecks(base, { a: { ...check, updated: "2026-11-18" } }).resources[0].status).toBe("waiting");
    expect(applyChecks(base, {})).toBe(base);
  });
  it("predicts what an action does before the Worker answers", () => {
    const old = { threads: [], checks: {}, rebuilt: [], canAct: true, me: "Tim Boughen" } as Feedback;
    const key = { year: 9, unit: "A7", version: "Main", lesson: "A7.01" };
    const commented = predictFeedback(old, { action: "comment", ...key, text: " Q3 typo " }) as Extract<Feedback, { threads: unknown }>;
    expect(commented.threads[0]).toMatchObject({ lesson: "A7.01", kind: "lesson", comments: [{ who: "Tim Boughen", text: "Q3 typo" }] });
    const queued = predictFeedback(commented, { action: "queue", ...key }) as Extract<Feedback, { threads: unknown }>;
    expect(queued.threads[0].queued).toBe(true);
    expect((predictFeedback(queued, { action: "check", ...key, id: "a", updated: "2026-11-25", close: true }) as Extract<Feedback, { threads: unknown }>).threads).toHaveLength(1);
    const checked = predictFeedback(queued, { action: "check", ...key, id: "a", updated: "2026-11-25", close: true, cancelQueued: true }) as Extract<Feedback, { threads: unknown }>;
    expect(checked.threads).toEqual([]);
    expect(checked.checks.a.by).toBe("Tim Boughen");
    expect((predictFeedback(checked, { action: "uncheck", ...key, id: "a" }) as Extract<Feedback, { checks: unknown }>).checks).toEqual({});
    const two = { ...commented, threads: [{ ...commented.threads[0], comments: [{ id: 1, who: "Tim Boughen", when: "", text: "a", mine: true }, { id: 2, who: "Sam Jones", when: "", text: "b" }] }] } as Feedback;
    const one = predictFeedback(two, { action: "delete", ...key, comment: 1 }) as Extract<Feedback, { threads: unknown }>;
    expect(one.threads[0].comments.map((c) => c.id)).toEqual([2]);
    expect((predictFeedback(one, { action: "delete", ...key, comment: 2 }) as Extract<Feedback, { threads: unknown }>).threads).toEqual([]);
    const booklet = predictFeedback(old, { action: "comment", year: 9, unit: "A7", version: "Main", lesson: null, booklet: "Part 1", text: "Contents page wrong" }) as Extract<Feedback, { threads: unknown }>;
    expect(booklet.threads[0]).toMatchObject({ kind: "booklet", booklet: "Part 1", lesson: null });
    expect(threadMap(booklet.threads).has("9|A7|Main||Part 1")).toBe(true);
  });
  it("marks a rebuilt notice checked when the booklet is checked, and ends it when commented on again", () => {
    const key = { year: 9, unit: "A7", version: "Main", lesson: "A7.01" };
    const rebuilt = { number: 5, ...key, id: "a", updated: "2026-11-25", closed: "", note: "Rebuilt.", mine: [] };
    const other = { ...rebuilt, number: 6, lesson: "A7.02", id: "b" };
    const old = { threads: [], checks: {}, rebuilt: [rebuilt, other], canAct: true, me: "Tim Boughen" } as Feedback;
    const left = (f: Feedback) => (f as Extract<Feedback, { rebuilt: unknown }>).rebuilt.map((x) => x.id);
    const checked = predictFeedback(old, { action: "check", ...key, id: "a", updated: "2026-11-25" }) as Extract<Feedback, { rebuilt: unknown }>;
    expect(checked.rebuilt.map((x) => [x.id, !!x.checked])).toEqual([["a", true], ["b", false]]);
    const again = predictFeedback(old, { action: "comment", ...key, text: "Still Q3" }) as Extract<Feedback, { threads: unknown }>;
    expect(left(again)).toEqual(["b"]);
    expect(again.threads[0].comments[0].text).toBe("Still Q3");
    expect(left(predictFeedback(old, { action: "queue", ...key }))).toEqual(["a", "b"]);
  });
});

describe("New lesson requests", () => {
  it("show a requested lesson as requested, not feedback, and offer only lessons nobody has asked for", () => {
    const asked = thread({ lesson: "A7.02", newLesson: true, queued: true, requests: [{ by: "AMA", class: "9X1", needed: "2026-12-03", when: "2026-12-01T05:00:00Z" }, { by: "JBR", when: "2026-12-01T06:00:00Z" }] });
    const older = thread({ lesson: "A7.04" });
    const rows = lessonPlan(list, 9, "A7", "Main", threadMap([asked, older]));
    expect(rows.map((r) => [r.code, r.state])).toEqual([["A7.00", "waiting"], ["A7.01", "none"], ["A7.02", "requested"], ["A7.03", "ready"], ["A7.04", "feedback"]]);
    // An older "Ask for this" thread can still be requested properly; a made lesson never can.
    expect(requestable(rows).map((r) => r.code)).toEqual(["A7.01", "A7.04"]);
    expect(requestWords(asked, (d) => d)).toBe("Requested by AMA, JBR · for 9X1 · needed by 2026-12-03");
    expect(summary(rows)).toBe("1 of 5 ready · 1 waiting");
  });
});

describe("whole-booklet page names", () => {
  it("puts the chosen pages on a first line, in print order, and leaves other comments alone", () => {
    expect(BOOKLET_PAGES[0]).toBe("Cover");
    expect(withPages(["Contents", "Do it"], "Add start pages.")).toBe("Pages: Contents, Do it\nAdd start pages.");
    expect(withPages([], "Add start pages.")).toBe("Add start pages.");
  });
});

describe("Silent starters and Other shelves (Tim, 2 Dec 2026)", () => {
  const run = (over: Partial<Resource>) => res({ unit: "ONEOFFS", type: "one-off", starter: true, kept: true, ...over });
  const runs = [
    run({ id: "r1", title: "Run 1 silent starters 4 to 6", updated: "2026-11-01", starters: [4, 5, 6] }),
    run({ id: "r2", title: "Run 2", topic: "Fractions, factorising and probability", updated: "2026-11-23", slots: [{ name: "Multiply fractions" }, { name: "Gradient up", codes: ["A7.03"] }, { name: "Gradient down", codes: ["A7.03", "A7.04"] }, { name: "Made up", codes: ["A7.99"] }] }),
    run({ id: "r3", title: "Run 3", topic: "Straight lines", updated: "2026-11-30" }),
  ];
  const l: Library = { ...list, resources: [...list.resources, ...runs, res({ id: "rev", unit: "REVIEW", type: "revision-lesson", title: "Revision" })], years: [{ ...list.years[0], sections: [...list.years[0].sections, { name: "Review", units: [{ code: "REVIEW", title: "Review and booster" }] }] }] };

  it("lists runs newest first and folds a run not added to for three weeks into Older runs", () => {
    const shelf = starterShelf(l, 9, new Date("2026-12-02T12:00:00"));
    expect(shelf.current.map((r) => r.id)).toEqual(["r3", "r2"]);
    expect(shelf.older.map((r) => r.id)).toEqual(["r1"]);
  });
  it("names a run by its maths, or its year and day when it has no topic", () => {
    expect(runName(runs[1])).toBe("Fractions, factorising and probability");
    expect(runName(runs[0])).toBe("Year 9 starters, 1 Nov");
    expect(starterSpan(runs[0])).toBe("starters 4 to 6");
    expect(starterSpan(runs[2])).toBe("starters 1 to 6");
  });
  it("gives each lesson a pill once, and an untagged or unknown lesson no unit to open", () => {
    const pills = lessonPills(l, runs[1]);
    expect(pills.map((p) => [p.code, p.name, p.unit])).toEqual([[undefined, "Multiply fractions", undefined], ["A7.03", "Gradient up", "A7"], ["A7.04", "Gradient down", "A7"], ["A7.99", "Made up", undefined]]);
  });
  it("takes Review and One-offs out of the teaching order and into Other, starter runs aside", () => {
    expect(teachingSections(l.years[0]).flatMap((s) => s.units.map((u) => u.code))).toEqual(["A7", "SP7"]);
    expect(otherResources(l, 9).map((r) => r.id).sort()).toEqual(["f", "g", "h", "i", "j", "rev"]);
    expect(shelfFor("ONEOFFS")).toBe("OTHER");
    expect(shelfFor("REVIEW")).toBe("OTHER");
    expect(shelfFor("A7")).toBe("A7");
  });
  it("finds a run by its topic, question types and lesson codes", () => {
    expect(searchLibrary(l, "factorising probability").map((r) => r.id)).toEqual(["r2"]);
    expect(searchLibrary(l, "a7.04 silent").map((r) => r.id)).toEqual(["r2"]);
  });
  it("keeps the starter picked by its number in the address", () => {
    const state = readState("?year=9&present=r2&page=3");
    expect(state.page).toBe(3);
    expect(writeState(state)).toContain("page=3");
    expect(readState("?year=9&page=3").page).toBeUndefined();
    for (const bad of ["2.5", "-1", "0", "x"]) expect(readState(`?year=9&present=r2&page=${bad}`).page).toBeUndefined();
  });
});

describe("Qualification groups (Tim, 6 Dec 2026)", () => {
  const elc: Library = {
    ...list,
    years: [
      { year: 101, name: "ELC Entry 1", qualification: "Entry Level", pupils: "Year 10", sections: [{ name: "Booklets", units: [{ code: "ELC4", title: "Money", lessons: [{ code: "ELC4.01", title: "Recognise coins and notes" }] }] }] },
      ...list.years,
      { year: 10, sections: [{ name: "Autumn term", units: [{ code: "NP17", title: "Proportion" }] }] },
    ],
    resources: [...list.resources, res({ id: "m", year: 101, unit: "ELC4", lesson: "ELC4.01", title: "Recognise coins and notes" })],
  };
  it("puts GCSE first, then each other qualification in list order", () => {
    expect(yearGroups(elc).map((g) => [g.qualification, g.years.map((y) => y.year)])).toEqual([["GCSE", [9, 10]], ["Entry Level", [101]]]);
  });
  it("names a course by its own name and a GCSE year by its number", () => {
    expect([yearName(elc, 101), yearName(elc, 9), yearShort(elc, 101), yearShort(elc, 9)]).toEqual(["ELC Entry 1", "Year 9", "ELC Entry 1", "Y9"]);
  });
  it("opens a course from its address and refuses keys that are neither", () => {
    expect(readState("?year=101&unit=ELC4").year).toBe(101);
    expect(readState("?year=12", 8).year).toBe(8);
    expect(readState("?year=99", 8).year).toBe(8);
    expect(writeState({ year: 101, unit: "ELC4", view: "shelves", q: "" })).toBe("?year=101&unit=ELC4");
  });
  it("finds a course's booklets by its name, qualification or the pupils' year", () => {
    for (const q of ["elc money", "entry level coins", "year 10 coins", "ELC4.01"]) expect(searchLibrary(elc, q).map((r) => r.id)).toEqual(["m"]);
    expect(searchLibrary(elc, "gcse gradient").map((r) => r.id)).toEqual(["a"]);
  });
  it("shows an ELC unit by its code, like a scheme unit", () => {
    expect(isSchemeUnit("ELC4")).toBe(true);
  });
});

describe("One ELC page with Entry 1, 2 and 3 (Tim, 11 Dec 2026)", () => {
  const elc = { year: 101, name: "ELC", qualification: "Entry Level", sections: [
    { name: "Entry 1", units: [{ code: "ELC4", title: "Money" }] }, { name: "Entry 2", units: [] }, { name: "Entry 3", units: [] },
    { name: "One-offs", units: [{ code: "ONEOFFS", title: "One-offs" }] },
  ] };
  it("keeps every level, even an empty one, and leaves One-offs to Other", () => {
    expect(courseSections(elc).map((s) => [s.name, s.units.length])).toEqual([["Entry 1", 1], ["Entry 2", 0], ["Entry 3", 0]]);
  });
  it("finds a unit's level", () => {
    expect(sectionOf({ ...list, years: [...list.years, elc] }, 101, "ELC4")).toBe("Entry 1");
  });
});
