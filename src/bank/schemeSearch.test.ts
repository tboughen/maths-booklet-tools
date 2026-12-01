import { describe, expect, it } from "vitest";
import { filterQuestions, matchingParts, emptyRoute, readRoute, routeQuery, type BankCatalogue, type BankListQuestion } from "./model";
import { mightBeSchemeCode, normalizeSchemeCode, rankSuggestions, windowBounds, withinWindow, withSchemeCodes } from "./schemeSearch";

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
  parts: {"q1#1a": {on: ["A7.03"], readyAfter: "A7.03"}, "q1#1b": {on: ["A8.02+H"], readyAfter: "A8.02"}, "q2#2": {on: ["A7.01", "A9.99"], readyAfter: "A7.01"}, "q3#3": {on: ["A7.01"], readyAfter: "A7.01"}},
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

describe("From and Up to", () => {
  const searched = withSchemeCodes(catalogue, tags);
  const window = (from?: string, upTo?: string) => withinWindow(searched, tags, windowBounds(tags, {from, upTo}));
  it("keeps only the parts ready by Up to, so a question shows just those parts", () => {
    const upTo = window(undefined, "A7.03");
    expect(upTo.questions.map(q => [q.id, q.parts.map(p => p.label)])).toEqual([["q1", ["1a"]], ["q2", ["2"]], ["q3", ["3"]]]);
    expect(upTo.questions[0].codes).toEqual(["U315", "A7.03", "A7"]);
    expect(filterQuestions(window(undefined, "A7.01"), {...emptyRoute, code: "A7"}).map(q => q.id)).toEqual(["q2"]);
    // A unit as Up to runs to its last objective; as From, from its first.
    expect(window(undefined, "A8").questions[0].parts.map(p => p.label)).toEqual(["1a", "1b"]);
    expect(window("A7.03").questions.map(q => q.id)).toEqual(["q1"]);
    expect(window("A8", "A8").questions.map(q => [q.id, q.parts.map(p => p.label)])).toEqual([["q1", ["1b"]]]);
  });
  it("places a part whose practised codes are all retired by its readyAfter", () => {
    const retired = {...tags, parts: {...tags.parts, "q2#2": {on: ["GM7.06"], readyAfter: "A7.03"}}};
    expect(withinWindow(searched, retired, windowBounds(retired, {from: "A7.03"})).questions.map(q => q.id)).toEqual(["q1", "q2"]);
  });
  it("names a code that is not in the scheme, or a From after Up to, and then does not filter", () => {
    expect(windowBounds(tags, {upTo: "A7.99"}).errors).toEqual({upTo: "A7.99 is not in the scheme."});
    const backwards = windowBounds(tags, {from: "A8.02", upTo: "A7.01"});
    expect(backwards.errors).toEqual({from: "A8.02 comes after A7.01 in the teaching order."});
    expect(withinWindow(searched, tags, backwards)).toBe(searched);
  });
  it("keeps the window in the address, written as the scheme writes it", () => {
    const route = readRoute("?code=A7&from=a5.1&upto=A7.03&tier=F");
    expect([route.from, route.upTo]).toEqual(["A5.01", "A7.03"]);
    expect(routeQuery(route)).toBe("?code=A7&tier=F&from=A5.01&upto=A7.03");
    expect(readRoute("?upto=nonsense").upTo).toBeUndefined();
    expect(readRoute("?paper=1MA1_NOV_2023_2H&upto=A7.03").upTo).toBeUndefined();
  });
});
