"""Code-only segmentation: which text lines make up each question, stem and part.

cut(paper) -> {'questions': [{number, ranges, stem, parts: [{label, ranges, context, requires}], flags}]}
in the same line-range form the model reviewer writes, so either can feed geometry.Paper.

It finds question starts (a bold number at the left margin, in sequence), ends each question at its
"Total for Question N" line (GCSE, A level, ELC tests) or, where a paper has none (ELC tasks), at the
last line before the next question, "Total for Part" or "TOTAL FOR TASK/PAPER". Every question gets
`flags`: reasons a reviewer should look at it. Unflagged questions need no model time.
"""
import re

LETTER = re.compile(r'^(?:(\d+)\s+)?\(([a-h])\)\s*(?:\((i{1,3}|iv|v|vi)\))?')
ROMANL = re.compile(r'^(?:(\d+)\s+)?\((i{1,3}|iv|v|vi)\)')
QSTART = re.compile(r'^(\d+)\b\.?')  # A level prints '12.'
MARKER = re.compile(r'^[*\u02e0]+\s*')  # problem-solving sets print '*12.', '*\u02e0 1.' (crossover/calculator markers)
# words that tie a part to an earlier one
REF_PART = re.compile(r'part \(([a-h])\)(?:\s*\((i{1,3}|iv|v)\))?', re.I)
REF_ROMAN = re.compile(r'answer to \((i{1,3}|iv|v)\)', re.I)
NEEDS_ANSWER = re.compile(r'(your (answer|graph|diagram|table|drawing|line|curve|sketch|working)|use your|hence)', re.I)
REF_ANY = re.compile(r'\b(hence|previous(ly)?|earlier|(shown|given|found|from|in|see) above)\b', re.I)
CONTINUED = re.compile(r'^Question \d+ continued\.?$', re.I)  # October 2021 prints 'continued.'
HEADING = re.compile(r'^(Question \d+ continued\.?|Part \d+( \(.*\))?|TASK:.*|Task\s*[–-].*|Section [A-Z0-9]+.*)$', re.I)
FURNITURE = re.compile(r'^(DO NOT WRITE IN THIS AREA|\.+|_+|Turn over|BLANK PAGE|Answer ALL questions.*|'
                       r'Write your answers in the spaces provided\.?|TOTAL FOR (PAPER|TASK).*)$', re.I)


def lead_start(rows, k, floor):
    """Index just above the rows printed over question start k that belong to it (superscripts, a
    lead-in like "Ask your teacher for some counters."): the previous question ends there."""
    j = k
    while j - 1 > floor and rows[j - 1]['page'] == rows[k]['page'] and rows[j]['bbox'][1] - rows[j - 1]['bbox'][3] < 20:
        t = rows[j - 1]['text'].strip()
        if FURNITURE.match(t) or HEADING.match(t) or boundary(rows[j - 1]) or rows[j - 1]['total'] or rows[j - 1]['mark']:
            break
        j -= 1
    return j - 1


def boundary(r):
    return bool(r.get('part_total') or r.get('paper_total'))


