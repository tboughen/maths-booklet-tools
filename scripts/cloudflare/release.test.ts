import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assetFile, digest, post16Qualifications, prepareRelease } from "./release";
import { verifyQualificationCatalogues, verifySchemeIndex } from "./package.mjs";
import { splitCatalogue } from "../../bankCatalogueSplit";
import { validateWorkedSolution } from "../../workedSolution";
const roots: string[] = [];
afterEach(() => {for (const root of roots.splice(0)) rmSync(root, {recursive: true, force: true});});
function fixture(path = "bank/assets/one.pdf") {
  const root = mkdtempSync(join(tmpdir(), "mathsdock-release-")); roots.push(root);
  mkdirSync(join(root, "bank/assets/data"), {recursive: true});
  writeFileSync(join(root, "bank/assets/one.pdf"), "%PDF-test");
  writeFileSync(join(root, "bank/assets/two.pdf"), "%PDF-test");
  writeFileSync(join(root, "bank/assets/view.png"), "png-test");
  const q = {id: "one", marks: 4, questionPdf: path, printPdf: "bank/assets/two.pdf", schemePdf: path,
    questionViews: [{preview: "bank/assets/view.png", width: 100}], schemeViews: []};
  writeFileSync(join(root, "bank/assets/data/catalogue.json"), JSON.stringify({version: "test", questions: [q]}));
  return root;
}
describe("Cloudflare release construction", () => {
  it("deduplicates identical bytes, retains metadata and produces deterministic immutable references", () => {
    const root = fixture();
    const first = prepareRelease(root, "commit");
    expect(first).toEqual(prepareRelease(root, "commit"));
    expect(first.manifest.assets).toHaveLength(2);
    expect(first.manifest.catalogueSha256).toBe(digest(first.catalogueJson));
    const q = JSON.parse(first.catalogueJson).questions[0];
    expect(q.id).toBe("one"); expect(q.marks).toBe(4); expect(q.questionViews[0].width).toBe(100);
    expect(q.questionPdf).toBe(q.printPdf);
    expect(q.questionPdf).toMatch(/^bank\/assets\/sha256\/[a-f0-9]{64}\.pdf$/);
  });
  it("rewrites each part and stem cut to its immutable object", () => {
    const root = fixture();
    writeFileSync(join(root, "bank/assets/part.pdf"), "%PDF-part");
    writeFileSync(join(root, "bank/assets/part.png"), "png-part");
    const catalogue = {version: "test", questions: [{id: "one", marks: 4, questionPdf: "bank/assets/one.pdf", printPdf: "bank/assets/one.pdf", schemePdf: "bank/assets/one.pdf",
      questionViews: [{preview: "bank/assets/view.png"}], schemeViews: [], cuts: [{id: "a", pdf: "bank/assets/part.pdf", views: [{preview: "bank/assets/part.png"}]}]}]};
    writeFileSync(join(root, "bank/assets/data/catalogue.json"), JSON.stringify(catalogue));
    const release = prepareRelease(root, "commit");
    const cut = JSON.parse(release.catalogueJson).questions[0].cuts[0];
    expect(cut.pdf).toBe(`bank/assets/sha256/${digest("%PDF-part")}.pdf`);
    expect(cut.views[0].preview).toBe(`bank/assets/sha256/${digest("png-part")}.png`);
    expect(release.manifest.assets.map(a => a.key)).toEqual(expect.arrayContaining([cut.pdf, cut.views[0].preview]));
  });
  it("publishes a worked solution's steps file as an immutable JSON object", () => {
    const root = fixture();
    mkdirSync(join(root, "bank/assets/worked/one"), {recursive: true});
    writeFileSync(join(root, "bank/assets/worked/one/w1.json"), '{"schemaVersion":2}');
    const workedSolution = {schemaVersion: 2, revision: "w1", basedOnQuestionRevision: "r1", data: "bank/assets/worked/one/w1.json", dataSha256: digest('{"schemaVersion":2}')};
    const catalogue = {version: "test", questions: [{id: "one", revision: "r1", marks: 4, questionPdf: "bank/assets/one.pdf", printPdf: "bank/assets/one.pdf", schemePdf: "bank/assets/one.pdf",
      questionViews: [{preview: "bank/assets/view.png"}], schemeViews: [], workedSolution}]};
    writeFileSync(join(root, "bank/assets/data/catalogue.json"), JSON.stringify(catalogue));
    const release = prepareRelease(root, "commit");
    const key = `bank/assets/sha256/${digest('{"schemaVersion":2}')}.json`;
    expect(JSON.parse(release.catalogueJson).questions[0].workedSolution).toEqual({...workedSolution, data: key});
    // The browser checks the released attachment again, so the immutable path must pass that check.
    expect(() => validateWorkedSolution(JSON.parse(release.catalogueJson).questions[0].workedSolution, "r1")).not.toThrow();
    expect(release.manifest.assets.find(a => a.key === key)).toMatchObject({contentType: "application/json", sources: ["bank/assets/worked/one/w1.json"]});
    writeFileSync(join(root, "bank/assets/worked/one/w1.json"), "not json");
    expect(() => prepareRelease(root, "commit")).toThrow();
  });
  it("changes object URLs when bytes change, without replacing the previous release", () => {
    const root = fixture();
    const first = prepareRelease(root, "commit");
    writeFileSync(join(root, "bank/assets/one.pdf"), "%PDF-changed");
    const second = prepareRelease(root, "commit");
    expect(JSON.parse(second.catalogueJson).questions[0].questionPdf).not.toBe(JSON.parse(first.catalogueJson).questions[0].questionPdf);
  });
  it("publishes the department scheme as an immutable JSON object and points the index at it", () => {
    const root = fixture();
    mkdirSync(join(root, "bank/assets/schemes"), {recursive: true});
    writeFileSync(join(root, "bank/schemes.json"), JSON.stringify({schemaVersion: 1, school: "bank/assets/schemes/school.json"}));
    writeFileSync(join(root, "bank/assets/schemes/school.json"), '{"kind":"scheme-of-work"}');
    const release = prepareRelease(root, "commit");
    const key = `bank/assets/sha256/${digest('{"kind":"scheme-of-work"}')}.json`;
    expect(JSON.parse(release.schemesJson)).toEqual({schemaVersion: 1, school: key});
    expect(release.manifest.assets.find(a => a.key === key)).toMatchObject({contentType: "application/json", sources: ["bank/assets/schemes/school.json"]});
    const site = mkdtempSync(join(tmpdir(), "mathsdock-site-")); roots.push(site);
    mkdirSync(join(site, "bank"));
    writeFileSync(join(site, "bank/schemes.json"), release.schemesJson);
    expect(() => verifySchemeIndex(site, release.manifest)).not.toThrow();
    // The upload reads each inventory object from its first source.
    for (const asset of release.manifest.assets) expect(assetFile(root, asset.sources[0])).toMatch(/\.(pdf|png|json)$/);
    expect(() => assetFile(root, "bank/assets/schemes/../../catalogue.json")).toThrow();
    expect(() => verifySchemeIndex(site, {...release.manifest, assets: release.manifest.assets.filter(a => a.key !== key)})).toThrow(/not in the inventory/);
  });
  it("leaves out a scheme the bank checkout does not have, and refuses a bad index", () => {
    const root = fixture();
    writeFileSync(join(root, "bank/schemes.json"), JSON.stringify({schemaVersion: 1, school: "bank/assets/schemes/school.json"}));
    expect(JSON.parse(prepareRelease(root, "commit").schemesJson)).toEqual({schemaVersion: 1});
    writeFileSync(join(root, "bank/schemes.json"), JSON.stringify({schemaVersion: 1, school: "bank/assets/../catalogue.json"}));
    expect(() => prepareRelease(root, "commit")).toThrow(/scheme index/);
  });
  it("releases each post-16 qualification's catalogue and assets beside GCSE, sharing identical bytes", () => {
    const root = fixture();
    const before = prepareRelease(root, "commit");
    expect(before.manifest.qualifications).toEqual([]);
    expect(before.post16).toEqual([]);
    mkdirSync(join(root, "bank/assets/data/post16/alevel-maths"), {recursive: true});
    mkdirSync(join(root, "bank/assets/post16-2026-12/A1"), {recursive: true});
    writeFileSync(join(root, "bank/assets/post16-2026-12/A1/question.pdf"), "%PDF-alevel");
    writeFileSync(join(root, "bank/assets/post16-2026-12/A1/question-1.png"), "png-alevel");
    const question = {id: "A1", paperId: "P1", qualification: "alevel-maths", tier: "AS", marks: 3, questionPdf: "bank/assets/post16-2026-12/A1/question.pdf", printPdf: "bank/assets/post16-2026-12/A1/question.pdf",
      schemePdf: "bank/assets/two.pdf", questionViews: [{preview: "bank/assets/post16-2026-12/A1/question-1.png"}], schemeViews: []};
    writeFileSync(join(root, "bank/assets/data/post16/alevel-maths/catalogue.json"), JSON.stringify({version: "a1", qualification: "alevel-maths", questions: [question]}));
    // A folder with no catalogue is not a qualification yet.
    mkdirSync(join(root, "bank/assets/data/post16/alevel-further"), {recursive: true});
    expect(post16Qualifications(root)).toEqual(["alevel-maths"]);
    const release = prepareRelease(root, "commit");
    // GCSE is released exactly as before.
    expect(release.catalogueJson).toBe(before.catalogueJson);
    expect(release.manifest.catalogueSha256).toBe(before.manifest.catalogueSha256);
    expect(release.post16.map(q => q.id)).toEqual(["alevel-maths"]);
    const released = JSON.parse(release.post16[0].catalogueJson);
    expect(released.questions[0].questionPdf).toBe(`bank/assets/sha256/${digest("%PDF-alevel")}.pdf`);
    expect(released.questions[0].schemePdf).toBe(JSON.parse(release.catalogueJson).questions[0].printPdf);
    expect(release.manifest.qualifications).toEqual([{id: "alevel-maths", sourceCatalogueSha256: digest(JSON.stringify({version: "a1", qualification: "alevel-maths", questions: [question]})), catalogueSha256: digest(release.post16[0].catalogueJson)}]);
    expect(release.manifest.assets.map(a => a.key)).toEqual(expect.arrayContaining([released.questions[0].questionPdf, released.questions[0].questionViews[0].preview]));
    expect(release.manifest.assets).toHaveLength(before.manifest.assets.length + 2);
    // The packaged site must hold exactly that catalogue, its split and the list naming it.
    const site = mkdtempSync(join(tmpdir(), "mathsdock-site-")); roots.push(site);
    const folder = "bank/post16/alevel-maths/";
    const split = splitCatalogue(released, text => digest(text), folder);
    mkdirSync(join(site, folder, "catalogue-papers"), {recursive: true});
    writeFileSync(join(site, `${folder}catalogue.json`), release.post16[0].catalogueJson);
    writeFileSync(join(site, `${folder}catalogue-index.json`), split.index);
    for (const file of split.files) writeFileSync(join(site, file.path), file.json);
    expect(() => verifyQualificationCatalogues(site, release.manifest)).toThrow(/qualification list/);
    writeFileSync(join(site, "bank/post16/qualifications.json"), JSON.stringify({schemaVersion: 1, qualifications: [{id: "alevel-maths", label: "A level Maths", questions: 1}]}));
    expect(() => verifyQualificationCatalogues(site, release.manifest)).not.toThrow();
    expect(() => verifyQualificationCatalogues(site, {...release.manifest, qualifications: []})).toThrow(/differ from the inventory/);
    expect(() => verifyQualificationCatalogues(site, {...release.manifest, qualifications: [{...release.manifest.qualifications![0], catalogueSha256: "0".repeat(64)}]})).toThrow(/does not match inventory/);
    // A second qualification keeps the listing order (A level Maths first), which is not alphabetical.
    const further = "bank/post16/alevel-further/";
    mkdirSync(join(site, further, "catalogue-papers"), {recursive: true});
    const furtherSplit = splitCatalogue(released, text => digest(text), further);
    writeFileSync(join(site, `${further}catalogue.json`), release.post16[0].catalogueJson);
    writeFileSync(join(site, `${further}catalogue-index.json`), furtherSplit.index);
    for (const file of furtherSplit.files) writeFileSync(join(site, file.path), file.json);
    const both = {...release.manifest, qualifications: [release.manifest.qualifications![0], {...release.manifest.qualifications![0], id: "alevel-further"}]};
    writeFileSync(join(site, "bank/post16/qualifications.json"), JSON.stringify({schemaVersion: 1, qualifications: [{id: "alevel-maths"}, {id: "alevel-further"}]}));
    expect(() => verifyQualificationCatalogues(site, both)).not.toThrow();
    expect(() => verifyQualificationCatalogues(site, {...both, qualifications: [both.qualifications[0], both.qualifications[0]]})).toThrow(/repeats a qualification/);
    writeFileSync(join(site, "bank/post16/qualifications.json"), JSON.stringify({schemaVersion: 1, qualifications: [{id: "alevel-further"}, {id: "alevel-maths"}]}));
    expect(() => verifyQualificationCatalogues(site, both)).toThrow(/qualification list differs/);
    rmSync(join(site, further), {recursive: true});
    writeFileSync(join(site, "bank/post16/qualifications.json"), JSON.stringify({schemaVersion: 1, qualifications: [{id: "alevel-maths", label: "A level Maths", questions: 1}]}));
    // A question of another qualification in a post-16 catalogue, or in the GCSE one, stops the release.
    writeFileSync(join(root, "bank/assets/data/post16/alevel-maths/catalogue.json"), JSON.stringify({version: "a1", qualification: "alevel-maths", questions: [{...question, qualification: "alevel-further"}]}));
    expect(() => prepareRelease(root, "commit")).toThrow(/another qualification \(A1\)/);
    writeFileSync(join(root, "bank/assets/data/post16/alevel-maths/catalogue.json"), JSON.stringify({version: "a1", qualification: "alevel-maths", questions: [question]}));
    const gcse = JSON.parse(before.catalogueJson);
    writeFileSync(join(root, "bank/assets/data/catalogue.json"), JSON.stringify({version: "test", questions: [{...question}]}));
    expect(() => prepareRelease(root, "commit")).toThrow(/GCSE catalogue holds a question from another qualification/);
    expect(gcse.questions).toHaveLength(1);
    // A level Maths is listed first, then Further Maths, then any other qualification by id.
    mkdirSync(join(root, "bank/assets/data/post16/core-maths"), {recursive: true});
    for (const id of ["alevel-further", "core-maths"]) writeFileSync(join(root, `bank/assets/data/post16/${id}/catalogue.json`), "{}");
    expect(post16Qualifications(root)).toEqual(["alevel-maths", "alevel-further", "core-maths"]);
    mkdirSync(join(root, "bank/assets/data/post16/Bad_Name"), {recursive: true});
    writeFileSync(join(root, "bank/assets/data/post16/Bad_Name/catalogue.json"), "{}");
    expect(() => post16Qualifications(root)).toThrow(/not a qualification id/);
  });
  it("refuses traversal, missing files and malformed catalogue paths before uploading", () => {
    expect(() => prepareRelease(fixture("bank/assets/../secret.pdf"), "commit")).toThrow();
    expect(() => prepareRelease(fixture("bank/assets/missing.pdf"), "commit")).toThrow();
    expect(() => prepareRelease(fixture("https://other.example/file.pdf"), "commit")).toThrow();
  });
});
