package app.folio.carnet

import java.io.IOException
import org.json.JSONArray
import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class ReleasesTest {
    private val sha = "ab".repeat(32)

    private fun answer(tag: String, digest: String = "sha256:$sha", file: String = "m.apk") =
        JSONObject()
            .put("tag_name", tag)
            .put(
                "body",
                "> Warning\n\n**New**\n\n- One **thing**\n- Two\n\n**Install**\n\n- Not this\n",
            )
            .put(
                "assets",
                JSONArray()
                    .put(JSONObject().put("name", "notes.txt"))
                    .put(
                        JSONObject()
                            .put("name", file)
                            .put("size", 12)
                            .put("digest", digest)
                            .put("browser_download_url", "https://example.org/m.apk")
                    ),
            )
            .toString()

    @Test
    fun versions() {
        assertTrue(Releases.newer("0.10", "0.9"))
        assertTrue(Releases.newer("1.0", "0.99"))
        assertTrue(Releases.newer("0.44.1", "0.44"))
        for (same in listOf("0.44", "0.43", "0.44.0", "beta", "")) assertFalse(
            same,
            Releases.newer(same, "0.44"),
        )
    }

    @Test
    fun release() {
        val r = Releases.parse(answer("v0.45"), "0.44")!!
        assertEquals("0.45", r.getString("name"))
        assertEquals(sha, r.getString("sha"))
        assertEquals("[\"One thing\",\"Two\"]", r.getJSONArray("notes").toString())
        assertNull(Releases.parse(answer("v0.44"), "0.44"))
    }

    @Test
    fun refused() {
        for (bad in
            listOf(
                answer("v0.45", digest = ""),
                answer("v0.45", digest = "sha256:12"),
                answer("v0.45", file = "m.zip"),
                "<html>",
                "{}",
            )) try {
            Releases.parse(bad, "0.44")
            fail(bad)
        } catch (e: IOException) {
            assertNotNull(e.message)
        }
    }
}
