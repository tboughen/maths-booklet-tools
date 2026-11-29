import { useState } from "react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { act, cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { OverlayControls } from "./OverlayControls";
import { overlayPreference, resetOverlayList, setOverlayList, type Overlay } from "./overlays";
import { PdfView } from "./PdfView";
import { renderPage } from "./pdf";

vi.mock("./pdf", () => ({
  renderPage: vi.fn(async () => document.createElement("canvas")),
  assetUrl: (path: string) => path,
  loadPdf: vi.fn(),
}));
beforeEach(() => { localStorage.clear(); resetOverlayList(); vi.clearAllMocks(); });
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

it("defaults to Off, restores a valid choice, and handles invalid or blocked storage", () => {
  expect(overlayPreference()).toBe("off");
  localStorage.setItem("qb-overlay", "lilac");
  expect(overlayPreference()).toBe("#F4EFFB");
  // A colour not in the teacher's list is not offered, so it reads as Off.
  localStorage.setItem("qb-overlay", "#fde7d3");
  expect(overlayPreference()).toBe("off");
  setOverlayList(["#FDE7D3"]);
  expect(overlayPreference()).toBe("#FDE7D3");
  localStorage.setItem("qb-overlay", "invalid");
  expect(overlayPreference()).toBe("off");
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error("blocked"); });
  expect(overlayPreference()).toBe("off");
});

it("supports keyboard colour selection without firing question navigation, and Escape closes the picker", async () => {
  const user = userEvent.setup();
  const navigate = vi.fn();
  function Harness() {
    const [value, setValue] = useState<Overlay>("off");
    return <div onKeyDown={navigate}><OverlayControls value={value} onChange={setValue} room="auto" onRoomChange={() => undefined}/></div>;
  }
  const { container } = render(<Harness/>);
  const summary = container.querySelector("summary")!;
  await user.click(summary);
  expect(container.querySelector("details")).toHaveAttribute("open");
  const yellow = container.querySelector<HTMLButtonElement>('.qb-overlay-panel [data-overlay="#FFF8CF"]')!;
  await user.click(yellow);
  expect(summary).toHaveAttribute("aria-label", "View options: overlay Yellow");
  await user.keyboard("{ArrowRight}");
  expect(summary).toHaveAttribute("aria-label", "View options: overlay Blue");
  expect(navigate).not.toHaveBeenCalled();
  expect(container.querySelector("details")).toHaveAttribute("open");
  await user.keyboard("{Escape}");
  expect(container.querySelector("details")).not.toHaveAttribute("open");
  expect(summary).toHaveFocus();
});

it("changes the screen tint without rerendering or altering the exportable canvas", async () => {
  const view = { id: "test", page: 1, width: 200, height: 100, label: "Question", description: "A question", preview: "question.png", sourcePages: [1] };
  const { container, rerender } = render(<PdfView path="question.pdf" view={view} scale={1} retryKey={0}/>);
  await waitFor(() => expect(screen.getByRole("img", {name: "A question"})).toBeInTheDocument());
  const canvas = container.querySelector("canvas");
  expect(container.querySelector(".qb-coloured-overlay")).toBeNull();
  rerender(<PdfView path="question.pdf" view={view} scale={1} retryKey={0} overlay="yellow"/>);
  expect(container.querySelector(".qb-coloured-overlay")).toHaveStyle({backgroundColor: "#FFF8CF"});
  expect(container.querySelector("canvas")).toBe(canvas);
  expect(renderPage).toHaveBeenCalledTimes(1);
  rerender(<PdfView path="question.pdf" view={view} scale={1} retryKey={0} overlay="off"/>);
  expect(container.querySelector(".qb-coloured-overlay")).toBeNull();
});

it("lets teachers alter, add and remove overlay colours, kept on this computer", async () => {
  const user = userEvent.setup();
  function Harness() {
    const [value, setValue] = useState<Overlay>("#FFF8CF");
    return <OverlayControls value={value} onChange={setValue} room="auto" onRoomChange={() => undefined}/>;
  }
  const { container } = render(<Harness/>);
  const inline = container.querySelector(".qb-overlay-inline")!;
  // Tapping the chosen colour again opens its settings; choosing Peach alters it and keeps it chosen.
  await user.click(inline.querySelector<HTMLButtonElement>('[data-overlay="#FFF8CF"]')!);
  await user.click(screen.getByRole("button", { name: "Peach" }));
  expect(JSON.parse(localStorage.getItem("qb-overlays")!)).toEqual(["#FDE7D3", "#EDF7FB", "#EEF8ED", "#F4EFFB"]);
  expect(container.querySelector('.qb-overlay-panel [data-overlay="#FDE7D3"]')).toHaveAttribute("aria-checked", "true");
  await user.click(screen.getByRole("button", { name: "Remove this colour" }));
  expect(JSON.parse(localStorage.getItem("qb-overlays")!)).toEqual(["#EDF7FB", "#EEF8ED", "#F4EFFB"]);
  expect(inline.querySelector('[data-overlay="off"]')).toHaveAttribute("aria-checked", "true");
  await user.click(inline.querySelector<HTMLButtonElement>('[aria-label="Add an overlay colour"]')!);
  expect(JSON.parse(localStorage.getItem("qb-overlays")!)).toHaveLength(4);
  setOverlayList([]);
  expect(JSON.parse(localStorage.getItem("qb-overlays")!)).toHaveLength(4);
});

it("turns the overlay off when its colour is taken out of the list elsewhere", async () => {
  const seen: Overlay[] = [];
  function Harness() {
    const [value, setValue] = useState<Overlay>("#FFF8CF");
    seen.push(value);
    return <OverlayControls value={value} onChange={setValue} room="auto" onRoomChange={() => undefined}/>;
  }
  render(<Harness/>);
  act(() => setOverlayList(["#EDF7FB"]));
  await waitFor(() => expect(seen[seen.length - 1]).toBe("off"));
});
