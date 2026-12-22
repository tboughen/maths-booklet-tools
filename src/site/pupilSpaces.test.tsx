// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyStatus } from "./CopyStatus";
import { diagramFileMenu } from "./fileMenu";
import { answersCopyNote, countPupilSpaces, missingAnswerWords, openFirstMissingAnswer, pupilSpaceGhost, pupilSpaceWords } from "./pupilSpaces";
import { exampleOfStep, exampleStep, isNoticeStep, isResetStep } from "../editor-kit/labels";
import { createHistory, pushHistory } from "../editor-kit/history";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("the honest answer model's words (campaign change 1)", () => {
  it("counts pupil spaces and the answers saved for them", () => {
    expect(pupilSpaceWords({ spaces: 0, answered: 0 })).toBe("no pupil spaces yet");
    expect(pupilSpaceWords({ spaces: 1, answered: 1 })).toBe("1 pupil space (1 with answer)");
    expect(pupilSpaceWords({ spaces: 3, answered: 0 })).toBe("3 pupil spaces (0 with answers)");
    expect(missingAnswerWords({ spaces: 2, answered: 2 })).toBe("");
    expect(missingAnswerWords({ spaces: 2, answered: 1 })).toBe("1 pupil space has no answer saved");
    expect(missingAnswerWords({ spaces: 4, answered: 1 })).toBe("3 pupil spaces have no answer saved");
  });
  it("says when the answers copy would match the pupil copy", () => {
    expect(answersCopyNote({ spaces: 0, answered: 0 })).toMatch(/No pupil spaces yet/);
    expect(answersCopyNote({ spaces: 2, answered: 0 })).toMatch(/No answers saved yet/);
    expect(answersCopyNote({ spaces: 2, answered: 1 })).toBe("1 pupil space has no answer saved.");
    expect(answersCopyNote({ spaces: 2, answered: 2 })).toBeUndefined();
  });
  it("counts only the items that are pupil spaces", () => {
    const items = [
      { state: "hidden", answer: "7" },
      { state: "hidden", answer: "" },
      { state: "value", answer: "5" },
    ];
    expect(countPupilSpaces(items, (i) => i.state === "hidden", (i) => !!i.answer)).toEqual({ spaces: 2, answered: 1 });
  });
  it("ghosts a pupil space, amber and findable when it has no answer", () => {
    expect(pupilSpaceGhost(false)).toEqual({ className: "" });
    expect(pupilSpaceGhost(true)).toEqual({ className: "md-ghost" });
    expect(pupilSpaceGhost(true, false)).toEqual({ className: "md-ghost md-ghost-missing", "data-missing-answer": "" });
  });
});

describe("examples and Start again are undoable steps with a notice (USE-55)", () => {
  it("names an example step and finds the example again", () => {
    expect(exampleStep("Open Q4(a)?")).toBe("use example Q4(a)");
    expect(exampleOfStep(exampleStep("One layer"))).toBe("One layer");
    expect(exampleOfStep("add row")).toBeUndefined();
    expect(isNoticeStep(exampleStep("One layer"))).toBe(true);
    expect(isNoticeStep("reset diagram")).toBe(isResetStep("reset diagram"));
    expect(isNoticeStep("add row")).toBe(false);
  });
  it("marks an example step for the notice, as a reset is", () => {
    const h = pushHistory(createHistory(1), 2, { label: exampleStep("One layer") });
    expect(h.resetStep).toBeDefined();
    expect(pushHistory(h, 3, { label: "add row" }).resetStep).toBeUndefined();
  });
});

describe("the Which copy? Download menu (USE-16, USE-17)", () => {
  const item = { action: () => undefined };
  const base = { svg: item, png: item, about: item, save: item, open: item, link: item };
  it("groups pupil, answers and both copies and keeps every item's label", () => {
    const menu = diagramFileMenu({ ...base, pdf: item, answers: { svg: item, png: item, pdf: item, note: "No answers saved yet, so it matches the pupil copy." }, both: item });
    const download = menu.filter((m) => m.menu === "download");
    expect(download.map((m) => [m.group, m.short, m.label])).toEqual([
      ["pupil", "SVG", "Download SVG"],
      ["pupil", "PNG", "Download PNG (600 ppi)"],
      ["pupil", "PDF", "Download PDF (actual size)"],
      ["answers", "SVG", "Download answers SVG"],
      ["answers", "PNG", "Download answers PNG (600 ppi)"],
      ["answers", "PDF", "Download answers PDF (actual size)"],
      ["both", "Both (ZIP)", "Download pupil and answers (ZIP)"],
    ]);
    expect(download[3].description).toMatch(/matches the pupil copy/);
  });
  it("leaves a tool without an answers copy on the flat menu", () => {
    const download = diagramFileMenu(base).filter((m) => m.menu === "download");
    expect(download.map((m) => m.label)).toEqual(["Download SVG", "Download PNG (600 ppi)"]);
    expect(download.every((m) => m.group === undefined)).toBe(true);
  });
});

describe("CopyStatus", () => {
  let root: Root | undefined, host: HTMLElement | undefined;
  afterEach(() => {
    act(() => root?.unmount());
    host?.remove();
  });
  const show = (node: React.ReactNode) => {
    host = document.createElement("div");
    host.className = "editor-card";
    document.body.append(host);
    root = createRoot(host);
    act(() => root!.render(node));
    return host;
  };
  it("says which copy shows, with readable spaces, and flags a missing answer", () => {
    const el = show(<CopyStatus teacher={false} count={{ spaces: 2, answered: 1 }} width={120} height={84} />);
    expect(el.querySelector("[data-testid=copy-status]")!.textContent).toContain("Pupil copy · 2 pupil spaces (1 with answer)");
    expect(el.textContent).toContain("Prints at");
    expect(el.querySelector(".md-copy-missing")!.textContent).toContain("1 pupil space has no answer saved");
    // The flag is polite live text, never a second role=status beside the tool's own messages.
    expect(el.querySelector("[role=status].md-copy-missing")).toBeNull();
  });
  it("turns to the teacher copy and drops the flag when every space has an answer", () => {
    const el = show(<CopyStatus teacher count={{ spaces: 1, answered: 1 }} />);
    expect(el.querySelector("[data-testid=copy-status]")!.textContent).toContain("Teacher copy · answers showing");
    expect(el.querySelector(".md-copy-missing")).toBeNull();
  });
  it("Add one opens the first pupil space with no answer, and fills nothing", () => {
    const el = show(<CopyStatus teacher={false} count={{ spaces: 1, answered: 0 }} />);
    const target = document.createElement("button");
    target.setAttribute("data-missing-answer", "");
    const clicked = vi.fn();
    target.addEventListener("click", clicked);
    el.append(target);
    act(() => (el.querySelector(".md-copy-add") as HTMLButtonElement).click());
    expect(clicked).toHaveBeenCalledTimes(1);
    expect(openFirstMissingAnswer(document.createElement("div"))).toBe(true);
  });
  it("in a tool that cannot save answers, says so in place of the flag", () => {
    const el = show(<CopyStatus teacher={false} count={{ spaces: 2, answered: 0 }} noAnswerModel="answers are not saved here" />);
    expect(el.textContent).toContain("answers are not saved here");
    expect(el.querySelector(".md-copy-missing")).toBeNull();
  });
});
