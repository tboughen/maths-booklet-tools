// Answer canary (docs/AUTONOMOUS-LOOP-POLICY.md, gate 7): a hidden answer must never reach pupil
// artwork. For every example of every tool that saves hidden answers, plant a sentinel in one
// hidden-answer slot at a time and render the pupil SVG. A positive control renders the same slot
// made visible, so a slot only counts when the renderer would have shown the sentinel as text.
import { describe, expect, it } from "vitest";
import * as algebraGrid from "../../packages/algebra-grid-core/src/index";
import { exampleNames as algebraGridExamples } from "../../packages/algebra-grid-core/src/interchange";
import * as barModelV3 from "../../packages/bar-model-core/src/v3";
import { example, exampleNames, lessonExample, lessonExampleNames } from "../../packages/bar-model-core/src/examples";
import * as cuboid from "../../packages/cuboid-core/src/index";
import { examples as cuboidExamples } from "../../packages/cuboid-core/src/examples";
import * as numberLine from "../../packages/number-line-core/src/index";
import { examples as numberLineExamples, example as numberLineExample } from "../../packages/number-line-core/src/examples";
import * as triangle from "../../packages/triangle-core/src/index";
import { examples as triangleExamples } from "../../packages/triangle-core/src/examples";
import * as tree from "../../packages/probability-tree-core/src/index";
import { examples as treeExamples } from "../../packages/probability-tree-core/src/examples";
import * as frequencyTree from "../../packages/frequency-tree-core/src/index";
import { examples as frequencyTreeExamples } from "../../packages/frequency-tree-core/src/examples";
import * as construction from "../../packages/construction-core/src/index";
import { examples as constructionExamples } from "../../packages/construction-core/src/examples";
import * as elevations from "../../packages/elevation-core/src/index";
import { examples as elevationExamples } from "../../packages/elevation-core/src/examples";
import * as twoWayTable from "../../packages/two-way-table-core/src/index";
import { examples as twoWayTableExamples } from "../../packages/two-way-table-core/src/examples";
import * as angles from "../../packages/angle-core/src/index";
import { examples as angleExamples } from "../../packages/angle-core/src/examples";
import * as area from "../../packages/area-core/src/index";
import { examples as areaExamples } from "../../packages/area-core/src/examples";
import * as figures from "../../packages/figure-core/src/index";
import * as solids from "../../packages/solid-core/src/index";
import { examples as solidExamples } from "../../packages/solid-core/src/examples";
import { examples as figureExamples } from "../../packages/figure-core/src/examples";
import * as ft from "../../packages/factor-tree-core/src/index";
import { examples as ftExamples } from "../../packages/factor-tree-core/src/examples";
import * as wm from "../../packages/written-method-core/src/index";
import { examples as wmExamples } from "../../packages/written-method-core/src/examples";
import * as fm from "../../packages/function-machine-core/src/index";
import { examples as fmExamples } from "../../packages/function-machine-core/src/examples";
import * as bm from "../../packages/bubble-method-core/src/index";
import { examples as bmExamples } from "../../packages/bubble-method-core/src/examples";
import * as po from "../../packages/probability-objects-core/src/index";
import { examples as poExamples } from "../../packages/probability-objects-core/src/examples";
import * as money from "../../packages/money-core/src/index";
import { examples as moneyExamples } from "../../packages/money-core/src/examples";
import * as fractions from "../../packages/fraction-core/src/index";
import { examples as fractionExamples } from "../../packages/fraction-core/src/examples";
import * as calculator from "../../packages/calculator-core/src/index";
import { examples as calculatorExamples } from "../../packages/calculator-core/src/examples";
import * as measures from "../../packages/measure-core/src/index";
import { examples as measureExamples } from "../../packages/measure-core/src/examples";
import * as map from "../../packages/map-core/src/index";
import { examples as mapExamples } from "../../packages/map-core/src/examples";
import * as nets from "../../packages/net-core/src/index";
import { examples as netExamples } from "../../packages/net-core/src/examples";
import * as at from "../../packages/algebra-tile-core/src/index";
import { examples as atExamples } from "../../packages/algebra-tile-core/src/examples";
import * as ss from "../../packages/sample-space-core/src/index";
import { examples as ssExamples } from "../../packages/sample-space-core/src/examples";
import * as venn from "../../packages/venn-core/src/index";
import { examples as vennExamples, teachingExamples as vennTeaching } from "../../packages/venn-core/src/examples";

// Free text where a slot allows it, else an unusual integer term (algebra cells accept only terms).
const SENTINELS = [{ value: "Qzx7canary", find: "Qzx7canary" }, { value: "+917", find: "917" }, { value: "917", find: "917" }];
type Json = Record<string, unknown>;
type Plant = (o: Json, s: string) => void;
type Slot = { path: (string | number)[]; hide: Plant; show: Plant };
// Text drawn in the SVG (between tags), so attribute values and path data never match.
const drawnText = (svg: string) => [...svg.matchAll(/>([^<]*)</g)].map(m => m[1]).join(" ");

