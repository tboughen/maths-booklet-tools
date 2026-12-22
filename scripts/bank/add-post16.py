#!/usr/bin/env python3
"""Adds post-16 questions (A level Maths and A level Further Maths) to a qualification's own catalogue,
data/post16/<qualification>/catalogue.json in the bank. Post-16 questions never go in the GCSE catalogue:
the site serves each qualification's catalogue under bank/post16/<qualification>/, which guest teachers
cannot open (docs/content/QUESTION-CUTS.md, "Post-16 qualifications").

Usage: python3 -I scripts/bank/add-post16.py <questions.json> <bank-checkout> <topics.json>

<questions.json>:
  {"folder": "post16-2026-12", "qualification": "alevel-maths",
   "questions": [{"id", "paperId", "number", "set", "level": "AS" | "A level", "paperTitle", "calculator", "source",
                  "marks", "description", "sourcePage",
                  "parts": [{"label", "marks", "codes": [topic codes], "largeDataSet": bool}],
                  "cuts": [{"id", "kind", "label", "parts", "context", "requiresAnswerTo"}]}]}
<topics.json> is the qualification's topic list ({"title", "version", "topics": [{"code", "title", "component",
"strand", "level"}]}); every part code must be in it.

Files come from bank-checkout/<folder>/<id>/ in the QUESTION-CUTS.md layout. The catalogue is created if it
does not exist; topic counts, scope and version are recomputed. It fails, writing nothing, if an id is
already there, a file is missing, part marks do not add up, a code is not in the topic list, or the cuts do
not cover the parts exactly once.
"""
import hashlib
import json
import os
import re
import sys

import pymupdf

QUALIFICATIONS = {"alevel-maths": "A level Maths", "alevel-further": "A level Further Maths"}
MAPPING_STATUS = "Two blind taggers, settled with the topic guide; blind solver matched the mark scheme"


def fail(message):
    sys.exit(f"add-post16: {message}")


def pages(path):
    with pymupdf.open(path) as doc:
        return [{"width": round(p.rect.width, 2), "height": round(p.rect.height, 2)} for p in doc]


