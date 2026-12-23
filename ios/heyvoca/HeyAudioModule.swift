import Foundation
import AVFoundation
import UIKit
import CryptoKit

/// 앱 소리 재생기 — 웹이 브릿지로 넘긴 효과음·배경음·발음을 앱이 대신 튼다(Android HeyAudioModule 과 같은 계약).
/// 웹뷰 소리는 앱이 뒤로 갔다 오면 첫 터치 전까지 막히지만, 이 재생기는 돌아오는 순간 스스로 다시 켠다.
/// 재생 컨트롤러(잠금 화면·제어 센터)는 등록하지 않는다 — MPNowPlayingInfo·원격 명령을 쓰지 않는다.
/// 소리 세션: .playback + mixWithOthers(다른 앱 음악을 끊지 않는다).
@objc(HeyAudio)
class HeyAudioModule: NSObject {
  private let q = DispatchQueue(label: "heyvoca.audio")
  private let engine = AVAudioEngine()
  private let fmt = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: 2)!
  private var players: [AVAudioPlayerNode] = []
  private var varis: [AVAudioUnitVarispeed] = []
  private var nextPlayer = 0
  private let bgmNode = AVAudioPlayerNode()
  private let ttsNode = AVAudioPlayerNode()
  private let ttsPitch = AVAudioUnitTimePitch()
  private var buffers: [String: AVAudioPCMBuffer] = [:]
  private var bgmKey: String?
  private var bgmGain: Float = 0.32
  private var bgmWanted = false
  private var inBackground = false
  private var ttsToken = 0
  private var ttsCurrent: String?
  private var ttsEndWaiters: [String: (Any?) -> Void] = [:]

  @objc static func requiresMainQueueSetup() -> Bool { false }

  override init() {
    super.init()
    for _ in 0..<10 {
      let p = AVAudioPlayerNode(), v = AVAudioUnitVarispeed()
      engine.attach(p); engine.attach(v)
      engine.connect(p, to: v, format: fmt)
      engine.connect(v, to: engine.mainMixerNode, format: fmt)
      players.append(p); varis.append(v)
    }
    engine.attach(bgmNode)
    engine.connect(bgmNode, to: engine.mainMixerNode, format: fmt)
    engine.attach(ttsNode); engine.attach(ttsPitch)
    engine.connect(ttsNode, to: ttsPitch, format: fmt)
    engine.connect(ttsPitch, to: engine.mainMixerNode, format: fmt)
    let nc = NotificationCenter.default
    nc.addObserver(self, selector: #selector(onActive), name: UIApplication.didBecomeActiveNotification, object: nil)
    nc.addObserver(self, selector: #selector(onBackground), name: UIApplication.didEnterBackgroundNotification, object: nil)
    nc.addObserver(self, selector: #selector(onInterrupt(_:)), name: AVAudioSession.interruptionNotification, object: nil)
    nc.addObserver(self, selector: #selector(onConfigChange), name: .AVAudioEngineConfigurationChange, object: engine)
    nc.addObserver(self, selector: #selector(onConfigChange), name: Notification.Name("HeyAudioResume"), object: nil) // 말로 찾기가 끝난 뒤
  }

  // MARK: - 엔진·세션

  @discardableResult
  private func ensureRunning() -> Bool {
    if engine.isRunning { return true }
    do {
      let s = AVAudioSession.sharedInstance()
      // 말로 찾기로 듣는 중이면 세션을 바꾸지 않는다(마이크가 끊긴다)
      if s.category != .playAndRecord { try s.setCategory(.playback, mode: .default, options: [.mixWithOthers]) }
      try s.setActive(true)
      engine.prepare()
      try engine.start()
      return true
    } catch {
      return false
    }
  }

  @objc private func onActive() {
    q.async {
      self.inBackground = false
      self.ensureRunning()
      if self.bgmWanted { self.startBgm() }
    }
  }

  @objc private func onBackground() {
    q.async {
      self.inBackground = true
      self.bgmNode.stop()
      self.stopTts()
      self.engine.pause()
    }
  }

  @objc private func onInterrupt(_ n: Notification) {
    guard let raw = n.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt,
          let type = AVAudioSession.InterruptionType(rawValue: raw) else { return }
    q.async {
      if type == .began {
        self.bgmNode.stop()
      } else if !self.inBackground {
        self.ensureRunning()
        if self.bgmWanted { self.startBgm() }
      }
    }
  }

  @objc private func onConfigChange() {
    q.async {
      self.bgmNode.stop()
      guard !self.inBackground else { return }
      self.ensureRunning()
      if self.bgmWanted { self.startBgm() }
    }
  }

  // MARK: - 파일

  private func cacheDir(_ sub: String) -> URL {
    let base = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0].appendingPathComponent("heyaudio/\(sub)", isDirectory: true)
    try? FileManager.default.createDirectory(at: base, withIntermediateDirectories: true)
    return base
  }

  private func sha(_ s: String) -> String {
    SHA256.hash(data: Data(s.utf8)).map { String(format: "%02x", $0) }.joined().prefix(24).description
  }

  /// 주소별로 한 번만 받는다(주소에 파일 해시가 들어 있어 내용이 바뀌면 새로 받는다)
  private func fetch(_ urlStr: String) -> URL? {
    guard let url = URL(string: urlStr) else { return nil }
    if url.isFileURL { return url } // 앱에 들어 있거나 OTA 로 받은 파일
    let ext = url.pathExtension.isEmpty ? "mp3" : url.pathExtension
    let dst = cacheDir("files").appendingPathComponent("\(sha(urlStr)).\(ext)")
    if let a = try? FileManager.default.attributesOfItem(atPath: dst.path), (a[.size] as? Int ?? 0) > 0 { return dst }
    guard let data = try? Data(contentsOf: url), !data.isEmpty else { return nil }
    try? data.write(to: dst, options: .atomic)
    return dst
  }

  /// 파일 → 44.1kHz 스테레오 PCM(모든 노드가 같은 형식이어야 한다)
  private func loadPCM(_ url: URL) -> AVAudioPCMBuffer? {
    guard let file = try? AVAudioFile(forReading: url) else { return nil }
    let inFmt = file.processingFormat
    guard file.length > 0, let inBuf = AVAudioPCMBuffer(pcmFormat: inFmt, frameCapacity: AVAudioFrameCount(file.length)) else { return nil }
    do { try file.read(into: inBuf) } catch { return nil }
    // 1) 같은 채널 수로 44.1kHz 변환
    let mid = AVAudioFormat(standardFormatWithSampleRate: 44100, channels: inFmt.channelCount)!
    var conv: AVAudioPCMBuffer = inBuf
    if inFmt != mid {
      guard let c = AVAudioConverter(from: inFmt, to: mid) else { return nil }
      let cap = AVAudioFrameCount(Double(inBuf.frameLength) * 44100.0 / inFmt.sampleRate) + 2048
      guard let out = AVAudioPCMBuffer(pcmFormat: mid, frameCapacity: cap) else { return nil }
      var fed = false
      var err: NSError?
      c.convert(to: out, error: &err) { _, status in
        if fed { status.pointee = .endOfStream; return nil }
        fed = true; status.pointee = .haveData; return inBuf
      }
      if err != nil { return nil }
      conv = out
    }
    if mid.channelCount == 2 { return conv }
    // 2) 모노 → 스테레오(양쪽에 같게)
    guard let st = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: conv.frameLength),
          let src = conv.floatChannelData, let dst = st.floatChannelData else { return nil }
    st.frameLength = conv.frameLength
    let n = Int(conv.frameLength)
    for ch in 0..<2 { dst[ch].update(from: src[0], count: n) }
    return st
  }

  private func slice(_ b: AVAudioPCMBuffer, from s: Double, to e: Double) -> AVAudioPCMBuffer? {
    let a = max(0, Int(s * fmt.sampleRate)), z = min(Int(b.frameLength), Int(e * fmt.sampleRate))
    guard z > a, let out = AVAudioPCMBuffer(pcmFormat: fmt, frameCapacity: AVAudioFrameCount(z - a)),
          let src = b.floatChannelData, let dst = out.floatChannelData else { return nil }
    out.frameLength = AVAudioFrameCount(z - a)
    for ch in 0..<2 { dst[ch].update(from: src[ch].advanced(by: a), count: z - a) }
    return out
  }

  // MARK: - 웹이 부르는 것

  /// items: [{ key, url, loopStart?, loopEnd? }] → { ok: [key], failed: [key] }
  @objc func preload(_ items: [[String: Any]],
                     resolver resolve: @escaping (Any?) -> Void,
                     rejecter reject: @escaping (String?, String?, Error?) -> Void) {
    let group = DispatchGroup()
    let lock = NSLock()
    var ok: [String] = [], failed: [String] = []
    var loaded: [String: AVAudioPCMBuffer] = [:]
    for it in items {
      guard let key = it["key"] as? String, let url = it["url"] as? String else { continue }
      group.enter()
      DispatchQueue.global(qos: .userInitiated).async {
        var buf: AVAudioPCMBuffer?
        if let f = self.fetch(url), let b = self.loadPCM(f) {
          if let ls = it["loopStart"] as? Double, let le = it["loopEnd"] as? Double { buf = self.slice(b, from: ls, to: le) } else { buf = b }
        }
        lock.lock()
        if let b = buf { loaded[key] = b; ok.append(key) } else { failed.append(key) }
        lock.unlock()
        group.leave()
      }
    }
    group.notify(queue: q) {
      for (k, b) in loaded { self.buffers[k] = b }
      if !self.inBackground { self.ensureRunning() }
      if self.bgmWanted { self.startBgm() }
      resolve(["ok": ok, "failed": failed])
    }
  }

  @objc func sfx(_ key: String, gain: Double, rate: Double, delay: Double) {
    q.async {
      guard !self.inBackground, let buf = self.buffers[key], self.ensureRunning() else { return }
      let i = self.nextPlayer
      self.nextPlayer = (i + 1) % self.players.count
      let p = self.players[i]
      p.stop()
      self.varis[i].rate = Float(min(4, max(0.25, rate)))
      p.volume = Float(min(1, max(0, gain)))
      p.scheduleBuffer(buf, at: nil, options: [], completionHandler: nil)
      if delay > 0.005 {
        p.play(at: AVAudioTime(hostTime: mach_absolute_time() + AVAudioTime.hostTime(forSeconds: delay)))
      } else {
        p.play()
      }
    }
  }

  private func startBgm() {
    guard !inBackground, let key = bgmKey, let buf = buffers[key], ensureRunning() else { return }
    bgmNode.volume = bgmGain
    if bgmNode.isPlaying { return }
    bgmNode.scheduleBuffer(buf, at: nil, options: [.loops], completionHandler: nil)
    bgmNode.play()
  }

  @objc func bgmStart(_ key: String, gain: Double) {
    q.async {
      self.bgmKey = key
      self.bgmGain = Float(min(1, max(0, gain)))
      self.bgmWanted = true
      self.startBgm()
    }
  }

  @objc func bgmStop() {
    q.async {
      self.bgmWanted = false
      self.bgmNode.stop()
    }
  }

  private func stopTts() {
    ttsToken += 1
    ttsNode.stop()
    if let id = ttsCurrent, let w = ttsEndWaiters.removeValue(forKey: id) { w(false) }
    ttsCurrent = nil
  }

  /// 발음 — base64 mp3 를 받아 저장(key 로 재사용)하고 튼다. 시작하면 { duration } 으로 resolve
  @objc func tts(_ id: String, key: String, data: String, rate: Double,
                 resolver resolve: @escaping (Any?) -> Void,
                 rejecter reject: @escaping (String?, String?, Error?) -> Void) {
    q.async {
      self.stopTts()
      let safe = key.filter { $0.isLetter || $0.isNumber }
      let f = self.cacheDir("tts").appendingPathComponent("\(safe.isEmpty ? self.sha(key) : safe).mp3")
      if !FileManager.default.fileExists(atPath: f.path) {
        guard let d = Data(base64Encoded: data), !d.isEmpty else { reject("decode", "bad audio", nil); return }
        try? d.write(to: f, options: .atomic)
      }
      guard !self.inBackground, let buf = self.loadPCM(f), self.ensureRunning() else { reject("play", "cannot play", nil); return }
      self.ttsToken += 1
      let token = self.ttsToken
      self.ttsCurrent = id
      self.ttsPitch.rate = Float(min(2, max(0.5, rate)))
      self.ttsNode.volume = 1
      self.ttsNode.scheduleBuffer(buf, at: nil, options: [], completionCallbackType: .dataPlayedBack) { _ in
        self.q.async {
          guard token == self.ttsToken else { return }
          self.ttsCurrent = nil
          if let w = self.ttsEndWaiters.removeValue(forKey: id) { w(true) }
        }
      }
      self.ttsNode.play()
      resolve(["duration": Double(buf.frameLength) / self.fmt.sampleRate])
    }
  }

  /// 그 발음이 끝나면(또는 멈추면) resolve — 이미 끝났으면 바로
  @objc func ttsEnd(_ id: String,
                    resolver resolve: @escaping (Any?) -> Void,
                    rejecter reject: @escaping (String?, String?, Error?) -> Void) {
    q.async {
      if self.ttsCurrent == id { self.ttsEndWaiters[id] = resolve } else { resolve(true) }
    }
  }

  @objc func ttsStop() {
    q.async { self.stopTts() }
  }
}
