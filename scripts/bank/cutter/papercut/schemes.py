"""Mark schemes printed as one small table per question (ELC tests and tasks): cut each table, header
row included, into <bank>/<paper>_Q<n>/scheme.pdf (a page per table: 16(a) and 16(b) give two pages) and
scheme-<i>.png. GCSE mark schemes use code-new/scheme_cut.py's layout; A level ones are not done yet."""
import os, re
import pymupdf
from .common import write_json

LABEL = re.compile(r'^(\d+)\s*(\([a-z]\))?(\([ivx]+\))?$')


def hlines(page):
    out = []
    for d in page.get_drawings():
        for it in d['items']:
            if it[0] == 'l' and abs(it[1].y - it[2].y) < 0.8 and abs(it[1].x - it[2].x) > 40:
                out.append(it[1].y)
            elif it[0] == 're':
                r = it[1]
                out += [r.y0, r.y1]
    return sorted(out)


def tables(doc):
    """[(question number, label, [(page index, rect), ...])] for every 'Question | Answer | Mark' table.
    A table whose header ends one page and whose rows start the next is one table of two pieces."""
    found = []
    dangling = None  # (page index, header rect) of a header with no rows under it on its page
    for pi, page in enumerate(doc):
        words = page.get_text('words')
        heads = []
        for w in words:
            if w[4] == 'Question':
                row = ' '.join(x[4] for x in words if abs(x[1] - w[1]) < 3)
                if 'Answer' in row and 'Mark' in row:
                    heads.append(w)
        hl = hlines(page)
        vlines = [(min(it[1].y, it[2].y), max(it[1].y, it[2].y)) for d in page.get_drawings() for it in d['items']
                  if it[0] == 'l' and abs(it[1].x - it[2].x) < 0.8 and abs(it[1].y - it[2].y) > 10] + \
                 [(it[1].y0, it[1].y1) for d in page.get_drawings() for it in d['items']
                  if it[0] == 're' and it[1].width < 2 and it[1].height > 10]
        art = [d['rect'] for d in page.get_drawings() if d['rect'].height > 4] + \
              [pymupdf.Rect(b['bbox']) for b in page.get_text('dict')['blocks'] if b['type'] == 1]
        qcol = heads[0][0] if heads else 78
        starts = [(None, None)] if dangling else []
        starts += [(h, h[1]) for h in heads]
        for i, (h, top) in enumerate(starts):
            nxt = starts[i + 1][1] if i + 1 < len(starts) else page.rect.height - 40
            y_from = (h[1] + 6) if h else 40
            below = sorted([w for w in words if y_from < w[1] < nxt and w[0] < qcol + 40 and w[4] != 'number'
                            and w[1] < page.rect.height - 60], key=lambda w: (w[1], w[0]))
            if not below:
                if h is not None:
                    dangling = (pi, h)
                continue
            first = sorted([w for w in below if abs(w[1] - below[0][1]) < 3], key=lambda w: w[0])
            line = first[0][4]
            for a, b in zip(first, first[1:]):  # "16 (a)" printed as two words, close together
                if b[0] - a[2] > 4:
                    break
                line += b[4]
            m = LABEL.match(line)
            if not m:
                continue
            row_top = below[0][1] - 4
            body = [w for w in words if (top or row_top) < w[1] < nxt - 2 and w[1] < page.rect.height - 60]
            last = max(min(w[3], w[1] + 16) for w in body)  # maths fonts report boxes far taller than the glyphs
            lo = (top or row_top) + 20
            grew = True
            while grew:  # pictures in a row (ticked shapes, example patterns) reach below its words
                grew = False
                for r in art:
                    if lo < r.y1 < nxt - 8 and r.height < 300 and r.y0 < last + 15 and r.y1 - 3 > last:
                        last, grew = r.y1 - 3, True
            under = [y for y in hl if last - 2 < y < nxt - 8]
            bottom = min(under) if under else last + 3
            # the column rules of the table, drawn from its header down, mark its true bottom
            t0 = (top or row_top)
            cols = [y1 for y0, y1 in vlines if t0 - 10 < y0 < t0 + 30 and bottom - 2 < y1 < nxt - 8
                    and any(abs(y1 - y) < 2.5 for y in hl)]
            if cols:
                bottom = max(bottom, max(cols))
            x0 = min(w[0] for w in below + ([h] if h else [])) - 6
            x1 = page.rect.width - x0
            pieces = []
            if h is None:
                dpi, dh = dangling
                pieces.append((dpi, pymupdf.Rect(x0, dh[1] - 6, x1, dh[3] + 18)))
                pieces.append((pi, pymupdf.Rect(x0, row_top - 2, x1, bottom + 3)))
            else:
                pieces.append((pi, pymupdf.Rect(x0, h[1] - 6, x1, bottom + 3)))
            found.append((int(m.group(1)), line, pieces))
        if not (heads and dangling and dangling[0] == pi):
            dangling = dangling if (dangling and dangling[0] == pi) else None
    return found


