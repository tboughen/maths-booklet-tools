import { useEffect, useMemo, useRef, useState } from "react";
// The PDF makers (pdf-lib and its fonts, ~430 KB) load only when a teacher exports, not with every Question Bank visit.
import type { ExportProgress, ExportResult } from "./export";
import type { WorkedExportResult } from "./workedExport";
import { assetUrl, downloadBlob } from "./pdf";
import { PerformanceBadge } from "./PerformanceBadge";
import { GradeMixBar, TypicalGradeBadge } from "./TypicalGradeBadge";
import { gradeMix } from "./typicalGrade";
import { aoMix } from "./assessmentObjective";
import { AoBadge, AoMixLine } from "./AoBadge";
import { levelLabel, type BankCatalogue, type BankListQuestion, type BankQuestion, type Tier } from "./model";
import { entryParts, type PaperEntry } from "./paper-builder";
import { formatCount } from "./format";
import { addedNote, servedParts, type ServedParts } from "./cuts";

type LoadDetails = <Q extends BankListQuestion>(questions:Q[])=>Promise<(Q&BankQuestion)[]>;
interface Props { /** A note shown at the top of the review, such as one about chosen terms and units. */ note?:string;loadDetails:LoadDetails;showPerformance?:boolean;onShowPerformance?:(show:boolean)=>void;catalogue?:BankCatalogue<BankListQuestion>;tier?:Tier;open:boolean;active:boolean;entries:PaperEntry[];version:string;excluded:number;partsOnly?:boolean;onPartsOnly?:(value:boolean)=>void;onClose:()=>void;onRemove:(key:string)=>void;onMove:(key:string,direction:number)=>void;onRestore:()=>void }
function QuestionPreview({entry,loadDetails}:{entry:PaperEntry;loadDetails:LoadDetails}) {
  const [open,setOpen]=useState(false),[scheme,setScheme]=useState(false),[q,setQuestion]=useState<BankQuestion>(),[failed,setFailed]=useState("");
  // The views come from the question's paper file, fetched the first time the preview opens.
  useEffect(()=>{if(!open||q)return;let current=true;setFailed("");loadDetails([entry.question]).then(([full])=>{if(current)setQuestion(full);}).catch(error=>{if(current)setFailed(error instanceof Error?error.message:"This question could not be loaded.");});return()=>{current=false;};},[open,q,entry.question,loadDetails]);
  return <details className="qb-paper-preview" onToggle={e=>setOpen(e.currentTarget.open)}><summary>View complete question</summary>{open&&!q&&<p role={failed?"alert":"status"}>{failed||"Loading question…"}</p>}{open&&q&&<><div>{q.questionViews.map(v=><figure key={v.id}><img loading="lazy" src={assetUrl(v.preview)} width={v.width} height={v.height} alt={`${q.source} — Question — ${v.label}`}/><figcaption>{v.label}</figcaption></figure>)}</div><details onToggle={e=>setScheme(e.currentTarget.open)}><summary>View mark scheme</summary>{scheme&&<>{q.schemeSourceNote&&<p className="qb-erratum">{q.schemeSourceNote}</p>}{q.schemeViews.map(v=><figure key={v.id}><img loading="lazy" src={assetUrl(v.preview)} width={v.width} height={v.height} alt={`${q.source} — Mark scheme — ${v.label}`}/><figcaption>{v.label}</figcaption></figure>)}</>}</details></>}</details>;
}

