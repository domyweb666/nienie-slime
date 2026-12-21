// care.test.js — 養成數值引擎的測試。跑法：node prototype/web/care.test.js（不開瀏覽器）。
// 全過印 "care: N/N ok" 並以 0 結束；有錯印出哪一條並以 1 結束。
'use strict';
var assert = require('assert');
var CARE = require('./care.js');
var H = CARE.HOUR, T0 = 1800000000000; // 任意一個固定的起點，測試不讀系統時間

var tests = [], failed = 0;
function test(name, fn) { tests.push([name, fn]); }
function near(a, b, eps) { assert.ok(Math.abs(a - b) <= (eps || 1e-9), a + ' 應該接近 ' + b); }

test('剛裝好是吃飽 100%，不餓', function () {
  var r = CARE.read(CARE.fresh(T0));
  assert.strictEqual(r.fullPct, 100); assert.strictEqual(r.hungry, false); assert.strictEqual(r.starving, false); assert.strictEqual(r.label, '');
});

test('8 小時後 33%，餓', function () {
  var r = CARE.read(CARE.advance(CARE.fresh(T0), T0 + 8 * H));
  near(r.full, 1 / 3); assert.strictEqual(r.fullPct, 33); assert.strictEqual(r.hungry, true); assert.strictEqual(r.starving, false); assert.strictEqual(r.label, '餓');
});

test('剛好 6 小時是 50%，還不算餓；多 1 分鐘就餓', function () {
  var s = CARE.fresh(T0);
  assert.strictEqual(CARE.read(CARE.advance(s, T0 + 6 * H)).hungry, false);
  assert.strictEqual(CARE.read(CARE.advance(s, T0 + 6 * H + 60e3)).hungry, true);
});

test('12 小時 0%，很餓；16 小時、100 天還是 0%，不會是負的', function () {
  [12, 16, 24 * 100].forEach(function (h) {
    var s = CARE.advance(CARE.fresh(T0), T0 + h * H), r = CARE.read(s);
    assert.strictEqual(s.full, 0, '狀態本身就要是 0（它會被寫進存檔），不能靠 read 幫忙夾');
    assert.strictEqual(r.full, 0); assert.strictEqual(r.fullPct, 0); assert.strictEqual(r.starving, true); assert.strictEqual(r.label, '很餓');
  });
});

test('真實的 1 分鐘只掉 0.14% 左右', function () {
  near(CARE.advance(CARE.fresh(T0), T0 + 60e3).full, 1 - 1 / 720, 1e-12);
});

test('時間沒動：數字不變', function () {
  var s = CARE.advance(CARE.fresh(T0), T0 + 3 * H), s2 = CARE.advance(s, T0 + 3 * H);
  assert.deepStrictEqual(s2, s);
});

test('時間倒退：當作沒過時間，記的時間改成現在，之後從現在繼續走', function () {
  var s = CARE.advance(CARE.fresh(T0), T0 + 3 * H);            // 75%
  var back = CARE.advance(s, T0 - 24 * H);                      // 手機時間往回調一天
  assert.strictEqual(back.full, s.full); assert.strictEqual(back.t, T0 - 24 * H);
  near(CARE.advance(back, T0 - 24 * H + 3 * H).full, 0.5);      // 再過 3 小時掉到 50%，沒有凍住
});

test('分段走和一次走到，結果一樣（離開很久回來一次補算不會算錯）', function () {
  var once = CARE.advance(CARE.fresh(T0), T0 + 9 * H), s = CARE.fresh(T0);
  for (var i = 1; i <= 540; i++) s = CARE.advance(s, T0 + i * 60e3);
  near(s.full, once.full, 1e-9); assert.strictEqual(s.t, once.t);
});

