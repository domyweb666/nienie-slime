# 用法見 tools/web-bench/p10/README.md 的例子
# 通用：開無頭 Chrome（靜音、降優先權）載入 web 資料夾，跑一個 JS 檔（內容是 (cfg)=>{...} 函式），印 JSON 結果。用法：python pj.py <web> <js檔> [--cfg '{}'] [--port 8981] [--out file.json]
import sys, os, json, time, threading, functools, http.server, socketserver, ctypes, argparse
sys.stdout.reconfigure(encoding='utf-8')
try: ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x00004000)
except Exception: pass
CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
class SV(socketserver.ThreadingTCPServer):
    allow_reuse_address = True; daemon_threads = True
    def handle_error(self, *a): pass
ap = argparse.ArgumentParser(); ap.add_argument('web'); ap.add_argument('js'); ap.add_argument('--cfg', default='{}'); ap.add_argument('--port', type=int, default=8981); ap.add_argument('--out', default='')
a = ap.parse_args()
srv = SV(('127.0.0.1', a.port), functools.partial(Q, directory=a.web)); threading.Thread(target=srv.serve_forever, daemon=True).start()
threading.Thread(target=lambda: (time.sleep(600), print('WATCHDOG'), os._exit(3)), daemon=True).start()
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CH, headless=True, args=['--mute-audio'])
    try:
        pg = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, has_touch=True).new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300])); pg.set_default_timeout(0)
        pg.goto(f'http://127.0.0.1:{a.port}/index.html', wait_until='load'); pg.wait_for_timeout(2500)
        r = pg.evaluate(open(a.js, encoding='utf-8').read(), json.loads(a.cfg))
    finally:
        b.close(); srv.shutdown()
if errs: print('PAGE ERRORS', errs[:3])
s = json.dumps(r, ensure_ascii=False, indent=1)
if a.out: open(a.out, 'w', encoding='utf-8').write(s)
print(s[:6000])
