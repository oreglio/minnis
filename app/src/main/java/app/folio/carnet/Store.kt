package app.folio.carnet

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import kotlin.math.max
import org.json.JSONArray
import org.json.JSONObject

/** One record per task, meeting, block of strokes or setting: key -> JSON. */
class Store(context: Context) : SQLiteOpenHelper(context, "folio.db", null, 2) {
    init {
        setWriteAheadLoggingEnabled(true)
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            "CREATE TABLE rec(k TEXT PRIMARY KEY, v TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID"
        )
        onUpgrade(db, 1, 2)
    }

    /** sent: the version of each record the sync server already has. */
    override fun onUpgrade(db: SQLiteDatabase, old: Int, new: Int) =
        db.execSQL("CREATE TABLE sent(k TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID")

    /** [["key", value], …]; values are already JSON. */
    fun load(): String {
        val out = StringBuilder("[")
        readableDatabase.rawQuery("SELECT k, v FROM rec", null).use { c ->
            while (c.moveToNext()) {
                if (out.length > 1) out.append(',')
                out.append('[')
                    .append(JSONObject.quote(c.getString(0)))
                    .append(',')
                    .append(c.getString(1))
                    .append(']')
            }
        }
        return out.append(']').toString()
    }

    fun isEmpty() =
        readableDatabase.rawQuery("SELECT 1 FROM rec LIMIT 1", null).use { it.count == 0 }

    /**
     * A restore has just replaced everything: the page still open must not write anything before
     * reading again.
     */
    @Volatile var frozen = false

    /** {put: [[key, JSON text], …], del: [key, …]}: all or nothing. */
    @Synchronized
    fun save(change: String) {
        if (frozen) return
        val j = JSONObject(change)
        write(j.getJSONArray("put"), j.getJSONArray("del"), false)
    }

    @Synchronized
    fun replace(all: JSONArray) {
        frozen = true
        try {
            write(all, JSONArray(), true)
        } catch (e: Throwable) {
            frozen = false
            throw e
        }
    }

    private fun write(put: JSONArray, del: JSONArray, clear: Boolean) {
        val db = writableDatabase
        // Always growing, even if the clock goes back: two versions of a record never have the same
        // date
        val now =
            max(
                System.currentTimeMillis(),
                db.compileStatement(
                        "SELECT max(coalesce((SELECT max(at) FROM rec),0), coalesce((SELECT max(at) FROM sent),0))"
                    )
                    .use { it.simpleQueryForLong() } + 1,
            )
        db.beginTransaction()
        try {
            if (clear) db.execSQL("DELETE FROM rec")
            db.compileStatement("INSERT OR REPLACE INTO rec VALUES(?,?,?)").use { s ->
                for (i in 0 until put.length()) {
                    val r = put.getJSONArray(i)
                    s.bindString(1, r.getString(0))
                    s.bindString(2, r.get(1).toString())
                    s.bindLong(3, now)
                    s.executeInsert()
                }
            }
            db.compileStatement("DELETE FROM rec WHERE k=?").use { s ->
                for (i in 0 until del.length()) {
                    s.bindString(1, del.getString(i))
                    s.executeUpdateDelete()
                }
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    /**
     * What differs from the server, seen as a whole: [emit] receives key and value, null if the
     * record is gone. The "meta" record changes at every page turned: [meta] keeps only what
     * matters, compared by fingerprint. Returns the list to give to [markSent] once the upload is
     * accepted.
     */
    @Synchronized
    fun changes(
        full: Boolean,
        keep: (String) -> Boolean,
        meta: (String) -> String,
        emit: (String, String?) -> Unit,
    ): List<Pair<String, Long>> {
        val out = ArrayList<Pair<String, Long>>()
        val db = readableDatabase
        val sent = HashMap<String, Long>()
        if (!full)
            db.rawQuery("SELECT k, at FROM sent", null).use {
                while (it.moveToNext()) sent[it.getString(0)] = it.getLong(1)
            }
        val todo = ArrayList<Pair<String, Long>>()
        db.rawQuery("SELECT k, at FROM rec", null).use {
            while (it.moveToNext()) {
                val k = it.getString(0)
                if (keep(k)) {
                    val was = sent.remove(k)
                    if (k == "meta" || was != it.getLong(1))
                        todo.add(k to (if (k == "meta") was ?: 0 else it.getLong(1)))
                }
            }
        }
        for ((k, at) in todo) {
            var v =
                db.rawQuery("SELECT v FROM rec WHERE k=?", arrayOf(k)).use {
                    it.moveToFirst()
                    it.getString(0)
                }
            var mark = at
            if (k == "meta") {
                v = meta(v)
                mark = Vault.stamp(v)
                if (mark == at) continue
            }
            emit(k, v)
            out.add(k to mark)
        }
        for (k in sent.keys) {
            emit(k, null)
            out.add(k to -1L)
        }
        return out
    }

    @Synchronized
    fun markSent(l: List<Pair<String, Long>>, full: Boolean) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            if (full) db.execSQL("DELETE FROM sent")
            for ((k, at) in l) if (at == -1L) db.execSQL("DELETE FROM sent WHERE k=?", arrayOf(k))
            else db.execSQL("INSERT OR REPLACE INTO sent VALUES(?,?)", arrayOf<Any>(k, at))
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }
}
