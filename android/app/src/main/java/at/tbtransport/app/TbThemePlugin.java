package at.tbtransport.app;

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
}
