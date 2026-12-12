import { describe, expect, it } from "vitest";
import { a7Booklet, exampleLessonSource } from "./booklet-fixtures";
import { validateBooklet, type Booklet } from "./booklet";
import { itemGroup, launchSpots, modelPictures, normalCard, readLaunchSource } from "./booklet-launch";
import { modelCard, modelSection, quietScaling } from "./booklet-model";

// The model lesson (A7.03, positive gradients): a worked section with its Worked example and Our turn, then Your turn.
const booklet = validateBooklet({ ...structuredClone(a7Booklet), document: { ...structuredClone(a7Booklet.document), lessons: [structuredClone(exampleLessonSource) as never as Booklet["document"]["lessons"][number]] } });
const lesson = booklet.document.lessons[0];
const WORKED = lesson.sections.findIndex((s) => s.kind === "worked");
const PRACTICE = lesson.sections.findIndex((s, i) => i > WORKED && s.kind === "practice");
const base = lesson.sections[PRACTICE].cards[0];
const source = readLaunchSource({ booklet, launches: [{ section: PRACTICE, card: 0, iDo: base, weDo: base, youDo: [base, base] }] })!;
const card = (s: number, c: number) => normalCard(source, 0, s, lesson.sections[s].cards[c])!;
const graphOf = (c: ReturnType<typeof card>) => (c.items.find((i) => i.type === "diagram" && i.diagram.tool === "graph") as unknown as { diagram: { envelope: { document: { objects: { kind: string; display?: string }[] } } } }).diagram.envelope.document.objects;
const tableOf = (c: ReturnType<typeof card>) => (c.items.find((i) => i.type === "diagram" && i.diagram.tool === "ratio-table") as unknown as { diagram: { envelope: { document: { rows: { cells: { kind: string }[] }[]; transitions: { hidden?: boolean }[] } } } }).diagram.envelope.document;

