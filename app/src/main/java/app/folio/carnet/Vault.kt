package app.folio.carnet

import java.io.ByteArrayOutputStream
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.security.SecureRandom
import java.util.Base64
import java.util.zip.Deflater
import java.util.zip.DeflaterOutputStream
import javax.crypto.Cipher
import javax.crypto.Mac
import javax.crypto.spec.GCMParameterSpec
import javax.crypto.spec.SecretKeySpec
import org.json.JSONArray
import org.json.JSONObject

/**
 * The vault of a sync. A single 128-bit secret, the code, gives the key, the address and the right
 * to read. The right to write is a separate secret: it does not leave the tablet. Nothing from
 * Android here, so it can be tested without a tablet.
 */
class Vault(private val master: ByteArray) {
    init {
        require(master.size == 16)
    }

    val code = encode(master)
    val space = hex(derive("space")).take(32)
    val read = hex(derive("read")).take(32)
    /** Right to post a request (tick, add), without being able to change anything else. */
    val post = hex(derive("post")).take(32)
    private val key = SecretKeySpec(derive("key"), "AES")
    private val names = SecretKeySpec(derive("id"), "HmacSHA256")

    private fun derive(label: String) = mac(SecretKeySpec(master, "HmacSHA256"), "folio/1/$label")

    /** The server does not see the names of the records, only this fingerprint. */
    fun id(k: String) = hex(mac(names, k)).take(32)

    fun seal(k: String, v: String): ByteArray {
        val z = ByteArrayOutputStream()
        DeflaterOutputStream(z, Deflater(Deflater.BEST_SPEED)).use {
            it.write("[${JSONObject.quote(k)},$v]".toByteArray())
        }
        val iv = ByteArray(12).also { random.nextBytes(it) }
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.ENCRYPT_MODE, key, GCMParameterSpec(128, iv))
        c.updateAAD(id(k).toByteArray())
        return iv + c.doFinal(z.toByteArray())
    }

    /** Request from a linked device. Fails if it was not encrypted with this code. */
    fun openOp(id: String, v: ByteArray): String {
        val c = Cipher.getInstance("AES/GCM/NoPadding")
        c.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, v, 0, 12))
        c.updateAAD("op/$id".toByteArray())
        return String(c.doFinal(v, 12, v.size - 12))
    }

    companion object {
        private const val AZ = "0123456789ABCDEFGHJKMNPQRSTVWXYZ"
        val random = SecureRandom()

        fun fresh(n: Int) = ByteArray(n).also { random.nextBytes(it) }

        fun hex(b: ByteArray) = b.joinToString("") { "%02x".format(it) }

        fun sha(s: String) = hex(MessageDigest.getInstance("SHA-256").digest(s.toByteArray()))

        fun stamp(s: String) = sha(s).take(15).toLong(16)

        private fun mac(k: SecretKeySpec, s: String) =
            Mac.getInstance("HmacSHA256").run {
                init(k)
                doFinal(s.toByteArray())
            }

        /** 26 characters without I, L, O or U: can be typed by hand. */
        private fun encode(b: ByteArray): String {
            val out = StringBuilder()
            var v = 0
            var n = 0
            for (x in b) {
                v = (v shl 8) or (x.toInt() and 255)
                n += 8
                while (n >= 5) {
                    n -= 5
                    out.append(AZ[(v shr n) and 31])
                    v = v and ((1 shl n) - 1)
                }
            }
            return out.append(AZ[(v shl (5 - n)) and 31]).toString()
        }
    }
}

/**
 * Talks to the server. The upload is prepared in [dir], already encrypted, then leaves in chunks;
 * the server only shows it whole.
 */