def cut_schemes(src, pages, outroot, pid, numbers=None):
    """Write scheme.pdf/png for each question; returns {question: [labels]}. numbers: question numbers
    that may appear (a task scheme restarts its own numbering per Part)."""
    doc = pymupdf.open(src)
    if pages:
        doc.select(pages)
    os.makedirs(outroot, exist_ok=True)
    by_q = {}
    for n, label, pieces in tables(doc):
        if numbers is None or n in numbers:
            by_q.setdefault(n, []).append((label, pieces))
    for n, blocks in by_q.items():
        od = os.path.join(outroot, f'{pid}_Q{n}')
        os.makedirs(od, exist_ok=True)
        for f in os.listdir(od):
            if re.fullmatch(r'scheme-\d+\.png', f):
                os.remove(os.path.join(od, f))
        out = pymupdf.open()
        for label, pieces in blocks:
            w = max(r.width for _, r in pieces)
            pg = out.new_page(width=w, height=sum(r.height for _, r in pieces))
            y = 0
            for pi, r in pieces:  # a header from the page before is stacked above its rows
                pg.show_pdf_page(pymupdf.Rect(0, y, r.width, y + r.height), doc, pi, clip=r)
                y += r.height
        out.subset_fonts()
        out.save(os.path.join(od, 'scheme.pdf'), garbage=4, deflate=True)
        for i, pg in enumerate(out):
            pg.get_pixmap(matrix=pymupdf.Matrix(2, 2), alpha=False).save(os.path.join(od, f'scheme-{i + 1}.png'))
        out.close()
    write_json(os.path.join(outroot, f'{pid}.schemes.json'), {str(n): [b[0] for b in v] for n, v in sorted(by_q.items())})
    return {n: [b[0] for b in v] for n, v in by_q.items()}


QLABEL = re.compile(r'^Q?(\d{1,2})\.?(\(.*|[a-h](\(.*)?)?$')
LABEL_ANY = re.compile(r'^Q?\d{1,2}\b')
QWORDS = {'Question', 'Questions', 'Qu', 'Qu.', 'Qn', 'Qn.', 'Q', 'Q.', 'Que', 'Que.', 'Ques', 'Ques.', 'Number', 'No.', 'No'}
QGLUED = re.compile(r'^(?:Qu|Qn|Que|Ques|Question)\.?(\d{1,2})$')  # 'Qu6': the header word and number run together


def isq(t):
    return t in QWORDS or t.startswith('Que') or bool(QGLUED.match(t))


