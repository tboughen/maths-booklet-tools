import { lazy, Suspense, useCallback, useEffect, useMemo, useReducer, useRef, useState, type ReactNode } from "react";
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronLeft, ChevronRight, Copy, Dices, Download, FileDown, List, MonitorPlay, MoreHorizontal, Pencil, Plus, Shuffle, SlidersHorizontal, X } from "lucide-react";
import { flushSync } from "react-dom";
import { PdfView } from "./PdfView";
import { WorkedSurface } from "./WorkedSurface";
import { loadWorked, workedImageBlob, workedPlan, type WorkedShown } from "./worked";
import { ZoomControls, ZoomOverview } from "./ZoomControls";
import { STACK_GAP, usePane } from "./usePane";
import { MarkSchemeIcon, QuestionBankIcon, WorkedSolutionIcon } from "../site/MathsDockIcons";
import { AnnotationBar } from "./AnnotationBar";
import { MathsTools } from "./MathsTools";
import { Spotlight } from "./Spotlight";
import { loadShadows, shadowFor, type ShadowFile } from "./shadows";
import { ShadowAnswer, ShadowView } from "./ShadowView";
import type { Shadow } from "../../packages/resource-core/src/bank-shadow";
import { usePen } from "./usePen";
import { annotationReducer, hasInk, layerOf } from "./annotations";
import { OverlayControls } from "./OverlayControls";
import { overlayColour, overlayPreference, type Overlay } from "./overlays";
import { assetUrl, downloadBlob, preloadQuestion, questionImage, stackImage } from "./pdf";
import { catalogueCoverage } from "./coverage";
import { addedNote, servedParts } from "./cuts";
import { draftEntries, draftReducer, hasDraftIntent } from "./paper-builder";
import { loadPaperDraft, paperStorageKey, paperSummary, savePaperDraft } from "./paper-storage";
import { forgetWork, noteWork } from "../site/recentWork";
import { TopicPaperBuilder } from "./TopicPaperBuilder";
import { PaperSummary } from "./PaperSummary";
import { PaperReviewDialog } from "./PaperReviewDialog";
import { ReportDialog, type ReportDetails } from "./ReportDialog";
import { bankPapers, emptyReason, levelLabel, paperLevel, paperName, paperQuestions, emptyRoute, filterQuestions, matchingParts, normalizeCode, questionIdentity, readQualification, readRoute, routeQuery, type BankListQuestion, type BankQuestion, type BankRoute, type RoomLayout, type ViewRole } from "./model";
import { PaperPicker } from "./PaperPicker";
import { BankSearch } from "./BankSearch";
import { createDetailLoader, fetchCatalogueIndex, StaffOnlyError, type BankIndex, type DetailLoader } from "./catalogueLoader";
import { GCSE, gcseQualification, loadQualifications, qualificationFor, sourceLabel, type Qualification } from "./qualifications";
import { useSettingsSync } from "../site/siteSettings";
import { withPerformance } from "./performance";
import { loadQuestionTags, type TagFile } from "./readiness";
import { mightBeSchemeCode, normalizeSchemeCode, rankSuggestions, SCHEME_CODE, schemePaperCatalogue, schemeUnits, unitSummary, withinUnits, withSchemeCodes } from "./schemeSearch";
import { loadSchoolScheme } from "../worksheet/ai/scheme";
import { PerformanceBadge } from "./PerformanceBadge";
import { TypicalGradeBadge } from "./TypicalGradeBadge";
import { loadPartPerformance, type PartPerformanceData } from "./partPerformance";
import { withTypicalGrades } from "./typicalGrade";
import { withAos, AOS, AO_SHORT } from "./assessmentObjective";
import { AoBadge } from "./AoBadge";
import "./question-bank.css";
import { pageHref, readPage } from "../site/routes";
import { formatCount } from "./format";
// The term and unit picker (and its styles) loads the first time someone opens it.
// If its code cannot download (for example after a site update), the page says so instead of going blank.
const SchemeUnitPicker = lazy<(props: Parameters<typeof import("./SchemeUnitPicker").SchemeUnitPicker>[0]) => ReactNode>(() => import("./SchemeUnitPicker").then(m => ({default: m.SchemeUnitPicker})).catch(() => ({default: ({open}: {open: boolean}) => open ? <p className="qb-units-unavailable" role="alert">The term and unit picker could not load. Reload the page to try again.</p> : null})));

type WebContext = {registerTool: (tool: {name:string;description:string;inputSchema:object;annotations:{readOnlyHint:boolean};execute:(input:unknown)=>unknown},options:{signal:AbortSignal})=>void|Promise<void>};
/** The bank page's path and query for a route. */
const bankAddress = (route: BankRoute) => pageHref("question-bank") + routeQuery(route);
/** Grades a teacher can filter by. */
const GRADES = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** Every pane at fit. */
const FIT: Record<ViewRole, number> = {question: 1, scheme: 1, "worked-solution": 1};
/** The three panes and their switches (the order on screen is PANE_ORDER). */
const PANES = [{role: "question", name: "Question", Icon: QuestionBankIcon}, {role: "scheme", name: "Mark scheme", Icon: MarkSchemeIcon}, {role: "worked-solution", name: "Worked solution", Icon: WorkedSolutionIcon}] as const;
/** Panes sit left to right in this order: the question or its worked solution, then the mark scheme beside it. */
const PANE_ORDER: readonly ViewRole[] = ["question", "worked-solution", "scheme"];
const paneName = (role: ViewRole) => PANES.find(pane => pane.role === role)!.name;
/** Which panes are on for a question, the one last used, and the view each answer pane is on. */
type Showing = {id: string; on: readonly ViewRole[]; active: ViewRole; view: {scheme: number; "worked-solution": number}};
/** A question opens with only itself showing, so answers are never shown by accident. */
const QUESTION_ONLY: Showing = {id: "", on: ["question"], active: "question", view: {scheme: 0, "worked-solution": 0}};
/** What the teacher has chosen for the paper, to tell a real change from a re-save. */
const paperChoiceOf = (draft: { codes: unknown; manual: unknown; excluded: unknown }) => JSON.stringify([draft.codes, draft.manual, draft.excluded]);
const roomPreference = ():RoomLayout => {try {const v=localStorage.getItem("qb-room");return v==="single"||v==="two"?v:"auto";}catch{return "auto";}};

/**
 * The Question bank for the qualification the address names (`qual=alevel-maths`; none is GCSE, qualifications.ts).
 * Each qualification gets its own bank below, with its own catalogue, question details and paper, so a change of
 * qualification starts afresh and nothing from one ever reaches the other.
 */
export default function QuestionBank({ active = true }: { active?: boolean }) {
  const [qualification,setQualification]=useState(()=>readQualification(location.search));
  useEffect(()=>{
    const follow=()=>{if(readPage()==="question-bank")setQualification(readQualification(location.search));};
    if(active)follow();
    window.addEventListener("popstate",follow);window.addEventListener("maths-tools:route",follow);
    return()=>{window.removeEventListener("popstate",follow);window.removeEventListener("maths-tools:route",follow);};
  },[active]);
  return <QualificationBank key={qualification??GCSE} qualification={qualification} active={active}/>;
}

