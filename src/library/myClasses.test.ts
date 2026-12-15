import { describe, expect, it } from "vitest";
import type { Library, LibraryFile, Resource } from "./model";
import { buildAt } from "./present/presentModel";
import { bookletPdfs, classPlace, lastTaught, lessonBooklet, loadClassPlaces, mergeBuilds, nextLesson, sectionCode, sideWords, starterWords, wholeBooklet } from "./myClasses";

const file = (role: LibraryFile["role"], tag = "a"): LibraryFile => ({ role, format: "pdf", name: `x_${role}.pdf`, bytes: 1, href: `library-data/files/${tag.repeat(64)}/x_${role}.pdf` });
const res = (over: Partial<Resource>): Resource => ({ id: "r", year: 9, unit: "A7", version: "Main", title: "Gradient", type: "lesson-booklet", status: "ready", updated: "2026-12-01", files: [file("pupil"), file("answers")], history: [], ...over });
const lessons = ["A7.03", "A7.04", "A7.05", "A7.06"].map((code) => ({ code, title: code }));
const a4 = res({ id: "a4", lesson: "A7.04", history: [{ updated: "2026-11-20", files: [file("pupil", "b")] }] });
const a5 = res({ id: "a5", lesson: "A7.05", files: [] }); // planned and listed, but nothing to present
const a6 = res({ id: "a6", lesson: "A7.06" });
const a4f = res({ id: "a4f", lesson: "A7.04", version: "Foundation" });
const run = res({ id: "y9-run", type: "one-off", unit: "ONEOFFS", starter: true, topic: "Straight lines", updated: "2026-12-10", classes: ["9T"] });
const newer = res({ id: "y9-new", type: "one-off", unit: "ONEOFFS", starter: true, topic: "Probability", updated: "2026-12-12", starters: [4, 5, 6] });
const unitBooklet = res({ id: "a7b", type: "unit-booklet", part: "A7b", lesson: undefined });
const list: Library = { schema: "mathsdock-library-served/2", published: "2026-12-12T00:00:00Z", years: [{ year: 9, sections: [{ name: "Autumn", units: [{ code: "A7", title: "Straight lines", lessons }] }] }], resources: [a4, a5, a6, a4f, run, newer, unitBooklet] };
const key = (r: Resource, updated = r.updated, files = r.files) => `${r.id}@${buildAt(updated, files)}`;
const today = new Date("2026-12-15T09:00:00");

