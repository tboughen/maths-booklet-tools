/**
 * The Model board (Tim, 6 December 2026; docs/tools/PRESENT-BOOKLETS.md "Model board"). The "Model" button on a
 * lesson's Worked example or Our turn opens them side by side over the booklet, as two equal cards (no heading: each
 * card names itself, Tim 9 Dec 2026). Each card builds up one step at a time (the worked example opens blank),
 * lighting the card's numbered steps, always in colour on screen. The Display ribbon holds the board's controls (Tim,
 * 9 Dec 2026): Model and Whiteboards are two ticks, at least one on, and Back returns to the page.
 * - Model alone: the Worked example beside Our turn.
 * - Whiteboards alone (the "Whiteboards" button on the question opens this): a whiteboard like the Your turn's first
 *   question beside a squared Working card, endless downwards, that zooms and scrolls like any card.
 * - Both: the Worked example or Our turn beside the whiteboard.
 * - Step back and Next step are pinned ("Back" alone is the ribbon's way up a level) to the bottom of each card. A tall card scrolls inside itself, with a fade at the
 *   top or bottom to show there is more; − and + zoom it when it needs scrolling.
 * - Each card's ink belongs to the card and is measured in the card's own units, so it scrolls and zooms with the
 *   question and never moves on it. The ink is the class's, saved with the booklet's.
 * - The pen writes anywhere on the board (Tim, 8 Dec 2026): a stroke belongs where it starts. Started on a card's
 *   question it is the card's; started anywhere else (the gaps, the headings, round the sheet) it is the board's and
 *   draws over everything, kept for the board as it is now (the two cards, or the whiteboard showing).
 * - Whiteboards from the question engine (docs/content/QUESTION-ENGINE.md) say "Level n of N". Easier, Harder and
 *   Another one make a new whiteboard on the spot at that level, added after the saved ten. It lives only on this
 *   board: its ink is kept while the board is open and never saved (the class ink keeps the saved ten).
 */
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, RefreshCw, ZoomIn, ZoomOut } from "lucide-react";
import { AnnotationLayer, type AnnotationSettings } from "../../bank/AnnotationLayer";
import type { Stroke } from "../../bank/annotations";
import { cleared } from "../../bank/mathsObjects";
import type { ModelPictures, ModelSpot } from "../../../packages/resource-core/src/booklet-launch";
import { prefixSvgIds } from "../../../packages/resource-core/src/svg-ids";
import { colourFrames } from "./modelColour";
import { useTouchScroll } from "./touchScroll";
import { drawingFrame, readySegments, setPenPeek, stepSegments, toolsBeforeBoard, toolsBeforeSteps, useConstructionTools, type PenTools } from "./constructionTools";
import type { MathsToolsState } from "../../bank/mathsToolsGeometry";
import { ToolsOverlay } from "./ToolsOverlay";
import { chooseRows } from "./modelLayout";

/** Millimetres to the PDF points the pen measures in. */
const PT = 72 / 25.4;
/** The board's ink is measured in a board this many units wide, so it keeps its place when the screen size changes. */
const BOARD = 1600;
/** Zoom steps; 1 fits the whole card. */
const ZOOMS = [0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.25, 1.5, 1.75, 2];

/** "e" the Worked example, "o" Our turn, "y1" to "y10" the whiteboards, "w1" to "w10" the Working paper beside each
 * whiteboard; "b" the board's own ink with the two model cards showing, "by1" to "by10" with a model card and that
 * whiteboard, "bw1" to "bw10" with that whiteboard and its Working paper. */
export type ModelKey = "e" | "o" | `y${number}` | `w${number}` | "b" | `by${number}` | `bw${number}`;
/** How the board opens: from the Worked example, Our turn, or the question's Whiteboards button. */
export type ModelStart = "e" | "o" | "y";
/** Working paper: as wide as a booklet card, with centimetre squares (Tim, 9 Dec 2026: a ruler laid on it measures
 *  1 cm a square), measured in the pen's units (points). */
const PAPER = 170 * PT, SQUARE = 10 * PT;
/** The frames of one card, drawn on demand. */
export type ModelDrawer = (key: ModelKey) => ModelPictures | null;
/** A launch's question family, when the engine made its whiteboards: its levels and a maker for more. */
export type ModelEngine = {
  /** Every level of the family, easiest first; `usable` those this launch's layout can hold. */
  levels: { level: number; name: string }[]; usable: number[];
  /** The level of the launch's own whiteboard n (1-based). */ levelOf: (n: number) => number | null;
  /** Another whiteboard at a level, never one with these keys, at a help level; null if none can be made. */
  another: (level: number, avoid: string[], help?: Help) => MadeBoard | null;
  /**
   * Less help (Tim, 17 Dec 2026): the help the whiteboards print and the levels of help below it, when the family has
   * them; null for no Less help. `same` makes saved whiteboard n again, `remade` one made here, at another help.
   */
  helps: { own: Help; less: Help[] } | null;
  same: (n: number, help: Help) => MadeBoard | null;
  remade: (seed: string, level: number, help: Help) => MadeBoard | null;
};
/** How much help a whiteboard prints: all of it, headings only, none. */
export type Help = "full" | "frame" | "none";
type MadeBoard = { pictures: ModelPictures; key: string; seed: string };
type Extra = MadeBoard & { level: number; help?: Help };
/** The ink of whiteboards made on the spot, for the pen bar: it never joins the class ink or its undo history. */
export type LocalInk = { hasInk: boolean; canUndo: boolean; undo: () => void; clear: () => void };

