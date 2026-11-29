import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ReportDialog } from "./ReportDialog";
import { questionReadiness } from "./readiness";
const tags={kind:"question-scheme-tags" as const,objectives:{"NP1.13":{year:7,term:1,text:"Evaluate powers"},"A8.10":{year:9,term:1,text:"Create an expression or a formula to describe a situation"}},parts:{"q1#3a":{readyAfter:"NP1.13"},"q1#3b":{readyAfter:"A8.10"},"q2#1":{readyAfter:"NP1.13"}}};
vi.mock("./readiness",async original=>({...await original<typeof import("./readiness")>(),loadQuestionTags:async()=>tags}));
const details={question:"q1",source:"June 2024 1F Q3",showing:"Question · view 1",code:"U123",version:"v1",link:"https://mathsdock.co.uk/question-bank?q=q1"};
beforeAll(()=>{HTMLDialogElement.prototype.showModal=function(){this.setAttribute("open","");};HTMLDialogElement.prototype.close=function(){this.removeAttribute("open");};});
afterEach(()=>vi.unstubAllGlobals());
describe("report a problem",()=>{
  it("asks for a description, then posts it with the question details",async()=>{
    const fetcher=vi.fn(async()=>new Response('{"ok":true}',{status:201}));vi.stubGlobal("fetch",fetcher);
    const onSent=vi.fn();
    render(<ReportDialog details={details} onClose={vi.fn()} onSent={onSent}/>);
    expect(screen.getByText("June 2024 1F Q3")).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Send report"}));
    expect(screen.getByRole("alert").textContent).toBe("Describe the problem before sending.");
    expect(fetcher).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("What is wrong?"),{target:{value:"Part (b) is cut off."}});
    fireEvent.click(screen.getByRole("button",{name:"Send report"}));
    await waitFor(()=>expect(onSent).toHaveBeenCalled());
    const [url,init]=fetcher.mock.calls[0] as unknown as [string,RequestInit];
    expect(url).toBe("/api/report");
    expect(JSON.parse(String(init.body))).toEqual({...details,kind:"wrong",message:"Part (b) is cut off."});
  });
  it("starts empty for another question and tells the page when the dialog closes natively",()=>{
    const onClose=vi.fn();
    const {rerender,container}=render(<ReportDialog details={details} onClose={onClose} onSent={vi.fn()}/>);
    fireEvent.change(screen.getByLabelText("What is wrong?"),{target:{value:"Typed for Q3."}});
    rerender(<ReportDialog details={{...details,question:"q7"}} onClose={onClose} onSent={vi.fn()}/>);
    expect((screen.getByLabelText("What is wrong?") as HTMLTextAreaElement).value).toBe("");
    fireEvent(container.querySelector("dialog")!,new Event("close"));
    expect(onClose).toHaveBeenCalled();
  });
  it("keeps the text and shows the server's reason when sending fails",async()=>{
    vi.stubGlobal("fetch",vi.fn(async()=>new Response('{"error":"Problem reports are not set up yet."}',{status:503})));
    const onSent=vi.fn();
    render(<ReportDialog details={details} onClose={vi.fn()} onSent={onSent}/>);
    fireEvent.change(screen.getByLabelText("What is wrong?"),{target:{value:"Wrong answer."}});
    fireEvent.click(screen.getByRole("button",{name:"Send report"}));
    await waitFor(()=>expect(screen.getByRole("alert").textContent).toBe("Problem reports are not set up yet."));
    expect((screen.getByLabelText("What is wrong?") as HTMLTextAreaElement).value).toBe("Wrong answer.");
    expect(onSent).not.toHaveBeenCalled();
  });
  it("sends a shown-too-early report without a description, with the ready-after objective",async()=>{
    const fetcher=vi.fn(async()=>new Response('{"ok":true}',{status:201}));vi.stubGlobal("fetch",fetcher);
    const onSent=vi.fn();
    render(<ReportDialog details={details} onClose={vi.fn()} onSent={onSent}/>);
    fireEvent.click(screen.getByLabelText(/Shown too early/));
    await waitFor(()=>expect(screen.getByText(/MathsDock says this is ready after/).textContent).toBe("MathsDock says this is ready after A8.10 (Year 9, autumn) for part 3b: Create an expression or a formula to describe a situation"));
    expect(screen.getByLabelText("What has your class not been taught yet? (optional)")).toBeTruthy();
    fireEvent.click(screen.getByRole("button",{name:"Send report"}));
    await waitFor(()=>expect(onSent).toHaveBeenCalled());
    const [,init]=fetcher.mock.calls[0] as unknown as [string,RequestInit];
    expect(JSON.parse(String(init.body))).toEqual({...details,kind:"early",message:"",readyAfter:"A8.10 (Year 9, autumn) for part 3b"});
  });
});
describe("question readiness",()=>{
  it("takes the latest part, names it only when parts differ, and is empty for untagged questions",()=>{
    expect(questionReadiness(tags,"q1")).toEqual({code:"A8.10",year:9,term:1,text:"Create an expression or a formula to describe a situation",part:"3b"});
    expect(questionReadiness(tags,"q2")).toEqual({code:"NP1.13",year:7,term:1,text:"Evaluate powers"});
    expect(questionReadiness(tags,"q9")).toBeUndefined();
  });
});
