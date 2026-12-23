import AVFoundation
import Foundation
import React
import Speech

/// 말로 찾기 — 아이폰 음성 인식으로 한 번 듣고 글자만 돌려준다(Android HeySpeechModule 과 같은 이벤트).
/// heySpeech { kind: start|partial|result|error|end, text?, alts?, code? }  code: permission | unavailable | network | no-speech | start
@objc(HeySpeech)
class HeySpeech: RCTEventEmitter {
  private let q = DispatchQueue(label: "hey.speech")
  private var engine: AVAudioEngine?
  private var request: SFSpeechAudioBufferRecognitionRequest?
  private var task: SFSpeechRecognitionTask?
  private var recognizer: SFSpeechRecognizer?
  private var turn = 0 // 듣기 한 번마다 하나씩 — 지난 듣기의 늦은 답은 버린다
  private var heard = ""
  private var watching = false

  override static func requiresMainQueueSetup() -> Bool { false }
  override func supportedEvents() -> [String]! { ["heySpeech"] }
  override func startObserving() { watching = true }
  override func stopObserving() { watching = false }
  private func emit(_ kind: String, _ more: [String: Any] = [:]) {
    guard watching else { return }
    sendEvent(withName: "heySpeech", body: more.merging(["kind": kind]) { a, _ in a })
  }

  @objc func isAvailable(_ resolve: @escaping RCTPromiseResolveBlock, rejecter reject: @escaping RCTPromiseRejectBlock) { resolve(true) }

  @objc func start(_ lang: String) {
    q.async {
      self.close()
      self.turn += 1
      let me = self.turn
      // 권한 — 음성 인식, 마이크 순서로 묻는다. 이미 허용했으면 묻지 않고 지나간다
      SFSpeechRecognizer.requestAuthorization { st in
        guard st == .authorized else { self.q.async { if me == self.turn { self.emit("error", ["code": "permission"]) } }; return }
        AVAudioSession.sharedInstance().requestRecordPermission { ok in
          self.q.async {
            guard me == self.turn else { return }
            if ok { self.listen(lang, me) } else { self.emit("error", ["code": "permission"]) }
          }
        }
      }
    }
  }

  @objc func stop() { q.async { self.endAudio() } }
  @objc func cancel() { q.async { self.turn += 1; self.close() } }

  private func listen(_ lang: String, _ me: Int) {
    guard let r = SFSpeechRecognizer(locale: Locale(identifier: lang)) else { emit("error", ["code": "unavailable"]); return }
    guard r.isAvailable else { emit("error", ["code": "network"]); return }
    do {
      let s = AVAudioSession.sharedInstance()
      try s.setCategory(.playAndRecord, mode: .default, options: [.mixWithOthers, .defaultToSpeaker, .allowBluetooth])
      try s.setActive(true)
      let req = SFSpeechAudioBufferRecognitionRequest()
      req.shouldReportPartialResults = true
      req.taskHint = .search
      let e = AVAudioEngine()
      let input = e.inputNode
      let fmt = input.outputFormat(forBus: 0)
      guard fmt.sampleRate > 0, fmt.channelCount > 0 else { close(); emit("error", ["code": "start"]); return }
      input.installTap(onBus: 0, bufferSize: 1024, format: fmt) { [weak req] buf, _ in req?.append(buf) }
      e.prepare()
      try e.start()
      engine = e; request = req; recognizer = r; heard = ""
      emit("start")
      task = r.recognitionTask(with: req) { res, err in self.q.async { self.got(res, err, me) } }
      // 아무 말도 없으면 6초 뒤, 길어도 15초 뒤에는 끝낸다
      q.asyncAfter(deadline: .now() + 6) { if me == self.turn, self.heard.isEmpty { self.endAudio() } }
      q.asyncAfter(deadline: .now() + 15) { if me == self.turn { self.endAudio() } }
    } catch {
      close()
      emit("error", ["code": "start"])
    }
  }

  private func got(_ res: SFSpeechRecognitionResult?, _ err: Error?, _ me: Int) {
    guard me == turn else { return }
    if let r = res {
      let t = r.bestTranscription.formattedString
      if r.isFinal {
        turn += 1; close()
        if t.isEmpty && heard.isEmpty { emit("error", ["code": "no-speech"]) } else { emit("result", ["text": t.isEmpty ? heard : t, "alts": r.transcriptions.map { $0.formattedString }]) }
        return
      }
      if !t.isEmpty, t != heard {
        heard = t
        emit("partial", ["text": t])
        // 말이 1.3초 끊기면 다 말한 것으로 본다
        q.asyncAfter(deadline: .now() + 1.3) { if me == self.turn, self.heard == t { self.endAudio() } }
      }
    }
    if err != nil {
      turn += 1; close()
      if heard.isEmpty { emit("error", ["code": (err as NSError?)?.domain == NSURLErrorDomain ? "network" : "no-speech"]) } else { emit("result", ["text": heard, "alts": [heard]]) }
    }
  }

  /// 마이크만 닫고 인식 결과를 기다린다
  private func endAudio() {
    guard let e = engine, e.isRunning else { return }
    e.inputNode.removeTap(onBus: 0)
    e.stop()
    request?.endAudio()
    emit("end")
    let me = turn
    // 결과가 끝내 오지 않으면 지금까지 들은 말로 마무리한다
    q.asyncAfter(deadline: .now() + 2) {
      guard me == self.turn else { return }
      self.turn += 1; self.close()
      if self.heard.isEmpty { self.emit("error", ["code": "no-speech"]) } else { self.emit("result", ["text": self.heard, "alts": [self.heard]]) }
    }
  }

  /// 모두 정리하고 소리 세션을 재생용으로 돌려놓는다(효과음·배경음은 HeyAudio 가 이어서 튼다)
  private func close() {
    guard engine != nil || task != nil else { return }
    if let e = engine, e.isRunning { e.inputNode.removeTap(onBus: 0); e.stop() }
    request?.endAudio()
    task?.cancel()
    engine = nil; request = nil; task = nil; recognizer = nil
    try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
    NotificationCenter.default.post(name: Notification.Name("HeyAudioResume"), object: nil)
  }

  override func invalidate() { q.async { self.turn += 1; self.close() }; super.invalidate() }
}
