package app.folio.carnet

import android.Manifest
import android.content.ContentUris
import android.content.Context
import android.content.pm.PackageManager
import android.provider.CalendarContract.Attendees
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Instances
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import org.json.JSONArray
import org.json.JSONObject

/** Read only: the calendars Android already syncs. */
class Agenda(private val context: Context) {
    val allowed
        get() =
            context.checkSelfPermission(Manifest.permission.READ_CALENDAR) ==
                PackageManager.PERMISSION_GRANTED

    fun calendars(): JSONArray {
        val out = JSONArray()
        if (!allowed) return out
        context.contentResolver
            .query(
                Calendars.CONTENT_URI,
                arrayOf(Calendars._ID, Calendars.CALENDAR_DISPLAY_NAME, Calendars.ACCOUNT_NAME),
                null,
                null,
                Calendars.ACCOUNT_NAME,
            )
            ?.use { c ->
                while (c.moveToNext()) out.put(
                    JSONObject()
                        .put("id", c.getString(0))
                        .put("name", c.getString(1) ?: "Agenda")
                        .put("account", c.getString(2) ?: "")
                )
            }
        return out
    }

    /**
     * Timed events, from today to `days` days ahead. null: could not be read, not to be mistaken
     * for "none".
     */
    fun events(ids: JSONArray, days: Int): JSONArray? {
        if (!allowed) return null
        val out = JSONArray()
        val wanted = (0 until ids.length()).map { ids.getString(it) }.toSet()
        if (wanted.isEmpty()) return out
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now(zone)
        val uri = Instances.CONTENT_URI.buildUpon()
        ContentUris.appendId(uri, today.atStartOfDay(zone).toInstant().toEpochMilli())
        ContentUris.appendId(
            uri,
            today.plusDays(days + 1L).atStartOfDay(zone).toInstant().toEpochMilli() - 1,
        )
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
            )
        val c =
            context.contentResolver.query(
                uri.build(),
                cols,
                "${Instances.ALL_DAY}=0",
                null,
                Instances.BEGIN,
            ) ?: return null
        c.use {
            while (c.moveToNext()) {
                if (c.getString(3) !in wanted) continue
                if (!c.isNull(8) && c.getInt(8) == Attendees.ATTENDEE_STATUS_DECLINED) continue
                if (!c.isNull(9) && c.getInt(9) == Instances.STATUS_CANCELED) continue
                val at = Instant.ofEpochMilli(c.getLong(1)).atZone(zone)
                if (at.toLocalDate() < today) continue
                // A repeated event is known by its original date, even if this one was moved
                val key =
                    when {
                        !c.isNull(6) && !c.isNull(7) ->
                            c.getString(6) +
                                "/" +
                                Instant.ofEpochMilli(c.getLong(7)).atZone(zone).toLocalDate()
                        !c.isNull(4) || !c.isNull(5) -> c.getString(0) + "/" + at.toLocalDate()
                        else -> c.getString(0)
                    }
                out.put(
                    JSONObject()
                        .put("k", key)
                        .put("c", c.getString(3))
                        .put("d", at.toLocalDate().toString())
                        .put("h", "%02d:%02d".format(at.hour, at.minute))
                        .put("t", (c.getString(2) ?: "").trim().take(80))
                )
            }
        }
        return out
    }
}
