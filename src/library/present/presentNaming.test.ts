import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// One name for full-screen teaching (Tim, 14 Dec 2026): teachers see "Present" everywhere, never "Display".
// The Calculator display tool is a different thing (a calculator's screen) and keeps its name.
const files = (dir: string): string[] => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return n === "calculator-display" ? [] : files(p);
  return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
});
// Visible text, labels and titles: JSX text, and string or template literals that start with a capital word.
const shown = /(>\s*(Exit |Back to )?Display\b[^<{]*<)|(["'`](Exit |Back to |Leave )?Display( controls|[ ·,.] ?[$A-Z·]|["'`]))|((exit|leave|in|in its|into|from) Display\b)/;

describe("Present naming", () => {
  it("never shows the word Display for full-screen teaching", () => {
    const hits = files("src").flatMap((f) => readFileSync(f, "utf8").split("\n").map((line, i) => ({ f, i: i + 1, line }))
      .filter(({ line }) => !/^\s*(\/\/|\*|\/\*|\{\/\*)/.test(line) && shown.test(line))
      .map(({ f, i }) => `${f}:${i}`));
    expect(hits).toEqual([]);
  });
});
