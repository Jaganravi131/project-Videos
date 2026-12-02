package com.example.habitly

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent

/**
 * Alarms are cleared on reboot and app update, and are stored as absolute
 * times, so put them back after a reboot, an update, a clock change or a time
 * zone change, and when exact-alarm access is granted.
 */
class BootReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        ReminderScheduler.rescheduleAll(context)
    }
}
