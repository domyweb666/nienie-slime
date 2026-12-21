import SwiftUI
import UserNotifications

/// 通知（PRD 故事 10，只有 iPhone 版）。總開關預設關（還沒在真機驗過）；關著時不問權限、不排、已經排的清掉。
/// 只用本機通知，不接推播伺服器。自己的一格 `nienie.notify`，內容不印到 log。養成的存檔 `nienie.care` 這裡不碰。
///
/// 存的樣子（版本 1）：`{"v":1,"on":0,"asked":0}`
/// on 總開關；asked 問過權限了沒
struct CareNotifyRecord {
    static let key = "nienie.notify", version = 1, maxLen = 1024

    var on = false
    var asked = false

    /// 沒存過、壞掉：用預設（關）。比這版新的：當作關著，而且不寫回去
    static func load(_ store: UserDefaults) -> (record: CareNotifyRecord, writable: Bool) {
        var r = CareNotifyRecord()
        guard let raw = store.string(forKey: key), raw.utf16.count <= maxLen,
              let o = (try? JSONSerialization.jsonObject(with: Data(raw.utf8))) as? [String: Any],
              let v = (o["v"] as? NSNumber)?.intValue, v >= 1 else { return (r, true) }
        if v > version { return (r, false) }
        r.on = (o["on"] as? NSNumber)?.intValue == 1
        r.asked = (o["asked"] as? NSNumber)?.intValue == 1
        return (r, true)
    }

    func save(_ store: UserDefaults) {
        store.set("{\"v\":\(Self.version),\"on\":\(on ? 1 : 0),\"asked\":\(asked ? 1 : 0)}", forKey: Self.key)
    }
}

/// 系統呼叫那一層：權限、開關、面板讀數
final class CareNotify: ObservableObject {
    enum Permission { case notAsked, allowed, denied }

    @Published private(set) var on = false
    @Published private(set) var permission = Permission.notAsked
    /// 系統權限框之前那一句話（安全標準：問之前先講會通知什麼）
    @Published var showAsk = false

    private let store: UserDefaults
    private var record: CareNotifyRecord
    private let writable: Bool
    private let center = UNUserNotificationCenter.current()

    init(store: UserDefaults = .standard) {
        self.store = store
        (record, writable) = CareNotifyRecord.load(store)
        on = record.on
    }

    private func save() { if writable { record.save(store) } }

    func toggle() {
        record.on.toggle()
        on = record.on
        save()
        if !on { showAsk = false }
        refreshPermission()
    }

    /// 問系統現在的權限（使用者可能在系統設定改過），回主執行緒
    func refreshPermission(_ then: ((Permission) -> Void)? = nil) {
        center.getNotificationSettings { [weak self] s in
            let p: Permission
            switch s.authorizationStatus {
            case .notDetermined: p = .notAsked
            case .denied: p = .denied
            default: p = .allowed
            }
            DispatchQueue.main.async {
                self?.permission = p
                then?(p)
            }
        }
    }

    // MARK: - 權限（片 F1）

    /// 牠剛吃下一口。總開關開著、沒問過：等吞的動作演完再開口
    func fed() {
        guard on, !record.asked else { return }
        refreshPermission { [weak self] p in
            guard let self else { return }
            if p != .notAsked { self.record.asked = true; self.save(); return }
            DispatchQueue.main.asyncAfter(deadline: .now() + 1.5) { [weak self] in
                guard let self, self.on, !self.record.asked else { return }
                self.showAsk = true
            }
        }
    }

    /// 看完那一句話：記下「問過了」，跳系統的框。答應或拒絕都不再問
    func ask() {
        showAsk = false
        guard on, !record.asked else { return }
        record.asked = true
        save()
        center.requestAuthorization(options: [.alert, .sound]) { [weak self] _, _ in
            DispatchQueue.main.async { self?.refreshPermission() }
        }
    }
}

/// 第一次餵完之後的那一句話
struct CareNotifyAsk: ViewModifier {
    @ObservedObject var notify: CareNotify

    func body(content: Content) -> some View {
        content.alert("要提醒你嗎", isPresented: $notify.showAsk) {
            Button("知道了") { notify.ask() }
        } message: {
            Text("牠肚子餓的時候提醒你一下，一天最多一則，晚上不吵你。下一步由手機問你要不要允許。")
        }
    }
}

/// 面板「養成」那一塊最下面的兩排。chip 用面板自己的那顆按鈕
struct CareNotifyRows<Chip: View>: View {
    @ObservedObject var notify: CareNotify
    let chip: (String, Bool, @escaping () -> Void) -> Chip

    private var status: String {
        switch notify.permission {
        case .notAsked: return "通知權限：還沒問（餵牠一次才會問）"
        case .allowed: return "通知權限：已允許"
        case .denied: return "通知權限：已拒絕（要改到 iPhone 的「設定」裡開）"
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 6) {
                chip("通知（還沒在真機驗過）：" + (notify.on ? "開" : "關"), notify.on) { notify.toggle() }
                Spacer(minLength: 0)
            }
            Text(status)
                .font(.rounded(11, .medium))
                .foregroundStyle(Palette.inkSoft)
                .fixedSize(horizontal: false, vertical: true)
        }
        .onAppear { notify.refreshPermission() }
    }
}
