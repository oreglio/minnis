package app.folio.carnet

import android.content.SharedPreferences
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Rect
import android.graphics.RectF
import android.os.Handler
import android.os.Looper
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.PixelCopy
import android.view.Window
import android.webkit.WebView
import kotlin.math.max
import kotlin.math.min
import org.json.JSONArray

/**
 * Ink shown while the stroke is being drawn. The page stays the only source: it receives the same
 * points, draws them as they arrive and saves them when the pen lifts, then this layer clears.
 */
class FastInk(private val web: WebView, private val window: Window, prefs: SharedPreferences) {
    private class Zone(val area: RectF, val clip: RectF, val holes: List<RectF>, val width: Float)

    private companion object {
        const val SIDE =
            MotionEvent.BUTTON_SECONDARY or
                MotionEvent.BUTTON_TERTIARY or
                MotionEvent.BUTTON_STYLUS_PRIMARY or
                MotionEvent.BUTTON_STYLUS_SECONDARY
    }

    private val main = Handler(Looper.getMainLooper())
    private val enote = Enote.find()
    private val guard = InkGuard(prefs, enote?.fromSystem == true)
    private var ready = false
    private var zones = emptyList<Zone>()
    private var screen: Bitmap? = null
    private var spare: Bitmap? = null
    private var canvas: Canvas? = null
    private var strokes = 0
    private var copying = false
    private var copyAgain = false
    // The copy still shows what was just erased: drawing on it would bring it back around the new
    // stroke
    private var stale = false
    private var wipes = 0
    // A copy refused because a stroke had started: to do again once the page is displayed
    private var missed = false
    private var showing = false
    private val origin = IntArray(2)
    private var lastX = 0f
    private var lastY = 0f
    private val paint =
        Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = 0xFF1F1F1F.toInt()
            style = Paint.Style.STROKE
            strokeCap = Paint.Cap.ROUND
            strokeJoin = Paint.Join.ROUND
        }

    private var drawing = false

    var wanted = true
        set(v) {
            field = v
            if (v) resume() else pause()
        }

    val status: String
        get() =
            when {
                enote == null -> "Encre rapide absente sur cet appareil"
                !wanted -> "Encre rapide désactivée"
                guard.closed.isNotEmpty() -> "Encre rapide indisponible (${guard.closed})"
                !ready -> "Encre rapide indisponible (${enote.error})"
                enote.error.isNotEmpty() -> "Encre rapide active, avec une erreur (${enote.error})"
                else -> "Encre rapide active, $strokes trait${if (strokes > 1) "s" else ""}"
            }

    fun resume() {
        if (wanted && enote != null && !ready) {
            ready = guard.start { enote.acquire(web.context) }
            capture()
        }
    }

    /** The person asks for it again: an attempt that failed before does not count any more. */
    fun retry() {
        guard.retry()
        wanted = true
    }

    fun pause() {
        cancel()
        side = false
        key = false
        rubbing = false
        if (ready) enote?.release()
        ready = false
    }

    /** Cleans the marks left by electronic ink. */
    fun refresh() {
        val e = enote ?: return
        e.picture(Enote.CLEAN)
        web.invalidate()
        main.postDelayed({ e.picture(if (ready) Enote.FAST else Enote.READING) }, 600)
    }

    fun setZones(json: String) {
        fun rect(a: JSONArray) =
            RectF(
                a.getDouble(0).toFloat(),
                a.getDouble(1).toFloat(),
                a.getDouble(2).toFloat(),
                a.getDouble(3).toFloat(),
            )
        val a = JSONArray(json)
        zones =
            List(a.length()) { i ->
                val z = a.getJSONObject(i)
                val h = z.getJSONArray("h")
                Zone(
                    rect(z.getJSONArray("r")),
                    rect(z.getJSONArray("c")),
                    List(h.length()) { rect(h.getJSONArray(it)) },
                    z.getDouble("w").toFloat(),
                )
            }
    }

    // Pen button: depending on the system, a button state, an "eraser" tool or a key
    private var side = false
    private var key = false
    private var seen = ""
    private var rubbing = false
    /**
     * Read by the page on touch: set when the pen lands, a stroke does not change tool on the way.
     */
    @Volatile
    var erasing = false
        private set

    val pen: String
        get() =
            if (seen.isEmpty()) "Bouton du stylet pas encore vu" else "Bouton du stylet vu ($seen)"

    /** On touch or hover. */
    fun stylus(e: MotionEvent) {
        val t = e.getToolType(0)
        if (t != MotionEvent.TOOL_TYPE_STYLUS && t != MotionEvent.TOOL_TYPE_ERASER) return
        side = e.buttonState and SIDE != 0
        rubbing = side || key || t == MotionEvent.TOOL_TYPE_ERASER
        if (side || t == MotionEvent.TOOL_TYPE_ERASER) seen = "outil $t, boutons ${e.buttonState}"
    }

    /** True if the key comes from the pen. */
    fun key(e: KeyEvent): Boolean {
        if (
            e.keyCode !in
                KeyEvent.KEYCODE_STYLUS_BUTTON_PRIMARY..KeyEvent.KEYCODE_STYLUS_BUTTON_TAIL
        )
            return false
        key = e.action == KeyEvent.ACTION_DOWN
        rubbing = key || side
        seen = "touche ${e.keyCode}"
        return true
    }

    /**
     * The WebView keeps gestures made with the button held to itself: the page receives the same
     * gesture, without the button.
     */
    fun plain(e: MotionEvent): MotionEvent? {
        if (e.buttonState and SIDE == 0 && e.getToolType(0) != MotionEvent.TOOL_TYPE_ERASER)
            return null
        val n = e.pointerCount
        val props =
            Array(n) { i ->
                MotionEvent.PointerProperties().also {
                    e.getPointerProperties(i, it)
                    if (it.toolType == MotionEvent.TOOL_TYPE_ERASER)
                        it.toolType = MotionEvent.TOOL_TYPE_STYLUS
                }
            }
        fun at(h: Int) =
            Array(n) { i ->
                MotionEvent.PointerCoords().also {
                    if (h < 0) e.getPointerCoords(i, it) else e.getHistoricalPointerCoords(i, h, it)
                }
            }
        val old = e.historySize
        val c =
            MotionEvent.obtain(
                e.downTime,
                if (old > 0) e.getHistoricalEventTime(0) else e.eventTime,
                e.action,
                n,
                props,
                at(if (old > 0) 0 else -1),
                e.metaState,
                0,
                e.xPrecision,
                e.yPrecision,
                e.deviceId,
                e.edgeFlags,
                e.source,
                e.flags,
            )
        for (h in 1 until old) c.addBatch(e.getHistoricalEventTime(h), at(h), e.metaState)
        if (old > 0) c.addBatch(e.eventTime, at(-1), e.metaState)
        return c
    }

    fun touch(e: MotionEvent) {
        stylus(e)
        if (e.actionMasked == MotionEvent.ACTION_DOWN) {
            erasing = rubbing && e.getToolType(0) != MotionEvent.TOOL_TYPE_FINGER
            // Short strokes need prompt delivery even when fast ink is off or still copying.
            if (e.getToolType(0) == MotionEvent.TOOL_TYPE_STYLUS) web.requestUnbufferedDispatch(e)
        }
        // At the start and end of the gesture: a copy started in between does not count
        if (
            erasing &&
                (e.actionMasked == MotionEvent.ACTION_DOWN ||
                    e.actionMasked == MotionEvent.ACTION_UP ||
                    e.actionMasked == MotionEvent.ACTION_CANCEL)
        ) {
            stale = true
            wipes++
            // Eraser passed over nothing: the page draws nothing again, we still redo the copy
            if (e.actionMasked != MotionEvent.ACTION_DOWN)
                main.postDelayed({ if (stale && !drawing) painted(true) }, 300)
        }
        when (e.actionMasked) {
            MotionEvent.ACTION_DOWN -> down(e)
            MotionEvent.ACTION_MOVE -> if (drawing) move(e)
            MotionEvent.ACTION_UP ->
                if (drawing) {
                    // The release position may already be above the page.
                    move(e, includeCurrent = false)
                    drawing = false
                    main.postDelayed(hide, 700)
                }
            MotionEvent.ACTION_CANCEL,
            MotionEvent.ACTION_POINTER_DOWN -> if (drawing) cancel()
        }
    }

    private fun down(e: MotionEvent) {
        val b = screen
        if (
            !ready ||
                b == null ||
                stale ||
                e.getToolType(0) != MotionEvent.TOOL_TYPE_STYLUS ||
                e.pressure <= 0f ||
                erasing
        )
            return
        web.getLocationOnScreen(origin)
        val x = e.rawX - origin[0]
        val y = e.rawY - origin[1]
        val z =
            zones.lastOrNull { it.area.contains(x, y) && it.holes.none { h -> h.contains(x, y) } }
                ?: return
        main.removeCallbacks(hide)
        if (enote?.begin(b, origin[0], origin[1]) != true) return
        canvas = Canvas(b).apply { clipRect(z.clip) }
        paint.strokeWidth = z.width
        drawing = true
        showing = true
        strokes++
        lastX = x
        lastY = y
        segment(x + .1f, y, null)?.let { push(it) }
    }

    private fun segment(x: Float, y: Float, d: RectF?): RectF? {
        canvas?.drawLine(lastX, lastY, x, y, paint)
        val r = d ?: RectF(x, y, x, y)
        r.set(
            min(r.left, min(x, lastX)),
            min(r.top, min(y, lastY)),
            max(r.right, max(x, lastX)),
            max(r.bottom, max(y, lastY)),
        )
        lastX = x
        lastY = y
        return r
    }

    private fun move(e: MotionEvent, includeCurrent: Boolean = true) {
        // The coordinates of the activity and of the page only differ by a constant offset during
        // the event
        val dx = e.rawX - origin[0] - e.x
        val dy = e.rawY - origin[1] - e.y
        var d: RectF? = null
        for (i in 0 until e.historySize) {
            if (e.getHistoricalPressure(i) > 0f)
                d = segment(e.getHistoricalX(i) + dx, e.getHistoricalY(i) + dy, d)
        }
        if (includeCurrent && e.pressure > 0f) d = segment(e.x + dx, e.y + dy, d)
        d?.let { push(it) }
    }

    private fun push(r: RectF) {
        val p = paint.strokeWidth + 2
        enote?.render(
            Rect(
                (r.left - p).toInt() + origin[0],
                (r.top - p).toInt() + origin[1],
                (r.right + p).toInt() + 1 + origin[0],
                (r.bottom + p).toInt() + 1 + origin[1],
            )
        )
    }

    private val hide = Runnable {
        if (!drawing && showing) {
            showing = false
            enote?.finish()
        }
    }

    /** Long press or cancelled gesture: the start of the stroke disappears. */
    fun cancel() {
        drawing = false
        main.removeCallbacks(hide)
        hide.run()
        capture()
    }

    /** The page changed. Wait until it is really displayed before clearing or copying again. */
    fun painted(changed: Boolean) {
        web.postVisualStateCallback(
            0,
            object : WebView.VisualStateCallback() {
                override fun onComplete(id: Long) {
                    main.postDelayed(
                        {
                            if (!drawing) {
                                main.removeCallbacks(hide)
                                hide.run()
                            }
                            if (changed || stale || missed) capture()
                        },
                        50,
                    )
                }
            },
        )
    }

    private fun capture() {
        if (!ready || web.width == 0) return
        if (copying) {
            copyAgain = true
            return
        }
        val b =
            spare?.takeIf { it.width == web.width && it.height == web.height }
                ?: Bitmap.createBitmap(web.width, web.height, Bitmap.Config.ARGB_8888)
        val at = IntArray(2)
        web.getLocationInWindow(at)
        val before = strokes
        val wiped = wipes
        copying = true
        try {
            PixelCopy.request(
                window,
                Rect(at[0], at[1], at[0] + web.width, at[1] + web.height),
                b,
                { r ->
                    copying = false
                    // A stroke started meanwhile is not in this copy: it will be done again
                    if (r == PixelCopy.SUCCESS && !drawing && before == strokes && wiped == wipes) {
                        spare = screen
                        screen = b
                        stale = false
                        missed = false
                    } else {
                        spare = b
                        missed = true
                    }
                    if (copyAgain) {
                        copyAgain = false
                        capture()
                    }
                },
                main,
            )
        } catch (e: IllegalArgumentException) {
            copying = false
        }
    }
}
