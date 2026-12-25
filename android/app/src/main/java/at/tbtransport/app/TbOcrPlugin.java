package at.tbtransport.app;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Rect;
import android.util.Base64;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;

/* «Сканувати чек»: reads the text of a receipt photo on the phone itself (Google ML Kit, works offline, nothing is sent anywhere).
   Gives back the whole text and every line with its place on the photo; the page finds the sum, date, litres and VAT in it. */
@CapacitorPlugin(name = "TbOcr")
public class TbOcrPlugin extends Plugin {

    @PluginMethod
    public void read(PluginCall call) {
        String b64 = call.getString("data");
        if (b64 == null || b64.isEmpty()) { call.reject("no_data"); return; }
        int c = b64.indexOf(',');
        if (b64.startsWith("data:") && c > 0) b64 = b64.substring(c + 1);
        Bitmap bm;
        try {
            byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
            bm = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
        } catch (Exception e) { call.reject("bad_image", e); return; }
        if (bm == null) { call.reject("bad_image"); return; }
        final TextRecognizer r = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
        r.process(InputImage.fromBitmap(bm, 0))
            .addOnSuccessListener(t -> {
                JSObject o = new JSObject();
                o.put("text", t.getText());
                JSArray lines = new JSArray();
                for (Text.TextBlock b : t.getTextBlocks()) {
                    for (Text.Line l : b.getLines()) {
                        JSObject x = new JSObject();
                        x.put("t", l.getText());
                        Rect bb = l.getBoundingBox();
                        if (bb != null) { x.put("x", bb.left); x.put("y", bb.top); x.put("w", bb.width()); x.put("h", bb.height()); }
                        lines.put(x);
                    }
                }
                o.put("lines", lines);
                o.put("w", bm.getWidth());
                call.resolve(o);
                r.close();
            })
            .addOnFailureListener(e -> { call.reject(String.valueOf(e.getMessage())); r.close(); });
    }
}