// The saved shapes that hold text a pupil must not see. Each rule plants the sentinel and either
// hides it (the case under test) or shows it (the control).
const rules: { match: (o: Json) => boolean; hide: Plant; show: Plant }[] = [
  { match: o => typeof o.hidden === "boolean" && "value" in o, hide: (o, s) => { o.value = s; o.hidden = true; }, show: (o, s) => { o.value = s; o.hidden = false; } },
  { match: o => typeof o.answerVisible === "boolean" && typeof o.answer === "string", hide: (o, s) => { o.answer = s; o.answerVisible = false; }, show: (o, s) => { o.answer = s; o.answerVisible = true; } },
  { match: o => typeof o.state === "string" && typeof o.text === "string", hide: (o, s) => { o.text = s; o.state = "hidden"; }, show: (o, s) => { o.text = s; o.state = "value"; } },
  // Calculator display parts: {text, state: shown | hidden | blank}.
  { match: o => (o.state === "shown" || o.state === "hidden" || o.state === "blank") && typeof o.text === "string", hide: (o, s) => { o.text = s; o.state = "hidden"; }, show: (o, s) => { o.text = s; o.state = "shown"; } },
  { match: o => typeof o.show === "string" && typeof o.text === "string", hide: (o, s) => { o.text = s; o.show = "hidden"; }, show: (o, s) => { o.text = s; o.show = "show"; } },
  { match: o => typeof o.visibility === "string" && typeof o.text === "string", hide: (o, s) => { o.text = s; o.visibility = "hidden"; }, show: (o, s) => { o.text = s; o.visibility = "show"; } },
  { match: o => typeof o.mode === "string" && typeof o.text === "string" && typeof o.x === "number", hide: (o, s) => { o.text = s; o.mode = "hidden"; }, show: (o, s) => { o.text = s; o.mode = "text"; } },
];

function slots(value: unknown, path: (string | number)[] = []): Slot[] {
  if (!value || typeof value !== "object") return [];
  const found: Slot[] = [];
  if (!Array.isArray(value)) for (const r of rules) if (r.match(value as Json)) found.push({ path, hide: r.hide, show: r.show });
  for (const [k, v] of Object.entries(value)) found.push(...slots(v, [...path, Array.isArray(value) ? Number(k) : k]));
  return found;
}

function plant(envelope: unknown, slot: Slot, how: "hide" | "show", sentinel: string) {
  const copy = structuredClone(envelope) as Json;
  let node: unknown = copy;
  for (const key of slot.path) node = (node as Json)[key as string];
  slot[how](node as Json, sentinel);
  return copy;
}

interface Tool { name: string; envelopes: () => unknown[]; validate: (raw: unknown) => unknown; pupilSvg: (e: never) => string }

