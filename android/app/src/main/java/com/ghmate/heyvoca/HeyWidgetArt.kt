package com.ghmate.heyvoca

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.DashPathEffect
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import java.util.Calendar
import kotlin.math.max
import kotlin.math.min

/** 위젯 하루치 내용 — cells: S 학습 · P 보호권 · T 오늘 아직 · F 앞날 */
class DayPlan(val n: Int = 0, val lit: Boolean = false, val cells: String = "TFFFFFF", val today: Int = 0, val special: String = "")

/** 장면 — edge 테두리·아래 두께, ink 학습 전 숫자의 테두리, sky 학습 전 숫자의 속 */
private class Mood(val bg: Int, val hey: Int, val edge: Int, val ink: Int, val sky: Int) {
  constructor(bg: Int, hey: Int, edge: Long, ink: Long, sky: Long) : this(bg, hey, solid(edge), solid(ink), solid(sky))
  fun tint(edge: Int, ink: Int, sky: Int) = Mood(bg, hey, edge, ink, sky)
  companion object { private fun solid(c: Long) = (0xFF000000 or c).toInt() }
}

/**
 * 위젯 한 장을 그림으로 그린다. 위젯 화면(RemoteViews)은 테두리 글자·점선 불꽃을 그릴 수 없어 통째로 그려 넣는다.
 * 배치·색은 iOS HeyWidget.swift 와 같다. 기준 크기는 작은 158×158, 중간 338×158.
 */
object HeyWidgetArt {
  private val moods = mapOf(
    "morning" to Mood(R.drawable.w_bg_morning, R.drawable.w_hey_morning, 0xE6C9A8L, 0xB0744AL, 0xFDE5D6L),
    "noon" to Mood(R.drawable.w_bg_noon, R.drawable.w_hey_noon, 0x84C8BCL, 0x3F9586L, 0xC2F2EDL),
    "evening" to Mood(R.drawable.w_bg_evening, R.drawable.w_hey_evening, 0xE2959CL, 0xC2616EL, 0xFAC9D3L),
    "night" to Mood(R.drawable.w_bg_night, R.drawable.w_hey_night, 0xA898DAL, 0x6F5BB8L, 0xC9BEF9L),
    "last" to Mood(R.drawable.w_bg_last, R.drawable.w_hey_last, 0xD9805CL, 0xA8432AL, 0xF7A797L),
    "done" to Mood(R.drawable.w_bg_done, R.drawable.w_hey_done, 0xE8B665L, 0xEE8A3CL, 0xFCE4A2L),
    "chill" to Mood(R.drawable.w_bg_chill, R.drawable.w_hey_chill, 0x84C8BCL, 0xEE8A3CL, 0xC3EFE9L),
    "sleep" to Mood(R.drawable.w_bg_sleep, R.drawable.w_hey_sleep, 0x8FA6DAL, 0xEE8A3CL, 0xAEC5F4L),
    "shield" to Mood(R.drawable.w_bg_shield, R.drawable.w_hey_shield, 0x9DBF82L, 0x5F8A4CL, 0xD5E7D7L),
    "restart" to Mood(R.drawable.w_bg_restart, R.drawable.w_hey_restart, 0xC3A9D6L, 0x9A6BA8L, 0xFBDCCBL),
    "gone" to Mood(R.drawable.w_bg_gone, R.drawable.w_hey_gone, 0xB9A8B2L, 0x85707DL, 0xDCCFD6L),
    "record" to Mood(R.drawable.w_bg_record, R.drawable.w_hey_record, 0xE9BE5EL, 0xEE8A3CL, 0xFCCCDBL),
  )

  fun moodKey(p: DayPlan, hour: Int): String = when {
    p.lit -> if (p.special.isNotEmpty()) p.special else if (hour < 11) "done" else if (hour < 21) "chill" else "sleep"
    // 보호권 장면은 밤 9시까지 — 그 뒤로는 오늘 남은 시간이 더 중요하다
    p.special.isNotEmpty() && !(p.special == "shield" && hour >= 21) -> p.special
    else -> if (hour < 11) "morning" else if (hour < 17) "noon" else if (hour < 21) "evening" else if (hour < 23) "night" else "last"
  }

