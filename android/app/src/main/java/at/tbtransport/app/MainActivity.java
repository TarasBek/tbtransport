package at.tbtransport.app;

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

    /* Same colours as the pages: beige page background at the top, white tab bar at the bottom. */
    private static final int TOP_COLOR = Color.rgb(0xF3, 0xF1, 0xEC);
    private static final int BOTTOM_COLOR = Color.WHITE;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Window w = getWindow();
        View decor = w.getDecorView();

        /* The strips behind the status bar (clock, battery) and the gesture bar show whatever is behind the page.
           Paint them like the page so they blend in: top half beige, bottom half white. */
        decor.addOnLayoutChangeListener((v, l, t, r, b, ol, ot, or, ob) -> paintBehind(v.getHeight()));
        paintBehind(decor.getHeight());

        /* Dark clock / battery / gesture-bar icons on the light background */
        WindowInsetsControllerCompat ic = WindowCompat.getInsetsController(w, decor);
        ic.setAppearanceLightStatusBars(true);
        ic.setAppearanceLightNavigationBars(true);
        if (Build.VERSION.SDK_INT < 35) {
            w.setStatusBarColor(TOP_COLOR);
            w.setNavigationBarColor(BOTTOM_COLOR);
        }
        if (Build.VERSION.SDK_INT >= 29) {
            w.setStatusBarContrastEnforced(false);
            w.setNavigationBarContrastEnforced(false);
        }
        if (bridge != null && bridge.getWebView() != null) bridge.getWebView().setBackgroundColor(TOP_COLOR);
    }

    private int lastHeight = -1;

    private void paintBehind(int height) {
        if (height <= 0 || height == lastHeight) return;
        lastHeight = height;
        getWindow().getDecorView().setBackground(behind(height));
        if (bridge != null && bridge.getWebView() != null) {
            ViewParent p = bridge.getWebView().getParent();
            if (p instanceof View) ((View) p).setBackground(behind(height));
        }
    }

    private static Drawable behind(int height) {
        LayerDrawable bg = new LayerDrawable(new Drawable[] { new ColorDrawable(BOTTOM_COLOR), new ColorDrawable(TOP_COLOR) });
        bg.setLayerInset(1, 0, 0, 0, height / 2);
        return bg;
    }
}
