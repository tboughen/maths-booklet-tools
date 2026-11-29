import { describe, expect, it } from "vitest";
import { fieldProblem, fromHtml, readField, toHtml, writeField } from "./onPage";
import type { Card } from "../../packages/resource-core/src/index";

const card = {
  title: "Ezra's graph",
  items: [
    { type: "text", text: "Ezra made this table for *y* = 4*x* + 2." },
    { type: "part", text: "Which value is wrong?", items: [{ type: "answerLine", prefix: "", suffix: "", answer: "6", inline: false }] },
    { type: "steps", steps: [{ label: "", text: "Work out each *y* value." }, { label: "B", text: "Plot.", isNew: true }] },
  ],
} as unknown as Card;

describe("typing on the page", () => {
  it("reads the words at a marked place, and nothing where there are none", () => {
    expect(readField(card, "title")?.value).toBe("Ezra's graph");
    expect(readField(card, "0")?.value).toBe("Ezra made this table for *y* = 4*x* + 2.");
    expect(readField(card, "1")?.name).toBe("Question part");
    expect(readField(card, "1.0")).toBeNull();
    expect(readField(card, "2")?.value).toBe("Work out each *y* value.\nPlot.");
    expect(readField(card, "9")).toBeNull();
  });
  it("writes words back without touching answers, labels or New tags", () => {
    const next = writeField(card, "1", "Which value in the table is wrong?")!;
    expect((next.items[1] as { text: string }).text).toBe("Which value in the table is wrong?");
    expect(JSON.stringify(next.items[1])).toContain('"answer":"6"');
    const steps = writeField(card, "2", "Work out each *y*.\nPlot the points.")!.items[2] as { steps: { label: string; text: string; isNew?: true }[] };
    expect(steps.steps).toEqual([{ label: "", text: "Work out each *y*." }, { label: "B", text: "Plot the points.", isNew: true }]);
    expect((writeField(card, "0", "Two\nlines")!.items[0] as { text: string }).text).toBe("Two lines");
    expect(writeField(card, "1.0", "x")).toBeNull();
    expect(card.title).toBe("Ezra's graph");
  });
  it("says why words cannot go back: too long, or a step added or taken away", () => {
    expect(fieldProblem(readField(card, "title")!, "x".repeat(61))).toMatch(/most is 60/);
    expect(fieldProblem(readField(card, "2")!, "One\nTwo\nThree")).toMatch(/Keep 2 lines/);
    expect(fieldProblem(readField(card, "2")!, "One\nTwo")).toBe("");
  });
  it("shows maths letters in italics and turns them back into stars", () => {
    const box = document.createElement("div");
    box.innerHTML = toHtml("If *x* = 3, find 2*x* + 1 < 9.\nNext line");
    expect(box.querySelectorAll("i")).toHaveLength(2);
    expect(fromHtml(box)).toBe("If *x* = 3, find 2*x* + 1 < 9.\nNext line");
    box.innerHTML = "Draw <i>y</i> = 3<em>x</em><div>then <i> </i>join</div>";
    expect(fromHtml(box)).toBe("Draw *y* = 3*x*\nthen  join");
  });
});