type Props = {
  title: string; cards: ModelSpot[]; whiteboards: number; /** The Your turn's first question, e.g. "Q1". */ like: string;
  draw: ModelDrawer; start: ModelStart; engine?: ModelEngine;
  /** The ribbon's ticks: the model cards, the whiteboards; at least one is on. */ model: boolean; boards: boolean;
  inkKey: (card: ModelKey) => string; strokes: (key: string) => Stroke[]; onCommit: (key: string, strokes: Stroke[]) => void;
  active: boolean; settings: AnnotationSettings; tint?: string; cursor?: string;
  /** Back to the page (Escape with the pen down; the ribbon's Back does the same). */ onClose: () => void;
  /** The ink keys of the cards on the board now, so the pen bar's Clear clears what the teacher sees. */ onShowing?: (keys: string[]) => void;
  /** With a whiteboard made on the spot showing, its own ink for the pen bar's Undo and Clear; null otherwise. */ onLocalInk?: (local: LocalInk | null) => void;
  /** The pen's ruler and compasses, while the pen is out: a construction's steps move them (constructionTools.ts). */ tools?: PenTools;
  /** Sets the pen's ruler and compasses, pen out or not: closing the board puts back the ones from before its steps. */ resetTools?: (tools: Pick<MathsToolsState, "ruler" | "compasses">) => void;
  /** The pen's tools as they are, pen out or not, so the ones put back are the teacher's own. */ penTools?: MathsToolsState;
};

/** Colour is always on (Tim, 9 Dec 2026). */
const colour = true;

