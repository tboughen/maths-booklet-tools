// The qualification registry (qualifications.ts) and the qualification in a Question bank address (model.ts).
import { afterEach, describe, expect, it, vi } from "vitest";
import { catalogueFolder, cataloguePaths, paperDetailPath, QUALIFICATIONS_PATH } from "../../bankCatalogueSplit";
import { emptyRoute, levelLabel, readQualification, readRoute, routeQuery, tierLabel } from "./model";
import { GCSE, gcseQualification, loadQualifications, parseQualifications, post16Qualification, qualificationFor, sourceLabel, STAFF_ONLY_MESSAGE } from "./qualifications";
import { paperStorageKey, PAPER_STORAGE_KEY } from "./paper-storage";

afterEach(() => vi.unstubAllGlobals());

describe("qualification registry", () => {
  it("keeps GCSE at its old addresses, open to every teacher who may see the papers", () => {
    expect(gcseQualification).toMatchObject({id: GCSE, label: "GCSE", staffOnly: false, gcse: true});
    expect(gcseQualification.paths).toEqual({catalogue: "bank/catalogue.json", index: "bank/catalogue-index.json", papers: "bank/catalogue-papers/"});
    expect(qualificationFor(undefined)).toBe(gcseQualification);
    expect(qualificationFor("gcse")).toBe(gcseQualification);
  });

  it("gives each post-16 qualification its own staff-only folder and a plain label", () => {
    const maths = post16Qualification("alevel-maths");
    expect(maths).toMatchObject({id: "alevel-maths", label: "A level Maths", staffOnly: true, gcse: false});
    expect(maths.paths).toEqual({catalogue: "bank/post16/alevel-maths/catalogue.json", index: "bank/post16/alevel-maths/catalogue-index.json", papers: "bank/post16/alevel-maths/catalogue-papers/"});
    // Further Maths needs no code: its label is known, and a new one takes the label the build lists.
    expect(qualificationFor("alevel-further")).toMatchObject({label: "A level Further Maths", staffOnly: true, paths: {index: "bank/post16/alevel-further/catalogue-index.json"}});
    expect(post16Qualification("core-maths", "Core Maths").label).toBe("Core Maths");
    expect(STAFF_ONLY_MESSAGE).toBe("A level questions are for school staff only.");
  });

  it("names the exam board and subject on exported images for each qualification and level", () => {
    expect(sourceLabel(gcseQualification, "H")).toBe("Edexcel GCSE Mathematics");
    expect(sourceLabel(post16Qualification("alevel-maths"), "A")).toBe("Edexcel A level Mathematics");
    expect(sourceLabel(post16Qualification("alevel-maths"), "AS")).toBe("Edexcel AS Mathematics");
    expect(sourceLabel(post16Qualification("alevel-further"), "AS")).toBe("Edexcel AS Further Mathematics");
    expect(sourceLabel(post16Qualification("core-maths", "Core Maths"), "A")).toBe("Edexcel Core Maths");
  });

  it("reads the build's list, GCSE first, leaving out anything it cannot trust", () => {
    const list = parseQualifications({schemaVersion: 1, qualifications: [
      {id: "alevel-maths", label: "A level Maths", questions: 509}, {id: "alevel-further"}, {id: "../secret"}, {id: "gcse"}, {id: "alevel-maths"}, null,
    ]});
    expect(list.map(q => [q.id, q.label, q.questions])).toEqual([["gcse", "GCSE", undefined], ["alevel-maths", "A level Maths", 509], ["alevel-further", "A level Further Maths", undefined]]);
    expect(parseQualifications({schemaVersion: 2, qualifications: []})).toEqual([gcseQualification]);
    expect(parseQualifications(null)).toEqual([gcseQualification]);
    expect(qualificationFor("alevel-maths", list).questions).toBe(509);
  });

  it("offers GCSE only when the site refuses the list (a guest) or it cannot be reached", async () => {
    const seen: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { seen.push(url); return new Response("This part of MathsDock is for school staff only.", {status: 403}); }));
    expect(await loadQualifications()).toEqual([gcseQualification]);
    expect(seen).toEqual([`/${QUALIFICATIONS_PATH}`]);
    vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("offline"); }));
    expect(await loadQualifications()).toEqual([gcseQualification]);
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({schemaVersion: 1, qualifications: [{id: "alevel-maths", label: "A level Maths", questions: 509}]})));
    expect((await loadQualifications()).map(q => q.label)).toEqual(["GCSE", "A level Maths"]);
  });

  it("refuses a folder or paper file outside the qualification's own folder", () => {
    expect(() => catalogueFolder("../x")).toThrow();
    expect(() => cataloguePaths("A-Level")).toThrow();
    const gcsePaper = "bank/catalogue-papers/1MA1_NOV_2023_2H.0123456789abcdef.json";
    const alevelPaper = "bank/post16/alevel-maths/catalogue-papers/9MA0_JUN_2023_31.0123456789abcdef.json";
    expect(paperDetailPath(gcsePaper)).toBe(true);
    expect(paperDetailPath(alevelPaper)).toBe(false);
    expect(paperDetailPath(alevelPaper, catalogueFolder("alevel-maths"))).toBe(true);
    expect(paperDetailPath(gcsePaper, catalogueFolder("alevel-maths"))).toBe(false);
    expect(paperDetailPath(alevelPaper, catalogueFolder("alevel-further"))).toBe(false);
    expect(paperDetailPath("bank/post16/alevel-maths/catalogue-papers/../x.0123456789abcdef.json", catalogueFolder("alevel-maths"))).toBe(false);
  });

  it("keeps a separate paper on this device for each qualification", () => {
    expect(paperStorageKey()).toBe(PAPER_STORAGE_KEY);
    expect(paperStorageKey("alevel-maths")).toBe("mathsdock:paper-draft:alevel-maths:v1");
    expect(paperStorageKey("alevel-maths")).not.toBe(paperStorageKey("alevel-further"));
  });

  it("names the post-16 tiers", () => {
    expect(tierLabel("A")).toBe("A level");
    expect(tierLabel("AS")).toBe("AS");
    expect(levelLabel({tier: "AS", collection: "past"})).toBe("AS");
    expect(levelLabel({tier: "A", collection: "past"})).toBe("A level");
    expect(levelLabel({tier: "H", collection: "past"})).toBe("Higher");
    expect(levelLabel({tier: "F", collection: "elc"})).toBe("ELC");
  });
});

