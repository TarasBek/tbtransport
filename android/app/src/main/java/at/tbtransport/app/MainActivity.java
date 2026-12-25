package at.tbtransport.app;

import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.ColorDrawable;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.LayerDrawable;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewParent;
import android.view.Window;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /* Strips behind the status bar (clock, battery) and the gesture bar: page colour on top, tab-bar colour at the bottom.
       The page tells which theme is on (TbThemePlugin); the last choice is kept for the next start. */
    private int topColor = Color.rgb(0xF3, 0xF1, 0xEC);
    private int bottomColor = Color.WHITE;
    private boolean dark = false;
    private int lastHeight = -1;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(TbThemePlugin.class);
        registerPlugin(TbScannerPlugin.class);
        registerPlugin(NearbyPlugin.class);
        registerPlugin(TbGooglePlugin.class);
        registerPlugin(TbOcrPlugin.class);
        registerPlugin(TbDocScanPlugin.class);
        super.onCreate(savedInstanceState);
        SharedPreferences sp = getSharedPreferences("tb_theme", MODE_PRIVATE);
        dark = sp.getBoolean("dark", false);
        topColor = sp.getInt("top", topColor);
        bottomColor = sp.getInt("bottom", bottomColor);
        getWindow().getDecorView().addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> paintBehind(v.getHeight(), false));
        applyBars(dark, null, null, false);
    }

    public void applyBars(boolean isDark, String top, String bottom, boolean save) {
        dark = isDark;
        try { if (top != null) topColor = Color.parseColor(top); } catch (Exception e) {}
        try { if (bottom != null) bottomColor = Color.parseColor(bottom); } catch (Exception e) {}
        if (save) getSharedPreferences("tb_theme", MODE_PRIVATE).edit().putBoolean("dark", dark).putInt("top", topColor).putInt("bottom", bottomColor).apply();
        Window w = getWindow();
        View decor = w.getDecorView();
        WindowInsetsControllerCompat ic = WindowCompat.getInsetsController(w, decor);
        ic.setAppearanceLightStatusBars(!dark);
        ic.setAppearanceLightNavigationBars(!dark);
        if (Build.VERSION.SDK_INT < 35) {
            w.setStatusBarColor(topColor);
            w.setNavigationBarColor(bottomColor);
        }
        if (Build.VERSION.SDK_INT >= 29) {
            w.setStatusBarContrastEnforced(false);
            w.setNavigationBarContrastEnforced(false);
        }
        if (bridge != null && bridge.getWebView() != null) bridge.getWebView().setBackgroundColor(topColor);
        paintBehind(decor.getHeight(), true);
    }

    private void paintBehind(int height, boolean force) {
        if (height <= 0 || (height == lastHeight && !force)) return;
        lastHeight = height;
        getWindow().getDecorView().setBackground(behind(height));
        if (bridge != null && bridge.getWebView() != null) {
            ViewParent p = bridge.getWebView().getParent();
            if (p instanceof View) ((View) p).setBackground(behind(height));
        }
    }

    private Drawable behind(int height) {
        LayerDrawable bg = new LayerDrawable(new Drawable[] { new ColorDrawable(bottomColor), new ColorDrawable(topColor) });
        bg.setLayerInset(1, 0, 0, 0, height / 2);
        return bg;
    }
}
