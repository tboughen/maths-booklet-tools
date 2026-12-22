#!/usr/bin/env python3
"""Adds Entry Level Certificate (ELC) maths specimen and sample assessment questions (Pearson Edexcel) to
the catalogue as collection "elc". Modelled on add-ks2.py.

Usage: python3 -I scripts/bank/add-elc.py <elc-questions.json> <bank-checkout> [catalogue.json]

<elc-questions.json> lists:
  {"folder": "elc-2026-12",
   "questions": [{"id", "paperId", "number", "set", "paperTitle", "calculator", "source", "marks", "description",
                  "sourcePage", "contextQuestions": ["Q1"],
                  "parts": [{"label", "marks", "spec": [ELC content refs], "level": 1-3, "gcse": [topic codes]}],
                  "cuts": [{"id", "kind", "label", "parts", "context", "requiresAnswerTo"}]}]}

Each part keeps the ELC content refs as `sourceCodes` and its Entry level as `entryLevel`; its `codes` are
the GCSE topic codes that exist in the catalogue topics, so it is listed beside the GCSE questions on the
same topic. A part with no such code is still found through its paper and the ELC collection filter.
`objectives` and `needsUpTo` are empty. The question keeps its paper title (`paperTitle`, such as
"Entry 1 test") and, when it needs earlier questions of the same paper as context, their ids
(`contextQuestions`).

ELC questions are stored as tier "F"; the site shows them as ELC. Files come from
bank-checkout/<folder>/<id>/ in the QUESTION-CUTS.md layout. Topic counts, the scope, the publication note
and the version are recomputed for the whole catalogue.

It fails, writing nothing, if an id is already in the catalogue, a file is missing, marks do not add up,
a part has no content ref or Entry level, a context question is not in the input, or a cut does not
cover the parts exactly once.
"""
import hashlib
import json
import os
import sys

import pymupdf

MAPPING_STATUS = "ELC content ref; two blind taggers agreed, settled 22 Dec 2026"


def fail(message):
    sys.exit(f"add-elc: {message}")


def pages(path):
    with pymupdf.open(path) as doc:
        return [{"width": round(p.rect.width, 2), "height": round(p.rect.height, 2)} for p in doc]