def _scheme_heads(page, words):
    """[(top, question-column words below the header)] for each 'Question | Scheme | Marks' header row on
    the page. The header may span two lines ('Question / Number') and the question column may be headed
    'Qu', 'Question' or nothing at all."""
    heads = []
    rules = [(it[1].x, min(it[1].y, it[2].y), max(it[1].y, it[2].y)) for d in page.get_drawings() for it in d['items']
             if it[0] == 'l' and abs(it[1].x - it[2].x) < 0.8 and abs(it[1].y - it[2].y) > 10] + \
            [(it[1].x0, it[1].y0, it[1].y1) for d in page.get_drawings() for it in d['items']
             if it[0] == 're' and it[1].width < 2 and it[1].height > 10]
    for s in sorted(words, key=lambda w: w[1]):
        if s[4] not in ('Scheme', 'Schemes', 'Answer', 'Answers'):
            continue
        row = [x for x in words if abs(x[1] - s[1]) < 10]
        # 'Marks' (or 'Mark'), or the 'AOs' column after it when 'Marks' is clipped to 'M' or split
        if not [x for x in row if x[4].rstrip('s') in ('Mark', 'AO') and x[0] > s[2] + 40]:
            continue
        qw = [x for x in words if isq(x[4]) and x[2] < s[0] - 5 and abs(x[1] - s[1]) < 14]
        if s[4].startswith('Answer') and not (qw and [x for x in row if x[4].rstrip('s') == 'AO' and x[0] > s[2]]):
            continue  # 'Qu | Answer | Marks | AO'; a stray 'Question | Answer | Mark' page of another subject is not one
        grew = bool(qw)
        while grew:  # a narrow column wraps its header: 'Que / stio / n'
            grew = False
            for x in words:
                if x not in qw and re.match(r'^[a-z]{1,5}$', x[4]) and 0 < x[1] - max(q[1] for q in qw) < 16 and \
                        min(q[0] for q in qw) - 10 < x[0] < max(q[2] for q in qw):
                    qw.append(x)
                    grew = True
        band = row + qw
        top, bottom = min(x[1] for x in band), max(min(x[3], x[1] + 16) for x in band)
        if heads and abs(heads[-1][0] - top) < 14:
            continue
        if qw:
            c0, c1 = min(x[0] for x in qw) - 30, max(x[2] for x in qw) + 15
        else:
            c0, c1 = 0, min(s[0] - 40, 140)
        # the rule drawn down the right of the question column: a table or diagram in the scheme column
        # can reach left of the header's word box + 15, but never across that rule
        mid = (top + bottom) / 2
        edge = [x for x, y0, y1 in rules if qw and y0 <= mid <= y1 and max(q[0] for q in qw) + 10 < x < s[0] - 5]
        if edge:
            c1 = min(c1, min(edge))
        beside = None  # 'Question 10': the number written on the header row
        for q in qw:
            g = QGLUED.match(q[4])
            if g:
                beside = int(g.group(1))
            for x in sorted(row, key=lambda x: x[0]):
                if q[2] < x[0] < q[2] + 40 and re.match(r'^\d{1,2}$', x[4]):
                    beside = int(x[4])
        heads.append((top, bottom, c0, c1, beside, {x[:5] for x in qw}))
    return heads


WAYWORDS = {'way', 'method', 'alt', 'alternative', 'case', 'option'}


def _label(words, y0, y1, c0, c1, skip=()):
    """The question number first in the question column between y0 and y1, or None. skip: header words."""
    col = sorted([w for w in words if y0 < w[1] < y1 and c0 <= w[0] < c1
           and not isq(w[4]) and w[:5] not in skip], key=lambda w: (w[1], w[0]))
    if not col:
        return None, False
    x = min(w[0] for w in col)  # the number is the leftmost thing in its row
    col = [w for w in col if w[0] < x + 25]
    after_way = {w[:7] for w in col for v in col if v[5:7] == w[5:7] and v[7] == w[7] - 1
                 and v[4].rstrip(':').lower() in WAYWORDS}
    for w in col:  # a note may come first ('N.B. ...'); a part label '(c)' means the question goes on
        if w[:7] in after_way:
            continue  # 'Way 2', 'Method 3', 'Alt 2': another way of the same question, not question 2
        m = QLABEL.match(w[4])
        if m:
            return int(m.group(1)), True
        if w[4].startswith('('):
            break
    return None, True


