import WidgetKit
import SwiftUI
import Security

// 홈 화면(작은·중간)과 잠금 화면(네모·동그라미·한 줄) 위젯. 하는 일은 Android HeyWidget.kt 와 같다.
// 앱이 날짜별로 미리 계산한 내용(plan — src/v2/lib/widgetPlan.js)을 키체인 공유 그룹에 넣어 두면,
// 여기서는 기기 날짜에 맞는 칸을 고르고 시각에 맞는 장면으로 그린다.

// MARK: - 내용

struct DayPlan {
  var n = 0            // 연속 일수
  var lit = false      // 오늘 학습함
  var cells: [Character] = Array("TFFFFFF") // S 학습 · P 보호권 · T 오늘 아직 · F 앞날
  var today = 0        // 오늘 칸 번호
  var special = ""     // shield · restart · gone · record ('' 이면 시각으로 고른다)
}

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

  static func iso(_ date: Date) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX"); f.calendar = Calendar(identifier: .gregorian); f.dateFormat = "yyyy-MM-dd"
    return f.string(from: date)
  }

  static func plan(_ p: [String: Any], at date: Date) -> DayPlan {
    let data = p["data"] as? [String: Any] ?? [:]
    let day = iso(date)
    if let list = data["plan"] as? [[String: Any]] {
      guard let last = list.last else { return DayPlan() }
      let e = list.first { ($0["d"] as? String ?? "") >= day } ?? last
      let cells = Array(e["c"] as? String ?? "")
      guard cells.count == 7 else { return DayPlan() }
      return DayPlan(n: e["n"] as? Int ?? 0, lit: (e["l"] as? Int ?? 0) == 1, cells: cells,
                     today: min(max(e["t"] as? Int ?? 0, 0), 6), special: e["m"] as? String ?? "")
    }
    // 1.2.0 이 저장해 둔 옛 형식 — 새 앱을 한 번 열기 전까지
    let n = data["days"] as? Int ?? 0
    let lit = n > 0 && (p["date"] as? String) == day && (data["studied_today"] as? Bool ?? false)
    let t = lit ? (n - 1) % 7 : n % 7
    return DayPlan(n: n, lit: lit, cells: (0..<7).map { $0 < t ? "S" : $0 == t ? (lit ? "S" : "T") : "F" }, today: t, special: "")
  }
}

// MARK: - 장면

struct Mood {
  let key: String
  let edge: UInt32      // 테두리·아래 두께
  let ink: UInt32       // 학습 전 숫자·불꽃의 테두리
  let sky: UInt32       // 학습 전 숫자·불꽃의 속(배경 하늘색)

  static let all: [String: Mood] = Dictionary(uniqueKeysWithValues: [
    Mood(key: "morning", edge: 0xE6C9A8, ink: 0xB0744A, sky: 0xFDE5D6),
    Mood(key: "noon", edge: 0x84C8BC, ink: 0x3F9586, sky: 0xC2F2ED),
    Mood(key: "evening", edge: 0xE2959C, ink: 0xC2616E, sky: 0xFAC9D3),
    Mood(key: "night", edge: 0xA898DA, ink: 0x6F5BB8, sky: 0xC9BEF9),
    Mood(key: "last", edge: 0xD9805C, ink: 0xA8432A, sky: 0xF7A797),
    Mood(key: "done", edge: 0xE8B665, ink: 0xEE8A3C, sky: 0xFCE4A2),
    Mood(key: "chill", edge: 0x84C8BC, ink: 0xEE8A3C, sky: 0xC3EFE9),
    Mood(key: "sleep", edge: 0x8FA6DA, ink: 0xEE8A3C, sky: 0xAEC5F4),
    Mood(key: "shield", edge: 0x9DBF82, ink: 0x5F8A4C, sky: 0xD5E7D7),
    Mood(key: "restart", edge: 0xC3A9D6, ink: 0x9A6BA8, sky: 0xFBDCCB),
    Mood(key: "gone", edge: 0xB9A8B2, ink: 0x85707D, sky: 0xDCCFD6),
    Mood(key: "record", edge: 0xE9BE5E, ink: 0xEE8A3C, sky: 0xFCCCDB),
  ].map { ($0.key, $0) })

