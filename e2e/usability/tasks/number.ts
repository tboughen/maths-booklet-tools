import type { ToolId } from "../../../src/site/routes";
import { settingsColumn, showsText } from "../kit";
import type { ToolTask } from "./types";

/** Number strand tasks (audit/number/tasks.md). */
export const numberTasks: Partial<Record<ToolId, ToolTask>> = {
  "bar-model": {
    card: "Share £60 in the ratio 3:2: one bar of 5 equal parts, the two shares braced, and £60 printed below.",
    source: "audit/number/tasks.md BM-T1 (names left out)",
    auditActions: 23,
    budget: 6,
    pupilHas: ["£60"],
    async run(n) {
      const p = n.page;
      const typed = settingsColumn(p).getByRole("textbox", { name: /Type the maths/i });
      if (await n.has(typed)) {
        await n.type(typed, "share £60 in the ratio 3:2", "Type the maths");
        await n.key("Enter");
        return;
      }
      await n.openFold("Start a new model");
      await n.type(p.getByRole("textbox", { name: "Ratio groups" }), "3:2", "Ratio groups 3:2");
      await n.click(p.getByRole("button", { name: "Inline ratio" }), "Inline ratio");
      await n.confirmIfAsked();
      await n.click(p.getByRole("button", { name: "Add whole or range label" }), "Add whole or range label");
      await n.type(p.getByRole("textbox", { name: "Saved label" }), "£60", "label £60");
      await n.select(p.getByRole("combobox", { name: "Pupil display" }), { label: "Print label" }, "Pupil display: Print label");
      await n.select(p.getByRole("combobox", { name: "Placement" }), { label: "below" }, "Placement: below");
      await n.click(p.getByRole("button", { name: "Apply", exact: true }), "Apply");
    },
    async verify(n) {
      return (await showsText(n.page, /5 sections/)) ? null : "the model does not have 5 sections";
    },
  },

  "ratio-table": {
    card: "4 eggs make 12 cakes; how many eggs for 30 cakes? Headings Eggs | Cakes; the eggs answer (10) is a pupil space.",
    source: "audit/number/tasks.md RT-T1",
    auditActions: 17,
    budget: 10,
    hiddenAnswer: "10",
    pupilHas: ["Eggs", "Cakes", "4", "12", "30"],
    async run(n) {
      const p = n.page;
      await n.click(p.getByRole("textbox", { name: "Edit column 1 heading" }), "first heading");
      for (const v of ["Eggs", "Cakes", "4", "12", "10", "30"]) {
        await n.typeHere(v, `type ${v}`);
        await n.key("Tab");
      }
      await n.key("Escape");
      await n.dblclick(p.getByRole("textbox", { name: /^Row 2 Eggs value/ }), "double-click the 10 for a pupil space");
      await n.click(p.getByRole("textbox", { name: /^Row 2 Cakes value/ }), "click the 30");
      await n.click(p.getByRole("dialog").getByRole("button", { name: "Show", exact: true }), "What pupils see: Show");
    },
  },

  "fraction-shapes": {
    card: "A rectangle in 8 equal parts with 3 shaded, and an answer line for 'what fraction is shaded'.",
    source: "audit/number/tasks.md FS-T1",
    auditActions: 5,
    budget: 5,
    async run(n) {
      const p = n.page;
      await n.select(p.getByRole("combobox", { name: "Shape A: type" }), { label: "Rectangle or grid" }, "Shape: Rectangle or grid");
      await n.select(p.getByRole("combobox", { name: "Shape A: columns" }), "8", "Columns 8");
      for (const i of [1, 2, 3]) await n.click(p.getByRole("button", { name: new RegExp(`^Part ${i} of shape A\\b`) }), `shade part ${i}`);
    },
    async verify(n) {
      return (await showsText(n.page, /3 of 8 shaded/)) ? null : "3 of 8 parts are not shaded";
    },
  },

  "factor-tree": {
    card: "Factor tree for 60 (60 → 6 × 10 → 2 × 3, 2 × 5) with the primes circled and the answer line 60 = 2² × 3 × 5.",
    source: "audit/number/tasks.md FT-T1",
    auditActions: 24,
    budget: 14,
    pupilHas: ["60", "6", "10"],
    async run(n) {
      const p = n.page;
      const split = async (node: RegExp, value: string | null, a: string, b: string) => {
        await n.click(p.getByRole("button", { name: node }).first(), `click ${node.source}`);
        if (value) await n.type(p.getByRole("textbox", { name: /^Text of the number/ }), value, `number ${value}`);
        await n.type(p.getByRole("textbox", { name: "First factor" }), a, `first factor ${a}`);
        await n.type(p.getByRole("textbox", { name: "Second factor" }), b, `second factor ${b}`);
        await n.click(p.getByRole("button", { name: "Split into two" }), "Split into two");
        await n.key("Escape", "close the options box (it covers the next number)");
      };
      await split(/^Edit the number at top/, "60", "6", "10");
      await split(/^Edit the number at level 1 6$/, null, "2", "3");
      await split(/^Edit the number at level 1 10$/, null, "2", "5");
      for (const [leaf, i] of [["2", 0], ["3", 0], ["2", 1], ["5", 0]] as const) {
        await n.click(p.getByRole("button", { name: new RegExp(`^Edit the number at level 2 ${leaf}$`) }).nth(i), `click ${leaf}`);
        await n.check(p.getByRole("checkbox", { name: "Circle this number" }), `circle ${leaf}`);
        await n.key("Escape", "close the options box");
      }
      await n.type(p.getByRole("textbox", { name: "Answer for the tree" }), "2^2 x 3 x 5", "answer 2^2 x 3 x 5");
    },
  },

  "written-method": {
    card: "Long multiplication 346 × 27 with the working rows and the answer (9342) as pupil spaces.",
    source: "audit/number/tasks.md WM-T2",
    auditActions: 7,
    budget: 8,
    // No hiddenAnswer: the SVG prints one digit per square and carries between them, so 9342 is never one string.
    pupilHas: ["346", "27"],
    async run(n) {
      const p = n.page;
      await n.select(p.getByRole("combobox", { name: "Method" }), { label: "Long multiplication" }, "Method: Long multiplication");
      await n.click(p.getByRole("button", { name: "Edit number 1" }), "number 1");
      await n.type(p.getByRole("textbox", { name: "Digits of number 1" }), "346", "346");
      await n.key("Enter");
      await n.click(p.getByRole("button", { name: "Edit number 2" }), "number 2");
      await n.type(p.getByRole("textbox", { name: "Digits of number 2" }), "27", "27");
      await n.key("Enter");
      await n.key("Escape", "close the options box");
      await n.openFold("Work the method out");
      await n.click(p.getByRole("button", { name: "Work out", exact: true }), "Work out");
    },
  },

  "calculator-display": {
    card: "Display 3.2×10⁵ × 4.1×10⁶; pupils fill in the result's number (1.312).",
    source: "audit/number/tasks.md CD-T1",
    auditActions: 1,
    budget: 2,
    hiddenAnswer: "1.312",
    async run(n) {
      await n.click(n.page.getByRole("button", { name: /^Result's number/ }), "click the result's number");
    },
  },

  "number-line": {
    card: "Show −2 < x ≤ 3 on the number line.",
    source: "audit/number/tasks.md NL-T1",
    auditActions: 2,
    budget: 2,
    async run(n) {
      await n.type(n.page.getByRole("textbox", { name: "Inequality or value" }), "-2 < x ≤ 3", "type -2 < x ≤ 3");
      await n.key("Enter");
    },
    async verify(n) {
      return (await showsText(n.page, /-2 < x ≤ 3|−2 < x ≤ 3/)) ? null : "the inequality is not drawn";
    },
  },

  "early-number": {
    card: "A ten frame with 7 counters plus a part-whole model 10 = 6 + □.",
    source: "audit/number/tasks.md EN-T1",
    auditActions: 1,
    budget: 2,
    pupilHas: ["10", "6"],
    async run(n) {
      await n.click(n.page.getByRole("button", { name: "Add part-whole model" }), "Add part-whole model");
    },
  },

  money: {
    card: "Coins A to D, pupils write each value, with a total line.",
    source: "audit/number/tasks.md M-T1",
    auditActions: 5,
    budget: 3,
    pupilHas: ["A", "B", "C", "D"],
    async run(n) {
      await n.openFold("Layout");
      await n.check(n.page.getByRole("checkbox", { name: "Total line" }), "Total line");
    },
  },
};
