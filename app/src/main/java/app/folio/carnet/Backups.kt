package app.folio.carnet

import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.provider.MediaStore.Downloads
import android.provider.MediaStore.MediaColumns
import java.io.File
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter
import org.json.JSONArray
import org.json.JSONObject

/** Readable copies in Downloads/Minnis: they survive an uninstall. */
class Backups(private val context: Context, private val store: Store) {
    private val dir = "Download/Minnis/"
    private val prefs = context.getSharedPreferences("folio", Context.MODE_PRIVATE)

    val last: String
        get() = prefs.getString("last", "") ?: ""

    fun write(kind: String): String {
        val rec = store.load()
        val name =
            "minnis-$kind-" +
                LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmmss")) +
                ".json"
        val r = context.contentResolver
        val uri =
            r.insert(
                Downloads.EXTERNAL_CONTENT_URI,
                ContentValues().apply {
                    put(MediaColumns.DISPLAY_NAME, name)
                    put(MediaColumns.MIME_TYPE, "application/json")
                    put(MediaColumns.RELATIVE_PATH, dir)
                    put(MediaColumns.IS_PENDING, 1)
                },
            ) ?: error("dossier Téléchargements inaccessible")
        try {
            // The format keeps its first name: a backup goes from Folio to Minnis, and the other
            // way round
            r.openOutputStream(uri)!!.bufferedWriter().use {
                it.write("{\"app\":\"folio\",\"v\":1,\"rec\":$rec}")
            }
            r.update(uri, ContentValues().apply { put(MediaColumns.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) {
            r.delete(uri, null, null)
            throw e
        }
        prefs.edit().putString("last", LocalDate.now().toString()).apply()
        return name
    }

    /** One copy per day of use, the last 10. Backups asked for by hand stay. */
    fun daily() {
        if (last == LocalDate.now().toString() || store.isEmpty()) return
        write("auto")
        val r = context.contentResolver
        r.query(
                Downloads.EXTERNAL_CONTENT_URI,
                arrayOf(MediaColumns._ID),
                "${MediaColumns.DISPLAY_NAME} LIKE 'minnis-auto-%' AND ${MediaColumns.RELATIVE_PATH}=?",
                arrayOf(dir),
                "${MediaColumns.DISPLAY_NAME} DESC",
            )
            ?.use { c ->
                var n = 0
                while (c.moveToNext()) if (++n > 10)
                    r.delete(
                        ContentUris.withAppendedId(Downloads.EXTERNAL_CONTENT_URI, c.getLong(0)),
                        null,
                        null,
                    )
            }
    }

    fun restore(uri: Uri) {
        val j =
            JSONObject(
                context.contentResolver.openInputStream(uri)!!.bufferedReader().use {
                    it.readText()
                }
            )
        require(j.optString("app") == "folio" && j.optInt("v") == 1) {
            "ce fichier n'est pas une sauvegarde Minnis ou Folio"
        }
        val rec: JSONArray = j.getJSONArray("rec")
        require((0 until rec.length()).any { rec.getJSONArray(it).getString(0) == "meta" }) {
            "sauvegarde incomplète"
        }
        if (!store.isEmpty()) write("avant-restauration")
        val was = store.load()
        before.writeText(was)
        // Without this mark, a backup that cannot be shown would not be undone
        if (!prefs.edit().putBoolean("trial", true).commit()) {
            before.delete()
            throw IllegalStateException("la tablette est pleine")
        }
        try {
            store.replace(newer(rec, JSONArray(was)))
        } catch (e: Throwable) {
            accept()
            throw e
        }
    }

    // On trial: the page has not yet managed to show the restored backup. The notes from before
    // stay ready to come back.
    private val before = File(context.filesDir, "avant-restauration.json")
    val onTrial: Boolean
        get() = prefs.getBoolean("trial", false) && before.exists()

    fun accept() {
        prefs.edit().remove("trial").commit()
        before.delete()
    }

    fun undo() {
        store.replace(JSONArray(before.readText()))
        accept()
    }

    /** A number is never used twice: the phone may still have a request for the old line. */
    private fun newer(rec: JSONArray, was: JSONArray): JSONArray {
        fun meta(l: JSONArray) =
            (0 until l.length())
                .map { l.getJSONArray(it) }
                .firstOrNull { it.getString(0) == "meta" }
                ?.getJSONObject(1)
        val n = meta(was)?.optLong("n") ?: 0
        val m = meta(rec) ?: return rec
        if (n > m.optLong("n")) m.put("n", n)
        return rec
    }
}
