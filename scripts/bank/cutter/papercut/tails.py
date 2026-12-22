"""A level: what follows a question's last mark. Tim's rule: "Question N continued" pages of answer lines,
the answer lines after the last part and the "Total for Question" line are left out of the cut; a figure
the question needs that is printed only there (Diagram 1 on the opposite page, a histogram to complete)
is kept as a region of its own, and a spare copy printed for redrawing is left out.

trim(paper, spec) runs on the segmentation (code's or a reviewer's) before geometry. For each question it
  - ends the whole question at its last content line on the page of its last mark;
  - groups the content left on later pages into figures (drawings and their labels, a caption below);
  - drops a spare copy: captioned "copy of ...", under "Only use this diagram/grid ...", or a repeat of a
    figure already in the question;
  - keeps every other figure as q['figures'] = [{page, rect, rows, caption, to}], where `to` names the stem
    or the parts whose own words refer to it ("Diagram 1", "on the opposite page"); stem and part lines
    a reviewer placed on those pages are taken out and their figure given to that unit instead.
Papers without "Question N continued" pages (GCSE, ELC) are left alone.
"""
import re
from .segment import CONTINUED, FURNITURE, LETTER

SPARE_NOTE = re.compile(r'(spare (grid|diagram|copy)|if you need to redraw|only use (this|the copy))', re.I)
ONLY_THIS = re.compile(r'only use this', re.I)
CAPTION = re.compile(r'^(copy of\s+)?(figure|diagram|table|graph)\s*\d+[a-z]?$', re.I)
COPY = re.compile(r'^copy of\b', re.I)
CONTINUES = re.compile(r'^Question \d+ continues (on|over)\b.*$', re.I)  # 'Question 1 continues on page 4'
LOCATION = re.compile(r'\b(opposite|on page \d+|next page|overleaf)\b', re.I)
JOIN_GAP = 30.0  # as geometry: spans further apart are separate pieces (side-by-side diagrams)
NEAR = 12.0      # drawings and labels this close form one figure
CAP_GAP = 50.0   # a caption this far below a figure names it


def kind(r, num):
    t = r['text'].strip()
    if r['total']:
        return 'total'
    if CONTINUED.match(t):
        return 'head'
    if FURNITURE.match(t):
        return 'furn'
    if SPARE_NOTE.search(t):
        return 'spare'
    return 'content'


def pieces(r):
    """The row's spans in pieces, as geometry.Paper._split_rows splits them (same ids)."""
    sp = sorted([x for x in r['spans'] if x[4].strip()], key=lambda x: x[0])
    groups = []
    for x in sp:
        if groups and x[0] - max(y[2] for y in groups[-1]) <= JOIN_GAP:
            groups[-1].append(x)
        else:
            groups.append([x])
    out = []
    for k, g in enumerate(groups):
        bb = [min(x[0] for x in g), min(x[1] for x in g), max(x[2] for x in g), max(x[3] for x in g)]
        out.append({'id': r['id'] if k == 0 or len(groups) < 2 else f"{r['id']}~{k}", 'rect': bb,
                    'text': ' '.join(x[4].strip() for x in g)})
    return out


def near(a, b, g):
    return a[0] - g <= b[2] and b[0] - g <= a[2] and a[1] - g <= b[3] and b[1] - g <= a[3]


def union(a, b):
    return [min(a[0], b[0]), min(a[1], b[1]), max(a[2], b[2]), max(a[3], b[3])]


