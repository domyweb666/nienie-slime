import Foundation

/// 養成數值引擎（網頁 `care.js`，逐行照搬）。對外只有幾個問法，全部是純函式：給它狀態和「現在幾點」，它回新的狀態。
/// 這裡不碰畫面、聲音、存檔，也不自己讀系統時間（只有 CareClock 的預設值會讀）。時間一律是毫秒，跟網頁的存檔一樣。
enum Care {
    static let hour = 3600e3
    /// 可調的數字。肚子：吃飽 1，fullHours 小時走到 0；低於 hungryAt 算餓。
    /// 餵：一口加 bite；肚子低於 eatBelow 牠才肯吃（比 hungryAt 高，剛吃一口還吃得下第二口，飽了才推開）
    static let fullHours = 12.0, hungryAt = 0.5, eatBelow = 0.75, bite = 0.6
    /// 髒：身上固定 spots 塊斑，各自 0 到 1，整體髒度是平均。照順序填（第 1 塊填滿換第 2 塊），乾淨後 dirtHours 小時全滿；超過 dirtyAt 算明顯髒。
    /// 睏：tired 0 到 1，醒著 tiredHours 小時走到 1，超過 sleepyAt 算睏。nap 是睡著那一刻的時間（0 是醒著），睡滿 sleepHours 小時歸零、自己醒
    static let dirtHours = 48.0, dirtyAt = 0.5, tiredHours = 20.0, sleepyAt = 0.7, sleepHours = 6.0
    static let spots = 6

    struct State {
        var full: Double
        var t: Double
        var dirt: [Double] = Array(repeating: 0, count: Care.spots)
        var tired: Double = 0
        var nap: Double = 0
    }

    struct Read {
        let full: Double
        let fullPct: Int
        let hungry: Bool
        let starving: Bool
        let label: String
        let wants: Bool        // 現在給牠食物，牠吃不吃
        let hungerK: Double    // 餓的樣子要多明顯：剛開始餓 0.5，餓到底 1，不餓 0
        let dirt: Double
        let dirtPct: Int
        let dirty: Bool
        let tired: Double
        let tiredPct: Int
        let sleepy: Bool
        let asleep: Bool
        let sleepK: Double     // 睏的樣子要多明顯：剛開始睏 0.5，睏到底 1，不睏、睡著了 0
    }

    private static func num(_ x: Double?, _ fallback: Double) -> Double {
        if let x, x.isFinite { return x }
        return fallback
    }
    private static func clamp01(_ x: Double) -> Double { x < 0 ? 0 : (x > 1 ? 1 : x) }

    /// 剛裝好：吃飽、乾淨、不睏、醒著
    static func fresh(_ now: Double) -> State { State(full: 1, t: num(now, 0)) }

    /// 斑的陣列：永遠回一份長度剛好 spots、每個在 0 到 1 的
    private static func spotList(_ a: [Double]?) -> [Double] {
        (0..<spots).map { i in clamp01(num(i < (a?.count ?? 0) ? a?[i] : nil, 0)) }
    }

    /// 把任何讀進來的東西變成合法的狀態：缺的、不是數字的用預設值，數字夾在範圍內
    static func sane(full: Double?, t: Double?, dirt: [Double]? = nil, tired: Double? = nil, nap: Double? = nil, now: Double) -> State {
        let at = num(t, num(now, 0)), n = num(nap, 0)
        return State(full: clamp01(num(full, 1)), t: at, dirt: spotList(dirt), tired: clamp01(num(tired, 0)), nap: n > 0 ? min(n, at) : 0)
    }

    static func sane(_ s: State, now: Double) -> State {
        sane(full: s.full, t: s.t, dirt: s.dirt, tired: s.tired, nap: s.nap, now: now)
    }

    /// 只換「這些數字是幾點算的」，不算中間過的時間。睡著的話，睡著的時刻一起平移（已經睡多久不變）
    static func rebase(_ state: State, now: Double) -> State {
        var s = sane(state, now: now)
        guard now.isFinite else { return s }
        if s.nap != 0 { s.nap = max(1, s.nap + (now - s.t)) }
        s.t = now
        return s
    }