describe("Model board", () => {
  it("starts from the worked section before the launched question, or the question's own worked section", () => {
    expect(modelSection(lesson.sections, PRACTICE)).toBe(WORKED);
    expect(modelSection(lesson.sections, WORKED)).toBe(WORKED);
    expect(modelSection([{ kind: "practice" }, { kind: "practice" }], 1)).toBeNull();
    // GM8.12: First steps sits between the worked pair and Your turn; the Model board still finds its stage's method.
    const gm812 = [{ kind: "check-in", endBanner: "End of check-in" }, { kind: "worked", startBanner: "Stage 1" }, { kind: "practice" }, { kind: "practice" },
      { kind: "diagnostic", endBanner: "End of stage 1" }, { kind: "worked", startBanner: "Stage 2" }, { kind: "practice" }, { kind: "challenge" }, { kind: "practice" }];
    expect([2, 3, 4].map((s) => modelSection(gm812, s))).toEqual([1, 1, 1]);
    expect(modelSection(gm812, 6)).toBe(5);
    // Never another stage's method: not past an end banner, a Check in, a Challenge or a stage starting without one.
    expect(modelSection([{ kind: "worked" }, { kind: "diagnostic", endBanner: "End of stage 1" }, { kind: "practice" }], 2)).toBeNull();
    expect(modelSection(gm812, 8)).toBeNull();
    expect(modelSection([{ kind: "worked" }, { kind: "practice", startBanner: "Stage 2" }, { kind: "practice" }], 2)).toBeNull();
    expect(modelSection([{ kind: "worked" }, { kind: "practice", startBanner: "Stage 2" }], 1)).toBeNull();
    const spot = launchSpots(source)[0];
    expect(spot.model).toMatchObject({ section: WORKED, title: "Worked example" });
    expect(spot.model?.cards.map((c) => c.title)).toEqual(["Worked example", "Our turn"]);
    expect(spot.model?.cards.every((c) => c.side >= 1 && c.side <= spot.sides)).toBe(true);
  });

  it("opens a worked example blank and puts back one thing each step, the answer last", () => {
    const m = modelCard(card(WORKED, 0), true);
    expect(m.steps).toHaveLength(4);
    expect(m.frames.map((f) => f.stage)).toEqual(["start", "points", "right", "up", "row", "scale", "answer"]);
    expect(m.frames.map((f) => f.step)).toEqual([-1, 0, 1, 1, 2, 3, 3]);
    const first = m.frames[0].card, last = m.frames.at(-1)!.card;
    // The booklet's own layout: the steps stay where they print.
    expect(first.items.map((i) => i.type)).toEqual(card(WORKED, 0).items.map((i) => i.type));
    expect(graphOf(first).map((o) => o.kind)).toEqual(["straight"]);
    expect(graphOf(last)).toHaveLength(5);
    expect(tableOf(first).rows.flatMap((r) => r.cells.map((c) => c.kind))).toEqual(["hidden", "hidden", "hidden", "hidden"]);
    expect(tableOf(first).transitions[0].hidden).toBe(true);
    expect(m.frames[0].quiet).toBe(true);
    expect(m.frames.at(-1)!.quiet).toBe(false);
    expect(tableOf(last).rows.flatMap((r) => r.cells.map((c) => c.kind))).toEqual(["number", "number", "number", "number"]);
    expect(first.items.at(-1)).toMatchObject({ type: "text", text: "**Gradient =**" });
    expect(last.items.at(-1)).toMatchObject({ type: "text", text: "**Gradient = 2**" });
  });

  it("opens Our turn as pupils see it and fills a row of blanks each step, then writes the answer in", () => {
    const m = modelCard(card(WORKED, 1), false);
    expect(m.frames.map((f) => f.stage)).toEqual(["start", "row", "scale", "answer"]);
    expect(tableOf(m.frames[0].card).rows.flatMap((r) => r.cells.map((c) => c.kind))).toEqual(["hidden", "hidden", "number", "hidden"]);
    expect(tableOf(m.frames[1].card).rows.flatMap((r) => r.cells.map((c) => c.kind))).toEqual(["number", "number", "number", "hidden"]);
    expect(tableOf(m.frames[2].card).transitions[0].hidden).toBeUndefined();
    expect(m.frames.at(-1)!.card.items.at(-1)).toMatchObject({ type: "answerLine", given: true });
  });

  it("draws every frame of a card at one size, in the pupil copy, without the card's frame", () => {
    for (const [s, c, blank] of [[WORKED, 0, true], [WORKED, 1, false], [PRACTICE, 0, false]] as const) {
      const p = modelPictures(source, 0, s, lesson.sections[s].cards[c], blank)!;
      expect(p.frames.length).toBeGreaterThan(1);
      expect(new Set(p.frames.map((f) => `${f.width}x${f.height}`)).size).toBe(1);
      for (const f of p.frames) expect(f.svg).not.toContain('stroke="#7f8a98"');
    }
    const we = modelPictures(source, 0, WORKED, lesson.sections[WORKED].cards[0], true)!;
    expect(we.frames[0].svg).not.toContain("ratio-scaling-arrow");
    expect(we.frames.at(-1)!.svg).toContain("ratio-scaling-arrow");
  });

  it("takes only a bold written answer for the answer line, never a statement with an equals sign", () => {
    const we = card(WORKED, 0);
    const plain = { ...we, items: [...we.items, { type: "text", text: "Find the gradient of y = 2x + 1" }] } as typeof we;
    const frames = modelCard(plain, true).frames;
    expect(frames[0].card.items.at(-1)).toMatchObject({ type: "text", text: "Find the gradient of y = 2x + 1" });
    expect(frames.filter((f) => f.stage === "answer")).toHaveLength(1);
  });

  it("leaves a table's arrows and hidden operation slots off", () => {
    expect(quietScaling('<g class="ratio-scaling-arrow"><path d="M0 0"/></g><g class="ratio-operation" data-hidden="true"><path d="M1 1"/></g><g class="ratio-operation"><text>÷ 2</text></g>')).toBe('<g class="ratio-operation"><text>÷ 2</text></g>');
  });

  it("builds up lettered parts and working lines in print order, without moving anything (8 Dec 2026)", () => {
    const part = (text: string, ...items: unknown[]) => ({ type: "part", text, items });
    const worked = {
      title: "Worked example",
      items: [
        { type: "text", text: "The graph shows the cost of hiring a bike." },
        { type: "space", kind: "working", heightMm: 8 },
        { type: "text", text: "1 square up is £10." },
        part("Write down the cost at the start.", { type: "text", text: "0 hours: **£10**." }),
        part("Write down the cost for 2 hours.", { type: "text", text: "**£20**." }),
      ],
    } as unknown as Parameters<typeof modelCard>[0];
    const w = modelCard(worked, true);
    expect(w.frames.map((f) => f.stage)).toEqual(["start", "line", "line", "answer"]);
    expect(w.frames.map((f) => f.hide ?? [])).toEqual([["2", "3.0", "4.0"], ["3.0", "4.0"], ["4.0"], []]);
    const ours = { title: "Our turn", items: [worked.items[0], part("Write down the cost at the start.", { type: "answerLine", prefix: "", suffix: "", answer: "10", inline: true }), part("For how long?", { type: "answerLine", prefix: "", suffix: "hours", answer: "3", inline: true })] } as unknown as Parameters<typeof modelCard>[0];
    const o = modelCard(ours, false);
    expect(o.frames.map((f) => f.stage)).toEqual(["start", "reveal", "reveal"]);
    expect(o.frames.map((f) => f.show ?? [])).toEqual([[], ["1.0"], ["1.0", "2.0"]]);
    // Every frame is the printed card: hiding and writing in never change an item.
    expect(o.frames.every((f) => JSON.stringify(f.card.items) === JSON.stringify(ours.items))).toBe(true);
  });

  it("finds an item's whole marked group, nested groups included", () => {
    const svg = '<g data-item="1"><g><text>a</text></g><g data-item="1.0"></g></g><g data-item="2"></g>';
    const at = itemGroup(svg, "1")!;
    expect(svg.slice(at[0], at[1])).toBe('<g data-item="1"><g><text>a</text></g><g data-item="1.0"></g></g>');
    expect(itemGroup(svg, "3")).toBeNull();
  });
});

