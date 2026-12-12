// @vitest-environment node
import { afterEach, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createServer } from "node:net";
import type { Server } from "node:http";
import { graphService } from "./server";
import { renderSvg, type Envelope } from "../../packages/map-core/src/index";
import { verifyPrintBytes } from "../../packages/graph-core/src/png-bytes";

const clients: Client[] = [],
  servers: Server[] = [];
afterEach(async () => {
  await Promise.all(clients.splice(0).map((c) => c.close()));
  await Promise.all(servers.splice(0).map((s) => new Promise<void>((r) => s.close(() => r()))));
});
async function start() {
  const reserve = createServer();
  await new Promise<void>((r) => reserve.listen(0, "127.0.0.1", r));
  const port = (reserve.address() as { port: number }).port;
  await new Promise<void>((r) => reserve.close(() => r()));
  const base = `http://127.0.0.1:${port}`;
  const server = graphService({
    publicUrl: base,
    editorUrl: "https://mathsdock.co.uk/",
    keys: { test: "map-synthetic-key-only-for-tests" },
    activeKey: "test",
  });
  servers.push(server);
  await new Promise<void>((r) => server.listen(port, "127.0.0.1", r));
  const client = new Client({ name: "map-test", version: "1" });
  clients.push(client);
  await client.connect(new StreamableHTTPClientTransport(new URL(base + "/mcp")));
  return { client };
}
type Result = {
  envelope: Envelope;
  contentHash: string;
  downloads: Record<string, { url: string }>;
  printRaster: { width: number; height: number };
  editorUrl: string | null;
  outputView: string;
  warnings: string[];
};
async function call(client: Client, name: string, args: Record<string, unknown>) {
  const r = await client.callTool({ name, arguments: args });
  expect(r.isError, JSON.stringify(r.content)).not.toBe(true);
  return r.structuredContent as Result;
}

it("creates a true-size island map with a hidden scale, keeps answers off the pupil copy and prints verified files", async () => {
  const { client } = await start();
  const caps = await client.callTool({ name: "diagram_capabilities", arguments: { kind: "map" } });
  expect(JSON.stringify(caps.content)).toContain("add_feature");
  const r = await call(client, "create_diagram", {
    kind: "map",
    spec: {
      widthCm: 12,
      heightCm: 9,
      crosses: "bold",
      accuracy: "accurate",
      features: [{ type: "island", points: [[2, 2], [10, 2], [10, 7], [2, 7]], name: "Sea" }],
      points: [{ id: "A", x: 4, y: 4 }, { id: "B", x: 8, y: 5 }],
      objects: [{ id: "AB", type: "segment", from: "A", to: "B", answer: true }],
      scale: { value: "2 km", valueHidden: true },
    },
  });
  const d = r.envelope.document;
  expect(d.features).toHaveLength(1);
  expect(d.features[0]).toMatchObject({ type: "island", rough: 2, label: { text: "Sea", show: "show" } });
  expect(d.scale?.value).toEqual({ text: "2 km", show: "hidden" });
  expect(d.drawing).not.toHaveProperty("caption");
  expect(r.outputView).toBe("pupil");
  expect(r.editorUrl).toMatch(/^https:\/\/mathsdock\.co\.uk\/tools\/map#map=/);
  const png = new Uint8Array(await (await fetch(r.downloads.png.url)).arrayBuffer());
  verifyPrintBytes(png, r.printRaster.width, r.printRaster.height);
  const pupil = await (await fetch(r.downloads.svg.url)).text();
  expect(pupil).toContain('width="123mm"');
  // Downloads outline their text, so the words are checked in the saved map's own artwork.
  expect(renderSvg(r.envelope, "pupil")).not.toContain("2 km");
  expect(renderSvg(r.envelope, "answer")).toContain("2 km");
  expect(pupil).not.toContain("#cc0000");
  const answers = await call(client, "revise_diagram", { kind: "map", envelope: r.envelope, baseHash: r.contentHash, operations: [], outputView: "answer" });
  const answerSvg = await (await fetch(answers.downloads.svg.url)).text();
  expect(answerSvg).toContain("#cc0000");

  const revised = await call(client, "revise_diagram", {
    kind: "map",
    envelope: r.envelope,
    baseHash: r.contentHash,
    operations: [
      { op: "add_feature", feature: { id: "r1", type: "road", points: [[0, 1], [12, 1.5]], name: "A46" } },
      { op: "set_feature", id: d.features[0].id, fields: { rough: 3 } },
      { op: "add_point", point: { id: "C", x: 6, y: 6 } },
    ],
  });
  const n = revised.envelope.document;
  expect(n.features.map((f) => f.id)).toEqual([d.features[0].id, "r1"]);
  expect(n.features[0].rough).toBe(3);
  expect(n.features[0].seed).toBe(d.features[0].seed);
  expect(n.drawing.points.map((p) => p.id)).toEqual(["A", "B", "C"]);
  expect(n.scale?.value).toEqual({ text: "2 km", show: "hidden" });
}, 30000);

it("refuses a stale hash and a construction remove aimed at a map feature, leaving the map unchanged", async () => {
  const { client } = await start();
  const r = await call(client, "create_diagram", { kind: "map", spec: { example: "lake-and-roads" } });
  const stale = await client.callTool({ name: "revise_diagram", arguments: { kind: "map", envelope: r.envelope, baseHash: "0".repeat(64), operations: [] } });
  expect(stale.isError).toBe(true);
  const wrong = await client.callTool({
    name: "revise_diagram",
    arguments: { kind: "map", envelope: r.envelope, baseHash: r.contentHash, operations: [{ op: "remove", ids: [r.envelope.document.features[0].id] }] },
  });
  expect(wrong.isError).toBe(true);
  expect(JSON.stringify(wrong.content)).toContain("remove_feature");
}, 30000);

it("renames a hidden feature name and changes a hidden scale without revealing either", async () => {
  const { client } = await start();
  const r = await call(client, "create_diagram", {
    kind: "map",
    spec: {
      features: [{ id: "lake1", type: "lake", points: [[5, 5], [8, 5], [8, 7], [5, 7]], name: "Lake Arden", nameHidden: true }],
      scale: { value: "2 km", valueHidden: true, box: true, bar: { per: 2, unit: "km", count: 3 } },
    },
  });
  const revised = await call(client, "revise_diagram", {
    kind: "map",
    envelope: r.envelope,
    baseHash: r.contentHash,
    operations: [
      { op: "set_feature", id: "lake1", fields: { name: "Lake Ardent" } },
      { op: "set_scale", scale: { value: "3 km" } },
    ],
  });
  const d = revised.envelope.document;
  expect(d.features[0].label).toEqual({ text: "Lake Ardent", show: "hidden" });
  expect(d.scale).toMatchObject({ value: { text: "3 km", show: "hidden" }, box: true, bar: { per: 2, unit: "km", count: 3 } });
  expect(renderSvg(revised.envelope, "pupil")).not.toContain("Lake Ardent");
  const wrong = await client.callTool({ name: "revise_diagram", arguments: { kind: "map", envelope: r.envelope, baseHash: r.contentHash, operations: [{ op: "set_answer", ids: ["lake1"], answer: true }] } });
  expect(wrong.isError).toBe(true);
}, 30000);
