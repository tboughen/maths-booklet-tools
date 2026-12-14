// Starter fit count (docs/content/QUESTION-ENGINE.md, "Starter forms"): for every family level, does the card the
// Starter builder would choose (starter-beside, starter, least help, frame, own card; eight seeds) fit a six-question
// slot (Year 9 to 11) or only a four-question slot (Years 7 and 8)? Uses the Starter builder's own `fitsSlot` and
// `engineCard` with `compact`, so it counts exactly what a teacher would get. No network.
//
//   node scripts/engine/starter-fit.mjs [familyPrefix ...] [--list] [--why]
//
// Prints the totals and, with --list, one line per family level: six, four or no (--why: the six-question slot's
// first layout issue for a level that does not fit it, on its starter form or least-help card).
import { build } from "esbuild";
import { createRequire } from "node:module";
import { mkdirSync, unlinkSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const outfile = join(root, `node_modules/.tmp/starter-fit-${process.pid}.cjs`);
mkdirSync(dirname(outfile), { recursive: true });
await build({
  stdin: {
    contents: [
      'export { FAMILIES } from "./packages/resource-core/src/families/index.ts";',
      'export { familyLevels } from "./packages/resource-core/src/engine/family.ts";',
      'export { engineCard } from "./packages/resource-core/src/engine-cards.ts";',
      'export { validateStarterRun, renderStarterRun } from "./packages/resource-core/src/index.ts";',
      'export { year8Run, year9Run } from "./packages/resource-core/src/starter-fixtures.ts";',
      'export { fitsSlot } from "./src/starter/edit.ts";',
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
try { unlinkSync(outfile); } catch { /* already gone */ }

const args = process.argv.slice(2);
const why = args.includes("--why");
const list = args.includes("--list") || why;
const prefixes = args.filter((a) => !a.startsWith("--"));
// Slot 1 of each template: a six-question core slot (no icon) and a four-question slot (with its icon).
const nine = e.validateStarterRun(structuredClone(e.year9Run));
const six = e.fitsSlot(nine, 0);
/** The first issue a card has in the six-question slot (pupil copy). */
const issue = (card) => {
  const one = structuredClone(nine);
  one.document.starters = [{ cards: one.document.starters[0].cards.map((c, i) => (i === 0 ? card : c)) }];
  return e.renderStarterRun(one, { view: "pupil" }).issues.find((i) => i.question === 1)?.message ?? "fits the pupil copy";
};
const four = e.fitsSlot(e.validateStarterRun(structuredClone(e.year8Run)), 0);
const count = { six: 0, four: 0, no: 0 };
for (const f of Object.values(e.FAMILIES)) {
  if (prefixes.length && !prefixes.some((p) => f.id.startsWith(p))) continue;
  for (const { level } of e.familyLevels(f)) {
    const seed = `fit-${f.id}-${level}`;
    const card6 = e.engineCard(f.id, level, { seed, compact: true, fits: six });
    let fit = typeof card6 === "string" ? "no" : "six";
    let card = card6;
    if (fit === "no") {
      card = e.engineCard(f.id, level, { seed, compact: true, fits: four });
      if (typeof card !== "string") fit = "four";
    }
    count[fit]++;
    if (list) console.log(`${fit.padEnd(4)} ${f.id} L${level}${typeof card === "string" ? "" : ` (${card.made?.help ?? "own card"})`}`);
    if (why && fit !== "six") {
      const template = f.starterForm ? { title: "", items: [], help: "none", starter: true } : undefined;
      const plain = template ? e.engineCard(f.id, level, { seed, template }) : e.engineCard(f.id, level, { seed, compact: true });
      console.log(`     ${typeof plain === "string" ? plain : `${plain.made?.help ?? "own card"}: ${issue(plain)}`}`);
    }
  }
}
console.log(`Fit a six-question slot: ${count.six}; only a four-question slot: ${count.four}; neither: ${count.no}.`);
