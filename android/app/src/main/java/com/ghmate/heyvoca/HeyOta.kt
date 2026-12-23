package com.ghmate.heyvoca

import android.content.Context
import android.util.Log
import com.facebook.react.ReactApplication
import com.facebook.react.ReactInstanceManager
import com.facebook.react.bridge.JSBundleLoader
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import org.json.JSONObject
import java.io.File
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Callable
import java.util.concurrent.ExecutionException
import java.util.concurrent.Executors

/**
 * 화면 코드 즉시 업데이트(OTA) — 받은 묶음은 다음에 앱을 켤 때 쓴다.
 * 새 묶음으로 두 번 켜고도 '잘 떴다'(confirm)가 없으면 버리고 직전 묶음(없으면 내장)으로 돌아간다.
 */
object HeyOta {
  private var picked = false
  private var path: String? = null
  var running = ""; private set
  var reloaded = false; private set

  /** 방금 받은 묶음으로 바로 다시 열 때 — 고르기를 처음부터 다시 한다 */
  @Synchronized fun repick(c: Context): String? { picked = false; counted = false; path = null; running = ""; reloaded = true; val f = bundle(c); launched(c); return f }

  fun root(c: Context) = File(c.filesDir, "ota")
  fun prefs(c: Context) = c.getSharedPreferences("hey_ota", Context.MODE_PRIVATE)

  /** 이번 실행에서 쓸 묶음 파일(없으면 null = 앱에 든 것) */
  @Synchronized fun bundle(c: Context): String? {
    if (picked) return path
    picked = true
    if (BuildConfig.DEBUG) return null
    val p = prefs(c)
    // 앱이 새로 깔렸으면 예전 묶음은 모두 버린다
    val stamp = "${BuildConfig.VERSION_CODE}-${c.packageManager.getPackageInfo(c.packageName, 0).lastUpdateTime}"
    if (p.getString("app", "") != stamp) {
      root(c).deleteRecursively()
      p.edit().clear().putString("app", stamp).commit()
      return null
    }
    var cur = p.getString("cur", "") ?: ""
    if (cur.isNotEmpty() && !p.getBoolean("ok", false) && p.getInt("tries", 0) >= 2) {
      val bad = HashSet(p.getStringSet("bad", emptySet()) ?: emptySet()).apply { add(cur) }
      val back = p.getString("prev", "") ?: ""
      p.edit().putStringSet("bad", bad).putString("cur", back).putString("prev", "").putBoolean("ok", back.isNotEmpty()).putInt("tries", 0).commit()
      cur = back
    }
    val f = File(root(c), "$cur/index.android.bundle")
    if (cur.isNotEmpty() && f.exists()) { running = cur; path = f.absolutePath }
    Log.i("HeyOta", "run=${running.ifEmpty { "builtin" }}")
    return path
  }

  /** 화면이 실제로 뜨기 시작할 때만 센다(알림으로 뒤에서 켜진 것은 세지 않음) */
  private var counted = false
  fun launched(c: Context) {
    bundle(c)
    if (counted || running.isEmpty()) return
    counted = true
    val p = prefs(c)
    if (!p.getBoolean("ok", false)) p.edit().putInt("tries", p.getInt("tries", 0) + 1).commit()
  }
}

class HeyOtaModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  private val pool = Executors.newSingleThreadExecutor()
  override fun getName() = "HeyOta"
  override fun getConstants(): Map<String, Any> = mapOf(
    "id" to HeyOta.running, "version" to BuildConfig.VERSION_NAME, "build" to BuildConfig.VERSION_CODE, "enabled" to !BuildConfig.DEBUG, "reloaded" to HeyOta.reloaded)

  @ReactMethod fun confirm() {
    val p = HeyOta.prefs(ctx)
    if (HeyOta.running.isNotEmpty() && p.getString("cur", "") == HeyOta.running) p.edit().putBoolean("ok", true).putInt("tries", 0).apply()
  }

  /** 받아 둔 묶음으로 지금 바로 다시 연다 — React 가 들고 있는 '묶음 여는 법'을 새 파일로 바꾸고 화면만 새로 만든다 */
  @ReactMethod fun reload() {
    ctx.runOnUiQueueThread {
      try {
        val app = ctx.applicationContext
        val im = (app as ReactApplication).reactNativeHost.reactInstanceManager
        val file = HeyOta.repick(app)
        val loader = if (file != null) JSBundleLoader.createFileLoader(file) else JSBundleLoader.createAssetLoader(app, "assets://index.android.bundle", false)
        val field = ReactInstanceManager::class.java.declaredFields.first { it.type == JSBundleLoader::class.java }
        field.isAccessible = true
        field.set(im, loader)
        im.recreateReactContextInBackground()
      } catch (e: Throwable) { Log.w("HeyOta", "reload 실패(다음에 켤 때 적용): $e") }
    }
  }

  /** 다음 실행부터 앱에 든 화면으로 */
  @ReactMethod fun reset() { HeyOta.prefs(ctx).edit().putString("cur", "").putString("prev", "").putBoolean("ok", false).putInt("tries", 0).apply() }

  @ReactMethod fun install(manifest: String, base: String, promise: Promise) {
    pool.execute {
      try { val r = run(JSONObject(manifest), base); Log.i("HeyOta", "install=$r"); promise.resolve(r) }
      catch (e: Throwable) { Log.w("HeyOta", "install 실패: $e"); promise.reject("ota", e.message, e) }
    }
  }

  private fun run(m: JSONObject, base: String): String {
    val id = m.getString("id")
    require(Regex("[A-Za-z0-9_-]{1,64}").matches(id)) { "id" }
    val p = HeyOta.prefs(ctx)
    if (p.getString("cur", "") == id) return "have"
    if (p.getStringSet("bad", emptySet())!!.contains(id)) return "bad"
    val root = HeyOta.root(ctx)
    val tmp = File(root, "$id.tmp").apply { mkdirs() }
    val files = m.getJSONArray("files")
    val canon = tmp.canonicalPath + File.separator
    val net = Executors.newFixedThreadPool(6)
    try {
      val jobs = (0 until files.length()).map { i -> val f = files.getJSONObject(i); Callable { one(f.getString("path"), f.getString("sha256"), tmp, canon, base) } }
      val got = net.invokeAll(jobs).map { try { it.get() } catch (e: ExecutionException) { throw e.cause ?: e } }
      Log.i("HeyOta", "받음 ${got.count { it }} / 전체 ${got.size}")
    } finally { net.shutdown() }
    check(File(tmp, "index.android.bundle").exists()) { "no bundle" }
    val dir = File(root, id)
    dir.deleteRecursively()
    check(tmp.renameTo(dir)) { "rename" }
    val cur = p.getString("cur", "") ?: ""
    val prev = if (cur.isNotEmpty() && p.getBoolean("ok", false)) cur else p.getString("prev", "") ?: ""
    p.edit().putString("cur", id).putString("prev", prev).putBoolean("ok", false).putInt("tries", 0).commit()
    root.listFiles()?.forEach { if (it.name != id && it.name != prev && it.name != HeyOta.running) it.deleteRecursively() }
    return "installed"
  }

  /** 파일 하나 — 지금 쓰는 묶음 → 앱에 든 파일 → 서버 순서. 서버에서 받았으면 true */
  private fun one(rel: String, sha: String, tmp: File, canon: String, base: String): Boolean {
    val out = File(tmp, rel)
    require(out.canonicalPath.startsWith(canon)) { "path" }
    if (out.exists() && hash(out.inputStream(), null) == sha) return false
    out.parentFile?.mkdirs()
    if (HeyOta.running.isNotEmpty() && take(File(HeyOta.root(ctx), "${HeyOta.running}/$rel").takeIf { it.exists() }?.inputStream(), out, sha)) return false
    if (take(builtin(rel), out, sha)) return false
    val con = URL("$base/ota/file/$sha").openConnection() as HttpURLConnection
    con.connectTimeout = 15000; con.readTimeout = 30000
    try {
      check(con.responseCode == 200) { "http ${con.responseCode}" }
      check(take(con.inputStream, out, sha)) { "sha $rel" }
    } finally { con.disconnect() }
    return true
  }

  /** 앱에 이미 든 그림·소리 — 같은 파일이면 다시 받지 않는다 */
  private fun builtin(rel: String): InputStream? {
    val parts = rel.split("/")
    if (parts.size != 2) return null
    val res = ctx.resources.getIdentifier(parts[1].substringBeforeLast("."), parts[0].substringBefore("-"), ctx.packageName)
    return if (res == 0) null else try { ctx.resources.openRawResource(res) } catch (_: Exception) { null }
  }

  private fun take(src: InputStream?, out: File, sha: String): Boolean {
    if (src == null) return false
    if (hash(src, out) == sha) return true
    out.delete(); return false
  }

  private fun hash(src: InputStream, out: File?): String {
    val md = MessageDigest.getInstance("SHA-256"); val buf = ByteArray(64 * 1024)
    val o = out?.outputStream()
    src.use { s -> try { while (true) { val n = s.read(buf); if (n < 0) break; md.update(buf, 0, n); o?.write(buf, 0, n) } } finally { o?.close() } }
    return md.digest().joinToString("") { "%02x".format(it) }
  }
}
