import { createHash } from "node:crypto";
import { existsSync, readFileSync, realpathSync, statSync, readdirSync } from "node:fs";
import { resolve, sep } from "node:path";
import { catalogueAssetPaths, type CatalogueAssets } from "../../bankAssets.ts";
import { bankAssetPath } from "../../workedSolution.ts";
import { parseSchemeIndex, schemeIds, schemeSourcePath, SCHEMES_PATH } from "../../bankSchemes.ts";
import { CATALOGUE_SOURCE, POST16_DATA_FOLDER, QUALIFICATION_ID, post16CatalogueSource } from "../../bankData.ts";

// Question files are served by the website's own Worker at /bank/assets/*, behind
// Cloudflare Access. There is no separate public asset origin.
export const assetOrigin = "same-origin";
export const bucketName = "maths-booklet-assets";
export const immutableCache = "public, max-age=31536000, immutable";
export interface ReleaseAsset {
  key: string; sha256: string; md5: string; bytes: number;
  contentType: string; sources: string[];
}
/** A post-16 qualification's released catalogue (bank/post16/<id>/catalogue.json). */
export interface ReleaseQualification { id: string; sourceCatalogueSha256: string; catalogueSha256: string }
export interface ReleaseManifest {
  schemaVersion: 1; assetOrigin: string; bucket: string; sourceCommit: string;
  sourceFingerprint: string;
  sourceCatalogueSha256: string; catalogueSha256: string; assets: ReleaseAsset[];
  /** The post-16 catalogues released beside the GCSE one, in id order; their assets are in `assets`. */
  qualifications?: ReleaseQualification[];
}
export const digest = (data: Uint8Array | string, algorithm = "sha256") => createHash(algorithm).update(data).digest("hex");

export function assetFile(publicRoot: string, path: string): string {
  // Reuse the publication validators before resolving filesystem paths. Uploads read every
  // inventory source through here, schemes of work included.
  if (!schemeSourcePath(path) && !bankAssetPath(path)) throw new Error("Invalid question-bank asset path");
  const root = realpathSync(publicRoot);
  const file = realpathSync(resolve(root, path));
  if (!file.startsWith(root + sep) || !statSync(file).isFile()) throw new Error("Asset escapes the public directory");
  return file;
}

export function sourceFingerprint(root: string): string {
  const files = ["package.json", "package-lock.json", "vite.config.ts", "bankAssets.ts", "bankSchemes.ts", "bankCatalogueSplit.ts", "bankData.ts", "workedSolution.ts", "index.html", "scripts/cloudflare/release.ts", "scripts/bank/solution-files.ts"];
  const walk = (directory: string) => {
    for (const item of readdirSync(resolve(root, directory), {withFileTypes: true})) {
      const path = `${directory}/${item.name}`;
      if (item.isDirectory()) walk(path); else if (item.isFile()) files.push(path);
    }
  };
  for (const directory of ["src", "packages", "assets"]) walk(directory);
  const hash = createHash("sha256");
  for (const path of files.sort()) hash.update(path + "\0" + digest(readFileSync(resolve(root, path))) + "\n");
  return hash.digest("hex");
}

/**
 * The scheme index with each scheme that is present rewritten to its immutable object, and those
 * objects. A scheme missing from the bank checkout is left out, so the page offers typed objectives.
 */
export function prepareSchemes(publicRoot: string): { schemesJson: string; assets: ReleaseAsset[] } {
  const indexFile = resolve(publicRoot, SCHEMES_PATH);
  const index = existsSync(indexFile) ? parseSchemeIndex(JSON.parse(readFileSync(indexFile, "utf8"))) : { schemaVersion: 1 as const };
  const root = realpathSync(publicRoot);
  const out: Record<string, unknown> = { schemaVersion: 1 };
  const assets: ReleaseAsset[] = [];
  for (const id of schemeIds) {
    const path = index[id];
    if (!path || !existsSync(resolve(root, path))) continue;
    const file = realpathSync(resolve(root, path));
    if (!file.startsWith(root + sep) || !statSync(file).isFile()) throw new Error("Scheme escapes the public directory");
    const data = readFileSync(file);
    JSON.parse(data.toString("utf8")); // a scheme must be JSON before it is published
    const sha256 = digest(data), key = `bank/assets/sha256/${sha256}.json`;
    out[id] = key;
    if (!assets.some(a => a.key === key)) assets.push({ key, sha256, md5: digest(data, "md5"), bytes: data.length, contentType: "application/json", sources: [path] });
  }
  return { schemesJson: JSON.stringify(out), assets };
}

const contentTypes = { pdf: "application/pdf", png: "image/png", json: "application/json" } as const;

/**
 * The post-16 qualifications in the bank checkout (bankData.ts): every folder under data/post16 that holds a
 * catalogue.json, in listing order (POST16_ORDER first, then any others by id). A checkout without the folder (the lite bank of a pull-request check) has none.
 */
/** The order the Question bank lists post-16 qualifications in (Tim, 22 Dec 2026): A level Maths first; any other after these, by id. */
const POST16_ORDER = ["alevel-maths", "alevel-further"];
const post16Rank = (id: string) => { const i = POST16_ORDER.indexOf(id); return i < 0 ? POST16_ORDER.length : i; };

