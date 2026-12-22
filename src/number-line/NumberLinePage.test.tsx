import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { create } from "../../packages/number-line-core/src";
import Page from "./NumberLinePage";

const KEY = "maths-booklet-tools:number-line:v1";
afterEach(() => {
  cleanup();
  localStorage.clear();
});
function open(axis: Record<string, string>) {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  Element.prototype.scrollIntoView = vi.fn();
  localStorage.setItem(KEY, JSON.stringify(create({ axis })));
  return render(<Page />);
}
const saved = () => JSON.parse(localStorage.getItem(KEY)!).document.axis;

async function setField(label: string, value: string) {
  const user = userEvent.setup();
  const input = screen.getByLabelText(label);
  await user.clear(input);
  await user.type(input, `${value}{Enter}`);
}

it("accepts a rescale typed one field at a time once the scale fields agree (NUM-02)", async () => {
  open({ minimum: "-2", maximum: "5", step: "1" });
  await setField("First tick", "6");
  // 6 to 5 is not a scale yet: the draft stays visible with its specific error.
  expect(screen.getByLabelText("First tick")).toHaveValue("6");
  expect(screen.getByRole("alert")).toBeInTheDocument();
  await setField("Last tick", "8");
  await setField("Tick step", "0.5");
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByLabelText("First tick")).toHaveValue("6");
  expect(screen.getByLabelText("Last tick")).toHaveValue("8");
  expect(screen.getByLabelText("Tick step")).toHaveValue("0.5");
  expect(saved()).toMatchObject({ minimum: "6", maximum: "8", step: "0.5" });
  expect(screen.queryByText(/Apply or cancel your change/)).toBeNull();
});

it("still reports a genuinely invalid scale combination", async () => {
  open({ minimum: "-2", maximum: "5", step: "1" });
  await setField("Tick step", "0");
  expect(screen.getByRole("alert")).toBeInTheDocument();
  expect(screen.getByLabelText("Tick step")).toHaveValue("0");
});
