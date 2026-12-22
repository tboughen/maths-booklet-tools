/**
 * The novice benchmark's driver: a "novice" who acts only through what is on screen (roles, labels
 * and visible text, never CSS classes), and counts every action. See docs/tools/USABILITY-BENCHMARK.md.
 */
import type { Download, Locator, Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { unzipSync, strFromU8 } from "fflate";

export type ViewportName = "1920" | "1366";
export const viewports: Record<ViewportName, { width: number; height: number }> = {
  "1920": { width: 1920, height: 1080 },
  "1366": { width: 1366, height: 768 },
};

/** How long one step may wait for its control. Short, so a stale task script fails fast with a clear step name. */
export const STEP_TIMEOUT = 4000;

export type Step = {
  n: number;
  kind: "click" | "dblclick" | "type" | "key" | "select" | "check" | "fold" | "confirm" | "paste";
  note: string;
  /** The control was on screen (inside the viewport and visible) before the step, with no scrolling or unfolding. */
  inView: boolean;
  /** Download or Examples was disabled straight after the step (a page lock). */
  locked: boolean;
  /** For typing steps: the drawing changed while typing, before any Enter (liveness, R5). */
  live?: boolean;
};

/** A fingerprint of the drawing: the largest SVG in the main area outside the settings column. */
export async function drawingPrint(page: Page): Promise<string> {
  return page
    .locator("main")
    .evaluate((main) => {
      const back = [...main.querySelectorAll("button")].find((b) => /Return to diagram/.test(b.textContent || ""));
      const column = main.querySelector("aside, [role=complementary]") ?? back?.parentElement;
      const svgs = [...main.querySelectorAll("svg")].filter((s) => !column?.contains(s) && !s.closest("button"));
      const big = svgs.sort((a, b) => {
        const ra = a.getBoundingClientRect();
        const rb = b.getBoundingClientRect();
        return rb.width * rb.height - ra.width * ra.height;
      })[0];
      if (!big) return "";
      // What a person sees change while typing: the drawn text and the number of drawn elements (not sizes,
      // which move with the preview zoom and layout).
      const text = `${big.querySelectorAll("*").length}|${big.textContent ?? ""}`;
      let h = 0;
      for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) | 0;
      return `${text.length}:${h}`;
    })
    .catch(() => "");
}

/** The settings column: the main area's aside, else the column that holds "↑ Return to diagram" (every tool has one). */
export function settingsColumn(page: Page): Locator {
  return page
    .locator("main aside, main [role=complementary]")
    .or(page.getByRole("button", { name: /Return to diagram/ }).locator("xpath=.."))
    .first();
}

export function toolbar(page: Page): Locator {
  return page.getByRole("group", { name: "Resource utilities" });
}

export async function toolbarLocked(page: Page): Promise<boolean> {
  const download = page.getByRole("button", { name: "Download", exact: true });
  const examples = page.getByRole("button", { name: "Examples", exact: true });
  const disabled = async (l: Locator) => (await l.count()) > 0 && (await l.first().isDisabled().catch(() => false));
  return (await disabled(download)) || (await disabled(examples));
}

async function inViewport(page: Page, target: Locator): Promise<boolean> {
  const box = await target.boundingBox({ timeout: 1000 }).catch(() => null);
  if (!box || box.width === 0 || box.height === 0) return false;
  const size = page.viewportSize()!;
  const visible = await target.isVisible().catch(() => false);
  return visible && box.y >= 0 && box.y + box.height / 2 <= size.height && box.x >= 0 && box.x + box.width / 2 <= size.width;
}

export class StepFailed extends Error {
  constructor(public step: number, public note: string, cause: unknown) {
    super(`step ${step} (${note}): ${String((cause as Error)?.message ?? cause).split("\n")[0]}`);
  }
}

/**
 * Counts actions the way the audit did: a click, double-click, select, tick or key press is one action,
 * typing a word or value into one field is one action.
 */
