package com.ghmate.heyvoca

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.widget.RemoteViews
import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.module.annotations.ReactModule
import com.facebook.react.uimanager.ViewManager
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

/**
 * 홈 화면 위젯. 웹이 { kind, data } 를 보내면(SharedPreferences 에 저장) 위젯을 다시 그린다.
 * kind 는 앞으로 늘릴 위젯 내용(연속 기록·취약 단어·최근 기록·데일리 챌린지·주간 기록…)을 가른다 — 지금은 'streak' 만 그린다.
 * 날짜가 바뀌었는데 아직 앱을 열지 않았으면 '오늘 학습 전'으로 보여 준다.
 */
object HeyWidgetStore {
  private const val PREFS = "hey_widget"
  private const val KEY = "payload"

  fun save(ctx: Context, json: String) {
    ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply()
  }

  fun load(ctx: Context): JSONObject =
    try { JSONObject(ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, "{}") ?: "{}") } catch (e: Exception) { JSONObject() }

  fun today(): String = SimpleDateFormat("yyyy-MM-dd", Locale.KOREA).format(Date())

  fun refreshAll(ctx: Context) {
    val mgr = AppWidgetManager.getInstance(ctx)
    val ids = mgr.getAppWidgetIds(ComponentName(ctx, HeyStreakWidget::class.java))
    HeyStreakWidget.render(ctx, mgr, ids)
  }
}

class HeyStreakWidget : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    render(context, appWidgetManager, appWidgetIds)
  }

  companion object {
    fun render(ctx: Context, mgr: AppWidgetManager, ids: IntArray) {
      if (ids.isEmpty()) return
      val p = HeyWidgetStore.load(ctx)
      val d = p.optJSONObject("data") ?: JSONObject()
      val sameDay = p.optString("date") == HeyWidgetStore.today()
      val days = d.optInt("days", 0)
      val lit = sameDay && d.optBoolean("studied_today", false)
      // 어제 기록까지만 있으면 오늘 학습 전 — 연속 일수는 그대로 두고 불꽃만 끈다
      val views = RemoteViews(ctx.packageName, R.layout.widget_streak)
      views.setTextViewText(R.id.widget_title, "${days}일 연속")
      // 홈 버튼과 같게 — 오늘 학습했으면 'n일 연속'만, 아직이면 아래에 안내 한 줄
      views.setTextViewText(R.id.widget_sub, if (days > 0) "오늘 불을 붙여요" else "첫 불을 붙여요")
      views.setViewVisibility(R.id.widget_sub, if (lit) android.view.View.GONE else android.view.View.VISIBLE)
      views.setImageViewResource(R.id.widget_flame, if (lit) R.drawable.widget_fireball else R.drawable.widget_fireball_off)
      val open = ctx.packageManager.getLaunchIntentForPackage(ctx.packageName) ?: Intent(ctx, MainActivity::class.java)
      open.flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP
      val pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
      views.setOnClickPendingIntent(R.id.widget_root, pi)
      for (id in ids) mgr.updateAppWidget(id, views)
    }
  }
}

@ReactModule(name = HeyWidgetModule.NAME)
class HeyWidgetModule(private val ctx: ReactApplicationContext) : ReactContextBaseJavaModule(ctx) {
  companion object { const val NAME = "HeyWidget" }
  override fun getName() = NAME

  /** json: { kind: 'streak', data: { days, studied_today } } — 저장 날짜를 붙여 둔다 */
  @ReactMethod
  fun update(json: String) {
    try {
      val o = JSONObject(json)
      o.put("date", HeyWidgetStore.today())
      HeyWidgetStore.save(ctx, o.toString())
      HeyWidgetStore.refreshAll(ctx)
    } catch (e: Exception) { /* 위젯 갱신 실패는 앱 사용을 막지 않는다 */ }
  }
}

class HeyWidgetPackage : ReactPackage {
  override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> = listOf(HeyWidgetModule(reactContext))
  override fun createViewManagers(reactContext: ReactApplicationContext): List<ViewManager<*, *>> = emptyList()
}
