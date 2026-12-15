package at.tbtransport.app;

import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.graphics.Bitmap;
import android.hardware.usb.UsbDevice;
import android.hardware.usb.UsbDeviceConnection;
import android.hardware.usb.UsbManager;
import android.os.Build;
import android.util.Base64;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import at.tbtransport.tbscan.NativeScanner;

/* "🖨 Зі сканера": сканує сторінку на Canon LiDE 210 (USB-C / OTG) і віддає сторінці JPEG.
   Драйвер – SANE genesys, зібраний у репозиторії TarasBek/tb-scan (libtbscan.so). */
@CapacitorPlugin(name = "TbScanner")
public class TbScannerPlugin extends Plugin {

    private static final String ACTION_USB_PERMISSION = "at.tbtransport.app.USB_PERMISSION";
    private static final int CANON_VENDOR = 0x04a9;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private volatile boolean busy = false;

    private UsbManager usb() { return (UsbManager) getContext().getSystemService(Context.USB_SERVICE); }

    private UsbDevice findScanner() {
        UsbManager u = usb();
        if (u == null) return null;
        for (UsbDevice d : u.getDeviceList().values()) if (d.getVendorId() == CANON_VENDOR) return d;
        return null;
    }

    @PluginMethod
    public void status(PluginCall call) {
        JSObject r = new JSObject();
        boolean ok = NativeScanner.load();
        r.put("available", ok);
        if (!ok) r.put("error", NativeScanner.loadError());
        UsbDevice d = findScanner();
        r.put("connected", d != null);
        if (d != null) r.put("name", d.getProductName());
        call.resolve(r);
    }

