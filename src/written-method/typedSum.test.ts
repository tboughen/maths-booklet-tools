import { describe, expect, it } from "vitest";
import { parseSum } from "./typedSum";

describe("parseSum", () => {
  it("picks the method and keeps the numbers as typed", () => {
    expect(parseSum("346 x 27")).toMatchObject({ method: "multiply", numbers: ["346", "27"] });
    expect(parseSum("4758 + 2696 + 12")).toMatchObject({ method: "add", numbers: ["4758", "2696", "12"] });
    expect(parseSum("6003 - 2478 =")).toMatchObject({ method: "subtract", numbers: ["6003", "2478"] });
    expect(parseSum("37.25+8.6")).toMatchObject({ method: "add", numbers: ["37.25", "8.6"] });
    expect(parseSum("936 ÷ 4")).toMatchObject({ method: "short-division", numbers: ["936", "4"] });
    expect(parseSum("846 / 15")).toMatchObject({ method: "long-division", numbers: ["846", "15"] });
    expect(parseSum("936 ÷ 4 long division")).toMatchObject({ method: "long-division" });
  });
  it("never includes an answer", () => {
    const read = parseSum("346 x 27");
    expect(JSON.stringify(read)).not.toContain("9342");
  });
  it("gives a reason for what it cannot read", () => {
    expect(parseSum("")).toMatch(/Type a sum/);
    expect(parseSum("346")).toMatch(/two numbers/);
    expect(parseSum("3 + 4 x 5")).toMatch(/one kind of sign/);
    expect(parseSum("3 x 4 x 5")).toMatch(/takes two numbers/);
    expect(parseSum("a x 4")).toMatch(/two numbers|not a number/);
  });
});