export function PaperReviewDialog({note,loadDetails,open,active,entries,version,excluded,partsOnly=false,onPartsOnly,onClose,onRemove,onMove,onRestore,showPerformance,onShowPerformance,catalogue,tier}:Props) {
  const dialog=useRef<HTMLDialogElement>(null), abort=useRef<AbortController|undefined>(undefined),generation=useRef(0);
  const [preset,setPreset]=useState<"compact"|"writing">("compact"),[progress,setProgress]=useState<ExportProgress>(),[result,setResult]=useState<ExportResult>(),[error,setError]=useState("");
  const [busy,setBusy]=useState(false);
  // The worked solutions PDF is prepared on its own: drawing the working takes longer than the papers.
  const workedAbort=useRef<AbortController|undefined>(undefined),workedGeneration=useRef(0);
  const [worked,setWorked]=useState<WorkedExportResult>(),[workedProgress,setWorkedProgress]=useState<ExportProgress>(),[workedBusy,setWorkedBusy]=useState(false),[workedError,setWorkedError]=useState(""),[fitSides,setFitSides]=useState("");
  const fitValue=fitSides.trim()?Number(fitSides):undefined,fitInvalid=fitValue!==undefined&&(!Number.isInteger(fitValue)||fitValue<1||fitValue>200);
  // With "Only the matching parts", each question's cuts come from its paper file, so they load when the option is on.
  const [served,setServed]=useState<Record<string,ServedParts|undefined>|null>();
  const wanted=partsOnly?entryParts(entries):{};
  const wantedKey=JSON.stringify(wanted);
  useEffect(()=>{
    if(!open||!partsOnly){setServed(undefined);return;}
    let current=true;const picks=JSON.parse(wantedKey) as Record<string,string[]>;
    const listed=entries.filter(e=>picks[e.question.id]).map(e=>e.question);
    loadDetails(listed).then(full=>{if(current)setServed(Object.fromEntries(full.map(q=>[q.id,servedParts(q,picks[q.id])])));}).catch(()=>{if(current)setServed(null);});
    return()=>{current=false;};
  },[open,partsOnly,wantedKey,entries,loadDetails]);
  // The catalogue carries typical grades once Pearson's part rates load; the entries keep the question as drafted.
  const gradedById=useMemo(()=>new Map((catalogue?.questions??[]).map(q=>[q.id,q])),[catalogue]);
  const gradedOf=(q:BankListQuestion)=>gradedById.get(q.id)??q;
  // With "Only the matching parts", a question's badge counts only the parts that print.
  const printedParts=(q:BankListQuestion)=>{const g=gradedOf(q),s=partsOnly?served?.[q.id]:undefined;return s?{...g,typicalGrades:g.typicalGrades?.filter(p=>s.parts.includes(p.label)),aos:g.aos?.filter(p=>s.parts.includes(p.label))}:g;};
  const marksOf=(entry:PaperEntry)=>served?.[entry.question.id]?.marks??entry.question.marks;
  useEffect(()=>{
    generation.current++;abort.current?.abort();setResult(undefined);setProgress(undefined);setBusy(false);setError("");
    if(open&&active)dialog.current?.showModal();else dialog.current?.close();
  },[open,active,entries,preset,version,partsOnly]);
  // The worked solutions PDF ignores the page layout; the fit number changes only it.
  useEffect(()=>{
    workedGeneration.current++;workedAbort.current?.abort();setWorked(undefined);setWorkedProgress(undefined);setWorkedBusy(false);setWorkedError("");
  },[open,active,entries,version,partsOnly,fitSides]);
  useEffect(()=>()=>{generation.current++;abort.current?.abort();workedGeneration.current++;workedAbort.current?.abort();},[]);
  function cancelWorked() {workedGeneration.current++;workedAbort.current?.abort();setWorkedBusy(false);setWorkedProgress(undefined);setWorked(undefined);setWorkedError("Worked solutions export cancelled. Your selection is unchanged.");}
  async function prepareWorked() {
    if(workedBusy||!entries.length)return;
    const current=++workedGeneration.current,controller=new AbortController();workedAbort.current=controller;setWorkedBusy(true);setWorked(undefined);setWorkedError("");
    try {
      const questions=structuredClone(await loadDetails(entries.map(e=>e.question)));
      if(current!==workedGeneration.current||controller.signal.aborted)return;
      const {makeWorkedPdf}=await import("./workedExport").catch(()=>{throw new Error("The export could not load, perhaps because MathsDock was just updated. Reload the page and try again.");});
      const next=await makeWorkedPdf(questions,version,p=>{if(current===workedGeneration.current)setWorkedProgress(p);},controller.signal,{parts:wanted,fitSides:fitValue});
      if(current===workedGeneration.current&&!controller.signal.aborted)setWorked(next);
    } catch(e) {if(current===workedGeneration.current)setWorkedError(controller.signal.aborted?"Worked solutions export cancelled. Your selection is unchanged.":e instanceof Error?e.message:"The worked solutions PDF could not be made. Try again.");}
    finally {if(current===workedGeneration.current){setWorkedBusy(false);setWorkedProgress(undefined);}}
  }
  function cancel() {generation.current++;abort.current?.abort();setBusy(false);setProgress(undefined);setResult(undefined);setError("Export cancelled. Your selection is unchanged.");}
  async function prepare() {
    if(busy||!entries.length)return;
    const current=++generation.current,controller=new AbortController();abort.current=controller;setBusy(true);setResult(undefined);setError("");
    try {
      const questions=structuredClone(await loadDetails(entries.map(e=>e.question)));
      if(current!==generation.current||controller.signal.aborted)return;
      const {makePapers}=await import("./export").catch(()=>{throw new Error("The export could not load, perhaps because MathsDock was just updated. Reload the page and try again.");});
      const next=await makePapers(questions,version,preset,p=>{if(current===generation.current)setProgress(p);},controller.signal,wanted);
      if(current===generation.current&&!controller.signal.aborted)setResult(next);
    } catch(e) {if(current===generation.current)setError(controller.signal.aborted?"Export cancelled. Your selection is unchanged.":e instanceof Error?e.message:"Export failed. Try again.");}
    finally {if(current===generation.current){setBusy(false);setProgress(undefined);}}
  }
  return <dialog ref={dialog} className="qb-dialog qb-paper-dialog" aria-labelledby="qb-paper-title" onCancel={e=>{e.preventDefault();onClose();}}>
    <div className="qb-dialog-heading"><h2 id="qb-paper-title">Review your paper</h2><button className="qb-button" aria-label="Close paper review" onClick={onClose}>Close</button></div>
    {note&&<p className="qb-review-note" role="note">{note}</p>}
    <p><strong>{formatCount(entries.length)} {partsOnly?"":"complete "}{entries.length===1?"question":"questions"} · {formatCount(entries.reduce((n,e)=>n+marksOf(e),0))} marks</strong><br/>The PDFs follow this order. {partsOnly?"Questions cut into parts print only their matching parts, with the stem and any earlier part they need; mark schemes print whole.":"Complete questions include parts mapped to other topics."}</p>
    {partsOnly&&served===null&&<p className="qb-export-error" role="alert">The parts of these questions could not be loaded, so the marks above are for whole questions. Preparing the PDFs tries again.</p>}
    {onPartsOnly&&<fieldset className="qb-parts-choice" disabled={busy}><legend>Questions</legend><label><input type="radio" name="paper-parts" checked={!partsOnly} onChange={()=>onPartsOnly(false)}/> Whole questions</label><label><input type="radio" name="paper-parts" checked={partsOnly} onChange={()=>onPartsOnly(true)}/> Only the matching parts</label></fieldset>}
    {onShowPerformance&&<div className="qb-performance-toggle-wrap"><label className="qb-performance-toggle"><input type="checkbox" aria-describedby="qb-review-performance-hint" checked={!!showPerformance} onChange={e=>onShowPerformance?.(e.target.checked)}/> Show national average score</label><small id="qb-review-performance-hint">Pearson exam results where they exist; mock samples and estimates are labelled</small></div>}
    {(()=>{const mixEntries=entries.map(entry=>{const q=gradedOf(entry.question);const s=partsOnly?served?.[q.id]:undefined;return {question:q,marks:marksOf(entry),...(s?{parts:s.parts}:{})};});return <><GradeMixBar mix={gradeMix(mixEntries)}/><AoMixLine mix={aoMix(mixEntries)}/></>;})()}
    <ol className="qb-paper-review-list">{entries.map((entry,i)=>{const q=entry.question;return <li key={entry.key}><div className="qb-paper-review-row"><div><strong>{i+1}. {q.source}</strong><span className="qb-chips"><TypicalGradeBadge question={printedParts(q)}/><AoBadge question={printedParts(q)}/></span>{showPerformance&&<PerformanceBadge question={q} catalogue={catalogue} tier={tier}/>}<p>{marksOf(entry)} marks · {levelLabel(q)} · {q.calculator?"Calculator":"Non-calculator"}<br/>{entry.matchingCodes.length?`Matching selected codes: ${entry.matchingCodes.join(", ")}`:"Individually selected"}</p>{(()=>{const s=served?.[q.id];if(partsOnly&&s)return <p className="qb-small">{s.title} only, from the {q.marks}-mark question.{addedNote(s)?` ${addedNote(s)}`:""}</p>;return entry.otherParts.length>0&&<p className="qb-erratum">{partsOnly&&served?"This question is printed whole. ":""}Additional parts included: {entry.otherParts.join(", ")}.</p>;})()}{q.equivalentSource&&<p className="qb-small">Also appears as {q.equivalentSource}.</p>}{q.scaleSensitive&&<p className="qb-erratum">Scale drawing: print at Actual size / 100%.</p>}{q.sourceErrata?.map((n,j)=><p className="qb-erratum" key={j}>{n.note}</p>)}</div><div className="qb-paper-review-actions"><button className="qb-button" aria-label={`Move question ${i+1} up`} disabled={busy||i===0} onClick={()=>onMove(entry.key,-1)}>↑</button><button className="qb-button" aria-label={`Move question ${i+1} down`} disabled={busy||i===entries.length-1} onClick={()=>onMove(entry.key,1)}>↓</button><button className="qb-button" disabled={busy} aria-label={`Remove question ${i+1}`} onClick={()=>onRemove(entry.key)}>Remove</button></div></div><QuestionPreview entry={entry} loadDetails={loadDetails}/></li>;})}</ol>
    <div className="qb-paper-export-controls"><button className="qb-text-button" disabled={busy||!excluded} onClick={onRestore}>Restore individually removed questions ({excluded})</button><fieldset disabled={busy}><legend>Page layout</legend><label><input type="radio" name="paper-preset" checked={preset==="compact"} onChange={()=>setPreset("compact")}/> Compact practice</label><label><input type="radio" name="paper-preset" checked={preset==="writing"} onChange={()=>setPreset("writing")}/> Writing space</label></fieldset>
    {error&&<p className="qb-export-error" role="alert">{error}</p>}{progress&&<div role="status"><p>{progress.message}</p><progress value={progress.done} max={progress.total}/></div>}
    {result?<div className="qb-export-ready" role="status"><strong>Both PDFs are ready</strong><button className="qb-button qb-primary" onClick={()=>downloadBlob(result.questions,"practice-questions.pdf")}>Questions PDF</button><button className="qb-button" onClick={()=>downloadBlob(result.schemes,"practice-mark-schemes.pdf")}>Mark schemes PDF</button></div>:<div className="qb-dialog-actions">{busy&&<button className="qb-button" onClick={cancel}>Cancel export</button>}<button className="qb-button qb-primary" disabled={busy||!entries.length} onClick={()=>void prepare()}>Prepare both PDFs</button></div>}
    {workedError&&<p className="qb-export-error" role="alert">{workedError}</p>}{workedProgress&&<div role="status"><p>{workedProgress.message}</p><progress value={workedProgress.done} max={workedProgress.total}/></div>}
    {worked?<div className="qb-export-ready" role="status"><strong>Worked solutions PDF is ready</strong><span className="qb-small">{worked.pages} side{worked.pages===1?"":"s"} of A4{worked.fitted&&worked.fitted.scale<1?`, at ${Math.round(worked.fitted.scale*100)}% size`:""}{worked.fitted?.closed?", empty working space closed up":worked.fitted&&worked.fitted.scale===1&&!worked.reduced.length?", full size: it already fits":""}.{worked.reduced.length>0&&` Printed smaller to fit a page: ${worked.reduced.join(", ")}.`}</span>{worked.missing.length>0&&<span className="qb-small">No worked solution yet for {worked.missing.join(", ")}: the PDF says so under its heading.</span>}<button className="qb-button qb-primary" onClick={()=>downloadBlob(worked.pdf,"practice-worked-solutions.pdf")}>Worked solutions PDF</button></div>:<div className="qb-dialog-actions"><label className="qb-fit-sides">Fit on at most <input type="number" inputMode="numeric" min={1} max={200} step={1} placeholder="any" value={fitSides} disabled={workedBusy} aria-describedby="qb-fit-sides-hint" aria-invalid={fitInvalid||undefined} onChange={e=>setFitSides(e.target.value)}/> sides</label>{workedBusy&&<button className="qb-button" onClick={cancelWorked}>Cancel worked solutions</button>}<button className="qb-button" disabled={workedBusy||!entries.length||fitInvalid} onClick={()=>void prepareWorked()}>Prepare worked solutions PDF</button></div>}{!worked&&<small id="qb-fit-sides-hint" className="qb-small">{fitInvalid?"Enter a whole number of sides from 1 to 200, or leave it blank.":"Leave blank for full size. With a number, empty working space is closed up and, only if needed, everything prints a little smaller (never below 70%)."}</small>}
    <p className="qb-small">Original question numbers remain visible. This custom paper has no official grade boundaries.</p></div>
  </dialog>;
}
