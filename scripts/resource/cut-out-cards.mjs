// Cut-out card sheet PDF: colour pages, then a black-and-white spare (packages/resource-core/src/cut-out-sheet.ts).
// Usage: node scripts/resource/cut-out-cards.mjs <sheet.json> [out.pdf]
// sheet.json: { title, note?, columns, cell: {width, height} (mm), howTo?: [lines], spare?: true,
//               cards: [{ envelope: <any diagram envelope>, value?, words? }] }
// Each card's envelope is drawn by its family at its printed size (pupil copy). Families with a
// document.print setting (money, early-number) print in colour on the main pages and grey on the spare.
// Example: scripts/resource/cut-out-examples/ten-frame-cards-0-10.json
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(import.meta.dirname, "../..");
const input = process.argv[2];
if (!input) throw Error("Give the sheet JSON file: node scripts/resource/cut-out-cards.mjs <sheet.json> [out.pdf]");
const out = resolve(process.argv[3] ?? input.replace(/\.json$/i, "") + ".pdf");
await mkdir(join(root, "output/cut-out-cards"), { recursive: true });
const bundle = join(root, "output/cut-out-cards/renderer.mjs");
await build({
  stdin: {
    contents: [
      `export { cutOutPages } from "./packages/resource-core/src/cut-out-sheet";`,
      `export { FAMILIES } from "./packages/diagram-core/src/registry";`,
      `export { worksheetPdf } from "./services/graph-mcp/worksheet-pdf";`,
    ].join("\n"),
    resolveDir: root,
    loader: "ts",
  },
  bundle: true,
  format: "esm",
  platform: "node",
  packages: "external",
  outfile: bundle,
  logLevel: "warning",
});
const { cutOutPages, FAMILIES, worksheetPdf } = await import(pathToFileURL(bundle).href);
const spec = JSON.parse(await readFile(input, "utf8"));
const art = (envelope) => (print) => {
  const family = FAMILIES[envelope?.kind];
  if (!family) throw Error(`Unknown diagram kind ${envelope?.kind}.`);
  const doc = envelope.document && "print" in envelope.document ? { ...envelope.document, print } : envelope.document;
  return family.svg(family.validate({ ...envelope, document: doc }, "pupil"), "pupil");
};
const pages = cutOutPages({ ...spec, cards: spec.cards.map((c) => ({ art: art(c.envelope), value: c.value, words: c.words })) });
const pdf = await worksheetPdf(pages, spec.title, { text: join(root, "assets/resource-fonts"), diagrams: join(root, "assets/graph-fonts") });
await mkdir(dirname(out), { recursive: true });
await writeFile(out, pdf);
console.log(`${out}: ${pages.length} pages`);
