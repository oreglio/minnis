package app.folio.carnet

import android.Manifest
import android.app.Activity
import android.app.ActivityManager
import android.content.ActivityNotFoundException
import android.content.Intent
import android.graphics.Color
import android.os.Build
import android.os.Bundle
import android.provider.CalendarContract
import android.provider.DocumentsContract
import android.util.Log
import android.view.KeyEvent
import android.view.MotionEvent
import android.view.View
import android.webkit.ConsoleMessage
import android.webkit.JavascriptInterface
import android.webkit.RenderProcessGoneDetail
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import kotlin.concurrent.thread
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : Activity() {
    private lateinit var web: WebView
    private lateinit var ink: FastInk
    private lateinit var store: Store
    private lateinit var backups: Backups
    private lateinit var reader: Reader
    private lateinit var sync: Sync
    private lateinit var updater: Updater
    /** To be said once the page is open again. */
    private var news: String? = null
    private val agenda by lazy { Agenda(this) }
    private var calendarRequest: String? = null
    private val prefs by lazy { getSharedPreferences("folio", MODE_PRIVATE) }

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        store = Store(this)
        backups = Backups(this, store)
        sync =
            Sync(this, store, { runOnUiThread { js("folio.sync()") } }) { l ->
                runOnUiThread { js("folio.ops($l)") }
            }
        updater =
            Updater(this, sync, { if (!store.isEmpty()) backups.write("auto") }) {
                runOnUiThread { js("folio.sync()") }
            }
        reader = Reader(getSharedPreferences("lecture", MODE_PRIVATE)) { e -> runOnUiThread { js("folio.reader(${JSONObject.quote(e)})") } }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web =
            WebView(this).apply {
                setBackgroundColor(Color.WHITE)
                overScrollMode = View.OVER_SCROLL_NEVER
                isVerticalScrollBarEnabled = false
                isHapticFeedbackEnabled = false
                setOnLongClickListener { true }
                settings.apply {
                    @Suppress("SetJavaScriptEnabled")
                    javaScriptEnabled = true
                    textZoom = 100
                    setSupportZoom(false)
                    // The page is embedded: only the model download, outside the page, needs the
                    // network
                    blockNetworkLoads = true
                }
                addJavascriptInterface(Bridge(), "Folio")
                webViewClient =
                    object : WebViewClient() {
                        override fun shouldOverrideUrlLoading(v: WebView, r: WebResourceRequest) =
                            true

                        override fun onPageFinished(v: WebView, u: String) {
                            news?.let {
                                tell(it)
                                news = null
                            }
                        }

                        override fun onRenderProcessGone(
                            v: WebView,
                            d: RenderProcessGoneDetail,
                        ): Boolean {
                            recreate()
                            return true
                        }
                    }
                webChromeClient =
                    object : WebChromeClient() {
                        override fun onConsoleMessage(m: ConsoleMessage): Boolean {
                            Log.i("Folio", "page : ${m.message()} (${m.lineNumber()})")
                            return true
                        }
                    }
            }
        setContentView(web)
        ink = FastInk(web, window, prefs)
        ink.wanted = prefs.getBoolean("fast", true)
        web.loadUrl("file:///android_asset/index.html")
        web.postDelayed(
            {
                thread {
                    try {
                        backups.daily()
                    } catch (e: Exception) {
                        Log.w("Folio", "copie du jour", e)
                    }
                }
            },
            15000,
        )
    }

    override fun dispatchTouchEvent(e: MotionEvent): Boolean {
        ink.touch(e)
        val p = ink.plain(e) ?: return super.dispatchTouchEvent(e)
        return try {
            super.dispatchTouchEvent(p)
        } finally {
            p.recycle()
        }
    }

    override fun dispatchGenericMotionEvent(e: MotionEvent): Boolean {
        ink.stylus(e)
        // Barrel buttons can cause WebView to turn a hovering stylus into a pressed pointer.
        if (
            (e.getToolType(0) == MotionEvent.TOOL_TYPE_STYLUS ||
                e.getToolType(0) == MotionEvent.TOOL_TYPE_ERASER) &&
                (e.actionMasked == MotionEvent.ACTION_HOVER_ENTER ||
                    e.actionMasked == MotionEvent.ACTION_HOVER_MOVE ||
                    e.actionMasked == MotionEvent.ACTION_HOVER_EXIT ||
                    e.actionMasked == MotionEvent.ACTION_BUTTON_PRESS ||
                    e.actionMasked == MotionEvent.ACTION_BUTTON_RELEASE)
        ) return true
        return super.dispatchGenericMotionEvent(e)
    }

    override fun dispatchKeyEvent(e: KeyEvent): Boolean = ink.key(e) || super.dispatchKeyEvent(e)

    override fun onResume() {
        super.onResume()
        web.onResume()
        ink.resume()
        js("folio.wake()")
        sync.front = true
        sync.wake()
        updater.wake()
    }

    override fun onPause() {
        js("folio.sleep()")
        ink.pause()
        sync.front = false
        sync.later(1)
        super.onPause()
    }

    override fun onDestroy() {
        web.destroy()
        reader.close()
        updater.close()
        sync.close()
        store.close()
        super.onDestroy()
    }

    override fun onWindowFocusChanged(focus: Boolean) {
        super.onWindowFocusChanged(focus)
        @Suppress("DEPRECATION")
        if (focus)
            window.decorView.systemUiVisibility =
                View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
                    View.SYSTEM_UI_FLAG_FULLSCREEN or
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                    View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                    View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                    View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() =
        web.evaluateJavascript("window.folio?folio.back():false") {
            if (it != "true") moveTaskToBack(true)
        }

    private fun js(code: String) = web.evaluateJavascript("window.folio&&$code", null)

    private fun tell(text: String) = runOnUiThread { js("folio.tell(${JSONObject.quote(text)})") }

    private fun chooseBackup() {
        val i =
            Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType("*/*")
                .putExtra(
                    DocumentsContract.EXTRA_INITIAL_URI,
                    DocumentsContract.buildDocumentUri(
                        "com.android.externalstorage.documents",
                        "primary:Download",
                    ),
                )
        try {
            startActivityForResult(i, 1)
        } catch (e: ActivityNotFoundException) {
            try {
                startActivityForResult(i.setAction(Intent.ACTION_GET_CONTENT), 1)
            } catch (e: ActivityNotFoundException) {
                tell("Aucun gestionnaire de fichiers trouvé")
            }
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onActivityResult(request: Int, result: Int, data: Intent?) {
        val uri = data?.data
        if (request != 1 || result != RESULT_OK || uri == null) return
        thread {
            try {
                backups.restore(uri)
                runOnUiThread { web.reload() }
            } catch (e: Exception) {
                tell("Restauration refusée : ${e.message}")
            }
        }
    }

    override fun onRequestPermissionsResult(
        request: Int,
        permissions: Array<out String>,
        results: IntArray,
    ) {
        super.onRequestPermissionsResult(request, permissions, results)
        if (request == 2) js("folio.agenda()")
        if (request == 3) {
            val key = calendarRequest ?: return
            calendarRequest = null
            val granted = results.firstOrNull() == android.content.pm.PackageManager.PERMISSION_GRANTED
            js("folio.calendarPermission(${JSONObject.quote(key)},$granted)")
        }
    }

    inner class Bridge {
        @JavascriptInterface fun onTrial(): Boolean = backups.onTrial

        @JavascriptInterface fun accept() = backups.accept()

        /** The restored backup does not show: the notes from before come back. */
        @JavascriptInterface
        fun reject(why: String) {
            thread {
                try {
                    backups.undo()
                    runOnUiThread {
                        news =
                            "Restauration refusée, cette sauvegarde est abîmée : $why. Tes notes d’avant sont revenues."
                        web.reload()
                    }
                } catch (e: Exception) {
                    Log.w("Folio", "retour arrière", e)
                }
            }
        }

        @JavascriptInterface fun reader(): String = reader.state

        @JavascriptInterface fun getReader() = reader.download()

        @JavascriptInterface fun readerLang(): String = reader.lang

        @JavascriptInterface fun readIn(tag: String, get: Boolean) = reader.use(tag, get)

        @JavascriptInterface
        fun read(batch: String) = reader.read(batch) { r -> runOnUiThread { js("folio.read($r)") } }

        @JavascriptInterface fun agenda(): Boolean = agenda.allowed

        @JavascriptInterface
        fun prepareRemoval(key: String): String =
            try {
                agenda.removal.prepare(key)
            } catch (e: RuntimeException) {
                Log.w("Folio", "Cannot verify calendar event", e)
                "null"
            }

        @JavascriptInterface
        fun viewOccurrence(key: String) {
            try {
                val intent = agenda.removal.view(key)
                runOnUiThread {
                    try {
                        if (intent != null) startActivity(intent)
                        else js("folio.calendarEditorUnavailable()")
                    } catch (e: ActivityNotFoundException) {
                        js("folio.calendarEditorUnavailable()")
                    } catch (e: SecurityException) {
                        js("folio.calendarEditorUnavailable()")
                    }
                }
            } catch (e: RuntimeException) {
                runOnUiThread { js("folio.calendarEditorUnavailable()") }
            }
        }

        @JavascriptInterface
        fun removeCalendarEvent(key: String): String {
            if (agenda.removal.writable) return agenda.removal.delete(key)
            runOnUiThread {
                if (calendarRequest == null) {
                    calendarRequest = key
                    requestPermissions(arrayOf(Manifest.permission.WRITE_CALENDAR), 3)
                }
            }
            return "permission"
        }

        @JavascriptInterface
        fun finishRemoval(key: String): String = agenda.removal.delete(key)

        // Keep a one-off title request separate from the background search index queue.
        @JavascriptInterface
        fun readCalendarTitle(request: Int, batch: String) =
            reader.read(batch) { result ->
                runOnUiThread { js("folio.calendarTitle($request,$result)") }
            }

        @JavascriptInterface
        fun openCalendarEditor(title: String, begin: Long, end: Long, allDay: Boolean) =
            runOnUiThread {
                val intent =
                    Intent(Intent.ACTION_INSERT, CalendarContract.Events.CONTENT_URI)
                        .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, begin)
                        .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, end)
                        .putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY, allDay)
                        .putExtra(CalendarContract.Events.TITLE, title)
                try {
                    startActivity(intent)
                } catch (e: ActivityNotFoundException) {
                    js("folio.calendarEditorUnavailable()")
                } catch (e: SecurityException) {
                    js("folio.calendarEditorUnavailable()")
                }
            }

        @JavascriptInterface
        fun askAgenda() = runOnUiThread {
            requestPermissions(arrayOf(Manifest.permission.READ_CALENDAR), 2)
        }

        @JavascriptInterface
        fun calendars(): String =
            try {
                agenda.calendars().toString()
            } catch (e: RuntimeException) {
                Log.w("Folio", "calendars", e)
                "null"
            }

        @JavascriptInterface
        fun events(ids: String, days: Int): String =
            try {
                agenda.events(JSONArray(ids), days)?.toString() ?: "null"
            } catch (e: Exception) {
                Log.w("Folio", "agenda", e)
                "null"
            }

        @JavascriptInterface
        fun load(): String {
            agenda.removal.reset()
            store.frozen = false
            return store.load()
        }

        /** Empty if everything is written, otherwise the error message. */
        @JavascriptInterface
        fun save(change: String): String =
            try {
                store.save(change)
                sync.later()
                ""
            } catch (e: Exception) {
                Log.e("Folio", "écriture", e)
                e.message ?: "erreur"
            }

        @JavascriptInterface fun zones(json: String) = runOnUiThread { ink.setZones(json) }

        @JavascriptInterface fun painted(changed: Boolean) = runOnUiThread { ink.painted(changed) }

        @JavascriptInterface fun rubbing(): Boolean = ink.erasing

        @JavascriptInterface fun cancel() = runOnUiThread { ink.cancel() }

        @JavascriptInterface fun fast(): Boolean = prefs.getBoolean("fast", true)

        @JavascriptInterface
        fun setFast(on: Boolean) {
            prefs.edit().putBoolean("fast", on).apply()
            runOnUiThread { if (on) ink.retry() else ink.wanted = false }
        }

        @JavascriptInterface fun refresh() = runOnUiThread { ink.refresh() }

        @JavascriptInterface fun restore() = runOnUiThread { chooseBackup() }

        // Android stops this process and removes this package's private data, not public Downloads.
        @JavascriptInterface
        fun clearLocalData(): Boolean {
            if (store.frozen) return false
            store.frozen = true
            val accepted =
                try {
                    getSystemService(ActivityManager::class.java).clearApplicationUserData()
                } catch (e: SecurityException) {
                    Log.e("Folio", "effacement refusé", e)
                    false
                }
            if (!accepted) store.frozen = false
            return accepted
        }

        @JavascriptInterface fun lastBackup(): String = backups.last

        @JavascriptInterface
        fun status(): String =
            "Minnis ${BuildConfig.VERSION_NAME} / ${Build.MODEL}, Android ${Build.VERSION.RELEASE} / WebView ${WebView.getCurrentWebViewPackage()?.versionName?.substringBefore('.')} / ${ink.status} / ${ink.pen}"

        @JavascriptInterface fun sync(): String = sync.state()

        @JavascriptInterface fun syncQr(): String = sync.qr()

        @JavascriptInterface
        fun syncDo(what: String) =
            when (what) {
                "start" -> sync.start()
                "now" -> sync.now()
                "renew" -> sync.renew()
                "stop" -> sync.stop()
                else -> Unit
            }

        @JavascriptInterface fun maj(): String = updater.state()

        @JavascriptInterface
        fun majDo(what: String) =
            when (what) {
                "check" -> updater.check()
                "go" -> updater.go()
                "daily" -> updater.setDaily(true)
                "manual" -> updater.setDaily(false)
                else -> Unit
            }

        @JavascriptInterface fun opsDone(ids: String) = sync.applied(ids)

        @JavascriptInterface fun syncLive(on: Boolean) = sync.setLive(on)

        @JavascriptInterface fun syncOff(ids: String) = sync.setOff(ids)

        @JavascriptInterface
        fun backup() {
            thread {
                try {
                    tell("Enregistré dans Téléchargements/Minnis : " + backups.write("manuel"))
                } catch (e: Exception) {
                    tell("Sauvegarde impossible : ${e.message}")
                }
            }
        }
    }
}