describe("My classes", () => {
  it("keeps each build once, newest first", () => {
    expect(mergeBuilds([{ build: "x@1", updated: "2026-12-01" }], [{ build: "x@1", updated: "2026-12-03" }, { build: "y@1", updated: "2026-12-02" }]))
      .toEqual([{ build: "x@1", updated: "2026-12-03" }, { build: "y@1", updated: "2026-12-02" }]);
  });
  it("finds the next lesson with a booklet, in the same version or Main", () => {
    expect(nextLesson(list, a4)?.id).toBe("a6");
    expect(nextLesson(list, a4f)?.id).toBe("a6");
    expect(nextLesson(list, a6)).toBeUndefined();
    expect(nextLesson(list, unitBooklet)).toBeUndefined();
  });
  it("gives today's starter and where the booklet stopped", () => {
    const builds = [{ build: key(run), updated: "2026-12-12T10:00:00Z" }, { build: key(a4), updated: "2026-12-12T10:30:00Z" }];
    const p = classPlace(list, "9T", builds, { starter: { side: 3, at: "2026-12-12T10:00:00Z", flag: false }, lesson: { side: 6, at: "2026-12-12T10:30:00Z", flag: false, of: 8 } }, today);
    expect(p.starter).toMatchObject({ page: 4, number: 4, of: 6, pages: 6, done: false });
    expect(p.newRun).toBeUndefined();
    expect(starterWords(p)).toBe("Today: starter 4 of 6");
    expect(p.lesson).toMatchObject({ side: 6, of: 8, finished: false });
    expect(sideWords(p.lesson!)).toBe("side 6 of 8");
    expect(p.lesson).toMatchObject({ code: "A7.04", title: "A7.04" });
    expect(p.next?.id).toBe("a6");
    expect(p.last).toBe("2026-12-12T10:30:00Z");
  });
  it("marks a finished lesson and run, and offers the newest run the class may use", () => {
    const builds = [{ build: key(run), updated: "2026-12-14T10:00:00Z" }, { build: key(a4, "2026-11-20", a4.history[0].files), updated: "2026-12-14T10:30:00Z" }];
    const p = classPlace(list, "9T", builds, { starter: { side: 6, at: "2026-12-14T10:00:00Z", flag: false }, lesson: { side: 8, at: "2026-12-14T10:30:00Z", flag: false, of: 8 } }, today);
    expect(p.starter?.done).toBe(true);
    expect(starterWords(p)).toBe("Run finished");
    expect(p.newRun?.id).toBe("y9-new");
    expect(sideWords(p.lesson!)).toBe("finished");
    expect(p.lesson?.at).toBe(buildAt("2026-11-20", a4.history[0].files));
  });
  it("counts a run's starters from the board copy's sides once Present has saved them", () => {
    const p = classPlace(list, "9T", [{ build: key(run), updated: "2026-12-12T10:00:00Z" }], { starter: { side: 3, at: "2026-12-12T10:00:00Z", flag: false, of: 3 } }, today);
    expect(p.starter).toMatchObject({ page: 3, pages: 3, of: 3, done: true });
    expect(starterWords(p)).toBe("Run finished");
  });
  it("keeps the last starter on the day it was used", () => {
    const p = classPlace(list, "9T", [{ build: key(run), updated: "2026-12-15T08:00:00Z" }], { starter: { side: 6, at: "2026-12-15T08:00:00", flag: false } }, today);
    expect(p.starter).toMatchObject({ page: 6, done: false });
  });
  it("says what it can for a place saved before side counts, and for a class never taught", () => {
    const p = classPlace(list, "9T", [{ build: key(a4), updated: "2026-12-12T10:30:00Z" }], { lesson: { side: 5, at: "2026-12-12T10:30:00Z", flag: true } }, today);
    expect(sideWords(p.lesson!)).toBe("side 5");
    expect(p.lesson?.finished).toBe(false);
    const none = classPlace(list, "9X", [], {}, today);
    expect([starterWords(none), none.lesson, lastTaught(none.last, today)]).toEqual(["No starter run yet", undefined, "Not in Present yet"]);
    // 9X was not one of the classes the Straight lines run was made for.
    expect(none.newRun?.id).toBe("y9-new");
    expect(classPlace(list, "ELC1", [], {}, today).newRun).toBeUndefined();
  });
  it("ignores builds no longer in the library", () => {
    const p = classPlace(list, "9T", [{ build: "gone@2026-12-01", updated: "2026-12-14T10:00:00Z" }], {}, today);
    expect(p.lesson).toBeUndefined();
    expect(p.starter).toBeUndefined();
  });
  it("names the day the class was last taught", () => {
    expect(lastTaught("2026-12-15T08:00:00", today)).toBe("Taught today");
    expect(lastTaught("2026-12-14T15:00:00", today)).toBe("Taught yesterday");
    expect(lastTaught("2026-12-11T09:00:00", today)).toBe("Taught Fri 11 Dec");
  });
  it("reads the site's list and each place once", async () => {
    const calls: string[] = [];
    const fetcher = (async (url: string) => {
      calls.push(String(url));
      const q = new URL(String(url), "https://x/").searchParams;
      const body = !q.get("build") ? { builds: [{ build: key(run), updated: "2026-12-12T10:00:00Z" }, { build: key(a4), updated: "2026-12-12T10:30:00Z" }] }
        : { record: { schema: 1, sides: {}, updated: "2026-12-12T10:30:00Z", stopped: q.get("build")!.startsWith("a4@") ? { side: 2, at: "2026-12-12T10:30:00Z", flag: false, of: 8 } : { side: 1, at: "2026-12-12T10:00:00Z", flag: false } } };
      return new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
    }) as typeof fetch;
    const [p] = await loadClassPlaces(list, ["9T"], fetcher, today);
    expect(calls).toHaveLength(3);
    expect(starterWords(p)).toBe("Today: starter 2 of 6");
    expect(sideWords(p.lesson!)).toBe("side 2 of 8");
  });
  it("names a unit booklet's lesson from Present's section, with the next lesson in the same booklet", () => {
    const p = classPlace(list, "9T", [{ build: key(unitBooklet), updated: "2026-12-12T10:30:00Z" }], { lesson: { side: 23, at: "2026-12-12T10:30:00Z", flag: false, of: 44, lesson: "L4", nextLesson: "L5", nextFrom: 27 } }, today);
    expect(p.lesson).toMatchObject({ code: "A7.04", title: "A7.04", side: 23, of: 44, nextInBook: { code: "A7.05", side: 27 } });
    expect(p.next).toBeUndefined();
    expect(sectionCode(list, unitBooklet, "L9")).toBe("Lesson 9");
    expect(sectionCode(list, unitBooklet, "Start")).toBeUndefined();
  });
  it("finds the PDFs: the teacher's pinned copy, the lesson's own booklet and the whole booklet that holds it", () => {
    expect(bookletPdfs(a4, {}).pupil?.href).toContain("a".repeat(64));
    expect(bookletPdfs(a4, { a4: buildAt("2026-11-20", a4.history[0].files) }).pupil?.href).toContain("b".repeat(64));
    expect(bookletPdfs(a4, { a4: buildAt("2026-11-20", a4.history[0].files) }).answers).toBeUndefined();
    expect(lessonBooklet(list, unitBooklet, "A7.04")?.id).toBe("a4");
    expect(lessonBooklet(list, unitBooklet, "Lesson 9")).toBeUndefined();
    expect(wholeBooklet(list, a4, "A7.04")?.id).toBe("a7b");
    const parted: Library = { ...list, years: [{ year: 9, sections: [{ name: "Autumn", units: [{ code: "A7", title: "Straight lines", lessons, parts: [{ name: "A7a", from: "A7.03", to: "A7.04" }, { name: "A7b", from: "A7.05", to: "A7.06" }] }] }] }] };
    expect(wholeBooklet(parted, a4, "A7.04")).toBeUndefined();
    expect(wholeBooklet(parted, a6, "A7.06")?.id).toBe("a7b");
  });
});
