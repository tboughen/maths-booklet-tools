// The question engine's command line (docs/content/QUESTION-ENGINE.md, "Engine-first booklets"). A booklet source
// (source.py) asks for question cards by family, level and seed; this prints the cards, their hidden answers and the
// refs that make them again. No network, no key: it bundles the families from this checkout.
//
//   node scripts/engine/engine.mjs list                       families, versions and levels as JSON
//   node scripts/engine/engine.mjs make < request.json         cards for a request (below), as JSON on stdout
//   node scripts/engine/engine.mjs sheet <family> <out.pdf> [perLevel] [templates.json]
//                                                              a family's sample sheet (answers showing)
//   node scripts/engine/engine.mjs signoff <family|all> <outDir> [--year N] [--samples N] [--blind-seed P] [templates.json]
//                                                              automated sign-off, stage 1 (checks) + the blind and
//                                                              review sheets; see docs/content/QUESTION-ENGINE.md
//                                                              (--blind-seed: a later round's solver gets new seeds)
//   node scripts/engine/engine.mjs signoff-compare <outDir>    stage 2: solver-answers.json against the hidden key
//   node scripts/engine/engine.mjs signoff-record <outDir>     stage 3: review.json in, signoffs.json record out
//   node scripts/engine/engine.mjs boards <source.json> [out.json]
//                                                              Whiteboards on every engine question: adds a launch for
//                                                              each card holding one (engine-boards.ts), writes the
//                                                              source back (or to out.json), prints a summary
//
// request.json: { "questions": [ { "family", "level", "seed", "where"?: {feature: value}, "template"?: Card,
//                                  "avoid"?: [key] } ... ],
//                 "sets": [ { "family", "levels": [1, 1, 2], "seed", "where"?: [{...} | null per place], "template"? } ] }
// Every question and set in one request avoids the keys of the ones before it (same family), so a lesson's questions
// never repeat; next-door questions in a set never share an answer.
// Output: { "questions": [Made], "sets": [[Made]] } where Made = { ref, key, answer, features, card }.
import { build } from "esbuild";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outfile = join(root, `node_modules/.tmp/question-engine-cli-${process.pid}.cjs`);
mkdirSync(dirname(outfile), { recursive: true });
await build({
  stdin: {
    contents: [
      'export * from "./packages/resource-core/src/engine/index.ts";',
      'export { FAMILIES, familyById } from "./packages/resource-core/src/families/index.ts";',
      'export { sampleSheet } from "./packages/resource-core/src/families/sample-sheet.ts";',
      'export * from "./packages/resource-core/src/families/signoff.ts";',
      'export { renderBooklet } from "./packages/resource-core/src/booklet-render.ts";',
      'export { engineBoards } from "./packages/resource-core/src/engine-boards.ts";',
      'export { validateBooklet } from "./packages/resource-core/src/booklet.ts";',
      'export { worksheetPdf } from "./services/graph-mcp/worksheet-pdf.ts";',
    ].join("\n"),
    resolveDir: root,
    loader: "ts",
  },
  bundle: true,
  platform: "node",
  format: "cjs",
  packages: "external",
  outfile,
  logLevel: "warning",
});
const e = createRequire(join(root, "package.json"))(outfile);
try { (await import("node:fs")).unlinkSync(outfile); } catch { /* already gone */ }

const family = (id) => {
  const f = e.familyById(id);
  if (!f) throw new Error(`No question family "${id}". Families: ${Object.keys(e.FAMILIES).join(", ")}.`);
  return f;
};
const fits = (f, q, where) => !where || Object.entries(where).every(([k, v]) => String(f.features(q.values)[k]) === String(v));
const made = (f, q) => ({ ref: q.ref, key: f.key(q.values), answer: q.answer, features: f.features(q.values), card: q.card });
const SEARCH = 400;

/** One question: the seed, then seed.1, seed.2 ... until it keeps `where`, avoids `avoid` and differs in answer from `near`. */
function one(f, level, seed, { where, template, avoid, near }) {
  for (let i = 0; i < SEARCH; i++) {
    const q = e.makeQuestion(f, level, i ? `${seed}.${i}` : seed, { template });
    if (avoid.has(f.key(q.values)) || !fits(f, q, where) || (near && near === q.answer)) continue;
    return q;
  }
  throw new Error(`${f.id} level ${level} seed ${seed}: no question in ${SEARCH} seeds keeps ${JSON.stringify(where ?? {})} and repeats nothing.`);
}

