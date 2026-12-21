// care.js — 養成數值引擎（養成版 片 A1：肚子；A4 加上「餵」；B1 加上髒和睏）
//
// 對外只有幾個問法，全部是純函式：給它狀態和「現在幾點」，它回新的狀態，不改傳進來的東西。
// 這個檔不准碰畫面、聲音、存檔，也不准自己讀系統時間（Date.now 只出現在 makeClock 的預設值）。
// 網頁用 <script src="care.js"> 之後是全域的 CARE；node 用 require('./care.js')（測試在 care.test.js）。
// 規格：.vibe/PRD.md、.vibe/架構藍圖.md 的「養成數值引擎」、.vibe/標準清單.md「養成版 片 A1」。
(function (root, factory) {
  var m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.CARE = m;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HOUR = 3600e3;

  // 可調的數字。肚子：吃飽 1，fullHours 小時走到 0；低於 hungryAt 算餓。
  // 餵：一口加 bite；肚子低於 eatBelow 牠才肯吃（比 hungryAt 高，剛吃一口還吃得下第二口，飽了才推開）。
  //
  // 髒：身上固定 SPOTS 塊斑，各自 0 到 1，整體髒度是平均。時間過去照順序填（第 1 塊填滿換第 2 塊），乾淨後 dirtHours 小時全滿；
  // 揉掉哪一塊就扣哪一塊，之後再髒也是先補那一塊。超過 dirtyAt 算明顯髒。
  // 睏：tired 0 到 1，醒著 tiredHours 小時走到 1，超過 sleepyAt 算睏（20×0.7＝睡醒後 14 小時）。
  // nap 是睡著那一刻的時間（0 表示醒著）。睡著時 sleepHours 小時可以把 1 降到 0；睡滿就歸零、自己醒，剩下的時間照醒著算。
  var K = { fullHours: 12, hungryAt: 0.5, eatBelow: 0.75, bite: 0.6, dirtHours: 48, dirtyAt: 0.5, tiredHours: 20, sleepyAt: 0.7, sleepHours: 6 };
  var SPOTS = 6;

  function num(x, fallback) { return typeof x === 'number' && isFinite(x) ? x : fallback; }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function knobs(k) {
    var fh = num(k && k.fullHours, K.fullHours), ha = num(k && k.hungryAt, K.hungryAt);
    var eb = num(k && k.eatBelow, K.eatBelow), bt = num(k && k.bite, K.bite);
    var pos = function (name) { var x = num(k && k[name], K[name]); return x > 0 ? x : K[name]; };
    return { fullHours: fh > 0 ? fh : K.fullHours, hungryAt: clamp01(ha), eatBelow: clamp01(eb), bite: bt > 0 ? clamp01(bt) : K.bite,
      dirtHours: pos('dirtHours'), dirtyAt: clamp01(num(k && k.dirtyAt, K.dirtyAt)), tiredHours: pos('tiredHours'), sleepyAt: clamp01(num(k && k.sleepyAt, K.sleepyAt)), sleepHours: pos('sleepHours') };
  }

  // 斑的陣列：永遠回一份新的、長度剛好 SPOTS、每個在 0 到 1。
  function spots(a) {
    var out = [];
    for (var i = 0; i < SPOTS; i++) out.push(clamp01(num(Array.isArray(a) ? a[i] : 0, 0)));
    return out;
  }
  // 組一個狀態
  function make(full, t, dirt, tired, nap) { return { v: 1, full: full, t: t, dirt: dirt, tired: tired, nap: nap }; }

  // 剛裝好：吃飽、乾淨、不睏、醒著。
  function fresh(now) { return make(1, num(now, 0), spots(), 0, 0); }

  // 把任何讀進來的東西變成合法的狀態：缺的、不是數字的用預設值，數字夾在範圍內。
  function sane(raw, now) {
    var n = num(now, 0), s = raw && typeof raw === 'object' ? raw : {};
    var t = num(s.t, n), nap = num(s.nap, 0);
    return make(clamp01(num(s.full, 1)), t, spots(s.dirt), clamp01(num(s.tired, 0)), nap > 0 ? Math.min(nap, t) : 0);
  }

  // 只換「這些數字是幾點算的」，不算中間過的時間。睡著的話，睡著的時刻一起平移（已經睡多久不變）。
  function rebase(state, now) {
    var n = num(now, NaN), s = sane(state, n);
    if (!isFinite(n)) return s;
    return make(s.full, n, s.dirt, s.tired, s.nap ? Math.max(1, s.nap + (n - s.t)) : 0);
  }

  // 時間走到 now：肚子照比例往下掉，到 0 就停；髒照順序往斑裡填；醒著越來越睏，睡著越睡越不睏。
  // 時間倒退（now 比上次記的還早，例如手機時間被往回調）當作沒過時間，並把記的時間改成 now，
  // 之後從 now 繼續走。不這樣做的話牠會凍住，直到真實時間追上原本記的那一刻。
  function advance(state, now, k) {
    var kk = knobs(k), n = num(now, NaN), s = sane(state, n);
    if (!isFinite(n)) return s;
    var dt = n - s.t;
    if (!(dt > 0)) return rebase(s, n);
    var pour = dt / (kk.dirtHours * HOUR) * SPOTS, dirt = s.dirt;
    for (var i = 0; i < SPOTS && pour > 0; i++) { var add = Math.min(pour, 1 - dirt[i]); dirt[i] += add; pour -= add; }
    var tired = s.tired, nap = s.nap, awake = dt;
    if (nap) {
      var end = nap + kk.sleepHours * HOUR;
      tired = Math.max(0, tired - Math.max(0, Math.min(n, end) - s.t) / (kk.sleepHours * HOUR));
      if (n >= end) { tired = 0; nap = 0; awake = n - Math.max(s.t, end); } else awake = 0;
    }
    return make(clamp01(s.full - dt / (kk.fullHours * HOUR)), n, dirt, clamp01(tired + awake / (kk.tiredHours * HOUR)), nap);
  }

  // 給畫面和面板看的讀數。
  function read(state, k) {
    var kk = knobs(k), s = sane(state, 0);
    var starving = s.full <= 0, hungry = s.full < kk.hungryAt;
    var dirtK = 0;
    for (var i = 0; i < SPOTS; i++) dirtK += s.dirt[i] / SPOTS;
    var sleepy = s.tired >= kk.sleepyAt - 1e-9;                  // 1e-9：剛好 14 小時不要被小數誤差算成還不睏
    return {
      dirt: dirtK,
      dirtPct: Math.round(dirtK * 100),
      dirty: dirtK >= kk.dirtyAt - 1e-9,
      spots: s.dirt,
      tired: s.tired,
      tiredPct: Math.round(s.tired * 100),
      sleepy: sleepy,
      asleep: s.nap > 0,
      sleepK: sleepy && !s.nap ? 0.5 + 0.5 * Math.min(1, Math.max(0, (s.tired - kk.sleepyAt) / Math.max(1e-6, 1 - kk.sleepyAt))) : 0,   // 睏的樣子要多明顯
      full: s.full,
      fullPct: Math.round(s.full * 100),
      hungry: hungry,
      starving: starving,
      label: starving ? '很餓' : hungry ? '餓' : '',
      wants: s.full < kk.eatBelow,                               // 現在給牠食物，牠吃不吃
      hungerK: hungry && kk.hungryAt > 0 ? 0.5 + 0.5 * (1 - s.full / kk.hungryAt) : 0   // 餓的樣子要多明顯：剛開始餓 0.5，餓到底 1，不餓 0
    };
  }

  // 餵一口。先把時間走到 now 再加；不肯吃（已經夠飽）就原樣回來。回 { st 新狀態, ate 有沒有吃 }。
  function feed(state, now, k) {
    var kk = knobs(k), s = advance(state, now, k);
    if (!(s.full < kk.eatBelow)) return { st: s, ate: false };
    return { st: make(clamp01(s.full + kk.bite), s.t, s.dirt, s.tired, s.nap), ate: true };
  }

  // 洗掉第 i 塊斑的 amt（剩不到 0.02 直接清掉）；i 是 -1 就整隻洗乾淨。回 { st 新狀態, washed 洗掉多少（整體髒度的比例） }。
  function wash(state, now, i, amt, k) {
    var s = advance(state, now, k), a = clamp01(num(amt, 1)), before = 0, after = 0;
    for (var j = 0; j < SPOTS; j++) {
      before += s.dirt[j];
      if (i === -1) s.dirt[j] = 0;
      else if (i === j) { s.dirt[j] = Math.max(0, s.dirt[j] - a); if (s.dirt[j] < 0.02) s.dirt[j] = 0; }
      after += s.dirt[j];
    }
    return { st: s, washed: (before - after) / SPOTS };
  }

  // 哄睡：睏了才睡得著。回 { st, slept 這次有沒有睡著 }。
  function sleep(state, now, k) {
    var kk = knobs(k), s = advance(state, now, kk);
    if (s.nap || !read(s, kk).sleepy) return { st: s, slept: false };
    return { st: make(s.full, s.t, s.dirt, s.tired, Math.max(1, s.t)), slept: true };
  }

  // 叫醒。回 { st, woke 本來有沒有在睡, ms 睡了多久, gain 回復多少（睏的數字降掉的比例，最多 1） }。
  function wake(state, now, k) {
    var kk = knobs(k), s = advance(state, now, kk);
    if (!s.nap) return { st: s, woke: false, ms: 0, gain: 0 };
    var ms = Math.max(0, s.t - s.nap);
    return { st: make(s.full, s.t, s.dirt, s.tired, 0), woke: true, ms: ms, gain: Math.min(1, ms / (kk.sleepHours * HOUR)) };
  }

  // 「現在幾點」的入口。養成的程式一律問它，不直接讀系統時間。
  // skip(ms) 把時鐘往後撥（面板快轉、自測用）；只能往後，負的、不是數字的不理。
  function makeClock(sysNow) {
    var sys = typeof sysNow === 'function' ? sysNow : function () { return Date.now(); };
    var off = 0;
    return {
      now: function () { return sys() + off; },
      skip: function (ms) { if (typeof ms === 'number' && isFinite(ms) && ms > 0) off += ms; return off; },
      skipped: function () { return off; }
    };
  }

  return { K: K, SPOTS: SPOTS, HOUR: HOUR, fresh: fresh, sane: sane, rebase: rebase, advance: advance, read: read, feed: feed, wash: wash, sleep: sleep, wake: wake, makeClock: makeClock };
});
