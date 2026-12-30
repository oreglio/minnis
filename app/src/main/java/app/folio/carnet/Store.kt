package app.folio.carnet

import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.max

/** Un enregistrement par tâche, réunion, bloc de tracés ou réglage : clé -> JSON. */
class Store(context: Context) : SQLiteOpenHelper(context, "folio.db", null, 2) {
    init { setWriteAheadLoggingEnabled(true) }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL("CREATE TABLE rec(k TEXT PRIMARY KEY, v TEXT NOT NULL, at INTEGER NOT NULL) WITHOUT ROWID")
        onUpgrade(db, 1, 2)
    }

    /** sent : la version de chaque enregistrement déjà reçue par le serveur de synchro. */
    override fun onUpgrade(db: SQLiteDatabase, old: Int, new: Int) = db.execSQL("CREATE TABLE sent(k TEXT PRIMARY KEY, at INTEGER NOT NULL) WITHOUT ROWID")

    /** [["clé", valeur], …] ; les valeurs sont déjà du JSON. */
    fun load(): String {
        val out = StringBuilder("[")
        readableDatabase.rawQuery("SELECT k, v FROM rec", null).use { c ->
            while (c.moveToNext()) {
                if (out.length > 1) out.append(',')
                out.append('[').append(JSONObject.quote(c.getString(0))).append(',').append(c.getString(1)).append(']')
            }
        }
        return out.append(']').toString()
    }

    fun isEmpty() = readableDatabase.rawQuery("SELECT 1 FROM rec LIMIT 1", null).use { it.count == 0 }

    /** Une restauration vient de tout remplacer : la page encore ouverte ne doit plus rien écrire avant d'avoir relu. */
    @Volatile var frozen = false

    /** {put: [[clé, texte JSON], …], del: [clé, …]} : tout ou rien. */
    @Synchronized fun save(change: String) {
        if (frozen) return
        val j = JSONObject(change)
        write(j.getJSONArray("put"), j.getJSONArray("del"), false)
    }

    @Synchronized fun replace(all: JSONArray) { frozen = true; try { write(all, JSONArray(), true) } catch (e: Throwable) { frozen = false; throw e } }

    private fun write(put: JSONArray, del: JSONArray, clear: Boolean) {
        val db = writableDatabase
        // Toujours croissant, même si l'heure recule : deux versions d'un enregistrement n'ont jamais la même date
        val now = max(System.currentTimeMillis(), db.compileStatement("SELECT max(coalesce((SELECT max(at) FROM rec),0), coalesce((SELECT max(at) FROM sent),0))").use { it.simpleQueryForLong() } + 1)
        db.beginTransaction()
        try {
            if (clear) db.execSQL("DELETE FROM rec")
            db.compileStatement("INSERT OR REPLACE INTO rec VALUES(?,?,?)").use { s ->
                for (i in 0 until put.length()) {
                    val r = put.getJSONArray(i)
                    s.bindString(1, r.getString(0)); s.bindString(2, r.get(1).toString()); s.bindLong(3, now)
                    s.executeInsert()
                }
            }
            db.compileStatement("DELETE FROM rec WHERE k=?").use { s ->
                for (i in 0 until del.length()) { s.bindString(1, del.getString(i)); s.executeUpdateDelete() }
            }
            db.setTransactionSuccessful()
        } finally {
            db.endTransaction()
        }
    }

    /**
     * Ce qui diffère du serveur, vu d'un seul tenant : [emit] reçoit clé et valeur, null si l'enregistrement a disparu.
     * La fiche « meta » change à chaque page tournée : [meta] n'en garde que l'utile, comparé par empreinte.
     * Rend la liste à donner à [markSent] une fois l'envoi accepté.
     */
    @Synchronized fun changes(full: Boolean, keep: (String) -> Boolean, meta: (String) -> String, emit: (String, String?) -> Unit): List<Pair<String, Long>> {
        val out = ArrayList<Pair<String, Long>>()
        val db = readableDatabase
        val sent = HashMap<String, Long>()
        if (!full) db.rawQuery("SELECT k, at FROM sent", null).use { while (it.moveToNext()) sent[it.getString(0)] = it.getLong(1) }
        val todo = ArrayList<Pair<String, Long>>()
        db.rawQuery("SELECT k, at FROM rec", null).use { while (it.moveToNext()) { val k = it.getString(0); if (keep(k)) { val was = sent.remove(k); if (k == "meta" || was != it.getLong(1)) todo.add(k to (if (k == "meta") was ?: 0 else it.getLong(1))) } } }
        for ((k, at) in todo) {
            var v = db.rawQuery("SELECT v FROM rec WHERE k=?", arrayOf(k)).use { it.moveToFirst(); it.getString(0) }
            var mark = at
            if (k == "meta") { v = meta(v); mark = Vault.stamp(v); if (mark == at) continue }
            emit(k, v); out.add(k to mark)
        }
        for (k in sent.keys) { emit(k, null); out.add(k to -1L) }
        return out
    }

    @Synchronized fun markSent(l: List<Pair<String, Long>>, full: Boolean) {
        val db = writableDatabase
        db.beginTransaction()
        try {
            if (full) db.execSQL("DELETE FROM sent")
            for ((k, at) in l) if (at == -1L) db.execSQL("DELETE FROM sent WHERE k=?", arrayOf(k)) else db.execSQL("INSERT OR REPLACE INTO sent VALUES(?,?)", arrayOf<Any>(k, at))
            db.setTransactionSuccessful()
        } finally { db.endTransaction() }
    }
}
