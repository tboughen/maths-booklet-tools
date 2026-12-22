/**
 * Measurements the novice benchmark takes on every tool, without any task: the first screen,
 * the shared-shell wording (R11) and the Examples flow. Labels and roles only, never CSS classes.
 */
import type { Browser, Page } from "@playwright/test";
import { settingsColumn, toolbarLocked, STEP_TIMEOUT } from "./kit";

export type FirstScreen = {
  exportsEnabled: boolean;
  /** Settings controls (buttons, fields, switches) visible in the settings column above the fold, card headers and help left out. */
  controlsAboveFold: number;
  /** Card fold headers visible above the fold. */
  cardHeadersAboveFold: number;
  /** The settings column's full height divided by the viewport height (1 = fits). */
  columnScreens: number;
  startFromStrip: boolean;
  moreOptionsCard: boolean;
  typeTheMathsCard: boolean;
  whatPupilsSeeCard: boolean;
  showAnswersSwitch: boolean;
  /** A status line such as "Pupil copy · 2 pupil spaces · prints 12 × 8 cm". */
  statusLine: string | null;
  printSizeText: string | null;
  tipLine: boolean;
  /** Clickable targets drawn over the diagram (an R4 indicator; R4 itself is judged by people). */
  diagramTargets: number;
  /** Developer words seen in the settings column or under the preview (an R8 indicator). */
  jargon: string[];
};

const JARGON = /\b(px|viewBox|schema|node|svg element|DOM|null|undefined|NaN)\b|\(rule [A-Z]+\d+\)|\((p|pb|c|a|n|s)\d+\)|\bid\b/g;

async function visibleTextIn(page: Page, re: RegExp) {
  for (const el of await page.locator("main").getByText(re).all()) if (await el.isVisible().catch(() => false)) return (await el.innerText()).replace(/\s+/g, " ").trim();
  return null;
}

/** The print size the page shows ("Prints at 12.00 × 8.50 cm" or a status line's "prints 12 × 8 cm"). */
export const readPrintSize = (page: Page) => visibleTextIn(page, /prints (at )?[\d.]+\s*×\s*[\d.]+\s*cm/i);

export async function measureFirstScreen(page: Page): Promise<FirstScreen> {
  const column = settingsColumn(page);
  const size = page.viewportSize()!;
  const inColumn = await column
    .evaluate((aside, height) => {
      const visible = (el: Element) => {
        const r = el.getBoundingClientRect();
        const style = getComputedStyle(el);
        return r.width > 0 && r.height > 0 && style.visibility !== "hidden" && style.display !== "none" && !el.closest("[hidden],[inert]") && r.top < height && r.bottom > 0;
      };
      const controls = [...aside.querySelectorAll("button, input:not([type=hidden]), select, textarea, [role=switch], [role=checkbox], [role=radio], [role=combobox], [role=slider], summary, [contenteditable=true]")].filter(visible);
      let headers = 0;
      let settings = 0;
      for (const el of controls) {
        const name = (el.getAttribute("aria-label") || el.textContent || "").trim();
        const header = el.tagName === "SUMMARY" || (el.hasAttribute("aria-expanded") && !!el.closest("h2,h3,h4"));
        if (header) headers++;
        else if (/^Help:|^↑ Return to diagram/.test(name)) continue;
        else settings++;
      }
      return { settings, headers, screens: aside.scrollHeight / height };
    }, size.height)
    .catch(() => ({ settings: -1, headers: -1, screens: -1 }));

  const visibleText = async (re: RegExp, scope = page.locator("main")) => {
    const l = scope.getByText(re);
    for (const el of await l.all()) if (await el.isVisible().catch(() => false)) return (await el.innerText()).replace(/\s+/g, " ").trim();
    return null;
  };
  const shown = async (l: ReturnType<Page["locator"]>) => (await l.count()) > 0 && (await l.first().isVisible().catch(() => false));

  const statusLine = await visibleText(/^(Pupil copy|Teacher copy|Answers copy)\s*·/);
  const printSizeText = await readPrintSize(page);
  // A "Start from" strip of example previews: a region, group or list named "Start from", or a visible
  // heading/caption starting "Start from" outside the settings column (a "Start from a shape" field label does not count).
  const startFrom =
    (await shown(page.getByRole("region", { name: /^Start from/i }))) ||
    (await shown(page.getByRole("group", { name: /^Start from/i }).filter({ hasNot: page.getByRole("combobox") }))) ||
    (await shown(page.getByRole("navigation", { name: /^Start from/i }))) ||
    (await shown(page.getByRole("list", { name: /^Start from/i }))) ||
    (await page.locator("main").evaluate((main) => {
      const back = [...main.querySelectorAll("button")].find((b) => /Return to diagram/.test(b.textContent || ""));
      const column = main.querySelector("aside, [role=complementary]") ?? back?.parentElement;
      return [...main.querySelectorAll("h2, h3, h4, p, span, strong, div")].some((el) => {
        if (el.children.length > 2 || column?.contains(el) || el.closest("label")) return false;
        const r = el.getBoundingClientRect();
        return r.width > 0 && r.height > 0 && /^Start from\b/.test((el.textContent || "").trim());
      });
    }).catch(() => false));
  const moreOptions = await shown(column.getByRole("button", { name: /^More options/ }).or(column.locator("summary").filter({ hasText: /^More options/ })));
  const typeTheMaths = await shown(column.getByRole("heading", { name: /Type the maths/i }).or(column.getByRole("textbox", { name: /Type the maths/i })));
  const whatPupilsSee = await shown(page.getByRole("region", { name: "What pupils see" }).or(column.getByRole("heading", { name: "What pupils see" })));
  const showAnswers = await shown(page.getByRole("checkbox", { name: /show answers/i }).or(page.getByRole("switch", { name: /show answers/i })));
  const tipLine = (await page.getByRole("button", { name: "Hide this tip" }).count()) > 0;

  const diagramTargets = await page
    .locator("main")
    .evaluate((main) => {
      const aside = main.querySelector("aside, [role=complementary]");
      const svgs = [...main.querySelectorAll("svg")].filter((s) => !aside?.contains(s));
      const big = svgs.map((s) => ({ s, r: s.getBoundingClientRect() })).sort((a, b) => b.r.width * b.r.height - a.r.width * a.r.height)[0];
      if (!big) return 0;
      const r = big.r;
      return [...main.querySelectorAll("button, [role=button], [tabindex='0']")].filter((el) => {
        if (aside?.contains(el) || el.closest("[role=group][aria-label='Resource utilities'], [aria-label='Zoom and print size']")) return false;
        const b = el.getBoundingClientRect();
        const cx = b.left + b.width / 2;
        const cy = b.top + b.height / 2;
        return b.width > 0 && cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom;
      }).length;
    })
    .catch(() => 0);

  const text = `${await column.innerText().catch(() => "")}\n${statusLine ?? ""}`;
  const jargon = [...new Set([...text.matchAll(JARGON)].map((m) => m[0]))];

  return {
    exportsEnabled: !(await toolbarLocked(page)),
    controlsAboveFold: inColumn.settings,
    cardHeadersAboveFold: inColumn.headers,
    columnScreens: Math.round(inColumn.screens * 100) / 100,
    startFromStrip: startFrom,
    moreOptionsCard: moreOptions,
    typeTheMathsCard: typeTheMaths,
    whatPupilsSeeCard: whatPupilsSee,
    showAnswersSwitch: showAnswers,
    statusLine,
    printSizeText,
    tipLine,
    diagramTargets,
    jargon,
  };
}

