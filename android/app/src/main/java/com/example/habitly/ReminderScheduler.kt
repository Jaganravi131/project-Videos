package com.example.habitly

import android.app.AlarmManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.os.Build
import org.json.JSONArray
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

/**
 * A daily reminder for one habit.
 *
 * [daysMask] is a bit set, bit 0 = Sunday; 0 means every day.
 * [skipUntil] is a local date key (YYYY-MM-DD): no notification is shown on or
 * before that day. The web app sets it when the habit is already done today, or
 * when a weekly target is already met for the week.
 */
data class Reminder(
    val id: Int,
    val habitId: String,
    val title: String,
    val kind: String,
    val hour: Int,
    val minute: Int,
    val daysMask: Int,
    val skipUntil: String
) {
    fun toJson(): JSONObject = JSONObject()
        .put("id", id)
        .put("habitId", habitId)
        .put("title", title)
        .put("kind", kind)
        .put("hour", hour)
        .put("minute", minute)
        .put("daysMask", daysMask)
        .put("skipUntil", skipUntil)

    companion object {
        fun fromJson(o: JSONObject): Reminder = Reminder(
            id = o.getInt("id"),
            habitId = o.optString("habitId", ""),
            title = o.optString("title", "Habit"),
            kind = o.optString("kind", "simple"),
            hour = o.getInt("hour"),
            minute = o.getInt("minute"),
            daysMask = o.optInt("daysMask", 0),
            skipUntil = o.optString("skipUntil", "")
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
    private const val KEY_PENDING = "pending_done"
    private const val WINDOW_MS = 10 * 60_000L

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** Local date key for today, e.g. "2026-12-02". */
    fun todayKey(): String {
        val c = Calendar.getInstance()
        return String.format(
            Locale.US, "%04d-%02d-%02d",
            c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH)
        )
    }

    @Synchronized
    fun all(ctx: Context): List<Reminder> {
        val raw = prefs(ctx).getString(KEY_ITEMS, "[]") ?: "[]"
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { Reminder.fromJson(arr.getJSONObject(it)) }
        } catch (e: Exception) {
            emptyList()
        }
    }

    fun find(ctx: Context, id: Int): Reminder? = all(ctx).firstOrNull { it.id == id }

    private fun persist(ctx: Context, items: List<Reminder>) {
        val arr = JSONArray()
        items.forEach { arr.put(it.toJson()) }
        prefs(ctx).edit().putString(KEY_ITEMS, arr.toString()).apply()
    }

    /** Cancels alarms that are no longer wanted, stores the new set and schedules it. */
    @Synchronized
    fun replaceAll(ctx: Context, reminders: List<Reminder>) {
        val keep = reminders.map { it.id }.toSet()
        all(ctx).filter { it.id !in keep }.forEach { cancelAlarm(ctx, it.id) }
        persist(ctx, reminders)
        reminders.forEach { schedule(ctx, it) }
    }

    private fun cancelAlarm(ctx: Context, id: Int) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val pi = alarmIntent(ctx, id)
        am.cancel(pi)
        pi.cancel()
    }

    @Synchronized
    fun rescheduleAll(ctx: Context) {
        all(ctx).forEach { schedule(ctx, it) }
    }

    /** Called when "Mark as done" is pressed on a notification. */
    @Synchronized
    fun markDone(ctx: Context, reminderId: Int, habitId: String) {
        val today = todayKey()
        persist(ctx, all(ctx).map { if (it.id == reminderId) it.copy(skipUntil = today) else it })

        val queue = try {
            JSONArray(prefs(ctx).getString(KEY_PENDING, "[]") ?: "[]")
        } catch (e: Exception) {
            JSONArray()
        }
        queue.put(JSONObject().put("habitId", habitId).put("date", today))
        prefs(ctx).edit().putString(KEY_PENDING, queue.toString()).apply()
    }

    /** Returns and clears the ticks made from notifications, as a JSON array of {habitId, date}. */
    @Synchronized
    fun takePending(ctx: Context): String {
        val raw = prefs(ctx).getString(KEY_PENDING, "[]") ?: "[]"
        prefs(ctx).edit().remove(KEY_PENDING).apply()
        return raw
    }

    fun canScheduleExact(ctx: Context): Boolean {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return true
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        return am.canScheduleExactAlarms()
    }

    /** Schedules the next occurrence (today if still ahead, otherwise tomorrow). */
    fun schedule(ctx: Context, reminder: Reminder) {
        val am = ctx.getSystemService(Context.ALARM_SERVICE) as AlarmManager
        val triggerAt = Calendar.getInstance().apply {
            set(Calendar.HOUR_OF_DAY, reminder.hour)
            set(Calendar.MINUTE, reminder.minute)
            set(Calendar.SECOND, 0)
            set(Calendar.MILLISECOND, 0)
            if (timeInMillis <= System.currentTimeMillis()) add(Calendar.DAY_OF_YEAR, 1)
        }.timeInMillis

        val pi = alarmIntent(ctx, reminder.id)
        try {
            if (canScheduleExact(ctx)) {
                am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pi)
            } else {
                am.setWindow(AlarmManager.RTC_WAKEUP, triggerAt, WINDOW_MS, pi)
            }
        } catch (e: SecurityException) {
            am.setWindow(AlarmManager.RTC_WAKEUP, triggerAt, WINDOW_MS, pi)
        }
    }

    /**
     * The alarm only carries the reminder id; the receiver reads the current
     * details from storage, so edits made after scheduling are respected.
     */
    private fun alarmIntent(ctx: Context, id: Int): PendingIntent {
        val intent = Intent(ctx, ReminderReceiver::class.java).apply {
            action = ReminderReceiver.ACTION_FIRE
            putExtra(ReminderReceiver.EXTRA_ID, id)
        }
        return PendingIntent.getBroadcast(
            ctx,
            id,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )
    }
}
