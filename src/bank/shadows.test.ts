import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseShadowFile, shadowFor } from "./shadows";
import { familyById } from "../../packages/resource-core/src/families";
import { makeShadow } from "../../packages/resource-core/src/bank-shadow";

const file = parseShadowFile({ kind: "question-shadows", parts: {
  "Q1#a": { family: "sp3.06-not-event", level: 1 },
  "Q1#b(i)+b(ii)": { family: "sp3.06-sum-to-one", level: 3 },
  "Q2#2": { family: "nope", level: 0 },
} });

describe("shadow links", () => {
  it("drops links without a level", () => {
    expect(Object.keys(file!.parts)).toEqual(["Q1#a", "Q1#b(i)+b(ii)"]);
    expect(parseShadowFile({ kind: "other", parts: {} })).toBeNull();
  });
  it("prefers a matched part, else the first part in paper order", () => {
    expect(shadowFor(file, "Q1", ["a", "b(i)", "b(ii)"])?.family).toBe("sp3.06-not-event");
    expect(shadowFor(file, "Q1", ["a", "b(i)", "b(ii)"], ["b(ii)"])?.family).toBe("sp3.06-sum-to-one");
    expect(shadowFor(file, "Q3", ["a"])).toBeNull();
    expect(shadowFor(null, "Q1", ["a"])).toBeNull();
  });
});

describe("shadow questions", () => {
  it("the same family, level and seed make the same card", () => {
    const one = makeShadow("sp3.06-not-event", 2, "SEED22"), two = makeShadow("sp3.06-not-event", 2, "SEED22");
    expect(one?.question.svg).toBe(two?.question.svg);
    expect(one?.answers.svg).not.toBe(one?.question.svg);
    expect(one?.levels.map((l) => l.level)).toEqual([1, 2, 3]);
    expect(makeShadow("sp3.06-not-event", 9)).toBeNull();
    expect(makeShadow("no-such-family", 1)).toBeNull();
  });

  // The bank's own links (private bank, so only where the checkout has it): every family is known, every level
  // exists, every linked part is a tagged exam part, and every family level the links use draws a card. Each family
  // and level is drawn once (760 links share about 200 of them), so the check stays quick as links grow.
  const bankFile = "public/bank/assets/schemes/shadow-families.json", tagsFile = "public/bank/assets/schemes/question-tags.json";
  it.skipIf(!existsSync(bankFile) || !existsSync(tagsFile))("the bank's links name real families, levels and parts", () => {
    const links = parseShadowFile(JSON.parse(readFileSync(bankFile, "utf8")))!;
    const tags = JSON.parse(readFileSync(tagsFile, "utf8")) as { parts: Record<string, unknown> };
    const drawn = new Map<string, string>();
    for (const [key, link] of Object.entries(links.parts)) {
      expect(tags.parts[key], key).toBeTruthy();
      const family = familyById(link.family);
      expect(family, key).toBeTruthy();
      expect(link.level, key).toBeLessThanOrEqual(family!.levels.length);
      if (!drawn.has(`${link.family}|${link.level}`)) drawn.set(`${link.family}|${link.level}`, key);
    }
    for (const [pair, key] of drawn) {
      const [family, level] = pair.split("|");
      expect(makeShadow(family, Number(level), `bank-${key}`), key).not.toBeNull();
    }
  }, 60_000);
});
