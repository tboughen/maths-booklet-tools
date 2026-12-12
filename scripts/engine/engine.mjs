// The question engine's command line (docs/content/QUESTION-ENGINE.md, "Engine-first booklets"). A booklet source
// (source.py) asks for question cards by family, level and seed; this prints the cards, their hidden answers and the
// refs that make them again. No network, no key: it bundles the families from this checkout.
//
//   node scripts/engine/engine.mjs list                       families, versions and levels as JSON
//   node scripts/engine/engine.mjs make < request.json         cards for a request (below), as JSON on stdout
//   node scripts/engine/engine.mjs sheet <family> <out.pdf> [perLevel] [templates.json]
//                                                              a family's sample sheet (answers showing) for Tim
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
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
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
  console.error("Usage: engine.mjs list | make < request.json | sheet <family> <out.pdf> [perLevel] [templates.json] | boards <source.json> [out.json]");
  process.exit(2);
}
