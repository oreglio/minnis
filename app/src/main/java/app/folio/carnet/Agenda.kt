package app.folio.carnet

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.provider.CalendarContract.Attendees
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Instances
import android.util.Log
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.ZoneOffset
import java.util.Locale
import org.json.JSONArray
import org.json.JSONObject

/** Read the calendars Android already syncs. */
class Agenda(private val context: Context) {
    val removal = CalendarRemoval(context)
    val allowed
        get() =
            context.checkSelfPermission(Manifest.permission.READ_CALENDAR) ==
                PackageManager.PERMISSION_GRANTED

    fun calendars(): JSONArray? {
        if (!allowed) return null
        val basic = arrayOf(Calendars._ID, Calendars.CALENDAR_DISPLAY_NAME, Calendars.ACCOUNT_NAME)
        // Some providers reject optional columns rather than returning null for them.
        try {
            readCalendars(basic + Calendars.CALENDAR_ACCESS_LEVEL)?.let { return it }
        } catch (e: RuntimeException) {
            Log.w("Folio", "Calendar access levels unavailable; retrying without them", e)
        }
        return readCalendars(basic)
    }

    private fun readCalendars(columns: Array<String>): JSONArray? {
        val out = JSONArray()
        context.contentResolver
            .query(
                Calendars.CONTENT_URI,
                columns,
                null,
                null,
                Calendars.ACCOUNT_NAME,
            )
            ?.use { c ->
                val access = c.getColumnIndex(Calendars.CALENDAR_ACCESS_LEVEL)
                while (c.moveToNext()) out.put(
                    JSONObject()
                        .put("id", c.getString(0))
                        .put("name", c.getString(1) ?: "Agenda")
                        .put("account", c.getString(2) ?: "")
                        .put(
                            "access",
                            if (access < 0 || c.isNull(access)) null
                            else c.getString(access)?.toIntOrNull(),
                        )
                )
            } ?: return null
        return out
    }

    /**
     * Instances overlapping today through `days` days ahead. null: could not be read, not to be mistaken
     * for "none".
     */
    fun events(ids: JSONArray, days: Int): JSONArray? {
        removal.reset()
        if (!allowed) return null
        val out = JSONArray()
        val wanted = (0 until ids.length()).map { ids.getString(it) }.toSet()
        if (wanted.isEmpty()) return out
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now(zone)
        val uri = Instances.CONTENT_URI.buildUpon()
        // Android stores all-day dates at UTC midnight, timed events at real instants.
        fun LocalDate.start(z: ZoneId) = atStartOfDay(z).toInstant().toEpochMilli()
        val until = today.plusDays(days + 1L)
        ContentUris.appendId(uri, minOf(today.start(zone), today.start(ZoneOffset.UTC)))
        ContentUris.appendId(uri, maxOf(until.start(zone), until.start(ZoneOffset.UTC)) - 1)
        val cols =
            arrayOf(
                Instances.EVENT_ID,
                Instances.BEGIN,
                Instances.TITLE,
                Instances.CALENDAR_ID,
                Instances.RRULE,
                Instances.RDATE,
                Instances.ORIGINAL_ID,
                Instances.ORIGINAL_INSTANCE_TIME,
                Instances.SELF_ATTENDEE_STATUS,
                Instances.STATUS,
                Instances.ALL_DAY,
                Instances.END,
            )
        val c =
            context.contentResolver.query(
                uri.build(),
                cols,
                "${Instances.CALENDAR_ID} IN (${wanted.joinToString { "?" }})",
                wanted.toTypedArray(),
                Instances.BEGIN,
            ) ?: return null
        c.use {
            while (c.moveToNext()) {
                if (c.getString(3) !in wanted) continue
                if (!c.isNull(8) && c.getInt(8) == Attendees.ATTENDEE_STATUS_DECLINED) continue
                if (!c.isNull(9) && c.getInt(9) == Instances.STATUS_CANCELED) continue
                val allDay = c.getInt(10) != 0
                val eventZone = if (allDay) ZoneOffset.UTC else zone
                val begin = c.getLong(1)
                val at = Instant.ofEpochMilli(begin).atZone(eventZone)
                // END is exclusive. A meeting ending at midnight does not occupy the next day.
                val last =
                    Instant.ofEpochMilli(maxOf(begin, c.getLong(11) - 1))
                        .atZone(eventZone)
                        .toLocalDate()
                if (last < today || at.toLocalDate() >= until) continue
                // A repeated event is known by its original date, even if this one was moved
                val key =
                    when {
                        !c.isNull(6) && !c.isNull(7) ->
                            c.getString(6) +
                                "/" +
                                Instant.ofEpochMilli(c.getLong(7)).atZone(eventZone).toLocalDate()
                        !c.isNull(4) || !c.isNull(5) -> c.getString(0) + "/" + at.toLocalDate()
                        else -> c.getString(0)
                    }
                out.put(
                    JSONObject()
                        .put(
                            "link",
                            removal.register(
                                c.getLong(0),
                                c.getLong(3),
                                begin,
                                c.getLong(11),
                                allDay,
                                c.getString(2),
                                (4..7).any { !c.isNull(it) },
                            ),
                        )
                        .put("k", key)
                        .put("c", c.getString(3))
                        .put("d", at.toLocalDate().toString())
                        .put("last", last.toString())
                        .put("allDay", allDay)
                        .put(
                            "h",
                            if (allDay) ""
                            else String.format(Locale.ROOT, "%02d:%02d", at.hour, at.minute),
                        )
                        .put("t", (c.getString(2) ?: "").trim().take(80))
                )
            }
        }
        removal.bindSyncIds()
        return out
    }
}
