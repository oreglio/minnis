package app.folio.carnet

import java.io.File
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

/**
 * The real upload code, against a real server (tests/w3.py starts it and reads back with the other
 * implementation of the encryption).
 */
class EnvoiTest {
    private val env = System.getenv()

    @Test
    fun codeRelisible() {
        val v = Vault(ByteArray(16) { (it * 17).toByte() })
        assertEquals("008J4CT4ANK7F24SNAXWSQFEZW", v.code)
        assertNotEquals(v.seal("a", "1").toList(), v.seal("a", "1").toList())
    }

    @Test
    fun ficheGenerale() {
        val m =
            JSONObject(
                Sync.trim(
                    """{"view":["day","x"],"ag":{"3":"c2"},"book":"c2","n":7,"books":[{"id":"c1","n":{"t":"A"}},{"id":"c2","n":{"t":"Privé"}}],"inbox":[{"b":"c2","e":["Privé"]},{"b":"c1"}],"rec":[{"b":"c2","k":"m1"},{"b":"c1","k":"m2"}]}""",
                    listOf("c2"),
                )
            )
        assertFalse(m.toString().contains("Privé") || m.has("view") || m.has("ag"))
        assertEquals("c1", m.getString("book"))
        assertEquals(1, m.getJSONArray("rec").length())
        assertEquals(1, m.getJSONArray("inbox").length())
    }

    @Test
    fun envoi() {
        val url = env["FOLIO_ESSAI"] ?: return
        val rec = JSONArray(File(env["FOLIO_REC"]!!).readText())
        val v = Vault(ByteArray(16) { (it + 1).toByte() })
        val dir = File(env["FOLIO_REC"] + ".envoi")
        val c = Courier(url, v, "ab".repeat(16), dir)
        try {
            c.open("faux")
            fail()
        } catch (e: Courier.Refused) {
            assertEquals(403, e.status)
        }
        c.open("essai")
        val (n, at) =
            c.push(-1, true) { emit ->
                for (i in 0 until rec.length()) rec.getJSONArray(i).let {
                    emit(it.getString(0), it.get(1).toString())
                }
            }
        assertEquals(1L, n)
        assertTrue(at > 0)
        try {
            c.push(9, false) { it("x", "1") }
            fail()
        } catch (e: Courier.Behind) {}
        assertEquals(
            2L,
            c.push(1, false) {
                    it("c1/i/2", null)
                    it("é/\"clé\"", "{\"t\":\"été ’ 😀\"}")
                }
                .first,
        )
        assertFalse(dir.exists())
        try {
            Courier("http://localhost:1", v, "x", dir).push(2, false) {}
            fail()
        } catch (e: java.io.IOException) {}
    }
}
