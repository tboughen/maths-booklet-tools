import { afterEach, it, expect, vi } from "vitest";
import { render, screen, waitFor, fireEvent, cleanup, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import Page from "./LessonBarModelPage";
import * as v from "../../packages/bar-model-core/src/v3";
import type { History } from "./LessonBarModelPage";
afterEach(() => {
  cleanup();
  localStorage.clear();
});
const open = (e = v.fresh(), history?: History) => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
  return render(
    <Page
      storageKey="v2-test"
      startup={{ envelope: e, expected: null, message: "" }}
      initialHistory={history}
    />,
  );
};
const moreOptions = async (user: ReturnType<typeof userEvent.setup>) => {
  const toggle = screen.getByRole("button", { name: "More options" });
  if (toggle.getAttribute("aria-expanded") !== "true") await user.click(toggle);
};
const saved = () =>
  JSON.parse(localStorage.getItem("v2-test")!).envelope as v.Envelope;
it("edits a label in the box beside the bar without losing focus or overwriting another slot", async () => {
  open();
  const user = userEvent.setup();
  await user.click(
    screen.getByRole("button", { name: "Edit bar 1 section 1 inside label" }),
  );
  const input = screen.getByLabelText("Label text");
  await user.type(input, "18");
  expect(input).toHaveFocus();
  expect(input).toHaveValue("18");
  await user.keyboard("{Enter}");
  await waitFor(() => expect(saved().document.bars[0].parts[0].labels.inside).toMatchObject({ text: "18", state: "value" }));
  expect(saved().document.bars[0].parts[0].labels.above).toBeUndefined();
});
it("keeps an invalid relative-length draft and restores with Cancel", async () => {
  open();
  const user = userEvent.setup();
  await moreOptions(user);
  await user.click(screen.getAllByRole("button", { name: "Length" })[0]);
  await user.clear(screen.getByLabelText("Relative length"));
  await user.type(screen.getByLabelText("Relative length"), "x");
  await user.click(screen.getByRole("button", { name: "Apply" }));
  expect(screen.getByRole("alert")).toHaveTextContent("exact");
  expect(screen.getByLabelText("Relative length")).toHaveValue("x");
  await user.click(screen.getByRole("button", { name: "Cancel" }));
  expect(localStorage.getItem("v2-test")).toBeNull();
});
it("bulk labels commit once and one Undo restores every slot", async () => {
  open();
  const user = userEvent.setup();
  await moreOptions(user);
  await user.click(
    screen.getByRole("button", { name: "Same inside label for every part" }),
  );
  await user.type(screen.getByLabelText("Saved label"), "b");
  await user.click(screen.getByRole("button", { name: "Apply" }));
  expect(
    saved().document.bars[0].parts.every((p) => p.labels.inside.text === "b"),
  ).toBe(true);
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(
    saved().document.bars[0].parts.every((p) => !p.labels.inside.text),
  ).toBe(true);
  await user.click(screen.getByRole("button", { name: "Redo" }));
  expect(
    saved().document.bars[0].parts.every((p) => p.labels.inside.text === "b"),
  ).toBe(true);
});
it("an example from Start from replaces the model with no confirm, keeps earlier history, and one Undo restores it", async () => {
  const first = v.fresh("comparison"),
    e = v.fresh();
  open(e, { past: [first], present: e, future: [] });
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /Equal parts/ }));
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(saved().document.sourceId).toBe("plain-equal-parts");
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(saved().document.sourceId).toBeUndefined();
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(saved()).toEqual(first);
  await user.click(screen.getByRole("button", { name: "Redo" }));
  await user.click(screen.getByRole("button", { name: "Redo" }));
  expect(saved().document.sourceId).toBe("plain-equal-parts");
});
it("preserves the model and Undo against inactive keyboard shortcuts", async () => {
  const view = open();
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /Part–whole/ }));
  const before = localStorage.getItem("v2-test");
  view.rerender(
    <Page
      active={false}
      storageKey="v2-test"
      startup={{
        envelope: v.fresh(),
        expected: null,
        message: "",
      }}
    />,
  );
  fireEvent.keyDown(window, { key: "z", ctrlKey: true });
  expect(localStorage.getItem("v2-test")).toBe(before);
});
it("Type the maths draws structure and labels only; the pink button alone saves answers, as one Undo step", async () => {
  open();
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox", { name: "Type the maths" }), "share £60 in the ratio 3:2");
  expect(screen.getByRole("group", { name: "How MathsDock read it" })).toHaveTextContent("Ratio 3 : 2");
  await user.keyboard("{Enter}");
  let d = saved().document;
  expect(d.bars[0].parts).toHaveLength(5);
  expect(JSON.stringify(d)).not.toContain("£12");
  await user.click(screen.getByRole("button", { name: "Make each part a pupil space" }));
  d = saved().document;
  expect(d.bars[0].parts.every((p) => p.labels.inside.text === "£12" && p.labels.inside.state === "line")).toBe(true);
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(JSON.stringify(saved())).not.toContain("£12");
});
it("the pink button goes once the drawn model changes, and drawing is named as its own undo step", async () => {
  open();
  const user = userEvent.setup();
  await user.type(screen.getByRole("textbox", { name: "Type the maths" }), "share £60 in the ratio 3:2");
  await user.keyboard("{Enter}");
  expect(screen.getByRole("button", { name: "Undo" })).toHaveAttribute("title", expect.stringContaining("Undo draw from typed maths"));
  expect(screen.getByRole("button", { name: "Make each part a pupil space" })).toBeTruthy();
  // Any change to the model it drew takes the button away: old answers never go into a changed model.
  await user.click(screen.getByRole("button", { name: "One more part in Bar 1" }));
  expect(screen.queryByRole("button", { name: "Make each part a pupil space" })).toBeNull();
  // Undo back to the drawn model offers it again.
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(screen.getByRole("button", { name: "Make each part a pupil space" })).toBeTruthy();
});
it("a bracket is edited in the box beside it: live text, what pupils see, and remove", async () => {
  open(v.fresh("equal-sections", 4));
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: /Edit bracket over the whole of Bar 1/i }));
  await user.type(screen.getByLabelText("Label text"), "48{Enter}");
  expect(saved().document.annotations[0].label).toEqual({ text: "48", state: "value" });
  if (!screen.queryByLabelText("Label text")) await user.click(screen.getByRole("button", { name: /Edit bracket “48”/ }));
  const box = screen.getByLabelText("Label text").closest(".bm-box") as HTMLElement;
  await user.click(within(box).getByText("Pupil space"));
  expect(saved().document.annotations[0].label).toEqual({ text: "48", state: "line" });
  await user.click(within(box).getByText("Remove this bracket"));
  expect(saved().document.annotations).toHaveLength(0);
});
it("the Bars card adds a part and names a bar, each one undo step", async () => {
  open(v.fresh("comparison", 5, [3, 5], true, [3, 1]));
  const user = userEvent.setup();
  await user.click(screen.getByRole("button", { name: "One more part in Bar 1" }));
  expect(saved().document.bars[0].parts).toHaveLength(4);
  // The difference follows the end of the longer bar (NUM-01).
  expect(saved().document.annotations[0].scope).toMatchObject({ to: { barId: "b1", edge: "bar-end" } });
  await user.type(screen.getByRole("textbox", { name: "Name of bar 1" }), "Mia{Enter}");
  expect(saved().document.bars[0].name).toEqual({ text: "Mia", state: "value" });
  await user.click(screen.getByRole("button", { name: "Undo" }));
  expect(saved().document.bars[0].name.text).toBe("");
  expect(saved().document.bars[0].parts).toHaveLength(4);
});
