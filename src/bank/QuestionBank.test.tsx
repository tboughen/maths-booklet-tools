// The bank shows a link's invalid view as its notice once the catalogue has loaded (A94), keeps the
// reconciled-paper warning beside it, and does not repeat the report on later route changes.
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import type { BankIndex } from "./catalogueLoader";
import { PAPER_STORAGE_KEY } from "./paper-storage";

const mocks = vi.hoisted(() => {
  class StaffOnlyError extends Error {}
  return {index: undefined as unknown, loaded: false, detail: undefined as Record<string, unknown> | undefined, tagsFail: false,
    // Post-16 qualifications: the index each one serves (or a refusal), which were asked for, and who is signed in.
    post16: {} as Record<string, unknown>, asked: [] as (string | undefined)[], access: undefined as {role: string; papers?: boolean} | undefined, StaffOnlyError};
});
vi.mock("./catalogueLoader", () => ({
  StaffOnlyError: mocks.StaffOnlyError,
  fetchCatalogueIndex: (qualification?: string) => { mocks.asked.push(qualification); return (qualification === undefined ? Promise.resolve(mocks.index) : mocks.post16[qualification] ? Promise.resolve(mocks.post16[qualification]) : Promise.reject(new mocks.StaffOnlyError("A level questions are for school staff only."))).then(index => { mocks.loaded = true; return index; }); },
  createDetailLoader: () => ({load: (questions: Record<string, unknown>[]) => mocks.detail ? Promise.resolve(questions.map(q => ({...q, ...mocks.detail}))) : new Promise(() => undefined)}),
}));
vi.mock("./PdfView", () => ({PdfView: () => null}));
vi.mock("./readiness", async original => ({...await original<typeof import("./readiness")>(), loadQuestionTags: async () => mocks.tagsFail ? null : ({kind: "question-scheme-tags", objectives: {"NP1.01": {year: 7, term: 1, text: "Understand the term multiple"}, "A7.03": {year: 9, term: 1, text: "Find the gradient of a line"}}, parts: {"q1#1": {on: ["A7.03"], readyAfter: "A7.03"}}})}));
vi.mock("../worksheet/ai/scheme", () => ({loadSchoolScheme: async () => ({units: [{code: "A7", title: "Straight line graphs"}]})}));
vi.mock("../site/siteSettings", async original => ({...await original<typeof import("../site/siteSettings")>(), useSettingsSync: () => ({status: "idle", access: mocks.access})}));
vi.mock("./pdf", () => ({assetUrl: (p: string) => p, downloadBlob: vi.fn(), preloadQuestion: vi.fn(), questionImage: vi.fn(), stackImage: vi.fn()}));

import QuestionBank from "./QuestionBank";

const question = {id: "q1", order: 1, paperId: "p1", codes: ["U1"], tier: "F", calculator: false, collection: "Past papers", marks: 2, parts: [{label: "1", marks: 2, codes: ["U1"]}], source: "Test paper Q1", description: "Test", review: "reviewed", questionViewCount: 3, hasWorkedSolution: false};
const index = (version = "v1") => ({schemaVersion: 1, title: "Test bank", reviewedAt: "2026-11-11", pilotCodes: [], scope: {sets: 1, papers: 1, sourceQuestions: 1, publishedQuestions: 1}, version, aliases: {}, papers: {p1: "bank/catalogue-papers/p1.0123456789abcdef.json"}, questions: [question], topics: [{code: "U1", title: "Test topic", strand: "Test", bankCount: 1, pilotCount: 0}]}) as unknown as BankIndex;

async function loaded(search: string) {
  history.replaceState({}, "", `/question-bank${search}`);
  render(<QuestionBank/>);
  await waitFor(() => expect(mocks.loaded, "catalogue fetched").toBe(true));
  await act(async () => undefined); // let the bank apply the loaded catalogue
}

async function open(search: string) {
  await loaded(search);
  const notice = document.querySelector(".qb-notice");
  expect(notice, "the bank shows a notice").not.toBeNull();
  return notice as HTMLElement;
}

beforeAll(() => {
  globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.setAttribute("open", ""); };
  HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.removeAttribute("open"); };
});
afterEach(() => { localStorage.clear(); mocks.loaded = false; mocks.detail = undefined; mocks.tagsFail = false; mocks.post16 = {}; mocks.asked = []; mocks.access = undefined; vi.unstubAllGlobals(); });

