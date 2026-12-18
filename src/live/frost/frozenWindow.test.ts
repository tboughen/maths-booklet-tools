import { describe, expect, it } from "vitest";
import { ANAGRAMS, CODE_WORDS, CRACKER_JOKES, EMOJI_SOUNDS, EMOJI_TITLES, SAY_WHAT } from "./puzzles";
import { bankSize, boxLines, buildClass, roundList, caesar, checkLetters, dealRound, lettersOf, MAX_TEAMS, muddle, PER_ROUND, ROUNDS, seeded, shadeable } from "./frozenWindow";
import { buildWindow } from "./windowArt";

const banks = { emoji: EMOJI_SOUNDS, see: SAY_WHAT, anagram: ANAGRAMS, joke: CRACKER_JOKES, code: CODE_WORDS, titles: EMOJI_TITLES };

describe("Frozen Window puzzle banks", () => {
  it.each(Object.entries(banks))("%s: capital letters only, no repeats, a shadeable box in each", (_, bank) => {
    const answers = bank.map((p) => p.answer);
    for (const a of answers) {
      expect(a).toMatch(/^[A-Z]+( [A-Z]+)*$/);
      expect(shadeable(a).length).toBeGreaterThan(0);
    }
    expect(new Set(answers).size).toBe(answers.length);
  });

  it("rounds 1 to 4 hold enough for 8 teams without a repeat", () => {
    for (const r of roundList(true).concat(ROUNDS).slice(0, 9)) if (r.id !== "code") expect(bankSize(r.id)).toBeGreaterThanOrEqual(8 * PER_ROUND);
    expect(bankSize("code")).toBeGreaterThanOrEqual(5 * PER_ROUND);
  });
});

describe("Frozen Window dealing", () => {
  it.each(["FROST-2026", "9X", "HOLLY"])("class %s: 8 teams never share a puzzle, 12 teams get 12 each", (code) => {
    for (const r of [...roundList(true).slice(0, 4), ROUNDS[2]]) {
      const eight = dealRound(code, r.id, 8).flat().map((m) => m.answer);
      expect(new Set(eight).size).toBe(8 * PER_ROUND);
      const twelve = dealRound(code, r.id, MAX_TEAMS);
      for (const team of twelve) {
        expect(team).toHaveLength(PER_ROUND);
        expect(new Set(team.map((m) => m.answer)).size).toBe(PER_ROUND);
      }
    }
  });

  it("the shaded box is never a word's first letter, and the letter is what is shaded", () => {
    for (const round of [...buildClass("FROST-2026", ROUNDS, MAX_TEAMS), ...buildClass("FROST-2026", roundList(true), MAX_TEAMS)])
      for (const team of round)
        for (const m of team) {
          expect(shadeable(m.answer)).toContain(m.shade);
          expect(m.letter).toBe(lettersOf(m.answer)[m.shade]);
          if (m.round === "anagram") expect(m.muddle).not.toBe(lettersOf(m.answer));
          if (m.round === "code") expect(caesar(m.coded!, -m.shift!)).toBe(m.answer);
        }
  });

  it("the same class code always makes the same packs", () => {
    expect(buildClass("FROST-2026", ROUNDS, 8)).toEqual(buildClass("FROST-2026", ROUNDS, 8));
    expect(buildClass("FROST-2026", ROUNDS, 8)).not.toEqual(buildClass("FROST-2027", ROUNDS, 8));
  });

  it("no team's page gets more than two answers that need three rows of boxes", () => {
    for (const code of ["FROST-2026", "9X", "HOLLY", "XMAS"])
      for (const round of buildClass(code, roundList(true), MAX_TEAMS))
        for (const team of round) expect(team.filter((m) => boxLines(m.answer) >= 3).length).toBeLessThanOrEqual(2);
  });

  it("checks each letter on its own, leaving gaps unmarked", () => {
    const team = dealRound("FROST-2026", "emoji", 2)[0];
    const typed: (string | null)[] = team.map((m) => m.letter.toLowerCase());
    typed[2] = null;
    typed[5] = team[5].letter === "Z" ? "Y" : "Z";
    const marks = checkLetters(team, typed);
    expect(marks[2]).toBeNull();
    expect(marks[5]).toBe(false);
    expect(marks.filter((x) => x === true)).toHaveLength(PER_ROUND - 2);
  });

  it("muddles never give the word back", () => {
    const r = seeded("m");
    for (const w of ["SNOW", "ELF", "TINSEL", "MINCE PIE"]) expect(muddle(w, r)).not.toBe(lettersOf(w));
  });
});

describe("Frozen Window glass", () => {
  it.each([[2, 4], [8, 4], [12, 5]])("%i teams, %i rounds: a pane for every puzzle", (teams, rounds) => {
    const panels = buildWindow("FROST-2026", teams, rounds);
    expect(panels).toHaveLength(rounds);
    for (const p of panels) {
      expect(p.panes).toHaveLength(teams * PER_ROUND);
      const keys = new Set(p.panes.map((q) => `${q.team}-${q.k}`));
      expect(keys.size).toBe(teams * PER_ROUND);
      for (const q of p.panes) {
        expect(q.pts.length).toBeGreaterThanOrEqual(3);
        expect(q.team).toBeLessThan(teams);
        expect(q.k).toBeLessThan(PER_ROUND);
      }
    }
  });
});