  static func pick(_ p: DayPlan, hour: Int) -> Mood {
    let k: String
    if p.lit { k = !p.special.isEmpty ? p.special : hour < 11 ? "done" : hour < 21 ? "chill" : "sleep" }
    // 보호권 장면은 밤 9시까지 — 그 뒤로는 오늘 남은 시간이 더 중요하다
    else if !p.special.isEmpty, !(p.special == "shield" && hour >= 21) { k = p.special }
    else { k = hour < 11 ? "morning" : hour < 17 ? "noon" : hour < 21 ? "evening" : hour < 23 ? "night" : "last" }
    return all[k] ?? all["noon"]!
  }
}

// MARK: - 시간표

struct StreakEntry: TimelineEntry {
  let date: Date
  let plan: DayPlan
  var mood: Mood { Mood.pick(plan, hour: Calendar.current.component(.hour, from: date)) }
}

struct StreakProvider: TimelineProvider {
  private var sample: StreakEntry {
    let ten = Calendar.current.date(bySettingHour: 10, minute: 0, second: 0, of: Date()) ?? Date()
    return StreakEntry(date: ten, plan: DayPlan(n: 5, lit: true, cells: Array("SSSSSFF"), today: 4, special: ""))
  }
  func placeholder(in context: Context) -> StreakEntry { sample }
  func getSnapshot(in context: Context, completion: @escaping (StreakEntry) -> Void) {
    completion(context.isPreview ? sample : StreakEntry(date: Date(), plan: HeyWidgetStore.plan(HeyWidgetStore.load(), at: Date())))
  }
  func getTimeline(in context: Context, completion: @escaping (Timeline<StreakEntry>) -> Void) {
    let payload = HeyWidgetStore.load()
    let now = Date(), cal = Calendar.current
    // 장면이 바뀌는 시각마다 한 칸 — 이틀 치를 만들어 두고 다 쓰면 다시 부른다
    var dates = [now]
    for d in 0...1 {
      guard let day = cal.date(byAdding: .day, value: d, to: cal.startOfDay(for: now)) else { continue }
      for h in [0, 11, 17, 21, 23] {
        if let t = cal.date(bySettingHour: h, minute: 0, second: 0, of: day), t > now { dates.append(t) }
      }
    }
    completion(Timeline(entries: dates.map { StreakEntry(date: $0, plan: HeyWidgetStore.plan(payload, at: $0)) }, policy: .atEnd))
  }
}

// MARK: - 그리기 도구

extension Color {
  init(hex: UInt32) { self.init(red: Double((hex >> 16) & 0xFF) / 255, green: Double((hex >> 8) & 0xFF) / 255, blue: Double(hex & 0xFF) / 255) }
}
extension UIColor {
  convenience init(hex: UInt32) { self.init(red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255, alpha: 1) }
}

private func jua(_ size: CGFloat) -> UIFont { UIFont(name: "Jua-Regular", size: size) ?? .systemFont(ofSize: size, weight: .heavy) }

/// 앱의 테두리 글자 — SwiftUI 글자에는 테두리가 없어 그림으로 만든다
private func outlinedText(_ text: String, size: CGFloat, fill: UInt32, stroke: UInt32) -> UIImage {
  let base: [NSAttributedString.Key: Any] = [.font: jua(size), .kern: size * 0.03]
  let line = NSAttributedString(string: text, attributes: base.merging([.strokeColor: UIColor(hex: stroke), .strokeWidth: 20]) { $1 })
  let face = NSAttributedString(string: text, attributes: base.merging([.foregroundColor: UIColor(hex: fill)]) { $1 })
  let pad = size * 0.11, b = face.size()
  return UIGraphicsImageRenderer(size: CGSize(width: ceil(b.width + pad * 2), height: ceil(b.height + pad * 2))).image { c in
    c.cgContext.setLineJoin(.round)
    line.draw(at: CGPoint(x: pad, y: pad))
    face.draw(at: CGPoint(x: pad, y: pad))
  }
}

extension Image {
  /// 홈 화면을 한 가지 색으로 물들인 모드(iOS 18+)에서도 그림의 색을 지킨다
  @ViewBuilder func keepColor() -> some View {
    if #available(iOSApplicationExtension 18.0, iOS 18.0, *) { self.widgetAccentedRenderingMode(.fullColor) } else { self }
  }
}

