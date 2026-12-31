package app.folio.carnet

import android.content.SharedPreferences
import android.os.Build

/**
 * Above Android 13, a Viwoods system may keep the fast ink for its own apps. Its library then stops
 * the whole app, and no catch can help: we ask first, and an attempt that killed the app is not made
 * again.
 */
class InkGuard(
    private val prefs: SharedPreferences,
    private val fromSystem: Boolean,
    private val sdk: Int = Build.VERSION.SDK_INT,
    private val serviceOpen: () -> Boolean = ::inkServiceOpen,
) {
    /** Why the fast ink must not be started, or an empty string. */
    var closed = ""
        private set

    private val watched
        get() = fromSystem && sdk > Build.VERSION_CODES.TIRAMISU

    fun start(acquire: () -> Boolean): Boolean {
        closed = ""
        if (!watched) return acquire()
        if (prefs.getBoolean(TRYING, false)) closed = "elle a arrêté Minnis au dernier essai"
        else if (!serviceOpen()) closed = "ce système la réserve à ses applis"
        if (closed.isNotEmpty()) return false
        // On disk before the call: after it, there may be no app left to write anything. Without this
        // mark, a crash would come back at every start
        if (!prefs.edit().putBoolean(TRYING, true).commit()) {
            closed = "la tablette est pleine"
            return false
        }
        val ready = acquire()
        prefs.edit().putBoolean(TRYING, false).commit()
        return ready
    }

    /** Asked for by hand in the settings: one more try. */
    fun retry() {
        prefs.edit().remove(TRYING).commit()
    }

    companion object {
        const val TRYING = "fastTrying"
    }
}

private fun inkServiceOpen(): Boolean =
    try {
        Class.forName("android.os.ServiceManager")
            .getMethod("checkService", String::class.java)
            .invoke(null, "EinkMessageHandler") != null
    } catch (e: Throwable) {
        false
    }
