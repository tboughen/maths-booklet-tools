import { describe, expect, it } from "vitest";
import * as m from "./index";
import * as io from "./interchange";
import { examples, plainSets } from "./examples";
import { objectSvg } from "./pictures";

const one = (item: m.Item, extra: Partial<m.EarlyDocument> = {}) => m.envelopeOf(m.documentOf([item], extra));
const pupil = (e: m.Envelope) => m.renderSvg(m.forView(e, "pupil", true));
const answers = (e: m.Envelope) => m.renderSvg(m.forView(e, "answer", true));

describe("early number core", () => {
  it("draws ten frames at a fixed size: 15 mm cells", () => {
    expect(m.layout(one(m.newFrame("n1", 5))).placed[0]).toMatchObject({ w: 75, h: 15 });
    expect(m.layout(one(m.newFrame("n1", 10))).placed[0]).toMatchObject({ w: 75, h: 30 });
    expect(m.layout(one(m.newFrame("n1", 20))).placed[0]).toMatchObject({ w: 75, h: 64 });
    const svg = m.renderSvg(one(m.newFrame("n1", 10, 7)));
    // Seven counters, each with an inner ring.
    expect(svg.match(/r="5\.6"/g)).toHaveLength(7);
  });

  it("keeps empty cells, counters and hidden answer counters distinct", () => {
    const e = one({ ...m.newFrame("n1"), cells: "aaaaab??.." });
    const p = pupil(e),
      a = answers(e);
    expect(p).not.toContain(m.ANSWER_COLOUR);
    expect(p.match(/r="5\.6"/g)).toHaveLength(6);
    // The answers copy rings the two hidden cells in red; the empty cells stay empty.
    expect(a.match(new RegExp(`stroke="${m.ANSWER_COLOUR}"`, "g"))).toHaveLength(2);
    expect(m.hiddenCount(e.document.items[0])).toBe(2);
    expect(m.hasHidden(one(m.newFrame("n1", 10, 4)))).toBe(false);
  });

  it("cycles a cell and fills a frame in reading order without counting for the teacher", () => {
    let e = one(m.newFrame("n1"));
    expect(m.nextCell(".")).toBe("a");
    expect(m.nextCell("?")).toBe(".");
    e = m.setCell(e, "n1", 9, "b");
    expect((e.document.items[0] as m.Frame).cells).toBe(".........b");
    e = m.fillFrame(e, "n1", 3, 2, 1);
    expect((e.document.items[0] as m.Frame).cells).toBe("aaabb?....");
    expect(() => m.fillFrame(e, "n1", 8, 3)).toThrow(/at most 10/);
    e = m.resizeFrame(e, "n1", 5);
    expect((e.document.items[0] as m.Frame).cells).toBe("aaabb");
    expect(() => m.validate({ ...e, document: { ...e.document, items: [{ ...e.document.items[0], cells: "aaa" }] } })).toThrow();
  });

  it("lays out objects in a row, in fives and scattered, the same way every time", () => {
    const row = m.objectPlaces({ ...m.newObjects("n1", 20) });
    expect(row.w).toBeLessThanOrEqual(m.ROW_MM);
    const fives = m.objectPlaces({ ...m.newObjects("n1", 17), arrange: "fives" });
    expect(fives.places[5].x - fives.places[4].x).toBeCloseTo(m.FIVES_PITCH + 3.4, 6);
    // Ten in fives fit a half-width A4 card (89.3 mm), so two groups of five pair on one row of a booklet.
    expect(m.objectPlaces({ ...m.newObjects("n1", 10), arrange: "fives" }).w).toBeLessThanOrEqual(89.3);
    expect(fives.places[10].y).toBeGreaterThan(fives.places[9].y);
    const s1 = m.objectPlaces({ ...m.newObjects("n1", 12), arrange: "scatter", seed: 5 }),
      s2 = m.objectPlaces({ ...m.newObjects("n1", 12), arrange: "scatter", seed: 5 });
    expect(s1).toEqual(s2);
    // No two scattered objects overlap.
    for (let i = 0; i < s1.places.length; i++)
      for (let j = i + 1; j < s1.places.length; j++) expect(Math.hypot(s1.places[i].x - s1.places[j].x, s1.places[i].y - s1.places[j].y)).toBeGreaterThan(m.OBJECT_MM);
  });

  it("draws hidden answer objects only on the answers copy, in the room already left for them", () => {
    const e = one({ ...m.newObjects("n1", 5, "cube"), answer: 1, box: true });
    expect(m.layout(e).width).toBe(m.layout(m.forView(e, "answer", true)).width);
    expect(pupil(e)).not.toContain(m.ANSWER_COLOUR);
    expect(answers(e)).toContain(m.ANSWER_COLOUR);
    for (const o of m.OBJECTS) expect(() => m.renderSvg(one({ ...m.newObjects("n1", 3, o), second: 1, answer: 1 }))).not.toThrow();
  });

  it("draws everyday objects (apples, cups, trees, cars, people) inside the same 7.6 mm square as a counter", () => {
    for (const o of ["apple", "cup", "tree", "car", "person"] as const) {
      expect(m.OBJECTS).toContain(o);
      const svg = objectSvg(o, 0, 0, "#004c8c", "#2b2b2b");
      const coords = [...svg.matchAll(/[ML](-?[\d.]+) (-?[\d.]+)/g)].flatMap((c) => [Number(c[1]), Number(c[2])]);
      expect(coords.length).toBeGreaterThan(4);
      for (const v of coords) expect(Math.abs(v), o).toBeLessThanOrEqual(m.OBJECT_MM / 2 + 0.01);
      // The answer copy draws the outline only, dashed, with no fill.
      expect(objectSvg(o, 0, 0, "#004c8c", "#cc0000", true)).not.toContain("#004c8c");
    }
  });

  it("refuses impossible objects", () => {
    const bad = (i: Partial<m.Objects>) => () => one({ ...m.newObjects("n1", 5), ...i });
    expect(bad({ count: 15, answer: 6 })).toThrow(/at most 20/);
    expect(bad({ second: 6 })).toThrow(/second colour/);
    expect(bad({ ring: 3, arrange: "scatter" })).toThrow(/ring/);
    expect(bad({ count: 0, answer: 0 })).toThrow(/at least one/);
    expect(() => one({ ...m.newObjects("n1", 20), arrange: "fives", ring: 12 })).toThrow(/one row of ten/);
    expect(() => one({ ...m.newObjects("n1", 20), arrange: "fives", ring: 10 })).not.toThrow();
  });

  it("keeps part-whole circles shown, blank or hidden, and never left out", () => {
    const e = one({ ...m.newPartWhole("n1"), whole: m.value("10"), parts: [m.value("7"), m.value("3", "hidden")] });
    expect(pupil(e)).toContain(">10<");
    expect(pupil(e)).not.toContain(">3<");
    expect(answers(e)).toContain(`fill="${m.ANSWER_COLOUR}">3<`);
    expect(() => one({ ...m.newPartWhole("n1"), whole: m.value("", "omit") })).toThrow(/always drawn/);
    expect(() => one({ ...m.newPartWhole("n1"), parts: [m.value("1")] })).toThrow(/two or three/);
    const three = one({ ...m.newPartWhole("n1"), parts: [m.value("1"), m.value("2"), m.value()] });
    expect(m.circles(three.document.items[0] as m.PartWhole)).toHaveLength(4);
    expect(m.exportIssue(one({ ...m.newPartWhole("n1"), parts: [m.value("999999"), m.value()] }))).toMatch(/too wide/);
  });

  it("prints a number track's shown numbers, leaves blanks empty and hidden numbers for the answers copy", () => {
    const e = one({ ...m.newTrack("n1", 0, 20), perLine: 11, blank: [2], hidden: [13] });
    const p = pupil(e),
      a = answers(e);
    expect(p).toContain(">12<");
    expect(p).not.toContain(">13<");
    expect(p).not.toContain(">2<");
    expect(a).toContain(`fill="${m.ANSWER_COLOUR}">13<`);
    // A blank square stays blank on the answers copy: it holds no answer.
    expect(a).not.toContain(">2<");
    expect(m.layout(e).placed[0]).toMatchObject({ w: 11 * 12, h: 2 * 12 + 4 });
    let t = m.setSquare(e, "n1", 13, "blank");
    expect(t.document.items[0]).toMatchObject({ blank: [2, 13], hidden: [] });
    t = m.setTrackRange(t, "n1", 5, 10);
    expect(t.document.items[0]).toMatchObject({ blank: [], hidden: [] });
    expect(() => one({ ...m.newTrack("n1", 5, 3) })).toThrow(/smaller number/);
    expect(() => one({ ...m.newTrack("n1", 0, 10), blank: [3], hidden: [3] })).toThrow(/twice/);
    expect(() => one({ ...m.newTrack("n1", 0, 10), hidden: [12] })).toThrow(/not on the track/);
  });

  it("prints number cards with the digit, the word or both, each shown, blank, hidden or left out", () => {
    const card = (digit: m.CardPart, word: m.CardPart) => one({ ...m.newCard("n1", 17), digit, word });
    expect(pupil(card("show", "show"))).toContain(">seventeen<");
    expect(pupil(card("show", "hidden"))).not.toContain("seventeen");
    expect(answers(card("show", "hidden"))).toContain(`fill="${m.ANSWER_COLOUR}">seventeen<`);
    expect(answers(card("show", "blank"))).not.toContain("seventeen");
    expect(pupil(card("blank", "show"))).not.toContain(">17<");
    expect(pupil(card("omit", "show"))).toContain(">seventeen<");
    expect(() => card("omit", "omit")).toThrow(/digit, its word or both/);
    expect(m.NUMBER_WORDS[20]).toBe("twenty");
  });

  it("keeps blank, hidden and left-out labels distinct", () => {
    const blank = m.renderSvg(one({ ...m.newFrame("n1"), label: m.value() }));
    expect(blank).toContain('stroke-dasharray="0.1 0.9"');
    const hidden = one({ ...m.newFrame("n1"), label: m.value("7", "hidden") });
    expect(pupil(hidden)).not.toContain(">7<");
    expect(answers(hidden)).toContain(`fill="${m.ANSWER_COLOUR}">7<`);
    const out = one({ ...m.newFrame("n1"), label: m.value("7", "omit") });
    expect(answers(out)).not.toContain(">7<");
    expect(() => one({ ...m.newFrame("n1"), label: m.value("", "hidden") })).toThrow(/blank cannot hold/);
  });

  it("prints counters in colour for the board and colour booklets, grey for black and white", () => {
    const e = one({ ...m.newFrame("n1"), cells: "ab........" });
    expect(m.renderSvg(e)).toContain(m.TONES.grey.a);
    const c = m.setDocument(e, { print: "colour" });
    expect(m.renderSvg(c)).toContain(m.TONES.colour.a);
    expect(m.renderSvg(c)).toContain(m.TONES.colour.b);
    // The first counter colour is never the answer colour, so a pupil copy never looks revealed.
    expect(m.TONES.colour.a.toLowerCase()).not.toBe(m.ANSWER_COLOUR);
  });

  it("rows wrap at the page width and block export past A3", () => {
    const cards = (n: number) => m.envelopeOf(m.documentOf(Array.from({ length: n }, (_, k) => m.newCard(`n${k + 1}`, k))));
    expect(m.layout(cards(4)).content).toBeLessThanOrEqual(m.ROW_MM);
    expect(m.layout(cards(8)).placed.at(-1)!.y).toBeGreaterThan(m.layout(cards(8)).placed[0].y);
    const wide = m.setDocument(cards(7), { perRow: 6 });
    expect(m.warnings(wide)[0]).toMatch(/wider than an A4/);
    expect(m.exportIssue(wide)).toBeNull();
  });

  it("round-trips files and links", async () => {
    for (const x of examples) {
      const e = x.make(false);
      expect(m.parseFile(m.canonical(e))).toEqual(e);
      expect(m.decodeLinkHash(m.linkHash(e))).toEqual(e);
      expect(await m.hash(e)).toMatch(/^[a-f0-9]{64}$/);
      expect(m.exportIssue(e)).toBeNull();
      expect(m.layout(e).content).toBeLessThanOrEqual(m.ROW_MM);
      // Every example holds a hidden answer, and its pupil copy never shows the answer colour.
      expect(m.hasHidden(e)).toBe(true);
      expect(pupil(e)).not.toContain(m.ANSWER_COLOUR);
      const worked = x.make(true);
      expect(m.hasHidden(worked)).toBe(false);
      // The worked file draws the answers in the pupil copy itself.
      expect(m.renderSvg(worked)).not.toBe(m.renderSvg(e));
    }
    for (const x of plainSets) expect(m.exportIssue(x.make())).toBeNull();
    expect(m.editorLink(m.create(), "https://mathsdock.co.uk/tools/graph")).toMatch(/^https:\/\/mathsdock\.co\.uk\/tools\/early-number#early-number=/);
  });
});

describe("position scenes", () => {
  it("draws every allowed position on every place at a fixed size, never printing the position word", () => {
    for (const place of m.PLACES)
      for (const position of m.PLACE_POSITIONS[place])
        for (const object of m.SCENE_OBJECTS) {
          const e = one(m.newScene("n1", position, place, object));
          const s = m.layout(e).placed[0];
          // About 3 to 9 cm wide and never taller than a booklet card wants.
          expect(s.w, `${object} ${position} ${place}`).toBeGreaterThan(25);
          expect(s.w).toBeLessThanOrEqual(m.ROW_MM);
          expect(s.h).toBeLessThan(70);
          const svg = pupil(e);
          expect(svg).not.toContain(m.ANSWER_COLOUR);
          // The picture's own words never give the position away.
          for (const word of Object.values(m.POSITION_WORDS)) expect(svg).not.toMatch(new RegExp(`aria-label="[^"]*\\b${word}\\b`));
        }
    // The common scenes print about 4 to 5 cm wide.
    expect(m.layout(one(m.newScene("n1", "on"))).placed[0].w).toBeCloseTo(36.5, 0);
    expect(m.layout(one(m.newScene("n1", "under", "table", "teddy"))).placed[0].w).toBeCloseTo(46.5, 0);
  });

  it("keeps the position word a blank, a shown word or a hidden answer, like every label", () => {
    const blank = one(m.newScene("n1", "under", "table"));
    expect(blank.document.items[0].label).toEqual({ text: "", show: "show" });
    expect(pupil(blank)).toContain('stroke-dasharray="0.1 0.9"');
    expect(m.hiddenCount(blank.document.items[0])).toBe(0);
    const hidden = one({ ...m.newScene("n1", "under", "table"), label: m.value("under", "hidden") });
    expect(pupil(hidden)).not.toContain(">under<");
    expect(answers(hidden)).toContain(`fill="${m.ANSWER_COLOUR}">under<`);
    expect(m.renderSvg(m.workedVersion(hidden))).toContain(">under<");
    const shown = one({ ...m.newScene("n1", "under", "table"), label: m.value("under") });
    expect(pupil(shown)).toContain(">under<");
    // Changing the position never touches the label: the teacher's answer stays as typed.
    const moved = m.updateItem(hidden, "n1", (i) => void ((i as m.Scene).position = "on"));
    expect(moved.document.items[0].label).toEqual({ text: "under", show: "hidden" });
    expect(m.warnings(moved)[0]).toMatch(/label says "under", but the picture shows the ball on the table/);
    expect(m.warnings(hidden)).toEqual([]);
    expect(m.warnings(one({ ...m.newScene("n1", "under", "table"), label: m.value("below", "hidden") }))).toEqual([]);
  });

  it("draws behind as partly hidden by the box, in front as covering it, and in as an open box", () => {
    const svg = (position: m.Scene["position"]) => m.renderSvg(one(m.newScene("n1", position))).split("data-item")[1];
    const ballAt = (s: string) => s.indexOf('<circle cx="0" cy="-5" r="5"'),
      boxAt = (s: string) => s.indexOf("<rect");
    // Behind: the ball is drawn first, so the box covers part of it. In front: the ball is drawn over the box.
    expect(ballAt(svg("behind"))).toBeLessThan(boxAt(svg("behind")));
    expect(ballAt(svg("in-front"))).toBeGreaterThan(boxAt(svg("in-front")));
    // In: the front of the box is an outline, so the ball shows through it.
    expect(svg("in")).toMatch(/<circle cx="0" cy="-5" r="5"[^]*<rect [^>]*fill="none"/);
    expect(svg("on")).not.toMatch(/<rect [^>]*width="22" height="15" fill="none"/);
  });

  it("refuses scenes that would read two ways", () => {
    const bad = (s: Partial<m.Scene>) => () => one({ ...m.newScene("n1"), ...s });
    expect(bad({ position: "in", place: "table" })).toThrow(/box/);
    expect(bad({ position: "behind", place: "table" })).toThrow(/box for behind/);
    expect(bad({ position: "under", place: "box" })).toThrow(/under a table/);
    expect(bad({ position: "next-to", place: "shelf" })).toThrow(/shelf/);
    expect(bad({ position: "on", second: "cup" })).toThrow(/between and next to/);
    expect(() => m.validate({ ...one(m.newScene("n1")), document: { ...one(m.newScene("n1")).document, items: [{ ...m.newScene("n1"), object: "dog" }] } })).toThrow(/ball, cup, cat/);
    expect(bad({ position: "between", second: "cup" })).not.toThrow();
    expect(bad({ position: "next-to", second: "cup" })).not.toThrow();
  });

  it("puts a second object between or next to, and leaves saved files without scenes unchanged", () => {
    const between = one({ ...m.newScene("n1", "between", "box", "cat"), second: "teddy" });
    expect(m.layout(between).placed[0].w).toBeLessThan(m.layout(one(m.newScene("n1", "between", "box", "cat"))).placed[0].w);
    const next = one({ ...m.newScene("n1", "next-to", "table", "cup"), second: "apple" });
    // Next to a second object: only the two objects are drawn.
    expect(m.renderSvg(next).split("data-item")[1]).not.toMatch(/<rect|<path d="M[^"]*Z" fill="#/);
    expect(m.parseFile(m.canonical(between))).toEqual(between);
    expect(one(m.newScene("n1")).document.items[0]).not.toHaveProperty("second");
    expect(m.newItem("scene", "n1").type).toBe("scene");
  });
});

describe("early number connector", () => {
  it("creates from items with counts, cells and labels", () => {
    const e = io.create({
      spec: {
        items: [
          { type: "frame", a: 6, hidden: 4, label: { text: "4", hidden: true } },
          { type: "objects", count: 8, object: "star", arrange: "scatter" },
          { type: "part-whole", whole: "10", parts: ["6", { text: "4", hidden: true }] },
          { type: "track", start: 0, end: 20, perLine: 11, hidden: [7] },
          { type: "card", number: 12, word: "hidden" },
        ],
        print: "colour",
        letters: true,
      },
    });
    expect(e.document.items.map((i) => i.type)).toEqual(["frame", "objects", "part-whole", "track", "card"]);
    expect(e.document.items[0]).toMatchObject({ cells: "aaaaaa????", label: { text: "4", show: "hidden" } });
    expect(e.document.items[1]).toMatchObject({ box: true, seed: 1 });
    expect(e.document.items[2]).toMatchObject({ parts: [{ text: "6", show: "show" }, { text: "4", show: "hidden" }] });
    expect(() => io.create({ spec: { items: [{ type: "frame", cells: "aaaaa.....", a: 2 }] } })).toThrow(/not both/);
    expect(() => io.create({ spec: { example: "how-many", items: [{ type: "card", number: 1 }] } })).toThrow();
    expect(io.create({ spec: { example: "make-ten", worked: true } }).document.items[0].label.show).toBe("show");
  });

  it("creates position scenes with a blank for the word unless an answer is given", () => {
    const e = io.create({ spec: { items: [{ type: "scene", position: "under", place: "table", object: "teddy" }, { type: "scene", position: "between", second: "cup", label: { text: "between", hidden: true } }] } });
    expect(e.document.items[0]).toMatchObject({ type: "scene", object: "teddy", place: "table", position: "under", label: { text: "", show: "show" } });
    expect(e.document.items[1]).toMatchObject({ object: "ball", place: "box", second: "cup", label: { text: "between", show: "hidden" } });
    expect(() => io.create({ spec: { items: [{ type: "scene", position: "in", place: "shelf" }] } })).toThrow(/box/);
  });

  it("revises atomically against the base hash", async () => {
    const e = io.create({ spec: { example: "missing-numbers" } });
    const baseHash = await m.hash(e);
    const next = await io.revise({
      envelope: e,
      baseHash,
      operations: [
        { op: "set_square", itemId: "n1", number: 4, state: "show" },
        { op: "add_item", item: { type: "frame", a: 3 } },
        { op: "fill_frame", itemId: "n2", a: 5, b: 2 },
        { op: "set_cell", itemId: "n2", index: 9, cell: "?" },
        { op: "set_label", itemId: "n2", text: "", show: "show" },
        { op: "set_settings", settings: { letters: true, print: "colour" } },
      ],
    });
    expect(next.document.items[0]).toMatchObject({ hidden: [9, 13, 17] });
    expect(next.document.items[1]).toMatchObject({ cells: "aaaaabb..?", label: { text: "", show: "show" } });
    await expect(io.revise({ envelope: e, baseHash: "0".repeat(64), operations: [] })).rejects.toThrow(/stale_hash/);
    await expect(io.revise({ envelope: e, baseHash, operations: [{ op: "set_label", itemId: "n1", slot: "whole", text: "3" }] })).rejects.toThrow(/part-whole/);
  });

  it("states print facts at 11 pt and above", () => {
    const facts = io.printFacts(io.create({ spec: { example: "number-words" } }));
    expect(Math.min(...facts.referenceFeatures.textSizesPt)).toBeGreaterThanOrEqual(11);
  });
  it("draws a worked frame's answer counters in the second colour and flags a diagram too tall to print", () => {
    const e = one({ ...m.newFrame("n1", 10), cells: "aaaaaa????" });
    expect((m.workedVersion(e).document.items[0] as { cells: string }).cells).toBe("aaaaaabbbb");
    const tall = m.envelopeOf(m.documentOf(Array.from({ length: 8 }, (_, k) => ({ ...m.newTrack(`n${k + 1}`, 0, 30), perLine: 5 })), { perRow: 1 }));
    expect(m.exportIssue(tall)).toMatch(/mm tall/);
  });
  it("lines rows up from the left to compare, and rings a track number in both copies", () => {
    const rows = m.envelopeOf(m.documentOf([{ ...m.newObjects("n1"), count: 7 }, { ...m.newObjects("n2"), count: 4 }], { perRow: 1, align: "left" }));
    const [a, b] = m.layout(rows).placed;
    expect(a.x).toBe(b.x);
    const centred = m.layout(m.setDocument(rows, { align: undefined })).placed;
    expect(centred[1].x).toBeGreaterThan(centred[0].x);
    const t = one({ ...m.newTrack("n1", 0, 10), ringed: [6] });
    expect(m.renderSvg(t)).toContain("<circle");
    expect(m.renderSvg(m.forView(t, "answer", true))).toContain("<circle");
    expect(() => one({ ...m.newTrack("n1", 0, 10), ringed: [12] })).toThrow(/can't be ringed/);
    expect(one({ ...m.newTrack("n1", 0, 10), ringed: [] }).document.items[0]).not.toHaveProperty("ringed");
  });
});

describe("the picture's words in the pupil copy (review USE-01)", () => {
  const label = (e: m.Envelope) => m.renderSvg(e).match(/aria-label="([^"]*)"/)![1];
  it("never give a count the pupil writes", () => {
    const e = m.create();
    expect(label(e)).toBe("Early number: a ten frame with counters to count");
    const hidden = m.envelopeOf(m.documentOf([{ ...m.newFrame("n1", 10, 7), label: m.value("7", "hidden") }]));
    expect(label(hidden)).not.toMatch(/7/);
    const given = m.envelopeOf(m.documentOf([{ ...m.newFrame("n1", 10, 7), label: m.value("", "omit") }]));
    expect(label(given)).toBe("Early number: a ten frame with 7 counters");
    const track = m.envelopeOf(m.documentOf([{ ...m.newTrack("n1", 3, 12), hidden: [3, 12] }]));
    expect(label(track)).not.toMatch(/\b(3|12)\b/);
  });
});