export class Novice {
  steps: Step[] = [];
  confirms: string[] = [];
  constructor(public page: Page) {}

  get actions() {
    return this.steps.length;
  }

  private async act(kind: Step["kind"], note: string, target: Locator | null, run: () => Promise<unknown>) {
    const n = this.steps.length + 1;
    const inView = target ? await inViewport(this.page, target) : true;
    const before = kind === "type" ? await drawingPrint(this.page) : "";
    try {
      await run();
    } catch (error) {
      throw new StepFailed(n, note, error);
    }
    await this.page.waitForTimeout(kind === "type" ? 250 : 120);
    const step: Step = { n, kind, note, inView, locked: await toolbarLocked(this.page) };
    if (kind === "type") step.live = (await drawingPrint(this.page)) !== before;
    this.steps.push(step);
  }

  /**
   * If an open options box covers the next target, a person closes it first (its Close button, else
   * Escape): one counted action noted "covered", so boxes that hide the next target show in the count.
   */
  private async uncover(target: Locator) {
    const ok = await target.click({ trial: true, timeout: 800 }).then(() => true, () => false);
    if (ok) return;
    const box = this.page.locator("dialog[open], [role=dialog]").filter({ visible: true }).last();
    if (!(await box.count())) return;
    const close = box.getByRole("button", { name: /^(Close options|Close|Done)$/ });
    if (await close.count()) await this.act("click", "close the options box (covered: it hid the next target)", close.first(), () => close.first().click({ timeout: STEP_TIMEOUT }));
    else await this.act("key", "Escape (covered: an options box hid the next target)", null, () => this.page.keyboard.press("Escape"));
  }
  async click(target: Locator, note: string) {
    await this.uncover(target);
    return this.act("click", note, target, () => target.click({ timeout: STEP_TIMEOUT }));
  }
  async dblclick(target: Locator, note: string) {
    await this.uncover(target);
    return this.act("dblclick", note, target, () => target.dblclick({ timeout: STEP_TIMEOUT }));
  }
  /**
   * Clicks a label on the drawing to edit it. If no text field has the focus afterwards (the click only
   * closed, or did not move, the open box), the novice closes the box and clicks again: counted, noted.
   */
  async clickToEdit(target: Locator, note: string) {
    await this.click(target, note);
    const editing = () => this.page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      return !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable);
    });
    if (await editing()) return;
    // The click did not open the label: close whatever box is still open, then click again.
    const box = this.page.locator("dialog[open], [role=dialog]").filter({ visible: true }).last();
    const close = box.getByRole("button", { name: /^(Close options|Close|Done)$/ });
    if (await close.count()) await this.act("click", "close the options box (the click did not move it)", close.first(), () => close.first().click({ timeout: STEP_TIMEOUT }));
    await this.click(target, `${note} again`);
  }
  /** Types a value into a field (replacing what was there) without committing it: one action. */
  type(target: Locator, text: string, note: string) {
    return this.act("type", note, target, () => target.fill(text, { timeout: STEP_TIMEOUT }));
  }
  /** Types at the keyboard focus (for in-place editors that focus themselves): one action. */
  typeHere(text: string, note: string) {
    return this.act("type", note, null, async () => {
      await this.page.keyboard.press("ControlOrMeta+a");
      await this.page.keyboard.type(text);
    });
  }
  /** Pastes tab-separated text (a spreadsheet selection) into a field: one action, like Ctrl+V. */
  paste(target: Locator, text: string, note: string) {
    return this.act("paste", note, target, async () => {
      await target.click({ timeout: STEP_TIMEOUT });
      await target.evaluate((el, value) => {
        const data = new DataTransfer();
        data.setData("text/plain", value);
        const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
        // A field that does not handle the paste gets the text typed in, as a browser would.
        if (el.dispatchEvent(event) && (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement)) {
          const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value")!.set!;
          setter.call(el, value.replace(/\r?\n/g, " "));
          el.dispatchEvent(new Event("input", { bubbles: true }));
        }
      }, text);
    });
  }
  key(key: string, note = key) {
    return this.act("key", note, null, () => this.page.keyboard.press(key));
  }
  select(target: Locator, option: string | { label: string }, note: string) {
    return this.act("select", note, target, () => target.selectOption(option, { timeout: STEP_TIMEOUT }));
  }
  check(target: Locator, note: string) {
    return this.act("check", note, target, () => target.check({ timeout: STEP_TIMEOUT }));
  }

  /** Opens a folded card or details by its visible name; counts one action only if it was folded. */
  async openFold(name: string | RegExp, scope: Locator = settingsColumn(this.page)) {
    const button = scope.getByRole("button", { name, exact: typeof name === "string" }).and(scope.locator("[aria-expanded]"));
    if (await button.count()) {
      const first = button.first();
      if ((await first.getAttribute("aria-expanded")) === "false") await this.act("fold", `open ${name}`, first, () => first.click({ timeout: STEP_TIMEOUT }));
      return;
    }
    const summary = scope.locator("summary").filter({ hasText: name }).first();
    const open = await summary.evaluate((s) => (s.parentElement as HTMLDetailsElement).open, undefined, { timeout: STEP_TIMEOUT }).catch(() => null);
    if (open === null) throw new StepFailed(this.steps.length + 1, `open ${name}`, new Error("no folded card or details with that name"));
    if (!open) await this.act("fold", `open ${name}`, summary, () => summary.click({ timeout: STEP_TIMEOUT }));
  }

  /** Presses a confirm dialog's button if one appeared: one action and one confirm (R10 counts confirms). */
  async confirmIfAsked(button: RegExp = /^(Use (this|these)\b|Replace|Continue|Open resource|Apply replacement|Reset|Start again)/) {
    const dialog = this.page.locator("dialog[open], [role=alertdialog], [role=dialog]").filter({ has: this.page.getByRole("button", { name: button }) });
    if (!(await dialog.count())) return;
    const visible = dialog.last();
    if (!(await visible.isVisible().catch(() => false))) return;
    const press = visible.getByRole("button", { name: button }).last();
    this.confirms.push((await press.innerText().catch(() => "?")).trim());
    await this.act("confirm", `confirm: ${this.confirms.at(-1)}`, press, () => press.click({ timeout: STEP_TIMEOUT }));
  }

  /** Whether a control exists and is visible now (for choosing between a future route and today's). Not an action. */
  async has(target: Locator) {
    return (await target.count()) > 0 && (await target.first().isVisible().catch(() => false));
  }
}