describe("question bank: a link's invalid view", () => {
  it("reports a badly written view after the catalogue loads and writes back the corrected address", async () => {
    mocks.index = index();
    const notice = await open("?code=U1&question=q1&view=abc");
    expect(notice).toHaveTextContent("The link asked for view abc, but views are numbered from 1. Showing view 1.");
    expect(location.search).toBe("?code=U1&question=q1");
  });

  it("reports a view past the question's last view and does not repeat it on the next route change", async () => {
    mocks.index = index();
    const notice = await open("?code=U1&question=q1&view=4");
    expect(notice).toHaveTextContent("The link asked for view 4, but this question has 3 views. Showing view 1.");
    await act(async () => fireEvent.click(screen.getByRole("button", {name: "Clear filters"})));
    await waitFor(() => expect(screen.queryByText(/The link asked for view/)).not.toBeInTheDocument());
  });

  it("reports an invalid view reached with the back button and corrects that address too", async () => {
    mocks.index = index();
    await loaded("?code=U1&question=q1");
    expect(document.querySelector(".qb-notice")).toBeNull();
    await act(async () => {
      history.pushState({}, "", "/question-bank?code=U1&question=q1&view=9");
      window.dispatchEvent(new PopStateEvent("popstate"));
    });
    expect(document.querySelectorAll(".qb-notice")).toHaveLength(1);
    expect(document.querySelector(".qb-notice")).toHaveTextContent("The link asked for view 9, but this question has 3 views. Showing view 1.");
    expect(location.search).toBe("?code=U1&question=q1");
  });

  it("keeps the reconciled-paper warning beside the view report", async () => {
    localStorage.setItem(PAPER_STORAGE_KEY, JSON.stringify({schema: 1, codes: ["U1"], manual: {}, excluded: [], order: [], version: "old"}));
    mocks.index = index("v2");
    const notice = await open("?code=U1&question=q1&view=0");
    expect(notice).toHaveTextContent("The link asked for view 0, but views are numbered from 1. Showing view 1.");
    expect(notice).toHaveTextContent("The question bank was updated. Your paper has been reconciled with the current catalogue; review it before exporting.");
  });
});

describe("question bank: scheme codes", () => {
  it("opens a scheme unit from a link once the question tags load", async () => {
    mocks.index = index();
    await loaded("?code=A7");
    expect(await screen.findByRole("heading", {level: 1, name: "Straight line graphs"})).toBeInTheDocument();
    expect(location.search).toBe("?code=A7");
  });

  it("matches a question's parts by scheme code even when its details loaded before the tags", async () => {
    mocks.index = index();
    const view = {id: "question-1", label: "Question 1", page: 1, width: 500, height: 100, description: "", repeatedContext: "", sourcePages: [1], preview: "q.png"};
    mocks.detail = {questionViews: [view], schemeViews: [{...view, id: "scheme-1"}], questionPdf: "q.pdf", printPdf: "p.pdf", schemePdf: "s.pdf", printPages: [{width: 500, height: 100}]};
    await loaded("?code=U1&question=q1");
    await screen.findByText(/Matched parts: 1/);
    const box = screen.getByRole("combobox", {name: "Scheme code, Sparx code, topic or paper"});
    await act(async () => fireEvent.change(box, {target: {value: "A7"}}));
    await act(async () => fireEvent.click(screen.getByRole("button", {name: "Find"})));
    expect(await screen.findByRole("heading", {level: 1, name: "Straight line graphs"})).toBeInTheDocument();
    expect(await screen.findByText(/Matched parts: 1 · 2 of 2 marks/)).toBeInTheDocument();
  });

  it("finds a typed objective code and suggests its unit first", async () => {
    mocks.index = index();
    await loaded("");
    const box = screen.getByRole("combobox", {name: "Scheme code, Sparx code, topic or paper"});
    await act(async () => fireEvent.change(box, {target: {value: "a7"}}));
    await waitFor(() => expect(within(screen.getByRole("listbox", {name: "Suggestions"})).getAllByRole("option").map(o => o.querySelector("b")?.textContent)).toEqual(["A7 Straight line graphs", "A7.03 Find the gradient of a line"]));
    await act(async () => fireEvent.change(box, {target: {value: "a7.3"}}));
    await waitFor(() => expect(within(screen.getByRole("listbox", {name: "Suggestions"})).getAllByRole("option").map(o => o.querySelector("b")?.textContent)).toEqual(["A7.03 Find the gradient of a line"]));
    await act(async () => fireEvent.click(screen.getByRole("button", {name: "Find"})));
    expect(location.search).toBe("?code=A7.03");
    expect(screen.getByRole("heading", {level: 1, name: "Find the gradient of a line"})).toBeInTheDocument();
  });
});

