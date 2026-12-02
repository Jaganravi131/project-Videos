package com.example.habitly

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.util.Calendar

/** Posts the reminder notification, then schedules the next day. */
class ReminderReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra("id", 0)
        val title = intent.getStringExtra("title") ?: "your habit"
        val hour = intent.getIntExtra("hour", 0)
        val minute = intent.getIntExtra("minute", 0)
        val daysMask = intent.getIntExtra("daysMask", 0)

        val todayBit = 1 shl (Calendar.getInstance().get(Calendar.DAY_OF_WEEK) - 1)
        if (daysMask == 0 || (daysMask and todayBit) != 0) {
            NotificationHelper.ensureChannel(context)

            val open = Intent(context, MainActivity::class.java).apply {
                flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP
            }
            val contentIntent = PendingIntent.getActivity(
                context,
                id,
                open,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            val notification = NotificationCompat.Builder(context, NotificationHelper.CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notification)
                .setContentTitle("Time for $title")
                .setContentText("Tap to tick it off")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setCategory(NotificationCompat.CATEGORY_REMINDER)
                .setAutoCancel(true)
                .setContentIntent(contentIntent)
                .build()

            if (NotificationHelper.canPost(context)) {
                try {
                    NotificationManagerCompat.from(context).notify(id, notification)
                } catch (e: SecurityException) {
                    // Notifications are not permitted; nothing to do.
                }
            }
        }

        ReminderScheduler.schedule(context, Reminder(id, title, hour, minute, daysMask))
    }
}
