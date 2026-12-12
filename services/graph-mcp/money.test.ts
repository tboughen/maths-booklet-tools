// @vitest-environment node
import { afterEach, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createServer } from "node:net";
import type { Server } from "node:http";
import { graphService } from "./server";
import type { Envelope } from "../../packages/money-core/src/index";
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
    keys: { test: "money-synthetic-key-only-for-tests" },
    activeKey: "test",
  });
  servers.push(server);
  await new Promise<void>((r) => server.listen(port, "127.0.0.1", r));
  const client = new Client({ name: "money-test", version: "1" });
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

it("creates true-size coins with a hidden total, never adds it up, and prints verified pupil and answers files", async () => {
  const { client } = await start();
  const caps = await client.callTool({ name: "diagram_capabilities", arguments: { kind: "money" } });
  expect(JSON.stringify(caps.content)).toContain("set_faces");
  const r = await call(client, "create_diagram", {
    kind: "money",
    spec: { items: [{ type: "coin", coin: "10p" }, { type: "coin", coin: "5p", face: "heads" }, { type: "note", note: "£5", label: "" }], total: { value: { text: "£5.15", hidden: true } } },
  });
  const d = r.envelope.document;
  expect(d.items.map((i) => (i.type === "space" ? i.answer : i.label))).toEqual([
    { text: "", show: "omit" },
    { text: "", show: "omit" },
    { text: "", show: "show" },
  ]);
  expect(d.total).toEqual({ word: "Total", value: { text: "£5.15", show: "hidden" } });
  expect(r.outputView).toBe("pupil");
  expect(r.editorUrl).toMatch(/^https:\/\/mathsdock\.co\.uk\/tools\/money#money=/);
  const png = new Uint8Array(await (await fetch(r.downloads.png.url)).arrayBuffer());
  verifyPrintBytes(png, r.printRaster.width, r.printRaster.height);
  const pupil = await (await fetch(r.downloads.svg.url)).text();
  expect(pupil).not.toContain("£5.15");
  expect(pupil).not.toContain("#cc0000");
  const answers = await call(client, "revise_diagram", { kind: "money", envelope: r.envelope, baseHash: r.contentHash, operations: [], outputView: "answer" });
  const answerSvg = await (await fetch(answers.downloads.svg.url)).text();
  expect(answerSvg).toContain("#cc0000");

  const turned = await call(client, "revise_diagram", {
    kind: "money",
    envelope: r.envelope,
    baseHash: r.contentHash,
    operations: [{ op: "set_faces", faces: "value" }, { op: "set_label", itemId: "m1", text: "10p", show: "show" }],
  });
  expect(turned.envelope.document.items.every((i) => i.type !== "coin" || i.face === "value")).toBe(true);
  expect(turned.envelope.document.total?.value).toEqual({ text: "£5.15", show: "hidden" });
}, 30000);
