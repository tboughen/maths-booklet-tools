import { describe, expect, it } from "vitest";
import { groupThousands } from "./svg";

describe("numbers of five or more digits print with a space between thousands (Tim, 10 Dec 2026)", () => {
  it("groups whole numbers of five digits or more, never four", () => {
    expect(groupThousands("40000")).toBe("40 000");
    expect(groupThousands("1250000")).toBe("1 250 000");
    expect(groupThousands("4500")).toBe("4500");
    expect(groupThousands("−25000")).toBe("−25 000");
  });
  it("leaves digits after a decimal point, and groups the whole part of a decimal", () => {
    expect(groupThousands("0.000125")).toBe("0.000125");
    expect(groupThousands("12500.75")).toBe("12 500.75");
  });
});
