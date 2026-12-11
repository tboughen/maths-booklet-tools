import * as cn from "../../construction-core/src/index";
import { blank, drawingEnvelope, feature, forView, label, scale, validate, withDrawing, type Envelope } from "./index";

const finish = (e: Envelope, worked: boolean) => validate(worked ? forView(e, "answer") : e);
const north = (at: string, length = 2): cn.Obj => ({ id: `n${at}`, type: "north", at, length, role: "given" });

/** Editable starting points. Source examples name the bank question they adapt (places renamed). */
export const examples: {
  id: string;
  title: string;
  note: string;
  sourceId?: string;
  worked: boolean;
  make: (worked: boolean) => Envelope;
}[] = [
  {
    id: "island-villages",
    title: "Island with two villages",
    note: "A road joins Backley and Cremford on an island. Pupils measure the road and the bearing of Cremford from Backley; both are saved answers.",
    sourceId: "1MA1_NOV_2017_2F_Q9",
    worked: true,
    make: (worked) => {
      let e = blank(14, 10);
      const d = e.document;
      d.features.push(feature("island", "island", [[1.2, 5.2], [2.6, 8.6], [6.2, 9.4], [9.6, 8.8], [12.6, 6.6], [12.2, 2.4], [8.4, 0.8], [3.6, 1.2]], { seed: 731 }));
      d.drawing.points.push(cn.newPoint("B", 4.4, 6.8, "Backley", { labelAt: "w" }), cn.newPoint("C", 7.8, 3.8, "Cremford", { labelAt: "w" }));
      d.drawing.objects.push(north("B"), north("C"), cn.segment("road", "B", "C", { label: label("2.3 km", "hidden") }), { id: "bBC", type: "bearing", from: "B", to: "C", northLine: false, label: label(""), role: "answer" });
      d.scale = scale("0.5 km", { place: "inside", at: [6, 1.9] });
      d.accuracy = "accurate";
      d.crosses = "bold";
      e = withDrawing(e, cn.measureBearing(drawingEnvelope(validate(e)), "bBC"));
      return finish(e, worked);
    },
  },
  {
    id: "field-bearing",
    title: "Mark a point on a bearing",
    note: "Three points in a field, 1 cm to 150 m. D is 660 m from A on a bearing of 065°: the cross, line and arc are the saved answer.",
    sourceId: "1MA1_JUN_2022_3F_Q13",
    worked: true,
    make: (worked) => {
      let e = blank(12, 7);
      const d = e.document;
      d.drawing.border = true;
      d.drawing.points.push(cn.newPoint("A", 2, 4.2), cn.newPoint("B", 5.4, 1), cn.newPoint("C", 9.6, 2.4));
      d.drawing.objects.push(north("A"), north("C"));
      d.scale = scale("150 metres");
      e = withDrawing(e, cn.pointByBearing(drawingEnvelope(validate(e)), { id: "D", from: "A", bearing: 65, distance: 4.4, role: "answer" }));
      const c = drawingEnvelope(e);
      c.document.objects.push({ id: "bAD", type: "bearing", from: "A", to: "D", northLine: false, label: label("065°"), role: "answer" }, cn.segment("AD", "A", "D", { role: "answer" }));
      return finish(withDrawing(e, c), worked);
    },
  },
  {
    id: "coastguard",
    title: "Where can the boat be?",
    note: "A coastline, a lighthouse L and a port P, 1 cm to 1 km. The boat is within 2.5 km of L and closer to L than to P: the circle, bisector and shading are the saved answer.",
    worked: true,
    make: (worked) => {
      const e = blank(13, 9.5);
      const d = e.document;
      d.features.push(feature("coast", "coast", [[0, 3.0], [2, 3.4], [3.8, 2.6], [5.6, 3.2], [7.4, 2.8], [9.2, 3.6], [11, 3.0], [13, 3.4]], { seed: 404, label: label("Sea"), labelAt: [11.8, 8.6] }));
      d.drawing.points.push(cn.newPoint("L", 4, 6.6, "L", { labelAt: "w" }), cn.newPoint("P", 9.8, 6.2, "P", { labelAt: "s" }));
      d.scale = scale("1 km");
      let c = drawingEnvelope(validate(e));
      c = cn.locusFromPoint(c, { point: "L", distance: 2.5, role: "answer" });
      c = cn.perpendicularBisector(c, { a: "L", b: "P", role: "answer", extend: 0.4 });
      c.document.objects.push({ id: "boat", type: "region", rules: [{ kind: "distance", from: "L", distance: 2.5, side: "within" }, { kind: "closer", to: "L", than: "P" }], pattern: "solid", role: "answer" });
      return finish(withDrawing(e, c), worked);
    },
  },
  {
    id: "towns-in-a-box",
    title: "Two towns: real distance",
    note: "Shelton and Trilby in a box, 1 cm to 20 km. Pupils measure and use the scale; the line and its real length are the saved answer.",
    sourceId: "1MA1_NOV_2021_3F_Q12",
    worked: true,
    make: (worked) => {
      const e = blank(10, 4.5);
      const d = e.document;
      d.drawing.border = true;
      d.drawing.points.push(cn.newPoint("S", 4, 3.6, "Shelton", { labelAt: "e" }), cn.newPoint("T", 4, 0.9, "Trilby", { labelAt: "e" }));
      d.drawing.objects.push(cn.segment("ST", "S", "T", { role: "answer", label: label("54 km") }));
      d.scale = scale("20 kilometres");
      return finish(e, worked);
    },
  },
  {
    id: "lake-and-roads",
    title: "Lake, river and roads",
    note: "Ashby and Treford with a lake, a river, a main road and a footpath, and a scale bar. Pupils find the scale; 1 cm represents 2 km is the saved answer.",
    worked: true,
    make: (worked) => {
      const e = blank(14, 7.5);
      const d = e.document;
      d.drawing.border = true;
      d.features.push(
        feature("lake", "lake", [[7.6, 6.2], [9.4, 6.5], [10.6, 5.4], [10.1, 4.0], [8.4, 3.8], [7.2, 4.9]], { seed: 3, rough: 1, label: label("Lake"), labelAt: [8.9, 5.1] }),
        feature("river", "river", [[10.3, 4.1], [11.1, 2.9], [10.6, 1.6], [11.6, 0]], { seed: 5, rough: 1, label: label("River"), labelAt: [12.4, 2.3] }),
        feature("A46", "main-road", [[0, 1.8], [3.5, 2.1], [7, 2.4], [10.5, 1.6], [14, 1.9]], { label: label("A46"), labelAt: [1.2, 2.6] }),
        feature("path1", "path", [[3, 5.2], [5.2, 6.0], [7.25, 5.6]], {}),
      );
      d.drawing.points.push(cn.newPoint("A", 3, 5.2, "Ashby", { labelAt: "nw" }), cn.newPoint("T", 5.8, 0.9, "Treford", { labelAt: "e" }));
      d.drawing.objects.push(cn.segment("AT", "A", "T"));
      d.scale = scale("2 km", { value: { text: "2 km", show: "hidden" }, bar: { per: 2, unit: "km", count: 4 } });
      return finish(validate(e), worked);
    },
  },
  {
    id: "treasure-island",
    title: "Treasure on an island",
    note: "A and B on an island, 1 cm to 8 km. C is 35 km from A on a bearing of 300° from B: the arc, bearing line and cross are the saved answer.",
    sourceId: "1MA1_MOCK_SET_02_3H_Q11",
    worked: true,
    make: (worked) => {
      let e = blank(13, 8);
      const d = e.document;
      d.features.push(feature("island", "island", [[0.6, 7.2], [4, 7.6], [8.4, 7.9], [11.6, 6.6], [12.4, 4.2], [10.6, 1.6], [6, 0.6], [1.4, 1.2], [0.4, 4]], { seed: 222, rough: 1 }));
      d.drawing.points.push(cn.newPoint("A", 2.8, 4.6, "A", { labelAt: "s" }), cn.newPoint("B", 9.4, 4.8, "B", { labelAt: "s" }));
      d.drawing.objects.push(north("A"), north("B"));
      d.scale = scale("8 km", { box: true });
      const c = drawingEnvelope(validate(e));
      // C lies on the bearing line from B, 35 km (4.375 cm) from A: the nearer crossing of the circle and the line.
      const A = { x: 2.8, y: 4.6 },
        B = { x: 9.4, y: 4.8 },
        u = { x: Math.sin((300 * Math.PI) / 180), y: Math.cos((300 * Math.PI) / 180) };
      const bx = B.x - A.x,
        by = B.y - A.y,
        k = bx * u.x + by * u.y,
        r = 35 / 8,
        t = -k - Math.sqrt(k * k - (bx * bx + by * by - r * r));
      c.document.points.push(cn.newPoint("C", Math.round((B.x + u.x * t) * 100) / 100, Math.round((B.y + u.y * t) * 100) / 100, "C", { role: "answer", labelAt: "n" }));
      c.document.objects.push(
        { id: "bBC", type: "bearing", from: "B", to: "C", northLine: false, label: label("300°"), role: "answer" },
        cn.segment("BC", "B", "C", { role: "answer" }),
        cn.arc("arcA", "A", r, (Math.atan2(B.y + u.y * t - A.y, B.x + u.x * t - A.x) * 180) / Math.PI - 12, 24, { role: "answer" }),
      );
      e = withDrawing(e, c);
      return finish(e, worked);
    },
  },
];

