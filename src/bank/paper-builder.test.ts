import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { catalogueCoverage } from "./coverage";
import { draftEntries, draftReducer, emptyDraft, entryParts } from "./paper-builder";
import { emptyRoute, questionIdentity, readRoute, routeQuery, verifyCatalogue, type BankCatalogue, type BankQuestion } from "./model";

const bank=verifyCatalogue(JSON.parse(readFileSync("public/bank/assets/data/catalogue.json","utf8")));
const all=catalogueCoverage(bank,{...emptyRoute,revision:"include"});
const q=(id:string,codes:string[],tier:"F"|"H"="F",other?:string)=>({id,order:Number(id.replace(/\D/g,""))||1,source:id,paperId:`series_1${tier}`,codes,tier,equivalentId:other,calculator:false,collection:"Exam",marks:4,parts:[{label:"a",codes,marks:4}]} as BankQuestion);
const f=q("q1",["U1"],"F","q2"),h=q("q2",["U2"],"H","q1"),shared=q("q3",["U1","U2"]),extra=q("q4",["U3"]);
const fixture={...bank,questions:[f,h,shared,extra],topics:["U1","U2","U3"].map(code=>({...bank.topics[0],code})),aliases:{OLD:"U1"}} as BankCatalogue;
const scope=catalogueCoverage(fixture,emptyRoute);
const tick=(code:string)=>({type:"code" as const,code,checked:true});

