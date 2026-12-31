package app.folio.carnet

import android.Manifest
import android.content.ContentProviderOperation
import android.content.ContentUris
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.provider.CalendarContract
import android.provider.CalendarContract.Calendars
import android.provider.CalendarContract.Events
import android.util.Log
import java.util.UUID
import org.json.JSONObject

/** Tokens exist only for the latest live Instances query, never in a backup or sync payload. */
class CalendarRemoval(private val context: Context) {
    private data class Instance(
        val id: Long,
        val calendar: Long,
        val begin: Long,
        val end: Long,
        val allDay: Boolean,
        val title: String?,
        val sync: String?,
        val repeated: Boolean,
    )

    private data class Target(
        val event: Instance,
        val account: String,
        val type: String,
        val name: String,
        val access: Int,
        val mode: String,
    )

    private val links = mutableMapOf<String, Instance>()
    private var confirmed: Pair<String, Target>? = null
    private val resolver get() = context.contentResolver
    val writable
        get() = context.checkSelfPermission(Manifest.permission.WRITE_CALENDAR) ==
            PackageManager.PERMISSION_GRANTED

    fun reset() {
        links.clear()
        confirmed = null
    }

    fun register(
        id: Long, calendar: Long, begin: Long, end: Long, allDay: Boolean, title: String?,
        repeated: Boolean,
    ): String {
        val key = UUID.randomUUID().toString()
        links[key] = Instance(id, calendar, begin, end, allDay, title, null, repeated)
        return key
    }

    // Instances does not expose Events._SYNC_ID on all providers. Read in bounded batches,
    // and leave unverified rows view-only if the provider declines the extra projection.
    fun bindSyncIds() {
        val events = links.entries.filterNot { it.value.repeated }.associateBy { it.value.id }
        try {
            for (ids in events.keys.chunked(300)) {
                resolver.query(
                    Events.CONTENT_URI,
                    arrayOf(Events._ID, Events.CALENDAR_ID, Events._SYNC_ID),
                    "${Events._ID} IN (${ids.joinToString { "?" }})",
                    ids.map { it.toString() }.toTypedArray(),
                    null,
                )?.use { c ->
                    while (c.moveToNext()) {
                        val row = events[c.getLong(0)] ?: continue
                        if (row.value.calendar == c.getLong(1))
                            row.setValue(row.value.copy(sync = c.getString(2)))
                    }
                }
            }
        } catch (e: RuntimeException) {
            Log.w("Folio", "Calendar sync identifiers unavailable", e)
        }
    }

    private val recurrence =
        listOf(
            Events.RRULE, Events.RDATE, Events.EXRULE, Events.EXDATE, Events.ORIGINAL_ID,
            Events.ORIGINAL_SYNC_ID, Events.ORIGINAL_INSTANCE_TIME,
        )

