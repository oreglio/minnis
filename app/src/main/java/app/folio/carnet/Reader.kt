package app.folio.carnet

import android.content.SharedPreferences
import android.util.Log
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.common.model.DownloadConditions
import com.google.mlkit.common.model.RemoteModelManager
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognition
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognitionModel
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognitionModelIdentifier
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognizer
import com.google.mlkit.vision.digitalink.recognition.DigitalInkRecognizerOptions
import com.google.mlkit.vision.digitalink.recognition.Ink
import java.util.concurrent.Executors
import java.util.concurrent.TimeUnit
import org.json.JSONArray
import org.json.JSONObject

/**
 * Reads handwriting on the tablet, without sending the strokes. `changed` receives an error
 * message, or an empty string.
 */
class Reader(private val prefs: SharedPreferences, private val changed: (String) -> Unit) {
    private val work = Executors.newSingleThreadExecutor()
    private var recognizer: DigitalInkRecognizer? = null

    /** One model per language. French first: the only one, up to version 0.43. */
    @Volatile
    var lang: String = prefs.getString("lang", null) ?: "fr-FR"
        private set

    private var model = modelOf(lang)

    private fun modelOf(tag: String) =
        DigitalInkRecognitionModel.builder(
                DigitalInkRecognitionModelIdentifier.fromLanguageTag(tag)
                    ?: DigitalInkRecognitionModelIdentifier.FR
            )
            .build()

    private fun here(m: DigitalInkRecognitionModel) =
        Tasks.await(RemoteModelManager.getInstance().isModelDownloaded(m), 20, TimeUnit.SECONDS)

    private fun fetch(m: DigitalInkRecognitionModel) {
        Tasks.await(
            RemoteModelManager.getInstance().download(m, DownloadConditions.Builder().build()),
            5,
            TimeUnit.MINUTES,
        )
    }

    private fun adopt(tag: String, m: DigitalInkRecognitionModel) {
        recognizer?.close()
        recognizer = null
        model = m
        lang = tag
        prefs.edit().putString("lang", tag).apply()
    }

    /**
     * Reads in the language [tag]. A model already here keeps reading while the other one is
     * missing, unless [get] asks to download it: reading never stops because of a choice of words.
     */
    fun use(tag: String, get: Boolean) {
        work.execute {
            if (tag == lang) return@execute
            val before = state
            var e = ""
            try {
                val m = modelOf(tag)
                if (get && !here(m)) {
                    state = "loading"
                    changed("")
                    fetch(m)
                }
                if (here(m)) {
                    adopt(tag, m)
                    state = "ready"
                } else if (before != "ready") {
                    adopt(tag, m)
                    state = "missing"
                }
            } catch (x: Exception) {
                Log.w("Folio", "lecture", x)
                state = before
                if (get) e = "Téléchargement impossible. Vérifie le Wi-Fi, puis réessaie."
            }
            changed(e)
        }
    }

    /** wait, missing, loading or ready */
    @Volatile
    var state = "wait"
        private set

    init {
        run("") {
            state = if (here(model)) "ready" else "missing"
        }
    }

    fun download() {
        if (state != "missing") return
        state = "loading"
        changed("")
        run("Téléchargement impossible. Vérifie le Wi-Fi, puis réessaie.") {
            fetch(model)
            state = "ready"
        }
    }

    private fun run(failure: String, job: () -> Unit) {
        work.execute {
            var e = ""
            try {
                job()
            } catch (x: Exception) {
                Log.w("Folio", "lecture", x)
                state = "missing"
                e = failure
            }
            changed(e)
        }
    }

    /**
     * [{b, k, sig, l: [[stroke, …] per line]}] -> [{b, k, sig, t: text, a: other readings}], or an
     * error message.
     */
    fun read(batch: String, done: (String) -> Unit) {
        work.execute {
            done(
                try {
                    val r =
                        recognizer
                            ?: DigitalInkRecognition.getClient(
                                    DigitalInkRecognizerOptions.builder(model)
                                        .setMaxResultCount(4)
                                        .build()
                                )
                                .also { recognizer = it }
                    val list = JSONArray(batch)
                    val out = JSONArray()
                    for (i in 0 until list.length()) {
                        val o = list.getJSONObject(i)
                        val lines = o.getJSONArray("l")
                        val best = ArrayList<String>()
                        val rest = ArrayList<String>()
                        for (n in 0 until lines.length()) {
                            val ink = ink(lines.getJSONArray(n))
                            if (ink.strokes.isEmpty()) continue
                            val c =
                                Tasks.await(r.recognize(ink), 30, TimeUnit.SECONDS).candidates.map {
                                    it.text
                                }
                            c.firstOrNull()?.let { best += it }
                            rest += c.drop(1)
                        }
                        out.put(
                            JSONObject()
                                .put("b", o.getString("b"))
                                .put("k", o.getString("k"))
                                .put("sig", o.getString("sig"))
                                .put("t", best.joinToString(" "))
                                .put("a", rest.joinToString(" "))
                        )
                    }
                    out.toString()
                } catch (e: Exception) {
                    Log.w("Folio", "lecture", e)
                    JSONObject.quote(e.message ?: "erreur inconnue")
                }
            )
        }
    }

    private fun ink(strokes: JSONArray): Ink {
        val ink = Ink.builder()
        for (s in 0 until strokes.length()) {
            val p = strokes.getJSONArray(s)
            val b = Ink.Stroke.builder()
            var points = 0
            for (i in 0 until p.length() - 1 step 2) {
                val x = p.optDouble(i).toFloat()
                val y = p.optDouble(i + 1).toFloat()
                // A damaged point must not stop the whole reading
                if (x.isFinite() && y.isFinite()) {
                    b.addPoint(Ink.Point.create(x, y))
                    points++
                }
            }
            if (points > 0) ink.addStroke(b.build())
        }
        return ink.build()
    }

    fun close() {
        work.execute { recognizer?.close() }
        work.shutdown()
    }
}
