// @vitest-environment node
// Contract gate (docs/AUTONOMOUS-LOOP-POLICY.md, gate 8): saved-file schemas and the advertised MCP
// catalogue are compared with committed snapshots in src/gates/contracts/. Any difference fails, so
// a schema or MCP change is always visible in the diff and goes to Tim (tiers T5 and T6).
// After an approved change, refresh with UPDATE_CONTRACTS=1 npx vitest run src/gates/contracts.test.ts
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { schema as algebraGrid } from "../../packages/algebra-grid-core/src/index";
import { schema as barModelV3 } from "../../packages/bar-model-core/src/v3";
import { envelopeSchema as cuboid } from "../../packages/cuboid-core/src/index";
import { envelopeSchema as graph } from "../../packages/graph-core/src/interchange";
import { envelopeSchema as numberLine } from "../../packages/number-line-core/src/index";
import { ratioEnvelopeSchema as ratioTable } from "../../packages/ratio-table-core/src/schema";
import { envelopeSchema as triangle } from "../../packages/triangle-core/src/model";
import { envelopeSchema as valueGraph } from "../../packages/value-graph-core/src/schema";
import { envelopeSchema as venn } from "../../packages/venn-core/src/index";
import { envelopeSchema as twoWayTable } from "../../packages/two-way-table-core/src/index";
import { envelopeSchema as ft } from "../../packages/factor-tree-core/src/index";
import { envelopeSchema as wm } from "../../packages/written-method-core/src/index";
import { envelopeSchema as fm } from "../../packages/function-machine-core/src/index";
import { envelopeSchema as bm } from "../../packages/bubble-method-core/src/index";
import { envelopeSchema as po } from "../../packages/probability-objects-core/src/index";
import { envelopeSchema as moneySchema } from "../../packages/money-core/src/index";
import { envelopeSchema as fractionsSchema } from "../../packages/fraction-core/src/index";
import { envelopeSchema as patternsSchema } from "../../packages/pattern-core/src/index";
import { envelopeSchema as calculatorSchema } from "../../packages/calculator-core/src/index";
import { envelopeSchema as measuresSchema } from "../../packages/measure-core/src/index";
import { envelopeSchema as mapSchema } from "../../packages/map-core/src/index";
import { envelopeSchema as netsSchema } from "../../packages/net-core/src/index";
import { envelopeSchema as at } from "../../packages/algebra-tile-core/src/index";
import { envelopeSchema as ss } from "../../packages/sample-space-core/src/index";
import { envelopeSchema as charts } from "../../packages/chart-core/src/index";
import { envelopeSchema as probabilityTree } from "../../packages/probability-tree-core/src/index";
import { envelopeSchema as frequencyTree } from "../../packages/frequency-tree-core/src/index";
import { envelopeSchema as construction } from "../../packages/construction-core/src/index";
import { envelopeSchema as elevations } from "../../packages/elevation-core/src/index";
import { envelopeSchema as angles } from "../../packages/angle-core/src/index";
import { envelopeSchema as area } from "../../packages/area-core/src/index";
import { envelopeSchema as figures } from "../../packages/figure-core/src/index";
import { envelopeSchema as solids } from "../../packages/solid-core/src/index";
import { graphService } from "../../services/graph-mcp/server";

const dir = "src/gates/contracts"; // vitest runs from the repository root
const update = process.env.UPDATE_CONTRACTS === "1";

function compare(name: string, actual: unknown) {
  const path = `${dir}/${name}.json`, text = JSON.stringify(actual, null, 2) + "\n";
  if (update) { mkdirSync(dir, { recursive: true }); writeFileSync(path, text); return; }
  let expected: unknown;
  try { expected = JSON.parse(readFileSync(path, "utf8")); } catch { throw new Error(`Missing ${path}; run with UPDATE_CONTRACTS=1 after Tim approves the change.`); }
  expect(actual, `${name} differs from ${path}. A schema or MCP change needs Tim; then run with UPDATE_CONTRACTS=1.`).toEqual(expected);
}

const savedFiles: Record<string, z.ZodType> = {
  angles, area, figures, solids, "algebra-grid": algebraGrid, "bar-model": barModelV3, charts, construction, cuboid, elevations, graph, "number-line": numberLine, "frequency-tree": frequencyTree, "probability-tree": probabilityTree, "ratio-table": ratioTable,
  triangle, "two-way-table": twoWayTable, "factor-tree": ft, "written-method": wm, "algebra-tiles": at, "function-machine": fm, "bubble-method": bm, "probability-objects": po, money: moneySchema, "fraction-shapes": fractionsSchema, patterns: patternsSchema, "calculator-display": calculatorSchema, measures: measuresSchema, map: mapSchema, nets: netsSchema, "sample-space": ss, "value-graph": valueGraph, venn,
};

describe("contracts", () => {
  it("saved-file schemas match the committed contract", () => {
    const actual = Object.fromEntries(Object.entries(savedFiles).map(([k, s]) => [k, z.toJSONSchema(s, { io: "input", unrepresentable: "any" })]));
    compare("saved-files", actual);
  });

  const servers: { close: (cb: () => void) => void }[] = [], clients: Client[] = [];
  afterAll(async () => {
    await Promise.all(clients.map(c => c.close()));
    await Promise.all(servers.map(s => new Promise<void>(r => s.close(() => r()))));
  });

  it("the advertised MCP catalogue matches the committed contract", async () => {
    const reservation = createServer();
    await new Promise<void>(r => reservation.listen(0, "127.0.0.1", r));
    const port = (reservation.address() as { port: number }).port;
    await new Promise<void>(r => reservation.close(() => r()));
    const base = `http://127.0.0.1:${port}`;
    const server = graphService({ publicUrl: base, editorUrl: "https://mathsdock.co.uk/", keys: { test: "synthetic-contract-test-only-not-a-production-key" }, activeKey: "test" });
    servers.push(server);
    await new Promise<void>(r => server.listen(port, "127.0.0.1", r));
    const client = new Client({ name: "contract-gate", version: "1" });
    clients.push(client);
    await client.connect(new StreamableHTTPClientTransport(new URL(`${base}/mcp`)));
    const { tools } = await client.listTools();
    // Normalise the local origin so the snapshot does not depend on the test port.
    const catalogue = JSON.parse(JSON.stringify(tools.sort((a, b) => a.name.localeCompare(b.name))).split(base).join("https://mcp.example"));
    compare("mcp-catalogue", catalogue);
  });
});
