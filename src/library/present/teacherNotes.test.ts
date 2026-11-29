import { describe, expect, it } from "vitest";
import { A4, MISCONCEPTION, misconceptionBoxes } from "../../../packages/resource-core/src/booklet-render";
import { ALL_NOTES, BAND, NO_NOTES, askParts, bandText, noteBoxes, toggleAllNotes } from "./teacherNotes";

const MM = 72 / 25.4;
const page = { width: 595.28, height: 841.89 };
const at = (str: string, xmm: number, ymm: number) => ({ str, transform: [1, 0, 0, 1, xmm * MM, page.height - ymm * MM] });

describe("Present teacher notes", () => {
  it("reads the misconception band where the booklet renderer puts it", () => {
    expect(BAND.top).toBeCloseTo(MISCONCEPTION.top - 0.3);
    expect(BAND.bottom).toBeCloseTo(MISCONCEPTION.top + MISCONCEPTION.h + 0.3);
    expect(BAND.left).toBeCloseTo(A4.marginX - 0.3);
    expect(BAND.right).toBeCloseTo(A4.page.width - A4.marginX + 0.3);
  });
  it("splits the band into Watch for and Ask, leaving out the page number and the rest of the page", () => {
    const items = [at("Watch for", 15, 287), at("change in x ÷ change in y.", 32, 287), at("Page 5", 105, 290.5), at("Ask:", 120, 287), at("which way is the line going?", 128, 287), at("Q3 answer 2", 40, 100)];
    expect(bandText(items, page)).toEqual({ watch: "change in x ÷ change in y.", ask: "which way is the line going?" });
  });
  it("finds nothing on a footer without a misconception", () => {
    expect(bandText([at("Page 4", 105, 290.5), at("STOP", 20, 288)], page)).toEqual({});
  });
});

describe("teacher note ticks", () => {
  it("T turns every kind off if any shows, else all on", () => {
    expect(toggleAllNotes({ ncetm: false, watch: true, ask: false })).toEqual(NO_NOTES);
    expect(toggleAllNotes(NO_NOTES)).toEqual(ALL_NOTES);
  });
  it("splits an Ask note's question from its source", () => {
    expect(askParts("How far up for 1 right? Source: Examiner report June 2018 3H Q12")).toEqual({ question: "How far up for 1 right?", source: "Examiner report June 2018 3H Q12" });
    expect(askParts("Which way is the line going?")).toEqual({ question: "Which way is the line going?", source: undefined });
  });
  it("puts the Watch for and Ask boxes either side of the page number, as printed", () => {
    const { watch, ask } = noteBoxes(), mm = 72 / 25.4;
    expect(watch.x / mm).toBeCloseTo(12);
    expect((ask.x + ask.w) / mm).toBeCloseTo(198);
    expect(watch.y / mm).toBeCloseTo(MISCONCEPTION.top);
    expect(watch.h / mm).toBeCloseTo(MISCONCEPTION.h);
    const [left, right] = misconceptionBoxes();
    expect(watch.x / mm).toBeCloseTo(A4.marginX + left.x);
    expect(ask.x / mm).toBeCloseTo(A4.marginX + right.x);
    expect(watch.w / mm).toBeCloseTo(left.w);
  });
});
