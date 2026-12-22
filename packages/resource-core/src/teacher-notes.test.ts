import { describe, expect, it } from "vitest";
import { A4, MISCONCEPTION } from "./booklet-render";
import { validateBooklet } from "./booklet";
import { bandNotes, boxNote, NOTE_BAND, noteTokens } from "./teacher-notes-read";
import { noteReadbackProblems, printedNote } from "./teacher-notes";
import { typesetForPrint, typesetText } from "./typeset";

// Text items exactly as pdf.js reads them from the live NP14.02 and A13.03 answers copies (16 December 2026).
const NP14_02 = [
  { str: "Watch for", transform: [7.99, 0, 0, 7.99, 41.67, 25.91], width: 38.34 },
  { str: "Multiplies the indices: (2 × 10", transform: [7.99, 0, 0, 7.99, 82.46, 25.91], width: 110.03 },
  { str: "3", transform: [5.61, 0, 0, 5.61, 192.49, 28.8], width: 3.47 },
  { str: ") × (3 × 10", transform: [7.99, 0, 0, 7.99, 195.96, 25.91], width: 38.66 },
  { str: "4", transform: [5.61, 0, 0, 5.61, 234.61, 28.8], width: 3.63 },
  { str: ") = 6", transform: [7.99, 0, 0, 7.99, 238.24, 25.91], width: 17.67 },
  { str: "× 10", transform: [7.99, 0, 0, 7.99, 41.67, 16.3], width: 15.83 },
  { str: "12", transform: [5.61, 0, 0, 5.61, 57.5, 19.19], width: 5.71 },
  { str: "(Kai, Q7)", transform: [7.99, 0, 0, 7.99, 65.45, 16.3], width: 32.83 },
];
const A13_03 = [
  { str: "Watch for", transform: [7.99, 0, 0, 7.99, 41.67, 25.91], width: 38.34 },
  { str: "Squares each term: (", transform: [7.99, 0, 0, 7.99, 82.46, 25.91], width: 78.88 },
  { str: "x", transform: [9.21, 0, 0, 9.21, 161.34, 25.91], width: 4.17 },
  { str: "+ 5)", transform: [7.99, 0, 0, 7.99, 167.75, 25.91], width: 15.23 },
  { str: "2", transform: [5.61, 0, 0, 5.61, 182.98, 28.8], width: 3.42 },
  { str: "as", transform: [7.99, 0, 0, 7.99, 188.65, 25.91], width: 8.71 },
  { str: "x", transform: [9.21, 0, 0, 9.21, 199.62, 25.91], width: 4.17 },
  { str: "2", transform: [5.61, 0, 0, 5.61, 203.79, 28.8], width: 3.42 },
  { str: "+ 25 (Carol,", transform: [7.99, 0, 0, 7.99, 209.45, 25.91], width: 44.57 },
  { str: "Q7).", transform: [7.99, 0, 0, 7.99, 41.67, 16.3], width: 15.85 },
];
const page = { width: 595.28, height: 841.89 };

describe("teacher notes read back from the answers PDF", () => {
  it("reads the band where the booklet renderer prints it", () => {
    expect(NOTE_BAND.top).toBeCloseTo(MISCONCEPTION.top - 0.3);
    expect(NOTE_BAND.bottom).toBeCloseTo(MISCONCEPTION.top + MISCONCEPTION.h + 0.3);
    expect(NOTE_BAND.left).toBeCloseTo(A4.marginX - 0.3);
    expect(NOTE_BAND.right).toBeCloseTo(A4.page.width - A4.marginX + 0.3);
  });
  it("keeps powers raised, never '10 3'", () => {
    expect(boxNote(NP14_02)).toBe("Watch for Multiplies the indices: (2 × 10^{3}) × (3 × 10^{4}) = 6 × 10^{12} (Kai, Q7)");
  });
  it("keeps maths letters and spaces as printed, never '( x + 5) 2'", () => {
    expect(boxNote(A13_03)).toBe("Watch for Squares each term: (*x* + 5)^{2} as *x*^{2} + 25 (Carol, Q7).");
  });
  it("splits a band into Watch for and Ask without their labels", () => {
    const ask = [
      { str: "Ask:", transform: [7.99, 0, 0, 7.99, 350, 25.91], width: 15 },
      { str: "Write 10", transform: [7.99, 0, 0, 7.99, 368, 25.91], width: 30 },
      { str: "3", transform: [5.61, 0, 0, 5.61, 398, 28.8], width: 3.47 },
      { str: "in full.", transform: [7.99, 0, 0, 7.99, 403.6, 25.91], width: 22 },
    ];
    expect(bandNotes([...NP14_02, ...ask], page)).toEqual({ watch: "Multiplies the indices: (2 × 10^{3}) × (3 × 10^{4}) = 6 × 10^{12} (Kai, Q7)", ask: "Write 10^{3} in full." });
  });
  it("finds the text size in a box of short letters and powers, and copes without widths", () => {
    const item = (str: string, size: number, x: number, y = 25.91, width?: number) => ({ str, transform: [size, 0, 0, size, x, y], ...(width === undefined ? {} : { width }) });
    const box = [item("Ask: Is", 7.99, 350, 25.91, 25), item("a", 9.21, 377, 25.91, 4.6), item("2", 5.61, 381.6, 28.8, 3.4), item("b", 9.21, 385, 25.91, 4.6), item("3", 5.61, 389.6, 28.8, 3.4), item("c", 9.21, 393, 25.91, 4.1), item("4", 5.61, 397.1, 28.8, 3.4), item("?", 7.99, 400.5, 25.91, 4)];
    expect(boxNote(box)).toBe("Ask: Is *a*^{2}*b*^{3}*c*^{4}?");
    expect(boxNote([item("Write 10", 7.99, 368), item("3", 5.61, 368 + 8 * 7.99 * 0.5, 28.8)])).toBe("Write 10^{3}");
  });
  it("reads a small item below the line as a subscript, and writes it back", () => {
    const item = (str: string, size: number, x: number, y: number, width: number) => ({ str, transform: [size, 0, 0, size, x, y], width });
    const box = [item("Ask: Is", 7.99, 350, 25.91, 25), item("h", 9.21, 377, 25.91, 4.6), item("n", 5.61, 381.6, 23.6, 3.4), item("bigger?", 7.99, 387, 25.91, 25)];
    expect(boxNote(box)).toBe("Ask: Is *h*_{n} bigger?");
    expect(noteTokens("*h*_{n+1}")).toEqual([{ kind: "maths", text: "h" }, { kind: "sub", text: "n+1" }]);
  });
  it("splits marked text back into runs for the screen", () => {
    expect(noteTokens("(*x* + 5)^{2} as 10^{−3}")).toEqual([
      { kind: "text", text: "(" },
      { kind: "maths", text: "x" },
      { kind: "text", text: " + 5)" },
      { kind: "sup", text: "2" },
      { kind: "text", text: " as 10" },
      { kind: "sup", text: "−3" },
    ]);
  });
  it("marks what the renderer prints the same way", () => {
    const m = { watch: typesetText("Squares each term: (x + 5)² as x² + 25 (Carol, Q7)."), ask: "Write 10^3 in full.", source: "This lesson, Q7" };
    expect(printedNote(m, true)).toEqual({
      left: "Watch for Squares each term: (*x* + 5)^{2} as *x*^{2} + 25 (Carol, Q7).",
      right: "Ask: Write 10^{3} in full. Source: This lesson, Q7",
    });
  });
});

