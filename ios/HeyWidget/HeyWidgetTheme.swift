import SwiftUI
import UIKit
import CryptoKit
import WidgetKit

// 시즌 디자인 — 심사 없이 위젯 그림·색·배치를 바꾼다(Android HeyWidgetTheme.kt 와 같은 규칙, 만들기는 scripts/widget-theme.sh).
// 위젯이 OTA 통로(/ota/check, 버전 자리에 디자인 형식 번호)에서 직접 받아 자기 폴더에 둔다. 앱을 열지 않아도 된다.
// 한 장이라도 못 받거나 이상하면 새 디자인을 쓰지 않는다 — 앞의 디자인, 없으면 앱에 든 기본 디자인.

struct HeyTheme {
  let j: [String: Any]

  struct Adjust { var x: CGFloat = 0, y: CGFloat = 0, s: CGFloat = 1 }

  private func dict(_ k: String) -> [String: Any] { j[k] as? [String: Any] ?? [:] }
  static func hex(_ v: Any?) -> (rgb: UInt32, alpha: Double)? {
    guard let t = v as? String, t.hasPrefix("#"), t.count == 7 || t.count == 9, let n = UInt32(t.dropFirst(), radix: 16) else { return nil }
    return (n & 0xFFFFFF, t.count == 9 ? Double(n >> 24) / 255 : 1)
  }
  /// 장면 색 — edge·ink·sky. 장면 이름이 없으면 "*"
  func mood(_ key: String, _ part: String) -> UInt32? {
    let m = dict("moods")
    return HeyTheme.hex((m[key] as? [String: Any])?[part])?.rgb ?? HeyTheme.hex((m["*"] as? [String: Any])?[part])?.rgb
  }
  /// 그 밖의 색 — lit(fill·edge), week(bg·text·accent·empty)
  func color(_ group: String, _ part: String) -> (rgb: UInt32, alpha: Double)? { HeyTheme.hex(dict(group)[part]) }
  /// 자리 — small·medium 의 count·hey·week. x·y 는 기준 크기(158) 단위, s 는 배율(0 이면 숨김)
  func adjust(_ size: String, _ part: String) -> Adjust {
    guard let a = dict(size)[part] as? [String: Any] else { return Adjust() }
    func n(_ k: String, _ d: Double, _ lo: Double, _ hi: Double) -> CGFloat { CGFloat(min(max((a[k] as? NSNumber)?.doubleValue ?? d, lo), hi)) }
    return Adjust(x: n("x", 0, -400, 400), y: n("y", 0, -400, 400), s: n("s", 1, 0, 3))
  }
  func image(_ key: String, _ mood: String? = nil) -> UIImage? {
    let all = dict("images")
    let v = mood == nil ? all[key] : all["\(key)_\(mood!)"] ?? all["\(key)_*"]
    guard let sha = HeyThemeStore.pick(v), let d = try? Data(contentsOf: HeyThemeStore.file(sha)) else { return nil }
    return UIImage(data: d)
  }
}

enum HeyThemeStore {
  static let format = "0.0.1" // 이 앱이 아는 디자인 형식. 새 형식을 만들면 번호를 올린다 — 옛 앱은 옛 형식만 받는다
  private static let q = DispatchQueue(label: "hey.widget.theme", qos: .utility)
  private static let d = UserDefaults(suiteName: "hey_widget_theme") ?? .standard
  private static var root: URL {
    let u = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("theme", isDirectory: true)
    try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
    return u
  }
  static func file(_ sha: String) -> URL { root.appendingPathComponent(sha) }
  private static var three: Bool { UIScreen.main.scale > 2.5 }
  static func pick(_ v: Any?) -> String? { (v as? [String: Any])?[three ? "3" : "2"] as? String }

  static func load() -> [[String: Any]] {
    guard let raw = try? Data(contentsOf: root.appendingPathComponent("manifest.json")),
          let m = try? JSONSerialization.jsonObject(with: raw) as? [String: Any] else { return [] }
    return m["themes"] as? [[String: Any]] ?? []
  }
  /// 그날 쓸 디자인 — 기간이 겹치면 뒤에 적은 것
  static func at(_ day: String, _ list: [[String: Any]]) -> HeyTheme? {
    list.last { ($0["from"] as? String ?? "9") <= day && day <= ($0["to"] as? String ?? "") }.map { HeyTheme(j: $0) }
  }

