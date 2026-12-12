import { describe, expect, it } from "vitest";
import { apply, canonical, create, displayNumber, renderSvg, secondaryText } from "./index";

const NB = " ";
const line = (axis: Record<string, unknown>, widthCm = 8) =>
  create({ axis: { variable: "", minorTicks: true, ...axis }, widthCm });

describe("tick label formats: fixed decimal places and thousands gaps", () => {
  it("leaves existing lines exactly as they were when the options are left out", () => {
    const plain = line({ minimum: "22", maximum: "22.1", step: "0.01", labelEvery: 5 });
    expect(plain.document.axis.labelDecimals).toBeUndefined();
    expect(plain.document.axis.groupThousands).toBeUndefined();
    expect(canonical(plain)).not.toContain("labelDecimals");
    expect(canonical(plain)).not.toContain("groupThousands");
    const svg = renderSvg(plain);
    expect(svg).toContain(">22</text>");
    expect(svg).toContain(">22.1</text>");
    expect(renderSvg(line({ minimum: "40000", maximum: "50000", step: "1000", labelEvery: 5 }))).toContain(">40000</text>");
  });

  it("keeps a fixed number of decimal places on every decimal label (22.0, 24.30, 8.560)", () => {
    const one = line({ minimum: "22", maximum: "22.1", step: "0.01", labelEvery: 5, labelDecimals: 1 });
    expect(["22", "22.05", "22.1"].map((v) => displayNumber(one.document, v))).toEqual(["22.0", "22.05", "22.1"]);
    const svg = renderSvg(one);
    expect(svg).toContain(">22.0</text>");
    expect(svg).toContain(">22.05</text>");
    const two = line({ minimum: "24.3", maximum: "24.31", step: "0.001", labelEvery: 5, labelDecimals: 2 });
    expect(["24.3", "24.305", "24.31"].map((v) => displayNumber(two.document, v))).toEqual(["24.30", "24.305", "24.31"]);
    const three = line({ minimum: "8.56", maximum: "8.561", step: "0.0001", labelEvery: 5, labelDecimals: 3 });
    expect(displayNumber(three.document, "8.56")).toBe("8.560");
    expect(displayNumber(three.document, "-1/2")).toBe("-0.500");
    expect(renderSvg(line({ minimum: "-1", maximum: "1", step: "0.5", labelDecimals: 1 }))).toContain(">−0.5</text>");
  });

  it("prints five or more whole digits with a no-break space between thousands", () => {
    const e = line({ minimum: "40000", maximum: "50000", step: "1000", labelEvery: 5, groupThousands: true });
    expect(displayNumber(e.document, "45000")).toBe(`45${NB}000`);
    expect(displayNumber(e.document, "-123456")).toBe(`-123${NB}456`);
    expect(displayNumber(e.document, "1234")).toBe("1234");
    expect(displayNumber(e.document, "123456/10")).toBe(`12${NB}345.6`);
    expect(renderSvg(e)).toContain(`>40${NB}000</text>`);
  });

  it("refuses labels that collide once the zeros or gaps make them wider, rather than shrinking them", () => {
    const tenths = { minimum: "0", maximum: "1", step: "0.1", labelEvery: 1 };
    expect(() => line(tenths, 9)).not.toThrow();
    expect(() => line({ ...tenths, labelDecimals: 2 }, 9)).toThrow(/overlap/);
    expect(() => line({ ...tenths, labelDecimals: 2 }, 10)).not.toThrow();
  });

  it("is set and cleared through set_axis, and leaves fractions and the second scale alone", () => {
    const e = line({ minimum: "0", maximum: "1", step: "0.1", labelEvery: 5 });
    const on = apply(e, [{ op: "set_axis", axis: { labelDecimals: 2, groupThousands: true } }]);
    expect(displayNumber(on.document, "1")).toBe("1.00");
    const off = apply(on, [{ op: "set_axis", axis: { labelDecimals: 0, groupThousands: false } }]);
    expect(canonical(off)).toBe(canonical(e));
    expect(() => apply(e, [{ op: "set_axis", axis: { labelDecimals: 7 } }])).toThrow();
    const fractions = line({ minimum: "0", maximum: "1", step: "1/4", numberFormat: "fraction", labelDecimals: 2 });
    expect(displayNumber(fractions.document, "1/4")).toBe("1/4");
    const thirds = line({ minimum: "0", maximum: "1", step: "1/3", labelDecimals: 2 });
    expect(displayNumber(thirds.document, "1/3")).toBe("1/3");
    const money = create({ axis: { minimum: "0", maximum: "10", step: "1", labelEvery: 5, variable: "", labelDecimals: 1 }, widthCm: 10, secondary: { minimum: "0", maximum: "20000", unit: "" } });
    expect(secondaryText(money.document, "20000")).toBe("20000");
    expect(displayNumber(money.document, "10")).toBe("10.0");
  });
});
