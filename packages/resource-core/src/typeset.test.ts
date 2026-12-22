import { describe, expect, it } from "vitest";
import { strFromU8, unzipSync } from "fflate";
import { typesetForPrint, typesetText } from "./typeset";
import { comparativeBarCharts } from "./fixtures";
import { a7Booklet } from "./booklet-fixtures";
import { renderBooklet, renderResource, validate, validateBooklet, type Resource } from "./index";
import { writeWorksheetDocx } from "./docx";

describe("typesetting typed maths", () => {
  const cases: [string, string][] = [
    ["Solve 3x + 2 = 11.", "Solve 3*x* + 2 = 11."],
    ["Find the value of x.", "Find the value of *x*."],
    ["Work out -3 - 5", "Work out −3 − 5"],
    ["x^2 - 4x + 3 = 0", "*x*² − 4*x* + 3 = 0"],
    ["y = 2x-1", "*y* = 2*x*−1"],
    ["x >= -2 and y != 0", "*x* ≥ −2 and *y* ≠ 0"],
    ["sqrt 16 and sqrt(x)", "√16 and √(*x*)"],
    ["Area = pi r^2", "Area = π *r*²"],
    ["f(x) = x^3", "f(*x*) = *x*³"], // f upright as a function name (22 Dec 2026)
    ["A 2 x 3 grid", "A 2 × 3 grid"],
    ["a = 3 and b = -2", "*a* = 3 and *b* = −2"],
    ["Simplify 5m + 2m", "Simplify 5*m* + 2*m*"],
    ["Point A(2, -1) on the x-axis", "Point A(2, −1) on the *x*-axis"],
    ["Find a number n such that n <= 7", "Find a number *n* such that *n* ≤ 7"],
    ["the form y = mx ± c", "the form *y* = *mx* ± *c*"],
    ["x = 3 or y = 4", "*x* = 3 or *y* = 4"],
  ];
  it.each(cases)("%s", (typed, printed) => expect(typesetText(typed)).toBe(printed));

  it("leaves prose, labels, units, ordinals, ranges and other powers as typed", () => {
    for (const s of ["A length of 5 m and 3 cm", "Questions 3-5 are well-known", "(a) Write 3D shapes", "the 2nd term", "Use sin 30", "Total for Question 3 is 4 marks", "e-mail", "Q3a"]) {
      expect(typesetText(s)).toBe(s);
    }
    expect(typesetText("x^4")).toBe("*x*^4");
  });

  it("italicises a letter after a number and a comma (x = 4, y = 10), but not a unit after a number", () => {
    expect(typesetText("When x = 4, y = 10.")).toBe("When *x* = 4, *y* = 10.");
    expect(typesetText("A length of 5 m")).toBe("A length of 5 m");
    expect(typesetText("A plank is 2{1/2} m long and {3/4} m wide; its area is 1{7/8} m². Then m = 3.")).toBe("A plank is 2{1/2} m long and {3/4} m wide; its area is 1{7/8} m². Then *m* = 3.");
    expect(typesetText("y = {1/2} x + 3 and {1/2} y = 4")).toBe("*y* = {1/2} *x* + 3 and {1/2} *y* = 4");
    expect(typesetText("A pressure of 25 N/m² acts")).toBe("A pressure of 25 N/m² acts");
    expect(typesetText("(A) 38p")).toBe("(A) 38p");
    expect(typesetText("Zac says, “40p is less than 70p.”")).toBe("Zac says, “40p is less than 70p.”");
    expect(typesetText("‘x is 4’")).toBe("‘*x* is 4’");
    expect(typesetText("Mass of 1 rod =")).toBe("Mass of 1 rod =");
    expect(typesetText("Solve 3p + 2 = 11")).toBe("Solve 3*p* + 2 = 11");
    expect(typesetText("When x = 4, m = 10")).toBe("When *x* = 4, *m* = 10");
  });

  it("keeps bold, italic and fractions whole, and gives them symbols only", () => {
    expect(typesetText("**Bold x + 1** and {-3/4} of *y*")).toBe("**Bold x + 1** and {−3/4} of *y*");
    expect(typesetText("x <= 2", false)).toBe("x ≤ 2");
    // Typesetting printed text again changes nothing.
    const once = typesetText("Solve x^2 - 3x = -2");
    expect(typesetText(once)).toBe(once);
  });
});

