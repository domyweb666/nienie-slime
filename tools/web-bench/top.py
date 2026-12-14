# v2.67 架構批第 1 片：亂玩 30 分鐘（模擬時間），每一格記 topState().all，看五個大狀態各佔多少、哪些時刻同時成立兩個以上。
# usage: python top.py <web 資料夾> [--min 30] [--seeds 6] [--port 8971] [--out top.json]
#        python top.py --read top.json          只重印彙整
# 每個種子一個 headless Chrome（同時跑）。種子決定從哪一隻、哪個場景開始，之後亂玩自己換隻、換材質（top.js）。
# 場景：day／night 是窗台（有黏牆、空中、路線），blue 是藍底懸空（有開場游進來；窗台上 intro 被 viewOver 關掉，進場是從上面掉下來）。
import sys, json, argparse, threading, functools, os, time, multiprocessing as mp
sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import st as ST

ZH = {'held': '被抓著', 'fright': '受驚', 'intro': '進場', 'sleep': '睡', 'self': '自己活動'}
ORDER = ['held', 'fright', 'intro', 'sleep', 'self']
# 種子 → (開始的那一隻, 場景)。十隻的順序：0 蜜蜜 1 薄荷 2 芋圓 3 桃桃 4 仙草 5 湯圓 6 蝶豆 7 汽水 8 布丁 9 珍奶
PLAN = [(0, 'day'), (1, 'day'), (5, 'night'), (2, 'day'), (3, 'blue'), (7, 'blue'), (9, 'day'), (4, 'blue'), (6, 'night'), (8, 'day')]


def pct(n, d): return '%5.1f%%' % (100 * n / d) if d else '   -  '


