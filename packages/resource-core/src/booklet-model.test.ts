import { describe, expect, it } from "vitest";
import { a7Booklet, exampleLessonSource } from "./booklet-fixtures";
import { validateBooklet, type Booklet } from "./booklet";
import { launchSpots, modelPictures, normalCard, readLaunchSource } from "./booklet-launch";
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
});
