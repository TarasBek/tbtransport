package at.tbtransport.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.location.LocationRequest;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.util.Log;
import androidx.core.app.NotificationCompat;
import androidx.core.app.ServiceCompat;
import androidx.core.content.ContextCompat;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

/* «Свої на трасі» while the app is closed: every 5, 15 or 30 minutes the last position goes to Supabase (function tb_ping).
   The answer lists friends who have just come close; they are shown as a notification.
   Runs only while the person has switched it on, always with a visible notification that has a «stop» button.
   It signs in with a key that can do nothing except tb_ping (table tb_devices), not with the account itself. */
public class NearbyService extends Service implements LocationListener {

    static final String PREFS = "tb_nearby";
    static final String ACTION_STOP = "at.tbtransport.app.NEARBY_STOP";
    private static final long STILL = 30 * 60_000L; /* standing still: once in half an hour is enough */
    private long every = 0; /* chosen by the person: 5, 15 or 30 minutes */
    private volatile boolean stillSent = false;
    private static final String CH_BG = "tb_nearby_bg", CH_NEAR = "tb_nearby";
    private static final int ID_BG = 7101;

    private final ExecutorService net = Executors.newSingleThreadExecutor();
    private LocationManager lm;
    private boolean listening = false;
    private volatile boolean sending = false;
    private volatile long sentAt = 0;
    private volatile Location sentLoc = null;

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, MODE_PRIVATE); }

    static boolean mayLocate(Context c) {
        return ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
            || ContextCompat.checkSelfPermission(c, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED;
    }

    /* call only while the app is on the screen: Android allows starting this kind of service only then */
    static boolean startIfOn(Context c) {
        if (!prefs(c).getBoolean("on", false) || !mayLocate(c)) return false;
        try { ContextCompat.startForegroundService(c, new Intent(c, NearbyService.class)); return true; }
        catch (Exception e) { Log.w("TbNearby", "start", e); return false; }
    }

    static void switchOff(Context c) {
        prefs(c).edit().putBoolean("on", false).remove("key").apply();
        c.stopService(new Intent(c, NearbyService.class));
    }

    @Override public IBinder onBind(Intent i) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        channels();
        try {
            ServiceCompat.startForeground(this, ID_BG, ongoing(), Build.VERSION.SDK_INT >= 29 ? ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION : 0);
        } catch (Exception e) { /* restarted by the system in the background: not allowed, continues when the app is opened */
            Log.w("TbNearby", "foreground", e); stopSelf(); return START_NOT_STICKY;
        }
        if (intent != null && ACTION_STOP.equals(intent.getAction())) {
            prefs(this).edit().putBoolean("on", false).apply(); finish(); return START_NOT_STICKY;
        }
        if (!prefs(this).getBoolean("on", false) || !mayLocate(this)) { finish(); return START_NOT_STICKY; }
        listen();
        return START_STICKY;
    }

    private void finish() { ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE); stopSelf(); }

    @Override
    public void onDestroy() {
        try { if (lm != null) lm.removeUpdates(this); } catch (Exception e) {}
        net.shutdown();
        super.onDestroy();
    }

    @SuppressLint("MissingPermission") /* checked by mayLocate() before */
    private void listen() {
        long want = Math.max(5, prefs(this).getInt("every", 5)) * 60_000L;
        if (listening && want == every) return;
        if (listening) { lm.removeUpdates(this); listening = false; }
        every = want;
        lm = (LocationManager) getSystemService(LOCATION_SERVICE);
        try {
            if (Build.VERSION.SDK_INT >= 31 && lm.hasProvider(LocationManager.FUSED_PROVIDER)) {
                LocationRequest r = new LocationRequest.Builder(every).setQuality(LocationRequest.QUALITY_HIGH_ACCURACY).setMinUpdateIntervalMillis(every / 2).build();
                lm.requestLocationUpdates(LocationManager.FUSED_PROVIDER, r, getMainExecutor(), this);
                listening = true;
            } else {
                for (String p : new String[] { LocationManager.NETWORK_PROVIDER, LocationManager.GPS_PROVIDER }) {
                    if (!lm.getAllProviders().contains(p)) continue;
                    try { lm.requestLocationUpdates(p, every, 0f, this, Looper.getMainLooper()); listening = true; } catch (SecurityException e) { /* GPS needs the precise permission */ }
                }
            }
            Location best = null;
            for (String p : lm.getProviders(true)) {
                Location l = null; try { l = lm.getLastKnownLocation(p); } catch (SecurityException e) {}
                if (l != null && (best == null || l.getTime() > best.getTime())) best = l;
            }
            if (best != null && System.currentTimeMillis() - best.getTime() < every) onLocationChanged(best);
        } catch (Exception e) { Log.w("TbNearby", "listen", e); }
    }

    @Override public void onProviderEnabled(String p) {}
    @Override public void onProviderDisabled(String p) {}
    @Override public void onStatusChanged(String p, int s, Bundle b) {}

    @Override
    public void onLocationChanged(Location l) {
        final long now = System.currentTimeMillis();
        if (l == null || sending || now < prefs(this).getLong("until", 0)) return; /* hidden for a while */
        if (now - sentAt < every - 30_000L) return;
        final boolean still = sentLoc != null && l.distanceTo(sentLoc) < 200f;
        if (still && stillSent && now - sentAt < STILL) return; /* the first «standing» position is still sent, so friends see it */
        sending = true;
        final PowerManager.WakeLock wl = ((PowerManager) getSystemService(POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "tbtransport:nearby");
        wl.setReferenceCounted(false); wl.acquire(60_000L);
        try {
            net.execute(() -> {
                try { if (ping(l)) { sentAt = System.currentTimeMillis(); sentLoc = l; stillSent = still; } }
                catch (Exception e) { Log.w("TbNearby", "ping", e); } /* no internet: next time */
                finally { sending = false; if (wl.isHeld()) wl.release(); }
            });
        } catch (Exception e) { sending = false; if (wl.isHeld()) wl.release(); }
    }

    private boolean ping(Location l) throws Exception {
        SharedPreferences p = prefs(this);
        String key = p.getString("key", ""), url = p.getString("url", ""), api = p.getString("api", "");
        boolean test = (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0 && url.startsWith("http://10.0.2.2:"); /* emulator check only */
        if (key.isEmpty() || !(url.startsWith("https://") || test)) return false;
        JSONObject b = new JSONObject();
        b.put("p_key", key); b.put("p_lat", l.getLatitude()); b.put("p_lng", l.getLongitude());
        b.put("p_speed", l.hasSpeed() ? (Object) (double) l.getSpeed() : JSONObject.NULL);
        b.put("p_heading", l.hasBearing() ? (Object) (double) l.getBearing() : JSONObject.NULL);
        b.put("p_acc", l.hasAccuracy() ? (Object) (double) l.getAccuracy() : JSONObject.NULL);
        b.put("p_km", p.getInt("km", 20));
        HttpURLConnection c = (HttpURLConnection) new URL(url + "/rest/v1/rpc/tb_ping").openConnection();
        try {
            c.setConnectTimeout(20_000); c.setReadTimeout(20_000); c.setRequestMethod("POST"); c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json"); c.setRequestProperty("apikey", api);
            try (OutputStream o = c.getOutputStream()) { o.write(b.toString().getBytes(StandardCharsets.UTF_8)); }
            if (c.getResponseCode() / 100 != 2) { Log.w("TbNearby", "HTTP " + c.getResponseCode()); return false; }
            ByteArrayOutputStream buf = new ByteArrayOutputStream(); byte[] part = new byte[4096]; int n;
            try (InputStream in = c.getInputStream()) { while ((n = in.read(part)) > 0) buf.write(part, 0, n); }
            JSONObject r = new JSONObject(buf.toString("UTF-8"));
            if (r.optBoolean("gone")) { p.edit().putBoolean("on", false).apply(); finish(); return true; } /* signed out or no groups left */
            JSONArray a = r.optJSONArray("near");
            for (int i = 0; a != null && i < a.length(); i++) near(a.getJSONObject(i));
            return true;
        } finally { c.disconnect(); }
    }

    private String text(String k, String def) { return prefs(this).getString("t_" + k, def); }

    private void channels() {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = getSystemService(NotificationManager.class);
        NotificationChannel bg = new NotificationChannel(CH_BG, text("chBg", "Location sharing"), NotificationManager.IMPORTANCE_LOW); bg.setShowBadge(false);
        nm.createNotificationChannel(bg);
        nm.createNotificationChannel(new NotificationChannel(CH_NEAR, text("chNear", "Friends nearby"), NotificationManager.IMPORTANCE_HIGH));
    }

    private PendingIntent open() {
        Intent i = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(this, 1, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    private Notification ongoing() {
        PendingIntent stop = PendingIntent.getService(this, 2, new Intent(this, NearbyService.class).setAction(ACTION_STOP), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        return new NotificationCompat.Builder(this, CH_BG).setSmallIcon(R.drawable.ic_nearby).setContentTitle(text("title", "Friends on the road"))
            .setContentText(text("body", "Your location is visible to your groups")).setOngoing(true).setShowWhen(false).setPriority(NotificationCompat.PRIORITY_LOW)
            .setContentIntent(open()).addAction(0, text("stop", "Stop"), stop).build();
    }

    private void near(JSONObject f) {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) return;
        String name = f.optString("name", "?"); int km = Math.max(1, (int) Math.round(f.optDouble("km", 1)));
        String t = text("near", "{name} is about {km} km away").replace("{km}", String.valueOf(km)).replace("{name}", name);
        Notification n = new NotificationCompat.Builder(this, CH_NEAR).setSmallIcon(R.drawable.ic_nearby).setContentTitle(t).setContentText(text("nearBody", "Maybe a good moment to meet?"))
            .setPriority(NotificationCompat.PRIORITY_HIGH).setCategory(NotificationCompat.CATEGORY_SOCIAL).setAutoCancel(true).setContentIntent(open()).build();
        getSystemService(NotificationManager.class).notify("near:" + f.optString("id", name), 1, n);
    }
}