describe("question bank: terms and units", () => {
  it("opens a link with chosen units, says how many questions are in range, and clears it from the empty state", async () => {
    mocks.index = index();
    await loaded("?units=A7");
    expect(await screen.findByText("Y9 all · 1 unit: 1 question in range")).toBeInTheDocument();
    await act(async () => { history.pushState({}, "", "/question-bank?units=NP1"); window.dispatchEvent(new PopStateEvent("popstate")); });
    expect(await screen.findByRole("heading", {name: "No questions on these units"})).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole("button", {name: "Clear terms and units"})));
    expect(location.search).toBe("");
  });

  it("says when a linked unit is not in the scheme", async () => {
    mocks.index = index();
    await loaded("?units=A7,GM99");
    expect(await screen.findByText("Filters: GM99 is not in the scheme, so left out.")).toBeInTheDocument();
  });

  it("says so when the scheme cannot load, and asks again on the next click", async () => {
    mocks.index = index();
    mocks.tagsFail = true;
    await loaded("");
    await act(async () => fireEvent.click(screen.getByRole("button", {name: "Choose terms and units"})));
    expect(await screen.findByRole("alert")).toHaveTextContent("The scheme could not load.");
    expect(screen.queryByRole("dialog")).toBeNull();
    mocks.tagsFail = false;
    await act(async () => fireEvent.click(screen.getByRole("button", {name: "Choose terms and units"})));
    expect(await screen.findByRole("dialog", {name: "Choose terms and units"})).toBeInTheDocument();
  });

  it("chooses a term by its tick, counts live, and puts the choice in the address", async () => {
    mocks.index = index();
    await loaded("");
    await act(async () => fireEvent.click(screen.getByRole("button", {name: "Choose terms and units"})));
    const dialog = await screen.findByRole("dialog", {name: "Choose terms and units"});
    await act(async () => fireEvent.click(within(dialog).getByRole("checkbox", {name: "Year 9 autumn"})));
    expect(within(dialog).getByRole("button", {name: /A7/})).toHaveAttribute("aria-pressed", "true");
    expect(within(dialog).getByText("1")).toHaveClass("qb-units-count");
    await act(async () => fireEvent.click(within(dialog).getByRole("checkbox", {name: "Only what's been taught"})));
    await act(async () => fireEvent.click(within(dialog).getByRole("button", {name: "Show questions"})));
    expect(location.search).toBe("?units=A7&taught=any");
    expect(await screen.findByText("Y9 all · 1 unit (all parts): 1 question in range")).toBeInTheDocument();
  });
});

describe("question bank: clearing the search", () => {
  it("shows every question when the search box is emptied and Enter is pressed", async () => {
    mocks.index = {...index(), pilotCodes: ["U1"]};
    await loaded("?code=U1&tier=F");
    const box = screen.getByRole("combobox", {name: "Scheme code, Sparx code, topic or paper"});
    fireEvent.change(box, {target: {value: "  "}});
    await act(async () => fireEvent.submit(box.closest("form")!));
    expect(location.search, "no topic is chosen; other filters stay").toBe("?tier=F");
    expect(box).toHaveValue("");
  });
});