  private const val ORANGE = 0xFFF5832F.toInt()
  private const val LIT_EDGE = 0xFFEE8A3C.toInt()
  private const val BROWN = 0xFF5B3A30.toInt()

  /** w·h 는 dp, px 는 1dp 의 픽셀 수, corner 는 이 기기 홈 화면이 위젯에 쓰는 모서리(dp) */
  fun draw(ctx: Context, p: DayPlan, wide: Boolean, w: Float, h: Float, px: Float, corner: Float, theme: HeyTheme? = null, now: Calendar = Calendar.getInstance()): Bitmap {
    val bmp = Bitmap.createBitmap((w * px).toInt().coerceAtLeast(1), (h * px).toInt().coerceAtLeast(1), Bitmap.Config.ARGB_8888)
    val c = Canvas(bmp); c.scale(px, px)
    val key = moodKey(p, now.get(Calendar.HOUR_OF_DAY))
    val m = (moods[key] ?: moods.getValue("noon")).let { b ->
      if (theme == null) b else b.tint(theme.mood(key, "edge") ?: b.edge, theme.mood(key, "ink") ?: b.ink, theme.mood(key, "sky") ?: b.sky)
    }
    val part = if (wide) "medium" else "small"
    val font = try { Typeface.createFromAsset(ctx.assets, "fonts/Jua-Regular.ttf") } catch (e: Exception) { Typeface.DEFAULT_BOLD }
    val low = h < 100f                                   // 예전 가로 2칸×세로 1칸 자리에 남아 있는 위젯
    val s = if (wide) min(w / 334f, h / 158f) else if (low) h / 74f else min(w / 158f, h / 158f)
    val lying = key == "evening" || key == "sleep"

    // 말랑 판 — 테두리 색 바탕 + 풍경 판
    val fill = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = m.edge }
    c.drawRoundRect(RectF(0f, 0f, w, h), corner, corner, fill)
    val depth = if (low) 5f else 7f * s
    val face = RectF(0f, 0f, w, h - depth)
    val clip = Path().apply { addRoundRect(face, corner, corner, Path.Direction.CW) }
    c.save(); c.clipPath(clip)
    val scene = theme?.image(if (wide || low) "bgm" else "bgs", key)
    if (scene != null) cover(c, scene, face) else background(ctx, c, m.bg, face, wide || low, key)
    // 헤이 — 오른쪽 아래
    val ha = if (low) HeyTheme.Adjust() else theme?.adjust(part, "hey") ?: HeyTheme.Adjust()
    val hh = if (low) h * 0.86f else if (wide) 128f * s else 111f * s
    if (ha.s > 0f) picture(ctx, m.hey, theme?.image("hey", key)) { b ->
      val r = b.width.toFloat() / b.height
      val bw = (if (lying && !low) (if (wide) 122f else 136f) * s else if (lying) h * 0.98f else hh * r) * ha.s
      val bh = bw / r
      val right = w - (if (wide) 8f else 5f) * s + ha.x * s
      val bottom = face.bottom - (if (lying) 4f else 1f) * s + ha.y * s
      c.drawBitmap(b, null, RectF(right - bw, bottom - bh, right, bottom), smooth)
    }
    if (!low) theme?.image(if (wide) "overm" else "overs", key)?.let { cover(c, it, face) } // 시즌 장식
    c.restore()
    val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 2f * (if (low) 1f else s); color = m.edge }
    val half = line.strokeWidth / 2
    c.drawRoundRect(RectF(half, half, w - half, face.bottom - half), corner - half, corner - half, line)

    if (wide) {
      // 숫자와 7일 판을 한 덩어리로 세로 가운데
      val size = 38f * s; val panelH = 56f * s; val gap = 9f * s
      val top = (face.bottom - size - gap - panelH) / 2
      val a = theme?.adjust(part, "count") ?: HeyTheme.Adjust(); val b = theme?.adjust(part, "week") ?: HeyTheme.Adjust()
      if (a.s > 0f) count(ctx, c, p, m, font, (14f + a.x) * s, top + size / 2 + a.y * s, size * a.s, false, theme)
      if (b.s > 0f) week(ctx, c, p, font, (13f + b.x) * s, top + size + gap + b.y * s, s * b.s, panelH * b.s, now, theme)
    } else if (low) {
      // 헤이를 뺀 남은 폭에 불꽃과 숫자가 들어가게 줄인다
      val size = min(24f * s, (w - h * 0.92f - 16f) / (2f + p.n.toString().length * 0.62f))
      count(ctx, c, p, m, font, 12f, face.centerY(), size, true, theme)
    }
    else {
      val a = theme?.adjust(part, "count") ?: HeyTheme.Adjust()
      if (a.s > 0f) count(ctx, c, p, m, font, (12f + a.x) * s, (25f + a.y) * s, (if (p.n >= 1000) 23f else 27f) * s * a.s, true, theme)
    }
    return bmp
  }

  private val smooth = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)

  /** 판을 가득 채운다 — 넘치면 아래(땅)를 남긴다 */
  private fun cover(c: Canvas, b: Bitmap, r: RectF) {
    val k = max(r.width() / b.width, r.height() / b.height); val bw = b.width * k; val bh = b.height * k
    val x = r.centerX() - bw / 2
    c.drawBitmap(b, null, RectF(x, r.bottom - bh, x + bw, r.bottom), smooth); b.recycle()
  }

  /** own — 시즌 그림. 없으면 앱에 든 그림(id) */
  private inline fun picture(ctx: Context, id: Int, own: Bitmap? = null, use: (Bitmap) -> Unit) {
    val b = own ?: BitmapFactory.decodeResource(ctx.resources, id, BitmapFactory.Options().apply { inScaled = false }) ?: return
    use(b); b.recycle()
  }

  private fun background(ctx: Context, c: Canvas, id: Int, r: RectF, cover: Boolean, key: String) = picture(ctx, id) { b ->
    // 작은 위젯은 높이 116% 로 오른쪽 아래를, 가로로 긴 위젯은 가득 채워 땅 쪽을 보여 준다
    val ih = if (cover) max(r.height(), r.width() * b.height / b.width) else max(r.height() * 1.16f, r.width() * b.height / b.width)
    val iw = ih * b.width / b.height
    val fx = if (cover) 0.5f else if (key == "last") 0.72f else 1f
    val x = (r.width() - iw) * fx; val y = (r.height() - ih) * (if (cover) 0.78f else 1f)
    c.save()
    if (!cover && key == "restart") c.scale(-1f, 1f, r.centerX(), 0f)
    c.drawBitmap(b, null, RectF(x, y, x + iw, y + ih), smooth)
    c.restore()
  }

  /** 'N일' — cy 는 글자의 세로 가운데 */
  private fun count(ctx: Context, c: Canvas, p: DayPlan, m: Mood, font: Typeface, left: Float, cy: Float, size: Float, flame: Boolean, theme: HeyTheme?) {
    var x = left
    if (flame) {
      val off = if (p.lit) null else theme?.image("flame_off")
      if (p.lit || off != null) picture(ctx, R.drawable.w_flame, off ?: theme?.image("flame")) { b ->
        val fh = size * 1.06f; val fw = fh * b.width / b.height
        c.drawBitmap(b, null, RectF(x, cy - fh / 2, x + fw, cy + fh / 2), smooth); x += fw + size * 0.19f
      } else {
        val fh = size * 1.08f; val fw = fh * 24 / 30
        val body = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = m.sky }
        val edge = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeJoin = Paint.Join.ROUND; color = m.ink; strokeWidth = size * 0.09f }
        flameAt(x, cy - fh / 2, fh / 30).let { c.drawPath(it, body); c.drawPath(it, edge) }
        edge.strokeWidth = size * 0.06f
        c.drawPath(flameCore(x, cy - fh / 2, fh / 30), edge)
        x += fw + size * 0.24f
      }
    }
    val t = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = font; textSize = size; letterSpacing = 0.03f }
    val fm = t.fontMetrics; val base = cy - (fm.ascent + fm.descent) / 2
    val text = "${p.n}일"
    t.style = Paint.Style.STROKE; t.strokeWidth = size * 0.2f; t.strokeJoin = Paint.Join.ROUND; t.color = if (p.lit) theme?.color("lit", "edge") ?: LIT_EDGE else m.ink
    c.drawText(text, x, base, t)
    t.style = Paint.Style.FILL; t.color = if (p.lit) theme?.color("lit", "fill") ?: 0xFFFFFFFF.toInt() else m.sky
    c.drawText(text, x, base, t)
  }

  private fun week(ctx: Context, c: Canvas, p: DayPlan, font: Typeface, left: Float, top: Float, s: Float, panelH: Float, now: Calendar, theme: HeyTheme?) {
    val accent = theme?.color("week", "accent") ?: ORANGE
    val word = theme?.color("week", "text") ?: ((BROWN and 0xFFFFFF) or (0xB3 shl 24))
    val flat = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = theme?.color("week", "bg") ?: 0xE6FFFDF8.toInt() }
    c.drawRoundRect(RectF(left, top, left + 186f * s, top + panelH), 14f * s, 14f * s, flat)
    val t = Paint(Paint.ANTI_ALIAS_FLAG).apply { typeface = font; textSize = 12f * s; textAlign = Paint.Align.CENTER }
    val base = -(t.fontMetrics.ascent + t.fontMetrics.descent) / 2
    for (i in 0..6) {
      val cx = left + (6f + 12f + i * 25f) * s; val dy = top + 13.5f * s
      val today = i == p.today
      val d = (now.clone() as Calendar).apply { add(Calendar.DAY_OF_YEAR, i - p.today) }
      if (today) { flat.color = accent; c.drawCircle(cx, dy, 8.5f * s, flat) }
      t.color = if (today) 0xFFFFFFFF.toInt() else word
      c.drawText("일월화수목금토"[d.get(Calendar.DAY_OF_WEEK) - 1].toString(), cx, dy + base, t)
      val y = top + 25f * s; val cell = 25f * s
      val state = p.cells[i]
      val img = if (state == 'S') R.drawable.w_flame else if (state == 'P') R.drawable.w_shield else if (i == 6) R.drawable.w_gift else 0
      if (img != 0) picture(ctx, img, theme?.image(if (state == 'S') "flame" else if (state == 'P') "shield" else "gift")) { b ->
        val k = min(23f * s / b.width, cell / b.height); val bw = b.width * k; val bh = b.height * k
        c.drawBitmap(b, null, RectF(cx - bw / 2, y + (cell - bh) / 2, cx + bw / 2, y + (cell + bh) / 2), smooth)
      } else {
        val u = 23f * s / 30f; val path = flameAt(cx - 12 * u, y + s, u)
        flat.color = if (today) 0xFFFFFFFF.toInt() else 0x8CFFFFFF.toInt(); c.drawPath(path, flat)
        c.drawPath(path, Paint(Paint.ANTI_ALIAS_FLAG).apply {
          style = Paint.Style.STROKE; strokeWidth = 2f * s; strokeJoin = Paint.Join.ROUND
          color = if (today) accent else theme?.color("week", "empty") ?: 0x99B79A86.toInt()
          if (today) pathEffect = DashPathEffect(floatArrayOf(3.3f * s, 2.5f * s), 0f)
        })
      }
    }
  }

  /** 24×30 칸에 그린 불꽃(별 없음). u 는 한 칸의 크기 */
  private fun flameAt(x: Float, y: Float, u: Float) = Path().apply {
    moveTo(x + 13 * u, y + u)
    cubicTo(x + 14 * u, y + 6 * u, x + 22 * u, y + 9 * u, x + 22 * u, y + 18 * u)
    arcTo(RectF(x + 2 * u, y + 8 * u, x + 22 * u, y + 28 * u), 0f, 180f)
    cubicTo(x + 2 * u, y + 13 * u, x + 4 * u, y + 11 * u, x + 5 * u, y + 8 * u)
    cubicTo(x + 6 * u, y + 9 * u, x + 7 * u, y + 10 * u, x + 7 * u, y + 12 * u)
    cubicTo(x + 10 * u, y + 10 * u, x + 12 * u, y + 6 * u, x + 13 * u, y + u)
    close()
  }

  private fun flameCore(x: Float, y: Float, u: Float) = Path().apply {
    moveTo(x + 12 * u, y + 14 * u)
    cubicTo(x + 10 * u, y + 17 * u, x + 8 * u, y + 18 * u, x + 8 * u, y + 21 * u)
    arcTo(RectF(x + 8 * u, y + 17 * u, x + 16 * u, y + 25 * u), 180f, -180f)
    cubicTo(x + 16 * u, y + 18 * u, x + 13 * u, y + 17 * u, x + 12 * u, y + 14 * u)
    close()
  }
}
