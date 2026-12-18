import { describe, expect, it } from "vitest";
import { renderDiagramSvg } from "../../../packages/graph-core/src/svg";
import { renderSvg } from "../../../packages/probability-objects-core/src/index";
import { BATCH_STEPS, chanceAt, chanceBack, chanceDocument, chanceNext, chanceNextName, chancePicture, chanceStart, chanceSteps, chanceTotals, eventName, fairProbability, fitChanceView, readChance, runningHits, writeChance } from "./liveChance";

const at = (q: string) => readChance(new URLSearchParams(q));

describe("live relative frequency", () => {
  it("falls back to a fair dice, a 6, ten trials a step", () => {
    expect(at("")).toEqual({ obj: "dice", n: 4, hit: [6], red: 3, blue: 2, batch: 10, seed: 1 });
    expect(at("obj=spinner&n=5&hit=2-4&batch=50&seed=7")).toMatchObject({ obj: "spinner", n: 5, hit: [2, 4], batch: 50, seed: 7 });
    expect(at("hit=1-2-3-4-5-6").hit).toEqual([6]);
    expect(at("batch=7").batch).toBe(10);
    const s = at("obj=bag&red=4&blue=6&p=0.3");
    expect(readChance(writeChance(s))).toEqual(s);
  });
  it("gives the probability unsimplified (N15)", () => {
    expect(fairProbability(at("hit=2-4-6"))).toEqual([3, 6]);
    expect(fairProbability(at("obj=bag&red=4&blue=6"))).toEqual([4, 10]);
    expect(eventName(at("hit=2-4-6"))).toBe("2, 4 or 6");
  });
  it("gives the same trials for the same link, and settles near the probability", () => {
    const s = at("batch=50&seed=3");
    expect(runningHits(s)).toEqual(runningHits(at("batch=50&seed=3")));
    expect(runningHits(s)).not.toEqual(runningHits(at("batch=50&seed=4")));
    const last = runningHits(s)[BATCH_STEPS - 1] / (50 * BATCH_STEPS);
    expect(Math.abs(last - 1 / 6)).toBeLessThan(0.05);
    const biased = at("obj=spinner&n=4&hit=1&batch=50&seed=3&p=0.6");
    expect(runningHits(biased)[BATCH_STEPS - 1] / 1000).toBeGreaterThan(0.5);
  });
  it("runs a batch a step, then the probability line, and steps back", () => {
    const s = at("");
    let v = chanceStart();
    expect(chanceTotals(s, v).rf).toBeNull();
    expect(chanceDocument(s, v).objects).toEqual([]);
    for (let i = 0; i < BATCH_STEPS; i++) { expect(chanceNextName(s, v)).toBe("Next 10 trials"); v = chanceNext(v); }
    expect(chanceNextName(s, v)).toBe("Probability");
    expect(chanceDocument(s, v).objects.some((o) => o.id === "prob")).toBe(false);
    v = chanceNext(v);
    expect(chanceAt(v)).toBe(chanceSteps());
    expect(chanceDocument(s, v).objects.some((o) => o.id === "prob")).toBe(true);
    expect(chanceBack(v)).toEqual({ runs: BATCH_STEPS, line: false });
    expect(fitChanceView({ runs: 3, line: true })).toEqual({ runs: 3, line: false });
    expect(fitChanceView("junk")).toEqual(chanceStart());
  });
  it("draws the graph and the object", () => {
    const s = at("obj=spinner&n=6&hit=1-2");
    let v = chanceStart();
    for (let i = 0; i < 5; i++) v = chanceNext(v);
    expect(renderDiagramSvg(chanceDocument(s, v))).toContain("<svg");
    expect(renderSvg(chancePicture(s))).toContain("<svg");
    expect(renderSvg(chancePicture(at("obj=bag&red=10&blue=10")))).toContain("<svg");
  });
});

describe("spinner sections in Set up", () => {
  it("never leaves every section counting, or none", async () => {
    const { fewerSections } = await import("./liveChance");
    expect(fewerSections([1, 2], 2)).toEqual([1]);
    expect(fewerSections([3], 2)).toEqual([1]);
    expect(fewerSections([1, 3], 4)).toEqual([1, 3]);
  });
});
