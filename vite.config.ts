import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync, readFileSync, readdirSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { catalogueAssetPaths } from "./bankAssets";
import { parseSchemeIndex, schemeIds, SCHEMES_PATH } from "./bankSchemes";
import { catalogueFolder, cataloguePaths, INDEX_PATH, PAPER_FOLDER, POST16_FOLDER, QUALIFICATIONS_PATH, splitCatalogue } from "./bankCatalogueSplit";
import { BANK_DATA_FILES, CATALOGUE_SOURCE, post16CatalogueSource } from "./bankData";
import { post16Qualifications, prepareRelease, prepareSchemes, readQualificationCatalogue, sourceFingerprint } from "./scripts/cloudflare/release";
import { verifyReusableCatalogue } from "./scripts/cloudflare/package.mjs";
import { verifyCatalogueSolutionFiles } from "./scripts/bank/solution-files";
import { robotsTxt, siteHeaders } from "./scripts/cloudflare/site-headers.mjs";

// The split catalogue (bankCatalogueSplit.ts) is always derived from the catalogue JSON being published.
const sha256 = (text: string) => createHash("sha256").update(text).digest("hex");
const splitJson = (json: string, qualification?: string) => splitCatalogue(JSON.parse(json), sha256, catalogueFolder(qualification));
/** The served files of one qualification's catalogue (GCSE without an id): the catalogue, its index and paper files. */
function catalogueFiles(json: string, qualification?: string): { path: string; json: string }[] {
  const split = splitJson(json, qualification), paths = cataloguePaths(qualification);
  return [{ path: paths.catalogue, json }, { path: paths.index, json: split.index }, ...split.files];
}
/** bank/post16/qualifications.json: the post-16 qualifications built, each with its label (the catalogue's heading). */
function qualificationList(post16: { id: string; catalogueJson: string }[]): string {
  return JSON.stringify({ schemaVersion: 1, qualifications: post16.map(({ id, catalogueJson }) => {
    const catalogue = JSON.parse(catalogueJson);
    return { id, label: String(catalogue.publication?.heading || catalogue.title || id), questions: catalogue.questions.length };
  }) });
}
let devSplit: { mtime: string; files: Map<string, string> } | undefined;
// The dev server builds the GCSE split and each post-16 qualification's files (bankData.ts) from the bank's data
// folder, again whenever one of the source catalogues changes.
function devSplitFile(path: string): string | undefined {
  const ids = post16Qualifications("public");
  const sources = [CATALOGUE_SOURCE, ...ids.map(post16CatalogueSource)];
  const mtime = sources.map(source => `${source}:${statSync(`public/${source}`).mtimeMs}`).join("|");
  if (devSplit?.mtime !== mtime) {
    const gcse = catalogueFiles(readFileSync(`public/${CATALOGUE_SOURCE}`, "utf8")).filter(f => f.path !== "bank/catalogue.json");
    const post16 = ids.map(id => ({ id, catalogueJson: JSON.stringify(readQualificationCatalogue("public", id).catalogue) }));
    const files = [...gcse, ...post16.flatMap(q => catalogueFiles(q.catalogueJson, q.id)), ...(post16.length ? [{ path: QUALIFICATIONS_PATH, json: qualificationList(post16) }] : [])];
    devSplit = { mtime, files: new Map(files.map(f => [f.path, f.json] as [string, string])) };
  }
  return devSplit.files.get(path);
}