export type UndoState = { enabled: boolean; label: string };

/** Whether Undo is on after the task, and what it says (a labelled undo names the action). */
export async function undoState(page: Page): Promise<UndoState> {
  const undo = page.getByRole("button", { name: /^Undo\b/ }).first();
  if (!(await undo.count())) return { enabled: false, label: "" };
  const label = (await undo.evaluate((b) => [b.getAttribute("aria-label"), b.getAttribute("title"), b.getAttribute("aria-description"), b.textContent].filter(Boolean).join(" | "))).trim();
  return { enabled: await undo.isEnabled(), label };
}

export type ExamplesFlow = {
  galleryOpens: boolean;
  examples: number;
  /** The distinct verbs on the gallery's open buttons ("Use this example", "Use this shape"). */
  verbs: string[];
  /** The confirm dialog's button after choosing an example, if one appeared. */
  confirmVerb: string | null;
  /** An undo notice ("Example loaded · Undo") appeared instead. */
  undoNotice: boolean;
  error?: string;
};

/** Opens Examples on a fresh page, reads the open verbs, opens the first example and notes any confirm or undo notice. */
export async function measureExamples(browser: Browser, url: string, viewport: { width: number; height: number }): Promise<ExamplesFlow> {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const out: ExamplesFlow = { galleryOpens: false, examples: 0, verbs: [], confirmVerb: null, undoNotice: false };
  try {
    await page.goto(url);
    await page.getByRole("button", { name: "Examples", exact: true }).click({ timeout: 15000 });
    const dialog = page.getByRole("dialog").filter({ has: page.getByRole("article") }).first();
    await dialog.waitFor({ timeout: STEP_TIMEOUT });
    out.galleryOpens = true;
    out.examples = await dialog.getByRole("article").count();
    const names = await dialog.getByRole("article").getByRole("button").allInnerTexts();
    const verbs = names.map((s) => s.trim()).filter((s) => /^(Use|Open|Start|Load|Choose)\b/.test(s) && !/worked version/i.test(s));
    out.verbs = [...new Set(verbs)];
    const first = dialog.getByRole("article").first().getByRole("button", { name: /^(Use|Open|Start|Load|Choose)\b/ }).filter({ hasNotText: /worked version/i }).first();
    await first.click({ timeout: STEP_TIMEOUT });
    await page.waitForTimeout(400);
    const confirm = page.locator("dialog[open], [role=alertdialog], [role=dialog]").filter({ hasNot: page.getByRole("article") });
    if ((await confirm.count()) && (await confirm.last().isVisible())) {
      const buttons = (await confirm.last().getByRole("button").allInnerTexts()).map((s) => s.trim()).filter((s) => s && !/^(Cancel|Close|✕|×)$/.test(s));
      out.confirmVerb = buttons.at(-1) ?? "?";
      await confirm.last().getByRole("button", { name: out.confirmVerb, exact: true }).last().click({ timeout: STEP_TIMEOUT }).catch(() => {});
      await page.waitForTimeout(300);
    }
    out.undoNotice = await page.locator("main").evaluate((main) =>
      [...main.querySelectorAll("button")].some((b) => {
        const r = b.getBoundingClientRect();
        return /^\s*Undo\b/.test(b.textContent || "") && r.width > 0 && !b.closest("[aria-label='Resource utilities']");
      }),
    );
  } catch (error) {
    out.error = String((error as Error).message).split("\n")[0];
  }
  await context.close();
  return out;
}
