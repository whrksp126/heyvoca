import UIKit
import React

/// 앱이 어떻게 켜졌나(restored: OS 가 정리했다가 다시 켬) + 하드웨어 키보드 입력을 화면 코드로 보낸다.
@objc(HeyLaunch)
class HeyLaunch: RCTEventEmitter {
  static var restored = false
  static weak var shared: HeyLaunch?

  static func bootTime() -> Double {
    var t = timeval(); var size = MemoryLayout<timeval>.stride
    sysctlbyname("kern.boottime", &t, &size, nil, 0)
    return Double(t.tv_sec)
  }

  override init() { super.init(); HeyLaunch.shared = self }
  override static func requiresMainQueueSetup() -> Bool { true }
  override func constantsToExport() -> [AnyHashable: Any]! { ["restored": HeyLaunch.restored] }
  override func supportedEvents() -> [String]! { ["hvKey"] }
  private var on = false
  override func startObserving() { on = true }
  override func stopObserving() { on = false }
  func key(_ k: String) { if on { sendEvent(withName: "hvKey", body: k) } }
}

class HeyWindow: UIWindow {
  override func pressesBegan(_ presses: Set<UIPress>, with event: UIPressesEvent?) {
    var sent = false
    if !typing(self) {
      for p in presses {
        guard let k = p.key, !k.modifierFlags.contains(.command), !k.modifierFlags.contains(.control) else { continue }
        switch k.keyCode {
        case .keyboardReturnOrEnter, .keypadEnter: HeyLaunch.shared?.key("Enter"); sent = true
        case .keyboardDeleteOrBackspace: HeyLaunch.shared?.key("Backspace"); sent = true
        case .keyboardEscape: HeyLaunch.shared?.key("Escape"); sent = true
        default: if k.characters.count == 1 { HeyLaunch.shared?.key(k.characters); sent = true }
        }
      }
    }
    if !sent { super.pressesBegan(presses, with: event) }
  }

  private func typing(_ v: UIView) -> Bool {
    if v.isFirstResponder && v is UITextInput { return true }
    return v.subviews.contains { typing($0) }
  }
}
