import { afterEach, describe, expect, it } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { assetFile, digest, prepareRelease } from "./release";
import { verifySchemeIndex } from "./package.mjs";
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
  it("refuses traversal, missing files and malformed catalogue paths before uploading", () => {
    expect(() => prepareRelease(fixture("bank/assets/../secret.pdf"), "commit")).toThrow();
    expect(() => prepareRelease(fixture("bank/assets/missing.pdf"), "commit")).toThrow();
    expect(() => prepareRelease(fixture("https://other.example/file.pdf"), "commit")).toThrow();
  });
});
