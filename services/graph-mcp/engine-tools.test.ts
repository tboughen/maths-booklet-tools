// @vitest-environment node
import { afterEach, describe, expect, it } from "vitest";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { createServer } from "node:net";
import type { Server } from "node:http";
import { graphService } from "./server";
import { a7Booklet } from "../../packages/resource-core/src/booklet-fixtures";

const servers: Server[] = [], clients: Client[] = [];
afterEach(async () => {
  await Promise.all(clients.splice(0).map((c) => c.close()));
  await Promise.all(servers.splice(0).map((s) => new Promise<void>((r) => s.close(() => r()))));
});
async function start() {
  const reservation = createServer();
  await new Promise<void>((r) => reservation.listen(0, "127.0.0.1", r));
  const port = (reservation.address() as { port: number }).port;
  await new Promise<void>((r) => reservation.close(() => r()));
  const base = "http://127.0.0.1:" + port;
  const server = graphService({ publicUrl: base, editorUrl: "https://mathsdock.co.uk/", keys: { test: "test-only-secret-".repeat(4) }, activeKey: "test" });
  servers.push(server);
  await new Promise<void>((r) => server.listen(port, "127.0.0.1", r));
  const client = new Client({ name: "engine-check", version: "1" });
  clients.push(client);
  await client.connect(new StreamableHTTPClientTransport(new URL(base + "/mcp")));
  return client;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- JSON tool replies read field by field
type Json = Record<string, any>;
const body = (r: Json): Json => JSON.parse((r.content as { text: string }[])[0].text);

describe("question_engine", () => {
  it("finds families by objective, makes a repeatable set, and the cards go into a worksheet and a booklet unchanged", async () => {
    const client = await start();
    const found = body(await client.callTool({ name: "question_engine", arguments: { search: "A4.05" } }));
    expect(found.families.map((f: Json) => f.id)).toContain("a4.05-divide-powers");
    expect(found.families[0].levels[0]).toMatch(/^1 /);
    expect(body(await client.callTool({ name: "question_engine", arguments: { search: "zebra crossing" } })).none).toMatch(/by hand/);
    const all = body(await client.callTool({ name: "question_engine", arguments: {} }));
    expect(all.found).toBeGreaterThan(50);

    const first = await client.callTool({ name: "question_engine", arguments: { family: "a4.05-divide-powers", levels: [1, 1, 2, 2], seed: "K7" } });
    expect(first.isError).toBeFalsy();
    const set = body(first);
    expect(set.cards).toHaveLength(4);
    expect(set.cards.map((c: Json) => c.made.level)).toEqual([1, 1, 2, 2]);
    expect(new Set(set.cards.map((c: Json) => c.made.key)).size).toBe(4);
    expect(set.cards.every((c: Json) => c.made.family === "a4.05-divide-powers" && c.made.version === set.version)).toBe(true);
    // The same seed gives the same cards.
    expect(body(await client.callTool({ name: "question_engine", arguments: { family: "a4.05-divide-powers", levels: [1, 1, 2, 2], seed: "K7" } })).cards).toEqual(set.cards);
    // Less help where the family offers it, saved on the card.
    const lean = body(await client.callTool({ name: "question_engine", arguments: { family: "a4.05-divide-powers", levels: [1], help: "none", seed: "K7" } }));
    expect(lean.cards[0].made.help).toBe("none");
    // A family with no help option ignores it, and its card claims no help; one that needs its layout says so.
    const plain = body(await client.callTool({ name: "question_engine", arguments: { family: "gm8.10-measure-bearing", levels: [1], help: "none", seed: "K7" } }));
    expect(plain.cards[0].made.help).toBeUndefined();
    const refused = await client.callTool({ name: "question_engine", arguments: { family: "a7.03-gradient-grid", levels: [1], help: "frame" } });
    expect(refused.isError).toBe(true);
    expect(body(refused).message).toMatch(/does not offer help "frame".*without help/);

    // The cards go into a booklet exactly as returned, and it prints with no layout issue.
    const doc = structuredClone(a7Booklet) as unknown as { document: { lessons: { sections: { kind: string; cards: unknown[] }[] }[] } };
    const practice = doc.document.lessons[0].sections.find((x) => x.kind === "practice")!;
    practice.cards = set.cards;
    const made = await client.callTool({ name: "create_booklet", arguments: { booklet: doc } });
    expect(made.isError, JSON.stringify(made.content).slice(0, 600)).toBeFalsy();
    expect((made.structuredContent as Json).issues).toEqual([]);
    expect(JSON.stringify(made.structuredContent)).toContain(set.cards[0].made.seed);
  }, 30_000);

  it("refuses an unknown family, a missing or impossible level, with the error body", async () => {
    const client = await start();
    const unknown = await client.callTool({ name: "question_engine", arguments: { family: "nope", levels: [1] } });
    expect(unknown.isError).toBe(true);
    expect(body(unknown)).toMatchObject({ code: "invalid_input", message: expect.stringMatching(/no family "nope"/) });
    expect(body(await client.callTool({ name: "question_engine", arguments: { family: "a4.05-divide-powers" } })).message).toMatch(/Give levels/);
    expect(body(await client.callTool({ name: "question_engine", arguments: { family: "a4.05-divide-powers", levels: [9] } })).message).toMatch(/level 9 does not exist/);
  });
});