def main():
    spec = json.load(open(sys.argv[1]))
    bank = sys.argv[2]
    catalogue_path = sys.argv[3] if len(sys.argv) > 3 else "public/bank/assets/data/catalogue.json"
    catalogue = json.load(open(catalogue_path))
    questions = catalogue["questions"]
    known = {q["id"] for q in questions}
    topics = {t["code"] for t in catalogue["topics"]}
    folder = spec["folder"]
    incoming = {a["id"] for a in spec["questions"]}
    dropped = set()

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

    order = max(q["order"] for q in questions) + 1
    added = []
    for a in spec["questions"]:
        qid, number, source, description = a["id"], a["number"], a["source"], a["description"]
        if qid in known:
            fail(f"{qid} is already in the catalogue")
        if not a.get("paperTitle"):
            fail(f"{qid} has no paper title")
        if not isinstance(a.get("calculator"), bool):
            fail(f"{qid} does not say whether a calculator is allowed")
        if sum(p["marks"] for p in a["parts"]) != a["marks"]:
            fail(f"{qid} part marks do not add up to {a['marks']}")
        parts = []
        for p in a["parts"]:
            name = f"{number}{p['label']}"
            if not p["spec"]:
                fail(f"{qid} part {name} has no ELC content ref")
            if p.get("level") not in (1, 2, 3):
                fail(f"{qid} part {name} has no Entry level")
            dropped.update(c for c in p["gcse"] if c not in topics)
            codes = list(dict.fromkeys(c for c in p["gcse"] if c in topics))
            parts.append({"codes": codes, "entryLevel": p["level"], "label": name, "mappingStatus": MAPPING_STATUS, "marks": p["marks"],
                          "needsUpTo": [], "notes": [], "objectives": [], "sourceCodes": p["spec"]})
        context_questions = []
        for ref in a.get("contextQuestions", []):
            other = f"{a['paperId']}_{ref}"
            if other == qid or other not in incoming:
                fail(f"{qid} needs {ref} as context, which is not another question of {a['paperId']}")
            context_questions.append(other)
        question_pdf, question_full = asset(qid, "question.pdf")
        print_pdf, print_full = asset(qid, "print.pdf")
        scheme_pdf, scheme_full = asset(qid, "scheme.pdf")
        page = [a["sourcePage"]]
        q = {
            "calculator": a["calculator"],
            "codes": list(dict.fromkeys(c for p in parts for c in p["codes"])),
            "collection": "elc",
            "description": description,
            "id": qid,
            "marks": a["marks"],
            "number": number,
            "order": order,
            "paperId": a["paperId"],
            "paperTitle": a["paperTitle"],
            "parts": parts,
            "printPages": pages(print_full),
            "printPdf": print_pdf,
            "questionPdf": question_pdf,
            "questionViews": views(qid, "question", f"Question {number}", "question", pages(question_full), source, description, page),
            "review": "reviewed",
            "revision": hashlib.sha256(open(question_full, "rb").read()).hexdigest()[:16],
            "scaleSensitive": False,
            "schemePdf": scheme_pdf,
            "schemeViews": views(qid, "scheme", f"Mark scheme for question {number}", "scheme", pages(scheme_full), source, description, []),
            "set": a["set"],
            "source": source,
            "tier": "F",
            "writingSpacePolicy": "source",
        }
        if context_questions:
            q["contextQuestions"] = context_questions
        cuts = []
        labels = [p["label"] for p in parts]
        if len(a["parts"]) > 1 and not a["cuts"]:
            fail(f"{qid} has {len(a['parts'])} parts but no cuts")
        for c in a["cuts"]:
            if (c["kind"] == "stem") != (not c["parts"]):
                fail(f"{qid} cut {c['id']}: a stem has no parts and every other cut has some")
            pdf, pdf_full = asset(qid, f"{'stem' if c['kind'] == 'stem' else 'part-' + c['id']}.pdf")
            stem = "stem" if c["kind"] == "stem" else f"part-{c['id']}"
            role = f"Question {number} stem" if c["kind"] == "stem" else f"Part {c['label']}"
            # A stem is labelled "Stem", as apply-recut.py labels every bank stem; the app rejects an empty label.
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

    # Counts as add-papers.py: bankCount counts every paper appearance; availableCount a crossover pair once.
    for t in catalogue["topics"]:
        mapped = [q for q in questions if t["code"] in q["codes"]]
        t["bankCount"] = len(mapped)
        t["availableCount"] = len({"|".join(sorted([q["id"], q["equivalentId"]])) if q.get("equivalentId") else q["id"] for q in mapped})
    papers = {q["paperId"] for q in questions}
    # ELC paper ids do not end in a paper number, so an ELC set is its `set` ("ELC Specimen", "ELC SAMs").
    sets = {q["set"] if q.get("collection") == "elc" else q["paperId"].rsplit("_", 1)[0] for q in questions}
    catalogue["scope"] = {"sets": len(sets), "papers": len(papers), "sourceQuestions": len(questions), "publishedQuestions": len(questions)}
    if catalogue.get("publication"):
        catalogue["publication"]["description"] = f"{len(questions)} reviewed questions are available."
    questions_json = json.dumps(questions, ensure_ascii=False, separators=(",", ":"))
    catalogue["version"] = f"{folder}-" + hashlib.sha256(questions_json.encode()).hexdigest()[:20]
    with open(catalogue_path, "w") as f:
        f.write(json.dumps(catalogue, ensure_ascii=False, separators=(",", ":")))
    print(f"add-elc: added {len(added)} questions ({sum(len(q['parts']) for q in added)} parts) from {len({q['paperId'] for q in added})} papers; "
          f"{sum(1 for q in added for p in q['parts'] if not p['codes'])} parts have no topic code; "
          f"{len(dropped)} codes not in the catalogue topics{(': ' + ', '.join(sorted(dropped))) if dropped else ''}; {len(questions)} in all")


if __name__ == "__main__":
    main()
