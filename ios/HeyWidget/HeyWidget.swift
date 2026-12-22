import WidgetKit
import SwiftUI
import Security

/// 홈 화면 위젯 — 앱(웹)이 보낸 { kind, data, date } 를 키체인 공유 그룹에서 읽어 그린다.
/// Android HeyStreakWidget 과 같은 내용: 홈 '연속 학습' 버튼처럼 노란 입체 버튼 · 불꽃 · 'n일 연속'.
/// 날짜가 바뀌었는데 아직 앱을 열지 않았으면 '오늘 학습 전'(불꽃 꺼짐 + 안내 한 줄)으로 보인다.
enum HeyWidgetStore {
  static let group = "BB8GGQPRRX.com.ghmate.heyvoca.shared"
  static func load() -> [String: Any] {
    let q: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "heyvoca.widget",
      kSecAttrAccount as String: "payload",
      kSecAttrAccessGroup as String: group,
      kSecReturnData as String: true,
      kSecMatchLimit as String: kSecMatchLimitOne,
    ]
    var out: AnyObject?
    guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data,
          let o = try? JSONSerialization.jsonObject(with: d) as? [String: Any] else { return [:] }
    return o
  }
  static func today(_ date: Date = Date()) -> String {
    let f = DateFormatter(); f.locale = Locale(identifier: "ko_KR"); f.timeZone = .current; f.dateFormat = "yyyy-MM-dd"
    return f.string(from: date)
  }
}

struct StreakEntry: TimelineEntry {
  let date: Date
  let days: Int
  let lit: Bool
}

struct StreakProvider: TimelineProvider {
  func placeholder(in context: Context) -> StreakEntry { StreakEntry(date: Date(), days: 7, lit: true) }
  func getSnapshot(in context: Context, completion: @escaping (StreakEntry) -> Void) {
    completion(context.isPreview ? placeholder(in: context) : entry(at: Date()))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<StreakEntry>) -> Void) {
    let now = Date()
    let midnight = Calendar.current.startOfDay(for: now.addingTimeInterval(86_400))
    // 자정에 '오늘 학습 전'으로 바뀌도록 두 번째 항목을 미리 둔다
    completion(Timeline(entries: [entry(at: now), entry(at: midnight)], policy: .after(midnight.addingTimeInterval(60))))
  }
  private func entry(at date: Date) -> StreakEntry {
    let p = HeyWidgetStore.load()
    let d = p["data"] as? [String: Any] ?? [:]
    let sameDay = (p["date"] as? String) == HeyWidgetStore.today(date)
    let days = (d["days"] as? NSNumber)?.intValue ?? 0
    let lit = sameDay && ((d["studied_today"] as? Bool) ?? false)
    return StreakEntry(date: date, days: days, lit: lit)
  }
}

private extension Color {
  init(hex: UInt32) { self.init(red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255) }
}

/// 홈 '연속 학습' 버튼(Slab)과 같은 노란 입체 바탕 — 아래 두께층 + 윗면 + 위쪽 흰 띠
struct SlabBackground: View {
  var body: some View {
    ZStack {
      Color(hex: 0xF2C46F)
      GeometryReader { g in
        RoundedRectangle(cornerRadius: 18, style: .continuous)
          .fill(Color(hex: 0xFDE29B))
          .overlay(RoundedRectangle(cornerRadius: 18, style: .continuous).stroke(Color(hex: 0xE8B665), lineWidth: 2))
          .overlay(alignment: .topLeading) {
            Capsule().fill(Color.white.opacity(0.55)).frame(width: g.size.width * 0.28, height: 5).padding(.leading, 14).padding(.top, 9)
          }
          .frame(width: g.size.width - 8, height: g.size.height - 16)
          .position(x: g.size.width / 2, y: (g.size.height - 16) / 2 + 4)
      }
    }
  }
}

struct StreakView: View {
  let entry: StreakEntry
  var body: some View {
    VStack(spacing: 2) {
      Image(entry.lit ? "fireball" : "fireball_off")
        .resizable().scaledToFit().frame(height: 62)
      Text("\(entry.days)일 연속")
        .font(.system(size: 22, weight: .heavy, design: .rounded))
        .foregroundColor(Color(hex: 0x5B3A30))
        .minimumScaleFactor(0.6).lineLimit(1)
      if !entry.lit {
        Text(entry.days > 0 ? "오늘 불을 붙여요" : "첫 불을 붙여요")
          .font(.system(size: 12, weight: .bold, design: .rounded))
          .foregroundColor(Color(hex: 0xB08A3E))
          .lineLimit(1)
      }
    }
    .padding(.bottom, 10)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}

struct HeyStreakWidget: Widget {
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HeyStreakWidget", provider: StreakProvider()) { entry in
      if #available(iOS 17.0, *) {
        StreakView(entry: entry).containerBackground(for: .widget) { SlabBackground() }
      } else {
        StreakView(entry: entry).background(SlabBackground())
      }
    }
    .configurationDisplayName("연속 학습")
    .description("오늘 학습했는지와 연속 일수를 보여 줘요")
    .supportedFamilies([.systemSmall])
  }
}

@main
struct HeyWidgetBundle: WidgetBundle {
  var body: some Widget { HeyStreakWidget() }
}
