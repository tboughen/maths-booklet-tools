import { describe, expect, it } from "vitest";
import { ANSWER_INK, emboldenAnswerText, parseRuns, textSvg } from "./text";

// Tim, 30 November 2026 (option A): answers print red, 8% larger and bolder; other text is unchanged.
describe("answer style", () => {
  it("draws answer-coloured text 8% larger with a thin red outline, and other text as before", () => {
    const answer = textSvg(parseRuns("12.5", "regular", true), 0, 0, 4, ANSWER_INK);
    expect(answer).toContain('font-size="4.32"');
    expect(answer).toContain(`stroke="${ANSWER_INK}" stroke-width="0.11"`);
    const ink = textSvg(parseRuns("12.5", "regular", true), 0, 0, 4, "#262720");
    expect(ink).toContain('font-size="4"');
    expect(ink).not.toContain("stroke");
  });
  it("emboldens a diagram's answer text, replacing stroke none, and leaves other text and strokes alone", () => {
    const svg = emboldenAnswerText(`<text stroke="none" fill="${ANSWER_INK}" font-size="40">5</text><text fill="#000" font-size="4">a</text><g fill="${ANSWER_INK}" font-size="10"><text>1</text></g><text stroke="#000" fill="${ANSWER_INK}" font-size="4">b</text>`);
    expect(svg).toBe(
      `<text stroke="${ANSWER_INK}" stroke-width="1" stroke-linejoin="round" fill="${ANSWER_INK}" font-size="40">5</text><text fill="#000" font-size="4">a</text><g fill="${ANSWER_INK}" font-size="10" stroke="${ANSWER_INK}" stroke-width="0.25" stroke-linejoin="round"><text>1</text></g><text stroke="#000" fill="${ANSWER_INK}" font-size="4">b</text>`,
    );
  });
  it("leaves a group holding shapes alone and stays fast on large groups", () => {
    const mixed = `<g fill="${ANSWER_INK}" font-size="10"><text>1</text><circle r="2"/><text>2</text></g>`;
    expect(emboldenAnswerText(mixed)).toBe(mixed);
    const big = `<g fill="${ANSWER_INK}" font-size="10">${"<text>1</text>".repeat(200)}<line/></g>`;
    const t = performance.now();
    expect(emboldenAnswerText(big)).toBe(big);
    expect(performance.now() - t).toBeLessThan(200);
  });
});
