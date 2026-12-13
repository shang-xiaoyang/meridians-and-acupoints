package com.xueweibiao.atlas;

import static android.os.Build.VERSION.SDK_INT;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.UserManager;

import com.capacitorjs.plugins.localnotifications.LocalNotification;
import com.capacitorjs.plugins.localnotifications.LocalNotificationManager;
import com.capacitorjs.plugins.localnotifications.NotificationStorage;
import com.getcapacitor.CapConfig;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.Date;
import java.util.List;

/**
 * 替换 @capacitor/local-notifications 自带的 LocalNotificationRestoreReceiver
 * （见 AndroidManifest.xml 里的 tools:node="remove"）。
 *
 * 插件原版在开机时把所有「已过期」的排程改成 now+15s 重新挂上，于是关机一夜 / 重启后，
 * 错过的时辰提醒会在 15 秒内一起弹出 —— 用户看到的「一下提醒好多」。
 *
 * 这里改为：过期超过 LATE_MS 的直接删除，不再补发；仍在容差内的顺延到 15 秒后。
 * 未来时间的排程照常恢复。打开 App 时 JS 侧的 reschedule() 会按当前设置整体重建。
 */
public class RestoreReceiver extends BroadcastReceiver {

    /** 超过这个时长的旧提醒不再补发（时辰提醒是整点提示，晚到就没有意义了） */
    private static final long LATE_MS = 5 * 60 * 1000L;

    @Override
    public void onReceive(Context context, Intent intent) {
        if (SDK_INT >= Build.VERSION_CODES.N) {
            UserManager um = context.getSystemService(UserManager.class);
            if (um == null || !um.isUserUnlocked()) return;
        }

        NotificationStorage storage = new NotificationStorage(context);
        List<String> ids = storage.getSavedNotificationIds();
        List<LocalNotification> keep = new ArrayList<>(ids.size());
        long now = System.currentTimeMillis();

        for (String id : ids) {
            LocalNotification n = storage.getSavedNotification(id);
            if (n == null) continue;
            if (n.getSchedule() == null || n.getSchedule().getAt() == null) {
                // cron / 重复类通知：交给插件按 nextTrigger 恢复
                keep.add(n);
                continue;
            }
            long late = now - n.getSchedule().getAt().getTime();
            if (late > LATE_MS) {
                // 过期太久：删掉，不补发，避免开机一次性爆一堆
                storage.deleteNotification(id);
                continue;
            }
            if (late > 0) {
                n.getSchedule().setAt(new Date(now + 15 * 1000));
                storage.appendNotifications(Arrays.asList(n));
            }
            keep.add(n);
        }

        if (keep.isEmpty()) return;
        CapConfig config = CapConfig.loadDefault(context);
        new LocalNotificationManager(storage, null, context, config).schedule(null, keep);
    }
}