const tools: Tool[] = [
  { name: "algebra grid", envelopes: () => algebraGridExamples.flatMap(n => [algebraGrid.example(n), algebraGrid.example(n, true)]), validate: algebraGrid.validate, pupilSvg: e => algebraGrid.renderSvg(e, false) },
  { name: "bar model v3", envelopes: () => [...lessonExampleNames.flatMap(n => [lessonExample(n), lessonExample(n, true)]), ...exampleNames.flatMap(n => [example(n), example(n, true)])], validate: barModelV3.validate, pupilSvg: barModelV3.renderSvg },
  { name: "cuboids", envelopes: () => cuboidExamples.flatMap(x => [x.create(false), x.create(true)]), validate: cuboid.validate, pupilSvg: cuboid.renderSvg },
  { name: "probability trees", envelopes: () => treeExamples.flatMap(x => [x.make(false), x.make(true)]), validate: tree.validate, pupilSvg: tree.renderSvg },
  { name: "frequency trees", envelopes: () => frequencyTreeExamples.flatMap(x => [x.make(false), x.make(true)]), validate: frequencyTree.validate, pupilSvg: frequencyTree.renderSvg },
  { name: "constructions", envelopes: () => constructionExamples.flatMap(x => [x.make(false), x.make(true)]), validate: construction.validate, pupilSvg: construction.renderSvg },
  { name: "plans and elevations", envelopes: () => elevationExamples.flatMap(x => [x.make(false), x.make(true)]), validate: elevations.validate, pupilSvg: elevations.renderSvg },
  { name: "sample space diagrams", envelopes: () => ssExamples.flatMap(x => [x.make(false), x.make(true)]), validate: ss.validate, pupilSvg: ss.renderSvg },
  { name: "factor trees", envelopes: () => ftExamples.flatMap(x => [x.make(false), x.make(true)]), validate: ft.validate, pupilSvg: ft.renderSvg },
  { name: "written methods", envelopes: () => wmExamples.flatMap(x => [x.make(false), x.make(true)]), validate: wm.validate, pupilSvg: wm.renderSvg },
  { name: "function machines", envelopes: () => fmExamples.flatMap(x => [x.make(false), x.make(true)]), validate: fm.validate, pupilSvg: fm.renderSvg },
  { name: "bubble method", envelopes: () => bmExamples.flatMap(x => [x.make(false), x.make(true)]), validate: bm.validate, pupilSvg: bm.renderSvg },
  { name: "spinners, dice and bags", envelopes: () => poExamples.flatMap(x => [x.make(false), x.make(true)]), validate: po.validate, pupilSvg: po.renderSvg },
  { name: "coins and notes", envelopes: () => moneyExamples.flatMap(x => [x.make(false), x.make(true)]), validate: money.validate, pupilSvg: money.renderSvg },
  { name: "calculator displays", envelopes: () => calculatorExamples.flatMap(x => [x.make(false), x.make(true)]), validate: calculator.validate, pupilSvg: calculator.renderSvg },
  { name: "fraction shapes", envelopes: () => fractionExamples.flatMap(x => [x.make(false), x.make(true)]), validate: fractions.validate, pupilSvg: fractions.renderSvg },
  { name: "measures", envelopes: () => measureExamples.flatMap(x => [x.make(false), x.make(true)]), validate: measures.validate, pupilSvg: measures.renderSvg },
  { name: "maps", envelopes: () => mapExamples.flatMap(x => [x.make(false), x.make(true)]), validate: map.validate, pupilSvg: map.renderSvg },
  { name: "nets", envelopes: () => netExamples.flatMap(x => [x.make(false), x.make(true)]), validate: nets.validate, pupilSvg: nets.renderSvg },
  { name: "algebra tiles", envelopes: () => atExamples.flatMap(x => [x.make(false), x.make(true)]), validate: at.validate, pupilSvg: at.renderSvg },
  { name: "two-way tables", envelopes: () => twoWayTableExamples.flatMap(x => [x.make(false), x.make(true)]), validate: twoWayTable.validate, pupilSvg: twoWayTable.renderSvg },
  { name: "angle diagrams", envelopes: () => angleExamples.flatMap(x => [x.make(false), x.make(true)]), validate: angles.validate, pupilSvg: (e: angles.Envelope) => angles.renderSvg(e) },
  { name: "area and perimeter", envelopes: () => areaExamples.flatMap(x => [x.make(false), x.make(true)]), validate: area.validate, pupilSvg: (e: area.Envelope) => area.renderSvg(e) },
  { name: "geometry figures", envelopes: () => figureExamples.flatMap(x => [x.make(false), x.make(true)]), validate: figures.validate, pupilSvg: (e: figures.Envelope) => figures.renderSvg(e) },
  { name: "3D solids", envelopes: () => solidExamples.flatMap(x => [x.make(false), x.make(true)]), validate: solids.validate, pupilSvg: (e: solids.Envelope) => solids.renderSvg(e) },
  { name: "number line", envelopes: () => numberLineExamples.flatMap((_, i) => [numberLineExample(i), numberLineExample(i, true)]), validate: numberLine.validate, pupilSvg: numberLine.renderSvg },
  { name: "triangles", envelopes: () => triangleExamples.map(x => x.build()), validate: triangle.validate, pupilSvg: triangle.renderSvg },
  { name: "venn", envelopes: () => [...vennExamples, ...vennTeaching].flatMap(x => [x.make(false), x.make(true)]), validate: venn.validate, pupilSvg: venn.renderSvg },
];

describe("answer canary: hidden answers never reach pupil artwork", () => {
  for (const tool of tools) {
    it(`${tool.name}`, () => {
      let checked = 0;
      const leaks: string[] = [];
      for (const [i, envelope] of tool.envelopes().entries()) {
        for (const slot of slots(envelope)) {
          for (const sentinel of SENTINELS) {
            let shown: unknown, hidden: unknown, control: string;
            try {
              shown = tool.validate(plant(envelope, slot, "show", sentinel.value));
              hidden = tool.validate(plant(envelope, slot, "hide", sentinel.value));
              control = tool.pupilSvg(shown as never);
            } catch { continue; } // the slot rejects this sentinel, or the export is blocked
            if (drawnText(tool.pupilSvg(envelope as never)).includes(sentinel.find)) continue; // already on the page
            if (!drawnText(control).includes(sentinel.find)) continue; // not drawn as text: no signal
            checked++;
            if (drawnText(tool.pupilSvg(hidden as never)).includes(sentinel.find)) leaks.push(`example ${i} at ${slot.path.join(".")}`);
            break;
          }
        }
      }
      expect(leaks, `hidden answers visible in pupil SVG`).toEqual([]);
      // The gate must test something: each tool listed here has at least one checkable slot.
      expect(checked).toBeGreaterThan(0);
    });
  }
});
