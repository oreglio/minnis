package app.folio.carnet

import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject

/**
 * Updates of the public app, from the releases of its repository. [url] answers like GitHub's
 * /releases/latest. Only a question is sent: no account, no identifier, no note.
 */
class Releases(private val url: String) {
    val set
        get() = url.isNotEmpty()

    /** The latest version, or null if it is not newer than [current]. */
    fun latest(current: String): JSONObject? {
        val c = open(url)
        try {
            c.setRequestProperty("Accept", "application/vnd.github+json")
            if (c.responseCode != 200) throw Courier.Refused(c.responseCode)
            return parse(c.inputStream.bufferedReader().use { it.readText() }, current)
        } finally {
            c.disconnect()
        }
    }

    fun file(from: String, to: File, size: Long, seen: (Long) -> Unit) {
        val c = open(from)
        try {
            // GitHub sends the file from another address; Java never leaves https on the way
            c.instanceFollowRedirects = true
            if (c.responseCode != 200) throw Courier.Refused(c.responseCode)
            Courier.save(c, to, size, seen)
        } finally {
            c.disconnect()
        }
    }

    private fun open(address: String): HttpURLConnection {
        if (!address.startsWith("https://") && !BuildConfig.DEBUG) throw IOException("adresse")
        return (URL(address).openConnection() as HttpURLConnection).apply {
            connectTimeout = 15000
            readTimeout = 30000
            useCaches = false
            setRequestProperty("User-Agent", "Minnis")
            setRequestProperty("Accept-Encoding", "identity")
        }
    }

    companion object {
        /** {name, notes, size, sha, from}, as [Updater] expects it. */
        fun parse(text: String, current: String): JSONObject? {
            try {
                val o = JSONObject(text)
                val name = o.getString("tag_name").removePrefix("v")
                if (!newer(name, current)) return null
                val files = o.getJSONArray("assets")
                val apk =
                    (0 until files.length())
                        .map { files.getJSONObject(it) }
                        .firstOrNull { it.getString("name").endsWith(".apk") }
                        ?: throw IOException("pas d’APK")
                val sha = apk.optString("digest").removePrefix("sha256:").lowercase()
                if (!Regex("[0-9a-f]{64}").matches(sha)) throw IOException("pas d’empreinte")
                return JSONObject()
                    .put("name", name)
                    .put("notes", JSONArray(notes(o.optString("body"))))
                    .put("size", apk.getLong("size"))
                    .put("sha", sha)
                    .put("from", apk.getString("browser_download_url"))
            } catch (e: JSONException) {
                throw IOException("réponse illisible", e)
            }
        }

        /** 0.10 comes after 0.9. A name that is not made of numbers is never newer. */
        fun newer(a: String, b: String): Boolean {
            val x = a.split(".").map { it.toIntOrNull() ?: return false }
            val y = b.split(".").map { it.toIntOrNull() ?: return false }
            for (i in 0 until maxOf(x.size, y.size)) {
                val d = x.getOrElse(i) { 0 } - y.getOrElse(i) { 0 }
                if (d != 0) return d > 0
            }
            return false
        }

        /** The first list of the release notes: what is new. The rest explains how to install. */
        private fun notes(body: String): List<String> =
            body
                .lines()
                .map { it.trim() }
                .dropWhile { !it.startsWith("- ") }
                .takeWhile { it.startsWith("- ") }
                .map { it.drop(2).replace("**", "").take(200) }
                .take(8)
    }
}
