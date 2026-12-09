import { embeddedInBooklet, resourceCopyId } from "./copyDocument";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import "./pageStyles";
import { NotFound } from "./NotFound";
import { SiteHeader } from "./SiteHeader";
import { SiteFooter } from "./SiteFooter";
import { ToolPageContext } from "./toolPage";
import { DocumentChangeContext } from "../editor-kit/documentChange";
import type { WorkPlace } from "./recentWork";
import { upgradeLegacyLink } from "./routes";
import { syncSettings, useIsGuest } from "./siteSettings";
import { StaffOnly } from "./StaffOnly";
import {
  AssessmentPage,
  bookletTools,
  QuestionBank,
  WorksheetPage,
  StarterPage,
  BookletPage,
  LibraryPage,
  SettingsPage,
  LiveToolsPage,
  PenLabPage,
  DiagramBuilderPage,
  HomePage,
  sectionName,
  readPage,
  readSection,
  type PageId,
  type SectionId,
} from "./registry";
import "./house-style.css";
import "./site.css";
import "./editor-frame.css";
import "./resource-utilities.css";
import "./usability.css";
import "./refinement.css";
import "./tablet.css";

/** Each page downloads on first visit; `onReady` runs once its code has loaded and mounted. */
function LazyPage({
  children,
  onReady,
}: {
  children: ReactNode;
  onReady: () => void;
}) {
  return (
    <Suspense
      fallback={
        <p className="site-page-loading" role="status">
          Loading…
        </p>
      }
    >
      {children}
      <Ready onReady={onReady} />
    </Suspense>
  );
}
/** Focuses the visible page's heading; false when its code has not loaded yet. */
function focusVisiblePage(host: HTMLElement | null) {
  const visible = host?.querySelector(".site-page:not([hidden])");
  const focusTarget =
    visible?.querySelector<HTMLElement>("h1") ??
    visible?.querySelector<HTMLElement>("#main-content");
  focusTarget?.focus({ preventScroll: true });
  return Boolean(focusTarget);
}
function Ready({ onReady }: { onReady: () => void }) {
  useEffect(onReady, [onReady]);
  return null;
}

/**
 * Each page's listener for its document steps, which keeps Home's "Carry on" row. One function
 * for each page, so the pages do not redraw. The store's code is fetched as the first page that
 * can change opens, not at the first change: a change made just before the page is left would
 * otherwise go unrecorded.
 */
const recorders = new Map<WorkPlace, (state: "changed" | "undone") => void>();
const recentWork = () => import("./recentWork");
function workRecorder(id: WorkPlace) {
  let recorder = recorders.get(id);
  if (!recorder) {
    void recentWork().catch(() => {});
    recorder = (state) => void recentWork().then((store) => store.workRecorder(id)(state));
    recorders.set(id, recorder);
  }
  return recorder;
}

/** The current address within the site: path, query and hash. */
const here = () => location.pathname + location.search + location.hash;

