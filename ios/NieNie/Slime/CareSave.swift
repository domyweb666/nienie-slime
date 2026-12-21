import Foundation

/// 養成存檔（網頁 `care-save.js`，逐行照搬）。用自己的一格 `nienie.care`，絕不讀寫 `nienie.imp`、`nienie.brain` 等現有的 key。
/// 壞掉的原文留一份在 `nienie.care.bad`（只留最近一份），不直接清掉。存檔內容不印到 log。
///
/// 存的樣子（版本 1，跟網頁同一串字）：`{"v":1,"full":0.333333,"t":1800000000000,"on":1}`
/// full 肚子 0 到 1；t 這個數字是幾點算的（毫秒）；on 養成總開關。
/// 之後改格式：version 加 1，在 up 補一條「從舊版轉成下一版」，舊資料才讀得回來。
enum CareSave {
    static let key = "nienie.care", badKey = "nienie.care.bad", version = 1, maxLen = 4096

    /// 舊版轉新版：up[n] 把版本 n 的資料轉成 n+1。現在只有版本 1，所以是空的
    private static let up: [Int: ([String: Any]) -> [String: Any]] = [:]

    /// empty 沒存過｜ok 讀到了｜bad 壞資料（已備份，能救的欄位留著）｜newer 比這版新（這次不寫，免得蓋掉）。
    /// 網頁多一個 nostore（瀏覽器存不了）；UserDefaults 讀寫不會丟錯，這裡沒有
    enum Status { case empty, ok, bad, newer }

    struct Loaded {
        let st: Care.State
        let on: Bool
        let status: Status
        let writable: Bool
    }

    /// JSON 裡的數字；布林不算（網頁的 typeof true 不是 number）
    private static func num(_ v: Any?) -> Double? {
        guard let n = v as? NSNumber, CFGetTypeID(n) != CFBooleanGetTypeID() else { return nil }
        return n.doubleValue
    }

    /// 讀。永遠回一個能用的狀態
    static func load(_ store: UserDefaults, now: Double) -> Loaded {
        guard let any = store.object(forKey: key) else { return Loaded(st: Care.fresh(now), on: true, status: .empty, writable: true) }
        let raw = any as? String
        var parsed: [String: Any]?
        if let raw, raw.utf16.count <= maxLen {
            parsed = (try? JSONSerialization.jsonObject(with: Data(raw.utf8))) as? [String: Any]
        }
        guard var o = parsed else {
            store.set(String((raw ?? String(describing: any)).prefix(maxLen)), forKey: badKey)
            return Loaded(st: Care.fresh(now), on: true, status: .bad, writable: true)
        }
        var status = Status.ok, writable = true
        let v = num(o["v"]) ?? .nan
        if !v.isFinite || v < 1 || v != v.rounded(.down) {
            store.set(raw, forKey: badKey); status = .bad                 // 版本號壞了：欄位能救就救
        } else if v > Double(version) {
            status = .newer; writable = false                             // 新版存的：讀得懂的欄位拿來用，但不寫回去
        } else {
            var at = Int(v)
            while at < version {
                guard let step = up[at] else { store.set(raw, forKey: badKey); status = .bad; break }
                o = step(o)
                at += 1
            }
        }
        let st = Care.sane(full: num(o["full"]), t: num(o["t"]), now: now)
        return Loaded(st: st, on: num(o["on"]) != 0, status: status, writable: writable)
    }

    /// 寫。只寫 `nienie.care` 這一格
    static func save(_ store: UserDefaults, state: Care.State, on: Bool) {
        let s = Care.sane(full: state.full, t: state.t, now: 0)
        // 肚子最多六位小數、尾巴的 0 不寫（網頁 +full.toFixed(6)）
        var full = String(format: "%.6f", s.full)
        while full.hasSuffix("0") { full.removeLast() }
        if full.hasSuffix(".") { full.removeLast() }
        let t = String(format: "%.0f", s.t.rounded())
        store.set("{\"v\":\(version),\"full\":\(full),\"t\":\(t),\"on\":\(on ? 1 : 0)}", forKey: key)
    }
}
