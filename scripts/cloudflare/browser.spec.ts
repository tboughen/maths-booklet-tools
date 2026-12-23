import { test, expect } from "@playwright/test";
import { readFile, writeFile } from "node:fs/promises";
import { PDFDocument } from "pdf-lib";
import { assetFile, type ReleaseManifest } from "./release";
import { hubNames, navLink } from "../../e2e/site-nav";
const manifest = JSON.parse(await readFile("cloudflare-release/manifest.json", "utf8")) as ReleaseManifest;
const downloads: {preset: string; name: string; path: string; pages: number}[] = [];
// The site's _headers set a Content-Security-Policy (site-headers.mjs). A blocked script, worker,
// font or image only shows as a console message, so collect them and fail the test.
const policyViolations = new WeakMap<object, string[]>();
test.afterEach(async ({page}) => {
  expect(policyViolations.get(page) ?? [], "Content-Security-Policy violations").toEqual([]);
});
test.beforeEach(async ({page, baseURL}) => {
  const violations: string[] = [];
  policyViolations.set(page, violations);
  page.on("console", message => { if (/Content Security Policy/i.test(message.text())) violations.push(message.text()); });
  if (baseURL?.startsWith("http://127.0.0.1:")) {
    // Local transport rehearsal only. The live site serves these through its gated Worker from R2.
    const byKey = new Map(manifest.assets.map(asset => [asset.key, asset]));
    await page.route(`${baseURL}/bank/assets/**`, async route => {
      const key = new URL(route.request().url()).pathname.slice(1);
      const asset = byKey.get(key);
      if (!asset) return route.fulfill({status: 404});
      await route.fulfill({status: 200, contentType: asset.contentType,
        headers: {"Accept-Ranges": "bytes", "Cache-Control": "private, max-age=31536000, immutable"},
        body: await readFile(assetFile("public", asset.sources[0]))});
    });
  } else if (baseURL && process.env.CF_ACCESS_CLIENT_ID && process.env.CF_ACCESS_CLIENT_SECRET) {
    // Live checks pass Cloudflare Access with a service token, sent only to the site itself.
    const site = new URL(baseURL).origin;
    const access = {"CF-Access-Client-Id": process.env.CF_ACCESS_CLIENT_ID, "CF-Access-Client-Secret": process.env.CF_ACCESS_CLIENT_SECRET};
    await page.route(url => url.origin === site, route => route.continue({headers: {...route.request().headers(), ...access}}));
  }
});
test("split hosting displays question/scheme canvases, PNG previews and both real export layouts", async ({page}, info) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.goto("/question-bank?code=U945&question=1MA1_JUN_2018_3H_Q3");
  await expect(page.locator(".site-page:not([hidden]) .qb-canvas-host canvas").first()).toBeVisible();
  await expect(page.locator(".qb-view-error")).toHaveCount(0);
  await page.getByRole("button", {name: "Mark scheme", exact: true}).click();
  await expect(page.getByRole("button", {name: "Mark scheme", exact: true})).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".qb-scheme-stage canvas").first()).toBeVisible();
  await expect(page.locator(".qb-view-error")).toHaveCount(0);
  await page.getByRole("button", {name: "Select question", exact: true}).click();
  await page.getByRole("combobox", {name: "Sparx code, topic or paper"}).fill("U350");
  await page.getByRole("button", {name: "Find", exact: true}).click();
  await page.getByRole("button", {name: "Select question", exact: true}).click();
  await (await navLink(page, "Paper builder")).click();
  await page.getByRole("searchbox", {name: "Search codes or topics"}).fill("NP9.12");
  await page.getByRole("checkbox", {name: "Include questions for NP9.12", exact: true}).check();
  await page.getByRole("region", {name: "Your paper", exact: true}).getByRole("button", {name: "Review paper", exact: true}).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("3 complete questions · 11 marks");
  await dialog.getByRole("button", {name: "Move question 3 up", exact: true}).click();
  await dialog.locator(".qb-paper-preview > summary").first().click();
  await expect.poll(() => dialog.locator(".qb-paper-preview img").first().evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBeTruthy();
  expect(await dialog.locator(".qb-paper-preview img").first().getAttribute("src")).toMatch(/^\/bank\/assets\/sha256\//);
  for (const preset of ["Compact practice", "Writing space"]) {
    await dialog.getByRole("radio", {name: preset, exact: true}).check();
    await dialog.getByRole("button", {name: "Prepare both PDFs", exact: true}).click();
    await expect(dialog.getByText("Both PDFs are ready")).toBeVisible({timeout: 60000});
    for (const name of ["Questions PDF", "Mark schemes PDF"]) {
      const pending = page.waitForEvent("download");
      await dialog.getByRole("button", {name, exact: true}).click();
      const download = await pending;
      const filename = `${preset.startsWith("Compact") ? "compact" : "writing"}-${name.startsWith("Questions") ? "questions" : "schemes"}.pdf`;
      const path = info.outputPath(filename);
      expect(download.suggestedFilename()).toBe(name.startsWith("Questions") ? "practice-questions.pdf" : "practice-mark-schemes.pdf");
      const blobUrl = download.url();
      expect(blobUrl).toMatch(/^blob:/);
      // Read the exact browser-generated download blob. Managed Windows browser
      // policies can pause multiple saveAs downloads awaiting a native prompt.
      const bytes = await page.evaluate(async url => {
        const response = await fetch(url);
        return Array.from(new Uint8Array(await response.arrayBuffer()));
      }, blobUrl);
      await writeFile(path, Buffer.from(bytes));
      await download.cancel();
      const pdf = await PDFDocument.load(await readFile(path));
      expect(pdf.getPageCount()).toBeGreaterThan(0);
      for (const p of pdf.getPages()) {
        const [short, long] = [p.getWidth(), p.getHeight()].sort((a, b) => a - b);
        expect(short).toBeCloseTo(595.28, 0); expect(long).toBeCloseTo(841.89, 0);
      }
      downloads.push({preset, name, path, pages: pdf.getPageCount()});
    }
  }
  await page.screenshot({path: info.outputPath("paper-review.png")});
  expect(errors).toEqual([]);
  await writeFile(info.outputPath("proof.json"), JSON.stringify({site: info.project.use.baseURL,
    transport: process.env.CLOUDFLARE_SITE_URL ? "real R2 through the gated site Worker" : "local intercepted R2 rehearsal",
    exportCapture: "exact clicked browser download blobs; native save-dialog policy not tested", downloads, errors}, null, 2));
});
test("graph and ratio tools work under the root base URL", async ({page}) => {
  await page.goto("/tools/graph");
  await expect(page.getByRole("heading", {name: "Graph tool", exact: true})).toBeVisible();
  await page.getByRole("button", {name: "Line by equation"}).click();
  await page.getByRole("button", {name: "Add line", exact: true}).click();
  // The graph opens on its one-line example, so the typed line is the second object.
  await expect(page.getByRole("button", {name: /Objects 2/})).toBeVisible();
  // The tool's name opens the switcher to every other tool.
  await page.locator(".site-page:not([hidden]) .tool-switcher-button").click();
  await page.getByRole("dialog", {name: "Switch diagram tool"}).getByRole("link", {name: "Ratio tables", exact: true}).click();
  await expect(page.getByRole("heading", {name: "Ratio tables", exact: true})).toBeVisible();
  await page.getByRole("button", {name: "Add row", exact: true}).click();
  // Ratio tables open on their three-row Pens example, so the new row is row 4.
  await expect(page.getByLabel("Row 4 Pens value", {exact: true})).toBeFocused();
  await expect(page.getByLabel("Row 4 Pens value", {exact: true})).toHaveValue("");
});

