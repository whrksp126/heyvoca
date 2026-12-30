import Foundation
import Security
import UIKit
import React
import WidgetKit

/// 앱 화면이 보낸 위젯 내용({ kind, data })을 위젯 확장과 함께 쓰는 키체인 그룹에 저장하고 위젯을 다시 그린다(Android HeyWidgetModule 과 같은 역할).
@objc(HeyWidget)
class HeyWidgetModule: NSObject {
  static let group = "BB8GGQPRRX.com.ghmate.heyvoca.shared"

  @objc static func requiresMainQueueSetup() -> Bool { false }

  @objc func update(_ json: String) {
    let data = Data(json.utf8)
    guard (try? JSONSerialization.jsonObject(with: data)) is [String: Any] else { return }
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
    WidgetCenter.shared.reloadAllTimelines()
  }

  /// 놓인 위젯 수. iOS 는 앱이 위젯을 대신 놓을 수 없어 pin 은 늘 false
  @objc func status(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    WidgetCenter.shared.getCurrentConfigurations { result in
      guard case .success(let list) = result else { resolve(nil); return }
      let home = list.filter { $0.family == .systemSmall || $0.family == .systemMedium }.count
      var lockable = false
      if #available(iOS 16.0, *) { lockable = UIDevice.current.userInterfaceIdiom == .phone }
      resolve(["home": home, "lock": list.count - home, "pin": false, "lockable": lockable])
    }
  }

  @objc func pin(_ size: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(false) }
}
