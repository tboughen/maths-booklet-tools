#!/usr/bin/env python3
"""Compare a new cut with a reviewed earlier cut of the same paper (regression check).

  python3 -I compare.py NEW_DIR REF_DIR PAPER_ID [PAPER_ID ...]

NEW_DIR/<id>/units.json from cut.py; REF_DIR/<id>/units.json from the November 2026 production cut.
A unit agrees when it exists in both with the same pages and every crop edge within 3 pt. Prints the
disagreements and a summary line per paper."""
import json, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from papercut.catalogue import canon

TOL = 3.0


def key(u):
    if u['kind'] != 'part':
        return u['key']
    return f"Q{u['q']}:" + '+'.join(sorted(canon(m, u['q']) for m in u['members']))


def load(d, pid):
    return {key(u): u for u in json.load(open(os.path.join(d, pid, 'units.json')))['units']}


def same(a, b):
    sa = sorted((s['page'], s['crop']) for s in a['segments'])
    sb = sorted((s['page'], s['crop']) for s in b['segments'])
    if [p for p, _ in sa] != [p for p, _ in sb]:
        return 'pages %s vs %s' % ([p for p, _ in sa], [p for p, _ in sb])
    for (p, ca), (_, cb) in zip(sa, sb):
        d = max(abs(x - y) for x, y in zip(ca, cb))
        if d > TOL:
            return f'p{p} edge off by {d:.1f} pt'
    return None


def main(new, ref, pids):
    tot = agree = 0
    for pid in pids:
        A, B = load(new, pid), load(ref, pid)
        bad = []
        for k in sorted(set(A) | set(B)):
            if k not in A:
                bad.append((k, 'missing in new cut'))
            elif k not in B:
                bad.append((k, 'not in reference'))
            else:
                why = same(A[k], B[k])
                if why:
                    bad.append((k, why))
        n = len(set(A) | set(B))
        tot += n
        agree += n - len(bad)
        flagged = {k for k, u in A.items() if u['flags']} | {f"Q{u['q']}" for u in A.values() if u['flags']}
        print(f'{pid}: {n - len(bad)}/{n} agree')
        for k, why in bad:
            print(f'   {k}: {why}{"  (flagged)" if k in flagged or k.split(":")[0].split("-")[0] in flagged else ""}')
    print(f'ALL: {agree}/{tot} units agree ({100 * agree / max(tot, 1):.1f}%)')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2], sys.argv[3:])
