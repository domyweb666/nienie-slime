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

test('這個檔沒有偷讀系統時間：Date 只有 makeClock 的預設值，和把傳進來的時間換算成日期', function () {
  var src = require('fs').readFileSync(require('path').join(__dirname, 'care.js'), 'utf8');
  var code = src.split('\n').filter(function (l) { return !/^\s*\/\//.test(l); }).join('\n');
  var hits = code.replace('new Date(num(now, NaN))', '').match(/\bDate\b/g) || [];
  assert.strictEqual(hits.length, 1, 'Date 出現 ' + hits.length + ' 次');
  assert.ok(/Date\.now\(\)/.test(code));
  assert.ok(!/\b(document|window|localStorage|performance)\b/.test(code), '引擎不准碰畫面和存檔');
});

function after(h, s) { return CARE.advance(s || CARE.fresh(T0), T0 + h * H); }

test('剛裝好：乾淨、不睏、醒著，看不出任何樣子', function () {
  var r = CARE.read(CARE.fresh(T0));
  assert.strictEqual(r.dirtPct, 0); assert.strictEqual(r.dirty, false); assert.strictEqual(r.tiredPct, 0); assert.strictEqual(r.sleepy, false); assert.strictEqual(r.asleep, false); assert.strictEqual(r.sleepK, 0);
});

test('髒：24 小時 50% 明顯髒（前三塊滿），48 小時 100%，之後停住', function () {
  var a = CARE.read(after(24));
  assert.strictEqual(a.dirtPct, 50); assert.strictEqual(a.dirty, true);
  [1, 1, 1, 0, 0, 0].forEach(function (x, i) { near(a.spots[i], x); });
  assert.strictEqual(CARE.read(after(23)).dirty, false);
  assert.strictEqual(CARE.read(after(48)).dirtPct, 100); assert.strictEqual(CARE.read(after(500)).dirtPct, 100);
});

test('睏：13 小時還不睏，14 小時開始睏，越晚越睏', function () {
  assert.strictEqual(CARE.read(after(13)).sleepy, false); assert.strictEqual(CARE.read(after(13)).sleepK, 0);
  var a = CARE.read(after(14)); assert.strictEqual(a.sleepy, true); assert.strictEqual(a.tiredPct, 70); near(a.sleepK, 0.5, 1e-6);
  near(CARE.read(after(20)).sleepK, 1); assert.strictEqual(CARE.read(after(100)).tiredPct, 100);
});

test('哄睡：不睏睡不著；睏了才睡；睡著再哄沒有作用', function () {
  assert.strictEqual(CARE.sleep(CARE.fresh(T0), T0 + 10 * H).slept, false);
  var a = CARE.sleep(CARE.fresh(T0), T0 + 15 * H); assert.strictEqual(a.slept, true); assert.strictEqual(a.st.nap, T0 + 15 * H);
  assert.strictEqual(CARE.sleep(a.st, T0 + 16 * H).slept, false);
});

test('睡滿 6 小時：醒著、不睏；之後醒多久算多久', function () {
  var s = CARE.sleep(CARE.fresh(T0), T0 + 30 * H).st;                 // 睏到 100% 才睡
  var mid = CARE.read(CARE.advance(s, T0 + 33 * H)); assert.strictEqual(mid.asleep, true); assert.strictEqual(mid.tiredPct, 50); assert.strictEqual(mid.sleepK, 0);
  var up = CARE.advance(s, T0 + 36 * H); assert.strictEqual(up.nap, 0); assert.strictEqual(up.tired, 0);
  near(CARE.advance(s, T0 + 46 * H).tired, 0.5);                      // 36 點醒，又醒了 10 小時
});

test('睡到一半被叫醒：記下睡多久、回復多少；沒在睡叫了沒事', function () {
  var s = CARE.sleep(CARE.fresh(T0), T0 + 18 * H).st;
  var w = CARE.wake(s, T0 + 21 * H);
  assert.strictEqual(w.woke, true); assert.strictEqual(w.ms, 3 * H); near(w.gain, 0.5); near(w.st.tired, 0.4); assert.strictEqual(w.st.nap, 0);
  assert.strictEqual(CARE.wake(w.st, T0 + 21 * H).woke, false);
});

test('髒、睏、睡著：分段補算跟一次補算一樣（含跨過睡醒那一刻）', function () {
  [CARE.fresh(T0), CARE.sleep(CARE.fresh(T0), T0 + 15 * H).st].forEach(function (s0) {
    var from = s0.t, once = CARE.advance(s0, from + 40 * H), s = s0;
    for (var i = 1; i <= 2400; i++) s = CARE.advance(s, from + i * 60e3);
    near(s.full, once.full, 1e-9); near(s.tired, once.tired, 1e-9); assert.strictEqual(s.nap, once.nap);
    once.dirt.forEach(function (x, i) { near(s.dirt[i], x, 1e-9); });
  });
});

test('時間倒退、換總開關：髒和睏不動，已經睡了多久不變', function () {
  var s = CARE.advance(CARE.sleep(CARE.fresh(T0), T0 + 15 * H).st, T0 + 17 * H);
  [CARE.advance(s, T0), CARE.rebase(s, T0 + 100 * H)].forEach(function (r) {
    assert.strictEqual(r.t - r.nap, 2 * H); near(r.tired, s.tired); assert.deepStrictEqual(r.dirt, s.dirt); assert.strictEqual(r.full, s.full);
  });
});

test('洗：洗哪塊扣哪塊，髒的數字照比例降；再髒先補洗掉的那塊；-1 整隻洗乾淨', function () {
  var s = after(24), a = CARE.wash(s, s.t, 1, 0.5);
  near(a.washed, 1 / 12); near(CARE.read(a.st).dirt, 0.5 - 1 / 12);
  var b = CARE.wash(a.st, s.t, 1, 0.49); assert.strictEqual(b.st.dirt[1], 0, '剩一點點直接清掉'); assert.strictEqual(CARE.read(b.st).dirtPct, 33);
  var c = CARE.advance(b.st, s.t + 4 * H); near(c.dirt[1], 0.5); assert.strictEqual(c.dirt[3], 0);
  assert.strictEqual(CARE.read(CARE.wash(c, c.t, -1).st).dirt, 0);
  near(s.dirt[1], 1, 1e-9);                                            // 不改傳進來的狀態
  assert.strictEqual(CARE.wash(s, s.t, 99, 1).washed, 0);
});

test('餵一口不會把髒、睏、睡著弄丟', function () {
  var s = CARE.sleep(CARE.fresh(T0), T0 + 15 * H).st, r = CARE.feed(s, T0 + 15 * H);
  assert.strictEqual(r.ate, true); assert.strictEqual(r.st.nap, s.nap); near(r.st.tired, s.tired); assert.deepStrictEqual(r.st.dirt, s.dirt);
});

test('髒和睏的壞資料、壞時間：不當掉，數字在範圍內', function () {
  [null, {}, 'x', { dirt: 3 }, { dirt: [NaN, 9, -9] }, { tired: 'x', nap: -1 }, { tired: 9, nap: 9e15, t: T0 }].forEach(function (raw) {
    [T0, NaN, undefined].forEach(function (n) {
      assert.doesNotThrow(function () {
        [CARE.advance(raw, n), CARE.wash(raw, n, 0, 'x').st, CARE.sleep(raw, n).st, CARE.wake(raw, n).st, CARE.rebase(raw, n)].forEach(function (s) {
          assert.strictEqual(s.dirt.length, 6); s.dirt.forEach(function (x) { assert.ok(x >= 0 && x <= 1); });
          assert.ok(s.tired >= 0 && s.tired <= 1 && s.nap >= 0 && isFinite(s.t));
        });
      });
    });
  });
});

// ---- C1 健康 ----
var M = 60e3;
function full3() { return after(72); }
// 生病的那一刻起照顧好：餵一口、洗乾淨、哄睡
function nurse(s, at) { s = CARE.feed(s, at).st; s = CARE.wash(s, at, -1).st; return CARE.sleep(s, at).st; }

test('健康：剛裝好健康 100%；放 47 小時 59 分不生病，48 小時（肚子 12 小時見底再放 36 小時）生病', function () {
  assert.strictEqual(CARE.read(CARE.fresh(T0)).healthPct, 100); assert.strictEqual(CARE.isSick(CARE.fresh(T0)), false);
  assert.strictEqual(CARE.isSick(CARE.advance(CARE.fresh(T0), T0 + 48 * H - M)), false);
  var s = after(48); assert.strictEqual(CARE.isSick(s), true); assert.strictEqual(s.sickAt, T0 + 48 * H); assert.strictEqual(CARE.read(s).healthPct, 0); assert.strictEqual(CARE.read(s).sickK, 1);
});

test('髒到滿再放 36 小時也生病：肚子一直有人餵，84 小時生病', function () {
  var s = CARE.fresh(T0);
  for (var h = 5; h <= 80; h += 5) { s = CARE.feed(s, T0 + h * H).st; assert.strictEqual(s.sickAt, 0, h + ' 小時'); }
  assert.strictEqual(s.filthAt, T0 + 48 * H);
  assert.strictEqual(CARE.advance(s, T0 + 84 * H - M).sickAt, 0);
  assert.strictEqual(CARE.advance(s, T0 + 84 * H).sickAt, T0 + 84 * H);
});

test('見底之後餵一口、洗掉一塊，36 小時重新算', function () {
  var s = CARE.wash(CARE.feed(after(47), T0 + 47 * H).st, T0 + 47 * H, 0, 1).st;
  assert.strictEqual(s.starveAt, 0); assert.strictEqual(s.filthAt, 0); assert.strictEqual(CARE.advance(s, T0 + 49 * H).sickAt, 0);
});

test('離開 3 天：一次補算跟一分鐘一分鐘走一樣', function () {
  var once = full3(), s = CARE.fresh(T0);
  for (var i = 1; i <= 72 * 60; i++) s = CARE.advance(s, T0 + i * M);
  assert.strictEqual(once.sickAt, T0 + 48 * H); assert.strictEqual(s.sickAt, once.sickAt); assert.strictEqual(once.wellAt, 0);
});

test('好起來：餵、洗、哄睡之後撐滿 3 分鐘回到健康；2 分 59 秒還沒好', function () {
  var at = T0 + 72 * H, s = nurse(full3(), at);
  assert.strictEqual(s.wellAt, at); assert.strictEqual(CARE.read(s).healing, true);
  var mid = CARE.read(CARE.advance(s, at + 90e3)); near(mid.healK, 0.5); assert.strictEqual(mid.healthPct, 50); near(mid.sickK, 0.5);
  assert.strictEqual(CARE.isSick(CARE.advance(s, at + 3 * M - 1000)), true);
  var ok = CARE.advance(s, at + 3 * M);
  assert.strictEqual(ok.sickAt, 0); assert.strictEqual(ok.wellAt, 0); assert.strictEqual(ok.soothed, 0); assert.strictEqual(CARE.read(ok).healthPct, 100);
});

test('只做兩樣不會好：沒餵、沒洗、沒哄睡各一', function () {
  var at = T0 + 72 * H, s = full3();
  [CARE.sleep(CARE.wash(s, at, -1).st, at).st, CARE.sleep(CARE.feed(s, at).st, at).st, CARE.wash(CARE.feed(s, at).st, at, -1).st].forEach(function (x, i) {
    assert.strictEqual(x.wellAt, 0, '第 ' + i + ' 種'); assert.strictEqual(CARE.isSick(CARE.advance(x, at + 10 * M)), true);
  });
});

test('生病時哄睡過，之後點醒牠不會重新算', function () {
  var at = T0 + 72 * H, s = nurse(full3(), at), w = CARE.wake(s, at + M).st;
  assert.strictEqual(w.wellAt, at); assert.strictEqual(CARE.isSick(CARE.advance(w, at + 3 * M)), false);
});

test('照顧完關掉很久：有好起來，之後又放太久會再生病', function () {
  var at = T0 + 72 * H, s = nurse(full3(), at);
  var a = CARE.advance(s, at + 10 * M); assert.strictEqual(a.sickAt, 0);
  var b = CARE.advance(s, at + 100 * H); assert.ok(b.sickAt > at + 40 * H, '是新的一次'); assert.strictEqual(b.sickTr, -1); assert.strictEqual(b.shed, 0);
});

test('時間倒退當作沒過：生病多久、好轉到哪都不變', function () {
  var at = T0 + 72 * H, s = CARE.advance(nurse(full3(), at), at + M), r = CARE.advance(s, T0);
  assert.strictEqual(r.t - r.sickAt, s.t - s.sickAt); assert.strictEqual(r.t - r.wellAt, M); near(CARE.read(r).healK, 1 / 3);
});

test('熟度：第一次扣之前備份舊值；一天 5%，最多掉到一半', function () {
  var at = T0 + 48 * H, a = CARE.toll(CARE.fresh(T0), at, 'taro', 0.8);
  assert.strictEqual(a.tr, 0.8); assert.strictEqual(a.st.sickTr, 0.8); assert.strictEqual(a.st.trBak.taro, 0.8);
  var b = CARE.toll(a.st, at + 24 * H, 'taro', 0.8); near(b.tr, 0.76); near(b.st.shed, 0.04);
  assert.strictEqual(CARE.toll(b.st, at + 24 * H, 'taro', b.tr).tr, b.tr, '同一刻不重複扣');
  var c = CARE.toll(b.st, at + 1000 * H, 'taro', b.tr); near(c.tr, 0.4); near(CARE.toll(c.st, at + 5000 * H, 'taro', c.tr).tr, 0.4);
});

test('熟度：離開很久一次補算；健康不扣；別隻不扣；低於底的不再扣', function () {
  near(CARE.toll(CARE.fresh(T0), T0 + 72 * H, 'taro', 0.8).tr, 0.76);
  near(CARE.toll(CARE.fresh(T0), T0 + 1000 * H, 'taro', 0.8).tr, 0.4);
  var h = CARE.toll(CARE.fresh(T0), T0 + H, 'taro', 0.8); assert.strictEqual(h.tr, 0.8); assert.strictEqual(h.st.sickTr, -1); assert.deepStrictEqual(h.st.trBak, {});
  var a = CARE.toll(CARE.fresh(T0), T0 + 48 * H, 'taro', 0.8);
  assert.strictEqual(CARE.toll(a.st, T0 + 96 * H, 'mochi', 0.6).tr, 0.6);
  assert.strictEqual(CARE.toll(a.st, T0 + 96 * H, 'taro', 0.1).tr, 0.1);
});

test('熟度：第二次生病用新的起點，舊值備份保留第一次的', function () {
  var a = CARE.toll(CARE.fresh(T0), T0 + 72 * H, 'taro', 0.8), at = T0 + 72 * H;
  var ok = CARE.advance(nurse(a.st, at), at + 3 * M); assert.strictEqual(ok.sickTr, -1);
  var b = CARE.toll(ok, at + 100 * H, 'taro', a.tr); assert.strictEqual(b.st.sickTr, a.tr); assert.strictEqual(b.st.trBak.taro, 0.8);
});

test('健康欄位是壞資料：夾回範圍、不當掉', function () {
  [{ sickAt: 'x', wellAt: -5, starveAt: NaN, filthAt: 1e99, sickTr: 'a', shed: 9, sickPet: 5, trBak: 'x', soothed: 'yes' },
    { sickAt: 1e99, wellAt: 1e99, sickTr: 7, shed: -1, trBak: { taro: 'x', '<b>': 1, ok: 3 } }, { trBak: [] }].forEach(function (raw) {
    var x = Object.assign({ v: 1, full: 1, t: T0 }, raw), s;
    assert.doesNotThrow(function () { s = CARE.advance(x, T0 + H); CARE.toll(x, T0 + H, 'taro', 0.5); CARE.toll(x, T0, null, NaN); });
    ['starveAt', 'filthAt', 'sickAt', 'wellAt'].forEach(function (k) { assert.ok(s[k] >= 0 && s[k] <= s.t, k); });
    assert.ok(s.shed >= 0 && s.shed <= 1 && s.sickTr >= -1 && s.sickTr <= 1);
    Object.keys(s.trBak).forEach(function (k) { assert.ok(s.trBak[k] >= 0 && s.trBak[k] <= 1); });
  });
});

// ── E1 每日願望 ──
var D = function (day, hour) { return new Date(2027, 0, day, hour || 9).getTime(); };
var roll = function (st, now, seed, salt) { return CARE.wishRoll(st, now, seed === undefined ? 5 : seed, salt); };

test('願望：換天才抽；同一天再問是同一個、不改狀態', function () {
  var a = roll(CARE.fresh(D(5)), D(5));
  assert.strictEqual(a.changed, true); assert.strictEqual(a.st.wishDay, 20270105); assert.strictEqual(a.st.wishDone, 0);
  assert.strictEqual(a.st.wish, 'purr', '剛裝好只有揉得到');
  for (var h = 10; h < 24; h++) { var b = roll(a.st, D(5, h)); assert.strictEqual(b.changed, false); assert.strictEqual(b.st.wish, a.st.wish); }
  assert.strictEqual(roll(a.st, D(6, 0)).st.wishDay, 20270106);
});

test('願望：可重現（日期加種子）；四種都抽得到；做不到的不抽', function () {
  var need = function (now) { return { v: 1, full: 0.2, t: now, dirt: [1, 1, 0, 0, 0, 0], tired: 0.9 }; }, seen = {};
  for (var d = 1; d <= 60; d++) { var w = roll(need(D(d)), D(d)).st.wish; seen[w] = 1; assert.strictEqual(roll(need(D(d)), D(d)).st.wish, w); }
  assert.deepStrictEqual(Object.keys(seen).sort(), ['eat', 'purr', 'sleep', 'wash']);
  for (var e = 1; e <= 60; e++) assert.strictEqual(roll(CARE.fresh(D(e)), D(e), e).st.wish, 'purr', '吃飽、乾淨、不睏只剩揉');
  for (var f = 1; f <= 30; f++) assert.notStrictEqual(roll({ v: 1, full: 1, t: D(f), tired: 0.9, nap: D(f) }, D(f)).st.wish, 'sleep', '睡著了不抽想睡');
});

test('願望：做不到、生病、不是今天、做過了都不畫泡泡', function () {
  var st = { v: 1, full: 0.2, t: D(5), wishDay: 20270105, wish: 'eat' };
  assert.strictEqual(CARE.wishShow(st, D(5)), 'eat');
  assert.strictEqual(CARE.wishShow(Object.assign({}, st, { full: 1 }), D(5)), '', '已經飽了');
  assert.strictEqual(CARE.wishShow(Object.assign({}, st, { sickAt: D(4) }), D(5)), '');
  assert.strictEqual(CARE.wishShow(st, D(6)), '');
  assert.strictEqual(CARE.wishShow(Object.assign({}, st, { wishDone: 1 }), D(5)), '');
  assert.strictEqual(CARE.wishShow({ v: 1, full: 1, t: D(5), wishDay: 20270105, wish: 'purr', nap: D(5) }, D(5)), '', '睡著');
});

test('願望：生病不產生；當天有的留著等好了；隔天生病舊的清掉', function () {
  var sick = { v: 1, full: 0, t: D(5), sickAt: D(4) };
  var a = roll(sick, D(5)); assert.strictEqual(a.st.wish, ''); assert.strictEqual(a.changed, false);
  var had = Object.assign({ wishDay: 20270105, wish: 'purr' }, sick);
  assert.strictEqual(roll(had, D(5)).st.wish, 'purr');
  var next = roll(had, D(6)); assert.strictEqual(next.st.wish, ''); assert.strictEqual(next.st.wishDay, 0); assert.strictEqual(next.changed, true);
});

test('願望：時間倒退不重抽，改記成今天，隔天照常換新的', function () {
  var st = { v: 1, full: 1, t: D(9), wishDay: 20270109, wish: 'purr', wishDone: 1 };
  var a = roll(st, D(5)); assert.strictEqual(a.st.wishDay, 20270105); assert.strictEqual(a.st.wishDone, 1); assert.strictEqual(a.st.wish, 'purr');
  var b = roll(a.st, D(6)); assert.strictEqual(b.st.wishDay, 20270106); assert.strictEqual(b.st.wishDone, 0);
});

test('願望：面板重抽會換一種；只有一種可抽就還是那種', function () {
  var st = { v: 1, full: 0.2, t: D(5), dirt: [1, 1, 0, 0, 0, 0], tired: 0.9 }, cur = roll(st, D(5)).st;
  for (var i = 1; i <= 20; i++) { var nx = roll(cur, D(5), 5, i).st; assert.notStrictEqual(nx.wish, cur.wish); assert.strictEqual(nx.wishDone, 0); cur = nx; }
  assert.strictEqual(roll(roll(CARE.fresh(D(5)), D(5)).st, D(5), 5, 1).st.wish, 'purr');
});

test('願望：時間走、餵、洗、睡、重新定時間都帶著走', function () {
  var s = { v: 1, full: 0.2, t: D(5), dirt: [1, 0, 0, 0, 0, 0], tired: 0.9, wishDay: 20270105, wish: 'wash', wishDone: 1 };
  var keep = function (x) { assert.deepStrictEqual([x.wishDay, x.wish, x.wishDone], [20270105, 'wash', 1]); };
  keep(CARE.sane(s, D(5))); keep(CARE.advance(s, D(5, 12))); keep(CARE.rebase(s, D(5, 12))); keep(CARE.feed(s, D(5)).st); keep(CARE.wash(s, D(5), -1).st);
  keep(CARE.sleep(s, D(5)).st); keep(CARE.wake(CARE.sleep(s, D(5)).st, D(5, 10)).st);
});

test('願望欄位是壞資料或舊資料：當作沒有願望', function () {
  [{}, { wish: 'fly', wishDay: 20270105 }, { wish: 'eat', wishDay: 'x' }, { wish: 'eat', wishDay: -1 }, { wish: 'eat', wishDay: 1e99 }, { wish: 'eat', wishDay: 20270105.5 },
    { wish: 5, wishDay: 20270105, wishDone: 'yes' }, { wish: '__proto__', wishDay: 20270105 }].forEach(function (raw) {
    var s = CARE.sane(Object.assign({ v: 1, full: 1, t: D(5) }, raw), D(5));
    assert.deepStrictEqual([s.wishDay, s.wish, s.wishDone], [0, '', 0]);
  });
  assert.strictEqual(roll(CARE.fresh(D(5)), NaN).changed, false); assert.strictEqual(roll(CARE.fresh(D(5)), 1e99).st.wish, '');
});

test('願望做到：只認今天那一種、只算一次、當天不再出新的、隔天換新的', function () {
  var st = roll(CARE.fresh(D(5)), D(5)).st;
  assert.strictEqual(CARE.wishHit(st, D(5), 'eat').met, false);
  var a = CARE.wishHit(st, D(5, 10), 'purr'); assert.strictEqual(a.met, true); assert.strictEqual(a.st.wishDone, 1);
  assert.strictEqual(CARE.wishHit(a.st, D(5, 11), 'purr').met, false);
  assert.strictEqual(CARE.wishShow(a.st, D(5, 11)), '');
  var same = roll(a.st, D(5, 23)); assert.strictEqual(same.changed, false); assert.strictEqual(same.st.wishDone, 1);
  var next = roll(a.st, D(6)); assert.strictEqual(next.st.wishDone, 0); assert.ok(next.st.wish);
});

test('願望做到：沒願望、昨天的、生病、壞的種類都不算；沒做的直接換掉，熟度相關的欄位不動', function () {
  assert.strictEqual(CARE.wishHit(CARE.fresh(D(5)), D(5), '').met, false);
  var st = { v: 1, full: 1, t: D(5), wishDay: 20270105, wish: 'purr' };
  assert.strictEqual(CARE.wishHit(st, D(6), 'purr').met, false);
  assert.strictEqual(CARE.wishHit(Object.assign({}, st, { sickAt: D(4) }), D(5), 'purr').met, false);
  assert.strictEqual(CARE.wishHit(st, D(5), 'fly').met, false);
  var miss = roll(st, D(6)).st; assert.strictEqual(miss.wishDone, 0); assert.strictEqual(miss.shed, 0); assert.strictEqual(miss.sickTr, -1);
});

tests.forEach(function (t) {
  try { t[1](); } catch (e) { failed++; console.log('FAIL ' + t[0] + '\n     ' + (e && e.message)); }
});
console.log('care: ' + (tests.length - failed) + '/' + tests.length + ' ok');
process.exit(failed ? 1 : 0);
