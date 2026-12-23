import Foundation
import CryptoKit
import React

/// 화면 코드 즉시 업데이트(OTA) — 받은 묶음은 다음에 앱을 켤 때 쓴다. (Android HeyOta.kt 와 같은 규칙)
/// 새 묶음으로 두 번 켜고도 '잘 떴다'(confirm)가 없으면 버리고 직전 묶음(없으면 내장)으로 돌아간다.
enum HeyOtaStore {
  static let d = UserDefaults(suiteName: "hey_ota") ?? .standard
  static var running = ""
  static var reloaded = false
  private static var picked = false
  private static var url: URL?

  static var root: URL {
    var u = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("ota", isDirectory: true)
    try? FileManager.default.createDirectory(at: u, withIntermediateDirectories: true)
    var v = URLResourceValues(); v.isExcludedFromBackup = true
    try? u.setResourceValues(v)
    return u
  }
  /// 방금 받은 묶음으로 바로 다시 열 때 — 고르기를 처음부터 다시 한다
  static func repick() { picked = false; url = nil; running = ""; reloaded = true }
  static var version: String { Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "" }
  static var build: Int { Int(Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "") ?? 0 }

  /// 이번 실행에서 쓸 묶음(없으면 nil = 앱에 든 것). 화면을 켤 때만 불린다.
  static func bundle() -> URL? {
    if picked { return url }
    picked = true
    let stamp = "\(version)-\(build)"
    if d.string(forKey: "app") != stamp {
      try? FileManager.default.removeItem(at: root)
      ["cur", "prev", "ok", "tries", "bad"].forEach { d.removeObject(forKey: $0) }
      d.set(stamp, forKey: "app")
      return nil
    }
    var cur = d.string(forKey: "cur") ?? ""
    if !cur.isEmpty, !d.bool(forKey: "ok"), d.integer(forKey: "tries") >= 2 {
      let back = d.string(forKey: "prev") ?? ""
      d.set((d.stringArray(forKey: "bad") ?? []) + [cur], forKey: "bad")
      d.set(back, forKey: "cur"); d.set("", forKey: "prev"); d.set(!back.isEmpty, forKey: "ok"); d.set(0, forKey: "tries")
      cur = back
    }
    let f = root.appendingPathComponent(cur).appendingPathComponent("main.jsbundle")
    if !cur.isEmpty, FileManager.default.fileExists(atPath: f.path) {
      running = cur; url = f
      if !d.bool(forKey: "ok") { d.set(d.integer(forKey: "tries") + 1, forKey: "tries"); d.synchronize() }
    }
    return url
  }
}

@objc(HeyOta)
class HeyOta: NSObject {
  private let q = DispatchQueue(label: "hey.ota", qos: .utility)
  private struct Fail: LocalizedError { let m: String; var errorDescription: String? { m } }

  @objc static func requiresMainQueueSetup() -> Bool { false }
  @objc func constantsToExport() -> [AnyHashable: Any]! {
#if DEBUG
    let on = false
#else
    let on = true
#endif
    return ["id": HeyOtaStore.running, "version": HeyOtaStore.version, "build": HeyOtaStore.build, "enabled": on, "reloaded": HeyOtaStore.reloaded]
  }

  @objc func confirm() {
    let d = HeyOtaStore.d
    if !HeyOtaStore.running.isEmpty, d.string(forKey: "cur") == HeyOtaStore.running { d.set(true, forKey: "ok"); d.set(0, forKey: "tries") }
  }

  /// 받아 둔 묶음으로 지금 바로 다시 연다
  @objc func reload() {
    DispatchQueue.main.async { HeyOtaStore.repick(); RCTTriggerReloadCommandListeners("HeyOta") }
  }

  /// 다음 실행부터 앱에 든 화면으로
  @objc func reset() {
    let d = HeyOtaStore.d
    d.set("", forKey: "cur"); d.set("", forKey: "prev"); d.set(false, forKey: "ok"); d.set(0, forKey: "tries")
  }

