package android.os.enote;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Rect;
import android.util.Log;
import java.io.File;
import java.io.FileOutputStream;

/** Imitation du composant Viwoods, version de test seulement : garde ce qui serait envoyé à l'écran. */
public class ENoteSetting {
    private static final ENoteSetting ME = new ENoteSetting();
    private Context context;
    private Bitmap source, sent;
    private boolean enabled, open;
    private int renders;

    public static ENoteSetting getInstance() { return ME; }
    public void setApplicationContext(Context c) { context = c; }
    public void initWriting() { log("init"); }
    public boolean setPictureMode(int m) { log("mode " + m); return true; }
    public void setRenderWritingDelayCount(int n) { }
    public void setWritingEnabled(boolean on) { enabled = on; log("actif " + on); }
    public void setWritingJavaBitmap(Bitmap b, int rotation, int x, int y) { source = b; }
    public void onWritingStart() {
        if (!enabled || source == null) throw new IllegalStateException("pas prêt");
        open = true; renders = 0;
        sent = Bitmap.createBitmap(source.getWidth(), source.getHeight(), Bitmap.Config.ARGB_8888);
        log("début");
    }
    public void renderWriting(Rect r) {
        if (!open) throw new IllegalStateException("renderWriting hors d'un trait");
        renders++;
        new Canvas(sent).drawBitmap(source, r, r, null);
    }
    public void onWritingEnd() {
        if (!open) return;
        open = false;
        log("fin " + renders);
        try (FileOutputStream o = new FileOutputStream(new File(context.getExternalFilesDir(null), "enote.png"))) {
            sent.compress(Bitmap.CompressFormat.PNG, 100, o);
        } catch (Exception e) { log(e.toString()); }
    }
    private static void log(String s) { Log.i("FauxEnote", s); }
}
