package com.ghmate.heyvoca

import android.content.Intent
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.uimanager.ViewManager

/**
 * 말로 찾기 — 기기 음성 인식(SpeechRecognizer)으로 한 번 듣는다. 결과는 기기 밖으로 보내지 않고 웹에 글자만 넘긴다.
 * 이벤트: heySpeech { kind: start|partial|result|error|end, text?, alts?, code? }
 */
class HeySpeechModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  override fun getName() = "HeySpeech"

  private val main = Handler(Looper.getMainLooper())
  private var rec: SpeechRecognizer? = null

  private fun emit(kind: String, fill: (WritableMap) -> Unit = {}) {
    val m = Arguments.createMap()
    m.putString("kind", kind)
    fill(m)
    ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java).emit("heySpeech", m)
  }

  @ReactMethod
  fun isAvailable(p: Promise) = p.resolve(SpeechRecognizer.isRecognitionAvailable(ctx))

  @ReactMethod
  fun start(lang: String) = main.post {
    try {
      rec?.destroy()
      val r = SpeechRecognizer.createSpeechRecognizer(ctx)
      rec = r
      r.setRecognitionListener(object : RecognitionListener {
        override fun onReadyForSpeech(params: Bundle?) = emit("start")
        override fun onBeginningOfSpeech() {}
        override fun onRmsChanged(rmsdB: Float) {}
        override fun onBufferReceived(buffer: ByteArray?) {}
        override fun onEndOfSpeech() = emit("end")
        override fun onError(error: Int) = emit("error") { it.putString("code", error.toString()) }
        override fun onResults(results: Bundle?) {
          val list = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) ?: arrayListOf()
          emit("result") { m ->
            m.putString("text", list.firstOrNull() ?: "")
            val a = Arguments.createArray(); list.forEach { a.pushString(it) }; m.putArray("alts", a)
          }
        }
        override fun onPartialResults(partial: Bundle?) {
          val list = partial?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION) ?: return
          emit("partial") { it.putString("text", list.firstOrNull() ?: "") }
        }
        override fun onEvent(eventType: Int, params: Bundle?) {}
      })
      val i = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
        putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
        putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
        putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
        putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
      }
      r.startListening(i)
    } catch (e: Exception) {
      emit("error") { it.putString("code", "start") }
    }
  }

  @ReactMethod
  fun stop() = main.post { try { rec?.stopListening() } catch (_: Exception) {} }

  @ReactMethod
  fun cancel() = main.post { try { rec?.cancel(); rec?.destroy(); rec = null } catch (_: Exception) {} }

  @ReactMethod fun addListener(eventName: String) {}
  @ReactMethod fun removeListeners(count: Int) {}
}

class HeySpeechPackage : ReactPackage {
  override fun createNativeModules(ctx: ReactApplicationContext): List<NativeModule> = listOf(HeySpeechModule(ctx))
  override fun createViewManagers(ctx: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