/** Plain starting maps with nothing to answer. */
export const plainMaps: { id: string; title: string; note: string; make: () => Envelope }[] = [
  {
    id: "island",
    title: "Island",
    note: "An island coastline, 14 by 10 cm, ready for places.",
    make: () => {
      const e = blank(14, 10);
      e.document.features.push(feature("island", "island", [[1.2, 5.2], [2.6, 8.6], [6.2, 9.4], [9.6, 8.8], [12.6, 6.6], [12.2, 2.4], [8.4, 0.8], [3.6, 1.2]], { seed: 731 }));
      return validate(e);
    },
  },
  {
    id: "coastline",
    title: "Coastline and sea",
    note: "A coastline across the map with the sea above it.",
    make: () => {
      const e = blank(13, 9);
      e.document.features.push(feature("coast", "coast", [[0, 3.4], [2, 3.8], [3.8, 3.0], [5.6, 3.6], [7.4, 3.2], [9.2, 4.0], [11, 3.4], [13, 3.8]], { seed: 404, label: label("Sea"), labelAt: [1.4, 7.8] }));
      e.document.scale = scale("1 km");
      return validate(e);
    },
  },
  {
    id: "box",
    title: "Map in a box",
    note: "A 12 by 7 cm box with a scale under it, as on many papers.",
    make: () => {
      const e = blank(12, 7);
      e.document.drawing.border = true;
      e.document.scale = scale("1 km");
      return validate(e);
    },
  },
];
