import { describe, expect, it } from "vitest";
import { loadPensSite, savePensSite } from "./penSync";

describe("pens on the site", () => {
  it("reads a page that is not the pens to the end, so the request closes", async () => {
    const page = () => new Response("<!doctype html><title>MathsDock</title>", { headers: { "Content-Type": "text/html" } });
    let response = page();
    expect(await loadPensSite(async () => response)).toBeUndefined();
    expect(response.bodyUsed).toBe(true);
    response = page();
    expect(await savePensSite({ schema: 1, updated: "2026-11-29T00:00:00.000Z" } as never, async () => response)).toBe(false);
    expect(response.bodyUsed).toBe(true);
  });

  it("reads the teacher's pens, or none yet", async () => {
    const json = (body: unknown) => async () => new Response(JSON.stringify(body), { headers: { "Content-Type": "application/json" } });
    expect(await loadPensSite(json({ pens: null }))).toBeNull();
    const pens = { schema: 1, updated: "2026-11-29T00:00:00.000Z" };
    expect(await loadPensSite(json({ pens }))).toEqual(pens);
  });
});