def cut(paper, first_page=None):
    rows = paper['rows']
    n = len(rows)
    if first_page is None:
        first_page = 2 if len(paper['pages']) > 1 else 1
    starts = []
    expect = 1
    # Word-made papers (Emporium practice tests) draw no page frame (frame_of falls back to 30 pt; a big
    # diagram can pass for one), and print numbers at 44-45 pt or at the 72 pt body margin
    fallback = [p for p in paper['pages'] if list(p['frame'][:3]) == [30, 30, p['w'] - 30]]  # bottom may end above a footer
    frameless = len(fallback) * 2 > len(paper['pages'])
    for k, r in enumerate(rows):
        if r['page'] < first_page:
            continue
        m = QSTART.match(MARKER.sub('', r['text']))
        fr = paper['pages'][r['page'] - 1]['frame']
        # Word-made papers (Emporium practice tests) draw no page frame, so the frame is the 30 pt fallback and
        # their numbers sit at 44-45 pt, or at the 72 pt body margin on some pages
        if m and r['boldfirst'] and int(m.group(1)) == expect and \
                (r['x0first'] - fr[0] < 15 or (frameless and r['x0first'] < 76)):
            starts.append((k, expect))
            expect += 1
    uses_totals = any(r['total'] for r in rows)
    qs = []
    prev_end = -1
    for si, (k, num) in enumerate(starts):
        flags = []
        q_notes = []
        stop = starts[si + 1][0] if si + 1 < len(starts) else n
        end = None
        for j in range(k, stop):
            if rows[j]['total'] and rows[j]['total'][0] == num:
                end = j
                break
            if boundary(rows[j]):
                stop = j
                break
        if end is not None:
            # A level: pages headed "Question N continued" that hold only ruled answer lines are left out
            cont = [j for j in range(k, end) if CONTINUED.match(rows[j]['text'].strip())]
            if cont and all(CONTINUED.match(rows[j]['text'].strip()) or FURNITURE.match(rows[j]['text'].strip())
                            for j in range(cont[0], end)):
                last = cont[0] - 1
                while last > k and FURNITURE.match(rows[last]['text'].strip()):
                    last -= 1
                q_notes.append(f'{len({rows[j]["page"] for j in cont})} continuation page(s) of answer lines left out')
                end = last
        if end is None:
            if uses_totals:
                flags.append('no "Total for Question" line found')
            end = stop - 1
            if si + 1 < len(starts):
                # without a Total line, the next question's superscripts and lead-in are not ours
                end = min(end, lead_start(rows, starts[si + 1][0], k))
            while end > k and (FURNITURE.match(rows[end]['text'].strip()) or boundary(rows[end])):
                end -= 1
        # rows just above the start row (numerators, superscripts, roots) belong to this question
        k0 = k
        while k0 - 1 > prev_end and rows[k0 - 1]['page'] == rows[k]['page'] and not rows[k0 - 1]['total'] \
                and rows[k]['bbox'][1] - rows[k0 - 1]['bbox'][3] < 4 and rows[k0 - 1]['bbox'][1] > rows[k]['bbox'][1] - 25:
            k0 -= 1
        # a lead-in printed above the number ("Ask your teacher for some counters.") belongs to this question
        lead = k0
        while si and lead - 1 > prev_end and rows[lead - 1]['page'] == rows[k]['page'] \
                and rows[lead]['bbox'][1] - rows[lead - 1]['bbox'][3] < 20:
            t = rows[lead - 1]['text'].strip()
            if FURNITURE.match(t) or HEADING.match(t) or boundary(rows[lead - 1]) or rows[lead - 1]['total'] or rows[lead - 1]['mark']:
                break
            lead -= 1
        if lead < k0:
            q_notes.append('lead-in line(s) above the question number kept with it')
            k0 = lead
        if not uses_totals and si and not any(boundary(rows[j]) for j in range(starts[si - 1][0], k)):
            # ELC tasks: questions in one Part often build on the one before (same person, same shapes)
            flags.append(f'may need question {starts[si - 1][1]} as context (same task part)')
        q = {'number': num, 'ranges': [[rows[k0]['id'], rows[end]['id']]], 'stem': [], 'parts': [], 'flags': flags, 'notes': q_notes}
        marks = [rows[x]['mark'] for x in range(k, end + 1) if rows[x]['mark']]
        if rows[end]['total'] and marks and sum(marks) != rows[end]['total'][1]:
            flags.append(f'grey marks {marks} do not add up to the total {rows[end]["total"][1]}')
        labels = []
        letter = ''
        fx0 = paper['pages'][rows[k]['page'] - 1]['frame'][0]  # label positions measured from the page frame
        for j in range(k, end + 1):
            t = rows[j]['text']
            if j == k:
                t = QSTART.sub('', MARKER.sub('', t), count=1).strip()
                t = re.sub(r'^\*?\.?\s*', '', t) if t[:1] in '*.' else t  # '3*. ...'
            m = LETTER.match(t)
            if m and rows[j]['x0first'] - fx0 < 105 and letter and m.group(2) <= letter and labels \
                    and labels[-1][1] == letter and rows[j]['x0first'] > rows[labels[-1][0]]['x0first'] + 8 \
                    and not any(rows[x]['mark'] for x in range(labels[-1][0], j)):
                # '(c)' wrapped to the start of a line inside running text ("the value found in / (c) to
                # approximate ..."): an earlier letter while the current part has no mark yet is a reference
                m = None
            if m and rows[j]['x0first'] - fx0 < 105:
                letter = m.group(2)
                lab = letter + (f'({m.group(3)})' if m.group(3) else '')
                labels.append((j, lab))
                continue
            m = ROMANL.match(t)
            if m and m.group(2) == 'i' and letter == 'h' and labels and labels[-1][1] == 'h' and \
                    abs(rows[j]['x0first'] - rows[labels[-1][0]]['x0first']) < 3 and \
                    any(rows[x]['mark'] for x in range(labels[-1][0], j)):
                # '(i)' after a finished part (h), printed where the letters are: part i, not h(i)
                letter = 'i'
                labels.append((j, 'i'))
                continue
            if m and rows[j]['x0first'] - fx0 < 125:
                lab = (letter + f'({m.group(2)})') if letter else m.group(2)
                # a bare letter label immediately followed by (i): the letter row has no mark -> replace
                if labels and labels[-1][1] == letter and not any(rows[x]['mark'] for x in range(labels[-1][0], j)):
                    if m.group(2) == 'i':
                        labels[-1] = (labels[-1][0], lab)
                    else:
                        # '(a) Find (i) ...' then '(ii) ...': the letter row holds (i); (i) and (ii) share a mark
                        labels[-1] = (labels[-1][0], f'{letter}(i)')
                        labels.append((j, lab))
                else:
                    labels.append((j, lab))
        letters = [l[1][0] for l in labels if l[1][0] in 'abcdefgh' or (l[1] == 'i' and any(x[1][0] == 'h' for x in labels))]
        uniq = sorted(set(letters), key=letters.index)
        if uniq and uniq != [chr(97 + i) for i in range(len(uniq))]:
            flags.append(f'part letters out of order: {uniq}')
        if len(labels) == 1:
            flags.append(f'only one part label found ({labels[0][1]})')
            labels = []
        # a fraction's numerator printed just above a label line ("prove that k = 5/2") goes with that line
        adj = []
        for j, lab in labels:
            while j - 1 > k and rows[j - 1]['page'] == rows[j]['page'] and len(rows[j - 1]['text'].replace(' ', '')) <= 3 \
                    and not rows[j - 1]['mark'] and rows[j - 1]['bbox'][3] > rows[j]['bbox'][1] + 1:
                j -= 1
            adj.append((j, lab))
        labels = adj
        if labels:
            if labels[0][0] > k:
                q['stem'] = [[rows[k0]['id'], rows[labels[0][0] - 1]['id']]]
            part_end = None
            for li, (j, lab) in enumerate(labels):
                last = li + 1 == len(labels)
                nxt = labels[li + 1][0] if not last else end
                mk = None
                for x in range(j, nxt + (1 if last else 0)):
                    if rows[x]['mark']:
                        mk = x
                shared = False
                if last and rows[end]['total'] is None:
                    mk = end  # no Total line: working space and answer lines after the mark stay with the last part
                if mk is None:
                    nl = labels[li + 1][1] if not last else ''
                    if '(' in lab and '(' in nl and nl.split('(')[0] == lab.split('(')[0]:
                        shared = True  # (i) and (ii) printed with one mark between them: served together
                    else:
                        flags.append(f'part {lab} has no grey mark')
                    mk = nxt - 1
                first = j if part_end is None else part_end + 1
                if li == 0:
                    first = k0 if j == k else j
                ctx = ['stem'] if q['stem'] else []
                txt = ' '.join(rows[x]['text'] for x in range(first, mk + 1))
                for ref in REF_PART.findall(txt):
                    ctx.append(ref[0] + (f'({ref[1]})' if ref[1] else ''))
                for ref in REF_ROMAN.findall(txt):
                    ctx.append((lab[0] + f'({ref})') if lab[0] not in 'iv' else ref)
                if li and not [c for c in ctx if c != 'stem']:
                    m = REF_ANY.search(txt)
                    if m and m.group(0).lower() == 'hence':
                        ctx.append(labels[li - 1][1])  # "Hence" builds on the part just before
                    elif m:
                        flags.append(f'part {lab} may refer back ("{m.group(0)}")')
                need = sorted({c for c in ctx if c != 'stem'}) if NEEDS_ANSWER.search(txt) else []
                q['parts'].append({'label': lab, 'ranges': [[rows[first]['id'], rows[mk]['id']]],
                                   'context': ctx, 'requires': need, **({'shared_mark': True} if shared else {})})
                part_end = mk
        qs.append(q)
        prev_end = end
    found = {q['number'] for q in qs}
    totals = {r['total'][0] for r in rows if r['total']}
    missing = sorted(totals - found)
    return {'questions': qs, 'missing': missing}


def drop_lead_rule(paper, spec):
    """A Word-made paper's rule under a Total line ('______' typed as text) can fall to the top of the next page,
    where it opens the next question's lines: start the question (its stem or first part) on the line after."""
    rows = paper['rows']
    idx = {r['id']: i for i, r in enumerate(rows)}
    for q in spec['questions']:
        a = q['ranges'][0][0]
        i = idx[a]
        r = rows[i]
        if not re.fullmatch(r'_{10,}', r['text'].strip()) or i + 1 >= len(rows) or rows[i + 1]['page'] != r['page']:
            continue
        if [x for x in rows if x['page'] == r['page'] and x['bbox'][3] <= r['bbox'][1] + 1 and x is not r]:
            continue  # not the page's first line
        nxt = rows[i + 1]['id']
        for rg in [q['ranges'][0]] + [x['ranges'][0] for x in (q.get('stem') and [{'ranges': q['stem']}] or [])] + \
                [p_['ranges'][0] for p_ in q.get('parts') or []]:
            if rg[0] == a:
                rg[0] = nxt
    return spec