def _page_starts(doc):
    """(words per page, {page index: [top of each question's header]})."""
    pages = []
    for page in doc:
        words = page.get_text('words')
        text = ' '.join(w[4] for w in words)
        if not words or ('Pearson Education Limited' in text and len(words) < 60):
            words = []  # blank page or the closing company notice
        pages.append(words)
    # every header with the number written first in its question column (beside it, under it, or at the
    # top of the next page when the header ends a page); questions are numbered 1, 2, 3 ... in order
    # A question may open with its own title line ('Question 15', general points) above its header.
    starts, expected = {}, 1
    for pi, words in enumerate(pages):
        h = doc[pi].rect.height
        events = []
        for top, bottom, c0, c1, beside, hdr in _scheme_heads(doc[pi], words):
            n, seen = (beside, True) if beside else _label(words, top - 2, bottom + 55, c0, c1, hdr)
            if not seen:  # a tall first row prints its number half-way down: the first thing in the column
                below = [t for t, *_ in _scheme_heads(doc[pi], words) if t > bottom]
                n, seen = _label(words, bottom, min(below + [h - 40]), c0, c1, hdr)
            if not seen and bottom > h - 110:
                for pj in range(pi + 1, min(pi + 3, len(pages))):
                    if pages[pj]:
                        nh = _scheme_heads(doc[pj], pages[pj])
                        y0 = nh[0][1] if nh and nh[0][0] < 120 else 0
                        n, _ = _label(pages[pj], y0, y0 + 120, c0, c1)
                        break
            events.append((top, n))
        lines = {}
        for w in words:
            lines.setdefault(w[5:7], []).append(w)
        for ln in lines.values():
            m = re.match(r'^Question (\d{1,2})$', ' '.join(w[4] for w in ln))
            if m and not [e for e in events if abs(e[0] - ln[0][1]) < 10]:
                events.append((min(w[1] for w in ln), int(m.group(1))))
        cells = [d['rect'] for d in doc[pi].get_drawings()]
        for top, n in sorted(events):
            if n == expected:
                # cut at the top of the header's drawn cell (its shading and top rule), not at its words
                # (a cell that ends just under the header's words is the last row of the question before)
                edge = [r.y0 for r in cells if top - 20 < r.y0 <= top and r.y1 >= top - 1
                        and not (r.height > 3 and r.y1 < top + 5)]
                starts.setdefault(pi, []).append(min(edge + [top]) - 1)
                expected += 1
    return pages, starts


FOOTER = re.compile(r'Pearson Education Limited|Registered company number|registered office', re.I)
DATE = re.compile(r'\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+(19|20)\d\d\b')
MARK_CODE = re.compile(r'^\(?[a-z]?\)?\s*(d{0,3}[MABE]\d|B\d|SC|NB|N\.B\.?)', re.I)


def _lines(words, skip=()):
    """Text lines of a page, top to bottom: (y0, y1, x0, x1, text, words)."""
    lines = {}
    for w in words:
        if w[:7] not in skip:
            lines.setdefault(w[5:7], []).append(w)
    out = [(min(w[1] for w in ln), max(w[3] for w in ln), min(w[0] for w in ln), max(w[2] for w in ln),
            ' '.join(w[4] for w in sorted(ln, key=lambda w: w[0])), ln) for ln in lines.values()]
    return sorted(out, key=lambda l: (l[0], l[2]))


def _skipped(page, words):
    """Words that belong to no question: 'Section B: Mechanics' headings, the Pearson registered-office
    footer and a signature line ('Greg Attwood 23rd Oct 2021') under everything else on the page."""
    skip = set()
    lines = _lines(words)
    for y0, y1, x0, x1, t, ln in lines:
        if (len(ln) <= 6 and ln[0][4].lower() == 'section') or FOOTER.search(t):
            skip |= {w[:7] for w in ln}
    rest = [l for l in lines if not ({w[:7] for w in l[5]} & skip)]
    if rest:
        y0, y1, x0, x1, t, ln = max(rest, key=lambda l: l[1])
        if DATE.search(t) and len(ln) <= 7 and not [l for l in rest if l[5] is not ln and l[0] > y1 - 2]:
            skip |= {w[:7] for w in ln}
    return skip


def _is_prose(lines):
    return any(sum(bool(re.search('[A-Za-z]{2,}', w[4])) for w in l[5]) >= 5 for l in lines)


