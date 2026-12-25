package at.tbtransport.app;

import android.app.Activity;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.util.Base64;

import androidx.activity.result.ActivityResult;
import androidx.activity.result.ActivityResultLauncher;
import androidx.activity.result.IntentSenderRequest;
import androidx.activity.result.contract.ActivityResultContracts;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.documentscanner.GmsDocumentScanner;
import com.google.mlkit.vision.documentscanner.GmsDocumentScannerOptions;
import com.google.mlkit.vision.documentscanner.GmsDocumentScanning;
import com.google.mlkit.vision.documentscanner.GmsDocumentScanningResult;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/* "📄 Сканувати": the phone finds the sheet (receipt, CMR), crops it, straightens it and cleans it up like a scanner.
   Google ML Kit Document Scanner – free, runs on the phone (its parts come once through Google Play services).
   scan({pages}) gives back {pages:[dataURL jpeg, ...]}; cancelled → {pages:[]}. */
@CapacitorPlugin(name = "TbDocScan")
public class TbDocScanPlugin extends Plugin {

    private ActivityResultLauncher<IntentSenderRequest> launcher;
    private PluginCall pending;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    @Override
    public void load() {
        launcher = getActivity().registerForActivityResult(new ActivityResultContracts.StartIntentSenderForResult(), this::done);
    }

    @PluginMethod
    public void scan(PluginCall call) {
        if (pending != null) { call.reject("busy"); return; }
        int max = Math.max(1, Math.min(10, call.getInt("pages", 1)));
        GmsDocumentScannerOptions o = new GmsDocumentScannerOptions.Builder()
            .setGalleryImportAllowed(call.getBoolean("gallery", true))
            .setPageLimit(max)
            .setResultFormats(GmsDocumentScannerOptions.RESULT_FORMAT_JPEG)
            .setScannerMode(GmsDocumentScannerOptions.SCANNER_MODE_FULL)
            .build();
        GmsDocumentScanner s = GmsDocumentScanning.getClient(o);
        pending = call;
        s.getStartScanIntent(getActivity())
            .addOnSuccessListener(is -> {
                try { launcher.launch(new IntentSenderRequest.Builder(is).build()); }
                catch (Exception e) { fail("start_failed", e); }
            })
            .addOnFailureListener(e -> fail("unsupported", e));
    }

    private void fail(String code, Exception e) {
        PluginCall c = pending; pending = null;
        if (c != null) c.reject(code + ": " + (e != null ? e.getMessage() : ""), code);
    }

    private void done(ActivityResult r) {
        final PluginCall c = pending; pending = null;
        if (c == null) return;
        if (r.getResultCode() != Activity.RESULT_OK || r.getData() == null) { JSObject o = new JSObject(); o.put("pages", new JSArray()); c.resolve(o); return; }
        final GmsDocumentScanningResult res = GmsDocumentScanningResult.fromActivityResultIntent(r.getData());
        worker.execute(() -> {
            try {
                JSArray out = new JSArray();
                if (res != null && res.getPages() != null) for (GmsDocumentScanningResult.Page p : res.getPages()) {
                    String d = jpeg(p.getImageUri());
                    if (d != null) out.put(d);
                }
                JSObject o = new JSObject(); o.put("pages", out); c.resolve(o);
            } catch (Exception e) { c.reject("read_failed: " + e.getMessage(), "read_failed"); }
        });
    }

    /* the page as a JPEG no bigger than 2200 px – sharp enough for CMR text, light enough for Google Drive */
    private String jpeg(Uri u) throws Exception {
        BitmapFactory.Options b = new BitmapFactory.Options(); b.inJustDecodeBounds = true;
        try (InputStream in = getContext().getContentResolver().openInputStream(u)) { BitmapFactory.decodeStream(in, null, b); }
        int side = Math.max(b.outWidth, b.outHeight), sample = 1;
        while (side / (sample * 2) >= 2200) sample *= 2;
        BitmapFactory.Options d = new BitmapFactory.Options(); d.inSampleSize = sample;
        Bitmap bm;
        try (InputStream in = getContext().getContentResolver().openInputStream(u)) { bm = BitmapFactory.decodeStream(in, null, d); }
        if (bm == null) return null;
        int big = Math.max(bm.getWidth(), bm.getHeight());
        if (big > 2200) { float k = 2200f / big; Bitmap s = Bitmap.createScaledBitmap(bm, Math.round(bm.getWidth() * k), Math.round(bm.getHeight() * k), true); if (s != bm) bm.recycle(); bm = s; }
        ByteArrayOutputStream os = new ByteArrayOutputStream();
        bm.compress(Bitmap.CompressFormat.JPEG, 85, os); bm.recycle();
        return "data:image/jpeg;base64," + Base64.encodeToString(os.toByteArray(), Base64.NO_WRAP);
    }
}