/// 24×30 칸에 그린 불꽃(별 없음)
struct Flame: Shape {
  func path(in r: CGRect) -> Path {
    let s = min(r.width / 24, r.height / 30)
    let o = CGPoint(x: r.midX - 12 * s, y: r.midY - 15 * s)
    func q(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: o.x + x * s, y: o.y + y * s) }
    var p = Path()
    p.move(to: q(13, 1))
    p.addCurve(to: q(22, 18), control1: q(14, 6), control2: q(22, 9))
    p.addArc(center: q(12, 18), radius: 10 * s, startAngle: .degrees(0), endAngle: .degrees(180), clockwise: false)
    p.addCurve(to: q(5, 8), control1: q(2, 13), control2: q(4, 11))
    p.addCurve(to: q(7, 12), control1: q(6, 9), control2: q(7, 10))
    p.addCurve(to: q(13, 1), control1: q(10, 10), control2: q(12, 6))
    p.closeSubpath()
    return p
  }
}
struct FlameCore: Shape {
  func path(in r: CGRect) -> Path {
    let s = min(r.width / 24, r.height / 30)
    let o = CGPoint(x: r.midX - 12 * s, y: r.midY - 15 * s)
    func q(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: o.x + x * s, y: o.y + y * s) }
    var p = Path()
    p.move(to: q(12, 14))
    p.addCurve(to: q(8, 21), control1: q(10, 17), control2: q(8, 18))
    p.addArc(center: q(12, 21), radius: 4 * s, startAngle: .degrees(180), endAngle: .degrees(0), clockwise: true)
    p.addCurve(to: q(12, 14), control1: q(16, 18), control2: q(13, 17))
    p.closeSubpath()
    return p
  }
}

// MARK: - 홈 화면 위젯

/// 말랑 판 — 테두리 색 바탕 위에 풍경 판을 얹어 아래로 두께가 보인다
struct SlabBackground: View {
  let mood: Mood
  let wide: Bool
  var body: some View {
    GeometryReader { g in
      let s = g.size.height / 158, h = g.size.height - 7 * s, w = g.size.width
      let shape = RoundedRectangle(cornerRadius: 23 * s, style: .continuous)
      ZStack(alignment: .topLeading) {
        Color(hex: mood.edge)
        scene(w, h).frame(width: w, height: h).clipShape(shape)
          .overlay(shape.strokeBorder(Color(hex: mood.edge), lineWidth: 2 * s))
      }
    }
  }
  private func scene(_ w: CGFloat, _ h: CGFloat) -> some View {
    // 그림은 1050×700. 작은 위젯은 높이 116% 로 오른쪽 아래를, 중간 위젯은 가득 채워 땅 쪽을 보여 준다
    let ih = wide ? max(h, w * 2 / 3) : h * 1.16, iw = ih * 1.5
    let px: CGFloat = wide ? 0.5 : mood.key == "last" ? 0.72 : 1, py: CGFloat = wide ? 0.78 : 1
    return Image("w_bg_" + mood.key).resizable().keepColor()
      .frame(width: iw, height: ih)
      .offset(x: (w - iw) * px, y: (h - ih) * py)
      .frame(width: w, height: h, alignment: .topLeading)
      .scaleEffect(x: !wide && mood.key == "restart" ? -1 : 1, y: 1)
  }
}

struct CountView: View {
  let entry: StreakEntry
  let size: CGFloat
  let flame: Bool
  var body: some View {
    let m = entry.mood, lit = entry.plan.lit
    HStack(spacing: size * 0.08) {
      if flame {
        if lit { Image("w_flame").resizable().keepColor().scaledToFit().frame(height: size * 1.02) }
        else {
          ZStack {
            Flame().fill(Color(hex: m.sky)); Flame().stroke(Color(hex: m.ink), style: StrokeStyle(lineWidth: size * 0.09, lineJoin: .round))
            FlameCore().stroke(Color(hex: m.ink), style: StrokeStyle(lineWidth: size * 0.06, lineJoin: .round))
          }.frame(width: size * 0.9, height: size * 1.06)
        }
      }
      Image(uiImage: outlinedText("\(entry.plan.n)일", size: size, fill: lit ? 0xFFFFFF : m.sky, stroke: lit ? 0xEE8A3C : m.ink)).keepColor()
    }
  }
}

struct HeyFigure: View {
  let key: String, scale: CGFloat, height: CGFloat, wideWidth: CGFloat
  var body: some View {
    // 엎드린 두 장면은 가로로 넓다
    let lying = key == "evening" || key == "sleep"
    Image("w_hey_" + key).resizable().keepColor().scaledToFit()
      .frame(width: lying ? wideWidth * scale : nil, height: lying ? nil : height * scale)
      .padding(.bottom, (lying ? 11 : 8.5) * scale)
  }
}

