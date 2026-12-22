// @vitest-environment node
// A level Maths in the Question bank (Tim, 22 Dec 2026): its own split catalogue under bank/post16/alevel-maths/,
// never mixed with the GCSE one, loaded and filtered with the same code.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cataloguePaths, splitCatalogue, catalogueFolder } from "../../bankCatalogueSplit";
import { post16CatalogueSource } from "../../bankData";
import { checkQualification, post16Qualifications } from "../../scripts/cloudflare/release";
import { createDetailLoader, fetchCatalogueIndex, StaffOnlyError } from "./catalogueLoader";
import { bankPapers, filterQuestions, matchPapers, paperName, readRoute, routeQuery, verifyCatalogue, verifyCatalogueIndex } from "./model";
import { withPerformance } from "./performance";
import { servedParts } from "./cuts";

const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const gcseSource = readFileSync("public/bank/assets/data/catalogue.json", "utf8");
const alevelSource = readFileSync(`public/${post16CatalogueSource("alevel-maths")}`, "utf8");
const gcseSplit = splitCatalogue(JSON.parse(gcseSource), sha256);
const alevelSplit = splitCatalogue(JSON.parse(alevelSource), sha256, catalogueFolder("alevel-maths"));
const alevel = verifyCatalogueIndex(JSON.parse(alevelSplit.index), "alevel-maths");
const served = new Map([[cataloguePaths("alevel-maths").index, alevelSplit.index], ...alevelSplit.files.map(f => [f.path, f.json] as [string, string])]);
const fetches: string[] = [];
function serve(status?: number) {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const path = url.replace(/^\//, "");
    fetches.push(path);
    if (status) return new Response("refused", {status});
    const body = served.get(path);
    return body ? new Response(body) : new Response("", {status: 404});
  }));
}
afterEach(() => { vi.unstubAllGlobals(); fetches.length = 0; });

