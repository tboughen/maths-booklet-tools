import { describe, expect, it } from "vitest";
import { colourFrames, MODEL_COLOUR } from "./modelColour";

const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg"><g stroke="#202224">${body}</g></svg>`;
const line = '<line x1="0" y1="0" x2="9" y2="9"/>';
const right = '<line x1="0" y1="9" x2="5" y2="9"/>';
const cross = '<path d="M1 1L2 2"/>';
const table = (cells: string) => `<svg aria-label="Ratio table"><path class="ratio-rules" d="M0 0H9"/>${cells}</svg>`;
const cell = (column: number, v: string) => `<g class="ratio-cell" data-column="${column}"><text>${v}</text></g>`;

describe("Model board colour", () => {
  it("paints what each step added in the step's colour, and keeps it in later frames", () => {
    const frames = [
      { svg: svg(line), stage: "start" as const },
      { svg: svg(line + cross), stage: "points" as const },
      { svg: svg(line + cross + right), stage: "right" as const },
      { svg: svg(line + cross + right + table(cell(0, "2") + cell(1, "6"))), stage: "row" as const },
    ];
    const out = colourFrames(frames);
    expect(out[0]).toBe(frames[0].svg);
    expect(out[1]).toContain(`stroke="${MODEL_COLOUR.points}"`);
    expect(out[1]).not.toContain(MODEL_COLOUR.right);
    expect(out[2]).toContain(`stroke="${MODEL_COLOUR.points}"`);
    expect(out[2]).toContain(`stroke="${MODEL_COLOUR.right}"`);
    // The question's own line never changes colour; the table's x column is blue and its y column green, its rules stay.
    expect(out[3]).toMatch(/<line x1="0" y1="0" x2="9" y2="9"\/>/);
    expect(out[3]).toMatch(new RegExp(`data-column="0"><text fill="${MODEL_COLOUR.right}"`));
    expect(out[3]).toMatch(new RegExp(`data-column="1"><text fill="${MODEL_COLOUR.up}"`));
    expect(out[3]).toMatch(/class="ratio-rules" d="M0 0H9"\/>/);
  });

  it("paints with an inline style too, so the site's own graph styles cannot win", () => {
    const out = colourFrames([{ svg: svg(line), stage: "start" }, { svg: svg(line + cross), stage: "points" }]);
    expect(out[1]).toContain(`style="stroke:${MODEL_COLOUR.points}"`);
  });
});