  @objc func install(_ manifest: String, base: String, resolver resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) {
    q.async { do { resolve(try self.run(manifest, base)) } catch { reject("ota", error.localizedDescription, error) } }
  }

  private func run(_ raw: String, _ base: String) throws -> String {
    guard let m = try JSONSerialization.jsonObject(with: Data(raw.utf8)) as? [String: Any], let id = m["id"] as? String,
          id.range(of: "^[A-Za-z0-9_-]{1,64}$", options: .regularExpression) != nil, let files = m["files"] as? [[String: Any]] else { throw Fail(m: "manifest") }
    let d = HeyOtaStore.d, fm = FileManager.default, root = HeyOtaStore.root
    if d.string(forKey: "cur") == id { return "have" }
    if (d.stringArray(forKey: "bad") ?? []).contains(id) { return "bad" }
    let tmp = root.appendingPathComponent(id + ".tmp", isDirectory: true)
    try fm.createDirectory(at: tmp, withIntermediateDirectories: true)
    for f in files {
      guard let rel = f["path"] as? String, let sha = f["sha256"] as? String, !rel.hasPrefix("/"), !rel.components(separatedBy: "/").contains("..") else { throw Fail(m: "path") }
      try autoreleasepool {
        let out = tmp.appendingPathComponent(rel)
        if hash(out) == sha { return }
        try? fm.removeItem(at: out)
        try fm.createDirectory(at: out.deletingLastPathComponent(), withIntermediateDirectories: true)
        // 지금 쓰는 묶음 → 앱에 든 파일 → 서버 순서. 같은 파일은 다시 받지 않는다
        if !HeyOtaStore.running.isEmpty {
          let old = root.appendingPathComponent(HeyOtaStore.running).appendingPathComponent(rel)
          if hash(old) == sha { try fm.copyItem(at: old, to: out); return }
        }
        let own = Bundle.main.bundleURL.appendingPathComponent(rel)
        if hash(own) == sha { try fm.copyItem(at: own, to: out); return }
        let data = try fetch("\(base)/ota/file/\(sha)")
        guard hex(SHA256.hash(data: data)) == sha else { throw Fail(m: "sha \(rel)") }
        try data.write(to: out)
      }
    }
    guard fm.fileExists(atPath: tmp.appendingPathComponent("main.jsbundle").path) else { throw Fail(m: "no bundle") }
    let dir = root.appendingPathComponent(id, isDirectory: true)
    try? fm.removeItem(at: dir)
    try fm.moveItem(at: tmp, to: dir)
    let cur = d.string(forKey: "cur") ?? ""
    let prev = !cur.isEmpty && d.bool(forKey: "ok") ? cur : d.string(forKey: "prev") ?? ""
    d.set(id, forKey: "cur"); d.set(prev, forKey: "prev"); d.set(false, forKey: "ok"); d.set(0, forKey: "tries")
    for n in (try? fm.contentsOfDirectory(atPath: root.path)) ?? [] where n != id && n != prev && n != HeyOtaStore.running { try? fm.removeItem(at: root.appendingPathComponent(n)) }
    return "installed"
  }

  private func fetch(_ s: String) throws -> Data {
    guard let u = URL(string: s) else { throw Fail(m: "url") }
    var r = URLRequest(url: u); r.timeoutInterval = 30
    let sem = DispatchSemaphore(value: 0); var out: Data?; var why = "network"
    URLSession.shared.dataTask(with: r) { data, res, e in
      let code = (res as? HTTPURLResponse)?.statusCode ?? 0
      if code == 200 { out = data } else { why = e?.localizedDescription ?? "http \(code)" }
      sem.signal()
    }.resume()
    sem.wait()
    guard let o = out else { throw Fail(m: why) }
    return o
  }

  private func hash(_ u: URL) -> String? {
    guard let d = try? Data(contentsOf: u, options: .mappedIfSafe) else { return nil }
    return hex(SHA256.hash(data: d))
  }
  private func hex(_ h: SHA256.Digest) -> String { h.map { String(format: "%02x", $0) }.joined() }
}
