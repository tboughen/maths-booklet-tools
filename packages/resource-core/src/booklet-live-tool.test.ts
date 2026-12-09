import { describe, expect, it } from "vitest";
import { validateBooklet, type Booklet } from "./booklet";
import { LIVE_CHIP, planBooklet, renderBooklet } from "./booklet-render";

// Live tool links (Tim, 5 December 2026): a blue chip where the NCETM chip goes, answers copy only, opened over the
// lesson by Present.

const q = (title: string) => ({ title, items: [{ type: "text", text: "Work it out." }] });
const NETS = { label: "Fold nets A to D", url: "https://mathsdock.co.uk/live-tools?live=nets#nets=abc" };
const NCETM = { label: "Checkpoint 10 (slide 31)", url: "https://www.ncetm.org.uk/media/x.pptx" };

const booklet = (section: Record<string, unknown>): Booklet =>
  validateBooklet({
    tool: "resource",
    schemaVersion: 1,
    document: { kind: "booklet-a4", title: "Nets", code: "GM2", lessons: [{ title: "Nets of cubes", code: "GM2.07", sections: [{ kind: "worked", title: "Nets", columns: 2, startBanner: "Stage 1", cards: [q("Worked example"), q("Our turn")], ...section }] }] },
  });

describe("live tool links", () => {
  it("prints a blue clickable chip in the answers copy only", () => {
    const b = booklet({ liveTool: NETS });
    const answers = renderBooklet(b, { view: "answers" });
    const svg = answers.pages.join("");
    expect(svg).toContain(`<a href="${NETS.url}">`);
    expect(svg).toContain(LIVE_CHIP.edge);
    expect(svg).toContain("Live tool");
    expect(answers.issues).toEqual([]);
    const pupil = renderBooklet(b, { view: "pupil" }).pages.join("");
    expect(pupil).not.toContain("live-tools");
    expect(pupil).not.toContain("Live tool");
  });

  it("never moves the page layout", () => {
    const plain = planBooklet(booklet({}));
    const linked = planBooklet(booklet({ liveTool: NETS }), { view: "answers" });
    expect(linked.pages.map((p) => p.blocks.map((x) => [x.kind, x.y, x.h]))).toEqual(plain.pages.map((p) => p.blocks.map((x) => [x.kind, x.y, x.h])));
  });

  it("refuses an address that is not a MathsDock live tool", () => {
    expect(() => booklet({ liveTool: { ...NETS, url: "https://example.com/live-tools" } })).toThrow();
    expect(() => booklet({ liveTool: { ...NETS, url: "https://mathsdock.co.uk/tools/nets" } })).toThrow();
  });

  it("prints only the NCETM chip, with an issue, when a heading has both", () => {
    const answers = renderBooklet(booklet({ ncetm: NCETM, liveTool: NETS }), { view: "answers" });
    expect(answers.pages.join("")).not.toContain("live-tools");
    expect(answers.issues.some((i) => /both an NCETM link and a live tool/.test(i.message))).toBe(true);
  });

});

describe("live tool spots (the board's question card)", () => {
  it("finds the section's cards on the side where its heading prints", async () => {
    const { liveToolSpots } = await import("./booklet-launch");
    const spots = liveToolSpots(booklet({ liveTool: NETS }));
    expect(spots).toHaveLength(1);
    expect(spots[0]).toMatchObject({ url: NETS.url, title: "Nets", side: 1 });
    expect(spots[0].w).toBeGreaterThan(100);
    expect(spots[0].h).toBeGreaterThan(5);
    expect(liveToolSpots(booklet({}))).toEqual([]);
  });
});
