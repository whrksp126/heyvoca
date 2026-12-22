import Foundation
import Security
import WidgetKit

/// 웹이 보낸 위젯 내용({ kind, data })을 위젯 확장과 함께 쓰는 키체인 그룹에 저장하고 위젯을 다시 그린다(Android HeyWidgetModule 과 같은 역할).
@objc(HeyWidget)
class HeyWidgetModule: NSObject {
  static let group = "BB8GGQPRRX.com.ghmate.heyvoca.shared"

  @objc static func requiresMainQueueSetup() -> Bool { false }

  @objc func update(_ json: String) {
    guard var o = (try? JSONSerialization.jsonObject(with: Data(json.utf8))) as? [String: Any] else { return }
    let f = DateFormatter(); f.locale = Locale(identifier: "ko_KR"); f.timeZone = .current; f.dateFormat = "yyyy-MM-dd"
    o["date"] = f.string(from: Date())
    guard let data = try? JSONSerialization.data(withJSONObject: o) else { return }
    let q: [String: Any] = [
      kSecClass as String: kSecClassGenericPassword,
      kSecAttrService as String: "heyvoca.widget",
      kSecAttrAccount as String: "payload",
      kSecAttrAccessGroup as String: HeyWidgetModule.group,
    ]
    let attrs: [String: Any] = [kSecValueData as String: data, kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlock]
    if SecItemUpdate(q as CFDictionary, attrs as CFDictionary) == errSecItemNotFound {
      SecItemAdd(q.merging(attrs) { $1 } as CFDictionary, nil)
    }
    if #available(iOS 14.0, *) { WidgetCenter.shared.reloadAllTimelines() }
  }
}
