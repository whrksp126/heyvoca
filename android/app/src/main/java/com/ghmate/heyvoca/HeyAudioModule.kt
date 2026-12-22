package com.ghmate.heyvoca

import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaPlayer
import android.media.SoundPool
import android.os.Handler
import android.os.Looper
import android.util.Base64
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.LifecycleEventListener
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.uimanager.ViewManager
import java.io.ByteArrayOutputStream
import android.net.Uri
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.CountDownLatch
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit

/**
 * 앱 소리 재생기 — 웹이 브릿지로 넘긴 효과음·배경음·발음을 앱이 대신 튼다(iOS HeyAudioModule 과 같은 계약).
 * 웹뷰 소리는 앱에 다녀오면 첫 터치 전까지 막히지만, 이 재생기는 돌아오는 순간 스스로 다시 켠다.
 * 알림창 재생 컨트롤러(MediaSession)는 만들지 않는다. 오디오 포커스도 잡지 않아 다른 앱 음악을 끊지 않는다.
 *  - 효과음: SoundPool(미리 디코드, rate 0.5~2 = 웹 playbackRate 와 같은 음높이 변화)
 *  - 배경음: 루프 구간만 PCM 으로 풀어 AudioTrack(static) 무한 반복 — 이음매 없음
 *  - 발음: MediaPlayer(받은 mp3 를 key 이름으로 저장해 재사용, 느린 재생은 음높이 유지)
 */
class HeyAudioModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx), LifecycleEventListener {
  override fun getName() = "HeyAudio"

  private val main = Handler(Looper.getMainLooper())
  private val io = Executors.newFixedThreadPool(4)
  private val sfxAttrs = AudioAttributes.Builder()
    .setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build()
  private val pool: SoundPool = SoundPool.Builder().setMaxStreams(12).setAudioAttributes(sfxAttrs).build()
  private val ids = ConcurrentHashMap<String, Int>()
  private val loadWaits = ConcurrentHashMap<Int, CountDownLatch>()
  private val loadOk = ConcurrentHashMap<Int, Boolean>()

  private class Pcm(val bytes: ByteArray, val rate: Int, val channels: Int)
  private val loops = ConcurrentHashMap<String, Pcm>()
  private var bgm: AudioTrack? = null
  private var bgmKeyLoaded: String? = null
  private var bgmKey: String? = null
  private var bgmGain = 0.32f
  private var bgmWanted = false
  private var foreground = true

  private var tts: MediaPlayer? = null
  private var ttsCurrent: String? = null
  private val ttsWaiters = ConcurrentHashMap<String, Promise>()

  init {
    ctx.addLifecycleEventListener(this)
    pool.setOnLoadCompleteListener { _, id, status ->
      loadOk[id] = status == 0
      loadWaits.remove(id)?.countDown()
    }
  }

  // ── 앱 앞·뒤 ──
  override fun onHostResume() { main.post { foreground = true; if (bgmWanted) startBgm() } }
  override fun onHostPause() { main.post { foreground = false; bgm?.let { runCatching { it.pause() } }; stopTts() } }
  override fun onHostDestroy() {
    main.post {
      runCatching { bgm?.release() }; bgm = null
      runCatching { tts?.release() }; tts = null
    }
  }

  // ── 파일 ──
  private fun dir(sub: String) = File(ctx.cacheDir, "heyaudio/$sub").apply { mkdirs() }
  private fun hash(s: String): String =
    MessageDigest.getInstance("SHA-256").digest(s.toByteArray()).joinToString("") { "%02x".format(it) }.take(24)

  /** 앱에 들어 있는 소리 — 'src_assets_…'(raw 자원 이름) 또는 file:// (OTA 로 받은 묶음) */
  private fun local(url: String): File? {
    if (url.startsWith("file://")) return File(Uri.parse(url).path ?: return null).takeIf { it.length() > 0 }
    val id = ctx.resources.getIdentifier(url, "raw", ctx.packageName)
    if (id == 0) return null
    val stamp = try { ctx.packageManager.getPackageInfo(ctx.packageName, 0).lastUpdateTime } catch (_: Exception) { 0L }
    val dst = File(dir("files"), "${hash("$url@$stamp")}.res")
    if (dst.length() > 0) return dst
    return try {
      val tmp = File(dst.path + ".part")
      ctx.resources.openRawResource(id).use { inp -> tmp.outputStream().use { inp.copyTo(it) } }
      if (tmp.renameTo(dst)) dst else null
    } catch (_: Exception) { null }
  }