export default defineConfig(({ command, mode }) => ({
  // Bank files are fetched from the site's own /bank/assets/* (gated by Cloudflare Access).
  define: mode === "cloudflare" ? { "import.meta.env.VITE_BANK_ASSET_ORIGIN": JSON.stringify("") } : {},
  build: mode === "cloudflare" ? { outDir: "dist-cloudflare" } : {},
  publicDir: command === "serve" ? "public" : false,
  plugins: [react(), {
    name: "split-question-bank-catalogue",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((request, response, next) => {
        const path = decodeURIComponent((request.url || "").split("?")[0]).replace(/^\//, "");
        // The catalogue and performance files come from the private bank's data folder.
        const data = BANK_DATA_FILES[path as keyof typeof BANK_DATA_FILES];
        if (data) {
          response.setHeader("Content-Type", "application/json");
          response.setHeader("Cache-Control", "no-cache");
          response.end(readFileSync(join("public", data)));
          return;
        }
        if (path !== INDEX_PATH && !path.startsWith(PAPER_FOLDER) && !path.startsWith(POST16_FOLDER)) return next();
        const body = devSplitFile(path);
        if (body === undefined) { response.statusCode = 404; response.end(); return; }
        response.setHeader("Content-Type", "application/json");
        response.setHeader("Cache-Control", "no-cache");
        response.end(body);
      });
    },
  }, {
    name: "reviewed-question-bank-assets",
    apply: "build",
    async generateBundle() {
      const catalogue = readQualificationCatalogue("public").catalogue;
      // Post-16 qualifications (bankData.ts): every folder in the bank's data/post16, each with its own catalogue.
      const post16 = post16Qualifications("public").map(id => ({ id, catalogue: readQualificationCatalogue("public", id).catalogue }));
      // Pull-request builds that change nothing the solution files depend on check out only the
      // lite bank (scripts/ci/plan.mjs) and skip this file-by-file check. Releases always run it.
      const skipSolutionFiles = process.env.MATHSDOCK_SKIP_SOLUTION_FILES === "1";
      if (skipSolutionFiles && mode === "cloudflare") throw new Error("MATHSDOCK_SKIP_SOLUTION_FILES is for pull-request checks only; release builds verify every worked solution.");
      if (!skipSolutionFiles) for (const each of [catalogue, ...post16.map(q => q.catalogue)]) await verifyCatalogueSolutionFiles("public", each as Parameters<typeof verifyCatalogueSolutionFiles>[1]);
      const add = (relative: string, source = relative) => this.emitFile({type: "asset", fileName: relative, source: readFileSync(join("public", source))});
      const addData = (served: keyof typeof BANK_DATA_FILES) => add(served, BANK_DATA_FILES[served]);
      const tree = (relative: string) => {
        for (const item of readdirSync(join("public", relative), {withFileTypes: true})) {
          const child = `${relative}/${item.name}`;
          if (item.isDirectory()) tree(child); else if (item.isFile()) add(child);
        }
      };
      add("favicon.svg");
      // Staff-only site: ask every crawler to stay out (the SPA fallback would otherwise answer with HTML).
      this.emitFile({type: "asset", fileName: "robots.txt", source: robotsTxt});
      tree("brand");
      if (mode === "cloudflare") {
        const commit = execFileSync("git", ["rev-parse", "HEAD"], {encoding: "utf8"}).trim();
        let cached;
        let cacheReason = 'No verified reusable package supplied';
        if (process.env.MATHSDOCK_REUSE_PACKAGE) {
          try { cached = verifyReusableCatalogue(".", process.env.MATHSDOCK_REUSE_PACKAGE); cacheReason = 'Matching package, bank tree and transformation identity'; }
          catch { cacheReason = 'Supplied package failed identity or integrity checks'; console.log('Cached bank inventory is inapplicable; recomputing from the source assets.'); }
        }
        const release = cached ? { ...cached, manifest: { ...cached.manifest, sourceFingerprint: sourceFingerprint(".") } } : prepareRelease("public", commit, sourceFingerprint("."));
        // A reused package must hold exactly the qualifications this checkout has (its bank tree matched, so it does).
        if (JSON.stringify(release.post16.map(q => q.id)) !== JSON.stringify(post16.map(q => q.id))) throw new Error("The released post-16 qualifications differ from the bank checkout.");
        this.emitFile({type: "asset", fileName: "bank/catalogue.json", source: release.catalogueJson});
        for (const q of release.post16) for (const file of catalogueFiles(q.catalogueJson, q.id)) this.emitFile({type: "asset", fileName: file.path, source: file.json});
        if (release.post16.length) this.emitFile({type: "asset", fileName: QUALIFICATIONS_PATH, source: qualificationList(release.post16)});
        // Hashing the scheme files is cheap, so a reused inventory gets the same index as a cold build.
        this.emitFile({type: "asset", fileName: SCHEMES_PATH, source: prepareSchemes("public").schemesJson});
        // Pearson success rates per question part, fetched by Assessment Follow-Up.
        addData("bank/performance-parts.json");
        const split = splitJson(release.catalogueJson);
        this.emitFile({type: "asset", fileName: INDEX_PATH, source: split.index});
        for (const file of split.files) this.emitFile({type: "asset", fileName: file.path, source: file.json});
        this.emitFile({type: "asset", fileName: "_headers", source: siteHeaders});
        mkdirSync("cloudflare-release", {recursive: true});
        writeFileSync("cloudflare-release/manifest.json", JSON.stringify(release.manifest, null, 2));
        mkdirSync("cloudflare-release/evidence", {recursive: true});
        writeFileSync("cloudflare-release/evidence/catalogue-build.json", JSON.stringify({ status: cached ? 'reused' : 'cold', reason: cacheReason }));
      } else {
        addData("bank/catalogue.json");
        addData("bank/performance-parts.json");
        const split = splitJson(readFileSync(`public/${CATALOGUE_SOURCE}`, "utf8"));
        this.emitFile({type: "asset", fileName: INDEX_PATH, source: split.index});
        for (const file of split.files) this.emitFile({type: "asset", fileName: file.path, source: file.json});
        // Quick pull-request checks skip copying the multi-gigabyte bank; release builds never set this.
        for (const q of post16) {
          const json = readFileSync(`public/${post16CatalogueSource(q.id)}`, "utf8");
          for (const file of catalogueFiles(json, q.id)) this.emitFile({type: "asset", fileName: file.path, source: file.json});
        }
        if (post16.length) this.emitFile({type: "asset", fileName: QUALIFICATIONS_PATH, source: qualificationList(post16.map(q => ({id: q.id, catalogueJson: JSON.stringify(q.catalogue)})))});
        if (process.env.MATHSDOCK_SKIP_BANK_ASSETS !== "1") for (const asset of new Set([catalogue, ...post16.map(q => q.catalogue)].flatMap(each => catalogueAssetPaths(each)))) add(asset);
        add(SCHEMES_PATH);
        const schemes = parseSchemeIndex(JSON.parse(readFileSync(`public/${SCHEMES_PATH}`, "utf8")));
        if (process.env.MATHSDOCK_SKIP_BANK_ASSETS !== "1") for (const id of schemeIds) if (schemes[id] && existsSync(`public/${schemes[id]}`)) add(schemes[id]);
      }
      tree("bank/pdfjs");
    },
  }],
  // Keep GitHub Pages links and PDF worker/font requests under the repository path.
  base: mode === "cloudflare" ? "/" : process.env.SITE_BASE || (mode === "production" ? "/maths-booklet-tools/" : "/"),
  test: {
    exclude: ["node_modules/**", "dist/**", "dist-cloudflare/**", "service-dist/**", "e2e/**", "scripts/cloudflare/*.test.mjs", "scripts/ci/*.test.mjs", "scripts/loop/*.test.mjs", "scripts/library/*.test.mjs", "scripts/cloudflare/browser.spec.ts"],
    environment: "jsdom",
    setupFiles: "./src/test/setup.ts",
    css: true,
  },
}));
