import { describe, expect, it } from "vitest";
import type { Library, Resource } from "../library/model";
import { chipWords, classCode, classYearGroup, onlyClassInYear, lastSchoolYear, placeOf, placesOnUnit, schoolYear, sharedNotices, thisYearsClasses, type SharedPlace } from "./classes";

const res = (r: Partial<Resource>): Resource => ({ id: "x", year: 9, unit: "A7", version: "Main", title: "T", type: "lesson-booklet", status: "ready", updated: "2026-12-01", files: [], history: [], ...r });
const list = { schema: "mathsdock-library-served/2", published: "", years: [], resources: [res({ id: "y9-a7-06", lesson: "A7.06", title: "Gradients" }), res({ id: "y9-a7-unit", type: "unit-booklet", part: "A7b" })] } as Library;
const place = (p: Partial<SharedPlace>): SharedPlace => ({ class: "9T", teacher: "TB", sharedAt: "2026-12-05T07:00:00.000Z", mine: false, build: "y9-a7-06@2026-12-01", side: 4, at: "2026-12-04T10:00:00.000Z", ...p });

describe("My classes", () => {
  it("counts school years from 1 September and tidies a typed class", () => {
    expect(schoolYear(new Date(2026, 7, 31))).toBe("2025-26");
    expect(schoolYear(new Date(2026, 8, 1))).toBe("2026-27");
    expect(schoolYear(new Date(2099, 11, 1))).toBe("2099-00");
    expect(schoolYear(new Date("2026-08-31T23:30:00Z"))).toBe("2026-27");
    expect(lastSchoolYear("2026-27")).toBe("2025-26");
    expect(placeOf(list, place({ build: "y9-a7-06" })).words).toBe("A7 lesson 6, side 4");
    expect(sharedNotices(list, [place({ sharedAt: "" })])).toEqual([]);
    expect(classCode(" 9-t ")).toBe("9T");
    expect(thisYearsClasses([{ code: "9T", year: "2026-27" }, { code: "8X", year: "2025-26" }], new Date(2026, 11, 5))).toEqual([{ code: "9T", year: "2026-27" }]);
  });

  it("names where a shared class is up to from the build, and never guesses when the booklet has gone", () => {
    expect(placeOf(list, place({})).words).toBe("A7 lesson 6, side 4");
    expect(chipWords(place({}), placeOf(list, place({})))).toBe("9T · lesson 6 (TB)");
    const unit = place({ build: "y9-a7-unit@2026-12-01", side: 12 });
    expect(placeOf(list, unit).words).toBe("A7b, side 12");
    expect(chipWords(unit, placeOf(list, unit))).toBe("9T · side 12 (TB)");
    expect(placeOf(list, place({ build: "gone@2026-01-01" })).words).toBe("a booklet no longer in the library, side 4");
    expect(placeOf(list, place({ build: null, side: null })).words).toBe("not shown in Present yet");
  });

  it("puts colleagues' classes on their unit and in the Inbox once, never your own", () => {
    const places = [place({}), place({ class: "9E", mine: true })];
    expect(placesOnUnit(list, places, 9, "A7").map((x) => x.p.class)).toEqual(["9T"]);
    expect(placesOnUnit(list, places, 9, "SP7")).toEqual([]);
    const [notice, ...rest] = sharedNotices(list, places);
    expect(rest).toEqual([]);
    expect(notice).toMatchObject({ key: "shared:9T:2026-12-05T07:00:00.000Z", year: 9, unit: "A7", words: "TB now shares where 9T is up to: A7 lesson 6, side 4" });
  });
  it("finds the teacher's only class in a year group", () => {
    expect(classYearGroup("10T")).toBe(10);
    expect(classYearGroup("7ab3")).toBe(7);
    expect(classYearGroup("T10")).toBeUndefined();
    expect(onlyClassInYear(["10T", "9T", "11K"], 10)).toBe("10T");
    expect(onlyClassInYear(["1T", "10T"], 1)).toBeUndefined();
    expect(onlyClassInYear(["10T", "10t"], 10)).toBe("10T");
    expect(onlyClassInYear(["9T", "9E"], 9)).toBeUndefined();
    expect(onlyClassInYear(["9T"], 10)).toBeUndefined();
    expect(onlyClassInYear(["10T"], 110)).toBeUndefined();
    expect(onlyClassInYear(["10T"], undefined)).toBeUndefined();
  });
});