    private fun resolve(key: String): Target? {
        if (context.checkSelfPermission(Manifest.permission.READ_CALENDAR) !=
            PackageManager.PERMISSION_GRANTED) return null
        val e = links[key] ?: return null
        val cols =
            arrayOf(
                Events.CALENDAR_ID, Events._SYNC_ID, Events.TITLE, Events.DTSTART, Events.DTEND,
                Events.ALL_DAY, Events.DELETED, Events.STATUS,
            ) + recurrence
        val recurring =
            resolver.query(ContentUris.withAppendedId(Events.CONTENT_URI, e.id), cols, null, null, null)
                ?.use { c ->
                    if (!c.moveToFirst() || c.count != 1 || c.getLong(0) != e.calendar ||
                        c.getString(2) != e.title || c.getInt(6) != 0 ||
                        c.getInt(7) == Events.STATUS_CANCELED ||
                        (e.sync != null && c.getString(1) != e.sync)
                    ) return null
                    val series = e.repeated || (8 until cols.size).any { !c.isNull(it) }
                    if (!series && (c.getLong(3) != e.begin || c.getLong(4) != e.end ||
                            (c.getInt(5) != 0) != e.allDay)) return null
                    series
                } ?: return null
        val fields =
            arrayOf(
                Calendars.ACCOUNT_NAME, Calendars.ACCOUNT_TYPE, Calendars.CALENDAR_DISPLAY_NAME,
                Calendars.CALENDAR_ACCESS_LEVEL,
            )
        return resolver.query(ContentUris.withAppendedId(Calendars.CONTENT_URI, e.calendar),
            fields, null, null, null)?.use { c ->
            if (!c.moveToFirst() || c.count != 1) return null
            val account = c.getString(0).orEmpty()
            val type = c.getString(1).orEmpty()
            val access = c.getInt(3)
            val mode = when {
                recurring -> "series"
                e.sync.isNullOrBlank() || account.isBlank() || type.isBlank() -> "view"
                access !in setOf(Calendars.CAL_ACCESS_EDITOR, Calendars.CAL_ACCESS_OWNER,
                    Calendars.CAL_ACCESS_ROOT) -> "view"
                else -> "delete"
            }
            Target(e, account, type, c.getString(2).orEmpty(), access, mode)
        }
    }

    fun prepare(key: String): String {
        confirmed = null
        val target = resolve(key) ?: return "null"
        confirmed = key to target
        return JSONObject()
            .put("name", target.name)
            .put("account", target.account)
            .put("mode", target.mode)
            .put("title", target.event.title.orEmpty())
            .toString()
    }

    fun view(key: String): Intent? {
        val target = resolve(key) ?: return null
        if (confirmed != (key to target)) return null
        val e = target.event
        return Intent(Intent.ACTION_VIEW, ContentUris.withAppendedId(Events.CONTENT_URI, e.id))
            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, e.begin)
            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, e.end)
    }

    fun delete(key: String): String {
        val expected = confirmed
        confirmed = null
        if (!writable) return "denied"
        try {
            val target = resolve(key) ?: return "stale"
            if (expected != (key to target) || target.mode != "delete") return "stale"
            val e = target.event
            // Check both identities in the provider transaction. Do not retry a failed batch
            // as a bare URI delete: some providers ignore selections on item URIs.
            val calendar =
                ContentProviderOperation.newAssertQuery(Calendars.CONTENT_URI)
                    .withSelection(
                        "_id=? AND account_name=? AND account_type=? AND calendar_access_level=?",
                        arrayOf(e.calendar.toString(), target.account, target.type, target.access.toString()),
                    )
                    .withExpectedCount(1)
                    .build()
            val titleCheck = if (e.title == null) "title IS NULL" else "title=?"
            val where =
                "_id=? AND calendar_id=? AND _sync_id=? AND dtstart=? AND dtend=? AND allDay=? " +
                    "AND deleted=0 AND (eventStatus IS NULL OR eventStatus!=${Events.STATUS_CANCELED}) " +
                    "AND $titleCheck AND " + recurrence.joinToString(" AND ") { "$it IS NULL" }
            val args =
                listOfNotNull(
                    e.id.toString(),
                    e.calendar.toString(),
                    e.sync ?: return "stale",
                    e.begin.toString(),
                    e.end.toString(),
                    if (e.allDay) "1" else "0",
                    e.title,
                ).toTypedArray()
            val remove = ContentProviderOperation.newDelete(Events.CONTENT_URI)
                .withSelection(where, args)
                .withExpectedCount(1)
                .build()
            val results = resolver.applyBatch(CalendarContract.AUTHORITY, arrayListOf(calendar, remove))
            if (results.last().count != 1) return "failed"
            links.remove(key)
            return "deleted"
        } catch (e: SecurityException) {
            return "denied"
        } catch (e: Exception) {
            Log.w("Folio", "Calendar removal not confirmed", e)
            return "failed"
        }
    }
}
