import { readFileSync } from "node:fs";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { IDEA_STEP_MAX, ideaTags, pickableIdeaTags } from "../library/ideas";
import { HowItWorks } from "./HowItWorks";
import { comparison, engine, lanes, stepName } from "./howItWorks";
import { readSettingsSection } from "./sections";

const doc = (path: string) => readFileSync(`docs/${path}`, "utf8");

describe("How MathsDock works", () => {
  it("names every step uniquely, short enough for an idea, and compares every lane", () => {
    for (const lane of lanes) {
      expect(new Set(lane.steps.map((s) => s.id)).size).toBe(lane.steps.length);
      for (const step of lane.steps) expect(stepName(lane, step).length).toBeLessThanOrEqual(IDEA_STEP_MAX);
    }
    for (const row of comparison) expect(Object.keys(row.values).sort()).toEqual(lanes.map((l) => l.id).sort());
  });

  it("still matches the library and Cover guidance it explains", () => {
    const cover = doc("content/COVER-REQUESTS.md"), library = doc("content/RESOURCE-LIBRARY.md");
    // Cover: no reviewers, the script checks still run, usually within 15 minutes, Tim emailed.
    expect(cover).toMatch(/No Opus reviewers/);
    expect(cover).toMatch(/script checks/);
    expect(cover).toMatch(/within 15 minutes/);
    expect(cover).toMatch(/Tim gets an email/);
    const coverLane = lanes.find((l) => l.id === "cover")!;
    expect(coverLane.steps.some((s) => s.kind === "check" && /no reviewers/i.test(s.text))).toBe(true);
    // New lessons: straight into tonight's queue, Tim's 10 PM card, the full build with blind solver and merged reviewer.
    expect(library).toMatch(/straight into tonight's queue/);
    expect(library).toMatch(/blind solver, merged reviewer/);
    expect(library).toMatch(/At about 10 PM/);
    expect(library).toMatch(/Ideas never go into the nightly build queue/);
    // Engine-first booklets (N49, N51), Model board levels and Another one, and Shadow questions in the Question Bank.
    const engineDoc = doc("content/QUESTION-ENGINE.md");
    expect(engineDoc).toMatch(/A missing family is added, never hand-written/);
    expect(engineDoc).toMatch(/Another one never\s+repeats/);
    expect(engineDoc).toMatch(/\*\*Shadow question\*\* switch/);
    expect(readFileSync("packages/resource-core/src/booklet-checks.ts", "utf8")).toMatch(/fail\("N51"/);
    expect(lanes.find((l) => l.id === "lesson")!.steps.some((s) => s.id === "engine" && /never hand-written/.test(s.text))).toBe(true);
    expect(engine.uses.map((u) => u.id)).toEqual(["booklets", "boards", "shadow"]);
    // Only editors queue changes.
    expect(library).toMatch(/`LIBRARY_EDITORS`[^.]*can queue/);
  });

  it("offers How MathsDock works only through Suggest an improvement, never in the Noticeboard's tag picker", () => {
    expect(ideaTags.process).toBe("How MathsDock works");
    expect(pickableIdeaTags).not.toContain("process");
    expect([...pickableIdeaTags, "process"].sort()).toEqual(Object.keys(ideaTags).sort());
  });

  it("opens a section from the address, the first by default", () => {
    expect(readSettingsSection("?section=how-it-works")).toBe("how-it-works");
    expect(readSettingsSection("?section=preferences")).toBe("preferences");
    expect(readSettingsSection("?section=nonsense")).toBe("me");
    expect(readSettingsSection("")).toBe("me");
  });
});

describe("Suggest an improvement", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shares an idea tagged How MathsDock works that names the step", async () => {
    const fetcher = vi.fn(async () => Response.json({ number: 5 }, { status: 201 }));
    vi.stubGlobal("fetch", fetcher);
    render(<HowItWorks />);
    fireEvent.click(screen.getByRole("button", { name: "Suggest an improvement to Script checks only" }));
    const box = screen.getByLabelText(/Your idea about/);
    expect(screen.getByText("Cover › Script checks only")).toBeTruthy();
    const share = screen.getByRole("button", { name: "Share idea" }) as HTMLButtonElement;
    expect(share.disabled).toBe(true);
    fireEvent.change(box, { target: { value: "Add one reviewer for Year 11 cover" } });
    fireEvent.click(share);
    await waitFor(() => expect(screen.getByRole("status").textContent).toMatch(/Ideas column/));
    const [url, init] = fetcher.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toMatch(/api\/library\/ideas$/);
    expect(JSON.parse(String(init.body))).toEqual({ action: "suggest", tag: "process", step: "Cover › Script checks only", text: "Add one reviewer for Year 11 cover" });
    expect(screen.queryByLabelText(/Your idea about/)).toBeNull();
  });

  it("never sends words typed for one step under another, and Cancel returns focus to the step's button", async () => {
    render(<HowItWorks />);
    const first = screen.getByRole("button", { name: "Suggest an improvement to Request" });
    fireEvent.click(first);
    fireEvent.change(screen.getByLabelText(/Your idea about/), { target: { value: "Half typed" } });
    fireEvent.click(screen.getByRole("button", { name: "Suggest an improvement to Tonight's queue" }));
    expect((screen.getByLabelText(/Your idea about/) as HTMLTextAreaElement).value).toBe("");
    const queue = screen.getByRole("button", { name: "Suggest an improvement to Tonight's queue" });
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(document.activeElement).toBe(queue));
  });

  it("keeps the words and shows the reason when the idea cannot be shared", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Response.json({ error: "Ideas are not switched on yet." }, { status: 503 })));
    render(<HowItWorks />);
    fireEvent.click(screen.getByRole("button", { name: "Suggest an improvement to Two reviewers" }));
    fireEvent.change(screen.getByLabelText(/Your idea about/), { target: { value: "Faster" } });
    fireEvent.click(screen.getByRole("button", { name: "Share idea" }));
    await waitFor(() => expect(screen.getByRole("status").textContent).toBe("Ideas are not switched on yet."));
    expect((screen.getByLabelText(/Your idea about/) as HTMLTextAreaElement).value).toBe("Faster");
  });
});