struct SmallView: View {
  let entry: StreakEntry
  var body: some View {
    GeometryReader { g in
      let s = g.size.height / 158
      ZStack {
        HeyFigure(key: entry.mood.key, scale: s, height: 111, wideWidth: 136).padding(.trailing, 5 * s)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
        CountView(entry: entry, size: (entry.plan.n >= 1000 ? 23 : 27) * s, flame: true).padding(.leading, 9 * s).padding(.top, 7 * s)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
      }
    }
  }
}

struct WeekRow: View {
  let entry: StreakEntry, s: CGFloat
  var body: some View {
    HStack(spacing: s) {
      ForEach(0..<7, id: \.self) { i in
        let today = i == entry.plan.today
        VStack(spacing: 3 * s) {
          Text(dow(i)).font(Font(jua(12 * s))).foregroundColor(today ? .white : Color(hex: 0x5B3A30).opacity(0.7))
            .frame(width: 17 * s, height: 17 * s).background(Circle().fill(today ? Color(hex: 0xF5832F) : .clear))
          mark(i, today).frame(width: 23 * s, height: 25 * s)
        }.frame(width: 24 * s)
      }
    }
    .padding(.horizontal, 6 * s).padding(.top, 5 * s).padding(.bottom, 6 * s)
    .background(RoundedRectangle(cornerRadius: 14 * s, style: .continuous).fill(Color(hex: 0xFFFDF8).opacity(0.9)))
  }
  private func dow(_ i: Int) -> String {
    let d = Calendar.current.date(byAdding: .day, value: i - entry.plan.today, to: entry.date) ?? entry.date
    return ["일", "월", "화", "수", "목", "금", "토"][Calendar.current.component(.weekday, from: d) - 1]
  }
  @ViewBuilder private func mark(_ i: Int, _ today: Bool) -> some View {
    let c = entry.plan.cells[i]
    if c == "S" { Image("w_flame").resizable().keepColor().scaledToFit() }
    else if c == "P" { Image("w_shield").resizable().keepColor().scaledToFit() }
    else if i == 6 { Image("w_gift").resizable().keepColor().scaledToFit() }
    else {
      ZStack {
        Flame().fill(Color.white.opacity(today ? 1 : 0.55))
        Flame().stroke(today ? Color(hex: 0xF5832F) : Color(hex: 0xB79A86).opacity(0.6),
                       style: StrokeStyle(lineWidth: 2 * s, lineJoin: .round, dash: today ? [3.3 * s, 2.5 * s] : []))
      }.padding(s)
    }
  }
}

struct MediumView: View {
  let entry: StreakEntry
  var body: some View {
    GeometryReader { g in
      let s = min(g.size.height / 158, g.size.width / 334)
      ZStack {
        HeyFigure(key: entry.mood.key, scale: s, height: 128, wideWidth: 122).padding(.trailing, 8 * s)
          .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
        VStack(alignment: .leading, spacing: 5 * s) {
          CountView(entry: entry, size: 38 * s, flame: false).padding(.leading, -3 * s)
          WeekRow(entry: entry, s: s)
        }
        .padding(.leading, 13 * s).padding(.bottom, 7 * s)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .leading)
      }
    }
  }
}

// MARK: - 잠금 화면 위젯 — 한 가지 색으로만 보이므로 모양과 진하기로 구분한다. 오늘 아직이면 점선.

