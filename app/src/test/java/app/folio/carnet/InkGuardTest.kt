package app.folio.carnet

import android.content.SharedPreferences
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class InkGuardTest {
    /** What is on disk; apply() is refused, it could be lost with the app. */
    private open class Disk : SharedPreferences, SharedPreferences.Editor {
        val saved = mutableMapOf<String, Any?>()
        private val waiting = mutableMapOf<String, Any?>()

        override fun getBoolean(k: String, d: Boolean) = saved[k] as Boolean? ?: d

        override fun edit() = this

        override fun putBoolean(k: String, v: Boolean) = also { waiting[k] = v }

        override fun remove(k: String) = also { waiting[k] = null }

        override fun commit() = true.also { saved.putAll(waiting); waiting.clear() }

        override fun apply() = error("too late")

        override fun contains(k: String) = k in saved

        override fun getAll() = saved

        override fun getInt(k: String, d: Int) = d

        override fun getLong(k: String, d: Long) = d

        override fun getFloat(k: String, d: Float) = d

        override fun getString(k: String, d: String?) = d

        override fun getStringSet(k: String, d: MutableSet<String>?) = d

        override fun registerOnSharedPreferenceChangeListener(
            l: SharedPreferences.OnSharedPreferenceChangeListener?
        ) = Unit

        override fun unregisterOnSharedPreferenceChangeListener(
            l: SharedPreferences.OnSharedPreferenceChangeListener?
        ) = Unit

        override fun clear() = this

        override fun putInt(k: String, v: Int) = this

        override fun putLong(k: String, v: Long) = this

        override fun putFloat(k: String, v: Float) = this

        override fun putString(k: String, v: String?) = this

        override fun putStringSet(k: String, v: MutableSet<String>?) = this
    }

    private class Killed : Throwable()

    @Test
    fun android13IsLeftAlone() {
        val disk = Disk()
        assertTrue(InkGuard(disk, true, 33) { error("not asked") }.start { true })
        assertTrue(disk.saved.isEmpty())
    }

    @Test
    fun closedServiceIsNeverStarted() {
        val guard = InkGuard(Disk(), true, 36) { false }
        assertFalse(guard.start { error("would stop the app") })
        assertTrue(guard.closed.isNotEmpty())
    }

    @Test
    fun openServiceWorksAsBefore() {
        val disk = Disk()
        repeat(2) { assertTrue(InkGuard(disk, true, 36) { true }.start { true }) }
        assertEquals(false, disk.saved[InkGuard.TRYING])
    }

    @Test
    fun anAttemptThatKilledTheAppIsNotMadeAgain() {
        val disk = Disk()
        try {
            InkGuard(disk, true, 36) { true }.start { throw Killed() }
        } catch (e: Killed) {}
        val next = InkGuard(disk, true, 36) { true }
        assertFalse(next.start { error("would stop the app again") })
        next.retry()
        assertTrue(next.start { true })
        assertEquals("", next.closed)
    }

    @Test
    fun withoutAWrittenMarkNothingIsTried() {
        val full = object : Disk() { override fun commit() = false }
        val guard = InkGuard(full, true, 36) { true }
        assertFalse(guard.start { error("could stop the app at every start") })
        assertTrue(guard.closed.isNotEmpty())
    }

    @Test
    fun theStandInOfTestBuildsIsLeftAlone() {
        assertTrue(InkGuard(Disk(), false, 36) { false }.start { true })
    }
}