function QualificationBank({ active, qualification }: { active: boolean; qualification?: string }) {
  const activePage=useRef(active);activePage.current=active;
  // GCSE is the default and keeps everything it always had; a post-16 qualification has only its topics, levels and papers.
  const gcse=!qualification;
  const access=useSettingsSync().access;
  // A guest never sees the qualification choice (the site refuses post-16 files to guests anyway).
  const guest=access?.role==="guest";
  const [qualifications,setQualifications]=useState<Qualification[]>([gcseQualification]);
  useEffect(()=>{if(guest||!active)return;const controller=new AbortController();void loadQualifications(controller.signal).then(list=>{if(!controller.signal.aborted)setQualifications(list);});return()=>controller.abort();},[guest,active]);
  const current=qualificationFor(qualification,qualifications);
  const [staffOnly,setStaffOnly]=useState(false);
  const [catalogue,setCatalogue]=useState<BankIndex>();
  // Views, PDFs and worked solutions arrive one paper at a time (bankCatalogueSplit.ts).
  const [details,setDetails]=useState<Record<string,BankQuestion>>({});
  const [detailError,setDetailError]=useState("");
  const loader=useMemo(()=>catalogue?createDetailLoader(catalogue):undefined,[catalogue]);
  // For pictures in the Paper builder: the same files, without redrawing the whole page as each one arrives.
  const loadViews=useCallback<DetailLoader["load"]>(questions=>loader?loader.load(questions):Promise.reject(new Error("The question bank is still loading.")),[loader]);
  const loadDetails=useCallback(async<Q extends BankListQuestion>(questions:Q[])=>{if(!loader)throw new Error("The question bank is still loading.");const full=await loader.load(questions);setDetails(previous=>full.every(q=>previous[q.id])?previous:{...previous,...Object.fromEntries(full.map(q=>[q.id,q]))});return full;},[loader]);
  const [loadError,setLoadError]=useState("");
  const [reload,setReload]=useState(0);
  const [route,setRoute]=useState<BankRoute>(()=>readRoute(location.search));
  const [search,setSearch]=useState(route.code);
  const [notice,setNotice]=useState("");
  const [report,setReport]=useState<ReportDetails>();
  const [mode,setMode]=useState(QUESTION_ONLY);
  // Each pane (question, mark scheme, worked solution) keeps its own zoom.
  const [zooms,setZooms]=useState(FIT);
  const [fit,setFit]=useState<"page"|"width">("page");
  const [room,setRoom]=useState<RoomLayout>(roomPreference);
  const [overlay,setOverlay]=useState<Overlay>(overlayPreference);
  useEffect(()=>{try{localStorage.setItem("qb-overlay",overlay);}catch{/* Optional device preference. */}},[overlay]);
  const [display,setDisplay]=useState(false);
  // Screen-only annotations: in memory for this visit, one layer per view, never saved, linked or exported.
  const [ink,dispatchInk]=useReducer(annotationReducer,{});
  const pen=usePen(ink,dispatchInk);
  const {handleKey:handlePenKey,close:closePen,now:penNow}=pen;
  const [showPerformance,setShowPerformance]=useState(false);
  const [listOpen,setListOpen]=useState(false);
  // Each qualification keeps its own paper on this device (paper-storage.ts).
  const [draft,dispatchDraft]=useReducer(draftReducer,undefined,()=>loadPaperDraft(undefined,paperStorageKey(qualification)));
  // Home's "Carry on" row lists the paper once the teacher changes what is in it, and drops it when it is cleared.
  // It names the GCSE Paper builder, so only a GCSE paper is listed there.
  const paperChoice=useRef<string|undefined>(undefined);
  useEffect(()=>{
    savePaperDraft(draft,undefined,paperStorageKey(qualification));
    const choice=paperChoiceOf(draft);
    if(gcse&&paperChoice.current!==undefined&&paperChoice.current!==choice){if(hasDraftIntent(draft))noteWork("paper-builder",paperSummary(draft));else forgetWork("paper-builder");}
    paperChoice.current=choice;
  },[draft,qualification,gcse]);
  const draftRef=useRef(draft);draftRef.current=draft;
  const [reviewOpen,setReviewOpen]=useState(false);
  const [reviewNote,setReviewNote]=useState("");
  const [imageBusy,setImageBusy]=useState(false);
  const [wholeImage,setWholeImage]=useState(false);
  // With a topic open, a question cut into parts shows only its matching parts unless the teacher asks for the whole question.
  const [partsView,setPartsView]=useState(true);
  const searchInput=useRef<HTMLInputElement>(null);
  const app=useRef<HTMLDivElement>(null);
  // A route read from a link may carry viewError (the link named a view that does not exist); it is
  // shown once as the notice and never kept on the route, so later route changes do not repeat it.
  const go=useCallback(({viewError,qualification:_other,...rest}:BankRoute,replace=false,typedOver?:string)=>{
    // Every route of this bank stays on its qualification; changing qualification is chooseQualification's job.
    const next:BankRoute=qualification?{...rest,qualification}:rest;
    const address=bankAddress(next);
    if(activePage.current && location.pathname+location.search!==address) history[replace?"replaceState":"pushState"]({},"",address);
    if(activePage.current)window.dispatchEvent(new Event("maths-tools:route"));
    setReviewOpen(false);if(next.bankView==="topics")setDisplay(false);setRoute(next);if(typedOver===undefined)setSearch(next.code);else setSearch(text=>text===typedOver?next.code:text);setMode(QUESTION_ONLY);setZooms(FIT);setNotice(viewError??"");
  },[qualification]);
  /** Opens another qualification's bank (QuestionBank re-keys on the address), at its start. */
  const chooseQualification=useCallback((id:string)=>{
    const next=id===GCSE?undefined:id;
    if(next===qualification||!activePage.current)return;
    history.pushState({},"",bankAddress(next?{...emptyRoute,qualification:next}:emptyRoute));
    window.dispatchEvent(new Event("maths-tools:route"));
  },[qualification]);
  useEffect(()=>{
    const controller=new AbortController();setLoadError("");setStaffOnly(false);const initialSearch=location.search;
    // Pearson's results are GCSE only.
    fetchCatalogueIndex(qualification,controller.signal).then(data=>{const c=qualification?data:withPerformance(data);setDetails({});setDetailError("");setCatalogue(c);const old=draftRef.current;
      // Reconciling with a newer catalogue is not the teacher's change, so Home's "Carry on" keeps its time.
      paperChoice.current=paperChoiceOf(draftReducer(old,{type:"reconcile",catalogue:c}));
      dispatchDraft({type:"reconcile",catalogue:c});// Keep anything the teacher typed while the catalogue loaded; untouched text follows the route (an alias becomes its new code).
      go(readRoute(activePage.current?location.search:initialSearch,c),true,readRoute(activePage.current?location.search:initialSearch).code);const dropped=old.codes.length-draftReducer(old,{type:"reconcile",catalogue:c}).codes.length;if(dropped){const sparx=`The Paper builder now uses school scheme codes (A7, A7.03), so ${dropped} Sparx ${dropped===1?"code was":"codes were"} taken off your paper. Questions you added by hand are still there.`;setNotice(previous=>previous?`${previous} ${sparx}`:sparx);}if(old.version&&old.version!==c.version){const reconciled="The question bank was updated. Your paper has been reconciled with the current catalogue; review it before exporting.";setNotice(previous=>previous?`${previous} ${reconciled}`:reconciled);}}).catch(error=>{if(!controller.signal.aborted){setStaffOnly(error instanceof StaffOnlyError);setLoadError(error instanceof Error?error.message:"Could not load the catalogue.");}});
    return ()=>controller.abort();
  },[reload,go,qualification]);
  useEffect(()=>{const back=()=>{if(readPage()!=="question-bank"||readQualification(location.search)!==qualification)return;const {viewError,...next}=readRoute(location.search,catalogue);if(next.question!==route.question)setMode(QUESTION_ONLY);if(viewError){history.replaceState(history.state,"",bankAddress(next));setNotice(viewError);}if(JSON.stringify(next)===JSON.stringify(route))return;setReviewOpen(false);setDisplay(false);setRoute(next);setSearch(readRoute(location.search,catalogue).code);setZooms(FIT);};window.addEventListener("popstate",back);return()=>window.removeEventListener("popstate",back);},[catalogue,route,qualification]);
  useEffect(()=>{try{localStorage.setItem("qb-room",room);}catch{/* Optional device preference. */}},[room]);
  // The Filters panel and question options menu close when a teacher clicks, taps or tabs anywhere else, or presses Escape.
  useEffect(()=>{const menus=()=>Array.from(app.current?.querySelectorAll<HTMLDetailsElement>("details.qb-filters[open], details.qb-more[open]")??[]);const outside=(event:Event)=>{for(const menu of menus())if(!menu.contains(event.target as Node))menu.open=false;};const escape=(event:KeyboardEvent)=>{if(event.key!=="Escape")return;const menu=menus().find(m=>m.contains(document.activeElement));if(!menu)return;event.preventDefault();event.stopPropagation();menu.open=false;menu.querySelector("summary")?.focus();};document.addEventListener("pointerdown",outside);document.addEventListener("focusin",outside);document.addEventListener("keydown",escape,true);return()=>{document.removeEventListener("pointerdown",outside);document.removeEventListener("focusin",outside);document.removeEventListener("keydown",escape,true);};},[]);


  // An open paper is shown whole, so your paper counts its Year 11 revision questions while it is open.
  const filters=useMemo(()=>({tier:route.tier,calculator:route.calculator,collection:route.collection,crossover:route.crossover,revision:route.paper?"include" as const:route.revision}),[route.tier,route.calculator,route.collection,route.crossover,route.revision,route.paper]);
  const topicsMode=route.bankView==="topics";
  useEffect(()=>{if(!active)setReviewOpen(false);},[active]);
  // Scheme units and objectives ("A7", "A7.03") are searched like topics once the question tags load (schemeSearch.ts);
  // they are fetched only when the search or the address looks like a scheme code.
  const [scheme,setScheme]=useState<{tags:TagFile;titles:Record<string,string>}|null>();
  const [schemeAsked,setSchemeAsked]=useState(false);
  const [pickerOpen,setPickerOpen]=useState(false),[pickerUsed,setPickerUsed]=useState(false),[pickerFailed,setPickerFailed]=useState(false);
  const windowOn=!route.paper&&!!route.units?.length;
  // The Paper builder works from scheme codes, so it (and any paper built from codes) needs the tags too.
  // School scheme codes are GCSE only.
  const wantScheme=gcse&&(schemeAsked||windowOn||topicsMode||draft.codes.length>0||mightBeSchemeCode(search)||mightBeSchemeCode(route.code));
  useEffect(()=>{if(!wantScheme||scheme!==undefined)return;let live=true;void Promise.all([loadQuestionTags(),loadSchoolScheme()]).then(([tags,school])=>{if(live)setScheme(tags?{tags,titles:Object.fromEntries((school?.units??[]).map(u=>[u.code,u.title]))}:null);});return()=>{live=false;};},[wantScheme,scheme]);
  useEffect(()=>{setScheme(previous=>previous===null?undefined:previous);},[reload,route.code]);
  // The picker never stays open on a hidden page (a modal would block every page) or on a paper.
  useEffect(()=>{if(!active||route.paper)setPickerOpen(false);},[active,route.paper]);
  // A picker asked for while the tags were loading opens when they arrive; if they fail it closes and says so.
  useEffect(()=>{if(scheme===null&&pickerOpen){setPickerOpen(false);setPickerFailed(true);}else if(scheme)setPickerFailed(false);},[scheme,pickerOpen]);
  const schemePending=gcse&&(windowOn||mightBeSchemeCode(route.code))&&scheme===undefined;
  // Typical grades come from Pearson's part rates, fetched beside the catalogue; the bank works without them.
  const [partRates,setPartRates]=useState<PartPerformanceData|null>();
  useEffect(()=>{if(!gcse)return;const controller=new AbortController();void loadPartPerformance(assetUrl("bank/performance-parts.json"),controller.signal).then(data=>{if(!controller.signal.aborted)setPartRates(previous=>data??previous??null);});return()=>controller.abort();},[reload,gcse]);
  const graded=useMemo(()=>catalogue&&partRates?withAos(withTypicalGrades(catalogue,partRates),partRates):catalogue,[catalogue,partRates]);
  // A grade range waits for the rates, like a scheme search waits for its tags; if they fail, the range is left out and the count says so.
  const gradeFilter=Boolean(route.gradeMin||route.gradeMax||route.ao), gradesPending=gradeFilter&&!partRates, gradesLoading=gradeFilter&&partRates===undefined;
  const gradeRoute=useMemo(()=>gradesPending?{...route,gradeMin:0,gradeMax:0,ao:0 as const}:route,[route,gradesPending]);
  // The viewer's catalogue: the catalogue with scheme codes added beside the Sparx codes.
  const schemed=useMemo(()=>graded&&scheme?withSchemeCodes(graded,scheme.tags,scheme.titles):graded,[graded,scheme]);
  // Terms and units: only the question parts on the chosen units (schemeSearch.ts withinUnits).
  const units=useMemo(()=>scheme?schemeUnits(scheme.tags,scheme.titles):[],[scheme]);
  const chosen=useMemo(()=>new Set((windowOn?route.units:undefined)?.filter(code=>units.some(u=>u.code===code))??[]),[windowOn,route.units,units]);
  const viewer=useMemo(()=>schemed&&scheme&&chosen.size?withinUnits(schemed,scheme.tags,units,chosen,route.anyTaught):schemed,[schemed,scheme,units,chosen,route.anyTaught]);
  const windowed=!!schemed&&viewer!==schemed;
  // The Paper builder's catalogue: scheme codes only, and with terms and units chosen only the parts on them match a code
  // (schemeSearch.ts schemePaperCatalogue). Until the scheme tags load (or if they fail) a paper holds only questions added by
  // hand: the plain catalogue's codes never match a scheme code.
  const paperCatalogue=useMemo(()=>schemed&&scheme?schemePaperCatalogue(schemed,scheme.tags,units,chosen,route.anyTaught,draft.codes):undefined,[schemed,scheme,units,chosen,route.anyTaught,draft.codes]);
  const paperBase=paperCatalogue??graded;
  const coverage=useMemo(()=>paperBase?catalogueCoverage(paperBase,filters):undefined,[paperBase,filters]);
  const overall=useMemo(()=>catalogue?catalogueCoverage(catalogue,{...emptyRoute,revision:"include"}):undefined,[catalogue]);
  const entries=useMemo(()=>coverage?draftEntries(coverage,draft):[],[coverage,draft]);
  // Questions taken off this paper by hand that would otherwise be on it.
  const removed=useMemo(()=>coverage&&draft.excluded.length?draftEntries(coverage,{...draft,excluded:[]}).length-entries.length:0,[coverage,draft,entries]);
  // Questions already in the paper that the hidden Year 11 revision papers now leave out.
  const revisionDropped=useMemo(()=>paperBase&&filters.revision==="hide"?draftEntries(catalogueCoverage(paperBase,{...filters,revision:"include"}),draft).length-entries.length:0,[paperBase,filters,draft,entries]);
  const included=useMemo(()=>new Set(entries.map(e=>e.key)),[entries]);
  // The order is remembered only from the whole paper: not while code-matched questions wait for the scheme tags.
  const paperComplete=!!paperCatalogue||!draft.codes.length;
  useEffect(()=>{if(paperComplete)dispatchDraft({type:"remember",keys:entries.map(e=>e.key)});},[entries,paperComplete]);
  const results=useMemo(()=>viewer&&!gradesLoading?filterQuestions(viewer,gradeRoute):[],[viewer,gradeRoute,gradesLoading]);
  const revisionHidden=useMemo(()=>viewer&&!gradesLoading&&gradeRoute.revision==="hide"?filterQuestions(viewer,{...gradeRoute,revision:"include"}).length-results.length:0,[viewer,gradeRoute,gradesLoading,results]);
  const outsideWindow=useMemo(()=>windowed&&schemed&&!gradesLoading?filterQuestions(schemed,gradeRoute).length-results.length:0,[windowed,schemed,gradeRoute,gradesLoading,results]);
  const windowLabel=unitSummary(units,chosen)+(route.anyTaught?" (all parts)":"");
  const unknownUnits=scheme?(route.units??[]).filter(code=>!units.some(u=>u.code===code)):[];
  const windowProblem=windowOn&&scheme===null?"The scheme tags could not load, so the chosen terms and units are not applied. Reload the page to try again.":unknownUnits.length?`${unknownUnits.join(", ")} ${unknownUnits.length===1?"is":"are"} not in the scheme, so left out.`:"";
  // The picker's live count: the same filters with a different choice of units.
  const countUnits=useCallback((next:ReadonlySet<string>,any:boolean)=>schemed&&scheme?filterQuestions(next.size?withinUnits(schemed,scheme.tags,units,next,any):schemed,{...gradeRoute,question:""}).length:0,[schemed,scheme,units,gradeRoute]);
  // "Terms and units" in the Question bank filters and the Paper builder: one control, one choice in the link.
  const unitsControl=<div className="qb-units-filter">Terms and units<button type="button" className="qb-button" onClick={()=>{setSchemeAsked(true);setPickerUsed(true);setPickerOpen(true);if(scheme===null)setScheme(undefined);}} aria-busy={pickerOpen&&(scheme===undefined||gradesLoading)}>{pickerOpen&&(scheme===undefined||gradesLoading)?"Loading terms and units…":windowOn?"Change terms and units":"Choose terms and units"}</button>{pickerFailed&&!pickerOpen&&<span role="alert">The scheme could not load. Check you are still signed in, then try again.</span>}{windowOn&&windowLabel&&<span>{windowLabel}</span>}</div>;
  const questionIndex=Math.max(0,results.findIndex(q=>q.id===route.question));
  const listed=results[questionIndex] as BankListQuestion|undefined;
  // Detail files hold no parts, so the parts (and their scheme codes) always come from the list question shown.
  const cached=listed?details[listed.id]:undefined;
  // Every part stays on the question (a part out of range can still be needed by one in range); which parts match comes from the list question.
  const question=useMemo(()=>cached&&listed&&cached.codes!==listed.codes?{...cached,codes:listed.codes,parts:cached.parts.map(p=>({...p,codes:listed.parts.find(l=>l.label===p.label)?.codes??p.codes}))}:cached,[cached,listed]);
  const following=results[questionIndex+1] as BankListQuestion|undefined;
  useEffect(()=>{if(!listed||topicsMode)return;let current=true;setDetailError("");loadDetails(following&&active?[listed,following]:[listed]).catch(error=>{if(current)setDetailError(error instanceof Error?error.message:"This question could not be loaded.");});return()=>{current=false;};},[listed,following,topicsMode,active,loadDetails,reload]);
  const showing=mode.id===question?.id?mode:QUESTION_ONLY;
  const on=showing.on;
  // The pane the footer, the keys and the image buttons act on: the one last switched on or last used.
  const role=on.includes(showing.active)?showing.active:on[0];
  // Shadow questions (docs/content/QUESTION-ENGINE.md): the engine family the bank links to one of this question's parts.
  const [shadowFile,setShadowFile]=useState<ShadowFile|null>(null);
  useEffect(()=>{if(!active||shadowFile)return;let current=true;void loadShadows().then(file=>{if(current&&file)setShadowFile(file);});return()=>{current=false;};},[active,shadowFile]);
  const [shadow,setShadow]=useState<{id:string;made:Shadow}|null>(null);
  const made=shadow&&question&&shadow.id===question.id?shadow.made:null;
  const topic=viewer?.topics.find(t=>t.code===route.code);
  const openPaper=useMemo(()=>route.paper&&catalogue?bankPapers(catalogue).find(p=>p.id===route.paper):undefined,[catalogue,route.paper]);
  // Opening a paper moves focus to its heading, so the keyboard and screen readers follow (the source button goes away).
  const goPaper=(paper:string,question="")=>{go({...emptyRoute,paper,question,view:0});requestAnimationFrame(()=>app.current?.querySelector<HTMLElement>(".qb-topic h1")?.focus());};
  const match=question&&listed?matchingParts(listed,route.code):undefined;
  const shadowLink=question?shadowFor(shadowFile,question.id,question.parts.map(p=>p.label),route.code&&match?match.labels:[]):null;
  // The latest request wins: a shadow that finishes loading after the teacher has moved on is dropped.
  const madeNow=useRef(false);madeNow.current=!!made;
  const shadowAsk=useRef(0),shownId=useRef("");shownId.current=question?.id??"";
  /** A new shadow question at a level (new numbers each time); the engine and card renderer load on first use. */
  const makeShadow=useCallback(async(level:number)=>{
    if(!question||!shadowLink)return;
    const ask=++shadowAsk.current,id=question.id;
    try{const {makeShadow:make}=await import("../../packages/resource-core/src/bank-shadow");if(ask!==shadowAsk.current||shownId.current!==id)return;const next=make(shadowLink.family,level);if(next){setShadow({id,made:next});setZooms(FIT);}else setNotice("No shadow question could be made at that level.");}
    catch{if(ask===shadowAsk.current)setNotice("The shadow question could not load. Check your connection and try again.");}
  },[question,shadowLink]);
  const served=useMemo(()=>question&&(route.code||windowed)&&match?servedParts(question,match.labels):undefined,[question,route.code,windowed,match]);
  // Only the matching parts, where a topic is open and the question is cut into parts (never for a mark scheme).
  const partsOn=!!served&&partsView;
  // Keyed on what it shows, not on `served`, which is rebuilt on every render.
  const planKey=question&&on.includes("worked-solution")&&question.workedSolution?`${question.id}|${question.revision}|${question.workedSolution.revision}|${partsOn&&served?served.cuts.map(c=>c.cut.id).join(","):"whole"}`:"";
  const planInputs=useRef({question,partMode:partsOn,served});planInputs.current={question,partMode:partsOn,served};
  const solutionPlan=useMemo(()=>{const {question:q,partMode:parts,served:s}=planInputs.current;return planKey&&q?workedPlan(q,parts?s:undefined):undefined;},[planKey]);
  const [worked,setWorked]=useState<{plan:unknown;shown?:WorkedShown;error?:string}>();
  const [workedRetry,setWorkedRetry]=useState(0);
  useEffect(()=>{
    if(!question||!solutionPlan)return;
    let current=true;setWorked({plan:solutionPlan});
    loadWorked(question,solutionPlan).then(shown=>{if(current){setWorked({plan:solutionPlan,shown});if(shown.issues.length)console.warn(`Worked solution ${question.id}:`,shown.issues);}},error=>{if(current)setWorked({plan:solutionPlan,error:error instanceof Error?error.message:"The worked solution could not load."});});
    return()=>{current=false;};
  },[question,solutionPlan,workedRetry]);
  const workedShown=worked?.plan===solutionPlan?worked:undefined;
  // Mark notes (on for teachers, off for a pupil copy) and how much working shows: all of it, step by step,
  // or the answers only. All of them only hide parts of the working, so nothing moves.
  const [workedMarks,setWorkedMarks]=useState(()=>{try{return localStorage.getItem("qb-worked-marks")!=="off";}catch{return true;}});
  const [workedView,setWorkedView]=useState<"full"|"steps"|"answer">("full");
  const stepMode=workedView==="steps",answerOnly=workedView==="answer";
  const [stepsShown,setStepsShown]=useState(0);
  const shownSteps=useMemo(()=>workedShown?.shown?.shownSteps??[],[workedShown]);
  useEffect(()=>{setStepsShown(0);},[planKey]);
  const upTo=stepMode?(stepsShown?shownSteps[stepsShown-1]:0):undefined;
  const answerSteps=useMemo(()=>workedShown?.shown?.answerSteps??[],[workedShown]);
  const only=answerOnly?answerSteps:undefined;
  const chooseMarks=(on:boolean)=>{setWorkedMarks(on);try{localStorage.setItem("qb-worked-marks",on?"on":"off");}catch{/* Kept for this visit only. */}};
  // One pane for each role; the ones that are on sit side by side.
  const moveNow=useRef<(direction:number)=>void>(()=>undefined);
  const swipe=useCallback((direction:1|-1)=>moveNow.current(direction),[]);
  const zoomSetters=useMemo(()=>{const set=(target:ViewRole)=>(value:number)=>setZooms(previous=>previous[target]===value?previous:{...previous,[target]:value});return{question:set("question"),scheme:set("scheme"),"worked-solution":set("worked-solution")};},[]);
  const paneOptions={question,served,partsView,fit,room,onSwipe:swipe,enabled:!!question&&!topicsMode,drawing:pen.drawing,layout:`${!!catalogue}|${display}|${listOpen}|${route.bankView}|${on.join()}`};
  const questionPane=usePane({...paneOptions,role:"question",shown:on.includes("question"),wanted:route.view,zoom:zooms.question,setZoom:zoomSetters.question});
  const schemePane=usePane({...paneOptions,role:"scheme",shown:on.includes("scheme"),wanted:showing.view.scheme,zoom:zooms.scheme,setZoom:zoomSetters.scheme});
  const workedPane=usePane({...paneOptions,role:"worked-solution",shown:on.includes("worked-solution"),worked:workedShown?.shown,wanted:showing.view["worked-solution"],zoom:zooms["worked-solution"],setZoom:zoomSetters["worked-solution"]});
  const panes={question:questionPane,scheme:schemePane,"worked-solution":workedPane};
  const forgetScheme=schemePane.forgetPlace,forgetWorked=workedPane.forgetPlace;
  const forget=useMemo(()=>({scheme:forgetScheme,"worked-solution":forgetWorked}),[forgetScheme,forgetWorked]);
  const many=on.length>1;
  const {partMode,views,viewIndex,view,two,visibleViews,zoom,panBy,zoomStep,zoomFit}=panes[role];
  // Ink on any pane that is on screen.
  // A shadow question's ink is its own (one layer per pane and question made), never the exam item's.
  const shadowKey=(shown:ViewRole)=>made&&question?`shadow|${question.id}|${made.family}|${made.level}|${made.seed}|${shown}`:"";
  const visibleKeys=on.flatMap(shown=>made?(shown==="scheme"?[]:[shadowKey(shown)]):panes[shown].visibleKeys);
  // A post-16 qualification lists every topic it has questions on, grouped by strand, before anything is typed.
  const suggestions=viewer?(gcse?(search.trim()?rankSuggestions(viewer.topics,mightBeSchemeCode(search)?normalizeSchemeCode(search):search):viewer.topics.filter(t=>viewer.pilotCodes?.includes(t.code))).slice(0,30):search.trim()?rankSuggestions(viewer.topics,search).slice(0,30):viewer.topics.filter(t=>(t.availableCount??0)>0)):[];
  const reason=viewer?(windowed&&!results.length&&outsideWindow?"window":emptyReason(viewer,gradeRoute)):null;
  const previous=!!listed&&(questionIndex>0||viewIndex>0);
  const next=!!listed&&(questionIndex<results.length-1||viewIndex+visibleViews.length<views.length);

  const move=useCallback((direction:number)=>{
    if(!listed)return;
    // A shadow question has no views of its own: the arrows go straight to the next or previous question.
    if(madeNow.current){const target=results[questionIndex+direction];if(target)go({...route,question:target.id,view:0});return;}
    const newView=viewIndex+direction*(two?2:1);
    if(question&&newView>=0&&newView<views.length){if(role!=="question")setMode({...showing,id:question.id,view:{...showing.view,[role]:newView}});else{const updated={...route,question:question.id,view:newView};history.pushState({},"",bankAddress(updated));window.dispatchEvent(new Event("maths-tools:route"));setRoute(updated);}}
    else{const target=results[questionIndex+direction];if(target)go({...route,question:target.id,view:direction<0?Math.max(0,(target.questionViewCount??1)-1):0});}
  },[listed,question,viewIndex,two,views.length,role,showing,route,results,questionIndex,go]);
  moveNow.current=move;
  const visibleKeysRef=useRef(visibleKeys);visibleKeysRef.current=visibleKeys;
  const isVisibleKey=(key:string)=>visibleKeys.includes(key);
  const isVisibleKeyRef=useRef((key:string)=>visibleKeysRef.current.includes(key));
  const viewHasInk=visibleKeys.some(key=>layerOf(ink,key).strokes.length>0);
  // Question and worked solution are one switch: at most one shows, because the worked solution already holds the question.
  // The mark scheme turns on and off beside whichever is showing. One pane always stays on, and an answer opens at fit.
  const toggle=useCallback((target:ViewRole)=>{
    if(!question||(target==="worked-solution"&&!question.workedSolution&&!made))return;
    const shown=on.includes(target),rest=on.filter(other=>other!==target);
    if(shown&&!rest.length&&target==="question")return;
    const kept=target==="scheme"?rest:rest.filter(other=>other==="scheme");
    const next:readonly ViewRole[]=shown?(rest.length?rest:QUESTION_ONLY.on):PANE_ORDER.filter(other=>other===target||kept.includes(other));
    setMode({id:question.id,on:next,active:!shown?target:next.includes(role)?role:next[0],view:shown||target==="question"?showing.view:{...showing.view,[target]:0}});
    if(!shown&&target!=="question"){zoomSetters[target](1);forget[target]();}
  },[question,on,role,showing,zoomSetters,forget,made]);
  // The pane a teacher last touched is the one the footer and the keys act on.
  const activate=useCallback((target:ViewRole)=>setMode(previous=>previous.id===question?.id&&previous.active!==target&&previous.on.includes(target)?{...previous,active:target}:previous),[question]);
  const reveal=useCallback(()=>toggle("scheme"),[toggle]);
  const leaveDisplay=useCallback(()=>{setDisplay(false);if(document.fullscreenElement)void document.exitFullscreen().catch(()=>undefined);},[]);
  useEffect(()=>{
    if(!active||topicsMode)return;
    const key=(e:KeyboardEvent)=>{
      // Escape puts the pen down first, so a second press is needed to leave Display.
      if(e.key==="Escape"){if(penNow.current.annotating){closePen();return;}leaveDisplay();return;}
      if((e.target as HTMLElement)?.closest("input,select,textarea,dialog,[contenteditable=true]")||reviewOpen)return;
      if(handlePenKey(e,isVisibleKeyRef.current))return;
      if((e.target as HTMLElement)?.closest(".qb-annotate-bar")&&e.key.startsWith("Arrow")&&!e.shiftKey)return;
      if(madeNow.current&&(e.shiftKey&&e.key.startsWith("Arrow")||["+","=","-","_","0"].includes(e.key)))return; // a shadow card stays at fit
      if(e.shiftKey&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&e.key.startsWith("Arrow")){
        // Shift + arrows pan a zoomed view; plain arrows still change question (presentation clickers).
        e.preventDefault();panBy(e.key==="ArrowLeft"?-.15:e.key==="ArrowRight"?.15:0,e.key==="ArrowUp"?-.15:e.key==="ArrowDown"?.15:0);return;
      }
      if(!e.ctrlKey&&!e.metaKey&&!e.altKey){
        if(e.key==="+"||e.key==="="){e.preventDefault();zoomStep(1);return;}
        if(e.key==="-"||e.key==="_"){e.preventDefault();zoomStep(-1);return;}
        if(e.key==="0"){e.preventDefault();zoomFit();return;}
      }
      if(["ArrowRight","PageDown"].includes(e.key)){e.preventDefault();move(1);}
      if(["ArrowLeft","PageUp"].includes(e.key)){e.preventDefault();move(-1);}
      if(e.key.toLowerCase()==="m"){e.preventDefault();reveal();}
    };
    const fullscreen=()=>{if(!document.fullscreenElement)setDisplay(false);};
    window.addEventListener("keydown",key);document.addEventListener("fullscreenchange",fullscreen);
    return()=>{window.removeEventListener("keydown",key);document.removeEventListener("fullscreenchange",fullscreen);};
  },[active,topicsMode,move,reveal,leaveDisplay,reviewOpen,panBy,zoomStep,zoomFit,handlePenKey,closePen,penNow]);
  useEffect(()=>{const q=!topicsMode&&active&&following?details[following.id]:undefined;if(q)void preloadQuestion(q).catch(()=>undefined);},[following,details,topicsMode,active]);

  const actions=useRef({catalogue,route,listed,role,on,viewIndex,go});actions.current={catalogue,route,listed,role,on,viewIndex,go};
  useEffect(()=>{
    if(!active)return;
    const context=(document as Document&{modelContext?:WebContext}).modelContext;if(!context?.registerTool)return;
    const lifecycle=new AbortController();
    const register=(tool:Parameters<WebContext["registerTool"]>[0])=>{try{void Promise.resolve(context.registerTool(tool,{signal:lifecycle.signal})).catch(()=>undefined);}catch{/* Optional browser capability. */}};
    register({name:"question_bank_read_state",description:"Read the visible topic, question and view, and which of the question, its mark scheme and its authored worked solution are showing (role is the one last used).",inputSchema:{type:"object",properties:{},additionalProperties:false},annotations:{readOnlyHint:true},execute:()=>{const a=actions.current;return{code:a.route.code,question:a.listed?.id,role:a.role,showing:a.on,view:a.viewIndex+1,version:a.catalogue?.version};}});
    register({name:"question_bank_open_topic",description:"Open a current Sparx topic in the visible viewer, hide its answers and reset the view.",inputSchema:{type:"object",properties:{code:{type:"string"}},required:["code"],additionalProperties:false},annotations:{readOnlyHint:false},execute:(input)=>{const a=actions.current;const raw=(input as{code?:unknown})?.code;if(typeof raw!=="string")throw new Error("A Sparx code is required.");const code=a.catalogue?.aliases[normalizeCode(raw)]||normalizeCode(raw);if(!a.catalogue?.topics.some(t=>t.code===code))throw new Error("Unknown Sparx code.");flushSync(()=>a.go({...emptyRoute,code}));return{code,questions:filterQuestions(a.catalogue,{...emptyRoute,code}).length};}});
    return()=>lifecycle.abort();
  },[active]);

  function findTopic(){if(!search.trim()){go({...route,paper:undefined,code:"",question:"",view:0});return;}const code=normalizeSchemeCode(search),alias=catalogue?.aliases[code]||code;const exact=viewer?.topics.find(t=>t.code===alias)||viewer?.topics.find(t=>t.title.toLowerCase()===search.trim().toLowerCase());const candidate=exact?.code||(gcse&&(/^U\d+$/.test(alias)||SCHEME_CODE.test(alias)&&!scheme)?alias:suggestions[0]?.code);if(candidate)go({...route,paper:undefined,code:candidate,question:"",view:0});else setNotice(gcse?"Choose a topic from the list, or enter a scheme code such as A7, a Sparx code or a paper such as Nov 2023 2H.":"Choose a topic from the list, or enter a topic code such as P7.3 or a paper such as June 2023 A level Paper 3.");}
  function isSelected(id:string){const q=catalogue?.questions.find(q=>q.id===id);return !!q&&included.has(questionIdentity(q));}
  function selectQuestion(id:string,checked:boolean){const q=catalogue?.questions.find(q=>q.id===id);if(q)dispatchDraft({type:"question",question:q,checked});}
  // Adds a whole paper to your paper. Choosing a Year 11 revision paper by name includes those papers.
  function startFromPaper(id:string){if(!catalogue)return;const questions=paperQuestions(catalogue,id);dispatchDraft({type:"paper",questions,visible:entries.map(e=>e.key)});
    // Filters that would hide part of the paper are cleared, and the notice says so.
    const next={...route,tier:"all" as const,calculator:"all" as const,collection:"all" as const,crossover:"all" as const,gradeMin:0,gradeMax:0,ao:0 as const,revision:questions.some(q=>q.revisionUse)?"include" as const:route.revision};
    const changed=(["tier","calculator","collection","crossover","gradeMin","gradeMax","ao","revision"] as const).some(k=>next[k]!==route[k]);
    if(changed)go(next);
    setNotice(`${paperName(bankPapers(catalogue).find(p=>p.id===id)!)} added to your paper.${changed?" Filters were cleared so the whole paper shows.":""}`);}
  function startExport(){const adding=!hasDraftIntent(draft);if(adding)dispatchDraft(route.paper?{type:"paper",questions:results,visible:[]}:{type:"add",questions:results});setReviewNote(adding&&windowed?`Exports print whole questions, so parts outside your chosen units are included. Remove any question you do not want.`:"");setReviewOpen(true);}
  async function imageExport(copy:boolean){if(!question||!view)return;setImageBusy(true);try{const source=sourceLabel(current,question.tier);const pending=role==="worked-solution"&&solutionPlan?workedImageBlob(question,wholeImage?workedPlan(question,undefined):solutionPlan,{marks:workedMarks,upTo:wholeImage?undefined:upTo,answerOnly},`${question.source} · Worked solution${!wholeImage&&partMode&&served?` · ${served.title}`:""}${!wholeImage&&stepMode?` · step ${stepsShown} of ${shownSteps.length}`:""}${answerOnly?" · answers only":""}${workedMarks?"":" · pupil copy"}`,source):partMode&&!wholeImage?stackImage(view.items,`${question.source} · ${view.label}`,"left",source):questionImage(question,role,view.items[0].view,wholeImage,source);if(copy&&navigator.clipboard?.write&&typeof ClipboardItem!=="undefined"){try{await navigator.clipboard.write([new ClipboardItem({"image/png":pending})]);setNotice("Image copied. Paste it into Word or PowerPoint.");return;}catch{/* Download fallback. */}}downloadBlob(await pending,`${question.id}-${role}-${wholeImage?"whole":partMode&&served?`part-${served.parts.join("-")}`:viewIndex+1}.png`);setNotice(copy?"Clipboard access was unavailable. The image was downloaded instead.":"Image downloaded with its source reference.");}catch(error){setNotice(error instanceof Error?error.message:"The image could not be exported.");}finally{setImageBusy(false);}}
  const countText=`${formatCount(results.length)} ${results.length===1?"question":"questions"}${gradesPending&&partRates===null?" (typical grades and AOs could not load)":""}`;
  const rangeText=view?`${many?`${paneName(role)} · `:""}View ${viewIndex+1}${two?`–${viewIndex+2}`:""} of ${views.length}`:"";
  const displayNotes=display?[...(question?.sourceErrata||[]).map(item=>item.note),...(on.includes("scheme")&&question?.schemeSourceNote?[question.schemeSourceNote]:[])]:[];
  // The line under the source names the question's view while the question is on screen.
  const infoPane=on.includes("question")?questionPane:panes[role];

  const annotateButton=<button className="qb-button qb-annotate-toggle" aria-pressed={pen.annotating} title="Annotate on screen · P" onClick={pen.toggle}><Pencil size={16}/>Annotate{viewHasInk&&<span className="qb-ink-dot" aria-label="(this view has annotations)"/>}</button>;
  const paneButton=(target:ViewRole,extra?:ReactNode)=>{const {name,Icon}=PANES.find(pane=>pane.role===target)!;
    return <button className="qb-button qb-switch" aria-pressed={on.includes(target)} disabled={target==="worked-solution"&&!question?.workedSolution&&!made} title={target==="scheme"?"Mark scheme · M":undefined} onClick={()=>toggle(target)}>{extra}<Icon size={16}/>{name}</button>;};
  // A joined two-part switch for the question or its worked solution, then a separate on/off toggle for the mark scheme.
  // Shadow question first (which question), then how it shows, then the mark scheme: the same order in Display. Its
  // level and new-numbers controls keep their place while hidden, so switching it on moves nothing (Tim, 10 Dec 2026).
  const shadowLevel=made?.level??shadowLink?.level??1, shadowLevels=made?.levels.length??0;
  const shadowControls=question&&shadowLink&&<div className="qb-switches" role="group" aria-label="Shadow question">
      <button className="qb-button qb-switch" aria-pressed={!!made} title="A MathsDock question like this one, with new numbers" onClick={()=>{if(made){setShadow(null);if(on.includes("worked-solution")&&!question.workedSolution)setMode({...showing,id:question.id,on:on.includes("scheme")?["question","scheme"]:QUESTION_ONLY.on,active:"question"});}else void makeShadow(shadowLink.level);}}><span className="qb-toggle-track" aria-hidden="true"/>Shadow question</button>
      <span style={{display:"inline-flex",gap:8,visibility:made?"visible":"hidden"}} aria-hidden={!made}>
        <span className="qb-segment" role="group" aria-label="Level"><button className="qb-button" aria-label="Easier" title="Easier" disabled={!made||shadowLevel<=1} onClick={()=>void makeShadow(shadowLevel-1)}><ChevronLeft size={16}/></button><span className="qb-button" style={{pointerEvents:"none"}} aria-live="polite" title={made?.levels.find(l=>l.level===shadowLevel)?.name}>Level {shadowLevel}</span><button className="qb-button" aria-label="Harder" title="Harder" disabled={!made||shadowLevel>=shadowLevels} onClick={()=>void makeShadow(shadowLevel+1)}><ChevronRight size={16}/></button></span>
        <button className="qb-button" aria-label="New numbers" title="New numbers" disabled={!made} onClick={()=>void makeShadow(shadowLevel)}><Dices size={18}/></button>
      </span>
    </div>;
  const answerControls=question&&<>
    {shadowControls}
    <div className="qb-switches">
      <div className="qb-solution-action">
        <div className="qb-segment" role="group" aria-label="Question or worked solution">{paneButton("question")}{paneButton("worked-solution")}</div>
        {!question.workedSolution&&!made&&<small>Worked solution: <span>Not available yet</span></small>}
      </div>
      {paneButton("scheme",<span className="qb-toggle-track" aria-hidden="true"/>)}
    </div>
  </>;
  // Mark notes and step by step sit on the worked solution's own pane, so using them never moves the page.
  const workedOptions=!made&&workedShown?.shown&&<div className="qb-worked-options" role="group" aria-label="Worked solution options">
      <label><input type="checkbox" checked={workedMarks} onChange={e=>chooseMarks(e.target.checked)}/> Mark notes</label>
      <div className="qb-segment" role="group" aria-label="How much working to show">{([["full","Full working"],["steps","Step by step"],["answer","Answer only"]] as const).map(([value,name])=><button key={value} className="qb-button qb-switch" aria-pressed={workedView===value} onClick={()=>{setWorkedView(value);setStepsShown(0);}}>{name}</button>)}</div>
      {/* Kept in place, hidden, outside step by step, so changing the view never rewraps the header. */}
      <span style={stepMode?{display:"contents"}:{display:"contents",visibility:"hidden"}}><button className="qb-button" aria-label="Previous step" aria-disabled={stepsShown<=0} onClick={()=>setStepsShown(n=>Math.max(0,n-1))}><ArrowLeft size={16}/></button>
        <span className="qb-step-count" aria-live="polite">Step {stepsShown} of {shownSteps.length}</span>
        <button className="qb-button" aria-label="Next step" aria-disabled={stepsShown>=shownSteps.length} onClick={()=>setStepsShown(n=>Math.min(shownSteps.length,n+1))}><ArrowRight size={16}/></button></span>
    </div>;
  const tint=overlayColour(overlay);
  /** One pane: its name when it has neighbours or options, its stage, and its overview map while zoomed in. */
  const renderPane=(shown:ViewRole)=>{
    const pane=panes[shown],{Icon,name}=PANES.find(item=>item.role===shown)!;
    return <div key={shown} role="group" aria-label={name} className={`qb-pane${many&&shown===role?" qb-pane-active":""}`} tabIndex={many?0:undefined} onPointerDownCapture={()=>activate(shown)} onFocusCapture={()=>activate(shown)} onWheelCapture={event=>{if(event.ctrlKey||event.metaKey)activate(shown);}}>
      {(many||shown==="worked-solution")&&<div className="qb-pane-header"><Icon size={16}/><span>{name}</span>{!made&&pane.views.length>1&&<small>View {pane.viewIndex+1}{pane.two?`–${pane.viewIndex+2}`:""} of {pane.views.length}</small>}{shown==="worked-solution"&&workedOptions}</div>}
      <div ref={pane.stage} data-scale={pane.scale} style={{backgroundColor:tint,cursor:pen.cursor(pane.scale)}} className={`qb-stage${shown==="scheme"?" qb-scheme-stage":""}${question&&pane.pannable&&!made?" qb-pannable":""}`}>
        {made&&question?(shown==="scheme"?<ShadowAnswer answer={made.answer}/>:<ShadowView key={shadowKey(shown)} picture={shown==="question"?made.question:made.answers} strokes={layerOf(ink,shadowKey(shown)).strokes} active={pen.annotating} settings={pen.settings} onCommit={strokes=>pen.commit(shadowKey(shown),strokes)}/>):loadError?(staffOnly?<div className="qb-empty" role="alert"><h2>For school staff only</h2><p>{loadError}</p><button className="qb-button" onClick={()=>chooseQualification(GCSE)}>Show GCSE questions</button></div>:<div className="qb-empty" role="alert"><h2>Could not load the question bank</h2><p>{loadError} Check your connection and try again.</p><button className="qb-button" onClick={()=>setReload(v=>v+1)}>Try again</button>{!gcse&&<button className="qb-button" onClick={()=>chooseQualification(GCSE)}>Show GCSE questions</button>}</div>):!catalogue||schemePending||gradesLoading?<p role="status">Loading questions…</p>:listed&&!question?(detailError?<div className="qb-empty" role="alert"><h2>Could not load this question</h2><p>{detailError}</p><button className="qb-button" onClick={()=>setReload(v=>v+1)}>Try again</button></div>:<p role="status">Loading question…</p>):question?<div className="qb-view-group" style={{minWidth:pane.visibleViews.reduce((n,v)=>n+v.width*pane.scale,0)+(pane.two?16:0),minHeight:pane.visibleViews.length?Math.max(...pane.visibleViews.map(v=>v.height*pane.scale)):0}}>{shown==="worked-solution"&&!workedShown?.shown&&(workedShown?.error?<div className="qb-empty" role="alert"><h2>Could not load the worked solution</h2><p>{workedShown.error}</p><button className="qb-button" onClick={()=>setWorkedRetry(v=>v+1)}>Try again</button></div>:<p role="status">Loading worked solution…</p>)}{pane.visibleViews.map(v=><div className="qb-view-stack" style={{gap:STACK_GAP*pane.scale}} key={v.items.map(i=>`${i.pdf}|${i.view.page}`).join("+")}>{v.items.map(item=>item.worked?<WorkedSurface key={`${question.id}|${question.revision}|${question.workedSolution?.revision||""}|${item.pdf}|${item.view.page}|${item.view.id}`} pdf={item.pdf} view={item.view} overlay={item.overlay} scale={pane.scale} retryKey={reload} colour={overlay} marks={workedMarks} upTo={upTo} only={only} annotation={{strokes:layerOf(ink,pane.inkKey(item)).strokes,active:pen.annotating,settings:pen.settings,onCommit:strokes=>pen.commit(pane.inkKey(item),strokes)}}/>:<PdfView key={`${question.id}|${question.revision}|${shown}|${item.pdf}|${item.view.page}`} path={item.pdf} label={pane.resource!.label} view={item.view} scale={pane.scale} retryKey={reload} overlay={overlay} annotation={{strokes:layerOf(ink,pane.inkKey(item)).strokes,active:pen.annotating,settings:pen.settings,onCommit:strokes=>pen.commit(pane.inkKey(item),strokes)}}/>)}</div>)}</div>:<div className="qb-empty"><BookOpen size={32}/><h2>{reason==="window"?"No questions on these units":reason==="unknown"?(SCHEME_CODE.test(route.code)?scheme===null?"The scheme tags could not load":"No question is tagged with that scheme code":"That Sparx code was not found"):reason==="unknown-paper"?"That paper was not found":reason==="filtered"?"No questions match these filters":reason==="revision"?"Only Year 11 revision papers have this topic":reason==="no-bank-match"?"No matching question in the bank":"This topic is not yet available"}</h2><p>{reason==="window"?`${windowLabel}: none of the ${formatCount(outsideWindow)} matching question${outsideWindow===1?"":"s"} fits. Choose more terms or units in Filters, or clear them.`:reason==="no-bank-match"?`${route.code} is a valid current topic. The agreed bank contains no mapped question for it.`:reason==="not-in-pilot"?`${formatCount(topic?.bankCount||0)} questions are mapped in the full bank. None is available for this topic yet; ${formatCount(catalogue.questions.length)} reviewed questions are available overall.`:reason==="filtered"?"Clear the filters to see the available questions for this topic.":reason==="revision"?"Its questions come from papers kept for the Year 11 revision programme, which are hidden. Include them only if pupils will not meet these questions later.":reason==="unknown-paper"?"The link names a paper that is not in the question bank. Search by Sparx code or topic instead.":SCHEME_CODE.test(route.code)&&scheme===null?"Check you are still signed in, then reload the page.":"Search by scheme code (such as A7 or A7.03), current Sparx code or topic title."}</p><button className="qb-button" onClick={()=>{if(reason==="filtered")go({...route,tier:"all",calculator:"all",collection:"all",crossover:"all",gradeMin:0,gradeMax:0,ao:0 as const,revision:"hide",units:undefined,anyTaught:undefined});else if(reason==="window")go({...route,units:undefined,anyTaught:undefined,question:"",view:0});else if(reason==="revision")go({...route,revision:"include",question:"",view:0});else{searchInput.current?.focus();searchInput.current?.select();}}}>{reason==="window"?"Clear terms and units":reason==="filtered"?"Clear filters":reason==="revision"?"Include Year 11 revision papers":"Search another topic"}</button></div>}
      </div>
      {question&&<ZoomOverview stage={pane.stage} active={!made&&pane.pannable&&pane.zoom>1.001} redrawKey={`${question.id}|${shown}|${pane.viewIndex}|${pane.scale}|${overlay}|${pane.partMode}`}/>}
    </div>;
  };

  // The Paper builder shows it as a panel with a picture of each question; the Question bank as a bar.
  const yourPaper=(panel=false)=><PaperSummary draft={draft} entries={entries} revisionHidden={revisionDropped} onIncludeRevision={()=>go({...route,revision:"include"})} onUntick={code=>dispatchDraft({type:"code",code,checked:false})} onClear={()=>dispatchDraft({type:"clear"})} onReview={()=>{setReviewNote("");setReviewOpen(true);}} panel={panel?{loadDetails:loadViews,removed,onRemove:key=>dispatchDraft({type:"exclude",key}),onRestore:()=>dispatchDraft({type:"restore"})}:undefined}/>;
  return <div ref={app} className={`qb-app${topicsMode?" qb-topics-mode":""}${display?" qb-display":""}`}>
    <main className="qb-main" id={active ? "main-content" : undefined} tabIndex={-1}>
      {!topicsMode&&<><div className="qb-toolbar">
        <div className="qb-topic">
          {route.code&&<span className="qb-code">{route.code}</span>}{route.paper&&<span className="qb-code">Paper</span>}
          <div><h1 tabIndex={-1}>{openPaper?paperName(openPaper):route.paper?"Find a paper":topic?.title||(route.code?"Find a topic":catalogue?.publication?.heading||"Reviewed practice questions")}</h1><span className="qb-scope">{openPaper?`${paperLevel(openPaper)} · ${openPaper.calculator?"Calculator":"Non-calculator"} · ${formatCount(openPaper.questions)} questions · ${formatCount(openPaper.marks)} marks${openPaper.revisionUse?` · Year 11 revision: ${openPaper.revisionUse}`:""}`:topic?`${formatCount(topic.bankCount)} matched in full bank · ${formatCount(topic.availableCount??topic.pilotCount??0)} ${catalogue?.publication?"available":"in this pilot"}${revisionHidden?` · ${formatCount(revisionHidden)} Year 11 revision hidden`:""}`:catalogue?.publication?.description||(catalogue?`${formatCount(catalogue.questions.length)} reviewed questions`:"")}</span>{windowProblem&&<span className="qb-scope qb-window-note" role="status">Filters: {windowProblem}</span>}{windowed&&<span className="qb-scope qb-window-note">{windowLabel}: {formatCount(results.length)} question{results.length===1?"":"s"} in range{outsideWindow?` · ${formatCount(outsideWindow)} outside it`:""}</span>}</div>
        </div>
        <div className="qb-toolbar-actions">
          {gcse&&<div className="qb-performance-toggle-wrap"><label className="qb-performance-toggle"><input type="checkbox" aria-describedby="qb-performance-hint" checked={showPerformance} onChange={e=>setShowPerformance(e.target.checked)}/> Show national average score</label><small id="qb-performance-hint">Pearson exam results where they exist; mock samples and estimates are labelled</small></div>}
          <button className="qb-button" aria-expanded={listOpen} onClick={()=>setListOpen(!listOpen)}><List size={18}/>{countText}</button>
          {!route.paper&&!gcse&&<details className="qb-filters"><summary><SlidersHorizontal size={16}/> Filters{route.tier!=="all"?" · active":""}</summary><div><label>Level <select value={route.tier} onChange={e=>go({...route,tier:e.target.value as BankRoute["tier"],question:"",view:0})}><option value="all">AS and A level</option><option value="AS">AS</option><option value="A">A level</option></select></label><button className="qb-text-button" onClick={()=>go({...route,tier:"all",question:"",view:0})}>Clear filters</button></div></details>}
          {!route.paper&&gcse&&<details className="qb-filters"><summary><SlidersHorizontal size={16}/> Filters{route.tier!=="all"||route.calculator!=="all"||route.collection!=="all"||route.crossover!=="all"||gradeFilter||route.revision!=="hide"||windowOn?" · active":""}</summary><div><label>Tier <select value={route.tier} onChange={e=>go({...route,tier:e.target.value as BankRoute["tier"],question:"",view:0})}><option value="all">Both tiers</option><option value="F">Foundation</option><option value="H">Higher</option></select></label><label>Calculator <select value={route.calculator} onChange={e=>go({...route,calculator:e.target.value as BankRoute["calculator"],question:"",view:0})}><option value="all">Either</option><option value="yes">Calculator</option><option value="no">Non-calculator</option></select></label><label>Collection <select value={route.collection} onChange={e=>go({...route,collection:e.target.value as BankRoute["collection"],question:"",view:0})}><option value="all">All sources</option><option value="past">Past papers</option><option value="mock">Mock papers</option><option value="practice">Practice tests</option><option value="ks2">KS2 tests</option><option value="elc">ELC</option></select></label><label>Crossover <select value={route.crossover} onChange={e=>go({...route,crossover:e.target.value as BankRoute["crossover"],question:"",view:0})}><option value="all">All questions</option><option value="only">On both tiers only</option></select></label><fieldset className="qb-grade-range"><legend>Typical grade</legend><label>From <select value={route.gradeMin} onChange={e=>{const min=Number(e.target.value);go({...route,gradeMin:min,gradeMax:route.gradeMax&&min>route.gradeMax?min:route.gradeMax,question:"",view:0});}}><option value={0}>Any</option>{GRADES.map(g=><option key={g} value={g}>{g}</option>)}</select></label><label>to <select value={route.gradeMax} onChange={e=>{const max=Number(e.target.value);go({...route,gradeMax:max,gradeMin:max&&route.gradeMin>max?max:route.gradeMin,question:"",view:0});}}><option value={0}>Any</option>{GRADES.map(g=><option key={g} value={g}>{g}</option>)}</select></label><small>Lowest grade at which students got half the marks. Hides questions with no results by grade.</small></fieldset><label>Assessment objective <select value={route.ao||0} title="From Pearson; mock, practice, KS2 and ELC questions have none" onChange={e=>go({...route,ao:Number(e.target.value) as BankRoute["ao"],question:"",view:0})}><option value={0}>Any</option>{AOS.map(a=><option key={a} value={a}>AO{a} {AO_SHORT[a]}</option>)}</select></label><label>Year 11 revision papers <select value={route.revision} onChange={e=>go({...route,revision:e.target.value as BankRoute["revision"],question:"",view:0})}><option value="hide">Hidden</option><option value="include">Included</option></select></label>{unitsControl}<button className="qb-text-button" onClick={()=>go({...route,tier:"all",calculator:"all",collection:"all",crossover:"all",gradeMin:0,gradeMax:0,ao:0 as const,revision:"hide",units:undefined,anyTaught:undefined,question:"",view:0})}>Clear filters</button></div></details>}
          <button className="qb-button" disabled={hasDraftIntent(draft)?!entries.length:!results.length} onClick={startExport}><FileDown size={18}/>{hasDraftIntent(draft)?`Review paper (${formatCount(entries.length)})`:route.paper?"Export this paper":"Export matching questions"}</button>
          <button className="qb-button qb-present" disabled={!question} onClick={()=>{setDisplay(true);(document.activeElement as HTMLElement)?.blur();}}><MonitorPlay size={18}/> Present</button>
        </div>
      </div>
<div className="qb-page-search">
      {!guest&&(qualifications.length>1||!gcse)&&<label className="qb-qualification">Qualification <select value={current.id} onChange={e=>chooseQualification(e.target.value)}>{(qualifications.some(q=>q.id===current.id)?qualifications:[...qualifications,current]).map(q=><option key={q.id} value={q.id}>{q.label}</option>)}</select></label>}
      <BankSearch catalogue={catalogue} grouped={!gcse} placeholder={gcse?undefined:"Topic code such as P7.3, topic or paper"} value={search} onChange={setSearch} topics={suggestions} input={searchInput} onTopic={code=>go({...route,paper:undefined,code,question:"",view:0})} onPaper={id=>id===route.paper?app.current?.querySelector<HTMLElement>(".qb-topic h1")?.focus():goPaper(id)} onFind={findTopic}/>
      <span className="qb-pilot">{catalogue?.publication?.label||"Question bank"}</span>
      </div>
            </>}
      {notice&&<div className="qb-notice" role="status">{notice}<button aria-label="Dismiss message" onClick={()=>setNotice("")}><X size={16}/></button></div>}
      <div hidden={!topicsMode} className="qb-topics-host">{topicsMode&&<div className="page-heading"><div><h1 tabIndex={-1}>Paper builder</h1><p>Tick scheme units or objectives, review your questions and download a paper with its mark scheme.</p></div><PaperPicker catalogue={catalogue} label="Start from a paper" action="Add paper" onOpen={startFromPaper}/></div>}<div className="qb-paper-columns">{paperCatalogue&&coverage&&overall?<TopicPaperBuilder catalogue={paperCatalogue} units={unitsControl} coverage={coverage} overall={overall} filters={filters} draft={draft} entries={entries} onCode={(code,checked)=>dispatchDraft({type:"code",code,checked})} onFilters={next=>go({...route,...next,question:"",view:0})} onBrowse={code=>go({...route,paper:undefined,bankView:"questions",code,question:"",view:0})}/>:loadError?<p role="alert">{loadError} <button className="qb-button" onClick={()=>setReload(v=>v+1)}>Try again</button></p>:catalogue&&scheme===null?<p role="alert">The school scheme could not load. Check you are still signed in. <button className="qb-button" onClick={()=>setScheme(undefined)}>Try again</button></p>:<p role="status">Loading the scheme…</p>}{topicsMode&&yourPaper(true)}</div></div>{!topicsMode&&<div className={`qb-workspace${listOpen?" qb-with-list":""}`}>
        {listOpen&&<aside className="qb-results" aria-label="Matching questions"><div className="qb-results-heading"><strong>{countText}</strong><button className="qb-text-button" onClick={()=>{dispatchDraft(route.paper?{type:"paper",questions:results,visible:entries.map(e=>e.key)}:{type:"add",questions:results});if(windowed&&!route.paper)setNotice(`Your paper prints whole questions, so parts outside your chosen units are included. Remove any question you do not want in the review.`);}}>{route.paper?"Add whole paper":"Add all matching questions"}</button><button className="qb-text-button" onClick={()=>dispatchDraft({type:"clear"})}>Clear paper</button></div>{results.map((q,i)=><div key={q.id} className={`qb-result${listed?.id===q.id?" active":""}`}><input type="checkbox" aria-label={`Select ${q.source}`} checked={isSelected(q.id)} onChange={e=>selectQuestion(q.id,e.target.checked)}/><button onClick={()=>go({...route,question:q.id,view:0})}><b>{i+1}. {q.source}</b><span>{q.description}</span><span className="qb-chips"><TypicalGradeBadge question={q}/><AoBadge question={q}/></span>{showPerformance&&<PerformanceBadge question={q} catalogue={catalogue} tier={route.tier}/>}<small>{q.marks} mark{q.marks===1?"":"s"} · {levelLabel(q)}</small>{q.revisionUse&&<small className="qb-revision-tag">Year 11 revision: {q.revisionUse}</small>}</button></div>)}</aside>}
        <section className="qb-question-card" aria-label="Question viewer">
          <div className="qb-source">
            <div className="qb-source-copy"><div className="qb-source-heading">{question&&!route.paper?<button className="qb-text-button qb-source-link" title="Open this paper in paper order" onClick={()=>goPaper(question.paperId,question.id)}><strong>{question.source}</strong></button>:<strong>{question?.source||"Topic results"}</strong>}{question&&<span>{levelLabel(question)} · {question.calculator?"Calculator":"Non-calculator"} · {question.marks} mark{question.marks===1?"":"s"}</span>}{question?.revisionUse&&<span className="qb-revision-tag">Year 11 revision: {question.revisionUse}</span>}</div>
              {question&&<div className="qb-view-info"><span>{infoPane.role!=="question"?infoPane.resource?.label:infoPane.view?.label}{infoPane.view?.repeatedContext?" · Context repeated":""}</span>{question.parts.some(p=>p.largeDataSet)&&<span>Uses the large data set{question.parts.length>1?` (part${question.parts.filter(p=>p.largeDataSet).length===1?"":"s"} ${question.parts.filter(p=>p.largeDataSet).map(p=>p.label).join(", ")})`:""}</span>}{(route.code||windowed)&&match&&<span>Matched parts: {match.labels.join(", ")} · {match.marks} of {question.marks} mark{question.marks===1?"":"s"}</span>}{served&&on.some(shown=>shown!=="scheme")&&<span className="qb-parts-view">{partsOn?<>{served.cuts.some(c=>c.role==="context")?"Shown under its stem. ":""}{addedNote(served)} {served.marks} mark{served.marks===1?"":"s"}. </>:null}<button className="qb-text-button" aria-pressed={!partsOn} onClick={()=>setPartsView(!partsView)}>{partsOn?"Show whole question":`Show only ${served.title.toLowerCase()}`}</button></span>}</div>}
              {question?.sourceErrata?.map((erratum,i)=><p className="qb-erratum" key={i}>{erratum.note}</p>)}
              {question?.contextQuestions?.length?<p className="qb-small">Uses {question.contextQuestions.map(id=>`question ${catalogue?.questions.find(q=>q.id===id)?.number??id}`).join(" and ")} of this paper as context.</p>:null}
              {on.includes("scheme")&&question?.schemeSourceNote&&<p className="qb-erratum">{question.schemeSourceNote}</p>}
            </div>
            {question&&<div className="qb-source-actions">
              {partRates&&<TypicalGradeBadge question={viewer?.questions.find(q=>q.id===question.id)??question} variant="box"/>}{showPerformance&&<PerformanceBadge question={question} catalogue={catalogue} tier={route.tier} variant="box"/>}
              <button className="qb-text-button" onClick={()=>selectQuestion(question.id,!isSelected(question.id))}>{isSelected(question.id)?<Check size={16}/>:<Plus size={16}/>} {isSelected(question.id)?"Selected":"Select question"}</button>
              {answerControls}
              <details className="qb-more"><summary aria-label="Question options" title="Question options"><MoreHorizontal size={20}/></summary><div className="qb-more-menu">
                <a href={assetUrl(question.printPdf)} target="_blank" rel="noreferrer">Source question PDF</a>
                <button onClick={async()=>{try{await navigator.clipboard.writeText(`${location.origin}${bankAddress({...route,question:question.id,view:on.includes("question")?questionPane.viewIndex:route.view})}`);setNotice("Question link copied.");}catch{setNotice("Copy the question link from your browser address bar.");}}}>Copy link</button>
                <button onClick={e=>{e.currentTarget.closest("details")?.removeAttribute("open");setReport({question:question.id,source:question.source,showing:`${on.map(paneName).join(", ")} · view ${viewIndex+1}`,code:route.code,version:catalogue?.version??"",link:`${location.origin}${bankAddress({...route,question:question.id,view:on.includes("question")?questionPane.viewIndex:route.view})}`});}}>Report a problem</button>
                {question.equivalentSource&&<p>Also appears as {question.equivalentSource}.</p>}
                <p>← / → or Page Up / Down: navigate<br/>M: mark scheme · Escape: exit Present<br/>+ / −: zoom · 0: fit · Shift + arrows: pan<br/>Ctrl + wheel or pinch to zoom, drag to pan.<br/>Double-click or double-tap: zoom in or fit.<br/>Swipe to navigate at fit on a touch screen.</p>
              </div></details>
            </div>}
          </div>
          {display&&<div className="qb-display-actions"><div className="qb-display-views" role="group" aria-label="Answer views"><span>{on.map(paneName).join(" · ")}</span>{answerControls}</div><button className="qb-exit-display qb-button" onClick={leaveDisplay}><X size={18}/> Exit Present <kbd>Esc</kbd></button></div>}
          {question?.scaleSensitive&&<p className="qb-scale-note">Scale drawing: print the PDF at Actual size / 100%.</p>}
          {displayNotes.length>0&&<div className="qb-display-notes" role="note" aria-label="Source notes">{displayNotes.map((note,i)=><p className="qb-erratum" key={i}>{note}</p>)}</div>}
          <div className="qb-stage-frame"><div className="qb-panes">{on.map(renderPane)}</div>
          {question&&pen.annotating&&<AnnotationBar preferences={pen.prefs} onChange={pen.setPrefs} canUndo={pen.canUndo(isVisibleKey)} canRedo={pen.canRedo(isVisibleKey)} hasInk={viewHasInk} anyInk={hasInk(ink)} onUndo={()=>pen.undo(isVisibleKey)} onRedo={()=>pen.redo(isVisibleKey)} onClear={()=>pen.clear(visibleKeys)} onClearAll={()=>pen.clear(Object.keys(ink))} onClose={pen.close} movable={{place:pen.prefs.rail,onPlace:place=>pen.setPrefs(p=>({...p,rail:place}))}} mathsTools={{on:t=>t==="loupe"?pen.mathsTools.loupe:!!pen.mathsTools[t],onToggle:pen.toggleMathsTool,onPutAway:pen.putAwayMathsTools,loupeDown:!!pen.mathsTools.loupeDown}} spotlight={{spot:pen.spot,onToggle:pen.toggleSpot,onChange:pen.setSpot}}/>}
          {question&&pen.annotating&&pen.spot&&<Spotlight spot={pen.spot} onSpot={pen.setSpot} active={pen.prefs.tool==="spotlight"}/>}
          {question&&pen.annotating&&<MathsTools state={pen.mathsTools} onChange={pen.setMathsTools} settings={pen.settings} paperUndo={pen.paperUndo} loupeSettings={pen.prefs.loupe}/>}
          {question&&display&&<div className="qb-display-dock">{annotateButton}<ZoomControls floating disabled={!!made} zoom={zoom} onStep={zoomStep} onFit={zoomFit}/></div>}
          </div>
          <footer className="qb-footer">
          <nav className="qb-navigation" aria-label="Question navigation"><button className="qb-button" disabled={!previous} onClick={()=>move(-1)} title="Previous · Left arrow"><ArrowLeft size={18}/><span>Previous</span></button><div><strong>{listed?`Question ${formatCount(questionIndex+1)} of ${formatCount(results.length)}`:"0 questions"}</strong><span>{rangeText}</span></div><span style={{display:"flex",gap:8}}><button className="qb-button" disabled={!next} onClick={()=>move(1)} title="Next · Right arrow"><span>Next</span><ArrowRight size={18}/></button><button className="qb-button" disabled={results.length<2} title="A random question from these results" onClick={()=>{const others=results.filter(q=>q.id!==listed?.id);const target=others[Math.floor(Math.random()*others.length)];if(target)go({...route,question:target.id,view:0});}}><Shuffle size={18}/><span>Random</span></button></span></nav>
          {question&&<div className="qb-controls"><ZoomControls disabled={!!made} zoom={zoom} onStep={zoomStep} onFit={()=>{if(fit==="page")zoomFit();else{setFit("page");setZooms(FIT);}}} fitMode={{value:fit,onChange:value=>{setFit(value);setZooms(FIT);}}}/><OverlayControls value={overlay} onChange={setOverlay} room={room} onRoomChange={setRoom}/><div className="qb-image-actions"><label><input type="checkbox" checked={wholeImage} onChange={e=>setWholeImage(e.target.checked)}/> Whole question</label><button className="qb-button" disabled={imageBusy||!!made} onClick={()=>void imageExport(true)}><Copy size={16}/>Copy image</button><button className="qb-button" disabled={imageBusy||!!made} onClick={()=>void imageExport(false)}><Download size={16}/>PNG</button></div>{annotateButton}</div>}
          </footer>
        </section>
      </div>}
      {!display&&!topicsMode&&hasDraftIntent(draft)&&yourPaper()}
    </main>
    <ReportDialog details={report} onClose={()=>setReport(undefined)} onSent={()=>{setReport(undefined);setNotice("Thank you. Your report has been sent.");}}/>
    {pickerUsed&&<Suspense fallback={null}><SchemeUnitPicker open={pickerOpen&&!!scheme&&!gradesLoading&&active&&!route.paper} units={units} chosen={route.units??[]} anyTaught={!!route.anyTaught} count={countUnits} onClose={()=>setPickerOpen(false)} onApply={(next,any)=>{setPickerOpen(false);go({...route,units:next.length?next:undefined,anyTaught:next.length&&any?true:undefined,question:"",view:0});}}/></Suspense>}
    <PaperReviewDialog note={reviewNote} loadDetails={loadDetails} open={reviewOpen} active={active} entries={entries} version={catalogue?.version||""} showPerformance={gcse&&showPerformance} onShowPerformance={gcse?setShowPerformance:undefined} catalogue={graded} tier={route.tier} excluded={draft.excluded.length} partsOnly={!!draft.partsOnly} onPartsOnly={value=>dispatchDraft({type:"partsOnly",value})} onClose={()=>setReviewOpen(false)} onRemove={key=>dispatchDraft({type:"exclude",key})} onMove={(key,direction)=>dispatchDraft({type:"move",key,direction,visible:entries.map(e=>e.key)})} onRestore={()=>dispatchDraft({type:"restore"})}/>

  </div>;
}
