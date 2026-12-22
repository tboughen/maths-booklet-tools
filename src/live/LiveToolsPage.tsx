/**
 * Live tools (docs/tools/LIVE-TOOLS.md): things to work with in front of a class, rather than diagrams to
 * print. The page shows the same board a lesson opens; Display puts it full screen with the pen and the clock.
 */
import { lazy, Suspense, useEffect, useState } from "react";
import { MonitorPlay } from "lucide-react";
import { PageHeading } from "../site/PageHeading";
import { LiveBoard, type LiveView } from "./LiveBoard";
import { LIVE_TOOLS, liveStateHref, readLiveState, startNet, type LiveToolId } from "./liveLinks";
import { readSetup } from "./graph/liveGraph";
import { readQuad } from "./quad/liveQuad";
import { readChance } from "./chance/liveChance";
import "../library/present/present.css";
import "./live.css";

const LiveDisplay = lazy(() => import("./LiveDisplay").then((m) => ({ default: m.LiveDisplay })));
const EscapeRoom = lazy(() => import("./escape/EscapeRoom").then((m) => ({ default: m.EscapeRoom })));
const FrozenWindow = lazy(() => import("./frost/FrozenWindow").then((m) => ({ default: m.FrozenWindow })));
/** Whole-class games: their own screen with their own full screen button, never a board. */
const isGame = (t: LiveToolId) => t === "escape" || t === "frost";

const firstViews = (): Record<LiveToolId, LiveView> => {
  const here = readLiveState(location);
  return {
    nets: { href: liveStateHref(here.tool === "nets" ? here : { tool: "nets", envelope: startNet() }) },
    graph: { href: liveStateHref(here.tool === "graph" ? here : { tool: "graph", setup: readSetup(new URLSearchParams()) }) },
    quad: { href: liveStateHref(here.tool === "quad" ? here : { tool: "quad", setup: readQuad(new URLSearchParams()) }) },
    chance: { href: liveStateHref(here.tool === "chance" ? here : { tool: "chance", setup: readChance(new URLSearchParams()) }) },
    escape: { href: liveStateHref({ tool: "escape" }) },
    frost: { href: liveStateHref({ tool: "frost" }) },
  };
};

export default function LiveToolsPage({ active = true }: { active?: boolean }) {
  const [tool, setTool] = useState<LiveToolId>(() => readLiveState(location).tool);
  const [views, setViews] = useState(firstViews);
  const [presenting, setPresenting] = useState(false);
  const view = views[tool];
  const name = LIVE_TOOLS.find((t) => t.id === tool)!.name;
  const setView = (v: LiveView) => setViews((all) => ({ ...all, [tool]: v }));

  // The address always opens what is on the board, so it can be copied into a lesson.
  useEffect(() => {
    if (!active) return;
    if (location.search + location.hash !== view.href) history.replaceState(history.state, "", location.pathname + view.href);
  }, [view.href, active]);
  useEffect(() => {
    if (active) document.title = "Live tools · MathsDock";
  }, [active]);

  return (
    <main className="live-tools" id="main-content" tabIndex={-1}>
      <PageHeading title="Live tools" description="Fold nets, build straight-line and quadratic graphs, watch relative frequency settle, and run the Christmas escape room and puzzle quiz in front of the class. A lesson opens the tool set up for its question.">
        <div className="live-tabs" role="tablist" aria-label="Live tools">
          {LIVE_TOOLS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={tool === t.id} onClick={() => setTool(t.id)}>
              {t.name}
            </button>
          ))}
        </div>
        {!isGame(tool) && <button type="button" className="qb-button qb-present" onClick={() => setPresenting(true)}><MonitorPlay size={16} aria-hidden="true" />Present</button>}
      </PageHeading>
      {/* The escape room is its own whole-class screen, with its own full screen button (teacher controls). */}
      {tool === "escape" && active && <Suspense fallback={null}><div className="live-page-escape"><EscapeRoom /></div></Suspense>}
      {tool === "frost" && active && <Suspense fallback={null}><div className="live-page-escape"><FrozenWindow /></div></Suspense>}
      {/* Keyed by what is on the board, so Display hands it back as it left it. */}
      {!isGame(tool) && !presenting && active && <div className="live-page-board"><LiveBoard key={`${tool}|${presenting}`} title={name} url={view.href} saved={view} onView={setView} inPage /></div>}
      {presenting && !isGame(tool) && (
        <Suspense fallback={null}>
          <LiveDisplay tool={tool} title={name} view={view} onView={setView} onExit={() => setPresenting(false)} />
        </Suspense>
      )}
    </main>
  );
}
