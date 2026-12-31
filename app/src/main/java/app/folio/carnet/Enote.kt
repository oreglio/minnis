package app.folio.carnet

import android.content.Context
import android.graphics.Bitmap
import android.graphics.Rect
import android.util.Log

/**
 * Access by reflection to the Viwoods fast ink. Any error is kept for the settings, never fatal.
 */
class Enote private constructor(private val target: Any) {
    var error = ""
        private set

    private val setBitmap = method("setWritingJavaBitmap", Bitmap::class.java, INT, INT, INT)
    private val render = method("renderWriting", Rect::class.java)
    private val start = method("onWritingStart")
    private val end = method("onWritingEnd")
    private val enable = method("setWritingEnabled", Boolean::class.javaPrimitiveType!!)
    private val mode = method("setPictureMode", INT)
    private val delay = method("setRenderWritingDelayCount", INT)
    private val init = method("initWriting")
    private val appContext = method("setApplicationContext", Context::class.java)

    /** The maker's own component, not the stand-in of the test builds. */
    val fromSystem
        get() = target.javaClass.classLoader == Context::class.java.classLoader

    val usable
        get() = listOf(setBitmap, render, start, end, enable, init).all { it != null }

    private fun method(name: String, vararg types: Class<*>) =
        try {
            target.javaClass.getMethod(name, *types)
        } catch (e: Throwable) {
            fail(name, e)
            null
        }

    private fun fail(name: String, e: Throwable) {
        val c = e.cause ?: e
        error = "$name : ${c.javaClass.simpleName} ${c.message ?: ""}".trim()
        Log.w("Folio", error)
    }

    private fun call(m: java.lang.reflect.Method?, vararg args: Any): Boolean =
        try {
            if (m == null) false
            else {
                m.invoke(target, *args)
                true
            }
        } catch (e: Throwable) {
            fail(m!!.name, e)
            false
        }

    fun acquire(context: Context): Boolean {
        error = ""
        call(appContext, context.applicationContext)
        if (!call(init)) return false
        call(mode, FAST)
        call(delay, 0)
        return call(enable, true)
    }

    fun release() {
        call(enable, false)
        call(mode, READING)
    }

    fun picture(m: Int) = call(mode, m)

    fun begin(b: Bitmap, x: Int, y: Int) = call(setBitmap, b, 0, x, y) && call(start)

    fun render(r: Rect) = call(render, r)

    fun finish() = call(end)

    companion object {
        const val FAST = 4
        const val READING = 3
        const val CLEAN = 17
        private val INT = Int::class.javaPrimitiveType!!

        fun find(): Enote? =
            try {
                Class.forName("android.os.enote.ENoteSetting")
                    .getMethod("getInstance")
                    .invoke(null)
                    ?.let { Enote(it) }
                    ?.takeIf { it.usable }
            } catch (e: Throwable) {
                null
            }
    }
}