/** Editors mount on first use and remain mounted so drafts and undo survive navigation. */
export default function SiteApp() {
  const [section, setSection] = useState(() => readSection());
  const page: PageId = section === "paper-builder" ? "question-bank" : section;
  // A guest teacher from another school sees a short note on the school-only pages instead (StaffOnly.tsx).
  const guest = useIsGuest();
  const [visited, setVisited] = useState<PageId[]>([page]);
  const remembered = useRef<Partial<Record<SectionId, string>>>({});
  const host = useRef<HTMLDivElement>(null);
  // The page and section focus last moved to. Starting at the landing page means the first run,
  // and StrictMode's second run of the same effect in development, leave focus alone, so the
  // first Tab still reaches "Skip to content" (S95).
  const focusedRoute = useRef(`${page}|${section}`);
  // Set when navigation lands on a page whose code is still downloading.
  const focusPending = useRef(false);
  const pageReady = useCallback(() => {
    if (
      !focusPending.current ||
      host.current?.querySelector(".site-page:not([hidden]) [aria-modal=true]")
    )
      return;
    focusPending.current = !focusVisiblePage(host.current);
  }, []);
  // Each teacher's settings follow them between computers (siteSettings.ts); once, when the site opens.
  useEffect(() => {
    if (!embeddedInBooklet) void syncSettings();
  }, []);
  useEffect(() => {
    const back = () => {
      const next = readPage();
      setSection(readSection());
      setVisited((previous) =>
        previous.includes(next) ? previous : [...previous, next],
      );
    };
    const remember = () => {
      const next = readSection();
      remembered.current[next] = here();
      setSection(next);
    };
    window.addEventListener("maths-tools:route", remember);
    window.addEventListener("popstate", back);
    return () => {
      window.removeEventListener("popstate", back);
      window.removeEventListener("maths-tools:route", remember);
    };
  }, []);
  useEffect(() => {
    document.title = `${sectionName(section)} · Maths Dock`;
    const route = `${page}|${section}`;
    if (focusedRoute.current === route) return;
    focusedRoute.current = route;
    if (
      host.current?.querySelector(".site-page:not([hidden]) [aria-modal=true]")
    )
      return;
    focusPending.current = !focusVisiblePage(host.current);
  }, [page, section]);
  function navigate(event: MouseEvent<HTMLDivElement>) {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    const link = (event.target as HTMLElement).closest<HTMLAnchorElement>(
      "a[href]",
    );
    if (!link || link.target || link.hasAttribute("download")) return;
    if (link.classList.contains("site-skip")) {
      event.preventDefault();
      host.current?.querySelector<HTMLElement>("#main-content")?.focus();
      return;
    }
    const clicked = new URL(link.href, location.href).href;
    const url = new URL(upgradeLegacyLink(clicked) ?? clicked);
    // Inside the Booklet builder's diagram dialog the tool is the whole page: a link that would leave this copy
    // (another page, or the same page with another address) does nothing. In-page anchors still work.
    if (embeddedInBooklet && url.origin === location.origin && (url.pathname !== location.pathname || url.search !== location.search)) {
      event.preventDefault();
      return;
    }
    const next = readPage(url);
    if (
      url.origin !== location.origin ||
      next === "not-found" ||
      // Same-page anchors keep the browser's own behaviour.
      (url.hash &&
        url.pathname === location.pathname &&
        url.search === location.search)
    )
      return;
    event.preventDefault();
    remembered.current[readSection()] = here();
    const nextSection = readSection(url);
    const sectionLink =
      url.searchParams.size === 0 ||
      (nextSection === "paper-builder" && url.searchParams.size === 1);
    let href =
      sectionLink && !url.hash
        ? (remembered.current[nextSection] ?? url.pathname + url.search)
        : url.pathname + url.search + url.hash;
    if (resourceCopyId) {
      const destination = new URL(href, location.href);
      destination.searchParams.set("resourceCopy", resourceCopyId);
      href = destination.pathname + destination.search + destination.hash;
    }
    if (here() !== href) window.history.pushState({}, "", href);
    setVisited((previous) =>
      previous.includes(next) ? previous : [...previous, next],
    );
    setSection(nextSection);
    // Existing question and diagram routes already listen for these browser events.
    window.dispatchEvent(new PopStateEvent("popstate"));
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }
  return (
    <div className={`site-app${embeddedInBooklet ? " site-app--embedded" : ""}`} ref={host} onClick={navigate}>
      {!embeddedInBooklet && (
        <a className="site-skip" href="#main-content">
          Skip to content
        </a>
      )}
      {!embeddedInBooklet && <SiteHeader key={section} page={page} section={section} />}
      {page === "not-found" && (
        <div className="site-page">
          <NotFound />
          <SiteFooter />
        </div>
      )}
      {(page === "home" || page === "booklet-tools") && (
        <div className="site-page">
          <LazyPage key={page} onReady={pageReady}>
            {page === "home" ? <HomePage active /> : <DiagramBuilderPage active />}
          </LazyPage>
          <SiteFooter />
        </div>
      )}
      {bookletTools.map(
        (tool) =>
          visited.includes(tool.id) && (
            <div key={tool.id} className="site-page site-page--tool" hidden={page !== tool.id}>
              <LazyPage onReady={pageReady}>
                <ToolPageContext value={tool.id}>
                  <DocumentChangeContext value={embeddedInBooklet ? null : workRecorder(tool.id)}>
                    <tool.component active={page === tool.id} />
                  </DocumentChangeContext>
                </ToolPageContext>
              </LazyPage>
            </div>
          ),
      )}
      {visited.includes("question-bank") && (
        <div className="site-page" hidden={page !== "question-bank"}>
          <LazyPage onReady={pageReady}>
            {guest ? <StaffOnly active={page === "question-bank"} /> : <QuestionBank active={page === "question-bank"} />}
          </LazyPage>
        </div>
      )}
      {visited.includes("worksheets") && (
        <div className="site-page" hidden={page !== "worksheets"}>
          <LazyPage onReady={pageReady}>
            <DocumentChangeContext value={workRecorder("worksheets")}>
              <WorksheetPage active={page === "worksheets"} />
            </DocumentChangeContext>
          </LazyPage>
        </div>
      )}
      {visited.includes("starters") && (
        <div className="site-page" hidden={page !== "starters"}>
          <LazyPage onReady={pageReady}>
            <DocumentChangeContext value={workRecorder("starters")}>
              <StarterPage active={page === "starters"} />
            </DocumentChangeContext>
          </LazyPage>
        </div>
      )}
      {visited.includes("booklets") && (
        <div className="site-page" hidden={page !== "booklets"}>
          <LazyPage onReady={pageReady}>
            <DocumentChangeContext value={workRecorder("booklets")}>
              <BookletPage active={page === "booklets"} />
            </DocumentChangeContext>
          </LazyPage>
        </div>
      )}
      {visited.includes("library") && (
        <div className="site-page" hidden={page !== "library"}>
          <LazyPage onReady={pageReady}>
            <LibraryPage active={page === "library"} />
          </LazyPage>
        </div>
      )}
      {visited.includes("settings") && (
        <div className="site-page" hidden={page !== "settings"}>
          <LazyPage onReady={pageReady}>
            <SettingsPage active={page === "settings"} />
          </LazyPage>
        </div>
      )}
      {visited.includes("live-tools") && (
        <div className="site-page" hidden={page !== "live-tools"}>
          <LazyPage onReady={pageReady}>
            <LiveToolsPage active={page === "live-tools"} />
          </LazyPage>
        </div>
      )}
      {visited.includes("pen-lab") && (
        <div className="site-page" hidden={page !== "pen-lab"}>
          <LazyPage onReady={pageReady}>
            <PenLabPage active={page === "pen-lab"} />
          </LazyPage>
        </div>
      )}
      {visited.includes("assessment-follow-up") && (
        <div className="site-page" hidden={page !== "assessment-follow-up"}>
          <LazyPage onReady={pageReady}>
            {guest ? <StaffOnly active={page === "assessment-follow-up"} /> : <AssessmentPage active={page === "assessment-follow-up"} />}
          </LazyPage>
        </div>
      )}
    </div>
  );
}
