import Foundation

/// 養成數值引擎（網頁 `care.js`，逐行照搬）。對外只有幾個問法，全部是純函式：給它狀態和「現在幾點」，它回新的狀態。
/// 這裡不碰畫面、聲音、存檔，也不自己讀系統時間（只有 CareClock 的預設值會讀）。時間一律是毫秒，跟網頁的存檔一樣。
enum Care {
    static let hour = 3600e3
    /// 可調的數字。肚子：吃飽 1，fullHours 小時走到 0；低於 hungryAt 算餓。
    /// 餵：一口加 bite；肚子低於 eatBelow 牠才肯吃（比 hungryAt 高，剛吃一口還吃得下第二口，飽了才推開）
    static let fullHours = 12.0, hungryAt = 0.5, eatBelow = 0.75, bite = 0.6

    struct State {
        var full: Double
        var t: Double
    }

    struct Read {
        let full: Double
        let fullPct: Int
        let hungry: Bool
        let starving: Bool
        let label: String
        let wants: Bool        // 現在給牠食物，牠吃不吃
        let hungerK: Double    // 餓的樣子要多明顯：剛開始餓 0.5，餓到底 1，不餓 0
    }

    private static func num(_ x: Double?, _ fallback: Double) -> Double {
        if let x, x.isFinite { return x }
        return fallback
    }
    private static func clamp01(_ x: Double) -> Double { x < 0 ? 0 : (x > 1 ? 1 : x) }

    /// 剛裝好：吃飽
    static func fresh(_ now: Double) -> State { State(full: 1, t: num(now, 0)) }

    /// 把任何讀進來的東西變成合法的狀態：缺的、不是數字的用預設值，數字夾在範圍內
    static func sane(full: Double?, t: Double?, now: Double) -> State {
        State(full: clamp01(num(full, 1)), t: num(t, num(now, 0)))
    }

    /// 時間走到 now：肚子照比例往下掉，到 0 就停。
    /// 時間倒退（手機時間被往回調）當作沒過時間，並把記的時間改成 now。不這樣做的話牠會凍住，直到真實時間追上原本記的那一刻
    static func advance(_ state: State, now: Double) -> State {
        let s = sane(full: state.full, t: state.t, now: now)
        guard now.isFinite else { return s }
        let dt = now - s.t
        if !(dt > 0) { return State(full: s.full, t: now) }
        return State(full: clamp01(s.full - dt / (fullHours * hour)), t: now)
    }

    /// 給畫面和面板看的讀數
    static func read(_ state: State) -> Read {
        let s = sane(full: state.full, t: state.t, now: 0)
        let starving = s.full <= 0, hungry = s.full < hungryAt
        let hungerK: Double = hungry && hungryAt > 0 ? 0.5 + 0.5 * (1 - s.full / hungryAt) : 0
        return Read(full: s.full, fullPct: Int((s.full * 100).rounded()), hungry: hungry, starving: starving,
                    label: starving ? "很餓" : (hungry ? "餓" : ""), wants: s.full < eatBelow, hungerK: hungerK)
    }

    /// 餵一口。先把時間走到 now 再加；不肯吃（已經夠飽）就原樣回來
    static func feed(_ state: State, now: Double) -> (st: State, ate: Bool) {
        let s = advance(state, now: now)
        if !(s.full < eatBelow) { return (s, false) }
        return (State(full: clamp01(s.full + bite), t: s.t), true)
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
