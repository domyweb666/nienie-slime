// care-save.test.js — 養成存檔的測試。跑法：node prototype/web/care-save.test.js（不開瀏覽器）。
// 全過印 "care-save: N/N ok" 並以 0 結束；有錯印出哪一條並以 1 結束。
'use strict';
var assert = require('assert');
var CARE = require('./care.js');
var SAVE = require('./care-save.js');
var H = CARE.HOUR, T0 = 1800000000000, KEY = SAVE.KEY, BAD = SAVE.BAD_KEY;

var tests = [], failed = 0;
function test(name, fn) { tests.push([name, fn]); }
function near(a, b, eps) { assert.ok(Math.abs(a - b) <= (eps || 1e-6), a + ' 應該接近 ' + b); }

// 假的存放處，記下每一次寫了哪個 key
function mem(init) {
  var d = Object.assign({}, init || {}), w = [];
  return { d: d, writes: w,
    getItem: function (k) { return Object.prototype.hasOwnProperty.call(d, k) ? d[k] : null; },
    setItem: function (k, v) { w.push(k); d[k] = String(v); } };
}
// 現有的存檔，測試裡用來確認沒被碰到
function others() { return { 'nienie.imp': '{"v":1,"tr":{"taro":0.62}}', 'nienie.brain': 'B', 'nienie.walk': 'W', 'nienie.view': 'V', 'nienie.slime': 'taro', 'nienie.feel': 'F', 'nienie.b8': '{}' }; }

test('沒存過：吃飽 100%，總開關開', function () {
  var r = SAVE.load(mem(), T0);
  assert.strictEqual(r.status, 'none'); assert.strictEqual(r.st.full, 1); assert.strictEqual(r.st.t, T0); assert.strictEqual(r.on, 1); assert.strictEqual(r.writable, true);
});

test('存了再讀：數字一樣', function () {
  var s = mem(), st = CARE.advance(CARE.fresh(T0), T0 + 8 * H);
  assert.strictEqual(SAVE.save(s, st, 1), true);
  var r = SAVE.load(s, T0 + 8 * H);
  assert.strictEqual(r.status, 'ok'); near(r.st.full, 1 / 3); assert.strictEqual(r.st.t, T0 + 8 * H); assert.strictEqual(r.on, 1);
  assert.strictEqual(JSON.parse(s.d[KEY]).v, 1, '存檔帶版本號');
});

test('關掉 3 小時再開：補算，100% 變 75%', function () {
  var s = mem(); SAVE.save(s, CARE.fresh(T0), 1);
  var r = SAVE.load(s, T0 + 3 * H);
  near(CARE.advance(r.st, T0 + 3 * H).full, 0.75);
});

test('關掉 3 天再開：0%，不是負的', function () {
  var s = mem(); SAVE.save(s, CARE.fresh(T0), 1);
  assert.strictEqual(CARE.advance(SAVE.load(s, T0 + 72 * H).st, T0 + 72 * H).full, 0);
});

test('存檔記的時間比現在晚（快轉過再重開、手機時間往回調）：肚子照舊，從現在繼續走', function () {
  var s = mem(); SAVE.save(s, { v: 1, full: 0.33, t: T0 + 8 * H }, 1);
  var st = CARE.advance(SAVE.load(s, T0).st, T0);
  near(st.full, 0.33); assert.strictEqual(st.t, T0);
  near(CARE.advance(st, T0 + 3 * H).full, 0.08);
});

test('總開關關著也存得住；關著的時間不算', function () {
  var s = mem(); SAVE.save(s, { v: 1, full: 0.6, t: T0 }, 0);
  var r = SAVE.load(s, T0 + 20 * H);
  assert.strictEqual(r.on, 0); assert.strictEqual(r.st.full, 0.6);
});

test('壞資料不當掉：回到吃飽，原文備份一份，之後照常存', function () {
  ['X', '{', '', 'null', '[]', '42', '"abc"', 'undefined', '{"v":1', new Array(9000).join('a')].forEach(function (raw) {
    var init = {}; init[KEY] = raw; var s = mem(init), r;
    assert.doesNotThrow(function () { r = SAVE.load(s, T0); }, raw.slice(0, 20));
    assert.strictEqual(r.status, 'bad', raw.slice(0, 20)); assert.strictEqual(r.st.full, 1); assert.strictEqual(r.st.t, T0); assert.strictEqual(r.writable, true);
    assert.strictEqual(s.d[BAD], raw.slice(0, 4096), '壞掉的原文留一份');
    assert.strictEqual(s.d[KEY], raw, '讀的時候不清掉原本那一格');
    assert.strictEqual(SAVE.save(s, r.st, 1), true); assert.strictEqual(SAVE.load(s, T0).status, 'ok');
  });
});

