import type { ToolId } from "../../../src/site/routes";
import { chooseExample, settingsColumn, type Novice } from "../kit";
import type { ToolTask } from "./types";

/** Clicks a label on the diagram (its options box focuses the text), types, and presses Enter: three actions. */
async function relabel(n: Novice, name: string | RegExp, value: string) {
  await n.clickToEdit(n.page.getByRole("button", { name, exact: typeof name === "string" }).first(), `click ${name}`);
  await n.typeHere(value, `type ${value}`);
  await n.key("Enter");
}

/** Geometry and measure strand tasks (audit/geometry/tasks.md). */
export const geometryTasks: Partial<Record<ToolId, ToolTask>> = {
  triangle: {
    card: "Right-angled triangle with legs 6 cm and 8 cm and the hypotenuse x cm.",
    source: "audit/geometry/tasks.md T1",
    auditActions: 14,
    budget: 6,
    pupilHas: ["6 cm", "8 cm", "x cm"],
    async run(n) {
      await relabel(n, "Edit side bc", "6");
      await relabel(n, "Edit side ca", "8");
      await relabel(n, "Edit side ab", "x");
    },
  },

  angles: {
    card: "Angles on a straight line: 48° and x, with x = 132° saved as the answer for the answers copy.",
    source: "audit/geometry/tasks.md A1 (plus a saved answer, as in A2)",
    auditActions: 4,
    budget: 6,
    hiddenAnswer: "132°",
    pupilHas: ["48°", "x"],
    async run(n) {
      const p = n.page;
      await relabel(n, /^Select angle 1\b/, "48");
      await n.clickToEdit(p.getByRole("button", { name: /^Select angle 2\b/ }), "click x");
      await n.type(p.getByRole("dialog").getByRole("textbox", { name: /^Saved answer/ }), "132", "Saved answer 132");
      await n.key("Enter");
    },
  },

  area: {
    card: "Rectangle 8 cm by 5 cm.",
    source: "audit/geometry/tasks.md R1",
    auditActions: 8,
    budget: 5,
    pupilHas: ["8 cm", "5 cm"],
    pupilLacks: ["7 cm", "12 cm"],
    async run(n) {
      await n.select(n.page.getByRole("combobox", { name: "Start from a shape" }), { label: "Rectangle" }, "Start from: Rectangle");
      await relabel(n, /label on side 1\b/, "8 cm");
      // The rectangle's own example labels sit on sides 1 and 2 (12 cm, 7 cm); the card asks for 8 cm by 5 cm.
      await relabel(n, /label on side 2\b/, "5 cm");
    },
  },

  figures: {
    card: "Change the 62° angle on the default figure to 55°.",
    source: "audit/geometry/tasks.md F1",
    auditActions: 3,
    budget: 3,
    pupilHas: ["55°"],
    pupilLacks: ["62°"],
    async run(n) {
      await n.clickToEdit(n.page.getByRole("button", { name: /^Select angle/ }).first(), "click 62°");
      await n.typeHere("55", "type 55");
      await n.key("Enter");
    },
  },

  solids: {
    card: "Triangular prism 8 cm, 6 cm, 10 cm long, with the 6 cm as a pupil space (its value kept for the answers copy).",
    source: "audit/geometry/tasks.md S1 + S2",
    auditActions: 11,
    budget: 7,
    hiddenAnswer: "6 cm",
    pupilHas: ["8 cm", "10 cm"],
    async run(n) {
      const p = n.page;
      const typed = settingsColumn(p).getByRole("textbox", { name: /Type the maths/i });
      if (await n.has(typed)) {
        await n.type(typed, "triangular prism 8 cm, 6 cm, length 10 cm", "Type the maths");
        await n.key("Enter");
      } else {
        await chooseExample(n, /^Triangular prism$/);
        // Lengths are named by their label since GEO-12 (wave A), never by internal ids such as (l).
        await relabel(n, /^Select length 12 cm\b/, "10 cm");
      }
      await n.dblclick(p.getByRole("button", { name: /^Select length 6 cm\b/ }), "double-click 6 cm for a pupil space");
    },
  },

  nets: {
    card: "Net of a 3 × 2 × 1 cuboid.",
    source: "audit/geometry/tasks.md N1",
    auditActions: 6,
    budget: 5,
    async run(n) {
      const p = n.page;
      await n.select(p.getByRole("combobox", { name: "Shape", exact: true }), { label: "Cuboid" }, "Net of a: Cuboid");
      // The Shape card redraws the net as it is typed (GEO-14, wave B): no Replace step.
      await n.type(p.getByRole("textbox", { name: "Length", exact: true }), "3", "Length 3");
      await n.type(p.getByRole("textbox", { name: "Width", exact: true }), "2", "Width 2");
      await n.type(p.getByRole("textbox", { name: "Height", exact: true }), "1", "Height 1");
    },
    async verify(n) {
      const label = (await n.page.locator("main").getByRole("img").first().getAttribute("aria-label")) ?? "";
      return /6 faces/.test(label) ? null : `drawing says "${label}"`;
    },
  },

  cuboids: {
    card: "A 7 × 3 × 2 cm cuboid (the teacher types \"7 cm\" on the drawing).",
    source: "audit/geometry/tasks.md C1",
    auditActions: 9,
    budget: 4,
    pupilHas: ["7 cm", "3 cm", "2 cm"],
    pupilLacks: ["4 cm"],
    async run(n) {
      await relabel(n, /^Edit width label/, "7 cm");
    },
  },

  elevations: {
    card: "Change the solid so that the middle front stack is 2 cubes high; plan and elevations stay pupil spaces.",
    source: "audit/geometry/tasks.md E2",
    auditActions: 3,
    budget: 2,
    async run(n) {
      // The dropdown grid became a plan of +1 squares (GEO-19, wave A): one click adds a cube to the 1-cube stack.
      await n.click(n.page.getByRole("button", { name: /^Row 1 from the front, column 2 from the left: 1 cube\b/ }), "middle front stack: add a cube");
    },
    async verify(n) {
      const label = (await n.page.locator("main").getByRole("img").first().getAttribute("aria-label")) ?? "";
      return /8 cubes/.test(label) ? null : `drawing says "${label}"`;
    },
  },

  construction: {
    card: "Perpendicular bisector of AB where AB = 8 cm (A stays at 2.5 cm across); the bisector is the answer.",
    source: "audit/geometry/tasks.md K1",
    auditActions: null,
    budget: 5,
    async run(n) {
      const p = n.page;
      const moveB = async () => {
        await n.clickToEdit(p.getByRole("button", { name: /^Select point B/ }), "click B");
        // Exact position sits in the point box's "Position and mark" fold (wave A).
        const across = p.getByRole("dialog").getByRole("textbox", { name: "Distance across in centimetres" });
        if (!(await across.isVisible().catch(() => false))) await n.click(p.getByRole("dialog").getByText("Position and mark", { exact: true }), "open Position and mark");
        await n.type(p.getByRole("dialog").getByRole("textbox", { name: "Distance across in centimetres" }), "10.5", "Across 10.5");
        await n.key("Enter");
      };
      await moveB();
      if (await n.has(p.getByRole("button", { name: /^Select point B at \(10\.5,/ }))) return;
      // Today the saved construction blocks the move: remove it, move B, add it again.
      const constructions = p.getByRole("region", { name: "Ruler and compass constructions" });
      await n.click(constructions.getByRole("button", { name: "Remove" }).first(), "Remove the saved construction");
      await moveB();
      await n.select(constructions.getByRole("combobox", { name: /: From$/ }), { label: "A" }, "From A");
      await n.select(constructions.getByRole("combobox", { name: /: To$/ }), { label: "B" }, "To B");
      await n.click(constructions.getByRole("button", { name: "Add construction" }), "Add construction");
    },
    async verify(n) {
      const p = n.page;
      if (!(await p.getByRole("button", { name: /^Select point B at \(10\.5,/ }).count())) return "B did not move to 10.5 cm";
      // Saved constructions are listed under "On the drawing" (wave A); the add form keeps its own card.
      return (await p.getByLabel("On the drawing").getByText(/Perpendicular bisector/).count()) ? null : "no perpendicular bisector";
    },
  },

  map: {
    card: "Map with the scale 1 cm to 2 km.",
    source: "audit/geometry/tasks.md M1",
    auditActions: 3,
    budget: 3,
    pupilHas: ["2 km"],
    async run(n) {
      await n.openFold("Scale");
      await n.type(n.page.getByRole("textbox", { name: "Scale value" }), "2 km", "1 cm represents 2 km");
      await n.key("Enter");
    },
  },

  measures: {
    card: "Pencil on a ruler, with the reading (7 cm) a hidden answer for pupils.",
    source: "audit/geometry/tasks.md Me1",
    auditActions: 1,
    budget: 2,
    hiddenAnswer: "7 cm",
    async run(n) {
      await n.click(n.page.getByRole("button", { name: "Use the drawn value as a hidden answer" }), "Use the drawn value as a hidden answer");
    },
  },
};