export function ModelBoard({ title, cards, whiteboards: saved, like, draw, start, engine, model: showModel, boards, inkKey: savedInkKey, strokes: savedStrokes, onCommit: savedCommit, active, settings, tint, cursor, onClose, onShowing, onLocalInk, tools, resetTools, penTools }: Props) {
  // Closing the board (leaving Model) puts away the tools its constructions brought out (Tim, 14 Dec 2026).
  const reset = useRef(resetTools); reset.current = resetTools;
  const own = useRef(penTools); own.current = penTools;
  useEffect(() => {
    setPenPeek(() => own.current ?? { loupe: false });
    return () => { setPenPeek(null); const before = toolsBeforeBoard(); if (before) reset.current?.(before); };
  }, []);
  // Stepping back or moving to another card or whiteboard puts away the tools the steps brought out, pen up or down
  // (Tim, 19 Dec 2026): they belong to the step that left them.
  const tidy = useCallback(() => { const before = toolsBeforeSteps(); if (before) reset.current?.(before); }, []);
  const example = cards.find((c) => c.card === 0), ourTurn = cards.find((c) => c.card === 1);
  const [wb, setWb] = useState(1);
  const [left, setLeft] = useState<"e" | "o">(start === "o" && ourTurn ? "o" : example ? "e" : "o");
  const pictures = useMemo(() => new Map<ModelKey, ModelPictures | null>(), []);
  // Whiteboards made on the spot follow the saved ones (numbered on from them), with ink kept on this board only.
  const [extras, setExtras] = useState<Extra[]>([]);
  const [localInk, setLocalInk] = useState<Record<string, Stroke[]>>({});
  // Each change to that ink, so Undo takes back the last one (Clear included).
  const [localUndo, setLocalUndo] = useState<{ key: string; before: Stroke[] }[]>([]);
  const [madeError, setMadeError] = useState("");
  const whiteboards = saved + extras.length;
  const extraOf = (k: ModelKey) => { const m = /^b?[yw](\d+)$/.exec(k); return m && Number(m[1]) > saved ? extras[Number(m[1]) - saved - 1] : undefined; };
  const isLocal = (k: ModelKey) => { const m = /^b?[yw](\d+)$/.exec(k); return !!m && Number(m[1]) > saved; };
  const inkKey = (k: ModelKey) => { const x = extraOf(k); return isLocal(k) ? `local|${k}|${x?.seed ?? ""}${x?.help ? `|${x.help}` : ""}` : savedInkKey(k); };
  const strokes = (key: string) => (key.startsWith("local|") ? localInk[key] ?? [] : savedStrokes(key));
  const setLocal = (key: string, s: Stroke[]) => {
    setLocalUndo((u) => [...u, { key, before: localInk[key] ?? [] }]);
    setLocalInk((o) => ({ ...o, [key]: s }));
  };
  const onCommit = (key: string, s: Stroke[]) => { if (key.startsWith("local|")) setLocal(key, s); else savedCommit(key, s); };
  const get = useCallback((k: ModelKey) => {
    // Working paper has no drawing.
    if (k.startsWith("w")) return null;
    const m = /^y(\d+)$/.exec(k);
    if (m && Number(m[1]) > saved) return extras[Number(m[1]) - saved - 1]?.pictures ?? null;
    if (!pictures.has(k)) pictures.set(k, draw(k));
    return pictures.get(k) ?? null;
  }, [draw, pictures, extras, saved]);
  // Opened from Our turn, the worked example shows in full beside it (it has been modelled already).
  const [steps, setSteps] = useState<Record<string, number>>(() => (start === "o" ? { e: Math.max(0, (get("e")?.frames.length ?? 1) - 1) } : {}) as Record<string, number>);
  const [focus, setFocus] = useState<ModelKey>(start === "y" ? "y1" : start);
  const shown: ModelKey[] = boards ? (showModel ? [left, `y${wb}`] : [`y${wb}`, `w${wb}`]) : [example ? "e" : "o", ...(example && ourTurn ? ["o" as const] : [])];
  const boardKey: ModelKey = boards ? (showModel ? `by${wb}` : `bw${wb}`) : "b";
  // Ticking Whiteboards on puts the whiteboard in focus, so the clicker steps it.
  const wasBoards = useRef(boards);
  useEffect(() => { if (boards && !wasBoards.current) setFocus(`y${wb}`); wasBoards.current = boards; }, [boards, wb]);
  const showingKeys = [...shown, boardKey].filter((k) => !isLocal(k)).map(inkKey).join("\n");
  const localShowing = [...shown, boardKey].filter(isLocal).map(inkKey);
  const localLive = useRef({ localShowing, localInk, localUndo });
  localLive.current = { localShowing, localInk, localUndo };
  const localHasInk = localShowing.some((k) => (localInk[k]?.length ?? 0) > 0);
  useEffect(() => {
    if (!onLocalInk) return;
    if (!localShowing.length) { onLocalInk(null); return; }
    onLocalInk({
      hasInk: localHasInk, canUndo: localUndo.length > 0,
      undo: () => {
        const last = localLive.current.localUndo.at(-1);
        if (!last) return;
        setLocalUndo((u) => u.slice(0, -1));
        setLocalInk((o) => ({ ...o, [last.key]: last.before }));
      },
      clear: () => {
        const { localShowing: keys, localInk: now } = localLive.current;
        // As the pen's Clear: the writing goes, then any grids left (src/bank/mathsObjects.ts).
        const changed = keys.filter((k) => (now[k]?.length ?? 0) > 0);
        if (!changed.length) return;
        setLocalUndo((u) => [...u, ...changed.map((key) => ({ key, before: now[key] }))]);
        setLocalInk((o) => ({ ...o, ...Object.fromEntries(changed.map((k) => [k, cleared(now[k])])) }));
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [localShowing.join("\n"), localHasInk, localUndo.length, onLocalInk]);
  useEffect(() => () => onLocalInk?.(null), [onLocalInk]);
  const board = useBoardHit();
  const rows = useRowsLayout(board.cards, shown.map((k) => (k.startsWith("w") ? null : get(k))));
  useEffect(() => { onShowing?.(showingKeys.split("\n")); }, [showingKeys, onShowing]);
  const step = (k: ModelKey, by: number) => {
    const last = (get(k)?.frames.length ?? 1) - 1;
    setSteps((s) => ({ ...s, [k]: Math.max(0, Math.min(last, (s[k] ?? 0) + by)) }));
    setFocus(k);
  };
  const close = onClose;
  const live = useRef({ focus, step, close, active });
  live.current = { focus: shown.includes(focus) ? focus : shown[0], step, close, active };
  // Space, the left and right arrows and the page keys step the chosen card, never the booklet behind (up and down
  // scroll a tall card); Escape goes back, unless the pen is out. A focused button keeps Space; the pen bar its arrows.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest?.("input, textarea, select, .qb-annotate-bar")) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === " " && target?.closest?.("button")) return;
      if (/^( |Arrow(Right|Left)|Page(Up|Down))$/.test(e.key)) {
        e.preventDefault(); e.stopPropagation();
        live.current.step(live.current.focus, e.key === "ArrowLeft" || e.key === "PageUp" ? -1 : 1);
        return;
      }
      if (e.key !== "Escape" || live.current.active) return;
      // A card open on the ribbon (the clock, the tray) closes first; the next Escape goes back.
      if (document.querySelector('.present-ribbon [data-popup][aria-expanded="true"]')) return;
      e.preventDefault(); e.stopPropagation(); live.current.close();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);
  const from = (spot?: ModelSpot) => (spot ? `from page ${spot.side}` : "");
  const levelNow = engine ? (wb > saved ? extras[wb - saved - 1]?.level : engine.levelOf(wb)) ?? null : null;
  const usable = engine?.usable ?? [];
  const easier = levelNow == null ? undefined : [...usable].reverse().find((l) => l < levelNow);
  const harder = levelNow == null ? undefined : usable.find((l) => l > levelNow);
  // The board numbers only the levels its layout can hold (Tim, 9 Dec 2026): a Q1 grid three squares wide has no
  // scaled-axes level, so it says "Level 2 of 3", not "of 4".
  const boardLevel = (l: number) => usable.indexOf(l) + 1;
  // Another whiteboard at a level, added after the last and shown; never a repeat of one made here already, until
  // every question that level can make on this layout has been shown: then they come round again, and the board says so.
  const showingExtra = wb > saved ? extras[wb - saved - 1] : undefined;
  // The help the board's new whiteboards print: the booklet's own until the teacher takes some away (Less help).
  const [help, setHelp] = useState<Help | undefined>(undefined);
  const helps = engine?.helps ?? null;
  const helpNow = showingExtra ? showingExtra.help ?? helps?.own : helps?.own;
  const show = (made: MadeBoard, level: number, madeHelp: Help | undefined) => {
    const n = saved + extras.length + 1;
    setExtras((o) => [...o, { ...made, level, ...(madeHelp && madeHelp !== helps?.own ? { help: madeHelp } : {}) }]);
    setSteps((s) => ({ ...s, [`y${n}`]: 0 }));
    setWb(n); setFocus(`y${n}`);
  };
  const makeAnother = (level: number) => {
    let made = engine?.another(level, extras.map((x) => x.key), help);
    let note = "";
    if (!made) {
      made = engine?.another(level, showingExtra ? [showingExtra.key] : [], help) ?? null;
      note = made ? "All used: starting again" : "None at this level";
    }
    setMadeError(note);
    if (made) show(made, level, help);
  };
  // Less help: the question showing made again with less on the page (headings only, then none), the same numbers when
  // the engine saved its seed, otherwise a new question at that level. At no help, Full help puts it all back. New
  // whiteboards (Another one, Easier, Harder) keep the help chosen.
  const lessIndex = helps && helpNow ? helps.less.indexOf(helpNow) + 1 : 0;
  const nextHelp: Help | undefined = !helps || levelNow == null ? undefined : lessIndex < helps.less.length ? helps.less[lessIndex] : helps.own;
  const changeHelp = (to: Help) => {
    if (levelNow == null) return;
    const made = (showingExtra ? engine?.remade(showingExtra.seed, showingExtra.level, to) : engine?.same(wb, to)) ?? engine?.another(levelNow, extras.map((x) => x.key), to) ?? null;
    setMadeError(made ? "" : "None with this help");
    if (!made) return;
    setHelp(to === helps?.own ? undefined : to);
    show(made, levelNow, to);
  };
  const levelName = (l: number) => engine?.levels.find((x) => x.level === l)?.name ?? "";
  const levelControl = engine && levelNow != null && (
    <span className="present-model-level" role="group" aria-label="Level">
      <button type="button" className="present-model-button is-icon" aria-label="Easier: a new whiteboard one level down" title="Easier" disabled={easier === undefined} onClick={() => easier !== undefined && makeAnother(easier)}><ChevronLeft size={18} aria-hidden="true" /></button>
      <span className="present-model-leveltext" title={`${levelName(levelNow)} (question family level ${levelNow})${wb > saved ? ` · seed ${extras[wb - saved - 1]?.seed}` : ""}`}>{boardLevel(levelNow) ? `Level ${boardLevel(levelNow)} of ${usable.length}` : `Level ${levelNow}`}</span>
      <button type="button" className="present-model-button is-icon" aria-label="Harder: a new whiteboard one level up" title="Harder" disabled={harder === undefined} onClick={() => harder !== undefined && makeAnother(harder)}><ChevronRight size={18} aria-hidden="true" /></button>
    </span>
  );
  // Tools ready (Tim, 12 Dec 2026): on a construction whiteboard, the ruler and compasses set up for its first arcs
  // (compasses on the point, opened against the ruler), then stop: the class does the construction with the teacher.
  const [readyTick, setReadyTick] = useState(0);
  const canReady = boards && !!get(`y${wb}`)?.frames.some((f) => f.moves?.moves.some((m) => m.kind === "measure"));
  const readyButton = canReady && <button type="button" className="present-model-button" title="Put the ruler and compasses ready for this question's first arcs" onClick={() => setReadyTick((t) => t + 1)}>Tools ready</button>;
  const helpWords: Record<Help, string> = { full: "all the help", frame: "headings only", none: "no help" };
  const helpButton = nextHelp && helps && (
    <button type="button" className="present-model-button" title={`This question again with ${helpWords[nextHelp]}`} onClick={() => changeHelp(nextHelp)}>
      {nextHelp === helps.own ? "Full help" : "Less help"}
    </button>
  );
  const anotherButton = engine && levelNow != null && <button type="button" className="present-model-button" title="Another whiteboard at this level" disabled={!usable.includes(levelNow)} onClick={() => makeAnother(levelNow)}><RefreshCw size={16} aria-hidden="true" />Another one</button>;

  return (
    <div ref={board.root} className="present-model" style={{ cursor }} role="region" aria-label={`Model: ${title}`}>
      <div ref={board.sheet} className="present-model-sheet">
        <div ref={board.cards} className={`present-model-cards${rows ? " is-rows" : ""}`} style={rows ? { gridTemplateRows: rows } : undefined}>
          {shown.map((k, i) => {
            if (k.startsWith("w")) return <WorkingCard key="w" cardKey={k} strokes={strokes(inkKey(k))} onCommit={(s) => onCommit(inkKey(k), s)} active={active} settings={settings} tint={tint} onFocus={() => setFocus(`y${wb}`)} />;
            const isWb = k.startsWith("y");
            const n = isWb ? Number(k.slice(1)) : 0;
            const head = isWb
              ? <><WhiteboardIcon /><h3>Whiteboard</h3><span className="present-model-from">like {like} · {n > saved ? `new ${n - saved}` : `${n} of ${saved}`}</span>
                  {levelControl && <><span className="present-launch-gap" />{levelControl}</>}</>
              : boards && i === 0 && example && ourTurn
                ? <><h3>{k === "e" ? example.title : ourTurn.title}</h3><span className="present-launch-gap" />
                    <span className="present-model-segment" role="group" aria-label="Worked example or Our turn">
                      <button type="button" aria-pressed={left === "e"} onClick={() => setLeft("e")}>{example.title}</button>
                      <button type="button" aria-pressed={left === "o"} onClick={() => setLeft("o")}>{ourTurn.title}</button>
                    </span></>
                : <><h3>{(k === "e" ? example : ourTurn)?.title}</h3><span className="present-model-from">{from(k === "e" ? example : ourTurn)}</span></>;
            return (
              <ModelCardView key={isWb ? "y" : k} cardKey={k} head={head} pictures={get(k)} at={steps[k] ?? 0} colour={colour} next={isWb ? "Show next" : "Next step"}
                onStep={(by) => step(k, by)} onFocus={() => setFocus(k)}
                pager={isWb ? { at: n, of: whiteboards, go: (to) => { setWb(to); setFocus(`y${to}`); setMadeError(""); } } : undefined}
                extra={isWb && (anotherButton || madeError || readyButton || helpButton) ? <>{readyButton}{helpButton}{anotherButton}{madeError && <span className="present-model-note" role="status">{madeError}</span>}</> : undefined}
                strokes={strokes(inkKey(k))} onCommit={(s) => onCommit(inkKey(k), s)} active={active} settings={settings} tint={tint} tools={tools} ready={isWb ? readyTick : 0} tidy={tidy} />
            );
          })}
        </div>
      </div>
      {board.size.height > 0 && <div className="present-model-boardink">
        <AnnotationLayer strokes={strokes(inkKey(boardKey))} width={BOARD} height={board.size.height} scale={board.size.scale} active={active} settings={settings} onCommit={(s) => onCommit(inkKey(boardKey), s)} hit={board.size.hit} />
      </div>}
    </div>
  );
}

/**
 * The board's size in its own units, and where its pen starts strokes: everywhere but the cards' questions (they have
 * their own ink) and the buttons (they stay pressable with the pen out). Measured again whenever the board changes.
 */
function useBoardHit() {
  const root = useRef<HTMLDivElement>(null), sheet = useRef<HTMLDivElement>(null), cards = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ scale: 1, height: 0, hit: "" });
  useLayoutEffect(() => {
    const el = root.current, inner = sheet.current;
    if (!el || !inner) return;
    const measure = () => {
      const box = el.getBoundingClientRect();
      if (!box.width || !box.height) return;
      const scale = box.width / BOARD, height = Math.round(box.height / scale);
      const rect = (x: number, y: number, w: number, h: number) => `M${x} ${y}h${w}v${h}h${-w}z`;
      let hit = rect(0, 0, BOARD, height);
      inner.querySelectorAll(".present-model-body, button").forEach((n) => {
        const b = n.getBoundingClientRect();
        if (b.width && b.height) hit += rect(...([b.left - box.left, b.top - box.top, b.width, b.height].map((v) => Math.round(v / scale * 10) / 10) as [number, number, number, number]));
      });
      setSize((o) => (o.hit === hit && o.scale === scale && o.height === height ? o : { scale, height, hit }));
    };
    measure();
    const resize = new ResizeObserver(measure), change = new MutationObserver(measure);
    resize.observe(el); resize.observe(inner);
    change.observe(inner, { childList: true, subtree: true });
    return () => { resize.disconnect(); change.disconnect(); };
  }, []);
  return { root, sheet, cards, size };
}

function useRowsLayout(cards: React.RefObject<HTMLDivElement | null>, pictures: (ModelPictures | null)[]) {
  const [room, setRoom] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = cards.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setRoom((o) => (o.width === el.clientWidth && o.height === el.clientHeight ? o : { width: el.clientWidth, height: el.clientHeight })));
    watch.observe(el);
    return () => watch.disconnect();
  }, [cards]);
  return chooseRows(room, pictures.map((p) => (p?.frames.length ? { width: p.frames[0].width * PT, height: Math.max(...p.frames.map((f) => f.height)) * PT } : null)));
}

