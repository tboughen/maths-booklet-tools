import { describe, expect, it } from "vitest";
import { parseCoins, priorItems } from "./typedCoins";

describe("parseCoins", () => {
  it("reads coins, notes and spaces as typed, in order", () => {
    expect(parseCoins("20p 10p, 5p", 12)).toEqual([
      { type: "coin", coin: "20p" },
      { type: "coin", coin: "10p" },
      { type: "coin", coin: "5p" },
    ]);
    expect(parseCoins("£1 coin + £5 note ?", 12)).toEqual([{ type: "coin", coin: "£1" }, { type: "note", note: "£5" }, { type: "space" }]);
    expect(parseCoins("£2.00 100p", 12)).toEqual([{ type: "coin", coin: "£2" }, { type: "coin", coin: "£1" }]);
  });
  it("refuses what is not a UK coin or note, and never makes up an amount", () => {
    expect(parseCoins("35p", 12)).toMatch(/"35p" is not a UK coin or note/);
    expect(parseCoins("", 12)).toMatch(/Type the coins/);
    expect(parseCoins("1p 1p 1p", 2)).toMatch(/at most 2/);
  });
  it("matches typed coins to the old ones by coin first, then by place", () => {
    const old = [
      { type: "coin" as const, coin: "20p", id: "a" },
      { type: "coin" as const, coin: "5p", id: "b" },
    ];
    const typed = parseCoins("10p 20p 5p", 10);
    if (typeof typed === "string") throw Error(typed);
    expect(priorItems(old, typed).map((x) => x?.id)).toEqual([undefined, "a", "b"]);
    const dropped = parseCoins("5p", 10);
    if (typeof dropped === "string") throw Error(dropped);
    expect(priorItems(old, dropped).map((x) => x?.id)).toEqual(["b"]);
  });
});
