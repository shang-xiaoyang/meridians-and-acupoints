package com.xueweibiao.atlas;

import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.WebView;

import androidx.core.view.WindowCompat;

import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AppSettingsPlugin.class);
        super.onCreate(savedInstanceState);

        Window window = getWindow();
        // 页面自身按安全区留白：系统栏透明、页面画到状态栏 / 手势条后面，
        // 但状态栏内容（时间 / 电量 / 信号）保持可见 —— 不再整屏无状态栏。
        window.setStatusBarColor(Color.TRANSPARENT);
        window.setNavigationBarColor(Color.TRANSPARENT);
        WindowCompat.setDecorFitsSystemWindows(window, false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            window.getAttributes().layoutInDisplayCutoutMode =
                    WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        showSystemBars(window);
        // 横屏时不隐藏状态栏
        window.addFlags(WindowManager.LayoutParams.FLAG_FORCE_NOT_FULLSCREEN);
        window.clearFlags(WindowManager.LayoutParams.FLAG_FULLSCREEN);

        injectStatusBarInset();
        // 调试包：打开 WebView 远程调试（chrome://inspect 可看页面里的 CSS 变量）
        if ((getApplicationInfo().flags & android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0
                && Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
            WebView.setWebContentsDebuggingEnabled(true);
        }
    }

    /** 显示状态栏与导航栏（不隐藏），图标用浅色以适配深色界面。 */
    private void showSystemBars(Window window) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController c = window.getInsetsController();
            if (c == null) return;
            c.show(WindowInsets.Type.statusBars() | WindowInsets.Type.navigationBars());
            // 0 = 清除 light 外观 → 白色图标，深色背景可见
            c.setSystemBarsAppearance(0,
                    WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                            | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS);
        } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            View decor = window.getDecorView();
            int flags = decor.getSystemUiVisibility();
            flags &= ~(View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR);
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                flags &= ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            }
            decor.setSystemUiVisibility(flags);
        }
    }

    /**
     * 把状态栏 / 挖孔 / 导航条的高度写进页面 CSS 变量，
     * 让网页端的全屏 3D、首页外壳避开系统栏（不依赖各版 WebView 是否支持 env(safe-area-inset-*)）。
     */
    private void injectStatusBarInset() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
        // 挂在根布局上：电容桥每次重建 WebView 后，首次布局会自动再下发一次
        View decor = getWindow().getDecorView();
        decor.setOnApplyWindowInsetsListener((v, insets) -> {
            int top, bottom, left, right;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
                android.graphics.Insets sc = insets.getInsets(WindowInsets.Type.statusBars() | WindowInsets.Type.displayCutout());
                android.graphics.Insets nav = insets.getInsets(WindowInsets.Type.navigationBars());
                top = sc.top; left = sc.left; right = sc.right; bottom = nav.bottom;
            } else {
                top = insets.getSystemWindowInsetTop();
                bottom = insets.getSystemWindowInsetBottom();
                left = insets.getSystemWindowInsetLeft();
                right = insets.getSystemWindowInsetRight();
            }
            applyInsets(top, bottom, left, right);
            return insets;
        });
        decor.requestApplyInsets();
    }

    private void applyInsets(final int topPx, final int bottomPx, final int leftPx, final int rightPx) {
        final Bridge b = getBridge();
        if (b == null) return;
        final WebView wv = b.getWebView();
        if (wv == null) return;
        // WindowInsets 是物理像素，WebView 的 CSS px 是 dp（viewport width=device-width）。
        // 不除以 density 的话，3 倍屏上会按 3 倍高度留白（首页顶部空出一大块）。
        final float density = getResources().getDisplayMetrics().density;
        final float d = density > 0 ? density : 1f;
        final int top = Math.round(topPx / d);
        final int bottom = Math.round(bottomPx / d);
        final int left = Math.round(leftPx / d);
        final int right = Math.round(rightPx / d);
        final String js = "(function(){var d=document.documentElement,s=d.style;"
                + "s.setProperty('--app-top','" + top + "px');"
                + "s.setProperty('--app-bottom','" + bottom + "px');"
                + "s.setProperty('--app-left','" + left + "px');"
                + "s.setProperty('--app-right','" + right + "px');"
                + "d.setAttribute('data-native','1');"
                + "try{localStorage.setItem('xwb.app.insets',JSON.stringify({top:" + top
                + ",bottom:" + bottom + ",left:" + left + ",right:" + right + "}));}catch(e){}"
                + "window.dispatchEvent(new Event('resize'));})();";
        wv.post(() -> wv.evaluateJavascript(js, null));
        // WebView 首帧可能在页面脚本就绪前就下发，稍后再补一次（页面里也会按 WebView UA 自行兜底）
        wv.postDelayed(() -> wv.evaluateJavascript(js, null), 800);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) showSystemBars(getWindow());
    }

    @Override
    public void onResume() {
        super.onResume();
        showSystemBars(getWindow());
    }
}