const sheet = (notation: "plain" | "maths"): Resource => {
  const r = structuredClone(comparativeBarCharts);
  r.document.notation = notation;
  r.document.sides[0].columns[0].cards[0].items.unshift({ type: "text", text: "Solve 3x - 2 <= x^2." });
  return validate(r);
};

describe("maths notation typesets printed text", () => {
  it("prints a plain sheet as typed, apart from keeping a short last word with the one before", () => {
    const r = sheet("plain");
    expect(typesetForPrint(r).document.sides[0].columns[0].cards[0].items[0]).toEqual({ type: "text", text: "Solve 3x - 2 <=\u00a0x^2." });
    expect(renderResource(r).pages.join("")).toContain("Solve 3x - 2 &lt;=\u00a0x^2.");
  });

  it("prints true minus, ≤, x² and italic letters, and leaves the saved file alone", () => {
    const r = sheet("maths");
    const before = JSON.stringify(r);
    const svg = renderResource(r).pages.join("");
    // The short inequality stays on one line: its spaces are no-break spaces.
    // The ² prints raised and smaller (raised-powers.test.ts).
    const line = svg.match(/<text[^>]*>(?:(?!<\/text>).)*Solve(?:(?!<\/text>).)*<\/text>/)![0];
    expect(line.replace(/<[^>]+>/g, "")).toBe("Solve 3x\u00a0−\u00a02\u00a0≤\u00a0x2.");
    expect(line).toMatch(/font-size="[\d.]+" dy="-[\d.]+">2<\/tspan>/);
    expect(JSON.stringify(r)).toBe(before);
    // A printed copy is never typeset a second time.
    const printed = typesetForPrint(r);
    expect(typesetForPrint(printed)).toBe(printed);
  });

  it("prints the same typesetting in Word", async () => {
    const font = (seed: number) => Uint8Array.from({ length: 64 }, (_, i) => (i * 7 + seed) % 256);
    const { bytes } = await writeWorksheetDocx(sheet("maths"), {
      view: "pupil",
      fonts: { regular: font(1), semiBold: font(2), italic: font(3) },
      picture: (svg) => ({ svg, png: new Uint8Array([137, 80, 78, 71]) }),
    });
    const xml = strFromU8(unzipSync(bytes)["word/document.xml"]);
    expect(xml).toContain("\u00a0−\u00a02\u00a0≤\u00a0");
    expect(xml).toMatch(/<w:i\/>[^]*?<w:t xml:space="preserve">x<\/w:t>/);
    expect(xml).not.toContain("&lt;=");
  });

  it("typesets booklets too, and only their printed text", () => {
    const b = structuredClone(a7Booklet);
    b.document.notation = "maths";
    b.document.lessons[0].keyIdea = "The gradient of y = 2x - 1 is 2.";
    b.document.lessons[0].teacherNotes = "x^2 stays as typed in notes";
    const booklet = validateBooklet(b);
    const printed = typesetForPrint(booklet);
    expect(printed.document.lessons[0].keyIdea).toBe("The gradient of *y*\u00a0=\u00a02*x*\u00a0−\u00a01 is\u00a02.");
    expect(printed.document.lessons[0].teacherNotes).toBe("x^2 stays as typed in notes");
    expect(renderBooklet(booklet).pages.join("")).toContain("2<tspan font-family=\"'STIX Two Text'\" font-style=\"italic\" font-size=\"4.46\">x</tspan>\u00a0−\u00a01");
  });

  it("keeps units, addresses and named parts as typed, and finds a minus beside fractions and negatives", () => {
    const cases: Array<[string, string]> = [
      ["1 m = 100 cm", "1 m = 100 cm"],
      ["5 g + 3 g", "5 g + 3 g"],
      ["Work out {2/3} - {1/4}", "Work out {2/3} − {1/4}"],
      ["{x/2} - 1", "{x/2} − 1"],
      ["2 - -3", "2 − −3"],
      ["-3 - -2", "−3 − −2"],
      ["-{1/2}", "−{1/2}"],
      ["See https://www.bbc.co.uk/bitesize/z9x2cdm for x-3", "See https://www.bbc.co.uk/bitesize/z9x2cdm for *x*−3"],
      ["C = 2pi r", "C = 2π *r*"],
      ["a pi-chart", "a pi-chart"],
      ["Answer part b", "Answer part b"],
      ["3-5 marks", "3-5 marks"],
    ];
    for (const [typed, printed] of cases) expect(typesetText(typed)).toBe(printed);
  });
});
