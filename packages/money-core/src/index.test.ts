import { describe, expect, it } from "vitest";
import * as m from "./index";
import * as io from "./interchange";
import { examples, plainSets } from "./examples";

const one = (coin: m.CoinName, label = m.value("", "omit")) =>
  m.validate({ kind: "money", schemaVersion: 1, rendererVersion: m.RENDERER_VERSION, document: m.documentOf([{ ...m.newCoin("m1", coin), label }], { letters: false }) });

describe("money core", () => {
  it("draws every coin at its true diameter", () => {
    for (const c of m.COIN_NAMES) {
      const g = m.layout(one(c));
      expect(g.placed[0].w).toBeCloseTo(m.COINS[c].mm, 6);
      expect(g.placed[0].h).toBeCloseTo(m.COINS[c].mm, 6);
    }
    // The 20p is a Reuleaux heptagon of constant width 21.4 mm: its corners sit on the circle w / (2 cos(pi/14)).
    const svg = m.renderSvg(one("20p"));
    const R = 21.4 / (2 * Math.cos(Math.PI / 14));
    expect(svg).toContain(`A21.4 21.4 0 0 1`);
    expect(svg).toContain(`M0 ${String(Math.round(-R * 1000) / 1000)}`);
  });

  it("prints notes at actual size, or 60% marked Not actual size", () => {
    const e = m.validate({ ...one("10p"), document: m.documentOf([m.newNote("m1", "£20")]) });
    expect(m.layout(e).placed[0].w).toBe(139);
    expect(m.renderSvg(e)).not.toContain("Not actual size");
    const small = m.setDocument(e, { notes: "small" });
    expect(m.layout(small).placed[0].w).toBeCloseTo(83.4, 6);
    expect(m.renderSvg(small)).toContain("Not actual size");
  });

  it("keeps blank, hidden and left-out labels distinct", () => {
    const blank = m.renderSvg(one("5p", m.value()));
    expect(blank).toContain('stroke-dasharray="0.1 0.9"');
    const hidden = one("5p", m.value("5p", "hidden"));
    const pupil = m.renderSvg(m.forView(hidden, "pupil", true));
    const answer = m.renderSvg(m.forView(hidden, "answer", true));
    expect(pupil).not.toContain(">5p<");
    expect(pupil).not.toContain(m.ANSWER_COLOUR);
    expect(answer).toContain(`fill="${m.ANSWER_COLOUR}">5p<`);
    const omitted = m.renderSvg(m.forView(one("5p", m.value("5p", "omit")), "answer", true));
    expect(omitted).not.toContain(">5p<");
    expect(omitted).not.toContain("stroke-dasharray");
    // Both copies are the same size.
    expect(m.layout(m.forView(hidden, "answer")).height).toBe(m.layout(hidden).height);
  });

  it("refuses a hidden blank and never fills a total", () => {
    expect(() => one("5p", m.value("", "hidden"))).toThrow(/blank cannot hold a hidden answer/);
    const e = examples.find((x) => x.id === "how-much")!.make(false);
    expect(m.renderSvg(e)).not.toContain("18p");
    expect(m.renderSvg(m.forView(e, "answer", true))).toContain("18p");
  });

  it("heads shows no value; value side shows number and words", () => {
    const heads = m.renderSvg(m.setFaces(one("50p"), "heads"));
    expect(heads).not.toContain(">50<");
    expect(heads).toContain(">2<"); // the year, letter by letter
    const tails = m.renderSvg(one("50p"));
    expect(tails).toContain(">50<");
    expect(tails).toContain(">F<");
  });

  it("wraps rows at the page width and by items per row", () => {
    const e = plainSets.find((x) => x.id === "all-coins")!.make();
    expect(new Set(m.layout(e).placed.map((p) => Math.round(p.y))).size).toBeGreaterThan(1);
    const wide = m.validate({ ...e, document: { ...e.document, perRow: 8 } });
    expect(m.warnings(wide)[0]).toMatch(/wider than an A4 page/);
  });

  it("round-trips editor links and files", () => {
    for (const x of examples) {
      const e = x.make(false);
      expect(m.decodeLinkHash(m.linkHash(e))).toEqual(e);
      expect(m.parseFile(m.canonical(e))).toEqual(e);
    }
  });

  it("centres a total line wider than the items, never cutting it off", () => {
    const e = m.setDocument(one("5p"), { total: { word: "Total", value: m.value() } });
    const g = m.layout(e);
    expect(g.width).toBeGreaterThan(g.inner + 2);
    const word = /<text x="([-\d.]+)"[^>]*>Total<\/text>/.exec(m.renderSvg(e))!;
    expect(Number(word[1])).toBeGreaterThanOrEqual(0);
    // The coin moves to the middle with it.
    expect(g.placed[0].x + g.placed[0].w / 2).toBeCloseTo(g.width / 2, 6);
    const total = g.hits.find((h) => h.slot === "total")!;
    expect(total.x).toBeGreaterThanOrEqual(0);
    expect(total.x + total.width).toBeLessThanOrEqual(g.width + 1e-6);
  });

  it("gives a left-out label no click target in a row with no labels, so nothing hangs over the total", () => {
    const e = examples.find((x) => x.id === "how-much")!.make(false);
    const g = m.layout(e);
    expect(g.hits.filter((h) => h.slot === "label")).toEqual([]);
    for (const h of g.hits) expect(h.y + h.height).toBeLessThanOrEqual(g.height + 1e-6);
  });

  it("wraps rows on the room labels take, so a chosen row never runs past the page", () => {
    const items = Array.from({ length: 8 }, (_, k) => ({ ...m.newCoin(`m${k + 1}`, "1p"), label: m.value("one penny ab") }));
    const e = m.validate({ kind: "money", schemaVersion: 1, rendererVersion: m.RENDERER_VERSION, document: m.documentOf(items) });
    expect(m.layout(e).inner).toBeLessThanOrEqual(m.ROW_MM);
    expect(m.warnings(e)).toEqual([]);
  });

  it("refuses to add after an item that does not exist", () => {
    expect(() => m.addItem(m.create(), m.newCoin("m1"), "m9")).toThrow(/no item m9/);
    expect(m.addItem(m.create(), m.newCoin("m1", "£2"), "m1").document.items[1]).toMatchObject({ coin: "£2" });
  });

  it("uses grey tones in print and colour on request", () => {
    const e = examples.find((x) => x.id === "silver-and-gold")!.make(false);
    expect(m.renderSvg(e)).toContain("money-gold");
    expect(m.renderSvg(m.setDocument(e, { print: "colour" }))).not.toContain("money-gold");
  });
});