def report(O):
    O = [o for o in O if o.get('test') == 'TOP']
    bad = [o for o in O if o.get('err')]
    for o in bad: print('!! 種子', o['cfg']['seed'], '出錯：', o['err'])
    F = sum(o['val']['frames'] for o in O)
    print('種子 %d 個，共 %d 格（模擬 %.1f 分鐘）' % (len(O), F, F / 3600))
    for o in O:
        v = o['val']; g = v['gest']
        print('  種子 %d 場景 %s：%d 格；隻 %s；材質 %s' % (o['cfg']['seed'], o['cfg']['bg'], v['frames'], '、'.join(k[2:] for k in g if k.startswith('隻:')), '、'.join(k[3:] for k in g if k.startswith('材質:'))))
    # 動作和場面有沒有真的發生
    gest = {}; cover = {}
    for o in O:
        for k, n in o['val']['gest'].items():
            if ':' not in k: gest[k] = gest.get(k, 0) + n
        for k, n in o['val']['cover'].items(): cover[k] = cover.get(k, 0) + n
    print('\n亂玩的動作次數：' + '、'.join('%s %d' % kv for kv in sorted(gest.items(), key=lambda q: -q[1])))
    print('發生過的場面（次數）：' + '、'.join('%s %d' % kv for kv in sorted(cover.items(), key=lambda q: -q[1])))
    print('自己醒 %d 次、在手邊睡 %d 次、來找你 %d 次' % (sum(o['val']['selfWake'] for o in O), sum(o['val']['naps'] for o in O), sum(o['val']['e4'] for o in O)))
    # 一、每個大狀態佔多少時間
    print('\n一、每個大狀態佔多少時間（st，照優先順序贏的那個）')
    st = {k: sum(o['val']['st'].get(k, 0) for o in O) for k in ORDER}
    print('  %-8s %9s %7s   %s' % ('', '格數', '比例', '各種子比例'))
    for k in ORDER:
        print('  %s %9d %s   %s' % (ZH[k].ljust(5, '　'), st[k], pct(st[k], F), ' '.join(pct(o['val']['st'].get(k, 0), o['val']['frames']).strip() for o in O)))
    whys = {}
    for o in O:
        for k, n in o['val']['whys'].items(): whys[k] = whys.get(k, 0) + n
    print('  為什麼（why）前 24 名：')
    for k, n in sorted(whys.items(), key=lambda q: -q[1])[:24]: print('    %s %d 格（%s）' % (k, n, pct(n, F).strip()))
    # 二、同時成立兩個以上
    combo = {}
    for o in O:
        for k, n in o['val']['combo'].items(): combo[k] = combo.get(k, 0) + n
    multi = sum(n for k, n in combo.items() if '+' in k)
    print('\n二、同時成立兩個以上大狀態的時刻：%d 格（%s）' % (multi, pct(multi, F).strip()))
    for k, n in sorted(combo.items(), key=lambda q: -q[1]):
        if '+' in k: print('  %s：%d 格' % ('＋'.join(ZH[x] for x in k.split('+')), n))
    pair = {}
    for o in O:
        for k, p in o['val']['pair'].items():
            q = pair.setdefault(k, {'n': 0, 'max': 0, 'runs': 0, 'ex': [], 'top': None})
            if p['max'] > q['max']: q['top'] = p.get('top')
            q['n'] += p['n']; q['max'] = max(q['max'], p['max']); q['runs'] += p['runs']; q['ex'] += p['ex']
    print('  兩兩來看（哪兩個、總共幾格、幾段、最長連續幾格、前三個例子）：')
    for k, p in sorted(pair.items(), key=lambda q: -q[1]['n']):
        a, b = k.split('+')
        print('  %s＋%s：%d 格、%d 段、最長連續 %d 格（%.2f 秒）' % (ZH[a], ZH[b], p['n'], p['runs'], p['max'], p['max'] / 60))
        for e in p['ex'][:3] + ([p['top']] if p.get('top') and p['top'] not in p['ex'][:3] else []):
            print(('      最長那段：' if e is p.get('top') and e not in p['ex'][:3] else '') + '      種子 %d 第 %.2f 秒（動作 %s，這段 %d 格）；旗標：%s；LIFE.st %s；%s%s' % (e['seed'], e['t'], e['g'], e['len'], '、'.join(e['flags']) or '九個都沒開', e['life'], '；'.join(e['why']), '；標記 ' + '、'.join(e['tags']) if e['tags'] else ''))
    # 三、九個旗標兩兩同時成立
    names = O[0]['val']['nineNames']; M = [[sum(o['val']['nine'][i][j] for o in O) for j in range(9)] for i in range(9)]
    print('\n三、九個旗標兩兩同時成立的格數（對角線是那個旗標自己開著的格數）')
    print('  ' + ' ' * 9 + ''.join('%9s' % n for n in names))
    for i in range(9):
        print('  %-9s' % names[i] + ''.join('%9s' % (M[i][j] if j >= i else '') for j in range(9)))
    print('  不是 0 的組合：' + ('、'.join('%s＋%s %d' % (names[i], names[j], M[i][j]) for i in range(9) for j in range(i + 1, 9) if M[i][j]) or '沒有'))
    # 四、窗台和黏牆的標記，落在哪個大狀態
    tag = {}
    for o in O:
        for k, n in o['val']['tagSt'].items():
            g, s = k.split('@'); tag.setdefault(g, {})[s] = tag.setdefault(g, {}).get(s, 0) + n
    print('\n四、還沒定歸屬的標記，出現時 st 是哪個大狀態（格數）')
    for g in sorted(tag):
        tot = sum(tag[g].values())
        print('  %-11s 共 %7d 格：' % (g, tot) + '、'.join('%s %d（%s）' % (ZH[s], tag[g].get(s, 0), pct(tag[g].get(s, 0), tot).strip()) for s in ORDER if tag[g].get(s)))
    # 五、大狀態怎麼換
    tr = {}
    for o in O:
        for k, n in o['val']['trans'].items(): tr[k] = tr.get(k, 0) + n
    print('\n五、大狀態換來換去的次數（左邊換到上面）')
    print('  ' + '　' * 6 + ''.join('%8s' % ZH[k] for k in ORDER))
    for a in ORDER: print('  %s' % ZH[a].ljust(6, '　') + ''.join('%9s' % (tr.get(a + '>' + b, 0) if a != b else '-') for b in ORDER))
    # 六、旗標對不上的地方
    pr = {}
    for o in O:
        for k, p in o['val']['probe'].items():
            q = pr.setdefault(k, {'n': 0, 'max': 0, 'first': None})
            q['n'] += p['n']; q['max'] = max(q['max'], p['max'])
            if q['first'] is None and p['first']: q['first'] = dict(p['first'], seed=o['cfg']['seed'])
    print('\n六、旗標對不上的格數（只數，不判對錯）')
    for k, p in sorted(pr.items(), key=lambda q: -q[1]['n']):
        print('  %s：%d 格' % (k, p['n']) + (('，最大 %s，第一次在種子 %d 第 %.2f 秒（動作 %s）' % (p['max'], p['first']['seed'], p['first']['t'], p['first']['g'])) if p['n'] else ''))
    return 1 if bad else 0


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('webdir', nargs='?'); ap.add_argument('--min', type=float, default=30); ap.add_argument('--seeds', type=int, default=6)
    ap.add_argument('--port', type=int, default=8971); ap.add_argument('--out'); ap.add_argument('--read'); ap.add_argument('--sd0', type=int, default=1)
    a = ap.parse_args()
    if a.read: sys.exit(report(json.load(open(a.read, encoding='utf-8'))))
    if not a.webdir: ap.error('要給 web 資料夾')
    srv = ST.SV(('127.0.0.1', a.port), functools.partial(ST.Q, directory=a.webdir)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    pre = open(os.path.join(HERE, 'top.js'), encoding='utf-8').read(); t0 = time.time(); jobs = []
    for i in range(a.seeds):
        sl, bg = PLAN[i % len(PLAN)]
        cfg = {'seed': a.sd0 + i, 'slime': sl, 'bg': bg, 'min': a.min}
        jobs.append(ST.build(a.webdir, [''], [], 1, False, 0, pre.replace('__CFG__', json.dumps(cfg))))
    with mp.Pool(len(jobs)) as P: R = P.map(ST.run, [(a.webdir, j, a.port) for j in jobs], chunksize=1)
    O = [x for r in R for x in r]
    if a.out: json.dump(O, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False)
    for x in O:
        if 'err' in x and 'test' not in x: print('!! 頁面錯誤：', x['err'])
    rc = report(O); print('\nsecs', round(time.time() - t0)); srv.shutdown(); sys.exit(rc)
