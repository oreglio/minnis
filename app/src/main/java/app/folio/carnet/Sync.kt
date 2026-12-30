package app.folio.carnet

import android.content.Context
import android.util.Log
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel
import java.io.File
import java.io.IOException
import java.util.Base64
import java.util.concurrent.Executors
import java.util.concurrent.Future
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.TimeUnit
import org.json.JSONArray
import org.json.JSONObject

/**
 * Sends to the web, encrypted. In return, only requests (tick, add…): the page carries them out,
 * and the tablet has the last word. Nothing leaves until it is turned on in the settings.
 */
class Sync(
    private val context: Context,
    private val store: Store,
    private val changed: () -> Unit,
    private val deliver: (String) -> Unit,
) {
    private val prefs = context.getSharedPreferences("sync", Context.MODE_PRIVATE)
    private val line = Executors.newSingleThreadScheduledExecutor()
    private var soon: Future<*>? = null
    private var since = 0L
    private val done = LinkedHashSet<String>()
    /** Minnis is on screen: the page can carry out requests. */
    @Volatile
    var front = false
        set(v) {
            field = v
            if (v) stir() else rest()
        }

    private val gate = Object()
    @Volatile private var closed = false
    @Volatile private var ear: Courier? = null
    private var heard = 0L
    /**
     * Live: a connection stays open while Minnis is on screen. Otherwise, one question a minute.
     */
    private val live
        get() = prefs.getBoolean("live", true)

    @Volatile private var busy = false
    @Volatile private var error = ""
    private val url = BuildConfig.SYNC_URL

    init {
        if (url.isNotEmpty()) Thread({ listen() }, "folio-ecoute").apply { isDaemon = true }.start()
        line.scheduleWithFixedDelay(
            { if (on && error.isNotEmpty() || owed) now() },
            5,
            5,
            TimeUnit.MINUTES,
        )
        line.scheduleWithFixedDelay(
            {
                if (on && front && error.isEmpty())
                    try {
                        fetch()
                    } catch (e: Exception) {
                        Log.i("Folio", "demandes : ${e.javaClass.simpleName}")
                    }
            },
            60,
            60,
            TimeUnit.SECONDS,
        )
    }

    private fun stir() = synchronized(gate) { gate.notifyAll() }

    /** Off the UI thread: closing an encrypted connection writes to the network. */
    private fun rest() {
        val c = ear ?: return
        Thread { c.hush() }.start()
    }

    private fun listen() {
        var miss = 0
        while (!closed) {
            if (!(on && front && live)) {
                synchronized(gate) { if (!closed && !(on && front && live)) gate.wait(5000) }
                continue
            }
            try {
                val c = courier()
                ear = c
                val n = c.listen(heard)
                miss = 0
                if (n > heard) {
                    heard = n
                    line.execute {
                        if (on && front)
                            try {
                                fetch()
                            } catch (e: Exception) {
                                Log.i("Folio", "demandes : ${e.javaClass.simpleName}")
                            }
                    }
                }
            } catch (e: Exception) {
                if (closed) return
                if (front)
                    synchronized(gate) {
                        if (front) gate.wait(minOf(60000L, 2000L shl minOf(miss++, 5)))
                    }
            } finally {
                ear = null
            }
        }
    }

    fun setLive(v: Boolean) {
        prefs.edit().putBoolean("live", v).commit()
        if (v) stir() else rest()
        changed()
    }

    private val on
        get() = prefs.contains("master")

    /** An old vault is still to be erased from the server, even with sync stopped. */
    private val owed
        get() = prefs.getString("trash", "[]")!!.length > 2

    /** Linked to the server: this is what gives the right to updates. */
    val linked
        get() = url.isNotEmpty() && on

    fun asker() = courier()

    private val off
        get() = JSONArray(prefs.getString("off", "[]"))

    private fun vault() = Vault(Base64.getDecoder().decode(prefs.getString("master", "")))

    private fun courier(v: Vault = vault(), w: String = prefs.getString("write", "")!!) =
        Courier(url, v, w, File(context.cacheDir, "envoi"))

    /** Empty if this build knows no server: the setting is not shown. */
    fun state(): String =
        if (url.isEmpty()) ""
        else
            JSONObject()
                .put("on", on)
                .put("owed", owed)
                .put("busy", busy)
                .put("err", error)
                .put("at", prefs.getLong("at", 0))
                .put("off", off)
                .put("live", live)
                .put("host", url.substringAfter("://"))
                .apply { if (on) put("code", vault().code) }
                .toString()

    /** One line of 0s and 1s per row. */
    fun qr(): String {
        if (!on) return ""
        val m =
            QRCodeWriter()
                .encode(
                    "$url/#${vault().code}",
                    BarcodeFormat.QR_CODE,
                    0,
                    0,
                    mapOf(
                        EncodeHintType.ERROR_CORRECTION to ErrorCorrectionLevel.M,
                        EncodeHintType.MARGIN to 0,
                    ),
                )
        return (0 until m.height).joinToString("/") { y ->
            (0 until m.width).joinToString("") { x -> if (m[x, y]) "1" else "0" }
        }
    }

    private fun run(f: () -> Unit) =
        try {
            line.execute { work(f) }
        } catch (e: RejectedExecutionException) {
            Unit
        }

    private fun work(f: () -> Unit) {
        busy = true
        error = ""
        changed()
        try {
            f()
        } catch (e: Throwable) {
            Log.w("Folio", "synchro", e)
            error =
                when (e) {
                    is Courier.Refused ->
                        if (e.status == 404)
                            "Le serveur ne connaît plus ce coffre. Change le code pour repartir."
                        else "Le serveur refuse l’envoi (${e.status})."
                    is IOException -> "Pas de réseau. L’envoi reprendra tout seul."
                    else -> "Envoi impossible : ${e.javaClass.simpleName}"
                }
        } finally {
            busy = false
            changed()
        }
    }

    fun start() = run {
        if (!on) create()
        send()
    }

    fun now() = run {
        if (on) {
            if (front) fetch()
            send()
        } else if (owed) drop(JSONArray(prefs.getString("trash", "[]")))
    }

    /** New code: linked devices lose access, and the old vault is erased. */
    fun renew() = run {
        if (on) {
            val old = trash()
            create()
            drop(old)
            send()
        }
    }

    fun stop() = run {
        if (on) {
            val old = trash()
            prefs
                .edit()
                .remove("master")
                .remove("write")
                .remove("seq")
                .remove("at")
                .putString("trash", old.toString())
                .commit()
            store.markSent(emptyList(), true)
            drop(old)
        }
    }

    fun setOff(ids: String) {
        prefs.edit().putString("off", JSONArray(ids).toString()).commit()
        now()
    }

    /**
     * Waits for a pause in the writing, but never more than fifteen seconds live, two minutes
     * otherwise.
     */
    fun later(wait: Long = if (live && front) 3 else 20) {
        if (on)
            synchronized(this) {
                val t = System.nanoTime() / 1_000_000_000
                if (since == 0L) since = t
                soon?.cancel(false)
                soon =
                    try {
                        line.schedule(
                            { now() },
                            minOf(wait, maxOf(0L, since + (if (live && front) 15 else 120) - t)),
                            TimeUnit.SECONDS,
                        )
                    } catch (e: RejectedExecutionException) {
                        null
                    }
            }
    }

    fun wake() {
        if ((on || owed) && !busy) now()
    }

    fun close() {
        closed = true
        front = false
        stir()
        line.shutdown()
    }

    private fun create() {
        val master = Vault.fresh(16)
        val w = Vault.hex(Vault.fresh(16))
        courier(Vault(master), w).open(BuildConfig.SYNC_CODE)
        val e = prefs.edit()
        if (on) e.putString("trash", trash().toString())
        e.putString("master", Base64.getEncoder().encodeToString(master))
            .putString("write", w)
            .putLong("seq", -1)
            .remove("at")
            .commit()
    }

    // A vault to erase stays noted until the server confirms
    private fun trash(): JSONArray {
        val l = JSONArray(prefs.getString("trash", "[]"))
        if (
            on &&
                (0 until l.length()).none {
                    l.getJSONArray(it).getString(0) == prefs.getString("master", "")
                }
        )
            l.put(JSONArray().put(prefs.getString("master", "")).put(prefs.getString("write", "")))
        return l
    }

    private fun drop(l: JSONArray) {
        val left = JSONArray()
        var fail: IOException? = null
        for (i in 0 until l.length()) {
            val x = l.getJSONArray(i)
            try {
                courier(Vault(Base64.getDecoder().decode(x.getString(0))), x.getString(1)).drop()
            } catch (e: IOException) {
                fail = e
                left.put(x)
            }
        }
        prefs.edit().putString("trash", left.toString()).commit()
        fail?.let { throw it }
    }

    private fun fetch() {
        val v = vault()
        val skip = off
        val out = JSONArray()
        var drop = false
        for ((id, raw) in courier(v).ops()) {
            if (synchronized(done) { id in done }) continue
            // Unreadable, or for a notebook kept on the tablet: removed without being done
            val o =
                try {
                    JSONObject(v.openOp(id, raw)).put("id", id)
                } catch (e: Exception) {
                    null
                }
            val b = o?.opt("b")
            if (
                o == null ||
                    b != null && b !is String ||
                    (0 until skip.length()).any { skip.getString(it) == b }
            ) {
                synchronized(done) { done.add(id) }
                drop = true
            } else out.put(o)
        }
        if (out.length() > 0) deliver(out.toString())
        if (drop) later(1)
    }

    /** The page has done and saved these requests. */
    fun applied(ids: String) {
        val l = JSONArray(ids)
        synchronized(done) { for (i in 0 until l.length()) done.add(l.getString(i)) }
        later(1)
    }

    private fun send() {
        synchronized(this) { since = 0 }
        val old = JSONArray(prefs.getString("trash", "[]"))
        if (old.length() > 0) drop(old)
        if (store.isEmpty()) return
        val seq = prefs.getLong("seq", -1)
        try {
            send(seq, seq < 0)
        } catch (e: Courier.Behind) {
            send(seq, true)
        }
    }

    private fun send(seq: Long, full: Boolean) {
        val skip = off.let { a -> List(a.length()) { a.getString(it) } }
        var sent = emptyList<Pair<String, Long>>()
        val ack = synchronized(done) { done.take(1000) }
        val (n, at) =
            courier().push(seq, full, ack) { emit ->
                sent =
                    store.changes(
                        full,
                        { k -> k != "draft" && skip.none { k.startsWith("$it/") } },
                        { trim(it, skip) },
                        emit,
                    )
            }
        store.markSent(sent, full)
        synchronized(done) { done.removeAll(ack.toSet()) }
        prefs.edit().putLong("seq", n).putLong("at", at).commit()
    }

    companion object {
        /**
         * The general record without what only concerns the tablet, nor the notebooks kept for it.
         */
        fun trim(meta: String, skip: List<String>): String {
            val m = JSONObject(meta)
            for (k in listOf("view", "back", "tool", "today", "ag", "agx", "pen", "bold")) m.remove(
                k
            )
            val b = m.optJSONArray("books") ?: JSONArray()
            val l = JSONArray()
            for (i in 0 until b.length()) if (b.getJSONObject(i).getString("id") !in skip)
                l.put(b.getJSONObject(i))
            m.put("books", l)
            if (m.optString("book") in skip)
                m.put("book", if (l.length() > 0) l.getJSONObject(0).getString("id") else "")
            for (f in listOf("rec", "inbox")) m.optJSONArray(f)?.let { r ->
                val q = JSONArray()
                for (i in 0 until r.length()) if (r.getJSONObject(i).optString("b") !in skip)
                    q.put(r.getJSONObject(i))
                m.put(f, q)
            }
            return m.toString()
        }
    }
}
