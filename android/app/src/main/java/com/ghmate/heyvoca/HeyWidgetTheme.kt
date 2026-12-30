package com.ghmate.heyvoca

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.Log
import org.json.JSONObject
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.Executors

/** 시즌 디자인 한 벌 — 규칙은 iOS HeyWidgetTheme.swift 와 같다. 만들기는 scripts/widget-theme.sh */
class HeyTheme(private val dir: File, private val j: JSONObject) {
  class Adjust(val x: Float = 0f, val y: Float = 0f, val s: Float = 1f)

  private fun hex(v: String?): Int? {
    if (v == null || !Regex("#([0-9A-Fa-f]{6}|[0-9A-Fa-f]{8})").matches(v)) return null
    val n = v.drop(1).toLong(16)
    return (if (v.length == 9) n else n or 0xFF000000).toInt()
  }
  /** 장면 색 — edge·ink·sky. 장면 이름이 없으면 "*" */
  fun mood(key: String, part: String): Int? {
    val m = j.optJSONObject("moods") ?: return null
    return hex(m.optJSONObject(key)?.optString(part)) ?: hex(m.optJSONObject("*")?.optString(part))
  }
  /** 그 밖의 색 — lit(fill·edge), week(bg·text·accent·empty) */
  fun color(group: String, part: String): Int? = hex(j.optJSONObject(group)?.optString(part))
  /** 자리 — small·medium 의 count·hey·week. x·y 는 기준 크기(158) 단위, s 는 배율(0 이면 숨김) */
  fun adjust(size: String, part: String): Adjust {
    val a = j.optJSONObject(size)?.optJSONObject(part) ?: return Adjust()
    fun n(k: String, d: Double, lo: Double, hi: Double) = a.optDouble(k, d).coerceIn(lo, hi).toFloat()
    return Adjust(n("x", 0.0, -400.0, 400.0), n("y", 0.0, -400.0, 400.0), n("s", 1.0, 0.0, 3.0))
  }
  fun image(key: String, mood: String? = null): Bitmap? {
    val all = j.optJSONObject("images") ?: return null
    val sha = if (mood == null) all.optString(key) else all.optString("${key}_$mood").ifEmpty { all.optString("${key}_*") }
    if (sha.isEmpty()) return null
    return try { BitmapFactory.decodeFile(File(dir, sha).path) } catch (e: Throwable) { null }
  }
}

/**
 * 심사 없이 위젯 디자인을 바꾸는 통로. OTA 와 같은 주소(/ota/check)에 버전 자리로 디자인 형식 번호를 넣어 묻는다.
 * 한 장이라도 못 받거나 이상하면 새 디자인을 쓰지 않는다 — 앞의 디자인, 없으면 앱에 든 기본 디자인.
 */
object HeyWidgetTheme {
  private const val FORMAT = "0.0.1" // 이 앱이 아는 디자인 형식. 새 형식을 만들면 번호를 올린다 — 옛 앱은 옛 형식만 받는다
  private val pool = Executors.newSingleThreadExecutor()
  private fun prefs(c: Context) = c.getSharedPreferences("hey_widget_theme", Context.MODE_PRIVATE)
  private fun root(c: Context) = File(c.filesDir, "widget_theme").apply { mkdirs() }

  /** 오늘 쓸 디자인 — 기간이 겹치면 뒤에 적은 것 */
  fun today(c: Context): HeyTheme? = try {
    val list = JSONObject(File(root(c), "manifest.json").readText()).getJSONArray("themes")
    val day = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    (list.length() - 1 downTo 0).map { list.getJSONObject(it) }.firstOrNull { it.optString("from", "9") <= day && day <= it.optString("to") }?.let { HeyTheme(root(c), it) }
  } catch (e: Exception) { null }