function make(req) {
  const avoid = new Map(); // family id -> keys used so far in this request
  const used = (id) => avoid.get(id) ?? avoid.set(id, new Set()).get(id);
  const questions = (req.questions ?? []).map((r) => {
    const f = family(r.family), keys = used(f.id);
    for (const k of r.avoid ?? []) keys.add(k);
    const q = one(f, r.level, r.seed, { where: r.where, template: r.template, avoid: keys });
    keys.add(f.key(q.values));
    return made(f, q);
  });
  const sets = (req.sets ?? []).map((s) => {
    const f = family(s.family), keys = used(f.id);
    for (const k of s.avoid ?? []) keys.add(k);
    if (s.where !== undefined && (!Array.isArray(s.where) || s.where.length !== s.levels.length))
      throw new Error(`A set's "where" is a list with one entry (or null) for each of its ${s.levels.length} places.`);
    // Pinned places are made first and locked; makeSet plans the rest round them (cover, one change at a time).
    const locked = new Map();
    (s.where ?? []).forEach((w, i) => {
      if (!w) return;
      const q = one(f, s.levels[i], `${s.seed}.pin${i + 1}`, { where: w, template: s.template, avoid: keys });
      locked.set(i, q);
      keys.add(f.key(q.values));
    });
    for (const k of locked.values()) keys.delete(f.key(k.values)); // makeSet adds locked keys itself
    const qs = e.makeSet(f, { levels: s.levels, seed: s.seed, template: s.template, avoid: keys, locked });
    for (const q of qs) keys.add(f.key(q.values));
    return qs.map((q) => made(f, q));
  });
  return { questions, sets };
}