def figures_on(paper, page, rows, top, bottom):
    """Group the content of one page (rows: its content rows) into figures."""
    els = []
    for r in rows:
        for p in pieces(r):
            els.append({'rect': p['rect'], 'text': p['text'], 'id': p['id'], 'cap': bool(CAPTION.match(p['text']))})
    fr = paper['pages'][page - 1]['frame']
    for d in paper['drawings']:
        R = d['rect']
        if d['page'] != page or d['kind'] != 'content' or not (top <= (R[1] + R[3]) / 2 <= bottom):
            continue
        if R[3] - R[1] < 3 and R[2] - R[0] > 0.8 * (fr[2] - fr[0]):
            continue  # a ruled answer line
        els.append({'rect': list(R), 'text': None, 'id': None, 'cap': False})
    for im in paper['images']:
        R = im['rect']
        if im['page'] == page and im['content'] and top <= (R[1] + R[3]) / 2 <= bottom:
            els.append({'rect': list(R), 'text': None, 'id': None, 'cap': False})
    body = [e for e in els if not e['cap']]
    par = list(range(len(body)))

    def find(i):
        while par[i] != i:
            par[i] = par[par[i]]
            i = par[i]
        return i
    for i in range(len(body)):
        for j in range(i + 1, len(body)):
            if near(body[i]['rect'], body[j]['rect'], NEAR):
                par[find(i)] = find(j)
    groups = {}
    for i, e in enumerate(body):
        groups.setdefault(find(i), []).append(e)
    figs = []
    for g in groups.values():
        R = g[0]['rect']
        for e in g[1:]:
            R = union(R, e['rect'])
        # drawing with no words at all: answer space (a box, a blank grid), not a figure, unless a caption
        # names it ('Diagram 1' under an outline to shade)
        figs.append({'page': page, 'rect': R, 'els': g, 'caption': None, 'bare': not any(e['text'] for e in g)})
    # words inside a figure's box are the figure's, however far from its lines (a table's column headings
    # in the middle of wide ruled cells)
    figs.sort(key=lambda f: -(f['rect'][2] - f['rect'][0]) * (f['rect'][3] - f['rect'][1]))
    kept = []
    for f in figs:
        host = None if f['bare'] else next((h for h in kept if not h['bare'] and h['rect'][0] - 1 <= f['rect'][0] and h['rect'][1] - 1 <= f['rect'][1]
                     and f['rect'][2] <= h['rect'][2] + 1 and f['rect'][3] <= h['rect'][3] + 1), None)
        if host:
            host['els'] += f['els']
        else:
            kept.append(f)
    figs = kept
    for c in [e for e in els if e['cap']]:  # a caption names the figure just above it
        cx = (c['rect'][0] + c['rect'][2]) / 2
        best = None
        for f in figs:
            gap = c['rect'][1] - f['rect'][3]
            if -2 <= gap <= CAP_GAP and f['rect'][0] - 20 <= cx <= f['rect'][2] + 20 and f['caption'] is None:
                if best is None or gap < best[0]:
                    best = (gap, f)
        if best:
            f = best[1]
            f['caption'] = c['text']
            f['els'].append(c)
            f['rect'] = union(f['rect'], c['rect'])
    figs = [f for f in figs if f['caption'] or not f.pop('bare')]
    return sorted(figs, key=lambda f: (f['rect'][1], f['rect'][0]))


def signature(texts):
    return sorted(t.replace(' ', '') for t in texts if t and not CAPTION.match(t))


def trim(paper, spec):
    rows = paper['rows']
    if not any(CONTINUED.match(r['text'].strip()) for r in rows):
        return spec
    index = {r['id']: i for i, r in enumerate(rows)}
    starts = sorted(index[q['ranges'][0][0]] for q in spec['questions'] if q.get('ranges'))
    for q in spec['questions']:
        if not q.get('ranges'):
            continue
        num = q['number']
        i0 = min(index[a] for a, b in q['ranges'])
        stop = next((s for s in starts if s > i0), len(rows))
        tot = next((i for i in range(i0, stop) if rows[i]['total'] and rows[i]['total'][0] == num), None)
        if tot is None:
            continue
        marks = [i for i in range(i0, tot) if rows[i]['mark']]
        if not marks:
            continue
        lm = marks[-1]
        pg = rows[lm]['page']
        tail = list(range(lm + 1, tot + 1))
        kinds = {i: kind(rows[i], num) for i in tail}
        # the body ends at the last content line on the page of the last mark
        bi = max([lm] + [i for i in tail if rows[i]['page'] == pg and kinds[i] == 'content'])
        later = [i for i in tail if rows[i]['page'] > pg]
        if any(kinds[i] == 'content' and LETTER.match(rows[i]['text']) for i in later):
            q.setdefault('notes', []).append('part label after the last mark: tail left as it is')
            continue
        # figures on the later pages
        figs = []
        kept_sigs = []
        for p in sorted({rows[i]['page'] for i in later}):
            prow = [i for i in later if rows[i]['page'] == p]
            fr = paper['pages'][p - 1]['frame']
            top = max([rows[i]['bbox'][3] for i in prow if kinds[i] == 'head'] + [fr[1]])
            bottom = min([rows[i]['bbox'][1] for i in prow if kinds[i] == 'total'] + [fr[3]])
            only = [rows[i]['bbox'][3] for i in prow if kinds[i] == 'spare' and ONLY_THIS.search(rows[i]['text'])]
            for f in figures_on(paper, p, [rows[i] for i in prow if kinds[i] == 'content'], top, bottom):
                sig = signature([e['text'] for e in f['els']])
                spare = None
                if f['caption'] and COPY.match(f['caption']):
                    spare = f'"{f["caption"]}"'
                elif any(y <= f['rect'][1] + 2 for y in only):
                    spare = 'under "Only use this ..."'
                elif len(sig) >= 2 and len(''.join(sig)) >= 4 and sig in kept_sigs:
                    spare = 'a repeat of the figure before it'
                f['spare'] = spare
                if not spare:
                    kept_sigs.append(sig)
                figs.append(f)
        keep = [f for f in figs if not f['spare']]
        changed = bi < max(index[b] for a, b in q['ranges']) or keep
        if not changed:
            continue
        # the whole question: its lines up to the body end, then the figures as regions
        q['ranges'] = clip(rows, index, q['ranges'], lambda i: i <= bi)
        units = []
        if q.get('stem'):
            units.append(('stem', q))
        units += [(p['label'], p) for p in q.get('parts', [])]
        late = set(later)
        owner = {}  # figure index -> units whose lines a reviewer placed in it
        for lab, u in units:
            key = 'stem' if lab == 'stem' else 'ranges'
            ids = {index[x] for a, b in u[key] for x in [r['id'] for r in rows[index[a]:index[b] + 1]]}
            gone = ids & late
            if gone:
                for k, f in enumerate(keep):
                    if {e['id'] for e in f['els'] if e['id']} & {rows[i]['id'] for i in gone}:
                        owner.setdefault(k, []).append(lab)
                u[key] = clip(rows, index, u[key], lambda i: i not in late)
        out = []
        for k, f in enumerate(keep):
            to = owner.get(k) or refers(rows, index, units, f)
            out.append({'page': f['page'], 'rect': [round(v, 2) for v in f['rect']],
                        'rows': [e['id'] for e in f['els'] if e['id']], 'caption': f['caption'], 'to': to})
        q['figures'] = out
        # lines on the body's own pages that are left out on purpose (answer lines, a spare-grid note, the
        # Total): the coverage check knows them
        q['left_out'] = [rows[i]['id'] for i in tail if rows[i]['page'] == pg and i > bi and kinds[i] != 'content']
        n_pages = len({rows[i]['page'] for i in later})
        dropped = [f for f in figs if f['spare']]
        note = f'after the last mark: answer lines and Total left out ({n_pages} later page(s))'
        if out:
            note += '; kept ' + ', '.join(f"{f['caption'] or 'figure'} p{f['page']} for {'/'.join(f['to']) or 'the whole question only'}" for f in out)
        if dropped:
            note += '; spare copy left out: ' + ', '.join(f"p{f['page']} ({f['spare']})" for f in dropped)
        q.setdefault('notes', []).append(note)
    for q in spec['questions']:
        inner_answer_space(rows, index, q)
    return spec