test('不改傳進來的狀態；同樣的輸入算兩次結果一樣', function () {
  var s = CARE.fresh(T0), copy = JSON.parse(JSON.stringify(s));
  var a = CARE.advance(s, T0 + 5 * H), b = CARE.advance(s, T0 + 5 * H);
  assert.deepStrictEqual(s, copy); assert.deepStrictEqual(a, b); assert.notStrictEqual(a, s);
});

test('壞掉的資料不當掉，回到合理範圍', function () {
  var bad = [null, undefined, 42, 'x', [], {}, { full: NaN }, { full: -3 }, { full: 9 }, { full: '0.5' },
    { full: 0.4, t: 'abc' }, { full: 0.4, t: Infinity }, { full: Infinity, t: T0 }, { v: 99, full: 0.4, t: T0 }];
  bad.forEach(function (raw) {
    var s = CARE.advance(raw, T0 + H), r = CARE.read(s);
    assert.ok(s.full >= 0 && s.full <= 1, JSON.stringify(raw) + ' → full ' + s.full);
    assert.ok(isFinite(s.t), JSON.stringify(raw) + ' → t ' + s.t);
    assert.ok(r.fullPct >= 0 && r.fullPct <= 100);
    assert.doesNotThrow(function () { CARE.read(raw); });
  });
  assert.strictEqual(CARE.sane({ full: -3 }, T0).full, 0);
  assert.strictEqual(CARE.sane({ full: 9 }, T0).full, 1);
  assert.strictEqual(CARE.sane({}, T0).full, 1);                // 缺欄位當吃飽，不讓牠憑空變餓
  assert.strictEqual(CARE.sane({ full: 0.4 }, T0).t, T0);       // 沒有時間就當作現在
});

test('「現在幾點」不是數字：狀態照舊，不當掉', function () {
  var s = CARE.advance(CARE.fresh(T0), T0 + 3 * H);
  [NaN, undefined, null, 'x', Infinity].forEach(function (n) {
    var r = CARE.advance(s, n);
    assert.strictEqual(r.full, s.full); assert.ok(isFinite(r.t));
  });
});

test('存檔記的時間在未來（例如快轉過又重開）：照時間倒退處理', function () {
  var s = { v: 1, full: 0.6, t: T0 + 48 * H }, r = CARE.advance(s, T0);
  assert.strictEqual(r.full, 0.6); assert.strictEqual(r.t, T0);
});

test('數字可以調：fullHours 24 時 12 小時是 50%；調成壞的值用預設', function () {
  near(CARE.advance(CARE.fresh(T0), T0 + 12 * H, { fullHours: 24 }).full, 0.5);
  [0, -5, NaN, 'x'].forEach(function (fh) {
    near(CARE.advance(CARE.fresh(T0), T0 + 6 * H, { fullHours: fh }).full, 0.5);
  });
  assert.strictEqual(CARE.read({ full: 0.6, t: T0 }, { hungryAt: 0.7 }).hungry, true);
});

test('時鐘入口：快轉只能往後，負的和不是數字的不理', function () {
  var sys = T0, clock = CARE.makeClock(function () { return sys; });
  assert.strictEqual(clock.now(), T0);
  clock.skip(8 * H); assert.strictEqual(clock.now(), T0 + 8 * H);
  sys += 60e3; assert.strictEqual(clock.now(), T0 + 8 * H + 60e3);   // 系統時間照走，快轉的量留著
  [-H, NaN, Infinity, 'x', null].forEach(function (ms) { clock.skip(ms); });
  assert.strictEqual(clock.skipped(), 8 * H);
  clock.skip(8 * H); assert.strictEqual(clock.skipped(), 16 * H);
});

test('標準清單的劇本：面板按快轉 8 小時到 33% 餓，再按一次到 0% 很餓', function () {
  var sys = T0, clock = CARE.makeClock(function () { return sys; }), s = CARE.fresh(clock.now());
  clock.skip(8 * H); s = CARE.advance(s, clock.now());
  assert.strictEqual(CARE.read(s).fullPct, 33); assert.strictEqual(CARE.read(s).label, '餓');
  clock.skip(8 * H); s = CARE.advance(s, clock.now());
  assert.strictEqual(CARE.read(s).fullPct, 0); assert.strictEqual(CARE.read(s).label, '很餓');
});