def _lead_ins(doc, pages, starts, skips):
    """Move a question's start up to take the lines printed for it before its header:
    - a note between the top of the page and the header ('In Q11 there are a lot of parts ...', 'If they
      use g = 9.81 ... penalise once for whole question'), when nothing of the question before is on
      that page above it;
    - a heading left alone at the foot of the page before ('Via firstly integrating'), when the header
      opens the next page: a heading heads what follows it, so it is the next question's."""
    flat = [(pi, y) for pi in sorted(starts) for y in starts[pi]]
    for n, (pi, y) in enumerate(flat, 1):
        if n == 1:
            continue
        page, words = doc[pi], pages[pi]
        above = [l for l in _lines(words, skips[pi]) if l[1] <= y + 1]
        cells = [d['rect'] for d in page.get_drawings() if d['rect'].height > 1 and d['rect'].y1 <= y + 1]
        if above:
            block = [above[-1]]
            for l in reversed(above[:-1]):
                if block[0][0] - l[1] < 26:
                    block.insert(0, l)
                else:
                    break
            if len(block) == len(above) and y - block[-1][1] < 40 and _is_prose(block) and \
                    not [r for r in cells if r.y0 < block[-1][1]]:
                starts[pi][starts[pi].index(y)] = block[0][0] - 4
            continue
        if y > 130 or pi == 0 or not pages[pi - 1]:
            continue
        prev = doc[pi - 1]
        lines = [l for l in _lines(pages[pi - 1], skips[pi - 1]) if l[1] < prev.rect.height - 20]
        if len(lines) < 2:
            continue
        y0, y1, x0, x1, t, ln = lines[-1]
        if lines[-2][1] > y0 - 8 or len(ln) > 6 or re.search(r'\d', t) or MARK_CODE.match(t) or \
                not re.search('[A-Za-z]{3}', t):
            continue
        spans = [s for b in prev.get_text('dict')['blocks'] for l in b.get('lines', []) for s in l['spans']
                 if s['text'].strip() and pymupdf.Rect(s['bbox']).intersects(pymupdf.Rect(x0, y0, x1, y1))]
        bold = spans and all('Bold' in s['font'] or s['flags'] & 16 for s in spans)
        below = [d['rect'] for d in prev.get_drawings() if d['rect'].y1 > y1 - 1 and d['rect'].y0 < prev.rect.height - 20]
        under = [r for r in below if r.height < 3 and r.y0 < y1 + 6 and r.x0 < x1 and r.x1 > x0]
        pics = [b for b in prev.get_text('dict')['blocks'] if b['type'] == 1 and b['bbox'][3] > y1]
        if (bold or under) and not pics and len(below) == len(under):
            starts[pi].remove(y)
            starts.setdefault(pi - 1, []).append(y0 - 4)
            starts[pi - 1].sort()


