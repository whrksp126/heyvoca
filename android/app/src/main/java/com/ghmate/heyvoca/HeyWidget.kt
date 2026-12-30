package com.ghmate.heyvoca

import android.app.AlarmManager
import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.os.Build
import android.os.Bundle
import android.widget.RemoteViews
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ViewManager
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Calendar
import java.util.Date
import java.util.Locale
import kotlin.math.min

/**
 * 홈 화면 위젯(작은 2×2 · 중간 4×2). 하는 일은 iOS HeyWidget.swift 와 같다.
 * 앱이 날짜별로 미리 계산한 내용(plan — src/v2/lib/widgetPlan.js)을 저장해 두면,
 * 기기 날짜에 맞는 칸과 시각에 맞는 장면을 골라 HeyWidgetArt 로 그린다.
 */
object HeyWidgetStore {
  private const val PREFS = "hey_widget"
  private const val KEY = "payload"
  val PROVIDERS = listOf(HeyStreakWidget::class.java, HeyWideWidget::class.java)

  fun save(ctx: Context, json: String) {
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply()
  }

  /** 시즌 디자인을 받아 올 서버 — 앱이 내용과 함께 적어 둔다 */
  fun base(ctx: Context): String = load(ctx).optString("base")

  private fun load(ctx: Context): JSONObject =
    try { JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "{}") ?: "{}") } catch (e: Exception) { JSONObject() }

  fun plan(ctx: Context): DayPlan {
    val p = load(ctx)
    val data = p.optJSONObject("data") ?: return DayPlan()
    val day = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())
    val list = data.optJSONArray("plan")
    if (list != null) {
      if (list.length() == 0) return DayPlan()
      var e = list.getJSONObject(list.length() - 1)
      for (i in 0 until list.length()) { val o = list.getJSONObject(i); if (o.optString("d") >= day) { e = o; break } }
      val cells = e.optString("c")
      if (cells.length != 7) return DayPlan()
      return DayPlan(e.optInt("n"), e.optInt("l") == 1, cells, e.optInt("t").coerceIn(0, 6), e.optString("m"))
    }
    // 1.2.0 이 저장해 둔 옛 형식 — 새 앱을 한 번 열기 전까지
    val n = data.optInt("days", 0)
    val lit = n > 0 && p.optString("date") == day && data.optBoolean("studied_today", false)
    val t = if (lit) (n - 1) % 7 else n % 7
    return DayPlan(n, lit, (0..6).joinToString("") { if (it < t) "S" else if (it == t) (if (lit) "S" else "T") else "F" }, t)
  }

  fun ids(ctx: Context, cls: Class<*>): IntArray =
    AppWidgetManager.getInstance(ctx)?.getAppWidgetIds(ComponentName(ctx, cls)) ?: IntArray(0)

  fun refreshAll(ctx: Context) {
    val mgr = AppWidgetManager.getInstance(ctx) ?: return
    PROVIDERS.forEach { render(ctx, mgr, ids(ctx, it), it == HeyWideWidget::class.java) }
  }

  fun render(ctx: Context, mgr: AppWidgetManager, ids: IntArray, wide: Boolean) {
    if (ids.isEmpty()) return
    val p = plan(ctx)
    val theme = HeyWidgetTheme.today(ctx)
    val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: Intent(ctx, MainActivity::class.java)
    open.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
    val pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    val density = ctx.resources.displayMetrics.density
    val corner = if (Build.VERSION.SDK_INT >= 31) ctx.resources.getDimension(android.R.dimen.system_app_widget_background_radius) / density else 23f
    for (id in ids) {
      val o = mgr.getAppWidgetOptions(id)
      // 세로 화면에서의 실제 크기 — 못 받으면 기준 크기
      val w = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH).takeIf { it > 0 }?.toFloat() ?: if (wide) 338f else 158f
      val h = o.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT).takeIf { it > 0 }?.toFloat() ?: 158f
      // 그림이 너무 크면 시스템이 거절한다 — 가로 1200px 을 넘지 않게
      val px = min(min(density, 3f), 1200f / w)
      val views = RemoteViews(ctx.packageName, R.layout.widget_streak)
      views.setImageViewBitmap(R.id.widget_art, HeyWidgetArt.draw(ctx, p, wide, w, h, px, corner, theme))
      views.setContentDescription(R.id.widget_art, "연속 학습 ${p.n}일, " + if (p.lit) "오늘 학습 완료" else "오늘 아직 학습 전")
      views.setOnClickPendingIntent(R.id.widget_root, pi)
      mgr.updateAppWidget(id, views)
    }
    schedule(ctx)
  }

  /** 장면이 바뀌는 시각에 다시 그린다. 절전 중이면 화면이 켜진 뒤에 — 따로 권한이 필요 없는 느슨한 알람 */
  private fun schedule(ctx: Context) {
    val now = Calendar.getInstance()
    val h = now.get(Calendar.HOUR_OF_DAY)
    val next = (now.clone() as Calendar).apply {
      set(Calendar.HOUR_OF_DAY, listOf(11, 17, 21, 23).firstOrNull { it > h } ?: 24)
      set(Calendar.MINUTE, 0); set(Calendar.SECOND, 5); set(Calendar.MILLISECOND, 0)
    }
    val am = ctx.getSystemService(Context.ALARM_SERVICE) as? AlarmManager ?: return
    val i = Intent(ctx, HeyStreakWidget::class.java).setAction(HeyBaseWidget.TICK)
    am.set(AlarmManager.RTC, next.timeInMillis, PendingIntent.getBroadcast(ctx, 1, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE))
  }
}