test('餵一口：餓到底吃一口 60%、不餓了；再一口 100%；飽了不吃', function () {
  var s0 = CARE.advance(CARE.fresh(T0), T0 + 12 * H), a = CARE.feed(s0, T0 + 12 * H);
  assert.strictEqual(a.ate, true); near(a.st.full, 0.6); assert.strictEqual(CARE.read(a.st).hungry, false); assert.strictEqual(CARE.read(a.st).wants, true);
  var b = CARE.feed(a.st, T0 + 12 * H); assert.strictEqual(b.ate, true); assert.strictEqual(b.st.full, 1);
  var c = CARE.feed(b.st, T0 + 12 * H); assert.strictEqual(c.ate, false); assert.strictEqual(c.st.full, 1);
  assert.strictEqual(s0.full, 0, '不改傳進來的狀態');
});

test('餵之前先把時間走到現在：放了 8 小時才餵，是 33% 加一口', function () {
  var r = CARE.feed(CARE.fresh(T0), T0 + 8 * H);
  assert.strictEqual(r.ate, true); near(r.st.full, 1 / 3 + 0.6); assert.strictEqual(r.st.t, T0 + 8 * H);
});

test('肯不肯吃的線是 75%：74% 吃、75% 不吃', function () {
  assert.strictEqual(CARE.feed({ v: 1, full: 0.74, t: T0 }, T0).ate, true);
  assert.strictEqual(CARE.feed({ v: 1, full: 0.75, t: T0 }, T0).ate, false);
  assert.strictEqual(CARE.read({ full: 0.74, t: T0 }).wants, true); assert.strictEqual(CARE.read({ full: 0.75, t: T0 }).wants, false);
});

test('餵壞掉的資料、壞掉的時間：不當掉，肚子在 0 到 1', function () {
  [null, {}, { full: NaN }, { full: -3, t: 'x' }, 'x'].forEach(function (raw) {
    [T0, NaN, undefined].forEach(function (n) {
      var r; assert.doesNotThrow(function () { r = CARE.feed(raw, n); });
      assert.ok(r.st.full >= 0 && r.st.full <= 1 && isFinite(r.st.t));
    });
  });
});

test('餓的樣子要多明顯：不餓 0，剛餓 0.5 出頭，33% 是 0.67，餓到底 1', function () {
  assert.strictEqual(CARE.read({ full: 1, t: T0 }).hungerK, 0); assert.strictEqual(CARE.read({ full: 0.5, t: T0 }).hungerK, 0);
  near(CARE.read({ full: 0.49, t: T0 }).hungerK, 0.51); near(CARE.read({ full: 1 / 3, t: T0 }).hungerK, 2 / 3); assert.strictEqual(CARE.read({ full: 0, t: T0 }).hungerK, 1);
});

test('這個檔沒有偷讀系統時間：Date 只出現在 makeClock 的預設值', function () {
  var src = require('fs').readFileSync(require('path').join(__dirname, 'care.js'), 'utf8');
  var code = src.split('\n').filter(function (l) { return !/^\s*\/\//.test(l); }).join('\n');
  var hits = code.match(/\bDate\b/g) || [];
  assert.strictEqual(hits.length, 1, 'Date 出現 ' + hits.length + ' 次');
  assert.ok(!/\b(document|window|localStorage|performance)\b/.test(code), '引擎不准碰畫面和存檔');
});

tests.forEach(function (t) {
  try { t[1](); } catch (e) { failed++; console.log('FAIL ' + t[0] + '\n     ' + (e && e.message)); }
});
console.log('care: ' + (tests.length - failed) + '/' + tests.length + ' ok');
process.exit(failed ? 1 : 0);