test("published navigation, tool startup and a synthetic HPP class export remain available", async ({page}, info) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', {name: 'Main sections'}).getByRole('link')).toHaveText(hubNames.map(name => new RegExp(`^${name}`)));
  await expect(page.locator('.site-brand img')).toBeVisible();
  // The department scheme is published as an immutable bank object, never as a static file.
  // Fetched from the page, so the live run's Access route applies (page.request bypasses routes).
  const schemes = await page.evaluate(async () => (await fetch('/bank/schemes.json', {headers: {Accept: 'application/json'}})).json());
  expect(schemes.school).toMatch(/^bank\/assets\/sha256\/[a-f0-9]{64}\.json$/);
  for (const [route, heading] of [['value-table-graph', 'Plotting quadratics'], ['cuboids', 'Cuboids']]) {
    await page.goto(`/?tool=${route}`);
    await expect(page.getByRole('heading', {name: heading, exact: true})).toBeVisible();
  }
  const data = JSON.parse(await readFile('src/assessment/presets-data.json', 'utf8'));
  const parts: {label: string; marks: number}[] = data.presets.filter((p: {id: string}) => ['HPP1_H', 'HPP2_H'].includes(p.id)).flatMap((p: {parts: {label: string; marks: number}[]}) => p.parts);
  const number = (p: {label: string}) => Number(p.label.match(/\d+/)![0]);
  parts.sort((a, b) => number(b) % 2 - number(a) % 2 || number(a) - number(b));
  await page.goto('/assessment-follow-up');
  await page.getByLabel('Choose assessment', {exact: true}).selectOption('HPP1-2_H');
  await page.getByText('View or edit mapping', {exact: true}).click();
  await expect(page.locator('.af-table').first().locator('tbody tr td:first-child')).toHaveText(parts.map(p => p.label));
  await page.getByText('View or edit mapping', {exact: true}).click();
  await page.getByLabel('Paste marks', {exact: true}).fill(parts.map(() => '0').join('\t'));
  await page.getByRole('button', {name: 'Generate class pack', exact: true}).click();
  const button = page.getByRole('button', {name: 'Download class PDF', exact: true}).first();
  await expect(button).toBeEnabled({timeout: 60000});
  const pending = page.waitForEvent('download'); await button.click();
  const download = await pending;
  const bytes = await page.evaluate(async url => Array.from(new Uint8Array(await (await fetch(url)).arrayBuffer())), download.url());
  await download.cancel();
  await writeFile(info.outputPath('synthetic-class.pdf'), Buffer.from(bytes));
  const pdf = await PDFDocument.load(new Uint8Array(bytes));
  expect(pdf.getPageCount()).toBeGreaterThan(0);
  for (const p of pdf.getPages()) { expect(p.getWidth()).toBeCloseTo(595.28, 0); expect(p.getHeight()).toBeCloseTo(841.89, 0); }
});
