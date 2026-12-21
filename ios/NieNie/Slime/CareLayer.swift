import Foundation

/// 養成那一層（網頁 `index.html` 的 RAISE、FOOD、CAREFX）。只在窗台場景、養成開著時作用；原本的程式只透過這個物件碰到養成：
/// hk 餓的樣子 0 到 1（0 時 SlimeRig 的每個接點都乘 1）；bulgeT 吞下去鼓一下；look 眼睛要看的地方；down、release、step 由 SlimeRig 呼叫。
///
/// 食物：盤子上永遠有一顆草莓。手指落在上面就拿起來（手指的 mode 是 .none，多一個 food），碰到牠：肯吃（肚子低於 75%）就吞，
/// 0.35 秒吸進中心、咕嚕、鼓一下、肚子加一口、馬上存檔。在窗台上方放手會掉到窗台上，牠自己走過去，碰到就吞；不肯吃就看 0.9 秒再撥下窗台。
/// 放在窗台以外的地方直接回盤子，16 秒沒人理也回盤子。一次只有一顆在外面。
final class CareLayer {
    /// tray 在盤子｜held 手上｜fall 掉落｜rest 在窗台上｜sniff 牠在聞｜flick 被撥開｜back 飛回盤子｜eat 被吸進去｜gone 剛吃完，盤子空 0.8 秒
    enum FoodState { case tray, held, fall, rest, sniff, flick, back, eat, gone }

    struct Food {
        var st = FoodState.tray
        var x = 0.0, y = 0.0, vx = 0.0, vy = 0.0
        var t0 = 0.0, x0 = 0.0, y0 = 0.0
        var finger: ObjectIdentifier?
        var rot = 0.0
    }

    /// 網頁的 FOODK：半徑、拿著時抬高多少（點）、按到盤子的範圍（R）、多久叫牠走一次、看多久才撥開、多久沒人理回盤子（秒）
    static let rad = 13.0, lift = 22.0
    private static let grab = 0.36, hunt = 2.5, sniff = 0.9, giveUp = 16.0

    private(set) var on = true
    private(set) var hk = 0.0
    private(set) var bulgeT = -9.0
    private(set) var look: (x: Double, y: Double)?
    private(set) var icon = false
    private(set) var food = Food()
    private(set) var now = 0.0        // 上一次看到的 rig 時鐘（秒），畫面用
    private var huntT = -9.0
    var grey = false                  // 量測的灰盒：養成整層收起來

    private var st: Care.State
    private let clock = CareClock()
    private let store: UserDefaults
    private var writable = true
    private(set) var status = CareSave.Status.empty
    var onFed: (() -> Void)?          // 吃下一口（通知在第一次餵完才問權限）

    init(store: UserDefaults = .standard) {
        self.store = store
        st = Care.fresh(clock.now())
    }

    // MARK: - 數值與存檔

    /// 每次打開都存一筆：第一次開、壞資料重來要從這一刻起算；存檔記的時間比現在晚（快轉過、手機時間往回調）也要改記成現在，不然牠會一直不餓
    func load() {
        let o = CareSave.load(store, now: clock.now())
        st = o.st; on = o.on; writable = o.writable; status = o.status
        if on { st = Care.advance(st, now: clock.now()) }
        save()
    }

    /// 讀到比這版新的存檔時 writable 是 false，不蓋
    func save() {
        guard writable else { return }
        _ = read()
        CareSave.save(store, state: st, on: on)
    }

    /// 關著回 nil
    @discardableResult
    func read() -> Care.Read? {
        guard on else { return nil }
        st = Care.advance(st, now: clock.now())
        return Care.read(st)
    }

    /// 關著的時候時間不算（重新打開從那一刻起算）
    func setOn(_ v: Bool) {
        guard v != on else { return }
        read()
        on = v
        if v { st.t = clock.now() }
        save()
    }

    func skip(hours: Double) {
        if on { clock.skip(hours * Care.hour) }
        save()
    }

    func refill() {
        if on { st = Care.fresh(clock.now()) }
        save()
    }

