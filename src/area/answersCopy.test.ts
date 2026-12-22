import { describe, expect, it } from "vitest";
import { examples } from "../../packages/area-core/src/examples";
import { answersMatchPupil, noAnswersNote } from "./answersCopy";

describe("the answers copy never promises answers it does not hold (audit GEO-29)", () => {
  const trapezium = examples.find((x) => x.id === "trapezium")!;
  it("finds that the pupil trapezium's answers copy matches its pupil copy, and says so in teacher words", () => {
    expect(answersMatchPupil(trapezium.make(false))).toBe(true);
    expect(noAnswersNote(1)).toBe("No answer is saved for the pupil space, so downloads match the pupil copy. Click it and type the answer.");
  });
  it("the worked trapezium keeps its saved 77 cm² answer, so its answers copy differs", () => {
    const worked = trapezium.make(true);
    expect(worked.document.labels.find((l) => l.id === "area")!.answer).toBe("77 cm²");
    expect(answersMatchPupil(worked)).toBe(false);
  });
});