test('欄位壞掉：壞的用預設、好的留著，數字夾在 0 到 1', function () {
  var cases = [
    ['{"v":1}', 1], ['{"v":1,"full":"0.5","t":"x"}', 1], ['{"v":1,"full":-3,"t":1}', 0], ['{"v":1,"full":9}', 1],
    ['{"v":1,"full":null,"t":null}', 1], ['{"v":1,"full":0.4,"t":"abc"}', 0.4], ['{"v":1,"full":0.4,"t":1e999}', 0.4], ['{"v":1,"full":0.4,"on":"no"}', 0.4]
  ];
  cases.forEach(function (c) {
    var init = {}; init[KEY] = c[0]; var r = SAVE.load(mem(init), T0);
    assert.strictEqual(r.status, 'ok', c[0]); assert.strictEqual(r.st.full, c[1], c[0]); assert.ok(isFinite(r.st.t), c[0]); assert.strictEqual(r.on, 1, c[0]);
    var a = CARE.advance(r.st, T0 + H); assert.ok(a.full >= 0 && a.full <= 1);
  });
});

test('版本號壞掉：能救的欄位留著，原文備份', function () {
  ['{"full":0.4,"t":' + T0 + '}', '{"v":"1","full":0.4}', '{"v":0,"full":0.4}', '{"v":1.5,"full":0.4}', '{"v":-2,"full":0.4}'].forEach(function (raw) {
    var init = {}; init[KEY] = raw; var s = mem(init), r = SAVE.load(s, T0);
    assert.strictEqual(r.status, 'bad', raw); assert.strictEqual(r.st.full, 0.4, raw); assert.strictEqual(s.d[BAD], raw); assert.strictEqual(r.writable, true);
  });
});

test('比這版新的存檔：讀得懂的拿來用，不寫回去', function () {
  var raw = '{"v":2,"full":0.4,"t":' + T0 + ',"dirt":0.7,"on":1}', init = {}; init[KEY] = raw;
  var s = mem(init), r = SAVE.load(s, T0);
  assert.strictEqual(r.status, 'newer'); assert.strictEqual(r.writable, false); assert.strictEqual(r.st.full, 0.4);
  assert.strictEqual(s.writes.length, 0, '讀新版存檔時一個字都不寫'); assert.strictEqual(s.d[KEY], raw);
});

test('之後換版本：舊資料照 UP 轉上來；缺轉換的當壞資料處理，不當掉', function () {
  var raw = '{"v":1,"full":0.4,"t":' + T0 + ',"on":0}', init = {}; init[KEY] = raw;
  SAVE.UP[1] = function (o) { return { v: 2, full: o.full / 2, t: o.t, on: o.on }; };   // 假裝版本 2 把肚子的刻度改了
  try {
    var r = SAVE.load(mem(init), T0, 2);
    assert.strictEqual(r.status, 'ok'); assert.strictEqual(r.st.full, 0.2); assert.strictEqual(r.on, 0); assert.strictEqual(r.writable, true);
    assert.strictEqual(SAVE.load(mem(init), T0).st.full, 0.4, '版本 1 讀版本 1 不經過轉換');
    SAVE.UP[1] = function () { throw new Error('x'); };
    var s2 = mem(init), r2; assert.doesNotThrow(function () { r2 = SAVE.load(s2, T0, 2); });
    assert.strictEqual(r2.status, 'bad'); assert.strictEqual(s2.d[BAD], raw);
  } finally { delete SAVE.UP[1]; }
  var s3 = mem(init), r3 = SAVE.load(s3, T0, 2);                                          // 沒有轉換可用
  assert.strictEqual(r3.status, 'bad'); assert.strictEqual(r3.st.full, 0.4); assert.strictEqual(s3.d[BAD], raw);
});

