import { describe, expect, it } from "vitest";
import { cardFacts, compareVersions, detailText, modelReady, newestStandard } from "./details";
import type { DetailField, Library, Resource } from "./model";

const fields: DetailField[] = [
  { key: "made", label: "Made", audience: "everyone", kind: "date" }, // as published before 9 Dec
  { key: "stages", label: "Stages", audience: "everyone", kind: "count" },
  { key: "model", label: "Model board", audience: "everyone", kind: "ready", flag: true },
  { key: "newStep", label: "New step", audience: "everyone", kind: "yesno" },
  { key: "standard", label: "Booklet standard", audience: "editors", kind: "text" },
  { key: "misconceptions", label: "Misconception notes", audience: "editors", kind: "count", flag: true },
];
const lesson = (id: string, details?: Resource["details"]): Resource => ({ id, year: 9, unit: "A7", lesson: "A7.03", version: "Main", title: "Gradient", type: "lesson-booklet", status: "waiting", updated: "2026-12-06", files: [], history: [], number: 6, details });
const list = (...resources: Resource[]): Library => ({ schema: "mathsdock-library-served/2", published: "2026-12-09", years: [{ year: 9, sections: [] }], resources, detailFields: fields });

describe("lesson details", () => {
  it("words each kind of value, and marks what is missing", () => {
    expect(detailText(fields[2], 3)).toEqual({ key: "model", label: "Model board", text: "Ready (3 skills)", missing: false });
    expect(detailText(fields[2], 1).text).toBe("Ready (1 skill)");
    expect(detailText(fields[2], 0)).toMatchObject({ text: "Not yet", missing: true });
    // A New step is optional (N38), so No is plain; a missing Model board or misconception note is amber.
    expect(detailText(fields[3], false)).toMatchObject({ text: "No", missing: false });
    expect(detailText(fields[1], 2)).toMatchObject({ text: "2", missing: false });
    expect(detailText(fields[1], 0)).toMatchObject({ text: "None", missing: false });
    expect(detailText(fields[5], 0)).toMatchObject({ text: "None", missing: true });
    expect(detailText(fields[0], "2026-11-22").text).toBe("22 Nov");
    // Nothing is guessed: a lesson built before a detail was recorded says so.
    expect(detailText(fields[4], undefined)).toMatchObject({ text: "Not recorded", missing: false, unknown: true });
  });

  it("marks a standard older than the newest in the list", () => {
    expect(compareVersions("0.4.9", "0.4.11")).toBeLessThan(0);
    const l = list(lesson("a", { standard: "0.4.9" }), lesson("b", { standard: "0.4.11" }), lesson("c"));
    expect(newestStandard(l)).toBe("0.4.11");
    expect(detailText(fields[4], "0.4.9", "0.4.11").missing).toBe(true);
    expect(detailText(fields[4], "0.4.11", "0.4.11").missing).toBe(false);
  });

  it("gives staff the everyone details only and editors the Build part too", () => {
    const r = lesson("a", { made: "2026-11-22", stages: 2, model: 3, newStep: false, standard: "0.4.11", misconceptions: 2 });
    const staff = cardFacts(list(r), r, false);
    expect(staff.facts.map((f) => f.label)).toEqual(["First version", "This version (v6)", "Stages", "Model board", "New step"]);
    expect(staff.facts.slice(0, 2).map((f) => f.text)).toEqual(["22 Nov", "6 Dec"]);
    expect(staff.build).toEqual([]);
    expect(cardFacts(list(r), r, true).build.map((f) => `${f.label}: ${f.text}`)).toEqual(["Booklet standard: 0.4.11", "Misconception notes: 2"]);
    expect(modelReady(r)).toBe(true);
    expect(modelReady(lesson("b", { model: 0 }))).toBe(false);
  });
});