const [cmd, ...args] = process.argv.slice(2);
if (cmd === "list") {
  const out = Object.values(e.FAMILIES).map((f) => ({ id: f.id, version: f.version, objective: f.objective, title: f.title, levels: f.levels }));
  process.stdout.write(JSON.stringify(out, null, 2) + "\n");
} else if (cmd === "make") {
  process.stdout.write(JSON.stringify(make(JSON.parse(readFileSync(0, "utf8")))) + "\n");
} else if (cmd === "sheet") {
  const [id, out, per, templatesPath] = args;
  if (!id || !out) throw new Error("Usage: engine.mjs sheet <family> <out.pdf> [perLevel] [templates.json]");
  const f = family(id);
  const templates = templatesPath ? JSON.parse(readFileSync(templatesPath, "utf8")) : undefined;
  const perLevel = per ? Number(per) : 40;
  if (!Number.isInteger(perLevel) || perLevel < 1) throw new Error(`perLevel must be a whole number, not ${per}.`);
  const booklet = e.sampleSheet(f, { perLevel, templates });
  const rendered = e.renderBooklet(booklet, { view: "answers", style: "mathsdock" });
  const fonts = { text: join(root, "assets/resource-fonts"), diagrams: join(root, "assets/graph-fonts") };
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, await e.worksheetPdf(rendered.pages, `${f.title} samples`, fonts));
  // A sample sheet is not a booklet for the copier: its length is no issue.
  const issues = rendered.issues.filter((i) => !/photocopier/.test(i.message));
  process.stdout.write(JSON.stringify({ pdf: resolve(out), pages: rendered.pages.length, issues }) + "\n");
  if (issues.length) process.exitCode = 1;
} else if (cmd === "signoff") {
  const flags = {}, rest = [];
  const BOOLEAN = new Set(["no-pdf"]);
  for (let i = 0; i < args.length; i++) {
    if (!args[i].startsWith("--")) { rest.push(args[i]); continue; }
    const name = args[i].slice(2);
    flags[name] = BOOLEAN.has(name) ? true : args[++i];
  }
  const [id, outDir, templatesPath] = rest;
  if (!id || !outDir) throw new Error("Usage: engine.mjs signoff <family|all> <outDir> [--year N] [--samples N] [templates.json]");
  const templates = templatesPath ? JSON.parse(readFileSync(templatesPath, "utf8")) : undefined;
  const ids = id === "all" ? Object.keys(e.FAMILIES) : [id];
  const fonts = { text: join(root, "assets/resource-fonts"), diagrams: join(root, "assets/graph-fonts") };
  const summary = [];
  for (const fid of ids) {
    const f = family(fid);
    const dir = ids.length > 1 ? join(outDir, fid) : outDir;
    mkdirSync(dir, { recursive: true });
    // A new run starts clean: an earlier run's key, solver answers or review never count for this one.
    for (const old of ["solver-key.json", "solver-result.json", "review.json", "solver/answers.json"]) rmSync(join(dir, old), { force: true });
    const report = e.signOffChecks(f, { samples: flags.samples ? Number(flags.samples) : undefined, year: flags.year ? Number(flags.year) : undefined, templates });
    writeFileSync(join(dir, "report.json"), JSON.stringify(report, null, 2) + "\n");
    writeFileSync(join(dir, "report.md"), e.reportMarkdown(report) + "\n");
    if (!flags["no-pdf"]) {
      // Blind sheet (pupil copy, Q1..Qn, no levels or seeds) for the solver; the key stays out of its folder.
      const blind = e.blindSheet(f, { perLevel: flags.blind ? Number(flags.blind) : 5, templates, year: flags.year ? Number(flags.year) : undefined, seedPrefix: flags["blind-seed"] });
      mkdirSync(join(dir, "solver"), { recursive: true });
      writeFileSync(join(dir, "solver", "questions.pdf"), await e.worksheetPdf(e.renderBooklet(blind.booklet, { view: "pupil", style: "mathsdock" }).pages, "Questions", fonts));
      writeFileSync(join(dir, "solver-key.json"), JSON.stringify({ family: f.id, version: f.version, questions: blind.key }, null, 2) + "\n");
      // Review sheet: 10 a level, answers showing, headed with level and seed.
      const review = e.renderBooklet(e.sampleSheet(f, { perLevel: flags.review ? Number(flags.review) : 10, templates, seedPrefix: "sheet", year: flags.year ? Number(flags.year) : undefined }), { view: "answers", style: "mathsdock" });
      writeFileSync(join(dir, "review-sheet.pdf"), await e.worksheetPdf(review.pages, `${f.title} samples`, fonts));
      const count = Object.keys(blind.key).length;
      writeFileSync(join(dir, "solver", "PROMPT.md"), readFileSync(join(root, "scripts/engine/prompts/solver.md"), "utf8") +
        `\nThere are ${count} questions, Q1 to Q${count}. Read every page of the PDF (at most 10 pages per read, then the next 10) and answer all ${count}.\n`);
      writeFileSync(join(dir, "REVIEW-PROMPT.md"), readFileSync(join(root, "scripts/engine/prompts/reviewer.md")));
    }
    summary.push({ family: fid, version: f.version, passed: report.passed, fails: report.findings.filter((x) => x.kind === "fail").length, flags: report.findings.filter((x) => x.kind === "flag").length });
  }
  process.stdout.write(JSON.stringify(ids.length > 1 ? summary : { ...summary[0], dir: resolve(outDir) }, null, 2) + "\n");
  if (summary.some((s) => !s.passed)) process.exitCode = 1;
} else if (cmd === "signoff-compare") {
  const [dir] = args;
  if (!dir) throw new Error("Usage: engine.mjs signoff-compare <outDir>");
  const key = JSON.parse(readFileSync(join(dir, "solver-key.json"), "utf8"));
  const answers = JSON.parse(readFileSync(join(dir, "solver", "answers.json"), "utf8"));
  const result = { version: key.version, ...e.compareSolver(key.questions, answers) };
  writeFileSync(join(dir, "solver-result.json"), JSON.stringify(result, null, 2) + "\n");
  const report = JSON.parse(readFileSync(join(dir, "report.json"), "utf8"));
  writeFileSync(join(dir, "report.md"), e.reportMarkdown(report, result) + "\n");
  process.stdout.write(JSON.stringify({ agreed: result.agreed, compared: result.compared, mismatches: result.mismatches }, null, 2) + "\n");
} else if (cmd === "signoff-record") {
  const [dir] = args;
  if (!dir) throw new Error("Usage: engine.mjs signoff-record <outDir> | boards <source.json> [out.json]");
  const read = (name) => { try { return JSON.parse(readFileSync(join(dir, name), "utf8")); } catch { return null; } };
  const report = read("report.json");
  if (!report) throw new Error(`No report.json in ${dir}: run "signoff" first.`);
  const f = family(report.family);
  if (f.version !== report.version) throw new Error(`report.json is for ${report.family} v${report.version}, but the family is now v${f.version}: run "signoff" again.`);
  const { record, blocked } = e.signoffRecord(report, read("solver-result.json"), read("review.json"), new Date().toISOString().slice(0, 10));
  if (!record) { process.stdout.write(JSON.stringify({ recorded: false, blocked }, null, 2) + "\n"); process.exitCode = 1; }
  else {
    const path = join(root, "packages/resource-core/src/families/signoffs.json");
    const all = JSON.parse(readFileSync(path, "utf8"));
    all[report.family] = record;
    writeFileSync(path, JSON.stringify(Object.fromEntries(Object.entries(all).sort(([a], [b]) => a.localeCompare(b))), null, 2) + "\n");
    process.stdout.write(JSON.stringify({ recorded: true, family: report.family, record }, null, 2) + "\n");
  }
} else if (cmd === "boards") {
  const [src, dest] = args;
  if (!src) throw new Error("Usage: engine.mjs boards <source.json> [out.json]");
  const source = JSON.parse(readFileSync(src, "utf8"));
  const booklet = e.validateBooklet(source.booklet);
  const r = e.engineBoards({ booklet, made: Array.isArray(source.made) ? source.made : [], launches: Array.isArray(source.launches) ? source.launches : [] });
  if (r.added) { source.launches = r.launches; writeFileSync(dest ?? src, JSON.stringify(source, null, 1) + "\n"); }
  else if (dest) writeFileSync(dest, JSON.stringify(source, null, 1) + "\n");
  const found = r.placed.filter(Boolean).length;
  process.stdout.write(JSON.stringify({ engineQuestions: r.placed.length, found, boardsAdded: r.added, launches: r.launches.length,
    missing: r.missing.map((m) => ({ family: m.ref.family, level: m.ref.level, seed: m.ref.seed, answer: m.ref.answer, reason: m.reason })) }, null, 1) + "\n");
} else {
  console.error("Usage: engine.mjs list | make < request.json | sheet <family> <out.pdf> [perLevel] [templates.json] | signoff <family|all> <outDir> | signoff-compare <outDir> | signoff-record <outDir> | boards <source.json> [out.json]");
  process.exit(2);
}
