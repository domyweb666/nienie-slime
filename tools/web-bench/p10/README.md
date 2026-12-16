P10（heldBump、catAsk、hitJig）的量測腳本，用 tools/web-bench/pj.py 跑（開無頭 Chrome、靜音、降優先權，載入 index.html 後執行這些 (cfg)=>{} 函式）。

- rub.js：身體挪到罐子旁，揉／按／慢拖／甩，數罐子蠟燭倒的次數、擺飾被碰響的次數。
  python tools/web-bench/pj.py prototype/web tools/web-bench/p10/rub.js --cfg '{"modes":["rub","press","slow"],"reps":5,"over":{"heldBump":0},"tgt":232}'
- ask.js：把罐子拖到離外框 5 毫米放開，量看東西、偽足碰到、掉下去、回來的秒數（n 次、間隔 gap 秒）；shots 1 會附圖。
  python tools/web-bench/pj.py prototype/web tools/web-bench/p10/ask.js --cfg '{"rep":1,"n":4,"gap":21,"dur":16,"dist":30,"cx":125,"still":1,"over":{}}'
- hj.js：身體沒手指帶著撞罐子，記 jigKick 的呼叫（hitJig）。
