import { describe, expect, it } from "vitest";
import { boardGroups, dismiss, forYou, isNew, isSchoolDay, markOpened, myWaiting, noticeState, pruneMarks, schoolDaysSince, tonightWords } from "./notices";
import type { Library, Rebuilt, Terms, Thread } from "./model";
import type { Idea } from "./ideas";

// The 2026/27 term dates (shape only: the real ones live in the private bank list).
const terms: Terms = {
  open: [["2026-09-08", "2026-12-18"], ["2027-01-05", "2027-03-25"], ["2027-04-12", "2027-07-21"]],
  closed: [["2026-10-23", "2026-10-30"], ["2026-11-16", "2026-11-16"]],
};
const at = (date: string) => new Date(`${date}T10:00:00`);

describe("school days", () => {
  it("are weekdays in a term and not a closure day", () => {
    expect(isSchoolDay("2026-12-02", terms)).toBe(true);
    expect(isSchoolDay("2026-12-05", terms)).toBe(false); // Saturday
    expect(isSchoolDay("2026-11-16", terms)).toBe(false); // training day
    expect(isSchoolDay("2026-10-26", terms)).toBe(false); // half term
    expect(isSchoolDay("2026-12-21", terms)).toBe(false); // Christmas holiday
    // Without dates, or past the last known term, every weekday counts.
    expect(isSchoolDay("2026-12-21")).toBe(true);
    expect(isSchoolDay("2027-09-01", terms)).toBe(true);
  });

  it("an item opened before Christmas is still there in January, and goes after 7 school days", () => {
    const opened = "2026-12-16T09:00:00";
    expect(schoolDaysSince(opened, at("2026-12-18"), terms)).toBe(2);
    expect(schoolDaysSince(opened, at("2027-01-04"), terms)).toBe(2);
    expect(schoolDaysSince(opened, at("2027-01-08"), terms)).toBe(6);
    expect(schoolDaysSince(opened, at("2027-01-11"), terms)).toBe(7);
    // Counting weekdays alone it would have gone over the holiday.
    expect(schoolDaysSince(opened, at("2027-01-04"))).toBeGreaterThan(7);
    expect(schoolDaysSince("not a date", at("2026-12-02"), terms)).toBe(Infinity);
  });
});

describe("For you", () => {
  it("is new until opened, then greys and drops off; × dismisses sooner; looking again does not restart the count", () => {
    const now = at("2026-12-02");
    let marks = {};
    expect(noticeState("a", marks, now, terms)).toBe("new");
    marks = markOpened(marks, "a", now);
    expect(noticeState("a", marks, at("2026-12-04"), terms)).toBe("opened");
    expect(markOpened(marks, "a", at("2026-12-04"))).toBe(marks);
    expect(noticeState("a", marks, at("2026-12-11"), terms)).toBe("gone");
    marks = dismiss(marks, "b", now);
    expect(noticeState("b", marks, now, terms)).toBe("gone");
    expect(Object.keys(pruneMarks(marks, at("2027-06-01"), new Set()))).toEqual([]);
    expect(Object.keys(pruneMarks(marks, at("2027-06-01"), new Set(["a"])))).toEqual(["a"]);
  });

  const thread = (over: Partial<Thread>): Thread => ({ number: 7, year: 9, unit: "A7", version: "Main", lesson: "A7.04", kind: "lesson", queued: false, agreed: false, opened: "", comments: [], ...over });
  const idea = (over: Partial<Idea>): Idea => ({ number: 3, tag: "layout", text: "Bigger worked example\nOn side 1", who: "JHO", when: "2026-12-01T09:00:00Z", mine: true, metoo: 0, metooMine: false, replies: [], ...over });

  it("holds built and rebuilt lessons, replies to your comments, and answers and replies on your ideas, newest first", () => {
    const rebuilt: Rebuilt[] = [{ number: 11, year: 9, unit: "A7", version: "Main", lesson: "A7.00", id: "x", updated: "2026-11-30", closed: "2026-11-30T22:40:00Z", built: true, note: "", mine: [] }];
    const threads = [
      thread({ comments: [{ who: "Me", when: "2026-12-01T08:00:00Z", text: "Q12", mine: true }, { who: "Tim", when: "2026-12-01T09:00:00Z", text: "Good spot, fixed tonight." }] }),
      thread({ number: 8, comments: [{ who: "Tim", when: "2026-12-01T07:00:00Z", text: "Before me" }, { who: "Me", when: "2026-12-01T08:00:00Z", text: "Q3", mine: true }] }),
      thread({ number: 9, comments: [{ who: "Kim", when: "2026-12-01T09:00:00Z", text: "Not mine" }] }),
    ];
    const ideas = [idea({ answer: { status: "planned", who: "Tim", when: "2026-12-02T08:00:00Z", text: "After Christmas." }, replies: [{ who: "Sam", when: "2026-12-01T10:00:00Z", text: "Yes", mine: false }] }), idea({ number: 4, mine: false, answer: { status: "done", who: "Tim", when: "2026-12-02T09:00:00Z", text: "Done" } })];
    const out = forYou(rebuilt, threads, ideas, (t) => `${t.lesson}`);
    expect(out.map((n) => n.key)).toEqual(["idea-answer:3", "idea-reply:3:2026-12-01T10:00:00Z", "reply:7:2026-12-01T09:00:00Z", "rebuilt:11:2026-11-30"]);
    expect(out[0]).toMatchObject({ idea: 3, title: "Bigger worked example", words: "Tim: “After Christmas.”" });
    expect(out[2].words).toBe("Tim replied: “Good spot, fixed tonight.”");
    expect(out[3]).toMatchObject({ title: "A7.00", year: 9, unit: "A7", words: "Built from your request · 30 Nov" });
  });

  it("department groups, what is new since last opened, my waiting requests and tonight's words", () => {
    const list = { schema: "mathsdock-library-served/2", published: "", years: [], resources: [{ id: "a", year: 9, unit: "A7", version: "Main", lesson: "A7.04", title: "", type: "lesson-booklet", status: "ready", updated: "2026-11-22", files: [], history: [] }] } as unknown as Library;
    const ask = thread({ number: 1, lesson: "A7.20", newLesson: true, requests: [{ by: "AMA", when: "2026-12-01T05:00:00Z", mine: true }] });
    const change = thread({ number: 2, comments: [{ who: "Kim", when: "2026-12-01T09:00:00Z", text: "x" }] });
    const unit = thread({ number: 3, lesson: null, kind: "unit" });
    const g = boardGroups(list, [ask, change, unit], []);
    expect([g.asks, g.changes, g.units].map((x) => x.map((t) => t.number))).toEqual([[1], [2], [3]]);
    expect(isNew(change, "2026-12-01T00:00:00Z")).toBe(true);
    expect(isNew(change, "2026-12-02T00:00:00Z")).toBe(false);
    expect(isNew(ask, "2026-11-01T00:00:00Z")).toBe(false); // my own request
    expect(myWaiting([ask, change], []).lessons).toEqual([ask]);
    expect(tonightWords(0, 0, 0)).toBe("Tonight: nothing queued yet");
    expect(tonightWords(0, 1, 0)).toBe("Tonight: 1 change queued");
    expect(tonightWords(1, 2, 1)).toBe("Tonight: 1 new lesson, 2 changes and 1 series queued");
  });
});