    /// 時間走到 now：肚子照比例往下掉，到 0 就停；髒照順序往斑裡填；醒著越來越睏，睡著越睡越不睏。
    /// 時間倒退（手機時間被往回調）當作沒過時間，並把記的時間改成 now。不這樣做的話牠會凍住，直到真實時間追上原本記的那一刻
    static func advance(_ state: State, now: Double) -> State {
        let s = sane(state, now: now)
        guard now.isFinite else { return s }
        let dt = now - s.t
        if !(dt > 0) { return rebase(s, now: now) }
        var pour = dt / (dirtHours * hour) * Double(spots), dirt = s.dirt
        var i = 0
        while i < spots && pour > 0 {
            let add = min(pour, 1 - dirt[i])
            dirt[i] += add; pour -= add
            i += 1
        }
        var tired = s.tired, nap = s.nap, awake = dt
        if nap != 0 {
            let end = nap + sleepHours * hour
            tired = max(0, tired - max(0, min(now, end) - s.t) / (sleepHours * hour))
            if now >= end { tired = 0; nap = 0; awake = now - max(s.t, end) } else { awake = 0 }
        }
        return State(full: clamp01(s.full - dt / (fullHours * hour)), t: now, dirt: dirt, tired: clamp01(tired + awake / (tiredHours * hour)), nap: nap)
    }

    /// 給畫面和面板看的讀數
    static func read(_ state: State) -> Read {
        let s = sane(state, now: 0)
        let starving = s.full <= 0, hungry = s.full < hungryAt
        let hungerK: Double = hungry && hungryAt > 0 ? 0.5 + 0.5 * (1 - s.full / hungryAt) : 0
        var dirtK = 0.0
        for i in 0..<spots { dirtK += s.dirt[i] / Double(spots) }
        let sleepy = s.tired >= sleepyAt - 1e-9   // 1e-9：剛好 14 小時不要被小數誤差算成還不睏
        let sleepK: Double = sleepy && s.nap == 0 ? 0.5 + 0.5 * min(1, max(0, (s.tired - sleepyAt) / max(1e-6, 1 - sleepyAt))) : 0
        return Read(full: s.full, fullPct: Int((s.full * 100).rounded()), hungry: hungry, starving: starving,
                    label: starving ? "很餓" : (hungry ? "餓" : ""), wants: s.full < eatBelow, hungerK: hungerK,
                    dirt: dirtK, dirtPct: Int((dirtK * 100).rounded()), dirty: dirtK >= dirtyAt - 1e-9,
                    tired: s.tired, tiredPct: Int((s.tired * 100).rounded()), sleepy: sleepy, asleep: s.nap > 0, sleepK: sleepK)
    }

    /// 餵一口。先把時間走到 now 再加；不肯吃（已經夠飽）就原樣回來
    static func feed(_ state: State, now: Double) -> (st: State, ate: Bool) {
        var s = advance(state, now: now)
        if !(s.full < eatBelow) { return (s, false) }
        s.full = clamp01(s.full + bite)
        return (s, true)
    }

    /// 洗掉第 i 塊斑的 amt（剩不到 0.02 直接清掉）；i 是 -1 就整隻洗乾淨。washed 是洗掉多少（整體髒度的比例）
    static func wash(_ state: State, now: Double, spot i: Int, amount: Double) -> (st: State, washed: Double) {
        var s = advance(state, now: now)
        let a = clamp01(num(amount, 1))
        var before = 0.0, after = 0.0
        for j in 0..<spots {
            before += s.dirt[j]
            if i == -1 { s.dirt[j] = 0 }
            else if i == j { s.dirt[j] = max(0, s.dirt[j] - a); if s.dirt[j] < 0.02 { s.dirt[j] = 0 } }
            after += s.dirt[j]
        }
        return (s, (before - after) / Double(spots))
    }

    /// 哄睡：睏了才睡得著
    static func sleep(_ state: State, now: Double) -> (st: State, slept: Bool) {
        var s = advance(state, now: now)
        if s.nap != 0 || !read(s).sleepy { return (s, false) }
        s.nap = max(1, s.t)
        return (s, true)
    }

    /// 叫醒。woke 本來有沒有在睡
    static func wake(_ state: State, now: Double) -> (st: State, woke: Bool) {
        var s = advance(state, now: now)
        if s.nap == 0 { return (s, false) }
        s.nap = 0
        return (s, true)
    }
}

/// 「現在幾點」的入口。養成的程式一律問它。skip(ms) 把時鐘往後撥（面板快轉）；只能往後，負的、不是數字的不理
final class CareClock {
    private let sys: () -> Double
    private var off = 0.0

    init(sys: @escaping () -> Double = { (Date().timeIntervalSince1970 * 1000).rounded() }) { self.sys = sys }

    func now() -> Double { sys() + off }
    func skip(_ ms: Double) { if ms.isFinite && ms > 0 { off += ms } }
}
