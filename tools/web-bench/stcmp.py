# usage: stcmp.py <baseline.json> <new.json> [--show 40]
# Both files are st.py --full N outputs (a list of N selftest results).
# A leaf is "fixed" when every baseline run has the same value for it. The new runs must have that same value in every run.
# Prints the fixed leaves that changed, grouped by test, and the tests that pass/fail in each new run.
import sys, json, argparse
sys.stdout.reconfigure(encoding='utf-8')
SKIP = ('sec', 'ms', 'T0', 'dur')   # wall-clock leaves, never fixed


def leaves(o, p=''):
    if isinstance(o, dict):
        for k, v in o.items():
            yield from leaves(v, p + '/' + str(k))
    elif isinstance(o, list):
        for i, v in enumerate(o):
            yield from leaves(v, p + '/' + str(i))
    else:
        yield p, o


def flat(r):
    return {p: v for p, v in leaves(r) if p.rsplit('/', 1)[-1] not in SKIP}


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('base'); ap.add_argument('new'); ap.add_argument('--show', type=int, default=40)
    a = ap.parse_args()
    B = [flat(r) for r in json.load(open(a.base, encoding='utf-8'))]
    N = [flat(r) for r in json.load(open(a.new, encoding='utf-8'))]
    fixed = {p: v for p, v in B[0].items() if all(p in b and b[p] == v for b in B)}
    bad = {}
    for p, v in fixed.items():
        got = [n.get(p, '<missing>') for n in N]
        if any(g != v for g in got):
            bad.setdefault(p.split('/')[1], []).append((p, v, got))
    for i, n in enumerate(N):
        fails = [p.split('/')[-1] for p, v in n.items() if p.startswith('/PASS/') and not v]
        print('run', i + 1, 'ALL_PASS' if n.get('/ALL_PASS') else 'FAIL', fails)
    newkeys = sorted({p.split('/')[1] for n in N for p in n} - {p.split('/')[1] for b in B for p in b})
    print('fixed leaves in baseline:', len(fixed), '| changed:', sum(len(v) for v in bad.values()), 'in', len(bad), 'tests | new top-level keys:', newkeys)
    for t in sorted(bad):
        print('==', t, len(bad[t]))
        for p, v, got in bad[t][:a.show]:
            print('  ', p, 'base', json.dumps(v, ensure_ascii=False), 'new', json.dumps(got, ensure_ascii=False))
    sys.exit(1 if bad else 0)
