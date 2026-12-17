# funbench：好不好玩的標準試玩（v2.68）。固定時間（每秒 60 格同步推 update）、固定亂數，用真人手速做一輪手勢，
# 量每個手勢「看得到的反應」：外框形變（扣掉整團平移）、整團位移、第一個看得到的變化幾毫秒、眼睛換了哪幾種、叫了哪些聲音和觸覺；
# 同一個手勢做幾次，看反應有沒有變小、有沒有換花樣。每個手勢截幾張圖拼成對照表。
# 用法：python funbench.py <web 資料夾> --out <輸出資料夾> [--slime taro] [--seed 0] [--only tap,hold] [--reps 3] [--shots] [--over '{"k":v}'] [--port 8977]
# 規矩（多米的電腦）：無頭 Chrome、--mute-audio、降優先權、一次只開一個瀏覽器、跑完就關。換算：畫面寬 393 點約 6.5 公分，1 公分 = 60 點，1 點 = 0.165 毫米。
import sys, os, json, time, threading, functools, http.server, socketserver, ctypes, argparse, base64, io
sys.stdout.reconfigure(encoding='utf-8')
try:
    ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x00004000)
except Exception:
    pass
CH = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
MM = 0.165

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
  const DT = 1 / 60, CM = 60;
  const ev = (type, id, x, y) => cv.dispatchEvent(new PointerEvent(type, { pointerId: id, clientX: x, clientY: y, bubbles: true, pointerType: 'touch', isPrimary: id === 1 }));
  const S = (wx, wy) => { const v = viewV(), q = cv.getBoundingClientRect(); return [(wx - CAM.x) * CAM.z + v.x + q.left, (wy - CAM.y) * CAM.z + v.y + q.top]; };
  const outline = () => { const o = []; for (const i of bnd) o.push(S(X[i], Y[i])); return o; };
  const cen = (o) => { let x = 0, y = 0; for (const p of o) { x += p[0]; y += p[1]; } return [x / o.length, y / o.length]; };
  const box = (o) => { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const p of o) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return { x0, x1, y0, y1 }; };
  // 聲音、觸覺、眼睛：包住全域函式只記錄，不改行為（聲音本來就靜音）
  const LOG = { snd: [], hap: [] };
  for (const k of Object.getOwnPropertyNames(window)) {
    let f; try { f = window[k]; } catch (_) { continue; }
    if (typeof f !== 'function' || !/^sfx[A-Z]|^sfxPlay$|^voice$/.test(k) || /^sfxRub$|^sfxRubLevel$/.test(k)) continue;
    window[k] = function (...a) { LOG.snd.push([t, k === 'sfxPlay' || k === 'voice' ? (k === 'voice' ? 'v:' : '') + a[0] : k + (typeof a[0] === 'string' ? ':' + a[0] : '')]); return f.apply(this, a); };
  }
  try { HAP.log = []; } catch (_) {}
  let EXTRA = {};
  const caps = [];
  let DOT = false;
  const cap = (tag) => { try { draw(); if (DOT) { const q = cv.getBoundingClientRect(); ctx.save(); ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = 'rgba(90,90,90,.55)'; for (const f of fingers.values()) { const v = viewV(); ctx.beginPath(); ctx.arc((f.x - CAM.x) * CAM.z + v.x, (f.y - CAM.y) * CAM.z + v.y, .9 * 60, 0, 6.2832); ctx.fill(); } ctx.restore(); } caps.push([tag, cv.toDataURL('image/jpeg', .85)]); } catch (e) { caps.push([tag, 'ERR ' + e]); } };
  const fresh = (sd) => {
    for (const id of [...fingers.keys()]) ev('pointerup', id, 0, 0);
    Math.random = seeded(5000 + sd * 97);
    const k = SLIMES.findIndex(s => s.id === cfg.slime); chooseSlime(k >= 0 ? k : SLIME, false, false);
    for (const [kk, v] of Object.entries(cfg.over || {})) mat[kk] = v;
    try { HAP.log = []; } catch (_) {}
    for (let i = 0; i < 120; i++) update(DT);
  };
  // 一段量測：做 act（自己推 update），之後再看 after 秒；每格記外框
  const run = (name, rep, act, after, shotsAt) => {
    EXTRA = {};
    const o0 = outline(), c0 = cen(o0), b0 = box(o0), t0 = t, n0 = LOG.snd.length, h0 = (HAP.log || []).length;
    const R0 = R * CAM.z;
    let maxDef = 0, maxMove = 0, tFirst = -1, eyes = new Set([EYE.mode]), frames = 0, defT = [];
    const eyeTL = [[0, EYE.mode]];
    const shotSet = new Set((shotsAt || []).map(x => Math.round(x * 60)));
    const tick = () => {
      update(DT); frames++;
      const o = outline(), c = cen(o), dx = c[0] - c0[0], dy = c[1] - c0[1];
      let d = 0, a = 0; for (let k = 0; k < o.length && k < o0.length; k++) { d = Math.max(d, Math.hypot(o[k][0] - dx - o0[k][0], o[k][1] - dy - o0[k][1])); a = Math.max(a, Math.hypot(o[k][0] - o0[k][0], o[k][1] - o0[k][1])); }
      const mv = Math.hypot(dx, dy);
      if (d > maxDef) maxDef = d; if (mv > maxMove) maxMove = mv;
      if (tFirst < 0 && a * 0.165 >= 1) tFirst = t - t0;
      eyes.add(EYE.mode);
      if (eyeTL[eyeTL.length - 1][1] !== EYE.mode) eyeTL.push([+(t - t0).toFixed(2), EYE.mode]);
      if (frames % 6 === 0) defT.push(+(d * .165).toFixed(1));
      if (cfg.shots && shotSet.has(frames)) cap(name + rep + '_' + (frames / 60).toFixed(2) + 's');
    };
    act(tick);
    for (let i = 0; i < Math.round(after * 60); i++) tick();
    const o1 = outline(), b1 = box(o1);
    return { name, rep, def_mm: +(maxDef * .165).toFixed(1), move_mm: +(maxMove * .165).toFixed(1), first_ms: tFirst < 0 ? null : Math.round(tFirst * 1000),
      eyes: [...eyes].join(','), snd: LOG.snd.slice(n0).map(x => x[1]).join(' '), hap: (HAP.log || []).slice(h0).map(x => x[0]).join(' '),
      endW_mm: +((b1.x1 - b1.x0) * .165).toFixed(1), endH_mm: +((b1.y1 - b1.y0) * .165).toFixed(1), w0_mm: +((b0.x1 - b0.x0) * .165).toFixed(1), h0_mm: +((b0.y1 - b0.y0) * .165).toFixed(1),
      eyeTL: eyeTL.slice(0, 14).map(q => q[0] + ':' + q[1]).join(' '), eye_mm: (() => { const js = VIEW.skin === 'flat' ? 1 : .68, Sx = R * CAM.z * .165 * (mat.eyeSize || 1) * (typeof eyeBigF === 'function' ? eyeBigF() : 1); return [+(2 * Sx * .082 * js).toFixed(2), +(2 * Sx * .118 * js).toFixed(2)]; })(), extra: EXTRA, tr: +IMP.tr.toFixed(2), st: (() => { try { return topState().st } catch (_) { return '?' } })(), R_mm: +(R0 * .165).toFixed(1), defT: defT.slice(0, 40) };
  };
  const C = () => { const o = outline(); return cen(o); };
  const B = () => box(outline());
  const wait = (tick, s) => { for (let i = 0; i < Math.round(s * 60); i++) tick(); };
  const G = {
    tap: (tick) => { const [x, y] = C(); ev('pointerdown', 1, x, y); wait(tick, .08); ev('pointerup', 1, x, y); },
    hold: (tick) => { const [x, y] = C(); ev('pointerdown', 1, x, y); wait(tick, 1.0); ev('pointerup', 1, x, y); },
    pull: (tick) => { const b = B(), [x] = C(), y = b.y0 + .5 * CM; ev('pointerdown', 1, x, y); wait(tick, .05); const n = 90; for (let i = 1; i <= n; i++) { ev('pointermove', 1, x, y - 3 * CM * i / n); tick(); } wait(tick, .5); ev('pointerup', 1, x, y - 3 * CM); },
    fling: (tick) => { const b = B(), [, y] = C(), x = b.x1 - .5 * CM; ev('pointerdown', 1, x, y); wait(tick, .1); for (let i = 1; i <= 7; i++) { ev('pointermove', 1, x + 3.2 * CM * i / 7, y); tick(); } ev('pointerup', 1, x + 3.2 * CM, y); },
    rub: (tick) => { const [x, y] = C(), r = .75 * CM; ev('pointerdown', 1, x + r, y); for (let i = 1; i <= 300; i++) { const a = 2 * Math.PI * 1.5 * i / 60; ev('pointermove', 1, x + r * Math.cos(a), y + r * Math.sin(a)); tick(); } ev('pointerup', 1, x + r, y); },
    stroke: (tick) => { for (let s = 0; s < 4; s++) { const b = B(), y = b.y0 + .25 * CM, xa = b.x0 - .5 * CM, xb = b.x1 + .5 * CM, n = Math.round((xb - xa) / (5 * CM) * 60); ev('pointerdown', 1, xa, y); for (let i = 1; i <= n; i++) { ev('pointermove', 1, xa + (xb - xa) * i / n, y); tick(); } ev('pointerup', 1, xb, y); wait(tick, .25); } },
    pinch: (tick) => { const [x, y] = C(); ev('pointerdown', 1, x - 1.5 * CM, y); ev('pointerdown', 2, x + 1.5 * CM, y); wait(tick, .05); for (let i = 1; i <= 48; i++) { const d = 1.5 * CM - 1.1 * CM * i / 48; ev('pointermove', 1, x - d, y); ev('pointermove', 2, x + d, y); tick(); } wait(tick, .6); ev('pointerup', 1, x - .4 * CM, y); ev('pointerup', 2, x + .4 * CM, y); },
    tickle: (tick) => { const [x, y] = C(); ev('pointerdown', 1, x, y); for (let i = 1; i <= 240; i++) { ev('pointermove', 1, x + .3 * CM * Math.sin(2 * Math.PI * 2.25 * i / 60), y); tick(); } ev('pointerup', 1, x, y); },
    rhythm: (tick) => { const b = B(), x = Math.min(innerWidth - 20, b.x1 + 1.5 * CM), y = Math.max(140, b.y0 - 1 * CM); for (let k = 0; k < 4; k++) { ev('pointerdown', 3, x, y); wait(tick, .06); ev('pointerup', 3, x, y); wait(tick, .36); } },
    near: (tick) => { const b = B(), [, y] = C(), x = Math.min(innerWidth - 10, b.x1 + 1.2 * CM); ev('pointerdown', 4, x, y); wait(tick, 3); ev('pointerup', 4, x, y); },
    drag: (tick) => { const [x, y] = C(); ev('pointerdown', 1, x, y); wait(tick, .05); for (let i = 1; i <= 90; i++) { ev('pointermove', 1, x - 2.5 * CM * i / 90, y); tick(); } ev('pointerup', 1, x - 2.5 * CM, y); },
    // v2.68 P3：連點。chain＝每 0.45 秒點一下共 12 下；chain3＝每 3 秒點一下共 6 下。每下記「這一下身體外框最多比點之前寬／高多少毫米、最少矮多少」，還有那一下之後 0.4 秒內有沒有大位移
    chain: (tick) => { const rows = []; for (let k = 0; k < 12; k++) { const [x, y] = C(), b0 = B(), w0 = b0.x1 - b0.x0, h0 = b0.y1 - b0.y0, cx0 = (b0.x0 + b0.x1) / 2; let wM = w0, hM = h0, hm = h0, mv = 0; const tk = () => { tick(); const b = B(); wM = Math.max(wM, b.x1 - b.x0); hM = Math.max(hM, b.y1 - b.y0); hm = Math.min(hm, b.y1 - b.y0); mv = Math.max(mv, Math.abs((b.x0 + b.x1) / 2 - cx0), Math.abs(b.y1 - b0.y1)); }; ev('pointerdown', 1, x, y); wait(tk, .08); ev('pointerup', 1, x, y); wait(tk, .37); rows.push([k + 1, +((wM - w0) * .165).toFixed(1), +((hM - h0) * .165).toFixed(1), +((h0 - hm) * .165).toFixed(1), +(mv * .165).toFixed(1)]); } EXTRA.rows = rows; },
    chain3: (tick) => { const rows = []; for (let k = 0; k < 6; k++) { const [x, y] = C(), b0 = B(), w0 = b0.x1 - b0.x0, h0 = b0.y1 - b0.y0; let wM = w0, hm = h0; const tk = () => { tick(); const b = B(); wM = Math.max(wM, b.x1 - b.x0); hm = Math.min(hm, b.y1 - b.y0); }; ev('pointerdown', 1, x, y); wait(tk, .08); ev('pointerup', 1, x, y); wait(tk, 2.92); rows.push([k + 1, +((wM - w0) * .165).toFixed(1), +((h0 - hm) * .165).toFixed(1)]); } EXTRA.rows = rows; },
    // v2.68 P5：拉長放手。從頂端（或左緣）抓住往外拉 cm 公分（0.5 秒）、停 0.3 秒、放手；放手後每格量外框沿拉的方向的長度，rows＝[放手後毫秒, 長度比放手那一格多幾毫米]；
    //   shrink＝0.1 秒內最短比放手那一格少多少、ovr＝之後最長比放手那一格多或少、settle＝最後一次外框點離 1 秒後位置超過 1 毫米的時間
    snap: (cm, dir) => (tick) => { const b = B(), [cx, cy] = C(), vx = dir === 'L' ? -1 : 0, vy = dir === 'L' ? 0 : -1, x = dir === 'L' ? b.x0 + .5 * CM : cx, y = dir === 'L' ? cy : b.y0 + .5 * CM;
      ev('pointerdown', 1, x, y); wait(tick, .05); for (let i = 1; i <= 30; i++) { ev('pointermove', 1, x + vx * cm * CM * i / 30, y + vy * cm * CM * i / 30); tick(); } wait(tick, .3);
      const ext = () => { let lo = 1e9, hi = -1e9; for (const p of outline()) { const q = p[0] * vx + p[1] * vy; lo = Math.min(lo, q); hi = Math.max(hi, q); } return hi - lo; };
      const e0 = ext(), o0 = outline(), sb0 = SB(fingers.get(1)); ev('pointerup', 1, x + vx * cm * CM, y + vy * cm * CM); EXTRA.jig = [+sb0.toFixed(2), JIG.src, +JIG.A.toFixed(3), +(JIG.h * 57.3).toFixed(0)];
      const rows = [], os = []; for (let i = 1; i <= 90; i++) { tick(); rows.push([Math.round(i * 1000 / 60), +((ext() - e0) * .165).toFixed(1)]); os.push(outline()); }
      const fin = os[os.length - 1]; let settle = 0; for (let i = 0; i < os.length; i++) { let d = 0; for (let k = 0; k < fin.length; k++) d = Math.max(d, Math.hypot(os[i][k][0] - fin[k][0], os[i][k][1] - fin[k][1])); if (d * .165 > 1) settle = (i + 1) * 1000 / 60; }
      const first = rows.filter(r => r[0] <= 100); EXTRA.rows = rows.filter((r, i) => i < 3 || i % 3 === 2 && i < 40); EXTRA.shrink = +(-Math.min(...first.map(r => r[1]))).toFixed(1); EXTRA.ovr = +(Math.max(...rows.filter(r => r[0] > 100 && r[0] < 500).map(r => r[1]))).toFixed(1); EXTRA.settle = Math.round(settle); EXTRA.e0 = +(e0 * .165).toFixed(1); },

    // v2.68 P6：往上提。從頂端（身體上緣往下 0.5 公分）抓住，以 spd 公分／秒往上提 cm 公分，停 0.3 秒，放手。每格記：手指提高幾毫米、身體底部離窗台幾毫米、SILL.c；
    //   leave＝底部第一次離開窗台 1 毫米時手指已提高幾毫米、pop＝fx.unstick 出現時（手指提高毫米、秒）、post＝啵之後 0.2 秒身體重心再往上幾毫米、pin＝啵之前底部最高離地幾毫米（釘住的那圈有沒有動）、
    //   prot＝抗議聲、peels＝剝的震動次數、flp＝FLP 狀態時間表（開關 0 或沒有 FLP 時空的）、tr＝提的整段手指提高、end＝放手 0.5 秒後有沒有落回（底部離窗台毫米）
    lift: (cm, spd, side) => { let first = true; return (tick) => { const b = B(), [cx] = C(), x = cx, y = b.y0 + .5 * CM, bot0 = b.y1, step = spd * CM / 60, n = Math.round(cm * CM / step), sx = side ? -step : 0;
      const cyOf = () => { const o = outline(); return cen(o)[1]; };
      ev('pointerdown', 1, x, y); wait(tick, .05);
      let leave = null, pop = null, post = null, pinMax = 0, cPop = 0, fi = 0, tTrig = null, shotN = 0, ev0 = null, shotEv = -1, shotPost = -1; const flpTL = []; let lastF = ''; const sn0 = LOG.snd.length, hp0 = (HAP.log || []).length; const tt0 = t;
      const trc = []; const rec = () => { const bm = (bot0 - box(outline()).y1) * .165; const rise = (y - fy) * .165; if (cfg.trace && trc.length < 90) trc.push([+rise.toFixed(1), +bm.toFixed(1), SILL.c, typeof FLP !== 'undefined' && FLP.on ? FLP.n : -1]); const un = LOG.snd.slice(sn0).findIndex(q => q[1] === 'fx.unstick');
        const ft = (typeof FLP !== 'undefined' ? (FLP.on ? 'on' + FLP.n : 'off') : 'x'); if (ft !== lastF) { flpTL.push([+(t - tt0).toFixed(2), ft]); lastF = ft; }
        if (leave == null && bm >= 1) leave = +rise.toFixed(1);
        if (pop == null && un >= 0) { pop = [+rise.toFixed(1), +(t - tt0).toFixed(2)]; cPop = cyOf(); tPop = t; }
        if (pop == null) pinMax = Math.max(pinMax, bm);
        if (pop != null && post == null && t - tPop >= .2) post = +((cPop - cyOf()) * .165).toFixed(1);
        if (cfg.shots && cap_ok) { const cond = pop != null || (pop == null && leave != null && !(typeof FLP !== 'undefined' && FLP.on)); if (tTrig == null && rise >= 4.4) { tTrig = t; }
          if (shotEv < 0 && cond) { shotEv = t; cap('lift' + (side ? 'S' : '') + '_b' + (t - tt0).toFixed(2) + 's'); } else if (shotPost < 0 && shotEv >= 0 && t - shotEv >= .2) { shotPost = t; cap('lift' + (side ? 'S' : '') + '_c' + (t - tt0).toFixed(2) + 's'); } else if (shotN === 0 && tTrig != null && t - tTrig >= .3) { shotN = 1; cap('lift' + (side ? 'S' : '') + '_a' + (t - tt0).toFixed(2) + 's'); } } };
      let tPop = 0, fy = y; const cap_ok = first; first = false; if (cfg.shots && cap_ok) cap('lift' + (side ? 'S' : '') + '_0');
      for (let i = 1; i <= n; i++) { fy = y - step * i; ev('pointermove', 1, x + sx * i, fy); tick(); rec(); }
      for (let i = 0; i < 18; i++) { tick(); rec(); }
      const popped = pop != null; const hp = (HAP.log || []).slice(hp0).map(q => q[0]); EXTRA.rise_end = +((y - fy) * .165).toFixed(1);
      ev('pointerup', 1, x + sx * n, fy); wait(tick, .5); EXTRA.endBot = +((bot0 - box(outline()).y1) * .165).toFixed(1); EXTRA.stuck = (typeof FLP !== 'undefined' && FLP.on) ? 1 : 0;
      if (cfg.trace) EXTRA.trace = trc.filter((q, i) => i % 3 === 0).map(q => q.join('/')).join(' '); EXTRA.leave = leave; EXTRA.pop = pop; EXTRA.post = post; EXTRA.pinMax = +pinMax.toFixed(1); EXTRA.prot = LOG.snd.slice(sn0).filter(q => q[1] === 'v:protest').length; EXTRA.peels = hp.filter(k => k === 'peel').length; EXTRA.pops = LOG.snd.slice(sn0).filter(q => q[1] === 'fx.unstick').length; EXTRA.flp = flpTL.slice(0, 12).map(q => q.join(':')).join(' '); }; },
    // v2.68 P7：兩指捏。兩指放在身體中線左右各 a×R，0.8 秒夾到各 b×R，停 0.5 秒再放；vert＝兩指上下夾（垂直線）。
    //   top＝頭頂（外框最上緣）最多升幾毫米（對放手前身體）、wMin＝夾的方向最窄多少毫米、pops＝噗啾（release+press 同一刻）次數、tTop＝頭頂升到最高是第幾秒、back＝放手 0.6 秒後外框離放手前形狀幾毫米
    pinchF: (a, b, vert) => (tick) => { const bx = B(), [cx, cy] = C(), Rz = R * CAM.z, A = a * Rz, Bq = b * Rz, p = (d, s) => vert ? [cx, cy + s * d] : [cx + s * d, cy];
      const ys0 = bx.y0, w0 = vert ? bx.y1 - bx.y0 : bx.x1 - bx.x0; const sn0 = LOG.snd.length, hp0 = (HAP.log || []).length, tt0 = t;
      let top = 0, tTop = 0, wMin = 1e9; const rec = () => { const q = B(); const u = (ys0 - q.y0) * .165; if (t - tt0 >= .5 && u > top) { top = u; tTop = t - tt0; } const w = (vert ? q.y1 - q.y0 : q.x1 - q.x0) * .165; if (w < wMin) wMin = w; };
      ev('pointerdown', 1, ...p(A, -1)); ev('pointerdown', 2, ...p(A, 1)); for (let i = 0; i < 3; i++) { tick(); rec(); }
      for (let i = 1; i <= 48; i++) { const d = A + (Bq - A) * i / 48; ev('pointermove', 1, ...p(d, -1)); ev('pointermove', 2, ...p(d, 1)); tick(); rec(); }
      for (let i = 0; i < 30; i++) { tick(); rec(); }
      EXTRA.hold = +((ys0 - B().y0) * .165).toFixed(1); const oPre = outline(); ev('pointerup', 1, ...p(Bq, -1)); ev('pointerup', 2, ...p(Bq, 1));
      for (let i = 0; i < 36; i++) { tick(); rec(); }
      const oEnd = outline(); let dd = 0; for (let k = 0; k < oEnd.length && k < oPre.length; k++) dd = Math.max(dd, Math.hypot(oEnd[k][0] - oPre[k][0], oEnd[k][1] - oPre[k][1]));
      const sl = LOG.snd.slice(sn0); let pops = 0; for (let i = 1; i < sl.length; i++) if (sl[i][1] === 'press' && sl[i - 1][1] === 'release' && Math.abs(sl[i][0] - sl[i - 1][0]) < .02) pops++;
      EXTRA.top = +top.toFixed(1); EXTRA.tTop = +tTop.toFixed(2); EXTRA.wMin = +wMin.toFixed(1); EXTRA.w0 = +(w0 * .165).toFixed(1); EXTRA.pops = pops; EXTRA.hap = (HAP.log || []).slice(hp0).map(q => q[0] + ':' + q[1]).join(' ').slice(0, 160); EXTRA.snd2 = sl.map(q => q[1] + '@' + (q[0] - tt0).toFixed(2)).join(' ').slice(0, 200); EXTRA.rel = +(dd * .165).toFixed(1); },
    // v2.68 P9：揉到高峰再收尾。arcRub＝在身上畫小圈（半徑 3 毫米、每秒 1.5 圈）揉 secs 秒；arcHold＝按著不動 secs 秒；放手後看 6 秒。
    //   rows＝每 0.5 秒 [秒（手指放下起算）, 外框寬 mm, 高 mm, 呼嚕強度, RA 段, 眼睛]；pT0＝呼嚕（PURR>0.3）第一次的秒；st＝每一段到的秒；sleepAt＝放手後幾秒睡著（沒睡 null）
    arc: (secs, still) => (tick) => { const [x, y] = C(), r = 3 / .165, tt0 = t, rows = [], b00 = B(); let pT0 = -1, sleepAt = null, relT = -1; const stT = {}, sn0 = LOG.snd.length, hp0 = (HAP.log || []).length;
      const tk = () => { tick(); const u = t - tt0; if (pT0 < 0 && PURR > .3) pT0 = u; if (typeof RA !== 'undefined' && RA.st > 0) for (let q = 1; q <= RA.st; q++) if (stT[q] == null) stT[q] = +u.toFixed(2); if (sleepAt == null && SLP.on && relT >= 0) sleepAt = +(u - relT).toFixed(2); if (Math.round(u * 60) % 30 === 0) { const b = B(); rows.push([+u.toFixed(1), +((b.x1 - b.x0) * .165).toFixed(1), +((b.y1 - b.y0) * .165).toFixed(1), +PURR.toFixed(2), typeof RA !== 'undefined' ? RA.st : -1, EYE.mode, +((cen(outline())[0] - x) * .165).toFixed(0), +((cen(outline())[1] - y) * .165).toFixed(0)]); } };
      ev('pointerdown', 1, x + (still ? 0 : r), y); const n = Math.round(secs * 60);
      for (let i = 1; i <= n; i++) { if (!still) { const a = 2 * Math.PI * 1.5 * i / 60; ev('pointermove', 1, x + r * Math.cos(a), y + r * Math.sin(a)); } tk(); }
      relT = t - tt0; ev('pointerup', 1, x + (still ? 0 : r), y); const post = []; for (let i = 0; i < 6 * 60; i++) { tk(); if (i % 12 === 0 && i < 300) { const c = cen(outline()); post.push([+(i / 60).toFixed(1), +((c[0] - x) * .165).toFixed(0), +((c[1] - y) * .165).toFixed(0), LIFE.st, SLP.on ? 'S' : '', NAP.on ? 'N' : '', JIG.src || '', RA.st].join(',')); } }
      const o = outline(); const d1 = Math.hypot(...[cen(o)[0] - x, cen(o)[1] - y]);
      EXTRA.arc = { post: post.join(' '), rows, pT0: +pT0.toFixed(2), st: stT, sleepAt, slp: SLP.on, relT: +relT.toFixed(2), w0: +((b00.x1 - b00.x0) * .165).toFixed(1), h0: +((b00.y1 - b00.y0) * .165).toFixed(1), snd: LOG.snd.slice(sn0).map(q => q[1] + '@' + (q[0] - tt0).toFixed(1)).filter(q => !/^(pull|press|squish)/.test(q)).join(' ').slice(0, 300), hap: (HAP.log || []).slice(hp0).map(q => q[0] + ':' + q[1] + '@' + (q[2] - tt0).toFixed(1)).join(' ').slice(0, 200), nap: typeof NAP !== 'undefined' ? NAP.n : -1, d1: +(d1 * .165).toFixed(1) }; },
    // v2.68 P8：按臉躲貓貓。手指落在兩眼中點，按 hold 秒放開（chase＝0.8 秒後追臉三次：每次朝臉現在的位置挪 0.45R、等 0.35 秒）。
    //   d06／in06＝按 0.6 秒時兩眼中點離手指幾毫米、兩顆眼睛離外框最小（單位 M，要 ≥0.6）；dMax＝按著期間最遠；pkOn＝PK.on 第一次是第幾秒；
    //   asks／gig＝「嗯？」「咯咯」次數；sides＝每次換邊後 PK.s；back02＝放手 0.2 秒後臉（眼睛中點）離原位幾 R、ox02＝PK.ox 剩多少；rise＝放手後 0.8 秒內重心最多升幾毫米、top＝頭頂最多升幾毫米；
    //   peeks＝'peek' 觸覺次數；hopMm＝放手後 0.8 秒內底部最多離地毫米
    peekF: (hold, chase) => (tick) => { DOT = true;
      const fm = () => { const q = EYE.pose; return [(q[0] + q[2]) / 2, (q[1] + q[3]) / 2]; };
      const base = () => { const [lx, ly] = eyeAt(EYE.L), [rx, ry] = eyeAt(EYE.R); return [(lx + rx) / 2, (ly + ry) / 2]; };
      const w0 = fm(), [x, y] = S(w0[0], w0[1]); let fx = x, fy = y; const sn0 = LOG.snd.length, hp0 = (HAP.log || []).length, tt0 = t;
      const js = VIEW.skin === 'flat' ? 1 : .68, Mw = () => R * (mat.eyeSize || 1) * eyeBigF() * .118 * js + R * .02;
      let d06 = null, in06 = null, dMax = 0, pkOn = null; const sides = [];
      const rec = () => { const u = t - tt0, m = fm(), sm = S(m[0], m[1]), d = Math.hypot(sm[0] - fx, sm[1] - fy) * .165; if (u <= hold + .01) dMax = Math.max(dMax, d);
        if (d06 == null && u >= .6) { d06 = +d.toFixed(1); const P = boundaryPts(), q = EYE.pose; in06 = +(Math.min(sdRing(P, q[0], q[1]), sdRing(P, q[2], q[3])) / Mw()).toFixed(2); }
        if (pkOn == null && typeof PK !== 'undefined' && PK.on) pkOn = +u.toFixed(2); };
      const tk = () => { tick(); rec(); };
      ev('pointerdown', 1, x, y);
      if (!chase) { for (let i = 0; i < Math.round(hold * 60); i++) tk(); }
      else { for (let i = 0; i < 48; i++) tk(); for (let k = 0; k < 4; k++) { const m = fm(), sm = S(m[0], m[1]), vx = sm[0] - fx, vy = sm[1] - fy, l = Math.hypot(vx, vy) || 1, st = .45 * R * CAM.z / 6; for (let i = 0; i < 6; i++) { fx += vx / l * st; fy += vy / l * st; ev('pointermove', 1, fx, fy); tk(); } sides.push(PK.s); for (let i = 0; i < 21; i++) tk(); } for (let i = 0; i < 30; i++) tk(); }
      const c0 = cen(outline())[1], b0 = box(outline()); const tu = t - tt0; EXTRA.relAt = +tu.toFixed(2); ev('pointerup', 1, fx, fy);
      let back02 = null, ox02 = null, rise = 0, top = 0, hopMm = 0, bot0 = b0.y1;
      for (let i = 1; i <= 48; i++) { tick(); const c = cen(outline())[1], b = box(outline()); rise = Math.max(rise, (c0 - c) * .165); top = Math.max(top, (b0.y0 - b.y0) * .165); hopMm = Math.max(hopMm, (bot0 - b.y1) * .165);
        if (i === 12) { const m = fm(), bb = base(); back02 = +(Math.hypot(m[0] - bb[0], m[1] - bb[1]) / R).toFixed(2); ox02 = +Math.hypot(PK.ox, PK.oy).toFixed(3); } }
      const sl = LOG.snd.slice(sn0), hp = (HAP.log || []).slice(hp0).map(q => q[0]);
      EXTRA.pk = { d06, in06, dMax: +dMax.toFixed(1), pkOn, asks: sl.filter(q => q[1] === 'voice.ask').length, gig: sl.filter(q => q[1] === 'v:giggle').length, sides: sides.join(','), back02, ox02, rise: +rise.toFixed(1), top: +top.toFixed(1), hopMm: +hopMm.toFixed(1), peeks: hp.filter(k => k === 'peek').length, hopOk: PK.hopOk, intro: INTRO.on ? 1 : 0, popT: PK.popT > 0 ? +(PK.popT - tt0).toFixed(2) : null, snd: sl.map(q => q[1] + '@' + (q[0] - tt0).toFixed(2)).filter(q => !/^(pull|press|squish)/.test(q)).join(' ').slice(0, 260) };
      DOT = false; },
    idle: (tick) => { wait(tick, 0); },
  };
  G.peek = G.peekF(1.0, false); G.peek06 = G.peekF(.6, false); G.peek3 = G.peekF(3.0, false); G.peekChase = G.peekF(0, true); delete G.peekF;
  G.arcRub = G.arc(14, false); G.arcHold = G.arc(15, true); G.arcRub6 = G.arc(6, false); delete G.arc; G.lift2 = G.lift(4, 2, false); G.liftFast = G.lift(4, 27, false); G.liftSide = G.lift(3, 2, true); G.liftSlow = G.lift(4, .7, false);
  G.pinchP = G.pinchF(.8, .25, false); G.pinchV = G.pinchF(.8, .25, true); G.pinchH = G.pinchF(.8, .5, false); G.pinchOut = G.pinchF(.8, 2, false); delete G.pinchF; G.snap1 = G.snap(1, 'U'); G.snap25 = G.snap(2.5, 'U'); G.snapL = G.snap(2, 'L');
  const AFTER = { tap: 1.5, hold: 2.5, pull: 2.5, fling: 2.5, rub: 2.5, stroke: 2, pinch: 2, pinchP: .1, pinchV: .1, pinchH: .1, pinchOut: .1, tickle: 2, rhythm: 5, near: 1.5, drag: 2, chain: 3, chain3: 3, snap1: 1.6, snap25: 1.6, snapL: 1.6, lift2: .6, liftFast: .6, liftSide: .6, liftSlow: .6, idle: 60, arcRub: 0, arcHold: 0, arcRub6: 0, peek: 0, peek06: 0, peek3: 0, peekChase: 0 };
  const SHOTS = { peek: [.3, .45, .7, .95, 1.05, 1.12, 1.25, 1.5], peekChase: [.7, 1.05, 1.3, 1.5, 1.7, 2.3, 3.4, 4.0], arcRub: [3, 4.5, 7.5, 8.5, 11.5, 12.5, 15], arcHold: [3, 4.5, 7.5, 8.5, 11.5, 12.5, 15], tap: [.05, .12, .3, .8], hold: [.5, 1.0, 1.15, 1.5], pull: [1.6, 2.1, 2.3, 3.0], fling: [.15, .3, .8, 1.6], rub: [1.5, 3.5, 5.0, 6.2], stroke: [.6, 2.0, 3.6, 4.5],
    pinch: [.6, 1.4, 1.6, 2.4], pinchP: [.05, .4, .72, 1.55], pinchV: [.05, .4, .72, 1.55], pinchH: [.05, .4, .72, 1.55], pinchOut: [.05, .4, .72, 1.55], tickle: [1, 2.5, 4, 4.6], rhythm: [1.8, 2.6, 3.4, 4.2], near: [1, 2, 3, 4], drag: [.8, 1.55, 2.0, 3.3], chain: [2.0, 2.45, 2.9, 3.1, 3.4, 3.7, 4.0, 4.4], chain3: [3.1, 6.1, 9.1, 12.1, 15.1, 18.1], idle: [10, 25, 40, 59], snap1: [.85, .92, .98, 1.1, 1.35], snap25: [.85, .92, .98, 1.1, 1.35], snapL: [.85, .92, .98, 1.1, 1.35] };
  const res = [];
  const list = cfg.only && cfg.only.length ? cfg.only : Object.keys(G);
  fresh(cfg.seed);
  for (const g of list) {
    const reps = g === 'idle' ? 1 : cfg.reps;
    for (let r = 0; r < reps; r++) { if (/^lift/.test(g)) fresh(cfg.seed + r); res.push(run(g, r + 1, G[g], AFTER[g], r === 0 ? SHOTS[g] : [])); for (let i = 0; i < 30; i++) update(DT); }
    if (cfg.freshEach) fresh(cfg.seed);
  }
  return { slime: SLIMES[SLIME].name, R_mm: +(R * CAM.z * .165).toFixed(1), res, caps };
}
"""

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('web'); ap.add_argument('--out', required=True); ap.add_argument('--slime', default='taro'); ap.add_argument('--seed', type=int, default=0)
    ap.add_argument('--only', default=''); ap.add_argument('--reps', type=int, default=3); ap.add_argument('--shots', action='store_true'); ap.add_argument('--over', default='{}')
    ap.add_argument('--port', type=int, default=8977); ap.add_argument('--fresh-each', action='store_true'); ap.add_argument('--tag', default=''); ap.add_argument('--trace', action='store_true')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    srv = SV(('127.0.0.1', a.port), functools.partial(Q, directory=a.web)); threading.Thread(target=srv.serve_forever, daemon=True).start()
    def watchdog():
        time.sleep(900); print('WATCHDOG exit', flush=True); os._exit(3)
    threading.Thread(target=watchdog, daemon=True).start()
    from playwright.sync_api import sync_playwright
    t0 = time.time()
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CH, headless=True, args=['--mute-audio'])
        try:
            pg = b.new_context(viewport={'width': 393, 'height': 852}, device_scale_factor=2, has_touch=True).new_page()
            errs = []; pg.on('pageerror', lambda e: errs.append(str(e)[:300]))
            pg.set_default_timeout(0)
            pg.goto(f'http://127.0.0.1:{a.port}/index.html', wait_until='load'); pg.wait_for_timeout(2500)
            cfg = {'slime': a.slime, 'seed': a.seed, 'only': [x for x in a.only.split(',') if x], 'reps': a.reps, 'shots': a.shots, 'over': json.loads(a.over), 'freshEach': a.fresh_each, 'trace': a.trace}
            r = pg.evaluate(JS, cfg)
        finally:
            b.close(); srv.shutdown()
    tag = a.tag or 'fb'
    caps = r.pop('caps')
    json.dump(r, open(os.path.join(a.out, tag + '.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
    if errs: print('PAGE ERRORS', errs[:3])
    print('%s  身體半徑 %.1f mm  %d 秒' % (r['slime'], r['R_mm'], round(time.time() - t0)))
    print('%-7s %3s %6s %6s %6s  %-22s %s' % ('手勢', '次', '形變mm', '位移mm', '首見ms', '眼睛', '聲音／觸覺'))
    for x in r['res']:
        print('%-7s %3d %6.1f %6.1f %6s  %-22s %s | %s' % (x['name'], x['rep'], x['def_mm'], x['move_mm'], x['first_ms'], x['eyes'][:22], x['snd'][:90], x['hap'][:40]))
        print('        眼睛 %s mm  換形 %s' % (x['eye_mm'], x['eyeTL']))
        if x.get('extra', {}).get('shrink') is not None: print('        放手後 0.1 秒內縮 %s mm、之後最大 %s mm、外框 %s 毫秒後才停在 1 毫米內、放手時長 %s mm | jig[拉開量,來源,A,角度] %s | 前幾格 %s' % (x['extra']['shrink'], x['extra']['ovr'], x['extra']['settle'], x['extra']['e0'], x['extra'].get('jig'), x['extra']['rows'][:8]))
        if x.get('extra', {}).get('top') is not None: e = x['extra']; print('        兩指捏：頭頂（0.5 秒後）最多升 %s mm（第 %s 秒）、夾住停著時升 %s mm、夾向最窄 %s mm（起始 %s）、噗啾 %s 次、放手 0.6 秒後離放手前形狀 %s mm | 聲音 %s | 觸覺 %s' % (e['top'], e['tTop'], e['hold'], e['wMin'], e['w0'], e['pops'], e['rel'], e['snd2'], e['hap']))
        if x.get('extra', {}).get('arc'):
            e = x['extra']['arc']; print('        揉到高峰：呼嚕開始 %s 秒、各段到 %s、放手 %s 秒、放手後 %s 秒睡著（睡著=%s）、離放手處 %s mm、nap 次數 %s、起始 外框 %sx%s mm' % (e['pT0'], e['st'], e['relT'], e['sleepAt'], e['slp'], e['d1'], e['nap'], e['w0'], e['h0']))
            print('        [秒,寬,高,呼嚕,段,眼,離指x,y mm]', ' '.join(str(q) for q in e['rows'][::2]))
            print('        放手後[秒,x,y,LIFE,睡,等,jig,段]', e['post']); print('        聲音', e['snd']); print('        觸覺', e['hap'])
        if x.get('extra', {}).get('pk'):
            e = x['extra']['pk']; print('        躲貓貓：按0.6秒眼睛中點離手指 %s mm（最遠 %s）、眼睛離外框最小 %s M、PK.on 在第 %s 秒、嗯？%s 次、咯咯 %s 次、每次換邊後 %s、放手0.2秒後臉離原位 %s R（PK偏移 %s）、重心升 %s mm、頭頂升 %s mm、底部離地 %s mm、peek 觸覺 %s、噗在第 %s 秒、小跳排成 %s' % (e['d06'], e['dMax'], e['in06'], e['pkOn'], e['asks'], e['gig'], e['sides'], e['back02'], e['ox02'], e['rise'], e['top'], e['hopMm'], e['peeks'], e['popT'], e['hopOk'])); print('        聲音', e['snd'])
        if x.get('extra', {}).get('trace'): print('        每3格 手指高/底離地/c/FLP.n:', x['extra']['trace'])
        if x.get('extra', {}).get('rise_end') is not None: e = x['extra']; print('        提起來：底部離窗台時手指高 %s mm、啵(手指高mm,秒) %s、啵後0.2秒重心再上 %s mm、啵前底部最高 %s mm、啵 %s 次、抗議 %s、剝 %s 下、整段手指高 %s mm、放手後0.5秒底部離窗台 %s mm、還黏著 %s | FLP %s' % (e['leave'], e['pop'], e['post'], e['pinMax'], e['pops'], e['prot'], e['peels'], e['rise_end'], e['endBot'], e['stuck'], e['flp']))
        if x.get('extra', {}).get('rows') and x['extra'].get('shrink') is None: print('        每下[序,寬+mm,高+mm,矮-mm,位移mm]:', ' '.join(str(q) for q in x['extra']['rows']))
    if caps:
        try:
            from PIL import Image
        except ImportError:
            print('no PIL, skip sheets'); return
        groups = {}
        for tg, url in caps:
            if not url.startswith('data:'): continue
            g = ''.join(ch for ch in tg.split('_')[0] if not ch.isdigit())
            im = Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1])))
            groups.setdefault(g, []).append((tg, im))
        for g, ims in groups.items():
            w, h = ims[0][1].size
            # 裁掉上下：只留中間 60%（史萊姆和窗台）
            top, bot = int(h * .2), int(h * .85)
            cw = w // 2
            sheet = Image.new('RGB', (cw * len(ims), (bot - top) // 2), 'white')
            for k, (tg, im) in enumerate(ims):
                sheet.paste(im.crop((0, top, w, bot)).resize((cw, (bot - top) // 2)), (k * cw, 0))
            fn = os.path.join(a.out, '%s_%s.jpg' % (tag, g)); sheet.save(fn, quality=85)
        print('sheets ->', a.out)

if __name__ == '__main__':
    main()