  /** 물어볼 때가 됐나 — 한 시간에 한 번(실패하면 10분 뒤). 놓인 위젯이 없으면 묻지 않는다 */
  fun due(c: Context): Boolean {
    val base = HeyWidgetStore.base(c)
    if (!base.startsWith("https://") || HeyWidgetStore.PROVIDERS.all { HeyWidgetStore.ids(c, it).isEmpty() }) return false
    val p = prefs(c); val now = System.currentTimeMillis(); val next = p.getLong("next", 0)
    return p.getString("base", "") != base || now >= next || next > now + 7200_000
  }

  fun sync(context: Context, done: () -> Unit) {
    val c = context.applicationContext
    pool.execute {
      try {
        if (due(c)) {
          val base = HeyWidgetStore.base(c); val p = prefs(c)
          var changed = false
          // 서버(dev·prod)가 바뀌면 앞 서버의 디자인은 버린다
          if (p.getString("base", "") != base) { root(c).deleteRecursively(); p.edit().clear().putString("base", base).apply(); changed = true }
          p.edit().putLong("next", System.currentTimeMillis() + 600_000).apply()
          if (run(c, base, System.currentTimeMillis() + 8000)) changed = true
          p.edit().putLong("next", System.currentTimeMillis() + 3600_000).apply()
          if (changed) HeyWidgetStore.refreshAll(c)
        }
      } catch (e: Throwable) { Log.i("HeyWidgetTheme", "다음에 다시: $e") } finally { done() }
    }
  }

  /** 디자인이 바뀌었으면 true */
  private fun run(c: Context, base: String, until: Long): Boolean {
    val p = prefs(c); val dir = root(c)
    val data = JSONObject(String(fetch("$base/ota/check?platform=android&version=$FORMAT&build=1&id=${p.getString("id", "")}"))).getJSONObject("data")
    when (data.getString("action")) {
      "reset" -> { dir.deleteRecursively(); p.edit().remove("id").apply(); return true }
      "update" -> Unit
      else -> return false
    }
    val m = data.getJSONObject("manifest"); val id = m.getString("id")
    require(Regex("[A-Za-z0-9_-]{1,64}").matches(id))
    val themes = m.getJSONArray("themes"); val keep = mutableSetOf("manifest.json")
    for (i in 0 until themes.length()) {
      val t = themes.getJSONObject(i); t.getString("from"); t.getString("to")
      val images = t.optJSONObject("images") ?: continue
      for (key in images.keys()) {
        val sha = images.getString(key); require(Regex("[0-9a-f]{64}").matches(sha)); keep += sha
        val f = File(dir, sha)
        if (f.exists() && hash(f.readBytes()) == sha) continue
        check(System.currentTimeMillis() < until) { "시간 초과" } // 받은 것은 남는다 — 다음에 이어서
        val b = fetch("$base/ota/file/$sha"); check(hash(b) == sha) { "sha $key" }
        val o = BitmapFactory.Options().apply { inJustDecodeBounds = true }; BitmapFactory.decodeByteArray(b, 0, b.size, o)
        check(o.outWidth > 0 && o.outWidth.toLong() * o.outHeight <= 1_000_000) { "크기 $key" }
        val tmp = File(dir, "$sha.tmp"); tmp.writeBytes(b); check(tmp.renameTo(f))
      }
    }
    val tmp = File(dir, "manifest.tmp"); tmp.writeText(JSONObject().put("themes", themes).toString()); check(tmp.renameTo(File(dir, "manifest.json")))
    p.edit().putString("id", id).apply()
    dir.listFiles()?.forEach { if (it.name !in keep) it.delete() }
    return true
  }

  private fun fetch(url: String): ByteArray {
    val con = URL(url).openConnection() as HttpURLConnection
    con.connectTimeout = 4000; con.readTimeout = 5000
    try {
      check(con.responseCode == 200) { "http ${con.responseCode}" }
      return con.inputStream.use { it.readBytes() }.also { check(it.size < 2_000_000) }
    } finally { con.disconnect() }
  }
  private fun hash(b: ByteArray) = MessageDigest.getInstance("SHA-256").digest(b).joinToString("") { "%02x".format(it) }
}
