"""Use the bank catalogue, when a paper is already in it, to keep (i)/(ii) together when they share a
Sparx code (Tim's rule) and to name each part cut by the catalogue's part labels."""
import json, re


def canon(label, number):
    """'6bi', '(b)(i)', 'b(i)' and 'bi' all become 'bi' (as scripts/bank/apply-recut.py)."""
    text = str(label).strip()
    num = str(number)
    if text == num:
        return ''
    if text.startswith(num) and len(text) > len(num) and not text[len(num)].isdigit():
        text = text[len(num):]
    return re.sub(r'[\s()+]', '', text).lower()


def load(path, paper_id):
    """{number: {canon label: {'codes': [...], 'marks': n}}} for one paper ({} when it is not there)."""
    with open(path) as f:
        cat = json.load(f)
    out = {}
    for q in cat['questions']:
        if q.get('paperId') == paper_id:
            out[q['number']] = {canon(p['label'], q['number']): {'codes': p.get('codes') or [], 'marks': p.get('marks')}
                                for p in q['parts']}
    return out


def resolve(parts, printed):
    """The catalogue key for a printed label: exact, or 'a' + roman when the paper prints (i) under an
    unprinted (a) (June 2024 1F Q8)."""
    c = canon(printed, -1)
    if c in parts:
        return c
    if re.fullmatch(r'i{1,3}|iv|v|vi', c) and 'a' + c in parts:
        return 'a' + c
    return None


def codes_for(cat_paper):
    """geometry.Paper codes: {number: {printed-style label: codes}}."""
    return {n: {k: v['codes'] for k, v in parts.items()} for n, parts in cat_paper.items()}


def expected_marks(cat_paper):
    return {n: {k: v['marks'] for k, v in parts.items()} for n, parts in cat_paper.items()}