describe("Model board constructions (Tim, 12 Dec 2026)", () => {
  const question = (worked: boolean) => ({ type: "diagram", diagram: { tool: "construction", spec: { widthCm: 8.2, heightCm: 8.5, grid: "none",
    points: [{ id: "A", x: 0.6, y: 4.2, labelAt: "w" }, { id: "B", x: 7.6, y: 4.2, labelAt: "e" }, { id: "M", x: 4.1, y: 4.2, labelAt: "se", answer: !worked }],
    objects: [{ type: "segment", from: "A", to: "B" }],
    constructions: [{ type: "perpendicular-bisector", a: "A", b: "B", radius: 4.5, answer: !worked }], ...(worked ? { worked: true } : {}) } } });
  const steps = { type: "steps", steps: ["Compasses: more than half of *AB*.", "Arcs from *A*.", "Same radius: arcs from *B*.", "Join the crossings.", "Mark *M*."].map((text, i) => ({ label: `${i + 1}`, text })) };
  const consBooklet = (() => {
    const b = structuredClone(booklet);
    const sec = b.document.lessons[0].sections[WORKED];
    const [e, o] = sec.cards;
    sec.cards = [{ ...e, items: [{ type: "text", text: "*AB* = 7 cm. Construct the perpendicular bisector of *AB*." }, question(true), steps] },
      { ...o, items: [{ type: "text", text: "*AB* = 7 cm. Construct the perpendicular bisector of *AB*." }, question(false), steps] }] as never;
    return validateBooklet(b);
  })();
  const consSource = readLaunchSource({ booklet: consBooklet, launches: [{ section: PRACTICE, card: 0, iDo: base, weDo: base, youDo: [base, base] }] })!;
  const consCard = (c: number) => normalCard(consSource, 0, WORKED, consBooklet.document.lessons[0].sections[WORKED].cards[c])!;

  it("builds a worked example's construction a pupil's step at a time, with the tools' moves", () => {
    const m = modelCard(consCard(0), true);
    const built = m.frames.filter((f) => f.moves);
    // Arcs from A, arcs from B, the line.
    expect(built.map((f) => f.moves!.moves.map((x) => x.kind)[0])).toEqual(["measure", "swing", "rule"]);
    expect(m.frames[0].hide?.filter((k) => k.startsWith("1#")).length).toBeGreaterThan(4);
    expect(m.frames.at(-1)!.hide ?? []).toEqual([]);
    // The steps light in turn, the compasses' step with the first arcs.
    expect(built.map((f) => f.step)).toEqual([1, 2, 3]);
  });

  it("draws the parts on the board, left off until their step", () => {
    const pictures = modelPictures(consSource, 0, WORKED, consCard(0), true)!;
    const arcs = (svg: string) => (svg.match(/data-part="[^"]*-arc\d"/g) ?? []).length;
    expect(arcs(pictures.frames[0].svg)).toBe(0);
    expect(arcs(pictures.frames[1].svg)).toBeGreaterThan(0);
    expect(arcs(pictures.frames[2].svg)).toBeGreaterThan(arcs(pictures.frames[1].svg));
    expect(pictures.frames.every((f) => /data-cframe=/.test(f.svg))).toBe(true);
    expect(pictures.frames[1].moves?.item).toBe("1");
    // Every frame is the same size, so ink never moves.
    expect(new Set(pictures.frames.map((f) => `${f.width}x${f.height}`)).size).toBe(1);
  });

  it("writes Our turn's construction in from the answers copy, a step at a time, M last", () => {
    const m = modelCard(consCard(1), false);
    const built = m.frames.filter((f) => f.moves);
    expect(built.at(-1)!.moves!.moves[0].kind).toBe("mark");
    expect(built[0].show).toContain("1");
    const pictures = modelPictures(consSource, 0, WORKED, consCard(1), false)!;
    expect(pictures.frames[0].svg).not.toMatch(/-arc1"/);
    expect(pictures.frames.at(-1)!.svg).toMatch(/-line"/);
  });
});
