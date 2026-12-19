package at.tbtransport.app;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/* The page tells the app which colours the strips around it (status bar, gesture bar) should have – light or dark theme. */
@CapacitorPlugin(name = "TbTheme")
public class TbThemePlugin extends Plugin {

    @PluginMethod
    public void bars(PluginCall call) {
        final boolean dark = Boolean.TRUE.equals(call.getBoolean("dark", false));
        final String top = call.getString("top", dark ? "#1b1a18" : "#f3f1ec");
        final String bottom = call.getString("bottom", dark ? "#282828" : "#ffffff");
        getActivity().runOnUiThread(() -> {
            if (getActivity() instanceof MainActivity) ((MainActivity) getActivity()).applyBars(dark, top, bottom, true);
            call.resolve();
        });
    }

    /* Is Firebase set up in this APK (google-services.json was there at build)? Without it, asking for
       push notifications would crash the app, so the page checks this first. Reflection: no compile-time Firebase dependency. */
    @PluginMethod
    public void pushReady(PluginCall call) {
        boolean ok = false;
        try {
            Class<?> c = Class.forName("com.google.firebase.FirebaseApp");
            java.util.List<?> apps = (java.util.List<?>) c.getMethod("getApps", android.content.Context.class).invoke(null, getContext());
            ok = apps != null && !apps.isEmpty();
        } catch (Throwable t) { ok = false; }
        JSObject r = new JSObject(); r.put("ready", ok); call.resolve(r);
    }
}
