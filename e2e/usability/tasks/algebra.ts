import type { ToolId } from "../../../src/site/routes";
import { settingsColumn, showsText, type Novice } from "../kit";
import type { ToolTask } from "./types";

/** Clicks something on the diagram whose options box focuses its text field, types, and presses Enter: three actions. */
async function editInPlace(n: Novice, name: string | RegExp, value: string) {
  await n.click(n.page.getByRole("button", { name, exact: typeof name === "string" }).first(), `click ${name}`);
  await n.typeHere(value, `type ${value}`);
  await n.key("Enter");
}

/** Algebra strand tasks (audit/algebra/tasks.md). */
export const algebraTasks: Partial<Record<ToolId, ToolTask>> = {
  graph: {
    card: "Plot y = 2x + 1 for x from −3 to 3 (y from −5 to 7). Pupils draw the line: blank grid on the pupil copy, the line on the answers copy.",
    source: "audit/algebra/tasks.md G1",
    auditActions: 38,
    budget: 8,
    hiddenAnswer: "y = 2x + 1",
    pupilHas: ["-3", "3", "7"],
    async run(n) {
      const p = n.page;
      await n.click(p.getByRole("button", { name: "Line by equation" }), "Line by equation");
      await n.typeHere("y = 2x + 1", "type y = 2x + 1");
      await n.key("Enter");
      await n.click(p.getByRole("dialog").getByRole("button", { name: "On the pupil copy" }), "line: On the pupil copy → pupils draw it");
      await n.click(p.getByRole("dialog").getByRole("button", { name: "Close options" }), "close the options box");
      await n.openFold("Precise axis ranges");
      for (const [field, v] of [["x minimum", "-3"], ["x maximum", "3"], ["y minimum", "-5"], ["y maximum", "7"]]) {
        await n.type(settingsColumn(p).getByRole("textbox", { name: field }), v, `${field} ${v}`);
        await n.key("Enter");
      }
    },
  },

  "value-table-graph": {
    card: "Table of values for y = x² − 2x − 3 (x from −3 to 3) with y(1) = −4 given and the other y values as pupil spaces.",
    source: "audit/algebra/tasks.md V2 (range kept at −3..3)",
    auditActions: 39,
    budget: 6,
    pupilHas: ["-4"],
    async run(n) {
      await editInPlace(n, "Edit equation", "y = x^2 - 2x - 3");
      await editInPlace(n, "Edit y for column 5", "-4");
    },
    async verify(n) {
      return (await showsText(n.page, /y = x² − 2x − 3|y = x² - 2x - 3/)) ? null : "the equation is not y = x² − 2x − 3";
    },
  },

  "expanding-factorising": {
    card: "Expand (x + 5)(x − 2) with a grid: pupils fill the products; one answer line; the question printed.",
    source: "audit/algebra/tasks.md E1",
    auditActions: 23,
    budget: 7,
    pupilHas: ["+5", "-2"],
    async run(n) {
      const p = n.page;
      await n.type(p.getByRole("textbox", { name: "Question expression" }), "(x+5)(x-2)", "Question expression");
      await n.key("Enter");
      await editInPlace(n, /^Row 1, column 3: /, "+5");
      await n.key("Escape", "close the options box");
      await editInPlace(n, /^Row 3, column 1: /, "-2");
      await n.key("Escape", "close the options box");
      await n.check(p.getByRole("checkbox", { name: "Print question" }), "Print question");
      await n.select(p.getByRole("combobox", { name: "Answer lines" }), { label: "1 line" }, "Answer lines: 1 line");
    },
  },

  "function-machine": {
    card: "5 → ×3 → +2 → output as a pupil space (answer 17), with an answers copy.",
    source: "audit/algebra/tasks.md F1",
    auditActions: 16,
    budget: 8,
    hiddenAnswer: "17",
    pupilHas: ["5", "× 3", "+ 2"],
    async run(n) {
      await editInPlace(n, "Edit the start", "5");
      await n.key("Escape", "close the options box");
      await editInPlace(n, "Edit the box 1", "x3");
      await n.key("Escape", "close the options box (it covers box 2)");
      await editInPlace(n, "Edit the box 2", "+2");
      await n.key("Escape", "close the options box");
      await editInPlace(n, "Edit the end", "17");
      await n.key("Escape", "close the options box");
      await n.dblclick(n.page.getByRole("button", { name: /^Edit the end/ }), "double-click the end for a pupil space");
    },
  },

  "bubble-method": {
    card: "Solve 5x − 4 = 21: the teacher fills +4 / +4 and 5x = 25 as hidden answers (pupil spaces), with an answers copy.",
    source: "audit/algebra/tasks.md B2",
    auditActions: 20,
    budget: 14,
    hiddenAnswer: "25",
    pupilHas: ["21"],
    async run(n) {
      const p = n.page;
      const items: [RegExp, string][] = [
        [/^Edit the left side of the first line/, "5x - 4"],
        [/^Edit the right side of the first line/, "21"],
        [/^Edit the left bubble of step 1/, "+4"],
        [/^Edit the right bubble of step 1/, "+4"],
        [/^Edit the left side of line 2/, "5x"],
        [/^Edit the right side of line 2/, "25"],
      ];
      for (const [name, v] of items) {
        await editInPlace(n, name, v);
        await n.key("Escape", "close the options box (it covers the next item)");
      }
      for (const [name] of items.slice(2)) {
        await n.dblclick(p.getByRole("button", { name }), `double-click ${name.source} for a pupil space`);
        await n.key("Escape", "close the options box");
      }
    },
  },

  "algebra-tiles": {
    card: "Tiles for 2x + 3 + x + 1, with the expression line and the simplified answer (3x + 4) hidden for pupils.",
    source: "audit/algebra/tasks.md T1",
    auditActions: 21,
    budget: 7,
    hiddenAnswer: "3x + 4",
    async run(n) {
      const p = n.page;
      await n.type(p.getByRole("textbox", { name: "Tiles for" }), "2x + 3 + x + 1", "Tiles for 2x + 3 + x + 1");
      await n.key("Enter");
      await n.openFold("Expression and answer");
      await n.check(p.getByRole("checkbox", { name: "Expression under the tiles" }), "Expression under the tiles");
      await n.check(p.getByRole("checkbox", { name: /^Simplified answer/ }), "Simplified answer");
      await n.click(p.getByRole("button", { name: "Collect like terms" }), "Collect like terms");
    },
  },

  patterns: {
    card: "A row of squares growing at both ends (3, 5, 7 …), with pattern 4 for pupils to draw.",
    source: "audit/algebra/tasks.md P1",
    auditActions: 5,
    budget: 4,
    async run(n) {
      const p = n.page;
      await n.select(p.getByRole("combobox", { name: "Arm 2: direction" }), { label: "Left" }, "Arm 2 grows Left");
      await n.select(p.getByRole("combobox", { name: "Arm 2: starts at row" }), "0", "Arm 2 starts at row 0");
      await n.select(p.getByRole("combobox", { name: "Arm 2: starts at column" }), "-1", "Arm 2 starts at column -1");
    },
  },
};
