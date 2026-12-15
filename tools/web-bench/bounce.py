# 按住 1 秒放手的彈飛：固定幀率、固定亂數，量放手後重心升多高，並記每個全域函式對整團垂直速度的貢獻
# usage: python probe_bounce.py <web dir> [--hz 60,120,180,240] [--seeds 8] [--over '{"inertiaHz":0}'] [--port 8973] [--hold 1.0]
import sys, os, json, time, threading, functools, http.server, socketserver, ctypes, argparse
sys.stdout.reconfigure(encoding='utf-8')
try:
    ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x00004000)
except Exception:
    pass
CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'

class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass

class SV(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True
    def handle_error(self, *a):
        pass

JS = r"""
(cfg) => {
  const seeded = (seed) => { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let q = a; q = Math.imul(q ^ (q >>> 15), q | 1); q ^= q + Math.imul(q ^ (q >>> 7), q | 61); return ((q ^ (q >>> 14)) >>> 0) / 4294967296; }; };
  const ev = (type, id, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, pointerType: 'touch', isPrimary: id === 1 }));
  const scr = (wx, wy) => { const v = viewV(), q = cv.getBoundingClientRect(); return [(wx - CAM.x) * CAM.z + v.x + q.left, (wy - CAM.y) * CAM.z + v.y + q.top]; };
  const meanV = () => { let s = 0; for (let i = 0; i < N; i++) s += Y[i] - PY[i]; return s / N; };
  const cyW = () => { let s = 0; for (let i = 0; i < N; i++) s += Y[i]; return s / N; };
  // 包住所有全域函式：記放手後那段時間每個函式讓整團的垂直速度變了多少（R/秒，負的是往上）
  const names = Object.getOwnPropertyNames(window).filter(k => { try { return typeof window[k] === 'function' && /Step$|^substep$|^inertiaCatch$|Release$|^flee$|^decoBody$|^hop|^sill|^land|^bounce/.test(k) && !/^on|^webkit/.test(k); } catch (_) { return false; } });
  const ACC = {}; let WIN = false, SDT = 1 / 240;
  for (const k of names) { const f = window[k]; window[k] = function (...a) { if (!WIN) return f.apply(this, a); const v0 = meanV(); const r = f.apply(this, a); const dv = (meanV() - v0); if (dv) ACC[k] = (ACC[k] || 0) + dv; return r; }; }
  const out = { names: names.length, trials: [] };
  const R0 = Math.random;
  for (const hz of cfg.hz) for (let sd = 0; sd < cfg.seeds; sd++) {
    const DT = 1 / hz; SDT = (typeof PSDT !== 'undefined') ? PSDT : DT / SUB; const jr = seeded(99 + sd); const dtJ = () => cfg.jit ? DT * (1 + cfg.jit * (2 * jr() - 1)) : DT;
    Math.random = seeded(7000 + sd * 31 + hz);
    for (const id of [...fingers.keys()]) ev('pointerup', id, 0, 0);
    chooseSlime(SLIME, false, false);
    for (const [k, v] of Object.entries(cfg.over || {})) mat[k] = v;
    for (let i = 0; i < Math.round(2.0 * hz); i++) update(DT);
    const c0 = cyW(); const [sx, sy] = scr(globalC.xc, globalC.yc);
    ev('pointerdown', 1, sx, sy);
    for (let i = 0; i < Math.round(cfg.hold * hz); i++) update(dtJ());
    const cHold = cyW();
    for (const k in ACC) delete ACC[k];
    WIN = true;
    ev('pointerup', 1, sx, sy);
    let cmin = 1e9, vmin = 0, tmin = 0, track = [];
    const n = Math.round(1.5 * hz);
    for (let i = 0; i < n; i++) {
      update(dtJ());
      const c = cyW(), v = meanV() / SDT / R;
      if (c < cmin) { cmin = c; tmin = (i + 1) / hz; }
      if (v < vmin) vmin = v;
      if (i < Math.round(0.4 * hz) && i % Math.max(1, Math.round(hz / 60)) === 0) track.push(+((c0 - c) / R).toFixed(2));
      if (i === Math.round(0.5 * hz)) WIN = false;
    }
    WIN = false;
    const acc = Object.entries(ACC).map(([k, v]) => [k, +(v / SDT / R).toFixed(2)]).filter(x => Math.abs(x[1]) > 0.05).sort((a, b) => a[1] - b[1]).slice(0, 10);
    out.trials.push({ hz, sd, rise: +((c0 - cmin) / R).toFixed(2), riseHold: +((c0 - cHold) / R).toFixed(2), tmin: +tmin.toFixed(3), vminRs: +vmin.toFixed(2), sill: SILL.st || null, acc, track });
  }
  Math.random = R0;
  out.R = R; out.camz = CAM.z; out.slime = SLIMES[SLIME].name;
  return out;
}
"""

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('web'); ap.add_argument('--hz', default='60,120,180,240'); ap.add_argument('--seeds', type=int, default=8)
    ap.add_argument('--over', default='{}'); ap.add_argument('--port', type=int, default=8973); ap.add_argument('--hold', type=float, default=1.0)
    ap.add_argument('--out'); ap.add_argument('--jit', type=float, default=0); ap.add_argument('--quiet', action='store_true')
    a = ap.parse_args()
    srv = SV(('127.0.0.1', a.port), functools.partial(Q, directory=a.web)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    from playwright.sync_api import sync_playwright
    t0 = time.time()
    def watchdog():
        time.sleep(600); print('WATCHDOG exit', flush=True); os._exit(3)
    threading.Thread(target=watchdog, daemon=True).start()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CH, headless=True, args=['--mute-audio'])
        try:
            pg = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, has_touch=True).new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.set_default_timeout(0)
            pg.goto(f'http://127.0.0.1:{a.port}/index.html', wait_until='load'); pg.wait_for_timeout(2500)
            cfg = {'hz': [int(x) for x in a.hz.split(',')], 'seeds': a.seeds, 'over': json.loads(a.over), 'hold': a.hold, 'jit': a.jit}
            r = pg.evaluate(JS, cfg)
            if errs: print('PAGE ERRORS', errs[:3])
        finally:
            b.close(); srv.shutdown()
    if a.out: json.dump(r, open(a.out, 'w', encoding='utf-8'), ensure_ascii=False)
    print('slime', r['slime'], 'R', round(r['R'], 1), 'wrapped', r['names'], 'over', a.over, 'secs', round(time.time() - t0))
    by = {}
    for x in r['trials']:
        by.setdefault(x['hz'], []).append(x)
    for hz, xs in by.items():
        rises = [x['rise'] for x in xs]
        nb = sum(1 for v in rises if v > 0.3)
        print('hz %3d  bounced %d/%d  rise(R) %s' % (hz, nb, len(xs), ' '.join('%.2f' % v for v in rises)))
        if not a.quiet:
            for x in xs:
                if x['rise'] > 0.3:
                    print('   sd%d rise %.2fR at %.2fs vmin %.1fR/s riseHold %.2f track %s' % (x['sd'], x['rise'], x['tmin'], x['vminRs'], x['riseHold'], x['track'][:14]))
                    print('      acc', x['acc'][:8])
            ok = [x for x in xs if x['rise'] <= 0.3][:1]
            for x in ok:
                print('   (no bounce sd%d) acc %s' % (x['sd'], x['acc'][:6]))

if __name__ == '__main__':
    main()