export function post16Qualifications(publicRoot: string): string[] {
  const folder = resolve(publicRoot, POST16_DATA_FOLDER);
  if (!existsSync(folder)) return [];
  return readdirSync(folder, { withFileTypes: true })
    .filter(item => item.isDirectory() && existsSync(resolve(folder, item.name, "catalogue.json")))
    .map(item => {
      if (!QUALIFICATION_ID.test(item.name)) throw new Error(`Post-16 folder "${item.name}" is not a qualification id.`);
      return item.name;
    })
    .sort((a, b) => post16Rank(a) - post16Rank(b) || a.localeCompare(b));
}

type QualifiedCatalogue = { qualification?: unknown; questions: (CatalogueAssets["questions"][number] & { id?: unknown; qualification?: unknown })[] };

/**
 * Keeps the qualifications apart: the GCSE catalogue (no id) holds no question of another qualification, and a
 * post-16 catalogue names its own qualification on itself and on every question.
 */
export function checkQualification(catalogue: QualifiedCatalogue, qualification?: string): void {
  if (qualification === undefined) {
    const stray = catalogue.questions.find(q => q.qualification !== undefined && q.qualification !== "gcse");
    if (stray || (catalogue.qualification !== undefined && catalogue.qualification !== "gcse")) throw new Error(`The GCSE catalogue holds a question from another qualification${stray ? ` (${String(stray.id)})` : ""}.`);
    return;
  }
  if (catalogue.qualification !== qualification) throw new Error(`The ${qualification} catalogue names another qualification.`);
  const stray = catalogue.questions.find(q => q.qualification !== qualification);
  if (stray) throw new Error(`The ${qualification} catalogue holds a question from another qualification (${String(stray.id)}).`);
}

/** The source catalogue for a qualification (GCSE without an id), read and checked. */
export function readQualificationCatalogue(publicRoot: string, qualification?: string): { source: Buffer; catalogue: QualifiedCatalogue } {
  const source = readFileSync(resolve(publicRoot, qualification === undefined ? CATALOGUE_SOURCE : post16CatalogueSource(qualification)));
  const catalogue = JSON.parse(source.toString()) as QualifiedCatalogue;
  checkQualification(catalogue, qualification);
  return { source, catalogue };
}

export function prepareRelease(publicRoot: string, sourceCommit: string, fingerprint = "") {
  const { source, catalogue } = readQualificationCatalogue(publicRoot);
  const post16 = post16Qualifications(publicRoot).map(id => ({ id, ...readQualificationCatalogue(publicRoot, id) }));
  // One inventory for every qualification: identical bytes share one object, whichever catalogue names them.
  const paths = [...new Set([catalogue, ...post16.map(q => q.catalogue)].flatMap(c => catalogueAssetPaths(c)))].sort();
  const pathMap = new Map<string, string>();
  const objects = new Map<string, ReleaseAsset>();
  for (const path of paths) {
    const data = readFileSync(assetFile(publicRoot, path));
    const sha256 = digest(data);
    const extension = path.endsWith(".pdf") ? "pdf" : path.endsWith(".json") ? "json" : "png";
    // A worked solution's steps file must be JSON before it is published.
    if (extension === "json") JSON.parse(data.toString("utf8"));
    const key = `bank/assets/sha256/${sha256}.${extension}`;
    pathMap.set(path, key);
    const existing = objects.get(key);
    if (existing) existing.sources.push(path);
    else objects.set(key, { key, sha256, md5: digest(data, "md5"), bytes: data.length,
      contentType: contentTypes[extension], sources: [path] });
  }
  const rewrite = (questions: CatalogueAssets["questions"]) => {
    for (const question of questions) {
      for (const field of ["questionPdf", "printPdf", "schemePdf"] as const) question[field] = pathMap.get(question[field])!;
      for (const view of [...question.questionViews, ...question.schemeViews]) view.preview = pathMap.get(view.preview)!;
      for (const cut of question.cuts ?? []) {
        cut.pdf = pathMap.get(cut.pdf)!;
        for (const view of cut.views) view.preview = pathMap.get(view.preview)!;
      }
      if (question.workedSolution) question.workedSolution.data = pathMap.get(question.workedSolution.data)!;
    }
  };
  rewrite(catalogue.questions);
  const catalogueJson = JSON.stringify(catalogue);
  const qualifications = post16.map(q => {
    rewrite(q.catalogue.questions);
    return { id: q.id, source: q.source, catalogueJson: JSON.stringify(q.catalogue) };
  });
  const { schemesJson, assets: schemes } = prepareSchemes(publicRoot);
  for (const asset of schemes) if (!objects.has(asset.key)) objects.set(asset.key, asset);
  const manifest: ReleaseManifest = {
    schemaVersion: 1, assetOrigin, bucket: bucketName, sourceCommit, sourceFingerprint: fingerprint,
    sourceCatalogueSha256: digest(source), catalogueSha256: digest(catalogueJson),
    assets: [...objects.values()].sort((a, b) => a.key.localeCompare(b.key)),
    qualifications: qualifications.map(q => ({ id: q.id, sourceCatalogueSha256: digest(q.source), catalogueSha256: digest(q.catalogueJson) })),
  };
  return { catalogueJson, schemesJson, manifest, post16: qualifications.map(({ id, catalogueJson }) => ({ id, catalogueJson })) };
}
