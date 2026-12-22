/**
 * The screen pen, shared by the Question Bank viewer and booklet Present mode: the open/closed state, the tool,
 * colour and size settings (remembered on this device), undo and redo across the views on screen, the tool-shaped
 * pointer and the pen's keyboard shortcuts. Each page keeps its own ink store and its own Escape and arrow keys;
 * everything a teacher touches on the pen behaves the same in both places.
 */
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { AnnotationSettings } from "./AnnotationLayer";
import { PAPER_KEY, type PaperUndo } from "./inkGuide";
import { newTracingPaper, nextLoupe, noMathsTools, type MathsTool, type MathsToolsState } from "./mathsToolsGeometry";
import { loadPensSite, savePensSite } from "./penSync";
import { cleared, MATHS_DEFAULT_EVENT, thingFrom, type Thing } from "./mathsObjects";
import type { SpotState } from "./Spotlight";
import { currentPen, layerOf, localPensUpdated, pensFrom, readAnnotationPreferences, samePens, saveAnnotationPreferences, savedPens, sizeWidth, toolCursor, withTool, type AnnotationAction, type SavedPens, type AnnotationPreferences, type AnnotationState, type AnnotationTool, type Stroke } from "./annotations";

const PENS_CHANGED = "qb-pens-changed";
const TOOL_KEYS: Record<string, AnnotationTool> = { h: "highlighter", e: "eraser", l: "laser", s: "select", v: "hand" };

