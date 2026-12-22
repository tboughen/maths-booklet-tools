import { describe, expect, it } from "vitest";
import { hubOf, liveToolGroups, liveToolLinks, readSection, siteHubs, siteSections } from "./registry";
import { readLiveState } from "../live/liveLinks";
import { LIVE_TOOLS } from "../live/liveToolList";

const at = (href: string) => new URL(href, "https://mathsdock.co.uk");

describe("home and top bar hubs", () => {
  it("puts every page in exactly one of the four hubs, in Tim's order", () => {
    expect(siteHubs.map((hub) => hub.id)).toEqual(["question-bank", "library", "booklet-tools", "live-tools"]);
    const placed = siteHubs.flatMap((hub) => [hub.id, ...hub.groups.flatMap((g) => g.items)]);
    expect([...placed].sort()).toEqual(siteSections.map((s) => s.id).sort());
    expect(new Set(placed).size).toBe(placed.length);
  });

  it("keeps Paper builder and Assessment follow-up with the Question bank, and the builders with the library", () => {
    expect(hubOf("paper-builder")).toBe("question-bank");
    expect(hubOf("assessment-follow-up")).toBe("question-bank");
    for (const id of ["booklets", "worksheets", "starters"] as const) expect(hubOf(id)).toBe("library");
    expect(hubOf("venn")).toBe("booklet-tools");
    expect(hubOf("live-tools")).toBe("live-tools");
    expect(hubOf("home")).toBeNull();
  });

  it("names the live tools as the Live tools page does, and each link opens its tool", () => {
    expect(liveToolLinks.map(({ id, name }) => ({ id, name }))).toEqual(LIVE_TOOLS.map(({ id, name }) => ({ id, name })));
    // Every live tool sits under one of the two headings, and each heading holds one.
    for (const g of liveToolGroups) expect(liveToolLinks.some((tool) => tool.group === g.id)).toBe(true);
    for (const tool of liveToolLinks) {
      const url = at(tool.href);
      expect(readSection(url)).toBe("live-tools");
      expect(readLiveState(url).tool).toBe(tool.id);
    }
  });
});