describe("A level Maths catalogue", () => {
  it("is found in the bank's data folder by its folder name alone", () => {
    expect(post16Qualifications("public")).toContain("alevel-maths");
  });

  it("loads 509 questions, 1314 parts and 52 papers from its own index", async () => {
    serve();
    const index = await fetchCatalogueIndex("alevel-maths");
    expect(fetches).toEqual(["bank/post16/alevel-maths/catalogue-index.json"]);
    expect(index.qualification).toBe("alevel-maths");
    expect(index.questions).toHaveLength(509);
    expect(index.questions.reduce((n, q) => n + q.parts.length, 0)).toBe(1314);
    expect(Object.keys(index.papers)).toHaveLength(52);
    expect(bankPapers(index)).toHaveLength(52);
    expect(Object.values(index.papers).every(path => path.startsWith("bank/post16/alevel-maths/catalogue-papers/"))).toBe(true);
    expect(new Set(index.questions.map(q => q.tier))).toEqual(new Set(["A", "AS"]));
  });

  it("says A level questions are for school staff only when the site refuses the index", async () => {
    for (const status of [401, 403]) {
      serve(status);
      await expect(fetchCatalogueIndex("alevel-maths")).rejects.toBeInstanceOf(StaffOnlyError);
      await expect(fetchCatalogueIndex("alevel-maths")).rejects.toThrow("A level questions are for school staff only.");
    }
    serve(403);
    await expect(fetchCatalogueIndex()).rejects.toThrow("Could not load the catalogue.");
  });

  it("opens a question's views, part cuts and mark scheme from its own paper file only", async () => {
    serve();
    const loader = createDetailLoader(alevel);
    const question = alevel.questions.find(q => q.id === "8MA0_JUN_2018_01_Q2")!;
    const [full] = await loader.load([question]);
    expect(fetches).toHaveLength(1);
    expect(fetches[0]).toMatch(/^bank\/post16\/alevel-maths\/catalogue-papers\/8MA0_JUN_2018_01\.[a-f0-9]{16}\.json$/);
    expect(full.questionViews.length).toBeGreaterThan(0);
    expect(full.schemeViews.length).toBeGreaterThan(0);
    expect(full.schemePdf).toMatch(/^bank\/assets\/post16-2026-12\//);
    expect(full.cuts?.map(c => c.label)).toEqual(["(i)", "(ii)"]);
    expect(servedParts(full, ["2ii"])?.cuts.map(c => c.cut.id)).toContain("ii");
    // An index that pointed at another qualification's (or GCSE's) paper file would not be followed.
    const crossed = {...alevel, papers: {...alevel.papers, "8MA0_JUN_2018_01": gcseSplit.files[0].path}};
    await expect(createDetailLoader(crossed).load([question])).rejects.toThrow("This question could not be loaded.");
  });

  it("names, matches and filters its papers by series, paper title and level", () => {
    const papers = bankPapers(alevel);
    const stats = papers.find(p => p.id === "9MA0_JUN_2023_31")!;
    expect(stats).toMatchObject({set: "June 2023", paper: "3", tier: "A", post16: true, title: "A level Paper 3: Statistics"});
    expect(paperName(stats)).toBe("June 2023 A level Paper 3: Statistics");
    expect(papers[0].set).toBe("June 2025");
    expect(matchPapers(papers, "June 2023 A level paper 3").map(p => p.id)).toEqual(["9MA0_JUN_2023_31", "9MA0_JUN_2023_32"]);
    expect(matchPapers(papers, "June 2023 statistics").map(p => p.id)).toEqual(["9MA0_JUN_2023_31", "8MA0_JUN_2023_21"]);
    expect(matchPapers(papers, "oct 2021 AS paper 1").map(p => p.id)).toEqual(["8MA0_OCT_2021_01"]);
    const as = filterQuestions(alevel, readRoute("?qual=alevel-maths&tier=AS", alevel));
    expect(as.length).toBeGreaterThan(0);
    expect(as.every(q => q.tier === "AS" && q.level === "AS")).toBe(true);
    expect(filterQuestions(alevel, readRoute("?qual=alevel-maths&tier=A", alevel)).length + as.length).toBe(509);
    const topic = filterQuestions(alevel, readRoute("?qual=alevel-maths&code=P7.3", alevel));
    expect(topic.length).toBe(alevel.topics.find(t => t.code === "P7.3")?.availableCount);
    // No Pearson data exists for A level, so performance enrichment leaves every question without a score.
    expect(withPerformance(alevel).questions.every(q => q.performance === undefined)).toBe(true);
  });

  it("keeps a lower-case topic code (P1.1a) through a shared link and a reload, and still opens an old P1.1A link", () => {
    expect(alevel.topics.some(t => t.code === "P1.1a")).toBe(true);
    const opened = readRoute("?qual=alevel-maths&code=P1.1a", alevel);
    expect(opened.code).toBe("P1.1a");
    const link = routeQuery(opened);
    expect(link).toBe("?qual=alevel-maths&code=P1.1a");
    // Reload: the page first reads the address without a catalogue, then again once the catalogue has loaded.
    expect(readRoute(link).code).toBe("P1.1a");
    expect(readRoute(link, alevel)).toEqual(opened);
    expect(filterQuestions(alevel, opened).length).toBe(alevel.topics.find(t => t.code === "P1.1a")?.availableCount);
    // Links made before codes kept their case said P1.1A (and any case is matched).
    expect(readRoute("?qual=alevel-maths&code=P1.1A", alevel).code).toBe("P1.1a");
    expect(readRoute("?qual=alevel-maths&code=p1.1a", alevel).code).toBe("P1.1a");
    // GCSE codes are still written in capitals.
    expect(routeQuery(readRoute("?code=n1.1"))).toBe("?code=N1.1");
  });

  it("numbers Further Maths option papers (Paper 3A, 4B) after the plain paper", () => {
    const base = alevel.questions.find(q => q.paperId === "9MA0_JUN_2023_31")!;
    const paper = (id: string, title: string) => ({...base, id: `${id}_Q1`, paperId: id, paperTitle: title, set: "June 2024"});
    const papers = bankPapers({...alevel, questions: [paper("9FM0_JUN_2024_3B", "A level Paper 3B: Further Statistics 1"), paper("9FM0_JUN_2024_3A", "A level Paper 3A: Further Pure Mathematics 1"), paper("9FM0_JUN_2024_03", "A level Paper 3: Core"), paper("9FM0_JUN_2024_4B", "A level Paper 4B: Further Mechanics 1")]});
    expect(papers.map(p => p.paper)).toEqual(["3", "3A", "3B", "4B"]);
    expect(papers.every(p => typeof p.paper === "string")).toBe(true);
  });

  it("is checked as its own qualification and never accepted as GCSE, or GCSE as it", () => {
    expect(verifyCatalogue(JSON.parse(alevelSource), "alevel-maths").questions).toHaveLength(509);
    expect(() => verifyCatalogueIndex(JSON.parse(alevelSplit.index))).toThrow(/another qualification/);
    expect(() => verifyCatalogueIndex(JSON.parse(alevelSplit.index), "alevel-further")).toThrow(/another qualification/);
    expect(() => verifyCatalogueIndex(JSON.parse(gcseSplit.index), "alevel-maths")).toThrow(/another qualification/);
    // A GCSE catalogue with one A level question slipped in fails, in the browser and in the release.
    const mixed = JSON.parse(gcseSource);
    mixed.questions.push(JSON.parse(alevelSource).questions[0]);
    expect(() => checkQualification(mixed)).toThrow(/another qualification \(8MA0_JUN_2018_01_Q1\)/);
    const gcseIndex = JSON.parse(gcseSplit.index);
    gcseIndex.questions[0] = {...gcseIndex.questions[0], qualification: "alevel-maths"};
    expect(() => verifyCatalogueIndex(gcseIndex)).toThrow();
    const strayTier = JSON.parse(alevelSource);
    strayTier.questions[0].tier = "H";
    expect(() => verifyCatalogue(strayTier, "alevel-maths")).toThrow();
  });
});

describe("GCSE catalogue with post-16 qualifications beside it", () => {
  it("is unchanged: 5245 questions, none from A level", () => {
    const gcse = verifyCatalogueIndex(JSON.parse(gcseSplit.index));
    expect(gcse.questions).toHaveLength(5245);
    expect(gcse.questions.some(q => /^[89]MA0_/.test(q.id) || q.qualification !== undefined || q.tier === "A" || q.tier === "AS")).toBe(false);
    expect(Object.values(gcse.papers).every(path => path.startsWith("bank/catalogue-papers/"))).toBe(true);
    expect(() => checkQualification(JSON.parse(gcseSource))).not.toThrow();
  });
});