/** Opens the Examples gallery and presses the button on the named example card. */
export async function chooseExample(n: Novice, title: string | RegExp) {
  const page = n.page;
  await n.click(page.getByRole("button", { name: "Examples", exact: true }), "Examples");
  const card = page.getByRole("dialog").getByRole("article", { name: title });
  await n.click(card.getByRole("button", { name: /^Use this (example|shape)$|^Start from this|^Open$/ }).first(), `example: ${title}`);
  await n.confirmIfAsked();
}

// ---------- Exports ----------

export type SvgText = { printed: string[]; meta: string[] };

const entities: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
const decode = (s: string) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|\w+);/gi, (m, e: string) =>
    e[0] === "#" ? String.fromCodePoint(e[1] === "x" || e[1] === "X" ? parseInt(e.slice(2), 16) : Number(e.slice(1))) : entities[e] ?? m,
  );

/** The printed text of an SVG (its <text> elements) and its hidden metadata text (title, desc, aria-label). */
export function svgText(svg: string): SvgText {
  const printed = [...svg.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g)]
    .map((m) => decode(m[1].replace(/<[^>]+>/g, "")).replace(/\s+/g, " ").trim())
    .filter(Boolean);
  const meta = [
    ...[...svg.matchAll(/<(title|desc)\b[^>]*>([\s\S]*?)<\/\1>/g)].map((m) => decode(m[2].replace(/<[^>]+>/g, ""))),
    ...[...svg.matchAll(/aria-label="([^"]*)"/g)].map((m) => decode(m[1])),
  ].map((s) => s.trim()).filter(Boolean);
  return { printed, meta };
}