def main():
    spec = json.load(open(sys.argv[1]))
    bank = sys.argv[2]
    topic_list = json.load(open(sys.argv[3]))
    qual = spec["qualification"]
    if qual not in QUALIFICATIONS:
        fail(f"unknown qualification {qual}")
    if not re.fullmatch(r"[a-z0-9-]+", spec["folder"]):
        fail("folder must be letters, digits and dashes")
    path = os.path.join(bank, "data", "post16", qual, "catalogue.json")
    if os.path.exists(path):
        catalogue = json.load(open(path))
    else:
        catalogue = {"schemaVersion": 1, "qualification": qual, "title": f"{QUALIFICATIONS[qual]} question bank", "aliases": {},
                     "topics": [], "questions": [], "version": ""}
    codes = {t["code"]: t for t in topic_list["topics"]}
    catalogue["topics"] = [{"code": t["code"], "title": t["title"], "strand": f"{t['component']}: {t['strand']}", "level": t["level"],
                            "bankCount": 0, "availableCount": 0} for t in topic_list["topics"]]
    catalogue["topicListVersion"] = topic_list.get("version", "")
    questions = catalogue["questions"]
    known = {q["id"] for q in questions}
    folder = spec["folder"]

    def asset(qid, name):
        full = os.path.join(bank, folder, qid, name)
        if not os.path.isfile(full):
            fail(f"missing bank file {folder}/{qid}/{name}")
        return f"bank/assets/{folder}/{qid}/{name}", full

    def views(qid, stem, role_label, id_prefix, sizes, source, description, source_pages):
        out = []
        for i, size in enumerate(sizes, start=1):
            preview, _ = asset(qid, f"{stem}-{i}.png")
            label = role_label if len(sizes) == 1 else f"{role_label}, page {i} of {len(sizes)}"
            out.append({"description": f"{source}. {label}. {description}", "height": size["height"], "id": f"{id_prefix}-{i}",
                        "label": label, "page": i, "preview": preview, "repeatedContext": "", "sourcePages": source_pages,
                        "width": size["width"]})
        return out

    order = max((q["order"] for q in questions), default=-1) + 1
    added = []
    for a in spec["questions"]:
        qid, number, source, description = a["id"], a["number"], a["source"], a["description"]
        if qid in known:
            fail(f"{qid} is already in the catalogue")
        if a.get("level") not in ("AS", "A level"):
            fail(f"{qid} level must be AS or A level")
        if sum(p["marks"] for p in a["parts"]) != a["marks"]:
            fail(f"{qid} part marks do not add up to {a['marks']}")
        parts = []
        for p in a["parts"]:
            name = f"{number}{p['label']}"
            if not p["codes"]:
                fail(f"{qid} part {name} has no topic code")
            if p["marks"] < 1:
                fail(f"{qid} part {name} has no marks")
            for c in p["codes"]:
                if c not in codes:
                    fail(f"{qid} part {name}: {c} is not in the topic list")
            part = {"codes": p["codes"], "label": name, "mappingStatus": MAPPING_STATUS, "marks": p["marks"], "notes": [], "sourceCodes": p["codes"]}
            if p.get("largeDataSet"):
                part["largeDataSet"] = True
            parts.append(part)
        question_pdf, question_full = asset(qid, "question.pdf")
        print_pdf, print_full = asset(qid, "print.pdf")
        scheme_pdf, scheme_full = asset(qid, "scheme.pdf")
        page = [a["sourcePage"]]
        q = {
            "calculator": a["calculator"],
            "codes": list(dict.fromkeys(c for p in parts for c in p["codes"])),
            "collection": "past",
            "description": description,
            "id": qid,
            "level": a["level"],
            "marks": a["marks"],
            "number": number,
            "order": order,
            "paperId": a["paperId"],
            "paperTitle": a["paperTitle"],
            "parts": parts,
            "printPages": pages(print_full),
            "printPdf": print_pdf,
            "qualification": qual,
            "questionPdf": question_pdf,
            "questionViews": views(qid, "question", f"Question {number}", "question", pages(question_full), source, description, page),
            "review": "reviewed",
            "revision": hashlib.sha256(open(question_full, "rb").read()).hexdigest()[:16],
            "scaleSensitive": False,
            "schemePdf": scheme_pdf,
            "schemeViews": views(qid, "scheme", f"Mark scheme for question {number}", "scheme", pages(scheme_full), source, description, []),
            "set": a["set"],
            "source": source,
            "tier": "A" if a["level"] == "A level" else "AS",
            "writingSpacePolicy": "source",
        }
        cuts = []
        labels = [p["label"] for p in parts]
        if len(parts) > 1 and not a["cuts"]:
            fail(f"{qid} has {len(parts)} parts but no cuts")
        for c in a["cuts"]:
            if (c["kind"] == "stem") != (not c["parts"]):
                fail(f"{qid} cut {c['id']}: a stem has no parts and every other cut has some")
            stem = "stem" if c["kind"] == "stem" else f"part-{c['id']}"
            pdf, pdf_full = asset(qid, f"{stem}.pdf")
            role = f"Question {number} stem" if c["kind"] == "stem" else f"Part {c['label']}"
            label = c["label"] or ("Stem" if c["kind"] == "stem" else "")
            if not label:
                fail(f"{qid} part cut {c['id']} has no label")
            cuts.append({"id": c["id"], "kind": c["kind"], "label": label, "parts": [f"{number}{x}" for x in c["parts"]], "pdf": pdf,
                         "views": views(qid, stem, role, c["id"], pages(pdf_full), source, description, page),
                         "context": c["context"], "requiresAnswerTo": c["requiresAnswerTo"]})
        if cuts:
            covered = [x for c in cuts for x in c["parts"]]
            ids = {c["id"] for c in cuts}
            if sorted(covered) != sorted(labels):
                fail(f"{qid} cuts cover {sorted(covered)}, parts are {sorted(labels)}")
            if any(r == c["id"] or r not in ids for c in cuts for r in c["context"] + c["requiresAnswerTo"]):
                fail(f"{qid} has a cut link to a cut that does not exist")
            q["cuts"] = cuts
        questions.append(q)
        added.append(q)
        known.add(qid)
        order += 1

    for t in catalogue["topics"]:
        mapped = [q for q in questions if t["code"] in q["codes"]]
        t["bankCount"] = t["availableCount"] = len(mapped)
    papers = {q["paperId"] for q in questions}
    catalogue["scope"] = {"sets": len({q["set"] for q in questions}), "papers": len(papers), "sourceQuestions": len(questions),
                          "publishedQuestions": len(questions)}
    catalogue["paperQuestionCounts"] = {p: sum(1 for q in questions if q["paperId"] == p) for p in sorted(papers)}
    catalogue["publication"] = {"description": f"{len(questions)} reviewed questions are available.", "heading": QUALIFICATIONS[qual],
                                "label": "Reviewed questions", "status": "complete"}
    questions_json = json.dumps(questions, ensure_ascii=False, separators=(",", ":"))
    catalogue["version"] = f"{qual}-" + hashlib.sha256(questions_json.encode()).hexdigest()[:20]
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        f.write(json.dumps(catalogue, ensure_ascii=False, separators=(",", ":")))
    print(f"add-post16: added {len(added)} {QUALIFICATIONS[qual]} questions ({sum(len(q['parts']) for q in added)} parts) from "
          f"{len({q['paperId'] for q in added})} papers; {len(questions)} in all")


if __name__ == "__main__":
    main()
