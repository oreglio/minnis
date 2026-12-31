package app.folio.carnet

import android.app.Activity
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.content.pm.PackageInstaller
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import android.util.Log
import java.io.File
import java.io.IOException
import java.security.MessageDigest
import java.util.concurrent.Executors
import java.util.concurrent.RejectedExecutionException
import org.json.JSONArray
import org.json.JSONObject

/**
 * Updates: from the sync server of a private app, or from the releases of the public one. Never
 * both. Nothing is downloaded without a tap; Android itself refuses a file signed with another key.
 */
class Updater(
    private val act: Activity,
    private val sync: Sync,
    private val before: () -> Unit,
    private val changed: () -> Unit,
) {
    private val releases = Releases(BuildConfig.UPDATE_URL)
    private val open = BuildConfig.SYNC_URL.isEmpty() && releases.set
    private val linked
        get() = open || sync.linked

    private val prefs = act.getSharedPreferences("maj", Context.MODE_PRIVATE)
    private val line = Executors.newSingleThreadExecutor()
    private val dir = File(act.cacheDir, "maj")
    /**
     * "", ask (question sent), none, new, down, wait (Android's turn), allow (permission to give),
     * err
     */
    @Volatile private var st = ""
    @Volatile private var pct = 0
    @Volatile private var err = ""
    @Volatile private var found: JSONObject? = null
    @Volatile private var busy = false
    private var asked = false
    /** Current request: the answer to an older one does not count. */
    @Volatile private var turn = 0

    private val ear =
        object : BroadcastReceiver() {
            override fun onReceive(c: Context, i: Intent) {
                if (i.getIntExtra(PackageInstaller.EXTRA_SESSION_ID, 0) != turn) return
                when (
                    val s =
                        i.getIntExtra(
                            PackageInstaller.EXTRA_STATUS,
                            PackageInstaller.STATUS_FAILURE,
                        )
                ) {
                    PackageInstaller.STATUS_PENDING_USER_ACTION -> {
                        @Suppress("DEPRECATION")
                        val ask = i.getParcelableExtra<Intent>(Intent.EXTRA_INTENT)
                        try {
                            act.startActivity(ask!!)
                        } catch (e: Exception) {
                            fail("Android n’a pas ouvert la confirmation.", e)
                        }
                    }
                    PackageInstaller.STATUS_SUCCESS -> set("none")
                    PackageInstaller.STATUS_FAILURE_ABORTED -> set("new")
                    else -> {
                        Log.w(
                            "Folio",
                            "mise à jour $s ${i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE)}",
                        )
                        fail(
                            when (s) {
                                PackageInstaller.STATUS_FAILURE_BLOCKED ->
                                    "Android a bloqué l’installation, sans doute Play Protect."
                                PackageInstaller.STATUS_FAILURE_STORAGE ->
                                    "Pas assez de place sur la tablette."
                                PackageInstaller.STATUS_FAILURE_CONFLICT,
                                PackageInstaller.STATUS_FAILURE_INVALID,
                                PackageInstaller.STATUS_FAILURE_INCOMPATIBLE ->
                                    "Android refuse ce fichier."
                                else -> "L’installation a échoué."
                            }
                        )
                    }
                }
            }
        }

    init {
        val f = IntentFilter(DONE)
        if (Build.VERSION.SDK_INT >= 33) act.registerReceiver(ear, f, Context.RECEIVER_NOT_EXPORTED)
        else
            @Suppress("UnspecifiedRegisterReceiverFlag")
            act.registerReceiver(ear, f, "${act.packageName}.MAJ", null)
        // Left over from an update done or given up
        line.execute {
            val i = act.packageManager.packageInstaller
            for (s in i.mySessions) try {
                i.abandonSession(s.sessionId)
            } catch (e: Exception) {
                Unit
            }
            dir.deleteRecursively()
        }
    }

    /** Empty when this app has nowhere to get updates from. */
    fun state(): String =
        if (!open && BuildConfig.SYNC_URL.isEmpty()) ""
        else JSONObject()
            .put("st", st)
            .put("pct", pct)
            .put("err", err)
            .put("on", linked)
            .put("src", if (open) "github" else "server")
            .put("auto", daily)
            .put("v", BuildConfig.VERSION_NAME)
            .apply {
                found?.let {
                    put("name", it.optString("name"))
                        .put("notes", it.optJSONArray("notes") ?: JSONArray())
                        .put("size", it.optLong("size"))
                }
            }
            .toString()

    private fun set(s: String) {
        st = s
        changed()
    }

    private fun fail(m: String, e: Exception? = null) {
        if (e != null) Log.w("Folio", "mise à jour", e)
        err = m
        set("err")
    }

    private fun run(f: () -> Unit) {
        try {
            busy = true
            line.execute {
                try {
                    f()
                } finally {
                    busy = false
                }
            }
        } catch (e: RejectedExecutionException) {
            busy = false
        }
    }

    private val daily
        get() = prefs.getBoolean("daily", false)

    fun setDaily(v: Boolean) {
        prefs.edit().putBoolean("daily", v).commit()
        changed()
    }

    /**
     * On opening, silent without a network: every six hours at most for a private app. The public
     * one asks nothing by itself, unless told to, and then once a day.
     */
    fun wake() {
        if (st == "allow" && act.packageManager.canRequestPackageInstalls()) return go()
        if (
            !linked ||
                open && !daily ||
                busy ||
                st == "wait" ||
                (asked || open) &&
                    System.currentTimeMillis() - prefs.getLong("at", 0) <
                        (if (open) 24 else 6) * 3600_000L
        )
            return
        check(true)
    }

    fun check(quiet: Boolean = false) = run {
        if (!linked) return@run
        if (!quiet) set("ask")
        try {
            val j =
                if (open) releases.latest(BuildConfig.VERSION_NAME)
                else
                    sync.asker().json("/api/minnis/").takeIf {
                        it.optInt("code") > BuildConfig.VERSION_CODE
                    }
            asked = true
            prefs.edit().putLong("at", System.currentTimeMillis()).apply()
            found = j
            set(if (j != null) "new" else "none")
        } catch (e: Exception) {
            if (quiet) Log.i("Folio", "mise à jour : ${e.javaClass.simpleName}")
            else
                fail(
                    if (e is Courier.Refused) "Le serveur ne répond pas comme prévu (${e.status})."
                    else "Pas de réseau.",
                    e,
                )
        }
    }

    fun go() {
        if (busy || found == null) return
        if (!act.packageManager.canRequestPackageInstalls()) {
            set("allow")
            act.runOnUiThread {
                try {
                    act.startActivity(
                        Intent(
                            Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:${act.packageName}"),
                        )
                    )
                } catch (e: Exception) {
                    fail(
                        "Autorise Minnis dans les réglages Android, à Installer des applis inconnues.",
                        e,
                    )
                }
            }
            return
        }
        run {
            val j = found ?: return@run
            val f = File(dir, "folio.apk")
            try {
                if (!f.exists() || sum(f) != j.getString("sha")) {
                    pct = 0
                    set("down")
                    dir.mkdirs()
                    val size = j.getLong("size")
                    if (size !in 1..MOST) throw IOException("taille $size")
                    val seen = { n: Long ->
                        val p = (n * 10 / size).toInt() * 10
                        if (p != pct) {
                            pct = p
                            changed()
                        }
                    }
                    if (open) releases.file(j.getString("from"), f, size, seen)
                    else sync.asker().file("/api/minnis/", "/apk", f, size, seen)
                    if (sum(f) != j.getString("sha")) {
                        f.delete()
                        return@run fail("Le téléchargement est abîmé. Réessaie.")
                    }
                }
                same(f, j)?.let {
                    f.delete()
                    return@run fail(it)
                }
                try {
                    before()
                } catch (e: Exception) {
                    return@run fail(
                        "La copie de sécurité a échoué : rien n’a été installé. Libère de la place, puis réessaie.",
                        e,
                    )
                }
                set("wait")
                install(f)
            } catch (e: Exception) {
                fail(
                    if (e is IOException) "Téléchargement interrompu. Réessaie."
                    else "Mise à jour impossible : ${e.javaClass.simpleName}",
                    e,
                )
            }
        }
    }

    private fun sum(f: File): String {
        val d = MessageDigest.getInstance("SHA-256")
        f.inputStream().use { i ->
            val b = ByteArray(65536)
            while (true) {
                val n = i.read(b)
                if (n < 0) break
                d.update(b, 0, n)
            }
        }
        return Vault.hex(d.digest())
    }

    /** Android checks it too; this is to say it clearly before handing over. */
    private fun same(f: File, j: JSONObject): String? {
        val pm = act.packageManager
        val k = PackageManager.GET_SIGNING_CERTIFICATES
        val a =
            pm.getPackageArchiveInfo(f.path, k) ?: return "Ce fichier n’est pas une application."
        val mine = pm.getPackageInfo(act.packageName, k)
        if (
            a.packageName != act.packageName ||
                a.versionName != j.getString("name") ||
                j.has("code") && a.longVersionCode != j.getLong("code") ||
                a.longVersionCode <= BuildConfig.VERSION_CODE
        )
            return "Ce fichier n’est pas la bonne version de Minnis."
        if (
            a.signingInfo == null ||
                a.signingInfo?.apkContentsSigners?.toSet() !=
                    mine.signingInfo?.apkContentsSigners?.toSet()
        )
            return "Ce fichier n’est pas signé par Minnis : refusé."
        return null
    }

    private fun install(f: File) {
        val i = act.packageManager.packageInstaller
        val p =
            PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL).apply {
                setAppPackageName(act.packageName)
                setSize(f.length())
                if (Build.VERSION.SDK_INT >= 31)
                    setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED)
            }
        val old = turn
        val id = i.createSession(p)
        turn = id
        if (old != 0)
            try {
                i.abandonSession(old)
            } catch (e: Exception) {
                Unit
            }
        try {
            i.openSession(id).use { s ->
                s.openWrite("folio", 0, f.length()).use { o ->
                    f.inputStream().use { it.copyTo(o) }
                    s.fsync(o)
                }
                val back =
                    PendingIntent.getBroadcast(
                        act,
                        id,
                        Intent(DONE).setPackage(act.packageName),
                        PendingIntent.FLAG_UPDATE_CURRENT or
                            (if (Build.VERSION.SDK_INT >= 31) PendingIntent.FLAG_MUTABLE else 0),
                    )
                s.commit(back.intentSender)
            }
        } catch (e: Exception) {
            try {
                i.abandonSession(id)
            } catch (x: Exception) {
                Unit
            }
            throw e
        }
    }

    fun close() {
        act.unregisterReceiver(ear)
        line.shutdown()
    }

    private companion object {
        const val DONE = "app.folio.carnet.MAJ"
        const val MOST = 200L shl 20
    }
}