export function usePen(ink: AnnotationState, dispatch: (action: AnnotationAction) => void) {
  const [annotating, setAnnotating] = useState(false);
  const [prefs, setPrefs] = useState<AnnotationPreferences>(readAnnotationPreferences);
  // The maths tools lie where they were put while the pen is up; they come out near the middle of the view.
  const [mathsTools, setMathsTools] = useState<MathsToolsState>(noMathsTools);
  // The spotlight, while it is on; it is turned off with the pen.
  const [spot, setSpot] = useState<SpotState>();
  const toggleMathsTool = useCallback((tool: MathsTool | "loupe") => setMathsTools(m => {
    if (tool === "loupe") return nextLoupe(m);
    if (m[tool]) { const next = { ...m }; delete next[tool]; return next; }
    return { ...m, [tool]: tool === "compasses" ? { x: NaN, y: NaN, r: 50, a: 0 } : tool === "trace" ? newTracingPaper() : { x: NaN, y: NaN, t: 0 } };
  }), []);
  /** One press puts the ruler, protractor and compasses away together (Tim, 19 Dec 2026); the tracing paper keeps its ink. */
  const putAwayMathsTools = useCallback(() => setMathsTools(m => ({ loupe: m.loupe, ...(m.loupeDown ? { loupeDown: m.loupeDown } : {}), ...(m.trace ? { trace: m.trace } : {}) })), []);
  // The pens follow the teacher's sign-in: a change is kept on this device at once and on the site two seconds later
  // (or straight away if the page is closing); on opening, whichever of this device's and the site's copies changed
  // last wins, and a newer copy here is sent up. The Question Bank and Present each have a pen: a change in one
  // reaches the other at once, so neither saves an old copy over the other's.
  const saved = useRef({ prefs, updated: localPensUpdated() }), toSite = useRef(0), pending = useRef<SavedPens | undefined>(undefined);
  const flush = useCallback(() => { clearTimeout(toSite.current); if (pending.current) { void savePensSite(pending.current); pending.current = undefined; } }, []);
  useEffect(() => {
    let live = true;
    void loadPensSite().then(site => {
      if (!live || site === undefined) return;
      if (site && site.updated > saved.current.updated) {
        saved.current = { prefs: pensFrom(site, saved.current.prefs), updated: site.updated };
        setPrefs(p => pensFrom(site, p));
      } else if (saved.current.updated && (!site || saved.current.updated > site.updated)) void savePensSite(savedPens(saved.current.prefs, saved.current.updated));
    });
    const changed = (e: Event) => {
      const { pens, from } = (e as CustomEvent<{ pens: SavedPens; from: unknown }>).detail;
      if (from === saved || pens.updated <= saved.current.updated) return;
      saved.current = { prefs: pensFrom(pens, saved.current.prefs), updated: pens.updated };
      setPrefs(p => pensFrom(pens, p));
    };
    window.addEventListener(PENS_CHANGED, changed);
    // A maths object's card or menu: Use as my default (kept with the pens, so it follows the sign-in).
    const gridDefault = (e: Event) => {
      const sent = (e as CustomEvent<Thing>).detail, thing = sent && thingFrom(sent.kind, sent.spec);
      if (!thing) return;
      setPrefs(p => thing.kind === "grid" ? { ...p, grid: thing.spec } : { ...p, maths: { ...p.maths, [thing.kind]: thing.spec } });
    };
    window.addEventListener(MATHS_DEFAULT_EVENT, gridDefault);
    window.addEventListener("pagehide", flush);
    return () => { live = false; window.removeEventListener(PENS_CHANGED, changed); window.removeEventListener(MATHS_DEFAULT_EVENT, gridDefault); window.removeEventListener("pagehide", flush); flush(); };
  }, [flush]);
  useEffect(() => {
    if (samePens(prefs, saved.current.prefs)) { saveAnnotationPreferences(prefs, saved.current.updated); return; }
    const updated = new Date().toISOString(), pens = savedPens(prefs, updated);
    saved.current = { prefs, updated };
    saveAnnotationPreferences(prefs, updated);
    window.dispatchEvent(new CustomEvent(PENS_CHANGED, { detail: { pens, from: saved } }));
    pending.current = pens;
    clearTimeout(toSite.current);
    toSite.current = window.setTimeout(flush, 2000);
  }, [prefs, flush]);
  // Read by key handlers between renders, so a quick second key press sees the first.
  const now = useRef({ annotating, tool: prefs.tool }); now.current = { annotating, tool: prefs.tool };
  const prefsRef = useRef(prefs); prefsRef.current = prefs;

  // Undo and redo follow the order of changes across the views on screen.
  const undoKeys = useRef<string[]>([]), redoKeys = useRef<string[]>([]);
  const inkRef = useRef(ink); inkRef.current = ink;
  const commit = useCallback((key: string, strokes: Stroke[]) => { undoKeys.current.push(key); redoKeys.current = []; dispatch({ type: "set", key, strokes }); }, [dispatch]);
  // The tracing paper keeps its own steps but joins this order, so Undo takes the latest change of the page or paper.
  const [, repaint] = useReducer((n: number) => n + 1, 0);
  // Each pen has its own link, handed to its maths tools, so a second page keeping its pen never takes the paper's steps.
  const [paperUndo] = useState<PaperUndo>(() => ({
    changed: gone => {
      if (gone) { undoKeys.current = undoKeys.current.filter(k => k !== PAPER_KEY); redoKeys.current = redoKeys.current.filter(k => k !== PAPER_KEY); }
      else { undoKeys.current.push(PAPER_KEY); redoKeys.current = []; }
      repaint();
    },
  }));
  const can = (key: string, type: "undo" | "redo", visible?: (key: string) => boolean, state = inkRef.current) => {
    if (key === PAPER_KEY) { const paper = paperUndo.current; return !!paper && (type === "undo" ? paper.canUndo() : paper.canRedo()); }
    return (!visible || visible(key)) && (type === "undo" ? layerOf(state, key).past : layerOf(state, key).future).length > 0;
  };
  const step = useCallback((from: React.MutableRefObject<string[]>, to: React.MutableRefObject<string[]>, type: "undo" | "redo", visible?: (key: string) => boolean) => {
    const keys = from.current;
    for (let i = keys.length - 1; i >= 0; i--) {
      const key = keys[i];
      if (!can(key, type, visible)) continue;
      keys.splice(i, 1); to.current.push(key);
      if (key === PAPER_KEY) { paperUndo.current![type](); repaint(); } else dispatch({ type, key });
      return;
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `can` reads refs and the stable paper link only
  }, [dispatch]);
  const undo = useCallback((visible?: (key: string) => boolean) => step(undoKeys, redoKeys, "undo", visible), [step]);
  const redo = useCallback((visible?: (key: string) => boolean) => step(redoKeys, undoKeys, "redo", visible), [step]);
  const canUndo = (visible: (key: string) => boolean) => undoKeys.current.some(key => can(key, "undo", visible, ink));
  const canRedo = (visible: (key: string) => boolean) => redoKeys.current.some(key => can(key, "redo", visible, ink));
  /**
   * Clears each of these views that has ink: one undoable step in each. Grids stay, so the first Clear leaves blank
   * grids for the next example; a Clear with only grids left takes them too (mathsObjects.ts).
   */
  const clear = useCallback((keys: Iterable<string>) => { for (const key of keys) { const strokes = layerOf(inkRef.current, key).strokes; if (strokes.length) commit(key, cleared(strokes)); } }, [commit]);
  /** Forgets the pages' undo history, when a whole new set of ink is loaded: the tracing paper's ink stays, and so do its steps. */
  const resetHistory = useCallback(() => { undoKeys.current = undoKeys.current.filter(k => k === PAPER_KEY); redoKeys.current = redoKeys.current.filter(k => k === PAPER_KEY); }, []);

  const settings = useMemo<AnnotationSettings>(() => {
    const pen = currentPen(prefs, "pen"), highlighter = currentPen(prefs, "highlighter");
    return { tool: prefs.tool, penColour: pen.colour, highlighterColour: highlighter.colour, penSize: sizeWidth("pen", pen.size), highlighterSize: sizeWidth("highlighter", highlighter.size), straight: prefs.straight };
  }, [prefs]);
  const highlighter = prefs.tool === "highlighter";
  const cursor = (scale: number) => annotating ? toolCursor(prefs.tool, highlighter ? settings.highlighterColour : settings.penColour, highlighter ? settings.highlighterSize : settings.penSize, scale) : undefined;

  const chooseTool = useCallback((tool: AnnotationTool) => { now.current = { annotating: true, tool }; setPrefs(p => withTool(p, tool)); setAnnotating(true); }, []);
  const close = useCallback(() => { now.current = { ...now.current, annotating: false }; setAnnotating(false); setSpot(undefined); setPrefs(p => p.tool === "spotlight" ? withTool(p, "pen") : p); }, []);
  /**
   * The rail's Spotlight button: turns it on (held to follow a mouse; put down in the middle for a finger or stylus) and
   * makes it the tool in use; pressed again while it is the tool in use, turns it off and picks the pen back up.
   */
  const toggleSpot = useCallback((pointer: string) => {
    if (!spot) {
      const d = prefsRef.current.spot;
      setSpot({ held: pointer === "mouse", fx: 0.5, fy: 0.4, size: d.size, shape: d.shape, black: d.black });
      chooseTool("spotlight");
    } else if (prefsRef.current.tool === "spotlight") { setSpot(undefined); chooseTool("pen"); }
    else chooseTool("spotlight");
  }, [spot, chooseTool]);
  /** Escape or the ×: off, and the pen back in hand if the spotlight was the tool in use. */
  const changeSpot = useCallback((next: SpotState | undefined) => { setSpot(next); if (!next && prefsRef.current.tool === "spotlight") chooseTool("pen"); }, [chooseTool]);
  /** The Annotate button: opens on the last drawing tool, or puts the pen down. */
  const toggle = () => (annotating ? close() : chooseTool(prefs.tool === "hand" ? "pen" : prefs.tool));

  /**
   * The pen's shortcuts: Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y, P (pick up or put down the pen), and while annotating
   * H, E, L, V and the numbers, which pick that pen (or highlighter) on the rail. Returns true when the key was the pen's. The page handles Escape.
   */
  const handleKey = useCallback((e: KeyboardEvent, visible?: (key: string) => boolean): boolean => {
    const k = e.key.toLowerCase();
    if (now.current.annotating && (e.ctrlKey || e.metaKey) && !e.altKey && (k === "z" || k === "y")) { e.preventDefault(); if (k === "y" || e.shiftKey) redo(visible); else undo(visible); return true; }
    if (e.ctrlKey || e.metaKey || e.altKey) return false;
    if (k === "p") { e.preventDefault(); if (now.current.annotating && now.current.tool === "pen") close(); else chooseTool("pen"); return true; }
    if (!now.current.annotating) return false;
    const tool = TOOL_KEYS[k];
    if (tool) { e.preventDefault(); chooseTool(tool); return true; }
    const n = /^[1-9]$/.test(e.key) ? Number(e.key) - 1 : -1;
    const onHighlighter = now.current.tool === "highlighter";
    if (n < 0 || n >= (onHighlighter ? prefsRef.current.highlighters : prefsRef.current.pens).length) return false;
    e.preventDefault();
    setPrefs(p => (onHighlighter ? { ...p, highlighter: n } : { ...withTool(p, "pen"), pen: n }));
    return true;
  }, [undo, redo, close, chooseTool]);

  return { annotating, now, prefs, setPrefs, spot, setSpot: changeSpot, toggleSpot, mathsTools, setMathsTools, toggleMathsTool, putAwayMathsTools, settings, cursor, chooseTool, close, toggle, handleKey, commit, undo, redo, canUndo, canRedo, clear, resetHistory, paperUndo, drawing: annotating && prefs.tool !== "hand" };
}
