package com.example.habitly

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar

/** A daily reminder for one habit. [daysMask] is a bit set, bit 0 = Sunday. */
data class Reminder(
    val id: Int,
    val title: String,
    val hour: Int,
    val minute: Int,
    val daysMask: Int
) {
    fun toJson(): JSONObject = JSONObject()
        .put("id", id)
        .put("title", title)
        .put("hour", hour)
        .put("minute", minute)
        .put("daysMask", daysMask)

    companion object {
        fun fromJson(o: JSONObject): Reminder = Reminder(
            o.getInt("id"),
            o.optString("title", "Habit"),
            o.getInt("hour"),
            o.getInt("minute"),
            o.optInt("daysMask", 0)
        )
    }
}

/**
 * Stores reminders in shared preferences so they survive reboots, and schedules
 * the next occurrence of each one with [AlarmManager].
 */
object ReminderScheduler {

    private const val PREFS = "habitly_reminders"
    private const val KEY_ITEMS = "items"
    private const val WINDOW_MS = 15 * 60_000L

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun all(ctx: Context): List<Reminder> {
        val raw = prefs(ctx).getString(KEY_ITEMS, "[]") ?: "[]"
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { Reminder.fromJson(arr.getJSONObject(it)) }
        } catch (e: Exception) {
            emptyList()
        }
    }

    private fun persist(ctx: Context, items: List<Reminder>) {
        val arr = JSONArray()
        items.forEach { arr.put(it.toJson()) }
        prefs(ctx).edit().putString(KEY_ITEMS, arr.toString()).apply()
    }

    /** Drops every stored reminder, cancels its alarm, then stores the new set. */
    @Synchronized
    fun replaceAll(ctx: Context, reminders: List<Reminder>) {
        all(ctx).forEach { cancelAlarm(ctx, it.id) }
        persist(ctx, reminders)
        reminders.forEach { schedule(ctx, it) }
    }

    private fun cancelAlarm(ctx: Context, id: Int) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = pendingIntent(ctx, Reminder(id, "", 0, 0, 0))
        am.cancel(pi)
        pi.cancel()
    }

    fun rescheduleAll(ctx: Context) {
        all(ctx).forEach { schedule(ctx, it) }
    }

    fun schedule(ctx: Context, reminder: Reminder) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val triggerAt = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, reminder.hour)
            set(Calendar.MINUTE, reminder.minute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) add(Calendar.DAY_OF_YEAR, 1)
        }.timeInMillis

        val pi = pendingIntent(ctx, reminder)
        try {
            val exactAllowed =
                Build.VERSION.SDK_INT < Build.VERSION_CODES.S || am.canScheduleExactAlarms()
            if (exactAllowed) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
            } else {
                am.setWindow(AlarmManager.RTC_WAKEUP, triggerAt, WINDOW_MS, pi)
            }
        } catch (e: SecurityException) {
            am.setWindow(AlarmManager.RTC_WAKEUP, triggerAt, WINDOW_MS, pi)
        }
    }

    private fun pendingIntent(ctx: Context, reminder: Reminder): PendingIntent {
        val intent = Intent(ctx, ReminderReceiver::class.java).apply {
            putExtra("id", reminder.id)
            putExtra("title", reminder.title)
            putExtra("hour", reminder.hour)
            putExtra("minute", reminder.minute)
            putExtra("daysMask", reminder.daysMask)
        }
        return PendingIntent.getBroadcast(
            ctx,
            reminder.id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }
}