    /// 給通知排程看的：牠現在的狀態。養成關著、沒有窗台是 nil
    func notifyState(_ rig: SlimeRig) -> Care.State? {
        guard isLive(rig), read() != nil else { return nil }
        return st
    }

    // MARK: - 食物

    func isLive(_ rig: SlimeRig) -> Bool { on && rig.sillOn && rig.sillG != nil && !grey }

    /// 盤子：窗台下面正中間
    func tray(_ rig: SlimeRig, _ g: SlimeRig.SillGeo) -> (x: Double, y: Double) { ((g.l + g.r) / 2, g.fl + rig.R) }

    private func reset() {
        food.st = .tray; food.vx = 0; food.vy = 0; food.finger = nil; food.t0 = now - 9; food.rot = 0
    }

    private func touches(_ rig: SlimeRig) -> Bool { rig.careTouches(food.x, food.y, Self.rad + rig.R * 0.06) }

    private func back() { food.st = .back; food.t0 = now; food.x0 = food.x; food.y0 = food.y; food.finger = nil }

    private func eat(_ rig: SlimeRig) {
        food.st = .eat; food.t0 = now; food.x0 = food.x; food.y0 = food.y; food.finger = nil
        if rig.careAsleep { rig.careWake() }
    }

    /// 碰到牠：肯吃就吞；不肯吃，醒著就聞一下，睡著就不吵牠
    private func meet(_ rig: SlimeRig, wants: Bool) {
        if wants { eat(rig) }
        else if rig.careAsleep { back() }
        else { food.st = .sniff; food.t0 = now; food.finger = nil }
    }

    /// 手指落下（身體外面）：落在食物上就拿起來，回 true。x, y 是世界座標，sx, sy 是畫面座標
    func down(_ rig: SlimeRig, id: ObjectIdentifier, x: Double, y: Double, sx: Double, sy: Double) -> Bool {
        guard isLive(rig), let g = rig.sillG else { return false }
        now = rig.careNow
        let p = tray(rig, g)
        let hit: Bool
        if food.st == .tray { hit = hypot(x - p.x, y - (p.y - Self.rad)) < rig.R * Self.grab }
        else { hit = (food.st == .rest || food.st == .fall) && hypot(x - food.x, y - food.y) < Self.rad * 2.4 }
        guard hit else { return false }
        if food.st == .tray { food.x = p.x; food.y = p.y - Self.rad }
        food.st = .held; food.finger = id; food.t0 = now; food.vx = 0; food.vy = 0
        rig.careHold(id, x: x, y: y, sx: sx, sy: sy)
        rig.onEvent?(.sfx(kind: "press", gain: 0.2, rate: 1))
        return true
    }

    /// 拿著食物的手指放開（vx, vy 是那根手指平滑過的速度）
    func release(_ rig: SlimeRig, id: ObjectIdentifier, vx: Double, vy: Double) {
        guard food.st == .held, food.finger == id else { return }
        food.finger = nil
        now = rig.careNow
        guard isLive(rig), let g = rig.sillG else { reset(); return }
        let R = rig.R
        func cap(_ v: Double) -> Double { max(-R * 4, min(R * 4, v.isFinite ? v : 0)) * 0.5 }
        if food.y < g.fl - 2 && food.x > g.l && food.x < g.r {
            food.st = .fall; food.vx = cap(vx); food.vy = cap(vy); food.t0 = now
        } else {
            back()
        }
    }

