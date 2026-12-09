import { describe, expect, it } from "vitest";
import { CUBE_NETS, cuboidNet, squaresNet, type Pt } from "../../../packages/net-core/src/presets";
import { facesOf, type Net } from "../../../packages/net-core/src/index";
import { apply, closes, foldAt, foldBack, foldModel, foldNext, foldOrder, placeFaces, STOP } from "./foldModel";

const netOf = (shapes: Pt[][]): Net => ({ id: "n1", solid: "cube", caption: { text: "", show: "show" }, size: { across: 0, down: 0 }, faces: facesOf(shapes), vertices: [], edges: [] });
const cells = (c: Pt[]) => netOf(squaresNet(c));
const limits = (net: Net) => foldModel(net).faces.map((f) => f.limit);

describe("live nets fold model", () => {
  it("closes every one of the 11 cube nets", () => {
    for (const c of CUBE_NETS) expect(closes(foldModel(cells([...c])))).toBe(true);
  });

  it("closes a cuboid net", () => {
    expect(closes(foldModel(netOf(cuboidNet(4, 2, 3))))).toBe(true);
  });

  it("keeps a 2 × 2 block rigid but lets the squares hanging off it fold", () => {
    // Net A of GM2.07 Q8: a 2 × 2 block with a tail of two.
    const m = foldModel(cells([[0, 0], [0, 1], [1, 0], [1, 1], [1, 2], [2, 2]]));
    const moving = m.faces.filter((f) => f.limit > 0);
    expect(moving.length).toBe(2);
    expect(m.foldable).toBe(true);
    expect(closes(m)).toBe(false);
  });

  it("stops a row of six short instead of folding through itself", () => {
    const m = foldModel(cells([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]]));
    expect(limits(cells([[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0]])).some((l) => l === STOP)).toBe(true);
    expect(closes(m)).toBe(false);
    // Nothing beyond a stopped face turns.
    const stopped = new Set<number>();
    m.faces.forEach((f, k) => {
      if (f.limit === STOP) stopped.add(k);
      if (f.parent >= 0 && stopped.has(f.parent)) expect(f.limit).toBe(0);
    });
  });

  it("folds five squares into an open box", () => {
    const m = foldModel(cells([[0, 0], [0, 1], [1, 1], [1, 2], [1, 3]]));
    expect(closes(m)).toBe(true);
  });

  it("folds towards the viewer", () => {
    const m = foldModel(cells([[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]]));
    const placed = placeFaces(m, m.faces.map(() => 1));
    m.faces.forEach((f, i) => {
      if (f.parent < 0) return;
      const c = apply(placed[i], [(f.rect.x0 + f.rect.x1) / 2, (f.rect.y0 + f.rect.y1) / 2, 0]);
      expect(c[2]).toBeGreaterThan(0);
    });
  });

  it("leaves nets of other shapes flat", () => {
    const tri = netOf([[[0, 0], [2, 0], [1, 2]]] as Pt[][]);
    const m = foldModel(tri);
    expect(m.foldable).toBe(false);
    expect(m.faces).toEqual([]);
  });

  it("ignores hidden faces", () => {
    const net = cells([...CUBE_NETS[0]]);
    net.faces[0].show = "hidden";
    expect(foldModel(net).faces.length).toBe(5);
  });

  it("still draws, flat, the faces a hidden face cuts off", () => {
    for (const c of CUBE_NETS) {
      const net = cells([...c]);
      net.faces[2].show = "hidden";
      const m = foldModel(net);
      expect(m.faces.length).toBe(5);
      expect(closes(m)).toBe(false);
      m.faces.filter((f) => f.parent < 0).slice(1).forEach((f) => expect(f.limit).toBe(0));
    }
  });

  it("stops a face that would cover part of another, not only one landing square on it", () => {
    // A row of four squares with a 2-long face on the end: it folds down onto the first square's wall and is bigger than it.
    const m = foldModel(netOf([[[0, 0], [1, 0], [1, 1], [0, 1]], [[1, 0], [2, 0], [2, 1], [1, 1]], [[2, 0], [3, 0], [3, 1], [2, 1]], [[3, 0], [4, 0], [4, 1], [3, 1]], [[4, 0], [6, 0], [6, 1], [4, 1]]] as Pt[][]));
    expect(m.faces.some((f) => f.limit === STOP)).toBe(true);
  });
});

describe("live nets fold steps", () => {
  const model = foldModel(cells([...CUBE_NETS[4]]));
  it("folds one face a step and Back lays the last one flat", () => {
    let folds: number[] = [];
    expect(foldAt(model, folds)).toBe(0);
    const order = foldOrder(model);
    for (let i = 0; i < order.length; i++) folds = foldNext(model, folds);
    expect(foldAt(model, folds)).toBe(order.length);
    const back = foldBack(model, folds);
    expect(foldAt(model, back)).toBe(order.length - 1);
    expect(back[order[order.length - 1]]).toBe(0);
  });
  it("Back after the slider lays every face flat", () => {
    const half = model.faces.map(() => 0.5);
    expect(foldBack(model, half).every((f) => f === 0)).toBe(true);
  });
});
