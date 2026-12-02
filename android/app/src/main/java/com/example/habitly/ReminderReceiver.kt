package com.example.habitly

import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import java.util.Calendar

/**
 * Handles two broadcasts:
 *  - [ACTION_FIRE]: the alarm went off. Posts the notification unless the habit
 *    is not scheduled today or is already done, then schedules tomorrow.
 *  - [ACTION_DONE]: "Mark as done" was pressed. Queues the tick for the web app
 *    and removes the notification.
 */
class ReminderReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        val id = intent.getIntExtra(EXTRA_ID, 0)
        when (intent.action) {
            ACTION_DONE -> {
                val habitId = intent.getStringExtra(EXTRA_HABIT) ?: return
                ReminderScheduler.markDone(context, id, habitId)
                NotificationManagerCompat.from(context).cancel(id)
            }
            else -> fire(context, id)
        }
    }

    private fun fire(context: Context, id: Int) {
        // The reminder may have been removed since the alarm was set.
        val reminder = ReminderScheduler.find(context, id) ?: return

        val todayBit = 1 shl (Calendar.getInstance().get(Calendar.DAY_OF_WEEK) - 1)
        val scheduledToday = reminder.daysMask == 0 || (reminder.daysMask and todayBit) != 0
        val alreadyDone = reminder.skipUntil.isNotEmpty() &&
            ReminderScheduler.todayKey() <= reminder.skipUntil

        if (scheduledToday && !alreadyDone && NotificationHelper.canPost(context)) {
            post(context, reminder)
        }
        ReminderScheduler.schedule(context, reminder)
    }

    private fun post(context: Context, r: Reminder) {
        NotificationHelper.ensureChannel(context)

        val open = Intent(context, MainActivity::class.java).apply {
            flags = Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or
                Intent.FLAG_ACTIVITY_SINGLE_TOP
            putExtra(MainActivity.EXTRA_OPEN_HABIT, r.habitId)
        }
        val contentIntent = PendingIntent.getActivity(
            context, r.id, open,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val quit = r.kind == "quit"
        val builder = NotificationCompat.Builder(context, NotificationHelper.CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_notification)
            .setColor(0xFFFFD60A.toInt())
            .setContentTitle(if (quit) "Stay on track: ${r.title}" else "Time for ${r.title}")
            .setContentText(if (quit) "Keep your clean streak going today" else "Tap to open, or mark it done here")
            .setPriority(NotificationCompat.PRIORITY_HIGH)
            .setCategory(NotificationCompat.CATEGORY_REMINDER)
            .setAutoCancel(true)
            .setContentIntent(contentIntent)

        if (!quit && r.habitId.isNotEmpty()) {
            val done = Intent(context, ReminderReceiver::class.java).apply {
                action = ACTION_DONE
                putExtra(EXTRA_ID, r.id)
                putExtra(EXTRA_HABIT, r.habitId)
            }
            val donePi = PendingIntent.getBroadcast(
                context, r.id + 1, done,
                PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
            )
            builder.addAction(R.drawable.ic_notification, "Mark as done", donePi)
        }

        try {
            NotificationManagerCompat.from(context).notify(r.id, builder.build())
        } catch (e: SecurityException) {
            // Notifications were revoked between the check and the post.
        }
    }

    companion object {
        const val ACTION_FIRE = "com.example.habitly.REMINDER_FIRE"
        const val ACTION_DONE = "com.example.habitly.REMINDER_DONE"
        const val EXTRA_ID = "id"
        const val EXTRA_HABIT = "habitId"
    }
}