    /// 每幀一次（網頁 CAREFX.step）
    func step(_ rig: SlimeRig, dt: Double) {
        let t = rig.careNow
        now = t
        guard isLive(rig), let g = rig.sillG, let r = read(), let c = rig.careCentre else {
            hk = 0; look = nil; icon = false
            if food.st != .tray {
                if let id = food.finger { rig.fingers[id]?.food = false }
                reset()
            }
            return
        }
        let p = tray(rig, g), rad = Self.rad, R = rig.R
        hk += (r.hungerK - hk) * (1 - exp(-dt / 1.2))
        if r.hungerK == 0 && hk < 1e-3 { hk = 0 }
        icon = r.hungry
        // 時鐘被倒回去（換形狀、轉向重建）
        if food.t0 > t + 0.5 { food.t0 = t }
        if huntT > t { huntT = -9 }
        if bulgeT > t { bulgeT = -9 }
        var see: (x: Double, y: Double)?
        let u = t - food.t0
        switch food.st {
        case .held:
            if let id = food.finger, let f = rig.fingers[id], f.food {
                let k = 1 - exp(-dt / 0.035)
                food.x += (f.rawX - food.x) * k; food.y += (f.rawY - Self.lift - food.y) * k
                if u > 0.12 && !rig.careAir && touches(rig) { f.food = false; meet(rig, wants: r.wants) }
            } else {
                back()
            }
        case .fall:
            food.vy += rig.careGravity * dt; food.x += food.vx * dt; food.y += food.vy * dt; food.vx *= exp(-dt * 1.2); food.rot += food.vx / rad * dt
            see = (food.x, food.y)
            if food.x < g.l + rad { food.x = g.l + rad; food.vx = abs(food.vx) * 0.4 }
            else if food.x > g.r - rad { food.x = g.r - rad; food.vx = -abs(food.vx) * 0.4 }
            let fy = g.fl - rad * 0.7
            if u > 0.1 && !rig.careAir && touches(rig) {
                meet(rig, wants: r.wants)
            } else if food.y >= fy {
                food.y = fy
                if food.vy > R * 1.2 {
                    food.vy = -food.vy * 0.3; food.vx *= 0.6
                    rig.onEvent?(.sfx(kind: "press", gain: 0.12, rate: 1))
                } else {
                    food.st = .rest; food.vx = 0; food.vy = 0; food.t0 = t
                }
            }
        case .rest:
            if !rig.careAsleep { see = (food.x, food.y) }
            if !rig.careAir && touches(rig) {
                if r.wants || !rig.careAsleep { meet(rig, wants: r.wants) }
            } else if u > Self.giveUp {
                back()
            } else if rig.careCalm && rig.careCanWalk && t - huntT > Self.hunt && (r.wants || !rig.careAsleep) {
                huntT = t
                rig.careWalk(to: food.x)
            }
        case .sniff:
            see = (food.x, food.y)
            if u > Self.sniff {
                let d: Double = food.x >= c.x ? 1 : -1
                food.st = .flick; food.t0 = t; food.vx = d * R * 1.6; food.vy = -R * 4.2
                rig.careVoice("protest", 0.4)
                rig.onEvent?(.sfx(kind: "press", gain: 0.2, rate: 1))
            }
        case .flick:
            food.vy += rig.careGravity * dt; food.x += food.vx * dt; food.y += food.vy * dt; food.rot += food.vx / rad * dt
            see = (food.x, food.y)
            if food.y > g.fl + R * 0.35 || u > 1.5 { back() }
        case .back:
            let e = min(1, u / 0.4), s = e * e * (3 - 2 * e)
            food.x = food.x0 + (p.x - food.x0) * s; food.y = food.y0 + (p.y - rad - food.y0) * s
            if e >= 1 { reset() }
        case .eat:
            let e = min(1, u / 0.35), s = e * e * (3 - 2 * e)
            food.x = food.x0 + (c.x - food.x0) * s; food.y = food.y0 + (c.y - food.y0) * s
            if e >= 1 {
                st = Care.feed(st, now: clock.now()).st
                save()
                onFed?()
                bulgeT = t
                rig.careVoice("gulp", 0.55)
                rig.onEvent?(.sfx(kind: "press", gain: 0.3, rate: 1))
                rig.careLookAtYou(1.4)
                food.st = .gone; food.t0 = t
            }
        case .gone:
            if u > 0.8 { reset(); food.t0 = t }
        case .tray:
            break
        }
        // 餓了每 5.5 秒看盤子 1.6 秒
        if see == nil && r.hungry && food.st == .tray && rig.fingers.isEmpty && t.truncatingRemainder(dividingBy: 5.5) < 1.6 { see = (p.x, p.y - rad) }
        look = see
    }
}
