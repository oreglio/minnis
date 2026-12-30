package app.folio.carnet

import android.content.ContentUris
import android.content.ContentValues
import android.content.Context
import android.net.Uri
import android.provider.MediaStore.Downloads
import android.provider.MediaStore.MediaColumns
import org.json.JSONArray
import org.json.JSONObject
import java.io.File
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.format.DateTimeFormatter

/** Copies lisibles dans Téléchargements/Minnis : elles survivent à une désinstallation. */
class Backups(private val context: Context, private val store: Store) {
    private val dir = "Download/Minnis/"
    private val prefs = context.getSharedPreferences("folio", Context.MODE_PRIVATE)

    val last: String get() = prefs.getString("last", "") ?: ""

    fun write(kind: String): String {
        val rec = store.load()
        val name = "minnis-$kind-" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyy-MM-dd-HHmmss")) + ".json"
        val r = context.contentResolver
        val uri = r.insert(Downloads.EXTERNAL_CONTENT_URI, ContentValues().apply {
            put(MediaColumns.DISPLAY_NAME, name)
            put(MediaColumns.MIME_TYPE, "application/json")
            put(MediaColumns.RELATIVE_PATH, dir)
            put(MediaColumns.IS_PENDING, 1)
        }) ?: error("dossier Téléchargements inaccessible")
        try {
            // Le format garde son nom d'origine : une sauvegarde passe de Folio à Minnis, et dans l'autre sens
            r.openOutputStream(uri)!!.bufferedWriter().use { it.write("{\"app\":\"folio\",\"v\":1,\"rec\":$rec}") }
            r.update(uri, ContentValues().apply { put(MediaColumns.IS_PENDING, 0) }, null, null)
        } catch (e: Exception) {
            r.delete(uri, null, null)
            throw e
        }
        prefs.edit().putString("last", LocalDate.now().toString()).apply()
        return name
    }

    /** Une copie par jour d'utilisation, les 10 dernières. Les sauvegardes demandées à la main restent. */
    fun daily() {
        if (last == LocalDate.now().toString() || store.isEmpty()) return
        write("auto")
        val r = context.contentResolver
        r.query(Downloads.EXTERNAL_CONTENT_URI, arrayOf(MediaColumns._ID),
            "${MediaColumns.DISPLAY_NAME} LIKE 'minnis-auto-%' AND ${MediaColumns.RELATIVE_PATH}=?", arrayOf(dir),
            "${MediaColumns.DISPLAY_NAME} DESC")?.use { c ->
            var n = 0
            while (c.moveToNext()) if (++n > 10) r.delete(ContentUris.withAppendedId(Downloads.EXTERNAL_CONTENT_URI, c.getLong(0)), null, null)
        }
    }

    fun restore(uri: Uri) {
        val j = JSONObject(context.contentResolver.openInputStream(uri)!!.bufferedReader().use { it.readText() })
        require(j.optString("app") == "folio" && j.optInt("v") == 1) { "ce fichier n'est pas une sauvegarde Minnis ou Folio" }
        val rec: JSONArray = j.getJSONArray("rec")
        require((0 until rec.length()).any { rec.getJSONArray(it).getString(0) == "meta" }) { "sauvegarde incomplète" }
        if (!store.isEmpty()) write("avant-restauration")
        val was = store.load(); before.writeText(was)
        prefs.edit().putBoolean("trial", true).commit()
        try { store.replace(newer(rec, JSONArray(was))) } catch (e: Throwable) { accept(); throw e }
    }

    // À l'essai : la page n'a pas encore pu afficher la sauvegarde restaurée. Les notes d'avant restent prêtes à revenir.
    private val before = File(context.filesDir, "avant-restauration.json")
    val onTrial: Boolean get() = prefs.getBoolean("trial", false) && before.exists()
    fun accept() { prefs.edit().remove("trial").commit(); before.delete() }
    fun undo() { store.replace(JSONArray(before.readText())); accept() }

    /** Un numéro déjà donné ne resert pas : le téléphone peut encore avoir une demande pour l'ancienne ligne. */
    private fun newer(rec: JSONArray, was: JSONArray): JSONArray {
        fun meta(l: JSONArray) = (0 until l.length()).map { l.getJSONArray(it) }.firstOrNull { it.getString(0) == "meta" }?.getJSONObject(1)
        val n = meta(was)?.optLong("n") ?: 0; val m = meta(rec) ?: return rec
        if (n > m.optLong("n")) m.put("n", n)
        return rec
    }
}