test('只寫自己那一格，現有的存檔一個字都不變', function () {
  var o = others(), s = mem(o);
  var r = SAVE.load(s, T0); SAVE.save(s, CARE.advance(r.st, T0 + H), 1); SAVE.load(s, T0 + H); SAVE.save(s, r.st, 0);
  s.d[KEY] = 'X'; SAVE.load(s, T0);
  Object.keys(others()).forEach(function (k) { assert.strictEqual(s.d[k], others()[k], k); });
  s.writes.forEach(function (k) { assert.ok(k === KEY || k === BAD, '寫到 ' + k); });
});

test('存放處壞掉（讀寫都丟例外、或根本沒有）：不當掉，當作吃飽', function () {
  var boom = { getItem: function () { throw new Error('no'); }, setItem: function () { throw new Error('full'); } }, r;
  assert.doesNotThrow(function () { r = SAVE.load(boom, T0); });
  assert.strictEqual(r.status, 'nostore'); assert.strictEqual(r.st.full, 1);
  assert.strictEqual(SAVE.save(boom, r.st, 1), false);
  assert.doesNotThrow(function () { r = SAVE.load(null, T0); }); assert.strictEqual(r.st.full, 1);
  assert.strictEqual(SAVE.save(null, r.st, 1), false);
  var ro = mem(); ro.setItem = function () { throw new Error('quota'); }; ro.d[KEY] = 'X';
  assert.doesNotThrow(function () { r = SAVE.load(ro, T0); }); assert.strictEqual(r.status, 'bad');
});

test('要存的狀態本身是壞的：寫進去的還是合法的', function () {
  [null, {}, { full: NaN, t: 'x' }, { full: 7, t: T0 }].forEach(function (st) {
    var s = mem(); SAVE.save(s, st, 1); var o = JSON.parse(s.d[KEY]);
    assert.ok(o.full >= 0 && o.full <= 1 && isFinite(o.t) && o.v === 1);
  });
});

test('存檔裡只有遊戲狀態：v、full、t、on、dirt、tired、nap', function () {
  var s = mem(); SAVE.save(s, CARE.fresh(T0), 1);
  assert.deepStrictEqual(Object.keys(JSON.parse(s.d[KEY])).sort(), ['dirt', 'filthAt', 'full', 'nap', 'on', 'shed', 'sickAt', 'sickPet', 'sickTr', 'soothed', 'starveAt', 't', 'tired', 'trBak', 'v', 'wellAt', 'wish', 'wishDay', 'wishDone']);
});

test('舊存檔（只有 full、t、on）：肚子不變，乾淨、不睏、醒著，版本號不變', function () {
  var init = {}; init[KEY] = '{"v":1,"full":0.4,"t":' + T0 + ',"on":1}';
  var s = mem(init), r = SAVE.load(s, T0);
  assert.strictEqual(r.status, 'ok'); assert.strictEqual(r.st.full, 0.4); assert.strictEqual(r.st.t, T0);
  assert.deepStrictEqual(r.st.dirt, [0, 0, 0, 0, 0, 0]); assert.strictEqual(r.st.tired, 0); assert.strictEqual(r.st.nap, 0);
  SAVE.save(s, r.st, r.on); assert.strictEqual(JSON.parse(s.d[KEY]).v, 1);
});

test('髒、睏、睡著：存了再讀一樣；關著睡滿 6 小時回來是醒的、不睏', function () {
  var s = mem(), st = CARE.advance(CARE.fresh(T0), T0 + 18 * H);
  st = CARE.wash(st, T0 + 18 * H, 0, 1).st;
  var sl = CARE.sleep(st, T0 + 18 * H); assert.strictEqual(sl.slept, true);
  SAVE.save(s, sl.st, 1);
  var r = SAVE.load(s, T0 + 18 * H);
  assert.deepStrictEqual(r.st.dirt, [0, 1, 0.25, 0, 0, 0]); near(r.st.tired, 0.9); assert.strictEqual(r.st.nap, T0 + 18 * H);
  var still = CARE.read(CARE.advance(r.st, T0 + 20 * H)); assert.strictEqual(still.asleep, true);
  var up = CARE.read(CARE.advance(r.st, T0 + 24 * H)); assert.strictEqual(up.asleep, false); assert.strictEqual(up.sleepy, false); assert.strictEqual(up.tiredPct, 0);
});