  private fun fetch(url: String): File? {
    if (!url.startsWith("http")) return local(url)
    val ext = url.substringBefore('?').substringAfterLast('.', "mp3").take(5)
    val dst = File(dir("files"), "${hash(url)}.$ext")
    if (dst.exists() && dst.length() > 0) return dst
    return try {
      val c = URL(url).openConnection() as HttpURLConnection
      c.connectTimeout = 8000; c.readTimeout = 15000
      if (c.responseCode !in 200..299) { c.disconnect(); return null }
      val tmp = File(dst.path + ".part")
      c.inputStream.use { inp -> tmp.outputStream().use { inp.copyTo(it) } }
      c.disconnect()
      if (tmp.length() > 0 && tmp.renameTo(dst)) dst else null
    } catch (e: Exception) { null }
  }

  /** 오디오 파일 → 16bit PCM 전부 */
  private fun decode(f: File): Pcm? {
    val ex = MediaExtractor()
    try {
      ex.setDataSource(f.path)
      var track = -1
      for (i in 0 until ex.trackCount) if (ex.getTrackFormat(i).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true) { track = i; break }
      if (track < 0) return null
      ex.selectTrack(track)
      val inFmt = ex.getTrackFormat(track)
      val codec = MediaCodec.createDecoderByType(inFmt.getString(MediaFormat.KEY_MIME)!!)
      codec.configure(inFmt, null, null, 0)
      codec.start()
      val out = ByteArrayOutputStream()
      val info = MediaCodec.BufferInfo()
      var rate = inFmt.getInteger(MediaFormat.KEY_SAMPLE_RATE)
      var ch = inFmt.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
      var inDone = false
      var outDone = false
      while (!outDone) {
        if (!inDone) {
          val ii = codec.dequeueInputBuffer(10000)
          if (ii >= 0) {
            val buf = codec.getInputBuffer(ii)!!
            val n = ex.readSampleData(buf, 0)
            if (n < 0) { codec.queueInputBuffer(ii, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM); inDone = true }
            else { codec.queueInputBuffer(ii, 0, n, ex.sampleTime, 0); ex.advance() }
          }
        }
        val oi = codec.dequeueOutputBuffer(info, 10000)
        if (oi >= 0) {
          val ob = codec.getOutputBuffer(oi)!!
          val chunk = ByteArray(info.size)
          ob.position(info.offset); ob.get(chunk)
          out.write(chunk)
          codec.releaseOutputBuffer(oi, false)
          if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) outDone = true
        } else if (oi == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
          val of = codec.outputFormat
          rate = of.getInteger(MediaFormat.KEY_SAMPLE_RATE)
          ch = of.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        }
      }
      codec.stop(); codec.release()
      return Pcm(out.toByteArray(), rate, ch)
    } catch (e: Exception) {
      return null
    } finally {
      ex.release()
    }
  }

  private fun slice(p: Pcm, s: Double, e: Double): Pcm? {
    val frame = 2 * p.channels
    val total = p.bytes.size / frame
    val a = (s * p.rate).toInt().coerceIn(0, total)
    val z = (e * p.rate).toInt().coerceIn(0, total)
    if (z <= a) return null
    return Pcm(p.bytes.copyOfRange(a * frame, z * frame), p.rate, p.channels)
  }

  // ── 웹이 부르는 것 ──

  /** items: [{ key, url, loopStart?, loopEnd? }] → { ok: [key], failed: [key] } */
  @ReactMethod
  fun preload(items: ReadableArray, p: Promise) {
    io.execute {
      val ok = mutableListOf<String>()
      val failed = mutableListOf<String>()
      val jobs = (0 until items.size()).mapNotNull { i ->
        val it = items.getMap(i) ?: return@mapNotNull null
        val key = it.getString("key") ?: return@mapNotNull null
        val url = it.getString("url") ?: return@mapNotNull null
        val ls = if (it.hasKey("loopStart")) it.getDouble("loopStart") else null
        val le = if (it.hasKey("loopEnd")) it.getDouble("loopEnd") else null
        io.submit<Boolean> {
          val f = fetch(url) ?: return@submit false
          if (ls != null && le != null) {
            val pcm = decode(f)?.let { slice(it, ls, le) } ?: return@submit false
            loops[key] = pcm
            true
          } else {
            val latch = CountDownLatch(1)
            val id = synchronized(pool) { pool.load(f.path, 1) }
            loadWaits[id] = latch
            if (loadOk.containsKey(id)) latch.countDown()
            latch.await(6, TimeUnit.SECONDS)
            if (loadOk[id] == true) { ids[key] = id; true } else false
          }
        } to key
      }
      for ((job, key) in jobs) {
        val r = try { job.get(30, TimeUnit.SECONDS) } catch (e: Exception) { false }
        if (r) ok.add(key) else failed.add(key)
      }
      main.post { if (bgmWanted) startBgm() }
      val m = Arguments.createMap()
      m.putArray("ok", Arguments.fromList(ok))
      m.putArray("failed", Arguments.fromList(failed))
      p.resolve(m)
    }
  }

  @ReactMethod
  fun sfx(key: String, gain: Double, rate: Double, delay: Double) {
    val id = ids[key] ?: return
    val g = gain.toFloat().coerceIn(0f, 1f)
    val r = rate.toFloat().coerceIn(0.5f, 2f)
    val run = Runnable { if (foreground) pool.play(id, g, g, 1, 0, r) }
    if (delay > 0.005) main.postDelayed(run, (delay * 1000).toLong()) else run.run()
  }

  private fun startBgm() {
    if (!foreground) return
    val key = bgmKey ?: return
    val pcm = loops[key] ?: return
    try {
      if (bgm == null || bgmKeyLoaded != key) {
        runCatching { bgm?.release() }
        val mask = if (pcm.channels == 1) AudioFormat.CHANNEL_OUT_MONO else AudioFormat.CHANNEL_OUT_STEREO
        val t = AudioTrack.Builder()
          .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
          .setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(pcm.rate).setChannelMask(mask).build())
          .setTransferMode(AudioTrack.MODE_STATIC)
          .setBufferSizeInBytes(pcm.bytes.size)
          .build()
        t.write(pcm.bytes, 0, pcm.bytes.size)
        t.setLoopPoints(0, pcm.bytes.size / (2 * pcm.channels), -1)
        bgm = t; bgmKeyLoaded = key
      }
      bgm?.setVolume(bgmGain)
      if (bgm?.playState != AudioTrack.PLAYSTATE_PLAYING) bgm?.play()
    } catch (e: Exception) { /* 배경음 없이 계속 */ }
  }

  @ReactMethod
  fun bgmStart(key: String, gain: Double) {
    main.post {
      bgmKey = key
      bgmGain = gain.toFloat().coerceIn(0f, 1f)
      bgmWanted = true
      startBgm()
    }
  }

  @ReactMethod
  fun bgmStop() {
    main.post {
      bgmWanted = false
      bgm?.let { runCatching { it.pause() } }
    }
  }

  private fun stopTts() {
    runCatching { tts?.stop() }
    runCatching { tts?.release() }
    tts = null
    ttsCurrent?.let { ttsWaiters.remove(it)?.resolve(false) }
    ttsCurrent = null
  }

  /** 발음 — base64 mp3 를 key 이름으로 저장(재사용)하고 튼다. 시작하면 { duration } 으로 resolve */
  @ReactMethod
  fun tts(id: String, key: String, data: String, rate: Double, p: Promise) {
    io.execute {
      val safe = key.filter { it.isLetterOrDigit() }.ifEmpty { hash(key) }
      val f = File(dir("tts"), "$safe.mp3")
      if (!f.exists() || f.length() == 0L) {
        try { f.writeBytes(Base64.decode(data, Base64.DEFAULT)) } catch (e: Exception) { p.reject("decode", "bad audio"); return@execute }
      }
      main.post {
        stopTts()
        if (!foreground) { p.reject("play", "background"); return@post }
        try {
          val mp = MediaPlayer()
          mp.setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_GAME).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
          mp.setDataSource(f.path)
          mp.prepare()
          if (rate != 1.0) mp.playbackParams = mp.playbackParams.setSpeed(rate.toFloat().coerceIn(0.5f, 2f))
          mp.setOnCompletionListener {
            if (ttsCurrent == id) { ttsCurrent = null; ttsWaiters.remove(id)?.resolve(true) }
            runCatching { it.release() }
            if (tts === it) tts = null
          }
          tts = mp; ttsCurrent = id
          mp.start()
          val m = Arguments.createMap(); m.putDouble("duration", mp.duration / 1000.0)
          p.resolve(m)
        } catch (e: Exception) {
          p.reject("play", e.message ?: "cannot play")
        }
      }
    }
  }

  /** 그 발음이 끝나면(또는 멈추면) resolve — 이미 끝났으면 바로 */
  @ReactMethod
  fun ttsEnd(id: String, p: Promise) { main.post { if (ttsCurrent == id) ttsWaiters[id] = p else p.resolve(true) } }

  @ReactMethod
  fun ttsStop() { main.post { stopTts() } }
}

class HeyAudioPackage : ReactPackage {
  override fun createNativeModules(ctx: ReactApplicationContext): List<NativeModule> = listOf(HeyAudioModule(ctx))
  override fun createViewManagers(ctx: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
