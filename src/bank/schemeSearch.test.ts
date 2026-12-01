import { describe, expect, it } from "vitest";
import { filterQuestions, matchingParts, emptyRoute, type BankCatalogue, type BankListQuestion } from "./model";
import { mightBeSchemeCode, normalizeSchemeCode, rankSuggestions, withSchemeCodes } from "./schemeSearch";

const part = (label: string, codes: string[]) => ({label, marks: 1, codes, sourceCodes: codes, mappingStatus: "", notes: []});
const question = (id: string, parts: ReturnType<typeof part>[], extra: Partial<BankListQuestion> = {}): BankListQuestion => ({
  id, source: id, set: "June 2024", paperId: "P", number: 1, order: 0, tier: "F", calculator: false, collection: "past", marks: parts.length,
  codes: [...new Set(parts.flatMap(p => p.codes))], parts, description: "", scaleSensitive: false, review: "reviewed", revision: "r", ...extra,
});
const catalogue = {
  schemaVersion: 1, version: "v", title: "", reviewedAt: "", pilotCodes: [], aliases: {}, scope: {sets: 1, papers: 1, sourceQuestions: 3, publishedQuestions: 3},
  topics: [{code: "U315", title: "Gradient of a line", strand: "Algebra", bankCount: 3, pilotCount: 3}],
  questions: [
    question("q1", [part("1a", ["U315"]), part("1b", ["U315"])]),
    question("q2", [part("2", ["U315"])], {equivalentId: "q3"}),
    question("q3", [part("3", ["U315"])], {equivalentId: "q2"}),
  ],
} as unknown as BankCatalogue<BankListQuestion>;
const tags = {
  kind: "question-scheme-tags" as const,
  objectives: {"A7.01": {year: 9, term: 1, text: "Plot straight line graphs"}, "A7.03": {year: 9, term: 1, text: "Find the gradient of a line"}, "A8.02": {year: 9, term: 1, text: "Substitute"}},
  parts: {"q1#1a": {on: ["A7.03"], readyAfter: "A7.03"}, "q1#1b": {on: ["A8.02+H"], readyAfter: "A8.02"}, "q2#2": {on: ["A7.01", "A9.99"]}, "q3#3": {on: ["A7.01"]}},
};

describe("search by scheme code", () => {
  const searched = withSchemeCodes(catalogue, tags, {A7: "Straight line graphs"});
  it("adds unit and objective codes to the tagged parts and their questions, keeping the Sparx codes", () => {
    const q1 = searched.questions[0];
    expect(q1.parts.map(p => p.codes)).toEqual([["U315", "A7.03", "A7"], ["U315", "A8.02", "A8"]]);
    expect(q1.codes).toEqual(["U315", "A7.03", "A7", "A8.02", "A8"]);
    // A code the objectives table does not hold is never added.
    expect(searched.questions[1].codes).toEqual(["U315", "A7.01", "A7"]);
    expect(catalogue.questions[0].codes).toEqual(["U315"]);
  });
  it("opens a unit or an objective like a topic, with only its matching parts", () => {
    expect(filterQuestions(searched, {...emptyRoute, code: "A7"}).map(q => q.id)).toEqual(["q1", "q2"]);
    expect(filterQuestions(searched, {...emptyRoute, code: "A7.03"}).map(q => q.id)).toEqual(["q1"]);
    expect(matchingParts(searched.questions[0], "A7").labels).toEqual(["1a"]);
  });
  it("lists a topic for each scheme code with a question, counting crossover twins once, in scheme order", () => {
    const scheme = searched.topics.filter(t => t.strand === "School scheme");
    expect(scheme.map(t => [t.code, t.title, t.availableCount])).toEqual([["A7", "Straight line graphs", 2], ["A7.01", "Plot straight line graphs", 1], ["A7.03", "Find the gradient of a line", 1], ["A8", "Unit A8", 1], ["A8.02", "Substitute", 1]]);
    expect(withSchemeCodes(searched, tags).topics.length).toBe(searched.topics.length);
  });
  it("puts a typed scheme code's unit and objectives first", () => {
    expect(rankSuggestions(searched.topics, "a7").map(t => t.code)).toEqual(["A7", "A7.01", "A7.03"]);
    expect(rankSuggestions(searched.topics, "gradient").map(t => t.code)).toEqual(["U315", "A7.03"]);
    expect(["a7.3", "A7.03", "np 17", "GM13.12"].map(normalizeSchemeCode)).toEqual(["A7.03", "A7.03", "NP17", "GM13.12"]);
    expect([mightBeSchemeCode("A7"), mightBeSchemeCode("np 17"), mightBeSchemeCode("U315"), mightBeSchemeCode("angles")]).toEqual([true, true, false, false]);
  });
});
