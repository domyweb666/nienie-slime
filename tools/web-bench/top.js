// v2.67 架構批第 1 片：亂玩 N 分鐘（模擬時間，update(1/60) 逐格推），每一格記 topState().all 和九個旗標。給 top.py 用，不要單獨跑。
// 跑在 selftest.js 開頭那段的環境裡（ev、seeded、PRE62、DT 都是它的）。__CFG__ 由 top.py 換成 {seed, slime, bg, min}。
// 真正的預設（PRE62）、真的 chooseSlime／setMat，所以換隻、換材質、進場都走 app 的路。亂玩的每個動作由自己那串固定亂數決定（rr），跟 Math.random 分開。
const CFG = __CFG__;
for (const k in PRE62) PRESETS[k] = { ...PRE62[k] };
Object.assign(VIEW, { skin: 'flat', body: 'round', face: 1, bg: CFG.bg, win: '' });
const rr = seeded(CFG.seed * 7919 + 13), ri = (a, b) => a + Math.floor(rr() * (b - a + 1)), rf = (a, b) => a + rr() * (b - a), pick = a => a[Math.floor(rr() * a.length) % a.length];
const TOPS = ['held', 'fright', 'intro', 'sleep', 'self'];
const NINE = [['SLP.on', () => SLP.on], ['ESC.on', () => ESC.on], ['INTRO.on', () => INTRO.on], ['GAIT.on', () => GAIT.on], ['ECHO.st', () => ECHO.st !== 'idle'], ['CLING.on', () => CLING.on], ['E4.on', () => E4.on], ['SWIM.on', () => SWIM.on], ['NAP.on', () => NAP.on]];
const A = { frames: 0, st: {}, combo: {}, pair: {}, nine: NINE.map(() => NINE.map(() => 0)), tagSt: {}, trans: {}, rle: [], probe: {}, gest: {}, cover: {}, whys: {} };
let gName = '', lastKey = null, lastSt = null; const runLen = {};
const inc = (o, k, n) => { o[k] = (o[k] || 0) + (n || 1); };
const probe = (k, on, v) => { const p = A.probe[k] || (A.probe[k] = { n: 0, max: 0, first: null }); if (!on) return; p.n++; if (v > p.max) p.max = +v.toFixed(4); if (p.first == null) p.first = { t: +(A.frames / 60).toFixed(2), g: gName }; };
const edge = {}; const rise = (k, on) => { if (on && !edge[k]) inc(A.cover, k); edge[k] = !!on; };
function rec() {
  const T = topState(), tops = T.all.filter(k => TOPS.includes(k)), tags = T.all.filter(k => !TOPS.includes(k)), key = T.all.join('|'), on = NINE.map(q => !!q[1]());
  A.frames++; inc(A.st, T.st); inc(A.combo, tops.join('+')); inc(A.whys, TOP_ZH[T.st] + '：' + T.why);
  if (key !== lastKey) { A.rle.push([A.frames - 1, key]); lastKey = key; }
  if (lastSt && lastSt !== T.st) inc(A.trans, lastSt + '>' + T.st); lastSt = T.st;
  for (const g of tags) inc(A.tagSt, g + '@' + T.st);
  for (let i = 0; i < 9; i++) if (on[i]) for (let j = i; j < 9; j++) if (on[j]) A.nine[i][j]++;
  const now = {};
  for (let i = 0; i < tops.length; i++) for (let j = i + 1; j < tops.length; j++) { const k = tops[i] + '+' + tops[j]; now[k] = 1;
    const P = A.pair[k] || (A.pair[k] = { n: 0, max: 0, runs: 0, ex: [] }); P.n++;
    if (!runLen[k]) { P.runs++; const F = topFlags(); P.now = { seed: CFG.seed, t: +(A.frames / 60).toFixed(2), g: gName, flags: NINE.filter((q, i) => on[i]).map(q => q[0]), why: tops.map(q => q + '：' + F[q].join('、')), tags, life: LIFE.st, len: 0 }; if (P.ex.length < 3) P.ex.push(P.now); }
    runLen[k] = (runLen[k] || 0) + 1; P.now.len = runLen[k]; if (runLen[k] > P.max) { P.max = runLen[k]; P.top = P.now; } }
  for (const k in runLen) if (!now[k]) runLen[k] = 0;
  // 旗標對不上的地方（只數，不判對錯）
  probe('SLP.on 但 LIFE.st 不是 sleep', SLP.on && LIFE.st !== 'sleep', 1); probe('LIFE.st 是 sleep 但 SLP.on 關著', !SLP.on && LIFE.st === 'sleep', 1);
  probe('GAIT.on 但 LIFE.st 是 rest', GAIT.on && LIFE.st === 'rest', 1); probe('沒在跳、沒在小跳，INTRO.sq 還有 0.01 以上', !INTRO.on && !(SILL.on && SILL.hop) && Math.abs(INTRO.sq) > .01, Math.abs(INTRO.sq));
  probe('CLING.on 但 SILL.stickT 小於 0', CLING.on && SILL.stickT < 0, 1); probe('SILL.route 在走但 LIFE.st 不是 route', !!(SILL.on && SILL.route) && LIFE.st !== 'route', 1);
  probe('LIFE.st 是 route 但沒有路線', LIFE.st === 'route' && !(SILL.on && SILL.route), 1); probe('WANDER.moving 但 LIFE.st 不是 go 也不是 route', WANDER.moving && LIFE.st !== 'go' && LIFE.st !== 'route', 1);
  probe('ESC.on 同時 SLP.on', ESC.on && SLP.on, 1); probe('E4.on 同時有手指', E4.on && fingers.size > 0, 1); probe('INTRO.on 是小跳（mini）', INTRO.on && !!INTRO.mini, 1);
  probe('SILL.grab 跟手指對不上', SILL.on && !!SILL.g && SILL.grab !== [...fingers.values()].some(f => f.mode === 'grab'), 1);
  probe('SWIM.on 但沒在走（GAIT 關、LIFE.st 不是 go）', SWIM.on && !GAIT.on && LIFE.st !== 'go', 1); probe('NAP.on 同時在張望或走', NAP.on && (LIFE.st === 'look' || LIFE.st === 'go' || GAIT.on), 1);
  rise('睡著', SLP.on); rise('逃跑', ESC.on); rise('黏牆', CLING.on); rise('來找你', E4.on); rise('回節奏', ECHO.st === 'play'); rise('等著在手邊睡', NAP.on); rise('游進來', SWIM.on); rise('開場跳或小跳', INTRO.on); rise('搔癢', tickOn()); rise('呼嚕', PURR > .3);
  rise('窗台空中', SILL.on && SILL.air); rise('窗台小跳', SILL.on && !!SILL.hop); rise('走路線', SILL.on && !!SILL.route); rise('睡前前兆', !!(BRAIN.pre && BRAIN.pre.k === 'sleep')); rise('手指在旁邊', LURE.on); rise('招牌', !!SG.on); rise('推擺飾', !!DR.push); rise('討摸', !!LIFE.ask);
}
const END = CFG.min * 3600, left = () => END - A.frames;
const go = n => { n = Math.min(Math.max(0, Math.round(n)), left()); for (let i = 0; i < n; i++) { update(DT); rec(); } };
const scr = (wx, wy) => { const v = viewV(), q = cv.getBoundingClientRect(); return [(wx - CAM.x) * CAM.z + v.x + q.left, (wy - CAM.y) * CAM.z + v.y + q.top]; };
const cl = p => [Math.max(5, Math.min(innerWidth - 5, p[0])), Math.max(5, Math.min(innerHeight - 5, p[1]))];
const dn = (id, p) => { p = cl(p); ev('pointerdown', id, p[0], p[1]); return p; }, mv = (id, p) => { p = cl(p); ev('pointermove', id, p[0], p[1]); return p; }, up = (id, p) => { p = cl(p); ev('pointerup', id, p[0], p[1]); };
const upAll = () => { for (const id of [...fingers.keys()]) ev('pointerup', id, 0, 0); };
const U = () => R * CAM.z, C = () => scr(globalC.xc, globalC.yc);
const blank = (lo, hi) => { for (let k = 0; k < 12; k++) { const a = rf(0, 2 * Math.PI), d = rf(lo, hi) * R, x = globalC.xc + Math.cos(a) * d, y = globalC.yc + Math.sin(a) * d * .8, p = cl(scr(x, y)); const w = toWorld(p[0] - cv.getBoundingClientRect().left, p[1] - cv.getBoundingClientRect().top); if (!insideBody(w.x, w.y) && !nearBody(w.x, w.y, R * .3)) return p; } return cl([innerWidth * .5, innerHeight * .2]); };
const G = {
  idle: () => go(rf(2, 12) * 60),
  idleLong: () => go(rf(90, 260) * 60),
  rub: sec => { sec = sec || rf(4, 14); const cx = globalC.xc, cy = globalC.yc; let p = dn(1, scr(cx, cy - R * .25)); for (let k = 1; k <= sec * 60 && left() > 0; k++) { const a = Math.PI * k / 60; p = mv(1, scr(cx + R * .25 * Math.sin(a), cy - R * .25 * Math.cos(a))); go(1); } up(1, p); go(rf(1, 8) * 60); },
  rubLong: () => { G.rub(rf(30, 45)); if (rr() < .7) G.rub(rf(30, 45)); go(rf(4, 14) * 60); },
  yank: () => { const a = rf(0, 2 * Math.PI), ux = Math.cos(a), uy = Math.sin(a); let bi = bnd[0], bd = -1e9; for (const i of bnd) { const q = (X[i] - globalC.xc) * ux + (Y[i] - globalC.yc) * uy; if (q > bd) { bd = q; bi = i; } }
    const s = scr(X[bi] - ux * R * .3, Y[bi] - uy * R * .3), dist = rf(2.4, 3.6) * U(), n = ri(6, 14); let p = dn(1, s); go(3); for (let k = 1; k <= n; k++) { p = mv(1, [s[0] + ux * dist * k / n, s[1] + uy * dist * k / n]); go(1); } go(rf(.7, 1.6) * 60); up(1, p); go(rf(2, 7) * 60); },
  taps3: () => { const n = ri(3, 4), gap = ri(5, 12); for (let k = 0; k < n; k++) { const p = dn(1, C()); go(ri(3, 6)); up(1, p); go(gap); } go(rf(2, 6) * 60); },
  tap1: () => { const p = dn(1, C()); go(ri(3, 10)); up(1, p); go(rf(1, 5) * 60); },
  blankTap: () => { const p = dn(1, blank(1.6, 3.4)); go(ri(3, 8)); up(1, p); go(rf(.5, 4) * 60); },
  rhythm: () => { const n = ri(2, 6), iv = Math.round(rf(.2, .8) * 60), b = blank(1.8, 3.2), once = () => { for (let k = 0; k < n; k++) { const p = dn(1, b); go(4); up(1, p); if (k < n - 1) go(iv - 4); } go(Math.max(48, 1.4 * iv) + 21 + n * iv + rf(30, 120)); }; once(); if (rr() < .5) once(); },
  tickle: () => { const c = C(); let p = dn(1, c); go(20); const sec = rf(1.5, 5), amp = .16 * U(); for (let k = 1; k <= sec * 60 && left() > 0; k++) { const ph = (k * 4 / 60) % 1, tri = ph < .5 ? 4 * ph - 1 : 3 - 4 * ph; p = mv(1, [c[0] + amp * tri, c[1]]); go(1); } up(1, p); go(rf(2, 6) * 60); },
  lure: () => { let p = dn(1, blank(1.5, 2.6)); go(rf(2, 8) * 60); if (rr() < .4) { const d = rf(-1, 1) * U(); for (let k = 1; k <= 60; k++) { p = mv(1, [p[0] + d / 60, p[1]]); go(1); } go(60); } up(1, p); go(rf(1, 4) * 60); },
  push: () => { const c = C(), side = rr() < .5 ? -1 : 1, s = [c[0] + side * 1.9 * U(), c[1]]; let p = dn(1, s); go(6); for (let k = 1; k <= 40; k++) { p = mv(1, [s[0] - side * 1.5 * U() * k / 40, s[1]]); go(1); } go(ri(10, 60)); up(1, p); go(rf(1, 4) * 60); },
  stroke: () => { for (let q = ri(1, 4); q > 0; q--) { const c = C(), side = rr() < .5 ? -1 : 1, s = [c[0] + side * .7 * U(), c[1] - .1 * U()]; let p = dn(1, s); for (let k = 1; k <= 10; k++) { p = mv(1, [s[0] - side * 1.4 * U() * k / 10, s[1]]); go(1); } up(1, p); go(ri(10, 30)); } go(rf(1, 4) * 60); },
  asleep: () => { for (let k = 0; k < 170 && !SLP.on && left() > 0; k++) go(60); if (!SLP.on) { inc(A.cover, '等睡沒等到'); return; } go(rf(1, 6) * 60); const r = rr();
    if (r < .2) { const p = dn(1, C()); go(ri(5, 9)); up(1, p); inc(A.cover, '睡著時輕碰'); } else if (r < .35) { for (let k = 0; k < 3; k++) { const p = dn(1, C()); go(ri(4, 7)); up(1, p); go(ri(6, 10)); } inc(A.cover, '睡著時連點三下'); } else if (r < .6) { inc(A.cover, '睡著時猛扯'); G.yank(); return; } else if (r < .8) { const p = dn(1, blank(1.2, 1.8)); go(5); up(1, p); inc(A.cover, '睡著時點旁邊'); } else { const p = dn(1, blank(1.3, 2)); go(100); up(1, p); inc(A.cover, '睡著時手指放旁邊'); }
    go(rf(2, 8) * 60); },
  slime: () => { let k = ri(0, SLIMES.length - 1); if (k === SLIME) k = (k + 1) % SLIMES.length; upAll(); chooseSlime(k, true, false); inc(A.cover, '換隻'); inc(A.gest, '隻:' + SLIMES[k].id); const r = rr();
    if (r < .7) { go(ri(3, 70)); const q = rr(); if (q < .45) { const p = dn(1, C()); go(ri(4, 40)); up(1, p); inc(A.cover, '進場途中碰身體'); } else if (q < .7) { const p = dn(1, blank(1.5, 3)); go(5); up(1, p); inc(A.cover, '進場途中點空白'); } else { inc(A.cover, '進場途中抓著拖'); G.drag(); } }
    go(rf(2, 10) * 60); },
  mat: () => { const m = pick(['jelly', 'mochi', 'clay'].filter(q => q !== curMat)); setMat(m); inc(A.cover, '換材質'); inc(A.gest, '材質:' + m); go(rf(1, 5) * 60); },
  drag: () => { const c = C(); let p = dn(1, [c[0], c[1] - .2 * U()]); go(12); const tx = rf(-2, 2) * U(), ty = rf(-2.5, .3) * U(), n = ri(40, 120); for (let k = 1; k <= n; k++) { p = mv(1, [c[0] + tx * k / n, c[1] - .2 * U() + ty * k / n]); go(1); } go(ri(5, 60)); up(1, p); go(rf(1, 6) * 60); },
  wall: () => { const c = C(), side = pick([-1, 1, 0]); let p = dn(1, [c[0], c[1] - .2 * U()]); go(12); const end = side ? [side < 0 ? 5 + .5 * U() : innerWidth - 5 - .5 * U(), c[1] - rf(1.2, 2.6) * U()] : [c[0], 5 + .6 * U()], n = ri(90, 160); for (let k = 1; k <= n; k++) { p = mv(1, [c[0] + (end[0] - c[0]) * k / n, c[1] - .2 * U() + (end[1] - c[1] + .2 * U()) * k / n]); go(1); } go(ri(30, 80)); up(1, p); go(rf(1, 5) * 60);
    if (CLING.on) { inc(A.cover, '放在牆邊有黏住'); const r = rr(); if (r < .35) { const q = C(); let p2 = dn(1, q); go(10); const ox = (q[0] < innerWidth / 2 ? 1 : -1) * rf(1.5, 3) * U(), m = ri(40, 90); for (let k = 1; k <= m; k++) { p2 = mv(1, [q[0] + ox * k / m, q[1] + .5 * U() * k / m]); go(1); } go(ri(10, 50)); up(1, p2); inc(A.cover, '從牆上拔'); } else if (r < .55) { inc(A.cover, '黏著時猛扯'); G.yank(); } else if (r < .7) { inc(A.cover, '黏著時連戳'); G.taps3(); } else go(rf(6, 18) * 60); } go(rf(1, 5) * 60); },
  lift: () => { const c = C(); let p = dn(1, c); go(8); const n = ri(15, 40), h = rf(1.5, 3.2) * U(); for (let k = 1; k <= n; k++) { p = mv(1, [c[0], c[1] - h * k / n]); go(1); } go(ri(5, 30)); up(1, p); go(rf(1, 4) * 60); },
  // 等牠自己在做某件事（最多等 wait 秒），做到一半去打斷：抓住、連戳或猛扯。專門找「被打斷時旗標有沒有收乾淨」
  cut: () => { const L = [['來找你', () => E4.on, 90], ['回節奏', () => ECHO.st === 'play', 0], ['招牌', () => !!SG.on, 60], ['走路線', () => SILL.on && !!SILL.route, 60], ['開心小跳', () => INTRO.on && !!INTRO.mini, 0], ['睡前前兆', () => !!(BRAIN.pre && BRAIN.pre.k === 'sleep'), 120], ['等著在手邊睡', () => NAP.on, 0], ['推擺飾', () => !!DR.push, 60], ['張望', () => LIFE.st === 'look', 30], ['到了', () => LIFE.st === 'arrive', 40], ['縮著', () => t < MOOD.cowerUntil && !ESC.on, 0], ['逃跑', () => ESC.on, 0], ['窗台空中', () => SILL.on && SILL.air, 0], ['窗台小跳', () => SILL.on && !!SILL.hop, 0]], q = pick(L);
    if (q[0] === '回節奏') { const n = ri(3, 5), iv = Math.round(rf(.3, .6) * 60), b = blank(1.8, 3); for (let k = 0; k < n; k++) { const p = dn(1, b); go(4); up(1, p); if (k < n - 1) go(iv - 4); } }
    if (q[0] === '開心小跳' || q[0] === '等著在手邊睡') G.rub(q[0] === '開心小跳' ? rf(3, 6) : rf(35, 45));
    if (q[0] === '縮著' || q[0] === '逃跑' || q[0] === '窗台小跳') { for (let k = 0; k < 3; k++) { const p = dn(1, C()); go(4); up(1, p); go(7); } }
    if (q[0] === '窗台空中') { const c = C(); let p = dn(1, c); go(8); for (let k = 1; k <= 20; k++) { p = mv(1, [c[0], c[1] - 2.5 * U() * k / 20]); go(1); } up(1, p); }
    const lim = Math.max(q[2], 4) * 60; let k = 0; for (; k < lim && !q[1]() && left() > 0; k++) go(1); if (!q[1]()) { inc(A.cover, '想打斷「' + q[0] + '」沒等到'); return; }
    go(ri(1, 25)); if (!q[1]()) { go(60); return; } const r = rr(); inc(A.cover, '打斷「' + q[0] + '」');
    if (r < .5) { const p = dn(1, C()); go(ri(15, 90)); up(1, p); } else if (r < .75) { for (let i = 0; i < 3; i++) { const p = dn(1, C()); go(4); up(1, p); go(7); } } else if (r < .9) G.yank(); else { const p = dn(1, blank(1.5, 2.6)); go(ri(5, 60)); up(1, p); }
    go(rf(2, 6) * 60); },
  walking: () => { for (let k = 0; k < 1500 && !GAIT.on && left() > 0; k++) go(1); if (!GAIT.on) return; go(ri(5, 40)); const p = dn(1, C()); go(ri(10, 50)); up(1, p); inc(A.cover, '走到一半被抓'); go(rf(1, 4) * 60); },
};
const W8 = [['idle', 10], ['idleLong', 5], ['rub', 10], ['rubLong', 2], ['yank', 8], ['taps3', 7], ['tap1', 5], ['blankTap', 6], ['rhythm', 6], ['tickle', 6], ['lure', 5], ['push', 3], ['stroke', 4], ['asleep', 3], ['slime', 4], ['mat', 3], ['drag', 5], ['wall', CFG.bg === 'blue' ? 0 : 6], ['lift', 4], ['walking', 3], ['cut', 14]], WS = W8.reduce((a, q) => a + q[1], 0);
let err = '';
try {
  upAll(); Math.random = seeded(CFG.seed * 104729 + 7); for (const k in IMPS) delete IMPS[k]; BMEM.cell = [0, 0, 0, 0, 0]; BMEM.side = 0; for (const k in BMEMS) delete BMEMS[k];
  t = 0; lastTouch = -10; nextTwitch = 3; tLife = 0; relaxUntil = -1; SLP.lastAny = -99; E4.count = 0; E4.lastT = -99; GREET.st = ''; GREET.until = -9; EYE.user = -9; voice.last = -9;
  SLIME = (CFG.slime + 1) % SLIMES.length; gName = 'open'; chooseSlime(CFG.slime, true, false); BRAIN.seed = (CFG.seed * 2654435761) >>> 0; inc(A.gest, '隻:' + SLIMES[CFG.slime].id); inc(A.gest, '材質:' + curMat);
  go(ri(20, 240));
  while (left() > 0) { let x = rr() * WS, g = W8[0][0]; for (const q of W8) { if (x < q[1]) { g = q[0]; break; } x -= q[1]; } gName = g; inc(A.gest, g); const f0 = A.frames; G[g](); upAll(); if (A.frames === f0) go(30); }
} catch (e) { err = String(e && e.stack || e).slice(0, 400); }
upAll();
for (const k in A.pair) delete A.pair[k].now;
OUT.push({ test: 'TOP', cfg: CFG, err, val: { ...A, nineNames: NINE.map(q => q[0]), selfWake: BRAIN.selfWake, naps: NAP.n, e4: E4.count } });