def inner_answer_space(rows, index, q):
    """Answer space inside a question, before more of its parts: 'Question N continues on page 4', the
    answer lines and 'Question N continued' pages up to the next content line are left out of every unit."""
    if not q.get('ranges'):
        return
    ids = sorted({x for a, b in q['ranges'] for x in range(index[a], index[b] + 1)})
    lo, hi = ids[0], ids[-1]
    gap = set()
    for i in ids:
        t = rows[i]['text'].strip()
        if i in gap or not (CONTINUES.match(t) or CONTINUED.match(t)) or i == lo:
            continue
        run = [i]
        j = i + 1
        while j <= hi and (CONTINUES.match(rows[j]['text'].strip()) or kind(rows[j], q['number']) in ('head', 'furn')):
            run.append(j)
            j += 1
        if j > hi:
            continue  # the tail after the last part: trim's own business
        j = i - 1
        while j > lo and kind(rows[j], q['number']) == 'furn':
            run.append(j)
            j -= 1
        gap |= set(run)
    if not gap:
        return
    q['ranges'] = clip(rows, index, q['ranges'], lambda i: i not in gap)
    if q.get('stem'):
        q['stem'] = clip(rows, index, q['stem'], lambda i: i not in gap)
    for p in q.get('parts', []):
        p['ranges'] = clip(rows, index, p['ranges'], lambda i: i not in gap)
    q['left_out'] = q.get('left_out', []) + [rows[i]['id'] for i in sorted(gap)]
    pages = {rows[i]['page'] for i in gap}
    q.setdefault('notes', []).append(f'answer space inside the question left out ({len(gap)} lines on {len(pages)} page(s))')


def clip(rows, index, ranges, keep):
    """Ranges with only the lines keep(i) allows, as runs of consecutive lines."""
    idx = []
    for a, b in ranges:
        i, j = sorted((index[a], index[b]))
        idx += [x for x in range(i, j + 1) if keep(x) and x not in idx]
    out = []
    for x in idx:
        if out and x == index[out[-1][1]] + 1:
            out[-1][1] = rows[x]['id']
        else:
            out.append([rows[x]['id'], rows[x]['id']])
    return out


def refers(rows, index, units, f):
    """The stem, or else the parts, whose own words name this figure."""
    if f['caption']:
        pat = re.compile(r'\b' + re.escape(f['caption']) + r'(?!\d)', re.I)
    else:
        pat = LOCATION
    hits = []
    for lab, u in units:
        key = 'stem' if lab == 'stem' else 'ranges'
        txt = ' '.join(rows[x]['text'] for a, b in u[key] for x in range(index[a], index[b] + 1))
        if pat.search(txt):
            hits.append(lab)
    if 'stem' in hits:
        return ['stem']
    return hits
