// Generates the All tools card preview from a saved early number example (docs/tools/TOOL-CARD-PREVIEWS.md).
import { build } from "esbuild";
import { createRequire } from "node:module";
import { mkdirSync, writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { resolve } from "node:path";
await build({
  stdin: {
    contents:
      'export * from "./packages/early-number-core/src/index.ts"; export {examples} from "./packages/early-number-core/src/examples.ts";',
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: "node",
  format: "cjs",
  outfile: "node_modules/.tmp/early-number-generator.cjs",
});
const { examples, canonical, parseFile, exportIssue, renderSvg } = createRequire(import.meta.url)(
  resolve("node_modules/.tmp/early-number-generator.cjs"),
);
// A ten frame of six red and four yellow counters beside a part-whole model of 10, 6 and a blank, in colour.
const e = examples.find((x) => x.id === "bond-to-ten").make(false);
e.document.print = "colour";
e.document.items[0].cells = "aaaaaabbbb";
e.document.items[1].parts = [{ text: "6", show: "show" }, { text: "", show: "show" }];
if (exportIssue(e)) throw Error(exportIssue(e));
mkdirSync("docs/tool-card-preview-examples", { recursive: true });
writeFileSync("docs/tool-card-preview-examples/early-number.json", canonical(e) + "\n");
const svg = renderSvg(parseFile(canonical(e)));
const outlined = new Resvg(svg, {
  font: {
    fontFiles: ["STIXTwoText-Regular.otf", "STIXTwoText-Italic.otf", "STIXTwoMath-Regular.otf"].map((n) =>
      resolve("assets/graph-fonts", n),
    ),
    loadSystemFonts: false,
  },
}).toString();
writeFileSync("src/assets/tool-previews/early-number.svg", outlined);
console.log("Generated the outlined early number card from the reopened saved example.");
