// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { withFamilyNames } from "./family-tool-names";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createServer } from "node:net";
import type { Server } from "node:http";
import { createHmac } from "node:crypto";
import { graphService } from "./server";
import { packToken, unpackToken } from "./link-token";
import { RatioDownloads } from "./ratio-downloads";
import { Downloads } from "./downloads";
import { createGraph } from "../../packages/graph-core/src/interchange";
import {
  createRatioTable,
  ratioHash,
  describeRatio,
  emptyRatioTable,
} from "../../packages/ratio-table-core/src/interchange";
import type { RatioEnvelope } from "../../packages/ratio-table-core/src/schema";
import { verifyPrintBytes } from "../../packages/graph-core/src/png-bytes";
const key = "synthetic-ratio-test-key-never-use-in-production",
  servers: Server[] = [],
  clients: Client[] = [];
afterEach(async () => {
  await Promise.all(clients.splice(0).map((c) => c.close()));
  await Promise.all(
    servers
      .splice(0)
      .map((s) => new Promise<void>((resolve) => s.close(() => resolve()))),
  );
});
async function start(options = {}) {
  const reservation = createServer();
  await new Promise<void>((resolve) =>
    reservation.listen(0, "127.0.0.1", resolve),
  );
  const port = (reservation.address() as { port: number }).port;
  await new Promise<void>((resolve) => reservation.close(() => resolve()));
  const base = `http://127.0.0.1:${port}`;
  const server = graphService({
    publicUrl: base,
    editorUrl: "https://example.com/maths-booklet-tools/",
    keys: { test: key },
    activeKey: "test",
    ...options,
  });
  servers.push(server);
  await new Promise<void>((resolve) =>
    server.listen(port, "127.0.0.1", resolve),
  );
  const client = withFamilyNames(new Client({ name: "ratio-qualification", version: "1" }));
  clients.push(client);
  await client.connect(
    new StreamableHTTPClientTransport(new URL(base + "/mcp")),
  );
  return { base, client };
}
const spec = {
  schemaVersion: 2,
  rows: [
    {
      id: "start",
      cells: [
        { kind: "number", value: "3" },
        { kind: "number", value: "2" },
      ],
    },
    {
      id: "target",
      cells: [{ kind: "number", value: "1" }, { kind: "answer-line" }],
    },
  ],
  mode: "annotated",
  transitions: [
    { from: "start", to: "target", operation: "divide", factor: "3" },
  ],
};
type Output = {
  envelope: RatioEnvelope;
  contentHash: string;
  printVerified: boolean;
  description: string;
  warnings: string[];
  editorUrl: string;
  downloads: Record<string, { url: string }>;
  printRaster: { width: number; height: number };
};
describe("ratio tools on the shared real MCP service", () => {
  it("creates, downloads and revises a three-column table through the real protocol", async () => {
    const { client } = await start();
    const caps = await client.callTool({
      name: "ratio_table_capabilities",
      arguments: {},
    });
    expect(caps.structuredContent).toMatchObject({
      columns: 2,
      supportedColumns: [1, 2, 3],
      rendererVersions: ["ratio-2"],
    });
    const reply = await client.callTool({
      name: "create_ratio_table",
      arguments: {
        ...spec,
        schemaVersion: 2,
        rows: spec.rows.map((row, index) => ({
          ...row,
          cells: [
            ...row.cells,
            index ? { kind: "answer-line" } : { kind: "number", value: "6" },
          ],
        })),
      },
    });
    expect(reply.isError).not.toBe(true);
    const data = reply.structuredContent as Output;
    expect(reply.structuredContent).toMatchObject({
      rendererVersion: "ratio-2",
      envelope: { schemaVersion: 2 },
    });
    expect(data.envelope.document.rows[1].cells[2]).toEqual({
      kind: "answer-line",
    });
    const svgResponse = await fetch(data.downloads.svg.url);
    expect(svgResponse.status).toBe(200);
    const svg = await svgResponse.text();
    expect(svg).toContain("<title>Ratio table</title>");
    expect(svg).not.toContain("<text");
    expect(svg).toMatch(/width="[\d.]+cm"/);
    const png = new Uint8Array(
      await (await fetch(data.downloads.png.url)).arrayBuffer(),
    );
    verifyPrintBytes(png, data.printRaster.width, data.printRaster.height);
    const filled = await client.callTool({
      name: "revise_ratio_table",
      arguments: {
        envelope: data.envelope,
        baseHash: data.contentHash,
        operations: [{ op: "fill_next_row", from: "start", overwrite: true }],
      },
    });
    expect(filled.isError).not.toBe(true);
    expect(
      (filled.structuredContent as Output).envelope.document.rows[1].cells[2],
    ).toEqual({ kind: "number", value: "2" });
  });
  it("advertises homogeneous array schemas for ChatGPT imports", async () => {
    const { client } = await start();
    const tools = (await client.listTools()).tools;
    const caps = (await client.callTool({ name: "ratio_table_capabilities", arguments: {} })).structuredContent as { specSchema: { properties: Record<string, unknown> }; operationsSchema: unknown };
    function inspect(schema: unknown, path: string) {
      if (!schema || typeof schema !== "object") return;
      if (Array.isArray(schema)) {
        schema.forEach((value, index) => inspect(value, `${path}[${index}]`));
        return;
      }
      const node = schema as Record<string, unknown>;
      expect(node, path).not.toHaveProperty("prefixItems");
      expect(node, path).not.toHaveProperty("additionalItems");
      if (node.type === "array") {
        expect(node.items, `${path}.items`).toBeTypeOf("object");
        expect(Array.isArray(node.items), `${path}.items`).toBe(false);
      }
      Object.entries(node).forEach(([key, value]) =>
        inspect(value, `${path}.${key}`),
      );
    }
    for (const tool of tools) {
      inspect(tool.inputSchema, `${tool.name}.inputSchema`);
      inspect(tool.outputSchema, `${tool.name}.outputSchema`);
    }
    inspect(caps.specSchema, "ratio specSchema");
    inspect(caps.operationsSchema, "ratio operationsSchema");
    const properties = caps.specSchema.properties;
    expect(properties.headings).toMatchObject({ minItems: 1, maxItems: 3 });
    expect(properties.rows).toMatchObject({
      items: { properties: { cells: { minItems: 1, maxItems: 3 } } },
    });
  });
  it("still refuses incomplete or extra columns and headings over MCP", async () => {
    const { client } = await start();
    const headings = [
      { text: "x", italic: true, direction: "right" },
      { text: "y", italic: true, direction: "up" },
    ];
    for (const count of [0, 1, 3]) {
      const cells = Array.from({ length: count }, () => ({ kind: "empty" }));
      const invalidCells = await client.callTool({
        name: "create_ratio_table",
        arguments: { ...spec, rows: [{ cells }, spec.rows[1]] },
      });
      expect(invalidCells.isError, `cells count ${count}`).toBe(true);
      const invalidHeadings = await client.callTool({
        name: "create_ratio_table",
        arguments: {
          ...spec,
          headings: Array.from({ length: count }, () => headings[0]),
        },
      });
      expect(invalidHeadings.isError, `headings count ${count}`).toBe(true);
    }
    const valid = await client.callTool({
      name: "create_ratio_table",
      arguments: { ...spec, headings },
    });
    expect(valid.isError).not.toBe(true);
    const data = valid.structuredContent as Output;
    for (const operation of [
      { op: "set_headings", headings: [...headings, headings[0], headings[0]] },
      { op: "add_row", after: "target", row: { id: "third", cells: [] } },
      { op: "set_cell", rowId: "target", column: 1, cell: { kind: "number" } },
      {
        op: "set_cell",
        rowId: "target",
        column: 1,
        // A left-out cell keeps its value (22 Nov 2026), but never an empty one.
        cell: { kind: "empty", value: "" },
      },
    ]) {
      const invalid = await client.callTool({
        name: "revise_ratio_table",
        arguments: {
          envelope: data.envelope,
          baseHash: data.contentHash,
          operations: [operation],
        },
      });
      expect(invalid.isError, operation.op).toBe(true);
    }
  }, 15000);
  it("discovers, preserves a pupil blank, downloads all formats and explicitly fills a revision", async () => {
    const { base, client } = await start();
    const tools = (await client.listTools()).tools;
    expect(tools.map((t) => t.name)).toEqual([
      "diagram_capabilities",
      "create_diagram",
      "revise_diagram",
      "check_diagram_placement",
      "download_diagram_bundle",
      "get_diagram_svg",
      "worksheet_capabilities",
      "create_worksheet",
      "create_booklet",
      "question_engine",
    ]);
    const caps = await client.callTool({
      name: "ratio_table_capabilities",
      arguments: {},
    });
    expect(caps.structuredContent).toMatchObject({
      supportedColumns: [1, 2, 3],
      rows: { minimum: 1, maximum: 6 },
      printDpi: 600,
    });
    const reply = await client.callTool({
      name: "create_ratio_table",
      arguments: spec,
    });
    expect(reply.isError).not.toBe(true);
    const data = reply.structuredContent as Output;
    expect(data.envelope.document.rows[1].cells[1]).toEqual({
      kind: "answer-line",
    });
    expect(data.description).not.toContain("2/3");
    expect(data.contentHash).toBe(await ratioHash(data.envelope));
    expect(data.editorUrl).toContain("/tools/ratio-table#ratio-table=");
    expect(data.printVerified).toBe(true);
    for (const format of ["json", "svg", "png"]) {
      const response = await fetch(data.downloads[format].url);
      expect(response.status).toBe(200);
      expect(response.headers.get("content-disposition")).toContain(
        `maths-ratio-table.${format}`,
      );
      if (format === "json")
        expect(await response.json()).toEqual(data.envelope);
      else if (format === "png")
        verifyPrintBytes(
          new Uint8Array(await response.arrayBuffer()),
          data.printRaster.width,
          data.printRaster.height,
        );
      else {
        const svg = await response.text();
        expect(svg).toContain("<title>Ratio table</title>");
        expect(svg).not.toContain("Coordinate graph");
        expect(svg).not.toContain("<text");
        expect(svg).toMatch(/width="[\d.]+cm"/);
      }
    }
    const revise = await client.callTool({
      name: "revise_ratio_table",
      arguments: {
        envelope: data.envelope,
        baseHash: data.contentHash,
        operations: [{ op: "fill_next_row", from: "start", overwrite: true }],
      },
    });
    expect(revise.isError).not.toBe(true);
    const filled = revise.structuredContent as Output;
    expect(filled.envelope.document.rows[1].cells[1]).toEqual({
      kind: "number",
      value: "2/3",
    });
    expect(describeRatio(data.envelope)).not.toContain("2/3");
    const stale = await client.callTool({
      name: "revise_ratio_table",
      arguments: {
        envelope: filled.envelope,
        baseHash: data.contentHash,
        operations: [],
      },
    });
    expect(stale.isError).toBe(true);
    const graph = await client.callTool({
      name: "create_graph",
      arguments: { schemaVersion: 1, objects: [] },
    });
    expect(graph.isError).not.toBe(true);
    expect(await (await fetch(base + "/healthz")).json()).toMatchObject({
      rendererVersion: "graph-1",
      ratioRendererVersion: "ratio-2",
    });
  }, 30000);
  it("retains intentional mistakes and returns warnings without printing corrected answers", async () => {
    const { client } = await start();
    const wrong = structuredClone(spec);
    wrong.rows[1].cells[1] = { kind: "number", value: "7" };
    const reply = await client.callTool({
      name: "create_ratio_table",
      arguments: wrong,
    });
    expect(reply.isError).not.toBe(true);
    const data = reply.structuredContent as Output;
    expect(data.warnings.join(" ")).toContain("The values are kept as typed");
    expect(data.envelope.document.rows[1].cells[1]).toEqual({
      kind: "number",
      value: "7",
    });
    expect(data.description).not.toContain("2/3");
  }, 15000);
  it("serves the pupil and answers copies of hidden answers through create_diagram and signed links", async () => {
    const { client } = await start();
    const spec = { columns: ["x →", "y ↓"], table: [["2", "6"], ["1", "[37]"]], steps: ["[÷ 2]"] };
    const copies: Record<string, { description: string; svg: string; name: string | null }> = {};
    for (const view of ["pupil", "answer"] as const) {
      const reply = await client.callTool({
        name: "create_diagram",
        arguments: { kind: "ratio-table", spec, ...(view === "answer" ? { outputView: view } : {}) },
      });
      expect(reply.isError).not.toBe(true);
      const data = reply.structuredContent as Output & { outputView: string; summary: string };
      expect(data.outputView).toBe(view);
      // The envelope stays the pupil source in both.
      expect(data.envelope.document.rows[1].cells[1]).toEqual({ kind: "hidden", value: "37" });
      const response = await fetch(data.downloads.svg.url);
      expect(response.status).toBe(200);
      copies[view] = {
        description: data.summary,
        svg: (await response.text()).toLowerCase(),
        name: response.headers.get("content-disposition"),
      };
    }
    expect(copies.pupil.description).not.toContain("37");
    expect(copies.answer.description).toContain("37");
    expect(copies.pupil.svg).not.toContain("#cc0000");
    expect(copies.answer.svg).toContain("#cc0000");
    expect(copies.pupil.name).toContain('filename="maths-ratio-table.svg"');
    expect(copies.answer.name).toContain('filename="maths-ratio-table-answers.svg"');
  }, 15000);
  it("refuses tampering, expiry, cross-kind reuse and signed foreign token fields", () => {
    const ratios = new RatioDownloads(
        "https://example.com",
        { test: key },
        "test",
      ),
      graphs = new Downloads("https://example.com", { test: key }, "test");
    const ratioUrl = new URL(ratios.link(emptyRatioTable(), "json", 0).url);
    expect(() => ratios.verify(ratioUrl, 8 * 24 * 60 * 60 * 1000)).toThrow(
      /expired/,
    );
    const graphUrl = new URL(
      graphs.link(createGraph({ schemaVersion: 1, objects: [] }), "json").url,
    );
    expect(() => ratios.verify(graphUrl)).toThrow(/invalid/);
    expect(() =>
      graphs.verify(new URL(ratios.link(emptyRatioTable(), "json").url)),
    ).toThrow(/invalid/);
    const url = new URL(ratios.link(createRatioTable(spec), "png").url);
    url.searchParams.set("signature", "a".repeat(43));
    expect(() => ratios.verify(url)).toThrow(/signature/);
    const token = unpackToken(ratioUrl.searchParams.get("token")!) as Record<string, unknown>;
    token.graph = token.envelope;
    const malformed = packToken(token);
    ratioUrl.searchParams.set("token", malformed);
    ratioUrl.searchParams.set(
      "signature",
      createHmac("sha256", key).update(malformed).digest("base64url"),
    );
    expect(() => ratios.verify(ratioUrl, 0)).toThrow(/invalid/);
  });
});
