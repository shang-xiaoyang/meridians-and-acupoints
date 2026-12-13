package com.xueweibiao.atlas;

import android.content.ComponentName;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * 打开本应用的系统设置页。
 * Android 的通知权限、精确闹钟权限都只能由用户在系统页面关闭，
 * 应用自身无法调用 API 撤销，只能提供入口。
 */
@CapacitorPlugin(name = "AppSettings")
public class AppSettingsPlugin extends Plugin {
    @PluginMethod
    public void open(PluginCall call) {
        String page = call.getString("page", "app");
        String pkg = getContext().getPackageName();
        Intent intent;

        if ("notifications".equals(page) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        } else if ("exact".equals(page) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            intent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.parse("package:" + pkg));
        } else if ("autostart".equals(page)) {
            intent = autostartIntent(pkg);
        } else {
            intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + pkg));
        }

        intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception e) {
            // 厂商自启动页可能存在但拒绝外部跳转，退回应用详情页让用户手动找
            if ("autostart".equals(page)) {
                try {
                    getContext().startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                            Uri.parse("package:" + pkg)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
                    call.resolve();
                    return;
                } catch (Exception ignored) {
                    // 继续走下面的 reject
                }
            }
            call.reject("无法打开系统设置", e);
        }
    }

    /** 国产 ROM 的自启动管理页；都没有就退回应用详情页（省电策略在同一页附近） */
    private Intent autostartIntent(String pkg) {
        String[][] vendors = {
                { "com.miui.securitycenter", "com.miui.permcenter.autostart.AutoStartManagementActivity" },
                { "com.huawei.systemmanager", "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity" },
                { "com.huawei.systemmanager", "com.huawei.systemmanager.optimize.process.ProtectActivity" },
                { "com.coloros.safecenter", "com.coloros.safecenter.permission.startup.StartupAppListActivity" },
                { "com.oppo.safe", "com.oppo.safe.permission.startup.StartupAppListActivity" },
                { "com.vivo.permissionmanager", "com.vivo.permissionmanager.activity.BgStartUpManagerActivity" },
                { "com.iqoo.secure", "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity" }
        };
        for (String[] v : vendors) {
            Intent i = new Intent();
            i.setComponent(new ComponentName(v[0], v[1]));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                if (getContext().getPackageManager().resolveActivity(i, 0) != null) return i;
            } catch (Exception ignored) {
                // 该 ROM 没有这个页面，继续找下一个
            }
        }
        return new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
    }
}