/** Counts the drawn shapes in an SVG (lines, paths, shapes, text). */
export function svgShapeCount(svg: string) {
  return (svg.match(/<(path|line|polyline|polygon|rect|circle|ellipse|text|use|image)\b/g) || []).length;
}

export async function downloadMenu(page: Page): Promise<{ items: string[]; text: string }> {
  const trigger = page.getByRole("button", { name: "Download", exact: true });
  if ((await trigger.getAttribute("aria-expanded")) !== "true") await trigger.click({ timeout: STEP_TIMEOUT });
  const menu = page.getByRole("menu").last();
  await menu.waitFor({ timeout: STEP_TIMEOUT });
  const items = (await menu.getByRole("menuitem").evaluateAll((els) => els.map((e) => (e.getAttribute("aria-label") || e.textContent || "").trim()))).filter(Boolean);
  const text = (await menu.innerText()).replace(/\s+/g, " ");
  return { items, text };
}

async function closeMenu(page: Page) {
  if (await page.getByRole("menu").count()) await page.keyboard.press("Escape");
}

async function readDownload(d: Download) {
  return readFile((await d.path())!);
}

async function pressMenuItem(page: Page, name: RegExp): Promise<Buffer | null> {
  const { items } = await downloadMenu(page);
  const label = items.find((i) => name.test(i));
  if (!label) {
    await closeMenu(page);
    return null;
  }
  // By accessible name: in the "Which copy?" menu the visible text is short ("SVG") and the name is the full label.
  const item = page.getByRole("menu").last().getByRole("menuitem", { name: label, exact: true }).first();
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 15000 }), item.click({ timeout: STEP_TIMEOUT })]);
  return readDownload(download);
}

export type Exports = {
  menu: string[];
  menuText: string;
  pupilSvg: string | null;
  answersSvg: string | null;
  answersVia: "menu" | "zip" | null;
  error?: string;
};

/** Downloads the pupil SVG and, if the tool offers one, the answers SVG (from its own menu item or from the ZIP). */
export async function grabExports(page: Page, { answers: wantAnswers = true } = {}): Promise<Exports> {
  const out: Exports = { menu: [], menuText: "", pupilSvg: null, answersSvg: null, answersVia: null };
  try {
    const { items, text } = await downloadMenu(page);
    out.menu = items;
    out.menuText = text;
    await closeMenu(page);
    const pupil = await pressMenuItem(page, /^(?!.*answer)(?!.*both).*\bSVG\b/i);
    out.pupilSvg = pupil ? pupil.toString("utf8") : null;
    if (!wantAnswers) return out;
    const answers = await pressMenuItem(page, /answer.*\bSVG\b|\bSVG\b.*answer/i);
    if (answers) {
      out.answersSvg = answers.toString("utf8");
      out.answersVia = "menu";
    } else {
      const zip = await pressMenuItem(page, /ZIP|^Both/i);
      if (zip) {
        const files = unzipSync(new Uint8Array(zip));
        const name = Object.keys(files).find((f) => /answer/i.test(f) && f.endsWith(".svg"));
        if (name) {
          out.answersSvg = strFromU8(files[name]);
          out.answersVia = "zip";
        }
      }
    }
  } catch (error) {
    out.error = String((error as Error).message).split("\n")[0];
    await closeMenu(page).catch(() => {});
  }
  return out;
}

/** Whether some visible element in the page shows this text (for task verify steps). */
export async function showsText(page: Page, text: string | RegExp) {
  for (const el of await page.getByText(text).all()) if (await el.isVisible().catch(() => false)) return true;
  return false;
}
