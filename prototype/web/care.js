// care.js — 養成數值引擎（養成版 片 A1：只有肚子）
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
  var K = { fullHours: 12, hungryAt: 0.5 };

  function num(x, fallback) { return typeof x === 'number' && isFinite(x) ? x : fallback; }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function knobs(k) {
    var fh = num(k && k.fullHours, K.fullHours), ha = num(k && k.hungryAt, K.hungryAt);
    return { fullHours: fh > 0 ? fh : K.fullHours, hungryAt: clamp01(ha) };
  }

  // 剛裝好：吃飽。
  function fresh(now) { return { v: 1, full: 1, t: num(now, 0) }; }

  // 把任何讀進來的東西變成合法的狀態：缺的、不是數字的用預設值，數字夾在範圍內。
  function sane(raw, now) {
    var n = num(now, 0), s = raw && typeof raw === 'object' ? raw : {};
    return { v: 1, full: clamp01(num(s.full, 1)), t: num(s.t, n) };
  }

  // 時間走到 now：肚子照比例往下掉，到 0 就停。
  // 時間倒退（now 比上次記的還早，例如手機時間被往回調）當作沒過時間，並把記的時間改成 now，
  // 之後從 now 繼續走。不這樣做的話牠會凍住，直到真實時間追上原本記的那一刻。
  function advance(state, now, k) {
    var kk = knobs(k), n = num(now, NaN), s = sane(state, n);
    if (!isFinite(n)) return s;
    var dt = n - s.t;
    if (!(dt > 0)) return { v: 1, full: s.full, t: n };
    return { v: 1, full: clamp01(s.full - dt / (kk.fullHours * HOUR)), t: n };
  }

  // 給畫面和面板看的讀數。
  function read(state, k) {
    var kk = knobs(k), s = sane(state, 0);
    var starving = s.full <= 0, hungry = s.full < kk.hungryAt;
    return {
      full: s.full,
      fullPct: Math.round(s.full * 100),
      hungry: hungry,
      starving: starving,
      label: starving ? '很餓' : hungry ? '餓' : ''
    };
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

  return { K: K, HOUR: HOUR, fresh: fresh, sane: sane, advance: advance, read: read, makeClock: makeClock };
});
