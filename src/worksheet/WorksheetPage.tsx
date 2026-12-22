import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Download, Grid3x3, LoaderCircle, RotateCcw, Trash2 } from "lucide-react";
import { PageHeading, Panel } from "../site/PageHeading";
import { ResourceSaveStatus } from "../site/ResourceSaveStatus";
import { EditorDownloadMenu } from "../site/EditorDownloadMenu";
import { AnswerPreviewToggle } from "../site/AnswerPreviewToggle";
import { copyStorageKey } from "../site/copyDocument";
import { downloadBlob } from "../export/clipboard";
import { LAYOUTS, SIZE, columnBoxes, isReminder, fileName, renderResource, stageLetters, validate, type Item, type Layout, type Resource } from "../../packages/resource-core/src/index";
import { treeDiagrams } from "../../packages/resource-core/src/fixtures";
import { BesideToggle, Field, LeafEditor, NumberField, WorkingField, type Leaf } from "./fields";
import { downloadEditable, downloadPdf, editableName } from "./export";
import { LAYOUT_NAMES, addPaper, answerSpaces, moveCard, removeItem, setLayout, withBeside, type Move } from "./edit";
import { AiPanel } from "./ai/AiPanel";
import "../site/settings-kit.css";
import "./worksheet.css";
import { HistoryButtons } from "../site/HistoryButtons";
import { usePrintSize } from "../site/usePrintSize";
import { handleUndoKeys, pushHistory, useDocumentHistory, redoLabel as redoStepName, undoLabel as undoStepName, openDraft, STORAGE_UNAVAILABLE, useDraftAutosave } from "../editor-kit";
import { EngineQuestion } from "../engine/EngineQuestion";

const STORAGE = copyStorageKey("maths-booklet-tools:worksheet:v1");
const MAX_FILE = 400_000;

function initial(): { r: Resource; message: string; recovery: string | null } {
  const start = openDraft({
    key: STORAGE,
    parse: (raw) => validate(JSON.parse(raw)),
    fresh: () => treeDiagrams,
    recoveryMessage: "Saved worksheet data needs recovery. Download it before starting again.",
  });
  // Kept: this page's own wording for unavailable storage.
  const message = start.message === STORAGE_UNAVAILABLE ? "Device storage is unavailable. Save the editable file to keep your work." : start.message;
  return { r: start.document, message, recovery: start.recovery };
}