/** The MathsDock icon for a mini whiteboard: a landscape board with writing, and the marker pen as the accent. */
export function WhiteboardIcon({ size = 30 }: { size?: number }) {
  return (
    <svg className="md-icon present-model-wbicon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="1.5" y="5" width="17.5" height="12.5" rx="3" />
      <path d="M5 11c1.3-2.2 2.6 1.1 3.9-.6S11.5 9 12.8 8" />
      <path d="M5 14h5" />
      <path className="md-icon-part" stroke="var(--md-blue, #0f62fe)" d="M14.5 19l6-8 2 1.5-6 8-2.6.9z" />
    </svg>
  );
}

type CardProps = {
  cardKey: ModelKey; head: React.ReactNode; pictures: ModelPictures | null; at: number; colour: boolean; next: string;
  onStep: (by: number) => void; onFocus: () => void; pager?: { at: number; of: number; go: (n: number) => void };
  /** More controls for the foot, before the pager (a whiteboard's level, Another one). */ extra?: React.ReactNode;
  strokes: Stroke[]; onCommit: (s: Stroke[]) => void; active: boolean; settings: AnnotationSettings; tint?: string;
  /** The pen's tools, and a count that goes up each time Tools ready is pressed for this card. */ tools?: PenTools; ready?: number;
  /** Puts away the tools the board's steps brought out. */ tidy?: () => void;
};