test('新欄位壞掉：用預設或夾回範圍，不當掉', function () {
  ['"dirt":0.7', '"dirt":"x"', '"dirt":{}', '"dirt":null', '"dirt":[9,-1,"a",null]', '"tired":9', '"tired":"x"', '"tired":-1', '"nap":-5', '"nap":"x"', '"nap":1e999', '"dirt":[1,1,1,1,1,1,1,1,1]'].forEach(function (f) {
    var init = {}; init[KEY] = '{"v":1,"full":0.4,"t":' + T0 + ',' + f + '}'; var r = SAVE.load(mem(init), T0);
    assert.strictEqual(r.status, 'ok', f); assert.strictEqual(r.st.full, 0.4, f);
    assert.strictEqual(r.st.dirt.length, 6, f); r.st.dirt.forEach(function (x) { assert.ok(x >= 0 && x <= 1, f); });
    assert.ok(r.st.tired >= 0 && r.st.tired <= 1, f); assert.ok(r.st.nap >= 0 && r.st.nap <= r.st.t, f);
  });
});

test('這個檔沒有自己去碰 localStorage、系統時間、畫面，也沒有印東西', function () {
  var src = require('fs').readFileSync(require('path').join(__dirname, 'care-save.js'), 'utf8');
  var code = src.split('\n').filter(function (l) { return !/^\s*\/\//.test(l); }).join('\n').replace(/\/\/.*$/gm, '');
  assert.ok(!/\b(localStorage|document|window|Date|performance|console)\b/.test(code));
  assert.ok(!/nienie\.(imp|brain|walk|view|slime|feel|b8)/.test(code), '不准出現現有的 key');
});

test('C1 舊存檔（只有 full、t、on）：健康、肚子不變', function () {
  var init = {}; init[KEY] = '{"v":1,"full":0.6,"t":' + T0 + ',"on":1}';
  var r = SAVE.load(mem(init), T0);
  assert.strictEqual(r.status, 'ok'); assert.strictEqual(r.st.full, 0.6); assert.strictEqual(r.st.sickAt, 0); assert.strictEqual(r.st.sickTr, -1); assert.deepStrictEqual(r.st.trBak, {});
  assert.strictEqual(CARE.isSick(CARE.advance(r.st, T0)), false);
});

test('C1 生病、熟度備份存了再讀都一樣；熟度那一格沒被碰', function () {
  var s = mem(others()), q = CARE.toll(CARE.fresh(T0), T0 + 72 * H, 'taro', 0.62);
  SAVE.save(s, q.st, 1);
  var r = SAVE.load(s, T0 + 72 * H).st;
  ['starveAt', 'filthAt', 'sickAt', 'wellAt', 'soothed', 'sickPet'].forEach(function (k) { assert.strictEqual(r[k], q.st[k], k); });
  near(r.sickTr, 0.62); near(r.shed, q.st.shed); assert.deepStrictEqual(r.trBak, { taro: 0.62 });
  assert.strictEqual(s.d['nienie.imp'], others()['nienie.imp']);
});

test('願望：存了再讀一樣；舊存檔沒有就是沒有願望；壞值當沒有', function () {
  var s = mem(); SAVE.save(s, Object.assign(CARE.fresh(T0), { wishDay: 20270105, wish: 'eat', wishDone: 1 }), 1);
  var r = SAVE.load(s, T0).st; assert.deepStrictEqual([r.wishDay, r.wish, r.wishDone], [20270105, 'eat', 1]);
  [',"x":1', ',"wishDay":20270105,"wish":"<b>"', ',"wish":"eat"'].forEach(function (extra) {
    var o = {}; o[KEY] = '{"v":1,"full":0.5,"t":' + T0 + ',"on":1' + extra + '}';
    var q = SAVE.load(mem(o), T0); assert.strictEqual(q.status, 'ok'); assert.deepStrictEqual([q.st.wishDay, q.st.wish, q.st.wishDone], [0, '', 0]); assert.strictEqual(q.st.full, 0.5);
  });
});

tests.forEach(function (t) {
  try { t[1](); } catch (e) { failed++; console.log('FAIL ' + t[0] + '\n     ' + (e && e.message)); }
});
console.log('care-save: ' + (tests.length - failed) + '/' + tests.length + ' ok');
process.exit(failed ? 1 : 0);
