# fzlift：v2.68 P6 往上提的亂捏比對。fuzz.js 的 lift 模式（每組都是從頂端往上提）跑 30 組種子，比幾組開關：內部翻面格數比例、有翻面的種子數、最多翻幾個三角形、外框交叉（xFr）有交叉的種子數與格數。
# 用法：python fzlift.py <web 資料夾> [--port 8993] [--procs 2] [--seeds 30] [--arms '[{...},{...}]'] [--normal]  （--normal 不用 lift 模式，跑一般亂捏） （--pinch 用 fuzz.js 的兩指捏模式，v2.68 P7：兩指夾到起始的 12% 到 62%）
import sys, os, json, functools, threading, multiprocessing as mp, argparse, ctypes
sys.stdout.reconfigure(encoding='utf-8')
try: ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x00004000)
except Exception: pass
sys.path.insert(0, os.path.dirname(__file__))
from st import SV, Q, CH
def run(a):
    w, port, seeds, over, lift = a
    try: ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x00004000)
    except Exception: pass
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CH, headless=True, args=['--mute-audio']); pg = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, has_touch=True).new_page(); pg.set_default_timeout(0)
        pg.goto(f'http://127.0.0.1:{port}/index.html', wait_until='load'); pg.wait_for_timeout(1500)
        pg.evaluate('(c)=>{window.FZ=c}', {'seeds': seeds, 'over': over, 'lift': lift == 'lift', 'pinch': lift == 'pinch'}); pg.evaluate(open(os.path.join(w, 'fuzz.js'), encoding='utf-8').read())
        pg.wait_for_function('window.__fz && window.__fz.done', polling=500)
        r = pg.evaluate('window.__fz.out.map(o=>({seed:o.seed,flipFr:o.flipFr,frames:o.frames,flipMax:o.flipMax,xFr:o.xFr,ef:o.endFlip,ex:o.endX,nan:o.nan,worst:o.worst}))'); b.close(); return r
if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('web'); ap.add_argument('--port', type=int, default=8993); ap.add_argument('--procs', type=int, default=2); ap.add_argument('--seeds', type=int, default=30); ap.add_argument('--start', type=int, default=2000)
    ap.add_argument('--arms', default='[{"liftPop":0,"liftStick":0},{"liftStick":0},{}]'); ap.add_argument('--normal', action='store_true'); ap.add_argument('--pinch', action='store_true'); a = ap.parse_args()
    arms = json.loads(a.arms); srv = SV(('127.0.0.1', a.port), functools.partial(Q, directory=a.web)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    seeds = list(range(a.start, a.start + a.seeds)); k = 6; chunks = [seeds[i:i + k] for i in range(0, len(seeds), k)]
    jobs = [(a.web, a.port, c, arm, 'pinch' if a.pinch else 'normal' if a.normal else 'lift') for arm in arms for c in chunks]
    with mp.Pool(a.procs) as P: R = P.map(run, jobs, chunksize=1)
    n = len(chunks)
    for i, arm in enumerate(arms):
        r = [x for q in R[n * i:n * (i + 1)] for x in q]
        print(arm, 'n', len(r), '內部翻面格%% %.2f' % (100 * sum(x['flipFr'] for x in r) / max(1, sum(x['frames'] for x in r))), '有翻面種子', sum(x['flipMax'] > 0 for x in r), '最多翻', max(x['flipMax'] for x in r), '外框交叉種子', sum(x['xFr'] > 0 for x in r), '交叉格(每2格取樣)', sum(x['xFr'] for x in r), '結尾翻面', sum(x['ef'] > 0 for x in r), '結尾交叉', sum(x['ex'] > 0 for x in r), 'NaN', sum(x['nan'] for x in r))