abstract class HeyBaseWidget(private val wide: Boolean) : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    HeyWidgetStore.render(context, appWidgetManager, appWidgetIds, wide)
    // 30분마다 불린다 — 새 시즌 디자인이 있는지 묻고(한 시간에 한 번), 받았으면 다시 그린다
    if (HeyWidgetTheme.due(context)) { val hold = goAsync(); HeyWidgetTheme.sync(context) { try { hold?.finish() } catch (e: Exception) { /* 이미 끝남 */ } } }
  }
  override fun onAppWidgetOptionsChanged(context: Context, appWidgetManager: AppWidgetManager, appWidgetId: Int, newOptions: Bundle) {
    HeyWidgetStore.render(context, appWidgetManager, intArrayOf(appWidgetId), wide)
  }
  override fun onReceive(context: Context, intent: Intent) {
    super.onReceive(context, intent)
    if (intent.action in listOf(TICK, Intent.ACTION_TIME_CHANGED, Intent.ACTION_TIMEZONE_CHANGED)) HeyWidgetStore.refreshAll(context)
  }
  companion object { const val TICK = "com.ghmate.heyvoca.WIDGET_TICK" }
}

/** 작은 위젯. 이름은 1.2.0 의 가로 2칸×세로 1칸 위젯과 같다 — 이미 놓은 사람의 위젯이 사라지지 않게 */
class HeyStreakWidget : HeyBaseWidget(false)
class HeyWideWidget : HeyBaseWidget(true)

@ReactModule(name = HeyWidgetModule.NAME)
class HeyWidgetModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  companion object { const val NAME = "HeyWidget" }
  override fun getName() = NAME

  private fun canPin() = Build.VERSION.SDK_INT >= 26 && AppWidgetManager.getInstance(ctx)?.isRequestPinAppWidgetSupported == true

  /** json: { kind: 'streak', data: { plan: [...] } } */
  @ReactMethod
  fun update(json: String) {
    try {
      JSONObject(json)
      HeyWidgetStore.save(ctx, json)
      HeyWidgetStore.refreshAll(ctx)
      if (HeyWidgetTheme.due(ctx)) HeyWidgetTheme.sync(ctx) {}
    } catch (e: Exception) { /* 위젯 갱신 실패는 앱 사용을 막지 않는다 */ }
  }

  /** 놓인 위젯 수와, 앱에서 바로 추가할 수 있는 홈 화면인지. Android 에는 잠금 화면 위젯이 없다 */
  @ReactMethod
  fun status(promise: Promise) {
    try {
      promise.resolve(Arguments.createMap().apply {
        putInt("home", HeyWidgetStore.PROVIDERS.sumOf { HeyWidgetStore.ids(ctx, it).size })
        putInt("lock", 0); putBoolean("pin", canPin()); putBoolean("lockable", false)
      })
    } catch (e: Exception) { promise.resolve(null) }
  }

  /** 시스템의 '홈 화면에 추가' 창을 띄운다 */
  @ReactMethod
  fun pin(size: String, promise: Promise) {
    try {
      val cls = if (size == "medium") HeyWideWidget::class.java else HeyStreakWidget::class.java
      promise.resolve(Build.VERSION.SDK_INT >= 26 && canPin() && AppWidgetManager.getInstance(ctx).requestPinAppWidget(ComponentName(ctx, cls), null, null))
    } catch (e: Exception) { promise.resolve(false) }
  }
}

class HeyWidgetPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = listOf(HeyWidgetModule(reactContext))
  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
