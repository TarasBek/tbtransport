package at.tbtransport.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;

/* The page switches NearbyService on and off («Свої на трасі»). */
@CapacitorPlugin(name = "TbNearby", permissions = {
    @Permission(alias = "location", strings = { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }),
    @Permission(alias = "notify", strings = { "android.permission.POST_NOTIFICATIONS" })
})
public class NearbyPlugin extends Plugin {

    @Override
    protected void handleOnResume() { super.handleOnResume(); NearbyService.startIfOn(getContext()); } /* after a phone restart or an update */

    private JSObject state() {
        SharedPreferences p = NearbyService.prefs(getContext()); JSObject r = new JSObject();
        r.put("on", p.getBoolean("on", false) && NearbyService.mayLocate(getContext())); r.put("user", p.getString("user", "")); return r;
    }

    @PluginMethod public void status(PluginCall call) { call.resolve(state()); }

    /* {key, url, api, user, every, km, texts:{…}} */
    @PluginMethod
    public void start(PluginCall call) {
        List<String> ask = new ArrayList<>();
        if (!NearbyService.mayLocate(getContext())) ask.add("location");
        if (Build.VERSION.SDK_INT >= 33 && getPermissionState("notify") != PermissionState.GRANTED) ask.add("notify");
        if (ask.isEmpty()) go(call); else requestPermissionForAliases(ask.toArray(new String[0]), call, "asked");
    }

    @PermissionCallback private void asked(PluginCall call) { go(call); }

    private void go(PluginCall call) {
        if (!NearbyService.mayLocate(getContext())) { call.reject("no_location"); return; }
        String key = call.getString("key", ""), url = call.getString("url", "");
        if (key.isEmpty() || !url.startsWith("https://")) { call.reject("bad_options"); return; }
        SharedPreferences.Editor e = NearbyService.prefs(getContext()).edit().putString("key", key).putString("url", url).putString("api", call.getString("api", ""))
            .putString("user", call.getString("user", "")).putLong("until", 0).putBoolean("on", true);
        texts(e, call.getObject("texts")); choice(e, call); e.apply();
        if (NearbyService.startIfOn(getContext())) call.resolve(state()); else call.reject("not_started");
    }

    private void texts(SharedPreferences.Editor e, JSObject t) {
        if (t == null) return;
        for (Iterator<String> i = t.keys(); i.hasNext(); ) { String k = i.next(); e.putString("t_" + k, t.optString(k)); }
    }

    private void choice(SharedPreferences.Editor e, PluginCall call) {
        Integer every = call.getInt("every"), km = call.getInt("km");
        if (every != null) e.putInt("every", every);
        if (km != null) e.putInt("km", km);
    }

    /* {every: minutes, km} – works at once, also while the service is running */
    @PluginMethod
    public void config(PluginCall call) {
        SharedPreferences.Editor e = NearbyService.prefs(getContext()).edit(); choice(e, call); e.apply();
        NearbyService.startIfOn(getContext()); call.resolve();
    }

    @PluginMethod public void stop(PluginCall call) { NearbyService.switchOff(getContext()); call.resolve(state()); }

    /* hidden until this moment (ms); 0 = visible again */
    @PluginMethod
    public void pause(PluginCall call) {
        Double until = call.getDouble("until", 0d);
        NearbyService.prefs(getContext()).edit().putLong("until", until == null ? 0 : until.longValue()).apply(); call.resolve();
    }

    /* Samsung and others stop apps to save battery: open Android's battery-optimisation list, where the person
       can set TB Transport to "not optimised" (no REQUEST_IGNORE_BATTERY_OPTIMIZATIONS permission – Google Play restricts it) */
    @PluginMethod
    public void keepAlive(PluginCall call) {
        PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
        if (!pm.isIgnoringBatteryOptimizations(getContext().getPackageName())) {
            try { getActivity().startActivity(new Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)); } catch (Exception e) {}
        }
        call.resolve();
    }
}