describe("teacher note build check", () => {
  // A note never prints on the end-of-lesson page, so each section fills a page and each lesson ends with a challenge.
  const TALL = [1, 2].map((n) => ({ title: `Q${n}`, items: [{ type: "text", text: "Work it out." }, { type: "space", kind: "working", heightMm: 200 }] }));
  const CHALLENGE = { kind: "challenge", instruction: "Show your working.", columns: 2, cards: [{ title: "Challenge A", items: [{ type: "text", text: "Work it out." }] }] };
  const booklet = validateBooklet({
    tool: "resource",
    schemaVersion: 1,
    document: {
      kind: "booklet-a4",
      title: "Calculating",
      code: "NP14",
      notation: "maths",
      lessons: [{ title: "Multiply in standard form", code: "NP14.02", sections: [{ kind: "worked", title: "Multiply", columns: 2, cards: TALL, misconception: { watch: "Multiplies the indices: (2 × 10^3) × (3 × 10^4) = 6 × 10^12 (Kai, Q7)", ask: "How many tens?", source: "This lesson, Q7" } }, CHALLENGE] }],
    },
  });
  const want = printedNote(booklet.document.lessons[0].sections[0].misconception!, true)!;
  it("passes a note that reads back as printed", () => {
    expect(noteReadbackProblems(booklet, [{ left: "", right: "" }, want])).toEqual([]);
  });
  it("blames the note that printed wrongly, not a later one with the same Watch for", () => {
    const two = validateBooklet({ ...booklet, document: { ...booklet.document, lessons: [{ ...booklet.document.lessons[0], sections: [...[0, 1].map((k) => ({ ...booklet.document.lessons[0].sections[0], title: `Stage ${k + 1}`, startBanner: `Stage ${k + 1}`, cards: TALL, misconception: { ...booklet.document.lessons[0].sections[0].misconception!, ask: k ? "How many tens?" : "How many hundreds?" } })), CHALLENGE] }] } });
    const [a, b] = typesetForPrint(two).document.lessons[0].sections.slice(0, 2).map((sec) => printedNote(sec.misconception!, true)!);
    const problems = noteReadbackProblems(two, [{ left: a.left, right: a.right.replace("hundreds", "hundred s") }, b]);
    expect(problems.map((p) => p.where)).toEqual(["Lesson NP14.02, section 1 misconception"]);
  });
  it("fails a note Present would show differently, and one missing from the band", () => {
    const flat = { left: want.left.replace(/\^\{(\d+)\}/g, " $1"), right: want.right };
    expect(noteReadbackProblems(booklet, [flat])[0].message).toMatch(/Present would show this note differently/);
    expect(noteReadbackProblems(booklet, [{ left: "", right: "" }])[0].message).toMatch(/not in the answers PDF/);
  });
});

describe("words that are not maths letters (typesetting)", () => {
  it("leaves tens and decades upright", () => {
    expect(typesetText("How many 10s are left? The 1990s.")).toBe("How many 10s are left? The 1990s.");
    expect(typesetText("10s + 3")).toBe("10*s* + 3");
    expect(typesetText("Collects 4s + 6s as 10s.")).toBe("Collects 4*s* + 6*s* as 10*s*.");
  });
  it("leaves a square or cubic metre named on its own upright, but not m² in algebra", () => {
    expect(typesetText("Divides cm² by 100 to get m² (600 cm² as 6 m²).")).toBe("Divides cm² by 100 to get m² (600 cm² as 6 m²).");
    expect(typesetText("m² + 3")).toBe("*m*² + 3");
    expect(typesetText("What is m² when m = 4?")).toBe("What is *m*² when *m* = 4?");
    expect(typesetText("Writes m × m as 2m, not m².")).toBe("Writes *m* × *m* as 2*m*, not *m*².");
  });
});