function ModelCardView({ cardKey, head, pictures, at, colour, next, onStep, onFocus, pager, extra, strokes, onCommit, active, settings, tint, tools, ready = 0, tidy }: CardProps) {
  const body = useRef<HTMLDivElement>(null), wrap = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [tall, setTall] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [fade, setFade] = useState({ up: false, down: false });
  useEffect(() => { setZoom(1); body.current?.scrollTo(0, 0); }, [cardKey]);
  useLayoutEffect(() => {
    // The room is the wrap's, rounded down: the body's own box shrinks when a scroll bar shows, and fitting to that
    // once rescaled the drawing, hid the bar, grew it back and showed the bar again, many times a second (Tim, 15 Dec
    // 2026: the Model board flickered with a scroll bar coming and going, on a screen with display scaling).
    const el = wrap.current, c = content.current;
    if (!el || !c) return;
    const watch = new ResizeObserver(() => {
      const box = el.getBoundingClientRect();
      setRoom((o) => { const w = Math.floor(box.width), h = Math.floor(box.height); return o.width === w && o.height === h ? o : { width: w, height: h }; });
      setTall(c.offsetHeight);
    });
    watch.observe(el); watch.observe(c);
    return () => watch.disconnect();
  }, []);
  const prefix = `model${useId().replace(/[^a-zA-Z0-9]/g, "")}-`;
  const frames = useMemo(() => pictures?.frames ?? [], [pictures]);
  const drawn = useMemo(() => (colour ? colourFrames(frames) : frames.map((f) => f.svg)), [frames, colour]);
  const last = Math.max(0, frames.length - 1), now = Math.min(at, last);
  // While the tools draw a construction step, the frame before it shows; the step's own frame follows.
  const [held, setHeld] = useState<number | null>(null);
  const showing = held ?? now, frame = frames[showing];
  const width = frame ? frame.width * PT : 1, height = frame ? Math.max(...frames.map((f) => f.height)) * PT : 1;
  // Zoom 1 fits the whole card in its space, as the booklet laid it out (it is condensed to fit); − and + go from there.
  const scale = room.width > 0 && room.height > 0 ? Math.min(room.width / width, room.height / height) * zoom : 1;
  const lit = frames[now]?.step ?? -1;
  const picture = useRef<HTMLDivElement>(null);
  const player = useConstructionTools(tools);
  const was = useRef({ now, key: cardKey, ready });
  useLayoutEffect(() => {
    const before = was.current;
    was.current = { now, key: cardKey, ready };
    if (before.key !== cardKey) { player.finish(); player.drop(); setHeld(null); tidy?.(); return; }
    const f = frames[now];
    if (before.ready !== ready && ready && picture.current) {
      const first = frames.find((x) => x.moves?.moves.some((m) => m.kind === "measure"));
      const place = first?.moves && drawingFrame(picture.current, first.moves.item);
      if (place && first?.moves) player.play(readySegments(first.moves.moves, place), place, () => {});
      return;
    }
    if (before.now === now) return;
    const place = now === before.now + 1 && f?.moves && picture.current ? drawingFrame(picture.current, f.moves.item) : null;
    // A step still playing hands on to the next one where it stands (play does that); otherwise it ends here.
    if (!place || !f?.moves) {
      player.finish();
      // Stepping back on a construction takes away the tools its steps left, pen up or down.
      if (now < before.now) { player.drop(); setHeld(null); if (frames.some((x) => x.moves)) tidy?.(); }
      return;
    }
    {
      const lastStep = !frames.slice(now + 1).some((x) => x.moves);
      setHeld(now - 1);
      player.play(stepSegments(f.moves.moves, place, lastStep), place, () => setHeld(null));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [now, cardKey, ready]);
  // One object per drawing: React sets the HTML again whenever this object is new, which wiped the step lighting on
  // every render (each frame of a tool step, the pen opening), so the steps stopped lighting (19 Dec 2026).
  const source = drawn[showing];
  const html = useMemo(() => (source === undefined ? undefined : { __html: prefixSvgIds(source, prefix).replace(/width="[\d.]+mm" height="[\d.]+mm"/, `width="${width * scale}" height="${height * scale}"`) }), [source, prefix, width, height, scale]);
  const labels = useMemo(() => (pictures?.steps ?? []).map((s, i) => `${s.label.trim() || `Step ${i + 1}`}:`), [pictures]);
  // The steps light where the booklet prints them: steps still to come are grey, the step now is highlighted.
  useLayoutEffect(() => { if (picture.current) lightSteps(picture.current, labels, lit); }, [labels, lit, drawn, showing, scale]);
  const over = tall > room.height + 2 || width * scale > room.width + 2;
  const fades = useCallback(() => {
    const el = body.current;
    if (el) setFade({ up: el.scrollTop > 2, down: el.scrollTop + el.clientHeight < el.scrollHeight - 2 });
  }, []);
  useLayoutEffect(fades, [fades, tall, room, scale]);
  const zoomTo = (to: number) => {
    const el = body.current, ratio = to / zoom;
    setZoom(to);
    // The middle of what is in view stays in view.
    if (el) requestAnimationFrame(() => { el.scrollTop = (el.scrollTop + el.clientHeight / 2) * ratio - el.clientHeight / 2; });
  };
  // Touch (Tim, 8 Dec 2026): as on the booklet, with the pen closed one finger scrolls the card; with the pen out one
  // finger writes and two fingers scroll and pinch (a stylus in use frees one finger to scroll).
  const pinch = useCallback((ratio: number) => setZoom((z) => Math.min(ZOOMS[ZOOMS.length - 1], Math.max(ZOOMS[0], z * ratio))), []);
  useTouchScroll(body, active, pinch);
  // A pinch can leave the zoom between the button steps: − and + go to the next step either way.
  const smaller = [...ZOOMS].reverse().find((z) => z < zoom - 0.001), bigger = ZOOMS.find((z) => z > zoom + 0.001);
  const ink = { width: Math.max(room.width, width * scale) / scale, height: Math.max(room.height, tall) / scale };
  return (
    <section className={`present-model-card${cardKey.startsWith("y") ? " is-whiteboard" : ""}`} onPointerDown={onFocus}>
      <div className="present-model-card-head">{head}</div>
      <div ref={wrap} className={`present-model-bodywrap${fade.up ? " is-up" : ""}${fade.down ? " is-down" : ""}`}>
        {/* The card's scale tells the pen's maths tools the true size of its drawing (as the Working paper does). At zoom 1
            the drawing fits, so the card never scrolls (no scroll bar can come and go). */}
        <div ref={body} className={`present-model-body${zoom === 1 ? " is-fit" : ""}`} data-tool-scale={scale} onScroll={fades}>
          <div className="present-model-content" style={{ width: Math.max(room.width, width * scale), height: Math.max(room.height, tall) }}>
            <div ref={content} className="present-model-flow" style={{ width: width * scale }}>
              {!frame ? <p className="present-warning" role="alert">This card could not be drawn.</p>
                : <div ref={picture} className="present-launch-picture is-model" style={{ width: width * scale, height: height * scale }} dangerouslySetInnerHTML={html} />}
            </div>
            {tint && <div className="qb-coloured-overlay" aria-hidden="true" style={{ backgroundColor: tint }} />}
            <div className="present-model-ink"><AnnotationLayer strokes={strokes} width={ink.width} height={ink.height} scale={scale} active={active} settings={settings} onCommit={onCommit} /></div>
          </div>
        </div>
      </div>
      {player.scene && <ToolsOverlay scene={player.scene} clip={wrap.current?.getBoundingClientRect()} />}
      <div className="present-model-foot">
        <button type="button" className="present-model-button" disabled={now === 0} onClick={() => onStep(-1)}>Step back</button>
        <button type="button" className="present-model-button is-solid" disabled={now >= last} onClick={() => onStep(1)}>{next}</button>
        <span className="present-model-dots" role="img" aria-label={now === 0 ? "Not started" : `Step ${now} of ${last}`}>{Array.from({ length: last }, (_, i) => <i key={i} className={i < now ? "is-on" : undefined} />)}</span>
        <span className="present-launch-gap" />
        {(over || zoom !== 1) && <span className="present-model-zoom" role="group" aria-label="Zoom">
          <button type="button" className="present-model-button is-icon" aria-label="Zoom out" title="Zoom out" disabled={smaller === undefined} onClick={() => smaller !== undefined && zoomTo(smaller)}><ZoomOut size={20} aria-hidden="true" /></button>
          <button type="button" className="present-model-button is-icon" aria-label="Zoom in" title="Zoom in" disabled={bigger === undefined} onClick={() => bigger !== undefined && zoomTo(bigger)}><ZoomIn size={20} aria-hidden="true" /></button>
        </span>}
        {extra}
        {pager && <>
          <span className="present-launch-gap" />
          <button type="button" className="present-model-button is-icon" aria-label="Previous whiteboard" disabled={pager.at <= 1} onClick={() => pager.go(pager.at - 1)}><ChevronLeft size={20} aria-hidden="true" /></button>
          <button type="button" className="present-model-button is-icon" aria-label="Next whiteboard" disabled={pager.at >= pager.of} onClick={() => pager.go(pager.at + 1)}><ChevronRight size={20} aria-hidden="true" /></button>
        </>}
      </div>
    </section>
  );
}

type WorkingProps = { cardKey: ModelKey; strokes: Stroke[]; onCommit: (s: Stroke[]) => void; active: boolean; settings: AnnotationSettings; tint?: string; onFocus: () => void };

/**
 * Squared paper beside a whiteboard (Tim, 9 Dec 2026, after a colleague liked it in another tool), the same card as the
 * others: − and + or a pinch zoom it, and it scrolls. Its squares are centimetres on the maths tools' ruler at any zoom
 * (it tells the tools its scale in data-tool-scale). It is endless downwards: there is always a screen of fresh
 * squares below the lowest ink, and below as far as anyone has scrolled. Its ink is measured in the paper's own units,
 * so it stays on the squares at any zoom; the squares are drawn at the same scale.
 */
function WorkingCard({ cardKey, strokes, onCommit, active, settings, tint, onFocus }: WorkingProps) {
  const body = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ width: 0, height: 0 });
  const [zoom, setZoom] = useState(1);
  const [reach, setReach] = useState(0);
  const [fade, setFade] = useState(false);
  useEffect(() => { setZoom(1); setReach(0); body.current?.scrollTo(0, 0); }, [cardKey]);
  useLayoutEffect(() => {
    const el = body.current;
    if (!el) return;
    const watch = new ResizeObserver(() => setRoom({ width: el.clientWidth, height: el.clientHeight }));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  // Zoom 1 fits the paper's width to the card.
  const scale = room.width > 0 ? (room.width / PAPER) * zoom : 1;
  const view = room.height / scale;
  const lowest = useMemo(() => strokes.reduce((m, s) => s.points.reduce((n, p) => Math.max(n, p[1]), m), 0), [strokes]);
  const paper = { width: Math.max(PAPER, room.width / scale), height: Math.max(view, lowest + view, reach + view / 2) };
  const scrolled = useCallback(() => {
    const el = body.current;
    if (!el) return;
    setReach((r) => Math.max(r, (el.scrollTop + el.clientHeight) / scale));
    setFade(el.scrollTop > 2);
  }, [scale]);
  const zoomTo = (to: number) => {
    const el = body.current, ratio = to / zoom;
    setZoom(to);
    if (el) requestAnimationFrame(() => { el.scrollTop = (el.scrollTop + el.clientHeight / 2) * ratio - el.clientHeight / 2; el.scrollLeft = (el.scrollLeft + el.clientWidth / 2) * ratio - el.clientWidth / 2; });
  };
  const pinch = useCallback((ratio: number) => setZoom((z) => Math.min(ZOOMS[ZOOMS.length - 1], Math.max(ZOOMS[0], z * ratio))), []);
  useTouchScroll(body, active, pinch);
  const smaller = [...ZOOMS].reverse().find((z) => z < zoom - 0.001), bigger = ZOOMS.find((z) => z > zoom + 0.001);
  const square = SQUARE * scale;
  return (
    <section className="present-model-card is-working" onPointerDown={onFocus} aria-label="Working">
      <div className="present-model-card-head"><h3>Working</h3></div>
      <div className={`present-model-bodywrap${fade ? " is-up" : ""}`}>
        <div ref={body} className="present-model-body" data-tool-scale={scale} onScroll={scrolled}>
          <div className="present-model-content present-working-paper" style={{ width: paper.width * scale, height: paper.height * scale, backgroundSize: `${square}px ${square}px` }}>
            {tint && <div className="qb-coloured-overlay" aria-hidden="true" style={{ backgroundColor: tint }} />}
            <div className="present-model-ink"><AnnotationLayer strokes={strokes} width={paper.width} height={paper.height} scale={scale} active={active} settings={settings} onCommit={onCommit} /></div>
          </div>
        </div>
      </div>
      <div className="present-model-foot">
        <span className="present-launch-gap" />
        <span className="present-model-zoom" role="group" aria-label="Zoom">
          <button type="button" className="present-model-button is-icon" aria-label="Zoom out" title="Zoom out" disabled={smaller === undefined} onClick={() => smaller !== undefined && zoomTo(smaller)}><ZoomOut size={20} aria-hidden="true" /></button>
          <button type="button" className="present-model-button is-icon" aria-label="Zoom in" title="Zoom in" disabled={bigger === undefined} onClick={() => bigger !== undefined && zoomTo(bigger)}><ZoomIn size={20} aria-hidden="true" /></button>
        </span>
      </div>
    </section>
  );
}

const LATER = "#b2bac3", NOW = "#fff3b0";
/**
 * Lights a card's numbered steps in the drawing, in the booklet's own place: each step prints as its label ("1:") after
 * a group holding its lines. Later steps go grey; the step now gets a highlight behind it. Earlier lighting is undone
 * first, since the drawing is only replaced when a frame changes.
 */
function lightSteps(host: HTMLElement, labels: string[], lit: number) {
  host.querySelectorAll("[data-model-light]").forEach((el) => el.remove());
  host.querySelectorAll<SVGElement>("[data-model-fill]").forEach((el) => { el.setAttribute("fill", el.dataset.modelFill!); delete el.dataset.modelFill; });
  if (!labels.length || lit < 0) return;
  const texts = [...host.querySelectorAll<SVGTextElement>("text")];
  labels.forEach((label, i) => {
    const mark = texts.find((t) => t.textContent?.trim() === label);
    const lines = mark?.previousElementSibling;
    if (!mark || !lines || lines.tagName.toLowerCase() !== "g") return;
    if (i > lit) {
      for (const t of [mark, ...lines.querySelectorAll<SVGElement>("text")]) { t.dataset.modelFill = t.getAttribute("fill") ?? ""; t.setAttribute("fill", LATER); }
    } else if (i === lit) {
      const a = mark.getBBox(), b = (lines as SVGGElement).getBBox();
      const move = /translate\(([-\d.]+),\s*([-\d.]+)\)/.exec(lines.getAttribute("transform") ?? "");
      const dx = move ? Number(move[1]) : 0, dy = move ? Number(move[2]) : 0;
      const x = Math.min(a.x, b.x + dx) - 0.8, y = Math.min(a.y, b.y + dy) - 0.5;
      const w = Math.max(a.x + a.width, b.x + dx + b.width) + 0.8 - x, h = Math.max(a.y + a.height, b.y + dy + b.height) + 0.5 - y;
      const rect = document.createElementNS("http://www.w3.org/2000/svg", "rect");
      rect.setAttribute("x", String(x)); rect.setAttribute("y", String(y)); rect.setAttribute("width", String(w)); rect.setAttribute("height", String(h));
      rect.setAttribute("rx", "1"); rect.setAttribute("fill", NOW); rect.setAttribute("data-model-light", "");
      mark.parentNode?.insertBefore(rect, lines);
    }
  });
}
