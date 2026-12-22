package com.ghmate.heyvoca

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BlurMaskFilter
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.RectF
import android.util.LruCache
import android.view.View
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import kotlin.math.max
import kotlin.math.min

/** CSS box-shadow 와 같은 번진 그림자 — 작은 비트맵에 한 번 그려 두고 늘려 쓴다(번진 그림이라 티가 안 난다). */
class HeyShadowView(ctx: Context) : View(ctx) {
  var color = 0; var blur = 0f; var pad = 0f; var radius = 0f
  private val paint = Paint(Paint.FILTER_BITMAP_FLAG)
  private val dst = RectF()

  override fun onDraw(c: Canvas) {
    if (width <= 0 || height <= 0) return
    val d = resources.displayMetrics.density
    val sigma = blur * d / 2
    val k = min(1f, 5f / max(1f, sigma))
    val w = max(1, (width * k).toInt()); val h = max(1, (height * k).toInt())
    val key = "$w,$h,$color,$blur,$pad,$radius"
    val bmp = cache.get(key) ?: Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888).also { b ->
      val p = pad * d * k
      val r = min(radius * d * k, min(w - 2 * p, h - 2 * p) / 2)
      val pt = Paint(Paint.ANTI_ALIAS_FLAG); pt.color = color
      // BlurMaskFilter 의 반지름 → 표준편차: sigma = 0.57735 * r + 0.5
      val br = (sigma * k - 0.5f) / 0.57735f
      if (br > 0.1f) pt.maskFilter = BlurMaskFilter(br, BlurMaskFilter.Blur.NORMAL)
      Canvas(b).drawRoundRect(RectF(p, p, w - p, h - p), max(0f, r), max(0f, r), pt)
      cache.put(key, b)
    }
    dst.set(0f, 0f, width.toFloat(), height.toFloat())
    c.drawBitmap(bmp, null, dst, paint)
  }

  companion object {
    private val cache = object : LruCache<String, Bitmap>(4 * 1024 * 1024) { override fun sizeOf(k: String, v: Bitmap) = v.byteCount }
  }
}

class HeyShadowManager : SimpleViewManager<HeyShadowView>() {
  override fun getName() = "HeyShadow"
  override fun createViewInstance(c: ThemedReactContext) = HeyShadowView(c)
  @ReactProp(name = "color", customType = "Color") fun color(v: HeyShadowView, x: Int?) { v.color = x ?: 0; v.invalidate() }
  @ReactProp(name = "blur") fun blur(v: HeyShadowView, x: Float) { v.blur = x; v.invalidate() }
  @ReactProp(name = "pad") fun pad(v: HeyShadowView, x: Float) { v.pad = x; v.invalidate() }
  @ReactProp(name = "radius") fun radius(v: HeyShadowView, x: Float) { v.radius = x; v.invalidate() }
}