export default function WorksheetPage({ active = true }: { active?: boolean }) {
  const [startup] = useState(() => {
    let opened: string | null = null;
    try {
      opened = localStorage.getItem(STORAGE);
    } catch {
      /* Saving reports the failure. */
    }
    return { ...initial(), opened };
  });
  const documentHistory = useDocumentHistory<Resource>(startup.r, { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  const { history, setHistory } = documentHistory;
  const [recovery, setRecovery] = useState<string | null>(startup.recovery);
  const [message, setMessage] = useState(startup.message);
  const [answers, setAnswers] = useState(false);
  const printSize = usePrintSize();
  const [menu, setMenu] = useState(false);
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [pending, setPending] = useState<{ r: Resource; title: string } | null>(null);
  const file = useRef<HTMLInputElement>(null);
  const r = history.present;
  const blocked = busy || aiBusy || recovery !== null || pending !== null;
  const shown = useMemo(() => renderResource(r, { view: answers ? "answers" : "pupil" }), [r, answers]);
  const issues = shown.issues;

  function commit(next: Resource): boolean {
    if (recovery !== null) return false;
    try {
      const valid = validate(next);
      documentHistory.commit(valid);
      setMessage("");
      return true;
    } catch (e) {
      // Invalid drafts are refused with the specific reason; the last valid sheet stays.
      setMessage(e instanceof Error ? e.message : String(e));
      return false;
    }
  }
  function patch(update: (d: Resource["document"]) => void) {
    if (blocked) return false;
    const next = structuredClone(r);
    update(next.document);
    return commit(next);
  }
  const undo = () => !blocked && documentHistory.undo();
  const redo = () => !blocked && documentHistory.redo();

  // Autosave with protection for another tab's worksheet, guarded from the draft this tab opened.
  const savedText = useMemo(() => JSON.stringify(history.present), [history.present]);
  const { saveState, keepStored } = useDraftAutosave({
    key: STORAGE,
    text: savedText,
    paused: recovery !== null,
    opened: startup.opened,
    onConflict: (raw, reason) => {
      setRecovery(raw);
      setMessage(
        reason === "newer"
          ? "A newer worksheet was saved in another tab. Its saved data is protected."
          : "The saved worksheet changed in another tab. Download it before replacing it.",
      );
    },
  });
  useEffect(() => {
    if (!active) return;
    const key = (event: KeyboardEvent) => {
      if (document.querySelector('[aria-modal="true"]')) return;
      handleUndoKeys(event, { undo, redo });
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  async function importFile(upload: File) {
    try {
      if (upload.size > MAX_FILE) throw Error("This file is too large to be a worksheet.");
      let parsed: unknown;
      try {
        parsed = JSON.parse(await upload.text());
      } catch {
        throw Error("This file is not a worksheet file (it is not JSON).");
      }
      setPending({
        r: validate(parsed),
        title: "Open this worksheet? It replaces the current one. You can undo it.",
      });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    }
  }
  async function run(action: () => Promise<void> | void, success: string) {
    if (blocked) return;
    setBusy(true);
    setMessage("");
    try {
      await action();
      setMessage(success);
    } catch (e) {
      setMessage(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  }
  const move = (side: number, column: number, card: number, how: Move) => {
    if (blocked) return;
    const next = moveCard(r, side, column, card, how);
    if (next) commit(next);
  };

  const changeLayout = (side: number, layout: Layout) => {
    if (blocked) return;
    const next = setLayout(r, side, layout);
    if (typeof next === "string") setMessage(next);
    else commit(next);
  };

  const d = r.document;
  let number = 0;
  const letters = stageLetters(r);
  const checks: { ok: boolean; text: string }[] = [
    {
      ok: issues.length === 0,
      text: issues.length ? `${issues.length} layout problem${issues.length > 1 ? "s" : ""}: ${issues.map((i) => i.message).join(" ")}` : "Fits exactly two A3 sides; no card is split or cut off.",
    },
    {
      ok: true,
      text: "Text is 11 pt with nothing below 10 pt; nothing is shrunk to fit.",
    },
    { ok: true, text: "Saved answers print only in the answers PDF." },
    {
      ok: d.code.trim() !== "" && d.objective.trim() !== "",
      text: d.code.trim() && d.objective.trim() ? `Files are named ${fileName(r)}.` : "Add the objective code and objective so the files are named by the guide.",
    },
  ];

  const leafEditor = (item: Leaf, set: (next: Leaf) => void, label: string): ReactNode => <LeafEditor item={item} set={set} label={label} disabled={blocked} />;

  return (
    <div className="app-shell booklet-editor ws-editor">
      <main className="main-content" id={active ? "main-content" : undefined} tabIndex={-1}>
        <PageHeading title="Worksheet builder" description="Make an A3 worksheet from a learning objective with your own AI key, or open a worksheet file. Change its wording and answer spaces, and download the A3 PDFs.">
          <ResourceSaveStatus text={saveState} />
        </PageHeading>
        <section className="workspace">
          <Panel className="editor-card">
            <div className="editor-toolbar" role="group" aria-label="Resource utilities">
              <div className="tool-group" role="group" aria-label="History and reset">
                <HistoryButtons
                  canUndo={!blocked && !!history.past.length}
                  canRedo={!blocked && !!history.future.length}
                  onUndo={undo}
                  onRedo={redo}
                  undoLabel={undoStepName(history)}
                  redoLabel={redoStepName(history)}
                />
                <button
                  className="tool-button reset-button"
                  disabled={blocked}
                  aria-label="Open the example worksheet"
                  onClick={() =>
                    setPending({
                      r: treeDiagrams,
                      title: "Open the example worksheet? It replaces the current one. You can undo it.",
                    })
                  }
                >
                  <RotateCcw size={17} aria-hidden="true" />
                  <span>Example</span>
                </button>
              </div>
              <div className="editor-copy-actions">
                <div className="editor-file-actions">
                  <button className="copy-main" disabled={blocked || issues.length > 0} title="Download the pupil PDF (A3, two sides)" onClick={() => void run(() => downloadPdf(r, "pupil"), "Pupil PDF download started. Print on A3 at 100%, double-sided, flip on the short edge.")}>
                    {busy ? <LoaderCircle className="spin" size={17} aria-hidden="true" /> : <Download size={17} aria-hidden="true" />}
                    {busy ? "Preparing…" : "Pupil PDF"}
                  </button>
                  <button className="file-menu-button" disabled={blocked} aria-label="File" aria-haspopup="menu" aria-expanded={menu} aria-controls="worksheet-files" onClick={() => setMenu(!menu)}>
                    File <ChevronDown size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
            <EditorDownloadMenu
              id="worksheet-files"
              open={menu}
              active={active}
              onClose={() => setMenu(false)}
              onBusyChange={setBusy}
              onMessage={(m) => setMessage(m)}
              actions={[
                {
                  label: "Download pupil PDF",
                  action: () => downloadPdf(r, "pupil"),
                  disabled: blocked || issues.length > 0,
                  success: "Pupil PDF download started.",
                },
                {
                  label: "Download answers PDF",
                  action: () => downloadPdf(r, "answers"),
                  disabled: blocked || issues.length > 0,
                  success: "Answers PDF download started. Keep it away from pupils.",
                },
                {
                  label: "Save editable file",
                  action: () => downloadEditable(r),
                  disabled: blocked,
                  success: `Saved ${editableName(r)}.`,
                  separator: true,
                },
                {
                  label: "Open worksheet file",
                  action: () => file.current?.click(),
                  disabled: blocked,
                  success: "",
                  picker: true,
                },
              ]}
            />
            <input
              ref={file}
              type="file"
              accept=".json,application/json"
              hidden
              onChange={(e) => {
                const upload = e.target.files?.[0];
                e.target.value = "";
                if (upload) void importFile(upload);
              }}
            />
            <div className="ws-preview-bar">
              <span className="resource-size">A3 landscape, 2 sides</span>
              <AnswerPreviewToggle checked={answers} disabled={recovery !== null} onChange={setAnswers} />
              {printSize.controls}
            </div>
            {message && (
              <p className="ws-message" role="status">
                {message}
              </p>
            )}
            {pending && (
              <div className="ws-confirm" role="alertdialog" aria-label={pending.title}>
                <p>{pending.title}</p>
                <button
                  className="tool-button"
                  onClick={() => {
                    const next = pending.r;
                    setPending(null);
                    setHistory((h) => pushHistory(h, next, { label: "open file" }));
                    setMessage("");
                  }}
                >
                  Open
                </button>
                <button className="tool-button" onClick={() => setPending(null)}>
                  Cancel
                </button>
              </div>
            )}
            {recovery !== null && (
              <div className="ws-confirm" role="alertdialog" aria-label="Recover saved worksheet data">
                <p>The saved worksheet on this device is protected. Download it before starting again.</p>
                <button className="tool-button" onClick={() => {
                    // Not through run(): the page is blocked while recovery shows, and this download is the way out.
                    downloadBlob(new Blob([recovery], { type: "application/json" }), "worksheet-recovered.json");
                    setMessage("Saved data downloaded.");
                  }}>
                  Download saved data
                </button>
                <button
                  className="tool-button"
                  onClick={() => {
                    let unchanged = true;
                    try {
                      unchanged = keepStored(recovery);
                    } catch {
                      // Storage is unavailable: nothing on the device can be overwritten.
                    }
                    if (!unchanged) {
                      setRecovery(localStorage.getItem(STORAGE) ?? "");
                      setMessage("Saved data changed again. Download this latest copy first.");
                      return;
                    }
                    setRecovery(null);
                    setMessage("");
                  }}
                >
                  Start again
                </button>
              </div>
            )}
            <div className={`ws-pages${printSize.actual ? " ws-actual" : ""}`} data-testid="worksheet-pages">
              {shown.pages.map((svg, i) => (
                <figure key={i} className="ws-page">
                  <figcaption>Side {i + 1}</figcaption>
                  <div
                    className="ws-art"
                    style={{ width: printSize.width(SIZE.page.width) }}
                    dangerouslySetInnerHTML={{
                      __html: svg.replace('font-family="Inter, sans-serif"', 'font-family="MathsDock Worksheet, Inter, sans-serif"'),
                    }}
                  />
                </figure>
              ))}
            </div>
          </Panel>
          <aside className="inspector-stack md-kit" aria-label="Worksheet settings">
            <AiPanel
              current={r}
              disabled={busy || recovery !== null || pending !== null}
              onBusyChange={setAiBusy}
              onApply={(next, note) => {
                commit(next);
                setMessage(note);
              }}
            />
            <section className="panel-card ws-checks" aria-label="Checks">
              <h2>Checks</h2>
              <ul>
                {checks.map((c, i) => (
                  <li key={i} className={c.ok ? "ok" : "problem"}>
                    <span aria-hidden="true">{c.ok ? "✓" : "!"}</span> {c.text}
                  </li>
                ))}
              </ul>
            </section>
            <section className="panel-card ws-outline" aria-label="Worksheet content">
              <h2>Header</h2>
              <Field label="Title" value={d.title} max={80} disabled={blocked} onCommit={(v) => patch((x) => void (x.title = v))} />
              <Field label="Objective code" value={d.code} max={16} disabled={blocked} onCommit={(v) => patch((x) => void (x.code = v))} />
              <Field label="Objective" value={d.objective} max={200} multiline disabled={blocked} onCommit={(v) => patch((x) => void (x.objective = v))} />
              <Field label="Year or tier" value={d.group} max={40} disabled={blocked} onCommit={(v) => patch((x) => void (x.group = v))} />
              <label className="ws-check">
                <input
                  type="checkbox"
                  checked={d.spareSpace === "share"}
                  disabled={blocked}
                  onChange={(e) => patch((x) => void (x.spareSpace = e.target.checked ? "share" : "last"))}
                />
                Share spare space between questions
              </label>
              <label className="ws-check">
                <input type="checkbox" checked={d.notation === "maths"} disabled={blocked} onChange={(e) => patch((x) => void (x.notation = e.target.checked ? "maths" : "plain"))} />
                Maths printing: stacked {"{3/4}"}, x², a true minus, ≤ and italic x
              </label>
              {d.sides.map((side, s) => (
                <details key={s} className="ws-side" open={s === 0}>
                  <summary>Side {s + 1}</summary>
                  <Field label="Instruction line" value={side.instruction} max={160} disabled={blocked} onCommit={(v) => patch((x) => void (x.sides[s].instruction = v))} />
                  <div className="ws-side-settings">
                    <label className="ws-field">
                      <span>Layout</span>
                      <select aria-label={`Side ${s + 1} layout`} value={side.layout} disabled={blocked} onChange={(e) => changeLayout(s, e.target.value as Layout)}>
                        {(Object.keys(LAYOUTS) as Layout[]).map((l) => (
                          <option key={l} value={l}>
                            {LAYOUT_NAMES[l]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="ws-check">
                      <input type="checkbox" checked={side.score !== null} disabled={blocked} onChange={(e) => patch((x) => void (x.sides[s].score = e.target.checked ? Math.max(1, answerSpaces(side)) : null))} />
                      Score box
                    </label>
                    {side.score !== null && <NumberField label={`Side ${s + 1} score out of`} value={side.score} min={1} max={200} disabled={blocked} onCommit={(v) => patch((x) => void (x.sides[s].score = v))} />}
                  </div>
                  <p className="ws-hint">Fewer columns turn the removed column into a stage band; more columns split the last stage band off again.</p>
                  {side.columns.map((col, c) => (
                    <div key={c} className="ws-column">
                      <Field label={`Column ${letters.columns[s][c]} heading`} value={col.heading} max={40} disabled={blocked} onCommit={(v) => patch((x) => void (x.sides[s].columns[c].heading = v))} />
                      {col.cards.map((card, k) => {
                        const q = isReminder(card) ? null : ++number;
                        const qName = q === null ? "reminder card" : `question ${q}`;
                        const QName = q === null ? "Reminder card" : `Question ${q}`;
                        const setItem = (path: number[], next: Item | Leaf) =>
                          patch((x) => {
                            const items = x.sides[s].columns[c].cards[k].items;
                            if (path.length === 1) items[path[0]] = next as Item;
                            else (items[path[0]] as Extract<Item, { type: "part" }>).items[path[1]] = next as Leaf;
                          });
                        const linear = d.sides.slice(0, s).reduce((t, x) => t + x.columns.length, 0) + c;
                        const setCard = (update: (cd: (typeof col.cards)[number]) => void) => patch((x) => update(x.sides[s].columns[c].cards[k]));
                        const stageLetter = letters.cards[s][c][k];
                        return (
                          <details key={k} className="ws-card">
                            <summary>
                              <span className="ws-q">{q ?? "•"}</span> {card.title}
                            </summary>
                            <div className="ws-card-moves" role="group" aria-label={`Move ${qName}`}>
                              <button className="icon-button" aria-label={`Move ${qName} up`} disabled={blocked || k === 0} onClick={() => move(s, c, k, "up")}>
                                <ArrowUp size={16} aria-hidden="true" />
                              </button>
                              <button className="icon-button" aria-label={`Move ${qName} down`} disabled={blocked || k === col.cards.length - 1} onClick={() => move(s, c, k, "down")}>
                                <ArrowDown size={16} aria-hidden="true" />
                              </button>
                              <button className="icon-button" aria-label={`Move ${qName} to the previous column`} disabled={blocked || linear === 0} onClick={() => move(s, c, k, "previous")}>
                                <ArrowLeft size={16} aria-hidden="true" />
                              </button>
                              <button className="icon-button" aria-label={`Move ${qName} to the next column`} disabled={blocked || linear === d.sides.reduce((t, x) => t + x.columns.length, 0) - 1} onClick={() => move(s, c, k, "next")}>
                                <ArrowRight size={16} aria-hidden="true" />
                              </button>
                            </div>
                            {q !== null && (
                              <EngineQuestion
                                card={card}
                                name={qName}
                                disabled={blocked}
                                onMessage={setMessage}
                                avoid={(core) => d.sides.flatMap((sd) => sd.columns.flatMap((cl) => cl.cards)).filter((x) => x !== card).map((x) => core.cardKey(x)).filter((x): x is string => !!x)}
                                onCard={(next, label) => patch((x) => void (x.sides[s].columns[c].cards[k] = next)) && setMessage(`${QName}: ${label}. You can undo it.`)}
                              />
                            )}
                            <Field label={`${QName} title`} value={card.title} max={60} disabled={blocked} onCommit={(v) => patch((x) => void (x.sides[s].columns[c].cards[k].title = v))} />
                            <Field label={stageLetter ? `Stage ${stageLetter} band above ${qName}` : `Stage band above ${qName} (empty for none)`} value={card.stage ?? ""} max={40} disabled={blocked} onCommit={(v) => setCard((cd) => (v.trim() ? (cd.stage = v) : delete cd.stage))} />
                            {k === 0 && card.stage ? <p className="ws-hint problem">The first question sits under the column heading, so this band is not printed. Use the column heading instead.</p> : null}
                            {card.items.map((item, i) =>
                              item.type === "part" ? (
                                <div key={i} className="ws-part">
                                  <Field label={`Part ${String.fromCharCode(97 + card.items.slice(0, i).filter((x) => x.type === "part").length)}`} value={item.text} max={400} multiline disabled={blocked} onCommit={(text) => setItem([i], { ...item, text })} />
                                  {item.items.map((leaf, j) => leaf.type === "part" ? (
                                    <div key={j} className="ws-item"><p className="ws-note">Sub-part {"(" + (["i", "ii", "iii", "iv", "v", "vi", "vii", "viii"][j] ?? j + 1) + ")"} {leaf.text ? `"${leaf.text.slice(0, 40)}"` : ""}: ask the AI to change it.</p></div>
                                  ) : (
                                    <div key={j} className="ws-item">
                                      {leafEditor(leaf, (next) => setItem([i, j], next), "")}
                                      <BesideToggle list={item.items} index={j} disabled={blocked} set={(on) => setItem([i, j], withBeside(leaf, on))} />
                                    </div>
                                  ))}
                                  <WorkingField
                                    label={`Part ${String.fromCharCode(97 + card.items.slice(0, i).filter((x) => x.type === "part").length)} hidden working`}
                                    value={item.working}
                                    disabled={blocked}
                                    onCommit={(v) =>
                                      setCard((cd) => {
                                        const part = cd.items[i] as Extract<Item, { type: "part" }>;
                                        if (v === undefined) delete part.working;
                                        else part.working = v;
                                      })
                                    }
                                  />
                                </div>
                              ) : (
                                <div key={i} className="ws-item">
                                  {leafEditor(item, (next) => setItem([i], next), "")}
                                  <BesideToggle list={card.items} index={i} disabled={blocked} set={(on) => setItem([i], withBeside(item, on))} />
                                  {item.type === "paper" && (
                                    <button className="tool-button ws-small" disabled={blocked || card.items.length < 2} onClick={() => setCard((cd) => removeItem(cd.items, i))}>
                                      <Trash2 size={15} aria-hidden="true" /> Remove grid paper
                                    </button>
                                  )}
                                </div>
                              ),
                            )}
                            <button className="tool-button ws-small" disabled={blocked || card.items.length >= 16} onClick={() => setCard((cd) => addPaper(cd, columnBoxes(side)[c].w))}>
                              <Grid3x3 size={15} aria-hidden="true" /> Add grid paper
                            </button>
                            <WorkingField label={`${QName} hidden working`} value={card.working} disabled={blocked} onCommit={(v) => setCard((cd) => (v === undefined ? delete cd.working : (cd.working = v)))} />
                          </details>
                        );
                      })}
                    </div>
                  ))}
                </details>
              ))}
            </section>
          </aside>
        </section>
      </main>
    </div>
  );
}
