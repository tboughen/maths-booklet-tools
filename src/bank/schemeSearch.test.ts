import { describe, expect, it } from "vitest";
import { filterQuestions, matchingParts, emptyRoute, readRoute, routeQuery, type BankCatalogue, type BankListQuestion } from "./model";
import { mightBeSchemeCode, normalizeSchemeCode, rankSuggestions, schemePaperCatalogue, schemeUnits, unitSummary, withinUnits, withSchemeCodes } from "./schemeSearch";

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

describe("terms and units", () => {
  const searched = withSchemeCodes(catalogue, tags);
  const units = schemeUnits(tags, {A7: "Straight line graphs"});
  const pick = (codes: string[], any = false) => withinUnits(searched, tags, units, new Set(codes), any);
  it("lists the units in teaching order with their year, term and last objective", () => {
    expect(units).toEqual([{code: "A7", title: "Straight line graphs", year: 9, term: 1, last: 1}, {code: "A8", title: "Unit A8", year: 9, term: 1, last: 2}]);
  });
  it("keeps only parts on the chosen units that need nothing taught later, so a question shows just those parts", () => {
    expect(pick(["A7"]).questions.map(q => [q.id, q.parts.map(p => p.label)])).toEqual([["q1", ["1a"]], ["q2", ["2"]], ["q3", ["3"]]]);
    expect(pick(["A8"]).questions.map(q => [q.id, q.parts.map(p => p.label)])).toEqual([["q1", ["1b"]]]);
    expect(pick(["A7"]).questions[0].codes).toEqual(["U315", "A7.03", "A7"]);
    expect(pick([])).toBe(searched);
  });
  it("leaves out a part needing a later unit unless every part is asked for", () => {
    const later = {...tags, parts: {...tags.parts, "q2#2": {on: ["A7.01"], readyAfter: "A8.02"}}};
    expect(withinUnits(searched, later, units, new Set(["A7"])).questions.map(q => q.id)).toEqual(["q1", "q3"]);
    expect(withinUnits(searched, later, units, new Set(["A7"]), true).questions.map(q => q.id)).toEqual(["q1", "q2", "q3"]);
  });
  it("places a part whose practised codes are all retired by its readyAfter's unit", () => {
    const retired = {...tags, parts: {...tags.parts, "q2#2": {on: ["GM7.06"], readyAfter: "A8.02"}}};
    expect(withinUnits(searched, retired, units, new Set(["A8"])).questions.map(q => q.id)).toEqual(["q1", "q2"]);
  });
  it("keeps only the kept parts' typical grades", () => {
    const grades = [{label: "1a", marks: 1, typical: {tier: "F"}}, {label: "1b", marks: 1, typical: {tier: "H"}}] as unknown as BankListQuestion["typicalGrades"];
    const graded = {...searched, questions: searched.questions.map(q => q.id === "q1" ? {...q, typicalGrades: grades} : q)};
    expect(withinUnits(graded, tags, units, new Set(["A7"])).questions[0].typicalGrades?.map(g => g.label)).toEqual(["1a"]);
  });
  it("keeps only the kept parts' assessment objectives", () => {
    const aos = [{label: "1a", marks: 1, ao: 1, borrowed: false}, {label: "1b", marks: 1, ao: 3, borrowed: false}] as unknown as BankListQuestion["aos"];
    const marked = {...searched, questions: searched.questions.map(q => q.id === "q1" ? {...q, aos} : q)};
    expect(withinUnits(marked, tags, units, new Set(["A7"])).questions[0].aos?.map(a => a.label)).toEqual(["1a"]);
  });
  it("shows a part with no readyAfter only when every part is asked for", () => {
    const unready = {...tags, parts: {...tags.parts, "q2#2": {on: ["A7.01"]}}};
    expect(withinUnits(searched, unready, units, new Set(["A7"])).questions.map(q => q.id)).toEqual(["q1", "q3"]);
    expect(withinUnits(searched, unready, units, new Set(["A7"]), true).questions.map(q => q.id)).toEqual(["q1", "q2", "q3"]);
  });
  it("sums up the choice by year and term", () => {
    expect(unitSummary(units, new Set(["A7", "A8"]))).toBe("Y9 all · 2 units");
    expect(unitSummary(units, new Set(["A8"]))).toBe("Y9 autumn (part) · 1 unit");
    expect(unitSummary(units, new Set())).toBe("");
  });
  it("keeps the units in the address", () => {
    const route = readRoute("?code=A7&units=np10,GM03,GM3,A7.03,nonsense&taught=any&tier=F");
    expect([route.units, route.anyTaught]).toEqual([["NP10", "GM3"], true]);
    expect(routeQuery(route)).toBe("?code=A7&tier=F&units=NP10,GM3&taught=any");
    expect(readRoute("?taught=any").anyTaught).toBeUndefined();
    expect(readRoute("?paper=1MA1_NOV_2023_2H&units=A7").units).toBeUndefined();
  });
});

describe("paper builder catalogue", () => {
  const searched = withSchemeCodes(catalogue, tags);
  const units = schemeUnits(tags, {A7: "Straight line graphs"});
  it("keeps only scheme codes and lists every unit and objective in teaching order, those without questions too", () => {
    const paper = schemePaperCatalogue(searched, tags, units);
    expect(paper.questions[0].parts.map(p => p.codes)).toEqual([["A7.03", "A7"], ["A8.02", "A8"]]);
    expect(paper.questions[0].codes).toEqual(["A7.03", "A7", "A8.02", "A8"]);
    expect(paper.topics.map(t => [t.code, t.title])).toEqual([["A7", "Straight line graphs"], ["A7.01", "Plot straight line graphs"], ["A7.03", "Find the gradient of a line"], ["A8", "Unit A8"], ["A8.02", "Substitute"]]);
    expect(paper.aliases).toEqual({});
  });
  it("with units chosen, keeps every question but matches codes only on parts inside the window", () => {
    const later = {...tags, parts: {...tags.parts, "q2#2": {on: ["A7.01"], readyAfter: "A8.02"}}};
    const paper = schemePaperCatalogue(withSchemeCodes(catalogue, later), later, units, new Set(["A7"]));
    expect(paper.questions.map(q => [q.id, q.codes])).toEqual([["q1", ["A7.03", "A7"]], ["q2", []], ["q3", ["A7.01", "A7"]]]);
    expect(paper.topics.map(t => t.code)).toEqual(["A7", "A7.01", "A7.03"]);
    // A ticked code outside the chosen units stays listed, so it can be unticked.
    expect(schemePaperCatalogue(withSchemeCodes(catalogue, later), later, units, new Set(["A7"]), false, ["A8.02"]).topics.map(t => t.code)).toEqual(["A7", "A7.01", "A7.03", "A8", "A8.02"]);
    expect(schemePaperCatalogue(withSchemeCodes(catalogue, later), later, units, new Set(["A7"]), true).questions[1].codes).toEqual(["A7.01", "A7"]);
  });
});