describe("money connector adapter", () => {
  it("creates from a spec without adding anything", () => {
    const e = io.create({ spec: { items: [{ type: "coin", coin: "£1", face: "heads", label: "" }, { type: "space", answer: { text: "5p", hidden: true } }], total: { value: "" } } });
    expect(e.document.items[0]).toMatchObject({ coin: "£1", face: "heads", label: { text: "", show: "show" } });
    expect(e.document.items[1]).toMatchObject({ type: "space", answer: { text: "5p", show: "hidden" } });
    expect(e.document.total).toEqual({ word: "Total", value: { text: "", show: "show" } });
    expect(() => io.create({ spec: { items: [{ type: "coin", coin: "3p" }] } })).toThrow();
  });

  it("revises with the exact hash only", async () => {
    const e = io.create({ spec: { example: "name-the-coins" } });
    const h = await m.hash(e);
    const r = await io.revise({ envelope: e, baseHash: h, operations: [{ op: "add_item", item: { type: "note", note: "£5" } }, { op: "set_faces", faces: "heads" }, { op: "set_settings", settings: { print: "colour", total: { word: "Total" } } }] });
    expect(r.document.items).toHaveLength(5);
    expect(r.document.items.filter((i) => i.type === "coin").every((i) => i.type === "coin" && i.face === "heads")).toBe(true);
    expect(r.document.total?.value).toEqual({ text: "", show: "show" });
    await expect(io.revise({ envelope: e, baseHash: "0".repeat(64), operations: [] })).rejects.toThrow(/stale_hash/);
  });

  it("keeps the saved total answer when a revision renames the line", async () => {
    const e = io.create({ spec: { example: "how-much" } });
    const r = await io.revise({ envelope: e, baseHash: await m.hash(e), operations: [{ op: "set_settings", settings: { total: { word: "Altogether" } } }] });
    expect(r.document.total).toEqual({ word: "Altogether", value: e.document.total!.value });
    expect(io.create({ spec: { example: "how-much", total: { word: "Altogether" } } }).document.total?.value).toEqual(e.document.total!.value);
  });
});

describe("the picture's words in the pupil copy (review USE-01)", () => {
  const label = (e: m.Envelope) => m.renderSvg(e).match(/aria-label="([^"]*)"/)![1];
  it("never name a coin or note the pupil names on its line", () => {
    const e = m.create();
    expect(label(e)).toBe("Money: a round coin to name, a round coin to name, a round coin to name, a round coin to name");
    const hidden = m.validate({ ...e, document: { ...e.document, items: e.document.items.map((i) => (i.type === "coin" ? { ...i, label: m.value(i.coin, "hidden") } : i)) } });
    expect(label(hidden)).not.toMatch(/\dp/);
    // Coins with no line to write on (a total question) are named, as the picture shows them.
    const given = m.validate({ ...e, document: { ...e.document, items: e.document.items.map((i) => ({ ...i, label: m.value("", "omit") })) } });
    expect(label(given)).toBe("Money: 1p coin, 2p coin, 5p coin, 10p coin");
  });
});
