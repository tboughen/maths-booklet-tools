import { build } from "esbuild";
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
await build({
  entryPoints: [
    "services/graph-mcp/cli.ts",
    "services/graph-mcp/healthcheck.ts",
    "services/graph-mcp/raster-worker.ts",
    "services/graph-mcp/smoke.ts",
    "services/graph-mcp/verify-consumption.ts",
    "services/graph-mcp/verify-triangle.ts",
  ],
  outdir: "service-dist",
  outExtension: { ".js": ".js" },
  entryNames: "[name]",
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  packages: "external",
  sourcemap: true,
});
const files = {};
async function collect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = directory + "/" + entry.name;
    if (entry.isDirectory() && entry.name !== "node_modules")
      await collect(path);
    else if (entry.isFile())
      files[path] = createHash("sha256")
        .update(await readFile(path))
        .digest("hex");
  }
}
for (const directory of [
  "packages/graph-core",
  "packages/ratio-table-core",
  "packages/value-graph-core",
  "packages/cuboid-core",
  "packages/number-line-core",
  "packages/venn-core",
  "packages/algebra-grid-core",
  "packages/bar-model-core",
  "packages/chart-core",
  "packages/probability-tree-core",
  "packages/frequency-tree-core",
  "packages/construction-core",
  "packages/elevation-core",
  "packages/two-way-table-core",
  "packages/angle-core",
  "packages/area-core",
  "packages/figure-core",
  "packages/solid-core",
  "packages/factor-tree-core",
  "packages/written-method-core",
  "packages/function-machine-core",
  "packages/bubble-method-core",
  "packages/probability-objects-core",
  "packages/money-core",
  "packages/fraction-core",
  "packages/pattern-core",
  "packages/calculator-core",
  "packages/measure-core",
  "packages/early-number-core",
  "packages/map-core",
  "packages/net-core",
  "packages/algebra-tile-core",
  "packages/sample-space-core",
  "packages/triangle-core",
  "packages/resource-core",
  "packages/diagram-core",
  "packages/envelope-core",
  "services/graph-mcp",
  "assets/graph-fonts",
  "assets/resource-fonts",
])
  await collect(directory);
const sorted = Object.fromEntries(
  Object.entries(files).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0),
);
const buildId = createHash("sha256")
  .update(JSON.stringify(sorted))
  .digest("hex");
await writeFile(
  "service-dist/manifest.json",
  JSON.stringify(
    { rendererVersion: "graph-1", ratioRendererVersion: "ratio-1", valueGraphRendererVersion: "value-graph-1", cuboidRendererVersions: ["cuboids-1", "cuboids-2"], numberLineRendererVersion: "number-line-1", vennRendererVersions: ["venn-1", "venn-2"], barModelRendererVersion: "bar-model-1", barModelRendererVersions: ["bar-model-1", "bar-model-2", "bar-model-3"], algebraGridRendererVersion: "algebra-grid-1", triangleRendererVersions: ["triangle-1", "triangle-2"], worksheetRendererVersion: "worksheet-a3-1", buildId, files: sorted },
    null,
    2,
  ) + "\n",
);
