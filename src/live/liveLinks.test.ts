import { describe, expect, it } from "vitest";
import { addNet } from "../../packages/net-core/src/index";
import { liveStateHref, readLiveState, startNet } from "./liveLinks";
import { axesFor, graphDocument, readSetup, tableXs, valueText, yAt } from "./graph/liveGraph";

const at = (href: string) => {
  const u = new URL(href, "https://mathsdock.co.uk/live-tools");
  return { search: u.search, hash: u.hash };
};

describe("live tool links", () => {
  it("opens the cross net of a cube by default", () => {
    const s = readLiveState(at("/live-tools"));
    expect(s.tool).toBe("nets");
    if (s.tool === "nets") expect(s.envelope.document.nets[0].faces).toHaveLength(6);
  });
  it("round-trips a nets link with several nets", () => {
    const e = addNet(startNet(), { type: "cuboid", length: 3, width: 2, height: 1 }, "B");
    const s = readLiveState(at(liveStateHref({ tool: "nets", envelope: e })));
    expect(s.tool === "nets" && s.envelope).toEqual(e);
  });
  it("opens the starting net when a link is broken", () => {
    const s = readLiveState(at("/live-tools?live=nets#nets=!!"));
    expect(s.tool === "nets" && s.envelope.document.nets[0].faces.length).toBe(6);
  });
  it("round-trips a graph link", () => {
    const setup = { m: -0.5, c: 3, from: -3, to: 4, yMin: -2, yMax: 6 };
    const s = readLiveState(at(`/live-tools${liveStateHref({ tool: "graph", setup })}`));
    expect(s).toEqual({ tool: "graph", setup });
  });
});

describe("live straight-line graph", () => {
  it("reads y = 2x + 1 from −2 to 3 when a link gives nothing", () => {
    const s = readSetup(new URLSearchParams("live=graph"));
    expect([s.m, s.c, s.from, s.to]).toEqual([2, 1, -2, 3]);
    expect(tableXs(s)).toEqual([-2, -1, 0, 1, 2, 3]);
    expect(tableXs(s).map((x) => yAt(s, x))).toEqual([-3, -1, 1, 3, 5, 7]);
    expect(s.yMin).toBeLessThanOrEqual(-3);
    expect(s.yMax).toBeGreaterThanOrEqual(7);
  });
  it("keeps values out of range inside the sliders", () => {
    const s = readSetup(new URLSearchParams("m=9&c=-40&from=5&to=1"));
    expect([s.m, s.c, s.from, s.to]).toEqual([5, -10, -2, 3]);
    expect(s.yMax - s.yMin).toBeLessThanOrEqual(26);
  });
  it("keeps the y-axis to 26 squares", () => {
    const a = axesFor({ m: 5, c: 10, from: -2, to: 3 });
    expect(a.yMax - a.yMin).toBeLessThanOrEqual(26);
  });
  it("prints minus signs as the exam does", () => {
    expect(valueText(-3)).toBe("−3");
    expect(valueText(1.5)).toBe("1.5");
  });
  it("draws nothing until it is asked for", () => {
    const s = readSetup(new URLSearchParams(""));
    const none = { filled: tableXs(s).map(() => true), points: false, line: false, triangle: true, equation: true };
    expect(graphDocument(s, none).objects).toEqual([]);
    const two = graphDocument(s, { ...none, filled: [true, true, false, false, false, false], points: true });
    expect(two.objects.map((o) => o.kind)).toEqual(["point", "point"]);
    const line = graphDocument(s, { ...none, line: true, equation: false });
    const l = line.objects[0];
    expect(l.kind === "straight" && [l.equationVisible, !!l.gradientTriangle]).toEqual([false, true]);
  });
});

// The predict question (Tim, 18 Dec 2026): any board tool's address may carry one; the games never do.
describe("predict questions in live tool links", () => {
  const where = (href: string) => { const u = new URL(href, "https://mathsdock.co.uk/live-tools"); return { search: u.search, hash: u.hash }; };
  it("round-trips the question with every board tool", () => {
    for (const q of ["?live=graph&m=1&c=0", "?live=quad&a=-1", "?live=chance&obj=bag", "?live=nets"]) {
      const s = readLiveState(where(`${q}&ask=${encodeURIComponent("What happens when a is negative?")}`));
      expect("ask" in s && s.ask).toBe("What happens when a is negative?");
      expect(readLiveState(where(liveStateHref(s)))).toEqual(s);
    }
  });
  it("keeps a net's hash after the question", () => {
    const s = { ...readLiveState(where("?live=nets")), ask: "Will it fold?" };
    const href = liveStateHref(s);
    expect(href).toMatch(/^\?live=nets&ask=Will\+it\+fold%3F#nets=/);
    expect(readLiveState(where(href))).toEqual(s);
  });
  it("leaves out an empty question and cuts a long one", () => {
    expect("ask" in readLiveState(where("?live=quad&ask=%20%20"))).toBe(false);
    const long = readLiveState(where(`?live=quad&ask=${"a".repeat(400)}`));
    expect("ask" in long && long.ask?.length).toBe(160);
  });
});