def cut_page_schemes(src, outroot, pid, numbers=None):
    """A level mark schemes: every question starts with a 'Question | Scheme | Marks | AOs' header and runs,
    notes included, until the next question's header (often mid-page, under the last notes of the question
    before). Each page piece is cropped to its content and kept as one page of <pid>_Q<n>/scheme.pdf
    (scheme-<i>.png). Returns {n: [source pages]}."""
    doc = pymupdf.open(src)
    pages, starts = _page_starts(doc)
    skips = [_skipped(page, pages[pi]) for pi, page in enumerate(doc)]
    _lead_ins(doc, pages, starts, skips)
    owner, current = {}, 0
    for pi, page in enumerate(doc):
        words = pages[pi]
        pictures = [pymupdf.Rect(b['bbox']) for b in page.get_text('dict')['blocks'] if b['type'] == 1]
        # a page holding only a picture (a Gantt chart printed as an image) goes on with the question before
        drawn = not page.get_text('words') and [r for r in pictures if r.width > 100 and r.height > 100]
        if not words and not drawn:
            continue
        headings = skips[pi]
        cuts = [(0, current)] + [(y, None) for y in starts.get(pi, [])]
        # a last line printed right on the next header's top rule (descenders reach it): the cut is made at
        # the rule itself, the line kept whole above it and none of it shown over the header
        tight = {y for y, _ in cuts[1:] if [w for w in words if w[:7] not in headings and w[1] < y - 4 and y - 1 < w[3] < y + 3]}
        for k, (y0, n) in enumerate(cuts):
            if k:
                current += 1
            n = current
            y1 = cuts[k + 1][0] if k + 1 < len(cuts) else page.rect.height
            if not n:
                continue
            top = (y0 + 0.95 if y0 in tight else y0) if k else 0
            lim = y1 + 0.95 if y1 in tight else y1 - 1  # where this piece stops
            inside = lambda b: b.y0 >= top and b.y1 <= (lim + 0.5 if y1 in tight else lim - 1) and b.y1 < page.rect.height - 20 and \
                b.height < page.rect.height * 0.9
            texts = [pymupdf.Rect(w[:4]) for w in words if w[:7] not in headings]
            if not [b for b in texts + (pictures if drawn else []) if inside(b) and b.height > 0]:
                continue  # nothing but a 'Section B: Mechanics' heading or rules
            # pictures too: a diagram under a 'Helpful diagram:' heading, below the last words of the page
            boxes = [b for b in texts + [d['rect'] for d in page.get_drawings()] + pictures if inside(b)]
            box = pymupdf.Rect(boxes[0])
            for b in boxes[1:]:
                box |= b
            if box.height < 12:
                continue
            raw_bottom = box.y1
            box = (box + (-4, -4, 4, 4)) & page.rect
            # the padding stops short of a footer or signature line just under the content
            low = [w[1] for w in words if w[:7] in headings and w[1] >= raw_bottom - 1 and w[0] < box.x1 and w[2] > box.x0]
            if low:
                box.y1 = min(box.y1, max(raw_bottom + 0.5, min(low) - 0.5))
            box.y0, box.y1 = max(box.y0, top), min(box.y1, lim)  # never show the question before or after
            own = [w for w in words if w[:7] not in headings and inside(pymupdf.Rect(w[:4]))]
            # a header row left alone at the foot of a page: stacked above the rows on the next page
            alone = bool(k and own and max(w[3] for w in own) - min(w[1] for w in own) < 30
                         and any(w[4] in ('Scheme', 'Schemes', 'Answer', 'Answers') for w in own)
                         and not [w for w in own if LABEL_ANY.match(w[4])])
            owner.setdefault(n, []).append((pi, box, alone))
    os.makedirs(outroot, exist_ok=True)
    result = {}
    for n, pieces in sorted(owner.items()):
        if numbers is not None and n not in numbers:
            continue
        qdir = os.path.join(outroot, f'{pid}_Q{n}')
        os.makedirs(qdir, exist_ok=True)
        for f in os.listdir(qdir):  # pictures left by an earlier run with more pages are not this scheme's
            if re.fullmatch(r'scheme-\d+\.png', f):
                os.remove(os.path.join(qdir, f))
        out = pymupdf.open()
        groups = []
        for pi, box, alone in pieces:
            if groups and groups[-1][-1][2] and groups[-1][-1][0] == pi - 1:
                groups[-1].append((pi, box, alone))
            else:
                groups.append([(pi, box, alone)])
        for i, g in enumerate(groups):
            pg = out.new_page(width=max(b.width for _, b, _ in g), height=sum(b.height for _, b, _ in g))
            y = 0
            for pi, box, _ in g:
                pg.show_pdf_page(pymupdf.Rect(0, y, box.width, y + box.height), doc, pi, clip=box)
                y += box.height
            pg.get_pixmap(dpi=150).save(os.path.join(qdir, f'scheme-{i + 1}.png'))
        out.save(os.path.join(qdir, 'scheme.pdf'), garbage=3, deflate=True)
        result[n] = [pi + 1 for pi, _, _ in pieces]
    write_json(os.path.join(outroot, f'{pid}.schemes.json'), {str(k): v for k, v in result.items()})
    return result