@available(iOSApplicationExtension 16.0, iOS 16.0, *)
struct LockRectView: View {
  let plan: DayPlan
  var body: some View {
    GeometryReader { g in
      let s = min(g.size.width / 162, g.size.height / 66)
      HStack(spacing: 8 * s) {
        Image("w_glyph").resizable().scaledToFit().frame(height: 56 * s)
        VStack(alignment: .leading, spacing: 3 * s) {
          Text("\(plan.n)일").font(Font(jua(25 * s))).lineLimit(1)
          HStack(spacing: 2 * s) {
            ForEach(0..<7, id: \.self) { i in mark(plan.cells[i], s).frame(width: 12 * s, height: 15 * s) }
          }
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }
  @ViewBuilder private func mark(_ c: Character, _ s: CGFloat) -> some View {
    if c == "S" || c == "P" { Flame().fill(.white) }
    else if c == "T" { Flame().stroke(.white, style: StrokeStyle(lineWidth: 1.5 * s, dash: [2.4 * s, 1.7 * s])).padding(0.5 * s) }
    else { Flame().fill(Color.white.opacity(0.28)) }
  }
}

@available(iOSApplicationExtension 16.0, iOS 16.0, *)
struct LockCircleView: View {
  let plan: DayPlan
  var body: some View {
    GeometryReader { g in
      let s = min(g.size.width, g.size.height) / 68
      ZStack {
        ForEach(0..<7, id: \.self) { i in ring(i, s) }
        VStack(spacing: s) {
          Group {
            if plan.lit { Flame().fill(.white) }
            else { Flame().stroke(.white, style: StrokeStyle(lineWidth: 1.7 * s, dash: [3 * s, 2.2 * s])) }
          }.frame(width: 16 * s, height: 20 * s)
          Text("\(plan.n)").font(Font(jua((plan.n >= 1000 ? 16 : plan.n >= 100 ? 19 : 23) * s))).lineLimit(1)
        }
      }
      .frame(width: 68 * s, height: 68 * s)
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }
  private func arc(_ from: Double, _ to: Double, _ s: CGFloat) -> Path {
    Path { $0.addArc(center: CGPoint(x: 34 * s, y: 34 * s), radius: 30.5 * s, startAngle: .degrees(from), endAngle: .degrees(to), clockwise: false) }
  }
  @ViewBuilder private func ring(_ i: Int, _ s: CGFloat) -> some View {
    let a = -90 + Double(i) * 360 / 7 + 9.2, len = 33.0, c = plan.cells[i]
    if c == "T" {
      ForEach(0..<3, id: \.self) { j in
        arc(a - 4 + Double(j) * 16, a - 4 + Double(j) * 16 + 8.5, s).stroke(.white, style: StrokeStyle(lineWidth: 5.5 * s))
      }
    } else {
      arc(a, a + len, s).stroke(Color.white.opacity(c == "F" ? 0.28 : 1), style: StrokeStyle(lineWidth: 5.5 * s, lineCap: .round))
    }
  }
}

// MARK: - 위젯

struct HeyStreakView: View {
  @Environment(\.widgetFamily) private var family
  let entry: StreakEntry
  private var spoken: String { "연속 학습 \(entry.plan.n)일, " + (entry.plan.lit ? "오늘 학습 완료" : "오늘 아직 학습 전") }

  var body: some View { content.accessibilityElement(children: .ignore).accessibilityLabel(spoken) }

  @ViewBuilder private var content: some View {
    if #available(iOSApplicationExtension 16.0, iOS 16.0, *), family == .accessoryRectangular { bare(LockRectView(plan: entry.plan)) }
    else if #available(iOSApplicationExtension 16.0, iOS 16.0, *), family == .accessoryCircular { bare(LockCircleView(plan: entry.plan)) }
    else if #available(iOSApplicationExtension 16.0, iOS 16.0, *), family == .accessoryInline {
      bare(Label("\(entry.plan.n)일 연속", systemImage: entry.plan.lit ? "flame.fill" : "flame"))
    }
    else if family == .systemMedium { slab(MediumView(entry: entry), wide: true) }
    else { slab(SmallView(entry: entry), wide: false) }
  }
  @ViewBuilder private func slab<V: View>(_ v: V, wide: Bool) -> some View {
    if #available(iOSApplicationExtension 17.0, iOS 17.0, *) { v.containerBackground(for: .widget) { SlabBackground(mood: entry.mood, wide: wide) } }
    else { v.background(SlabBackground(mood: entry.mood, wide: wide)) }
  }
  @ViewBuilder private func bare<V: View>(_ v: V) -> some View {
    if #available(iOSApplicationExtension 17.0, iOS 17.0, *) { v.containerBackground(for: .widget) { Color.clear } } else { v }
  }
}

struct HeyStreakWidget: Widget {
  private var families: [WidgetFamily] {
    if #available(iOSApplicationExtension 16.0, iOS 16.0, *) { return [.systemSmall, .systemMedium, .accessoryRectangular, .accessoryCircular, .accessoryInline] }
    return [.systemSmall, .systemMedium]
  }
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: "HeyStreakWidget", provider: StreakProvider()) { HeyStreakView(entry: $0) }
      .configurationDisplayName("연속 학습")
      .description("헤이가 오늘 학습했는지 알려 줘요")
      .supportedFamilies(families)
      .contentMarginsDisabled()
  }
}

#if !HEY_WIDGET_HARNESS
@main
struct HeyWidgetBundle: WidgetBundle {
  var body: some Widget { HeyStreakWidget() }
}
#endif
