"""Small helpers shared by the cutter modules."""
import json
import re

ROMAN = ['i', 'ii', 'iii', 'iv', 'v', 'vi']


def index_paper(p):
    """Add the row look-ups every module uses."""
    p['byid'] = {r['id']: r for r in p['rows']}
    p['index'] = {r['id']: i for i, r in enumerate(p['rows'])}
    return p


def norm_label(label, number):
    """Catalogue label ('7b(i)') -> printed label ('b(i)'), '' for the whole question."""
    l = label
    if l == str(number):
        return ''
    if l.startswith(str(number)) and len(l) > len(str(number)) and not l[len(str(number))].isdigit():
        l = l[len(str(number)):]
    return l


def split_label(l):
    m = re.match(r'^([a-h])?(?:\(?(i{1,3}|iv|v|vi)\)?)?$', l)
    if not m:
        return l, None
    return m.group(1) or '', m.group(2)


def expand_ranges(paper, ranges):
    ids = []
    for a, b in ranges:
        i, j = paper['index'][a], paper['index'][b]
        if j < i:
            i, j = j, i
        ids.extend(r['id'] for r in paper['rows'][i:j + 1])
    seen = set()
    out = []
    for x in ids:
        if x not in seen:
            seen.add(x)
            out.append(x)
    return out


def shrink_row(b):
    h = b[3] - b[1]
    return [b[0] + 0.5, b[1] + 0.25 * h, b[2] - 0.5, b[3] - 0.2 * h]


def contains(c, b, tol=1.0):
    return b[0] >= c[0] - tol and b[1] >= c[1] - tol and b[2] <= c[2] + tol and b[3] <= c[3] + tol


def inter_area(c, b):
    w = min(c[2], b[2]) - max(c[0], b[0])
    h = min(c[3], b[3]) - max(c[1], b[1])
    return max(0, w) * max(0, h)


def safe(label):
    return re.sub(r'[^A-Za-z0-9]+', '-', label.replace('(', '').replace(')', '')).strip('-') or 'x'


def write_json(path, data):
    with open(path, 'w') as f:
        json.dump(data, f, indent=1)


def write_text(path, text):
    with open(path, 'w') as f:
        f.write(text)
