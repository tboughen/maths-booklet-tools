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


QLABEL = re.compile(r'^(\d+)\s*(\(.*)?$')


def cut_page_schemes(src, outroot, pid, numbers=None):
    """A level mark schemes: every question starts with a 'Question | Scheme | Marks | AOs' header and runs,
    notes included, until the next question's header (often mid-page, under the last notes of the question
    before). Each page piece is cropped to its content and kept as one page of <pid>_Q<n>/scheme.pdf
    (scheme-<i>.png). Returns {n: [source pages]}."""
    doc = pymupdf.open(src)
    owner, current = {}, None
    for pi, page in enumerate(doc):
        words = page.get_text('words')
        text = ' '.join(w[4] for w in words)
        if not words or ('Pearson Education Limited' in text and len(words) < 60):
            continue  # blank page or the closing company notice
        heads = []
        for w in words:
            row = [x for x in words if abs(x[1] - w[1]) < 4]
            if w[4] in ('Question', 'Qu', 'Qu.') and w[0] < 120 and \
                    {'Scheme', 'Marks', 'Mark'} & {x[4] for x in row} and \
                    not [x for x in row if x[0] < w[0] - 2]:
                # the number is beside 'Qu' on the header row, or first in the question column under it
                beside = [x for x in row if w[2] < x[0] < w[2] + 30]
                below = sorted([x for x in words if w[3] - 2 < x[1] < w[3] + 40 and x[0] < w[0] + 45],
                               key=lambda x: (x[1], x[0]))
                m = None
                for cand in beside[:1] + below[:1]:
                    m = m or QLABEL.match(cand[4])
                n = int(m.group(1)) if m else None
                if n is not None and current is not None and n not in (current, current + 1):
                    n = None  # a number in the scheme text, not a new question
                heads.append((w[1], n))
        cuts = [(0, current)] + heads
        for k, (y0, n) in enumerate(cuts):
            n = n if n is not None else current
            y1 = cuts[k + 1][0] if k + 1 < len(cuts) else page.rect.height
            current = n
            if n is None:
                continue
            top = y0 - 6 if k else 0
            boxes = [pymupdf.Rect(w[:4]) for w in words] + [d['rect'] for d in page.get_drawings()]
            boxes = [b for b in boxes if b.y0 >= top and b.y1 <= y1 - 2 and b.y1 < page.rect.height - 20
                     and b.height < page.rect.height * 0.9]
            if not [b for b in boxes if b.height > 0]:
                continue
            box = pymupdf.Rect(boxes[0])
            for b in boxes[1:]:
                box |= b
            if box.height < 12:
                continue
            owner.setdefault(n, []).append((pi, (box + (-4, -4, 4, 4)) & page.rect))
    os.makedirs(outroot, exist_ok=True)
    result = {}
    for n, pieces in sorted(owner.items()):
        if numbers is not None and n not in numbers:
            continue
        qdir = os.path.join(outroot, f'{pid}_Q{n}')
        os.makedirs(qdir, exist_ok=True)
        out = pymupdf.open()
        for i, (pi, box) in enumerate(pieces):
            pg = out.new_page(width=box.width, height=box.height)
            pg.show_pdf_page(pg.rect, doc, pi, clip=box)
            pg.get_pixmap(dpi=150).save(os.path.join(qdir, f'scheme-{i + 1}.png'))
        out.save(os.path.join(qdir, 'scheme.pdf'), garbage=3, deflate=True)
        result[n] = [pi + 1 for pi, _ in pieces]
    write_json(os.path.join(outroot, f'{pid}.schemes.json'), {str(k): v for k, v in result.items()})
    return result