class Courier(
    private val url: String,
    private val vault: Vault,
    private val write: String,
    private val dir: File,
) {
    class Behind : IOException("à refaire en entier")

    class Refused(val status: Int) : IOException("refus $status")

    fun open(code: String) {
        call(
            "POST",
            "/api/open",
            JSONObject()
                .put("sid", vault.space)
                .put("r", Vault.sha(vault.read))
                .put("w", Vault.sha(write))
                .toString(),
            "X-Code" to code,
        )
    }

    fun drop() {
        try {
            call("DELETE", "/api/s/${vault.space}", null, auth())
        } catch (e: Refused) {
            if (e.status != 404) throw e
        }
    }

    fun ops(): List<Pair<String, ByteArray>> {
        val l = call("GET", "/api/op/${vault.space}", null, auth()).getJSONArray("ops")
        return List(l.length()) {
            l.getJSONArray(it).run { getString(0) to Base64.getDecoder().decode(getString(1)) }
        }
    }

    @Volatile private var held: HttpURLConnection? = null

    /** Waits for a request newer than [seen]; returns the latest known. Cut short by [hush]. */
    fun listen(seen: Long): Long =
        call("GET", "/api/wait/${vault.space}?op=$seen", null, auth(), true).getLong("op")

    fun hush() {
        held?.disconnect()
    }

    /**
     * [ack]: requests done, whose result leaves in this upload. [fill] gives the records; returns
     * the new number and the server's time.
     */
    fun push(
        base: Long,
        full: Boolean,
        ack: List<String> = emptyList(),
        fill: ((String, String?) -> Unit) -> Unit,
    ): Pair<Long, Long> {
        dir.deleteRecursively()
        dir.mkdirs()
        try {
            val parts = ArrayList<File>()
            var put = JSONArray()
            var del = JSONArray()
            var size = 0
            fun cut() {
                parts.add(
                    File(dir, "${parts.size}").apply {
                        writeText(JSONObject().put("put", put).put("del", del).toString())
                    }
                )
                put = JSONArray()
                del = JSONArray()
                size = 0
            }
            fill { k, v ->
                if (v == null) {
                    del.put(vault.id(k))
                    size += 40
                } else {
                    val b = Base64.getEncoder().encodeToString(vault.seal(k, v))
                    if (size > 0 && size + b.length > PART) cut()
                    put.put(JSONArray().put(vault.id(k)).put(b))
                    size += b.length + 40
                }
            }
            cut()
            val tx = Vault.hex(Vault.fresh(16))
            var r = JSONObject()
            parts.forEachIndexed { i, f ->
                val body =
                    JSONObject(f.readText())
                        .put("tx", tx)
                        .put("base", base)
                        .put("full", full)
                        .put("first", i == 0)
                        .put("last", i == parts.size - 1)
                        .put("p", Vault.sha(vault.post))
                        .put("ack", JSONArray(ack))
                        .toString()
                r =
                    try {
                        call("POST", "/api/push/${vault.space}", body, auth())
                    } catch (e: Refused) {
                        throw e
                    } catch (e: Behind) {
                        throw e
                    } catch (e: IOException) {
                        Thread.sleep(1500)
                        call("POST", "/api/push/${vault.space}", body, auth())
                    }
            }
            return r.getLong("seq") to r.getLong("at")
        } finally {
            dir.deleteRecursively()
        }
    }

    fun json(path: String): JSONObject = call("GET", path + vault.space, null, auth())

    /** Downloads [path] into [to], which must be exactly [size] bytes. */
    fun file(path: String, end: String, to: File, size: Long, seen: (Long) -> Unit) {
        val c = URL(url + path + vault.space + end).openConnection() as HttpURLConnection
        try {
            c.connectTimeout = 15000
            c.readTimeout = 30000
            c.instanceFollowRedirects = false
            c.useCaches = false
            auth().let { c.setRequestProperty(it.first, it.second) }
            c.setRequestProperty("User-Agent", "Folio")
            c.setRequestProperty("Accept-Encoding", "identity")
            if (c.responseCode != 200) throw Refused(c.responseCode)
            save(c, to, size, seen)
        } finally {
            c.disconnect()
        }
    }

    private fun auth() = "Authorization" to "Bearer $write"

    private fun call(
        method: String,
        path: String,
        body: String?,
        head: Pair<String, String>,
        hold: Boolean = false,
    ): JSONObject {
        val c = URL(url + path).openConnection() as HttpURLConnection
        try {
            if (hold) held = c
            c.requestMethod = method
            c.connectTimeout = 15000
            c.readTimeout = 45000
            c.instanceFollowRedirects = false
            c.useCaches = false
            c.setRequestProperty(head.first, head.second)
            c.setRequestProperty("User-Agent", "Folio")
            if (body != null) {
                val b = body.toByteArray()
                c.doOutput = true
                c.setRequestProperty("Content-Type", "application/json")
                c.setFixedLengthStreamingMode(b.size)
                c.outputStream.use { it.write(b) }
            }
            val s = c.responseCode
            if (s == 409) throw Behind()
            if (s != 200) throw Refused(s)
            return JSONObject(c.inputStream.bufferedReader().use { it.readText() })
        } catch (e: org.json.JSONException) {
            throw IOException("réponse illisible")
        } finally {
            if (hold) held = null
            c.disconnect()
        }
    }

    companion object {
        private const val PART = 1 shl 20

        /** Writes the answer into [to]: exactly [size] bytes, or an error. */
        fun save(c: HttpURLConnection, to: File, size: Long, seen: (Long) -> Unit) {
            var n = 0L
            c.inputStream.use { i ->
                to.outputStream().use { o ->
                    val b = ByteArray(65536)
                    while (true) {
                        val k = i.read(b)
                        if (k < 0) break
                        n += k
                        if (n > size) throw IOException("trop long")
                        o.write(b, 0, k)
                        seen(n)
                    }
                }
            }
            if (n != size) throw IOException("incomplet")
        }
    }
}