    @PluginMethod
    public void scan(PluginCall call) {
        if (!NativeScanner.load()) { call.reject("Драйвер сканера недоступний на цьому телефоні", "NO_DRIVER"); return; }
        if (busy) { call.reject("Сканер уже працює", "BUSY"); return; }
        UsbDevice d = findScanner();
        if (d == null) { call.reject("Сканер не підключено. Підключи Canon LiDE 210 через адаптер USB-C (OTG).", "NO_DEVICE"); return; }
        if (usb().hasPermission(d)) { doScan(call); return; }

        final Context ctx = getContext();
        BroadcastReceiver r = new BroadcastReceiver() {
            @Override
            public void onReceive(Context c, Intent intent) {
                try { ctx.unregisterReceiver(this); } catch (Exception ignored) {}
                if (intent.getBooleanExtra(UsbManager.EXTRA_PERMISSION_GRANTED, false)) doScan(call);
                else call.reject("Доступ до сканера не надано", "DENIED");
            }
        };
        IntentFilter f = new IntentFilter(ACTION_USB_PERMISSION);
        if (Build.VERSION.SDK_INT >= 33) ctx.registerReceiver(r, f, Context.RECEIVER_NOT_EXPORTED);
        else ctx.registerReceiver(r, f);
        Intent i = new Intent(ACTION_USB_PERMISSION).setPackage(ctx.getPackageName());
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0);
        usb().requestPermission(d, PendingIntent.getBroadcast(ctx, 0, i, flags));
    }

    @PluginMethod
    public void log(PluginCall call) {
        File log = new File(getContext().getFilesDir(), "scan-log.txt");
        String text;
        try { text = new String(Files.readAllBytes(log.toPath()), StandardCharsets.UTF_8); }
        catch (IOException e) { text = ""; }
        if (text.length() > 30000) text = text.substring(text.length() - 30000);
        JSObject r = new JSObject();
        r.put("text", text);
        call.resolve(r);
    }

    private void doScan(PluginCall call) {
        final int dpi = call.getInt("dpi", 200);
        final boolean color = Boolean.TRUE.equals(call.getBoolean("color", true));
        busy = true;
        worker.submit(() -> {
            try {
                Context ctx = getContext();
                UsbDevice d = findScanner();
                if (d == null) throw new ScanError("Сканер від'єднано", "NO_DEVICE");
                UsbDeviceConnection conn = usb().openDevice(d);
                if (conn == null) throw new ScanError("Android не відкрив USB-з'єднання зі сканером", "USB");
                File confDir = new File(ctx.getFilesDir(), "sane.d");
                if (!confDir.exists()) confDir.mkdirs();
                try (InputStream in = ctx.getAssets().open("genesys.conf");
                     OutputStream out = new FileOutputStream(new File(confDir, "genesys.conf"))) { copy(in, out); }
                File pnm = new File(ctx.getCacheDir(), "tbscan.pnm");
                pnm.delete();
                String err;
                try {
                    err = NativeScanner.scan(conn.getFileDescriptor(), pnm.getAbsolutePath(), dpi, color,
                            confDir.getAbsolutePath(), ctx.getFilesDir().getAbsolutePath(),
                            new File(ctx.getFilesDir(), "scan-log.txt").getAbsolutePath());
                } finally {
                    conn.close();
                }
                if (err != null) throw new ScanError(err, "SCAN");
                byte[] jpeg = pnmToJpeg(pnm);
                pnm.delete();
                JSObject r = new JSObject();
                r.put("base64", Base64.encodeToString(jpeg, Base64.NO_WRAP));
                r.put("mime", "image/jpeg");
                r.put("name", "Scan_" + new SimpleDateFormat("yyyy-MM-dd_HH-mm-ss", Locale.US).format(new Date()) + ".jpg");
                call.resolve(r);
            } catch (ScanError e) {
                call.reject(e.getMessage(), e.code);
            } catch (Throwable t) {
                call.reject(t.getClass().getSimpleName() + ": " + t.getMessage(), "ERROR");
            } finally {
                busy = false;
            }
        });
    }

    private static final class ScanError extends Exception {
        final String code;
        ScanError(String m, String code) { super(m); this.code = code; }
    }

    private static byte[] pnmToJpeg(File pnm) throws IOException {
        try (InputStream in = new BufferedInputStream(new FileInputStream(pnm), 1 << 16)) {
            String magic = token(in);
            int w = Integer.parseInt(token(in));
            int h = Integer.parseInt(token(in));
            int max = Integer.parseInt(token(in));
            boolean rgb = "P6".equals(magic);
            if (max != 255 || (!rgb && !"P5".equals(magic))) throw new IOException("Непідтримуваний формат скану");
            int bpp = rgb ? 3 : 1;
            Bitmap bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
            byte[] row = new byte[w * bpp];
            int[] px = new int[w];
            for (int y = 0; y < h; y++) {
                int off = 0;
                while (off < row.length) {
                    int n = in.read(row, off, row.length - off);
                    if (n < 0) throw new IOException("Файл скану обрізаний");
                    off += n;
                }
                if (rgb) {
                    for (int x = 0, i = 0; x < w; x++, i += 3)
                        px[x] = 0xFF000000 | ((row[i] & 0xFF) << 16) | ((row[i + 1] & 0xFF) << 8) | (row[i + 2] & 0xFF);
                } else {
                    for (int x = 0; x < w; x++) { int g = row[x] & 0xFF; px[x] = 0xFF000000 | (g << 16) | (g << 8) | g; }
                }
                bmp.setPixels(px, 0, w, 0, y, w, 1);
            }
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            bmp.compress(Bitmap.CompressFormat.JPEG, 85, out);
            bmp.recycle();
            return out.toByteArray();
        }
    }

    private static String token(InputStream in) throws IOException {
        StringBuilder sb = new StringBuilder();
        int c;
        while ((c = in.read()) != -1) {
            if (c == '#') { while ((c = in.read()) != -1 && c != '\n') { } continue; }
            if (Character.isWhitespace(c)) { if (sb.length() > 0) break; else continue; }
            sb.append((char) c);
        }
        return sb.toString();
    }

    private static void copy(InputStream in, OutputStream out) throws IOException {
        byte[] buf = new byte[1 << 16];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
    }
}