describe("shared paper draft",()=>{
  it("matches independent catalogue counts for every topic in all 54 filter combinations, and with Crossover only for each tier",()=>{
    for(const tier of ["all","F","H"] as const)for(const collection of ["all","past","mock","practice","ks2","elc"] as const)for(const calculator of ["all","yes","no"] as const)for(const crossover of (collection==="all"&&calculator==="all"?["all","only"]:["all"]) as ("all"|"only")[]){
      const filters={tier,collection,calculator,crossover,revision:"include" as const},coverage=catalogueCoverage(bank,filters);
      for(const topic of bank.topics){
        const raw=bank.questions.filter(q=>(tier==="all"||q.tier===tier)&&(collection==="all"||(q.collection==="ks2"||q.collection==="elc"||q.collection==="practice"?q.collection:/^mock/i.test(q.collection)?"mock":"past")===collection)&&(calculator==="all"||q.calculator===(calculator==="yes"))&&(crossover==="all"||Boolean(q.equivalentId))&&q.codes.includes(topic.code));
        const expected=new Set(raw.map(q=>q.equivalentId?[q.id,q.equivalentId].sort().join("|"):q.id));
        expect(coverage.codes.get(topic.code)||new Set(),`${topic.code} ${JSON.stringify(filters)}`).toEqual(expected);
        const entries=draftEntries(coverage,draftReducer(emptyDraft(),tick(topic.code)));
        expect(new Set(entries.map(e=>e.key))).toEqual(expected);
        expect(entries.length).toBe(expected.size);
      }
    }
  },30000);
  it("derives series and papers from component IDs",()=>{
    expect([all.examSeries,all.examPapers,all.mockSeries,all.mockPapers,all.groups.size]).toEqual([38,179,8,48,4703]); // 17 GCSE series + KS2 2026 + ELC Specimen and SAMs + 14 practice and 4 problem-solving sets
  });
  it("combines overlapping codes and both crossover mappings, retaining an eligible source",()=>{
    const state=draftReducer(draftReducer(emptyDraft(),tick("U1")),tick("U2"));
    const entries=draftEntries(scope,state);
    expect(entries).toHaveLength(2);expect(entries[0].matchingCodes).toEqual(["U1","U2"]);
    expect(entries.reduce((n,e)=>n+e.question.marks,0)).toBe(8);
    const higher=draftEntries(catalogueCoverage(fixture,{...emptyRoute,tier:"H"}),state);
    expect(higher.map(e=>e.question.id)).toEqual(["q2"]);
    expect(draftEntries(catalogueCoverage(fixture,{...emptyRoute,tier:"F"}),draftReducer(emptyDraft(),tick("U2"))).map(e=>e.question.id)).toEqual(["q3"]);
  });
  it("keeps manual contributions on untick and excludes the identity across both tiers",()=>{
    let state=draftReducer(draftReducer(emptyDraft(),tick("U1")),{type:"question",question:h,checked:true});
    expect(draftEntries(scope,state).find(e=>e.key===questionIdentity(h))?.question.id).toBe("q2");
    state=draftReducer(state,{type:"code",code:"U1",checked:false});
    expect(draftEntries(scope,state).map(e=>e.question.id)).toEqual(["q2"]);
    state=draftReducer(state,{type:"question",question:f,checked:false});
    expect(draftEntries(catalogueCoverage(fixture,{...emptyRoute,tier:"H"}),state)).toEqual([]);
    state=draftReducer(state,{type:"restore"});expect(draftEntries(scope,state)).toHaveLength(1);
    state=draftReducer(draftReducer(state,{type:"exclude",key:questionIdentity(f)}),{type:"question",question:f,checked:true});
    expect(draftEntries(scope,state)[0].question.id).toBe("q1");
  });
  it("retains order when a filter hides and restores questions",()=>{
    let state=draftReducer(emptyDraft(),{type:"add",questions:[f,h,shared,extra]});
    const keys=draftEntries(scope,state).map(e=>e.key);
    state=draftReducer(state,{type:"remember",keys});
    state=draftReducer(state,{type:"move",key:keys[2],direction:-1,visible:keys});
    const expected=draftEntries(scope,state).map(e=>e.key);
    draftEntries(catalogueCoverage(fixture,{...emptyRoute,tier:"H"}),state);
    expect(draftEntries(scope,state).map(e=>e.key)).toEqual(expected);
    expect(expected).toEqual([keys[0],keys[2],keys[1]]);
  });
  it("keeps scheme codes, drops Sparx codes and removed questions when the catalogue changes",()=>{
    let state=[tick("OLD"),tick("U1"),tick("a7.3"),tick("SP3")].reduce(draftReducer,draftReducer(emptyDraft("old"),{type:"add",questions:[h,extra]}));
    state=draftReducer(state,{type:"reconcile",catalogue:{...fixture,version:"new",questions:[f,h,shared]}});
    expect(state.codes).toEqual(["A7.03","SP3"]);expect(state.version).toBe("new");expect(Object.values(state.manual)).toEqual(["q2"]);
  });
  it("preserves topics routes and defaults old direct links to the viewer",()=>{
    expect(readRoute("?tool=question-bank&code=U1&question=q1",fixture).bankView).toBe("questions");
    const route={...emptyRoute,bankView:"topics" as const,tier:"H" as const,collection:"mock" as const,calculator:"yes" as const};
    expect(readRoute(routeQuery(route),fixture)).toEqual(route);
  });
  it("switches printing only the matching parts on and off without touching the selection",()=>{
    const start={...emptyDraft("v"),codes:["U1"]};
    const on=draftReducer(start,{type:"partsOnly",value:true});
    expect(on).toEqual({...start,partsOnly:true});
    expect(draftReducer(on,{type:"partsOnly",value:false})).toEqual(start);
  });
  it("names a part matched on either crossover appearance by the chosen question's own label",()=>{
    const part=(label:string,codes:string[])=>({label,codes,marks:2});
    const foundation={...q("q21",["U1","U2"],"F","q1h"),parts:[part("21a",["U1"]),part("21b",["U2"])]} as BankQuestion;
    const higher={...q("q1h",["U3","U2"],"H","q21"),parts:[part("a",["U2"]),part("b",["U3"])]} as BankQuestion;
    const pair={...fixture,questions:[foundation,higher],topics:["U1","U2","U3"].map(code=>({...bank.topics[0],code}))} as BankCatalogue;
    const coverage=catalogueCoverage(pair,emptyRoute);
    const both=draftEntries(coverage,[tick("U1"),tick("U3")].reduce(draftReducer,emptyDraft()));
    expect(both).toHaveLength(1);
    const chosen=both[0];
    // U1 is on the Foundation (a), U3 on the Higher (b): both parts match, whichever appearance is chosen.
    expect(chosen.matchedParts).toEqual(chosen.question.parts.map(p=>p.label));
    expect(chosen.otherParts).toEqual([]);
    expect(entryParts(both)).toEqual({});
    const one=draftEntries(coverage,[tick("U3")].reduce(draftReducer,emptyDraft()))[0];
    expect(one.matchedParts).toEqual([one.question.parts[1].label]);
    expect(entryParts([one])).toEqual({[one.question.id]:[one.question.parts[1].label]});
  });
});