describe("qualification in the Question bank address", () => {
  it("leaves every GCSE address as it was", () => {
    for (const search of ["", "?code=U1&tier=H", "?paper=1MA1_NOV_2023_2H&question=1MA1_NOV_2023_2H_Q1", "?bankView=topics", "?qual=gcse&code=U1"]) {
      const route = readRoute(search);
      expect(route.qualification).toBeUndefined();
      expect("qualification" in route).toBe(false);
    }
    expect(routeQuery(readRoute("?code=U1&tier=H&calc=no"))).toBe("?code=U1&tier=H&calc=no");
    expect(readQualification("?qual=gcse")).toBeUndefined();
    expect(readQualification("?qual=Bad..Id")).toBeUndefined();
  });

  it("round-trips an A level address with its topic, level, paper and question", () => {
    // Without the catalogue an A level code keeps its case (P1.1a is a real code); the catalogue matches it later.
    expect(readRoute("?qual=alevel-maths&code=p7.3").code).toBe("p7.3");
    const topic = readRoute("?qual=alevel-maths&code=P7.3&tier=AS&question=8MA0_JUN_2023_01_Q4&view=2");
    expect(topic).toMatchObject({qualification: "alevel-maths", code: "P7.3", tier: "AS", question: "8MA0_JUN_2023_01_Q4", view: 1, bankView: "questions"});
    expect(routeQuery(topic)).toBe("?qual=alevel-maths&code=P7.3&tier=AS&question=8MA0_JUN_2023_01_Q4&view=2");
    expect(readRoute(routeQuery(topic))).toEqual(topic);
    const paper = readRoute("?qual=alevel-maths&paper=9MA0_JUN_2023_31&question=9MA0_JUN_2023_31_Q2");
    expect(paper).toMatchObject({qualification: "alevel-maths", paper: "9MA0_JUN_2023_31", question: "9MA0_JUN_2023_31_Q2"});
    expect(routeQuery(paper)).toBe("?qual=alevel-maths&paper=9MA0_JUN_2023_31&question=9MA0_JUN_2023_31_Q2");
    expect(routeQuery({...emptyRoute, qualification: "alevel-maths"})).toBe("?qual=alevel-maths");
  });

  it("drops GCSE-only filters from an A level address, and A level levels from a GCSE one", () => {
    const route = readRoute("?qual=alevel-maths&tier=H&calc=no&collection=ks2&crossover=only&revision=include&grade=4-7&ao=2&units=A7&bankView=topics");
    expect(route).toEqual({...emptyRoute, qualification: "alevel-maths"});
    expect(readRoute("?tier=AS").tier).toBe("all");
    expect(readRoute("?qual=alevel-maths&tier=A").tier).toBe("A");
  });
});