  /// 새 디자인이 있으면 받는다. 한 시간에 한 번만 묻고, 끝나면(실패해도) done 을 부른다
  static func sync(base: String?, done: @escaping () -> Void) {
    q.async {
      defer { done() }
      guard let base = base, base.hasPrefix("https://") else { return }
      let now = Date().timeIntervalSince1970
      // 서버(dev·prod)가 바뀌면 앞 서버의 디자인은 버린다
      if d.string(forKey: "base") != base { clear(); d.set(base, forKey: "base"); d.set(0, forKey: "next") }
      let next = d.double(forKey: "next")
      guard now >= next || next > now + 7200 else { return }
      d.set(now + 600, forKey: "next") // 실패하면 10분 뒤에 다시
      do { try run(base, until: Date().addingTimeInterval(18)); d.set(now + 3600, forKey: "next") } catch { /* 앞의 디자인을 그대로 쓴다 */ }
    }
  }

  private struct Bad: Error {}
  private static func clear() { try? FileManager.default.removeItem(at: root); d.removeObject(forKey: "id") }

  private static func run(_ base: String, until: Date) throws {
    let id = d.string(forKey: "id") ?? ""
    let raw = try fetch("\(base)/ota/check?platform=ios&version=\(format)&build=1&id=\(id)", 8)
    guard let o = try JSONSerialization.jsonObject(with: raw) as? [String: Any], let data = o["data"] as? [String: Any], let action = data["action"] as? String else { throw Bad() }
    if action == "reset" { clear(); return }
    guard action == "update" else { return }
    guard let m = data["manifest"] as? [String: Any], let new = m["id"] as? String, new.range(of: "^[A-Za-z0-9_-]{1,64}$", options: .regularExpression) != nil,
          let themes = m["themes"] as? [[String: Any]] else { throw Bad() }
    var keep: Set<String> = ["manifest.json"]
    for t in themes {
      guard t["from"] is String, t["to"] is String else { throw Bad() }
      for (key, v) in t["images"] as? [String: Any] ?? [:] {
        guard let sha = pick(v), sha.range(of: "^[0-9a-f]{64}$", options: .regularExpression) != nil else { throw Bad() }
        keep.insert(sha)
        try autoreleasepool {
          if let have = try? Data(contentsOf: file(sha)), hash(have) == sha { return }
          guard Date() < until else { throw Bad() } // 받은 것은 남는다 — 다음에 이어서
          let b = try fetch("\(base)/ota/file/\(sha)", 8)
          guard hash(b) == sha, fits(key, b) else { throw Bad() }
          try b.write(to: file(sha), options: .atomic)
        }
      }
    }
    try JSONSerialization.data(withJSONObject: ["themes": themes]).write(to: root.appendingPathComponent("manifest.json"), options: .atomic)
    d.set(new, forKey: "id")
    for n in (try? FileManager.default.contentsOfDirectory(atPath: root.path)) ?? [] where !keep.contains(n) { try? FileManager.default.removeItem(at: file(n)) }
  }

  /// iOS 는 위젯 면적의 약 1.44배보다 큰 그림이 있으면 위젯을 통째로 그리지 않는다 — 가장 작은 기기 기준
  private static func fits(_ key: String, _ b: Data) -> Bool {
    guard let src = CGImageSourceCreateWithData(b as CFData, nil), let p = CGImageSourceCopyPropertiesAtIndex(src, 0, nil) as? [CFString: Any],
          let w = p[kCGImagePropertyPixelWidth] as? Int, let h = p[kCGImagePropertyPixelHeight] as? Int, w > 0, h > 0 else { return false }
    let wide = key.hasPrefix("bgm") || key.hasPrefix("overm"), lock = key.hasPrefix("lock")
    return w * h <= (lock ? (three ? 60_000 : 30_000) : wide ? (three ? 400_000 : 240_000) : (three ? 300_000 : 112_000))
  }

  private static func fetch(_ s: String, _ timeout: TimeInterval) throws -> Data {
    guard let u = URL(string: s) else { throw Bad() }
    let c = URLSessionConfiguration.ephemeral; c.timeoutIntervalForRequest = timeout; c.timeoutIntervalForResource = timeout
    let session = URLSession(configuration: c); defer { session.finishTasksAndInvalidate() }
    let sem = DispatchSemaphore(value: 0); var out: Data?
    session.dataTask(with: u) { data, res, _ in
      if (res as? HTTPURLResponse)?.statusCode == 200 { out = data }
      sem.signal()
    }.resume()
    sem.wait()
    guard let o = out, o.count < 2_000_000 else { throw Bad() }
    return o
  }
  private static func hash(_ b: Data) -> String { SHA256.hash(data: b).map { String(format: "%02x", $0) }.joined() }
}

/// 시즌 그림이 있으면 그것, 없으면 앱에 든 그림
func art(_ t: HeyTheme?, _ key: String, _ mood: String? = nil, asset: String) -> Image {
  if let u = t?.image(key, mood) { return Image(uiImage: u) }
  return Image(asset)
}