describe("question bank: qualifications", () => {
  const alevelQuestion = {...question, id: "8MA0_JUN_2023_01_Q1", paperId: "8MA0_JUN_2023_01", qualification: "alevel-maths", tier: "AS", level: "AS", calculator: true, collection: "past",
    set: "June 2023", paperTitle: "AS Paper 1: Pure Mathematics", codes: ["P7.3"], parts: [{label: "1", marks: 2, codes: ["P7.3"]}], source: "June 2023 AS P1 Q1", number: 1};
  const alevelIndex = {...index("alevel-v1"), qualification: "alevel-maths", title: "A level Maths question bank", pilotCodes: undefined, reviewedAt: undefined,
    publication: {status: "complete", label: "Reviewed questions", heading: "A level Maths", description: "1 reviewed question is available."},
    papers: {"8MA0_JUN_2023_01": "bank/post16/alevel-maths/catalogue-papers/8MA0_JUN_2023_01.0123456789abcdef.json"}, questions: [alevelQuestion],
    topics: [{code: "P7.3", title: "Second derivatives", strand: "Pure: Differentiation", level: "AS", bankCount: 1, availableCount: 1}]} as unknown as BankIndex;
  const list = () => vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("bank/post16/qualifications.json")
    ? Response.json({schemaVersion: 1, qualifications: [{id: "alevel-maths", label: "A level Maths", questions: 509}]}) : new Response("", {status: 404})));

  it("opens A level from its address with its own catalogue, level filter and topics, and none of GCSE's filters", async () => {
    mocks.index = index(); mocks.post16["alevel-maths"] = alevelIndex; list();
    const view = {id: "question-1", label: "Question 1", page: 1, width: 500, height: 100, description: "", repeatedContext: "", sourcePages: [1], preview: "q.png"};
    mocks.detail = {questionViews: [view], schemeViews: [{...view, id: "scheme-1"}], questionPdf: "q.pdf", printPdf: "p.pdf", schemePdf: "s.pdf", printPages: [{width: 500, height: 100}]};
    await loaded("?qual=alevel-maths");
    expect(mocks.asked).toEqual(["alevel-maths"]);
    expect(await screen.findByRole("heading", {level: 1, name: "A level Maths"})).toBeInTheDocument();
    const choice = await screen.findByRole("combobox", {name: "Qualification"});
    await waitFor(() => expect(within(choice).getAllByRole("option").map(o => o.textContent)).toEqual(["GCSE", "A level Maths"]));
    expect(choice).toHaveValue("alevel-maths");
    expect(screen.getByRole("combobox", {name: "Level"})).toBeInTheDocument();
    expect(within(screen.getByRole("combobox", {name: "Level"})).getAllByRole("option").map(o => o.textContent)).toEqual(["AS and A level", "AS", "A level"]);
    for (const gone of ["Tier", "Crossover", "Collection", "Assessment objective", "Year 11 revision papers"]) expect(screen.queryByRole("combobox", {name: gone})).toBeNull();
    expect(screen.queryByText("Show national average score")).toBeNull();
    expect(screen.queryByRole("button", {name: "Choose terms and units"})).toBeNull();
    expect(await screen.findByText("AS · Calculator · 2 marks")).toBeInTheDocument();
    // Its topics are listed under their strand before anything is typed.
    await act(async () => fireEvent.focus(screen.getByRole("combobox", {name: "Topic code, topic or paper"})));
    expect(within(screen.getByRole("listbox", {name: "Suggestions"})).getByText("Pure: Differentiation")).toBeInTheDocument();
    expect(within(screen.getByRole("listbox", {name: "Suggestions"})).getByRole("option")).toHaveTextContent("P7.3 Second derivatives");
    // A filter keeps the qualification in the address.
    await act(async () => fireEvent.change(screen.getByRole("combobox", {name: "Level"}), {target: {value: "AS"}}));
    expect(location.search).toBe("?qual=alevel-maths&tier=AS");
  });

  it("switches between GCSE and A level, each with its own catalogue and paper", async () => {
    mocks.index = index(); mocks.post16["alevel-maths"] = alevelIndex; list();
    localStorage.setItem(PAPER_STORAGE_KEY, JSON.stringify({schema: 1, codes: [], manual: {q1: "q1"}, excluded: [], order: [], version: "v1"}));
    await loaded("");
    const choice = await screen.findByRole("combobox", {name: "Qualification"});
    await waitFor(() => expect(within(choice).getAllByRole("option")).toHaveLength(2));
    await act(async () => fireEvent.change(choice, {target: {value: "alevel-maths"}}));
    expect(location.search).toBe("?qual=alevel-maths");
    expect(await screen.findByRole("heading", {level: 1, name: "A level Maths"})).toBeInTheDocument();
    expect(mocks.asked).toEqual([undefined, "alevel-maths"]);
    // The GCSE paper stays as it was; A level starts with its own, empty one.
    expect(JSON.parse(localStorage.getItem(PAPER_STORAGE_KEY)!).manual).toEqual({q1: "q1"});
    expect(screen.queryByRole("button", {name: /Review paper/})).toBeNull();
    await act(async () => fireEvent.change(screen.getByRole("combobox", {name: "Qualification"}), {target: {value: "gcse"}}));
    expect(location.search).toBe("");
    await waitFor(() => expect(screen.getByRole("button", {name: "Review paper (1)"})).toBeInTheDocument());
  });

  it("says A level questions are for school staff only when the site refuses them, and offers GCSE", async () => {
    mocks.index = index();
    history.replaceState({}, "", "/question-bank?qual=alevel-maths");
    render(<QuestionBank/>);
    const heading = await screen.findByRole("heading", {name: "For school staff only"});
    expect(heading.closest(".qb-empty")).toHaveTextContent("A level questions are for school staff only.");
    expect(heading.closest(".qb-empty")).not.toHaveTextContent("connection");
    await act(async () => fireEvent.click(screen.getByRole("button", {name: "Show GCSE questions"})));
    expect(location.search).toBe("");
    await waitFor(() => expect(mocks.asked).toEqual(["alevel-maths", undefined]));
    await waitFor(() => expect(screen.queryByRole("heading", {name: "For school staff only"})).toBeNull());
  });

  it("never offers the choice to a guest, even one allowed the exam papers", async () => {
    mocks.index = index(); mocks.access = {role: "guest", papers: true};
    const asked: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { asked.push(url); return Response.json({schemaVersion: 1, qualifications: [{id: "alevel-maths"}]}); }));
    await loaded("");
    expect(screen.queryByRole("combobox", {name: "Qualification"})).toBeNull();
    expect(asked.filter(url => url.includes("post16"))).toEqual([]);
  });
});
