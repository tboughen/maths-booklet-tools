import type { ToolId } from "../../../src/site/routes";
import { settingsColumn, type Novice } from "../kit";
import type { ToolTask } from "./types";

/** Clicks a label on the diagram (its options box focuses the text), types, and presses Enter: three actions. */
async function relabel(n: Novice, name: string | RegExp, value: string) {
  await n.clickToEdit(n.page.getByRole("button", { name, exact: typeof name === "string" }).first(), `click ${name}`);
  await n.typeHere(value, `type ${value}`);
  await n.key("Enter");
}

const fruit = [["Apple", "12"], ["Banana", "7"], ["Orange", "9"], ["Grape", "4"], ["Pear", "6"]];

/** Statistics and probability strand tasks (audit/statistics/tasks.md). */
export const statisticsTasks: Partial<Record<ToolId, ToolTask>> = {
  "probability-tree": {
    card: "A bag has 4 green and 6 yellow counters; two are taken without replacement. First-pick probabilities shown, second-pick probabilities as pupil spaces.",
    source: "audit/statistics/tasks.md probability-tree T1",
    auditActions: 15,
    budget: 14,
    hasHidden: true,
    pupilHas: ["Green", "Yellow"],
    async run(n) {
      const p = n.page;
      await n.openFold("Fill probabilities");
      await n.type(p.getByRole("textbox", { name: "Items in the bag, in branch order" }), "4, 6", "bag 4, 6");
      await n.select(p.getByRole("combobox", { name: "Drawing" }), { label: "Without replacement" }, "Without replacement");
      await n.click(p.getByRole("button", { name: "Fill from bag" }), "Fill from bag");
      await n.confirmIfAsked();
      await relabel(n, "Edit outcome for Red", "Green");
      await relabel(n, "Edit outcome for Blue", "Yellow");
      // Second stage: rename only if the names did not follow the first stage.
      if (await n.has(p.getByRole("button", { name: /^Edit outcome for Green, Red$/ }))) await relabel(n, /^Edit outcome for Green, Red$/, "Green");
      if (await n.has(p.getByRole("button", { name: /^Edit outcome for (Green|Yellow), Blue$/ }))) await relabel(n, /^Edit outcome for (Green|Yellow), Blue$/, "Yellow");
      for (const path of ["Green, Green", "Green, Yellow", "Yellow, Green", "Yellow, Yellow"]) {
        await n.dblclick(p.getByRole("button", { name: new RegExp(`^Edit probability for ${path}\\b`) }), `double-click P(${path}) for a pupil space`);
      }
    },
  },

  venn: {
    card: "ξ = {1, …, 20}, A = multiples of 3, B = even numbers: put the numbers in and make the intersection (6, 12, 18) a pupil space.",
    source: "audit/statistics/tasks.md venn T1 (definitions left out)",
    auditActions: 16,
    budget: 8,
    hiddenAnswer: "12",
    pupilHas: ["3", "9", "15", "2", "4", "1", "5"],
    async run(n) {
      const p = n.page;
      const middle = p.getByRole("button", { name: /^Edit region: A and B(, pupil space)?$/ });
      // Wave A: type the sets as on the board, then Sort places the numbers (one teacher-only step).
      const typed = settingsColumn(p).getByRole("textbox", { name: "Type the sets" });
      if (await n.has(typed)) {
        await n.type(typed, "ξ = 1-20, A = multiples of 3, B = even", "Type the sets");
        await n.click(settingsColumn(p).getByRole("button", { name: /^(Sort the numbers into regions|Sorted:)/ }), "Sort the numbers into regions");
        if (!/pupil space/.test((await middle.getAttribute("aria-label")) ?? ""))
          await n.dblclick(middle, "double-click the intersection for a pupil space");
        return;
      }
      const regions: [string, string][] = [
        ["A and B", "6, 12, 18"],
        ["A, outside B", "3, 9, 15"],
        ["B, outside A", "2, 4, 8, 10, 14, 16, 20"],
        ["Outside all sets", "1, 5, 7, 11, 13, 17, 19"],
      ];
      // A region's button name gains ", pupil space" when it is one (the opening example already has the intersection as one).
      for (const [region, members] of regions) await relabel(n, new RegExp(`^Edit region: ${region}(, pupil space)?$`), members);
      if (!/pupil space/.test((await middle.getAttribute("aria-label")) ?? ""))
        await n.dblclick(middle, "double-click the intersection for a pupil space");
    },
  },

  charts: {
    card: "Favourite fruit: Apple 12, Banana 7, Orange 9, Grape 4, Pear 6. Bar chart; pupils draw the Orange and Pear bars.",
    source: "audit/statistics/tasks.md charts T1",
    auditActions: 20,
    budget: 8,
    hasHidden: true,
    pupilHas: fruit.map(([f]) => f),
    async run(n) {
      const p = n.page;
      const column = settingsColumn(p);
      // The Start from strip above the drawing (shared with the other tools) holds the chart types.
      await n.click(p.getByRole("button", { name: "Bar chart", exact: true }).first(), "Bar chart");
      const rows = column.getByRole("table").first().getByRole("row");
      // Paste first (the Datawrapper habit); type the table only if the paste did not fill it.
      await n.paste(column.getByRole("textbox", { name: "Category 1 label" }), fruit.map((r) => r.join("\t")).join("\n"), "paste the 5 × 2 table");
      if ((await column.getByRole("textbox", { name: "Value for Pear" }).count()) === 0) {
        for (let i = 0; i < 4; i++) {
          await n.type(rows.nth(i + 1).getByRole("textbox").first(), fruit[i][0], `label ${fruit[i][0]}`);
          await n.type(rows.nth(i + 1).getByRole("textbox").nth(1), fruit[i][1], `value ${fruit[i][1]}`);
        }
        await n.click(p.getByRole("button", { name: "Add a category at the end" }), "Add a category at the end");
        await n.type(rows.nth(5).getByRole("textbox").first(), "Pear", "label Pear");
        await n.type(rows.nth(5).getByRole("textbox").nth(1), "6", "value 6");
      }
      if (await n.page.getByRole("button", { name: "Download", exact: true }).isDisabled()) {
        await n.type(column.getByRole("textbox", { name: "Axis end" }), "14", "Axis end 14 (Apple 12 is off the axis)");
      }
      await n.dblclick(p.getByRole("button", { name: "Edit bar: Orange" }), "double-click Orange for a pupil space");
      await n.dblclick(p.getByRole("button", { name: "Edit bar: Pear" }), "double-click Pear for a pupil space");
    },
  },

  "frequency-tree": {
    card: "120 pupils: Year 10 54, Year 11 66; walk/bus 30/24 and 40/26; pupils fill the second level.",
    source: "audit/statistics/tasks.md frequency-tree T1",
    auditActions: 13,
    budget: 35,
    hasHidden: true,
    pupilHas: ["120", "Year 10", "Year 11", "walk", "bus", "54", "66"],
    async run(n) {
      const p = n.page;
      await relabel(n, "Edit total", "120");
      await relabel(n, "Edit group name for men", "Year 10");
      await relabel(n, "Edit group name for women", "Year 11");
      await relabel(n, /^Edit group name for Year 10, like coffee$/, "walk");
      await relabel(n, /^Edit group name for Year 10, do not like coffee$/, "bus");
      for (const [who, v] of [["Year 10", "54"], ["Year 10, walk", "30"], ["Year 10, bus", "24"], ["Year 11", "66"], ["Year 11, walk", "40"], ["Year 11, bus", "26"]]) {
        await relabel(n, new RegExp(`^Edit count for ${who}\\b`), v);
      }
      for (const who of ["Year 10", "Year 11"]) {
        await n.dblclick(p.getByRole("button", { name: new RegExp(`^Edit count for ${who},? ?(pupil space)?$`) }), `double-click ${who}'s count to show it`);
      }
    },
  },

  "two-way-table": {
    card: "Boys/Girls by Football/Tennis/Swimming with counts 12, 8, 5 and 9, 11, 6; the totals as pupil spaces (grand total 51).",
    source: "audit/statistics/tasks.md two-way-table T1",
    auditActions: 16,
    budget: 8,
    hiddenAnswer: "51",
    pupilHas: ["Boys", "Girls", "Football", "Tennis", "Swimming", "12", "11"],
    async run(n) {
      const p = n.page;
      const table = "\tFootball\tTennis\tSwimming\nBoys\t12\t8\t5\nGirls\t9\t11\t6";
      await n.paste(p.getByRole("textbox", { name: "Corner heading" }), table, "paste the 3 × 4 table");
      if ((await p.getByRole("textbox", { name: "Heading for column 3" }).count()) === 0 || !(await p.getByRole("textbox", { name: "Heading for column 3" }).inputValue())) {
        await n.type(p.getByRole("textbox", { name: "Corner heading" }), "", "clear the corner");
        if (!(await p.getByRole("textbox", { name: "Heading for column 3" }).count())) await n.click(p.getByRole("button", { name: "Add column" }), "Add column");
        const headings: [string, string][] = [
          ["Heading for column 1", "Football"], ["Heading for column 2", "Tennis"], ["Heading for column 3", "Swimming"],
          ["Heading for row 1", "Boys"], ["Heading for row 2", "Girls"],
        ];
        for (const [name, v] of headings) await n.type(p.getByRole("textbox", { name, exact: true }), v, `${name}: ${v}`);
        // Cells by position in the entry grid (their names follow the headings).
        const rows = p.getByRole("table", { name: "Table entries" }).getByRole("row");
        for (const [r, values] of [[1, ["12", "8", "5"]], [2, ["9", "11", "6"]]] as const) {
          for (const [c, v] of values.entries()) await n.type(rows.nth(r).getByRole("textbox").nth(c + 1), v, `row ${r} cell ${c + 1}: ${v}`);
        }
      }
      await n.openFold("Totals");
      await n.click(p.getByRole("button", { name: "Complete totals" }), "Complete totals");
      await n.confirmIfAsked();
    },
  },

  "sample-space": {
    card: "Spinner A 1–4 by spinner B 1–3, products; pupils fill in, with the first column of cells shown as examples.",
    source: "audit/statistics/tasks.md sample-space T1",
    auditActions: 16,
    budget: 16,
    hiddenAnswer: "12",
    pupilHas: ["×", "Spinner A", "Spinner B"],
    async run(n) {
      const p = n.page;
      for (const name of ["Remove column 6", "Remove column 5", "Remove column 4", "Remove row 6", "Remove row 5"]) {
        await n.click(p.getByRole("button", { name, exact: true }), name);
      }
      await n.type(p.getByRole("textbox", { name: "Corner sign" }), "×", "corner ×");
      await n.type(p.getByRole("textbox", { name: "Event down the side" }), "Spinner A", "Event down the side");
      await n.type(p.getByRole("textbox", { name: "Event across the top" }), "Spinner B", "Event across the top");
      // A next-step chip offers the products once the corner says ×; otherwise the Fill the cells card.
      const chip = p.getByRole("group", { name: "Next steps" }).getByRole("button", { name: /products/ }).first();
      if (await n.has(chip)) await n.click(chip, "next step: products");
      else {
        await n.openFold("Fill the cells");
        await n.select(p.getByRole("combobox", { name: "Fill with" }), { label: "Products" }, "Fill with: Products");
        await n.click(p.getByRole("button", { name: "Fill empty cells" }), "Fill empty cells");
        await n.confirmIfAsked();
      }
      for (const row of [1, 2, 3, 4]) {
        await n.dblclick(p.getByRole("button", { name: `Edit the cell for ${row}, 1` }), `show cell ${row}, 1`);
      }
    },
  },

  "probability-objects": {
    card: "A 5-sector spinner A, B, B, C, A and a bag of 3 red and 2 blue counters.",
    source: "audit/statistics/tasks.md probability-objects T1",
    auditActions: 9,
    budget: 17,
    pupilHas: ["A", "B", "C"],
    async run(n) {
      const p = n.page;
      await n.click(p.getByRole("button", { name: "Add a sector" }), "Add a sector");
      for (const [i, v] of ["A", "B", "B", "C", "A"].entries()) {
        await n.clickToEdit(p.getByRole("button", { name: `Edit the spinner, sector ${i + 1}` }), `sector ${i + 1}`);
        await n.typeHere(v, `type ${v}`);
        await n.key("Enter");
      }
      await n.click(p.getByRole("button", { name: "Add a bag" }), "Add a bag");
    },
    async verify(n) {
      const label = (await n.page.locator("main").getByRole("img").first().getAttribute("aria-label")) ?? "";
      return /bag/i.test(label) ? null : `drawing says "${label}"`;
    },
  },
};
