import { test, expect } from "./release-fixtures";
import { menuFor } from "./resource-actions";
import { toolIds } from "../src/site/routes";

/** U33: every download is mathsdock-<tool>-<content>-<date>.<ext>, built by one helper. */
for (const tool of toolIds) {
  test(`${tool}: downloads say which tool, what and when`, async ({ page }) => {
    await page.goto(`/tools/${tool}`);
    for (const [label, ext] of [["Download SVG", "svg"], ["Download PDF (actual size)", "pdf"], ["Save editable file", "json"]] as const) {
      await page.getByRole("button", { name: menuFor(label), exact: true }).click();
      const download = page.waitForEvent("download");
      await page.getByRole("menuitem", { name: label, exact: true }).click();
      const name = (await download).suggestedFilename();
      expect(name).toMatch(new RegExp(`^mathsdock-${tool}-([a-z0-9-]+-)?\\d{4}-\\d{2}-\\d{2}\\.${ext}$`));
    }
  });
}

// Tools with the Which copy? menu (campaign change 1) download the answers copy from its own item; the rest
// download what Show answers puts on screen.
const whichCopy = new Set(["probability-tree", "frequency-tree", "angles", "area", "figures", "charts", "construction", "map", "bar-model", "elevations", "solids"]);
for (const tool of ["charts", "probability-tree", "frequency-tree", "construction", "elevations", "angles", "area", "figures", "solids"]) {
  test(`${tool}: the teacher copy's download says "answers"`, async ({ page }) => {
    await page.goto(`/tools/${tool}`);
    await page.getByRole("checkbox", { name: /answers/i }).filter({ visible: true }).first().check();
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: whichCopy.has(tool) ? "Download answers SVG" : "Download SVG", exact: true }).click();
    expect((await download).suggestedFilename()).toMatch(new RegExp(`^mathsdock-${tool}-([a-z0-9-]+-)?answers-\\d{4}-\\d{2}-\\d{2}\\.svg$`));
  });
}

// Venn and the Which copy? tools have the Pupil, Answers and Both copies: the plain items are the pupil copy even while Show answers is on.
for (const tool of ["venn", ...whichCopy]) {
  test(`${tool}: the answers copy's download says "answers" and the plain download stays the pupil copy`, async ({ page }) => {
    await page.goto(`/tools/${tool}`);
    await page.getByRole("checkbox", { name: /answers/i }).filter({ visible: true }).first().check();
    for (const [label, answers] of [["Download answers SVG", true], ["Download SVG", false]] as const) {
      await page.getByRole("button", { name: "Download", exact: true }).click();
      const download = page.waitForEvent("download");
      await page.getByRole("menuitem", { name: label, exact: true }).click();
      const name = (await download).suggestedFilename();
      expect(name).toMatch(new RegExp(`^mathsdock-${tool}-([a-z0-9-]+-)?${answers ? "answers-" : ""}\\d{4}-\\d{2}-\\d{2}\\.svg$`));
      if (!answers) expect(name).not.toContain("-answers-");
    }
  });
}
