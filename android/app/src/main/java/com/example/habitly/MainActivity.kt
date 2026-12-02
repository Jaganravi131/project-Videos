package com.example.habitly

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.provider.MediaStore
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.PermissionRequest
import android.webkit.ServiceWorkerClient
import android.webkit.ServiceWorkerController
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.core.app.ActivityCompat
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.core.content.FileProvider
import androidx.webkit.WebViewAssetLoader
import org.json.JSONArray
import org.json.JSONObject
import java.io.File

/**
 * Hosts the web app that is bundled in `assets/www`.
 *
 * Pages are served through [WebViewAssetLoader] on an https origin so that
 * IndexedDB, local storage and the camera/microphone APIs behave the same way
 * they do in a browser.
 */
class MainActivity : Activity() {

    private lateinit var webView: WebView
    private lateinit var assetLoader: WebViewAssetLoader
    private var fileCallback: ValueCallback<Array<Uri>>? = null
    private var cameraUri: Uri? = null
    private var pendingPermissionRequest: PermissionRequest? = null

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        webView = WebView(this)
        setContentView(webView)

        assetLoader = WebViewAssetLoader.Builder()
            .addPathHandler("/", WebViewAssetLoader.AssetsPathHandler(this))
            .build()

        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            databaseEnabled = true
            mediaPlaybackRequiresUserGesture = true
            allowFileAccess = false
            allowContentAccess = false
            userAgentString = "$userAgentString HabitlyAndroid/1.0"
        }
        webView.setBackgroundColor(ContextCompat.getColor(this, R.color.window_background))
        webView.addJavascriptInterface(AndroidBridge(this), "AndroidBridge")

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(
                view: WebView,
                request: WebResourceRequest
            ): WebResourceResponse? = assetLoader.shouldInterceptRequest(request.url)
        }

        webView.webChromeClient = object : WebChromeClient() {
            override fun onShowFileChooser(
                webView: WebView,
                callback: ValueCallback<Array<Uri>>,
                params: FileChooserParams
            ): Boolean = openFileChooser(callback, params)

            override fun onPermissionRequest(request: PermissionRequest) {
                handleWebPermissionRequest(request)
            }
        }

        // If the page ever registers a service worker, its requests must be
        // routed through the asset loader too.
        ServiceWorkerController.getInstance().setServiceWorkerClient(object : ServiceWorkerClient() {
            override fun shouldInterceptRequest(request: WebResourceRequest): WebResourceResponse? =
                assetLoader.shouldInterceptRequest(request.url)
        })

        applyStatusBar(isDarkTheme(this))
        val habit = intent?.getStringExtra(EXTRA_OPEN_HABIT)
        webView.loadUrl(if (habit.isNullOrEmpty()) START_URL else "$START_URL#/habit/${Uri.encode(habit)}")
    }

    /** A notification was tapped while the app was already running. */
    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        val habit = intent.getStringExtra(EXTRA_OPEN_HABIT)
        if (!habit.isNullOrEmpty() && ::webView.isInitialized) {
            webView.evaluateJavascript(
                "location.hash = '#/habit/' + encodeURIComponent(${JSONObject.quote(habit)})",
                null
            )
        }
    }

    /** Lets the page pick up ticks made from notifications while it was in the background. */
    override fun onResume() {
        super.onResume()
        if (::webView.isInitialized) {
            webView.evaluateJavascript("window.dispatchEvent(new Event('habitly:resume'))", null)
        }
    }

    /**
     * Back closes the top dialog or photo viewer first (the page reports whether
     * it handled it), then goes back a screen, then leaves the app.
     */
    @Suppress("DEPRECATION")
    override fun onBackPressed() {
        if (!::webView.isInitialized) {
            super.onBackPressed()
            return
        }
        webView.evaluateJavascript(
            "(window.habitlyHandleBack && window.habitlyHandleBack()) ? 'handled' : 'no'"
        ) { result ->
            when {
                result == "\"handled\"" -> Unit
                webView.canGoBack() -> webView.goBack()
                else -> super@MainActivity.onBackPressed()
            }
        }
    }

    override fun onDestroy() {
        if (::webView.isInitialized) webView.destroy()
        super.onDestroy()
    }

    // region file chooser (photos, backup import)

    private fun openFileChooser(
        callback: ValueCallback<Array<Uri>>,
        params: WebChromeClient.FileChooserParams
    ): Boolean {
        fileCallback?.onReceiveValue(null)
        fileCallback = callback
        cameraUri = null

        val accept = params.acceptTypes?.filter { it.isNotBlank() && it != "*/*" } ?: emptyList()
        val wantsImage = accept.any { it.startsWith("image/") }
        val mime = when {
            wantsImage -> "image/*"
            accept.any { it.startsWith("audio/") } -> "audio/*"
            // Many file managers label .json files as text/plain or octet-stream,
            // so a strict MIME filter would grey out backups. The app validates the file.
            else -> "*/*"
        }

        val content = Intent(Intent.ACTION_GET_CONTENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = mime
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
        }
        val chooser = Intent.createChooser(content, null)
        if (wantsImage) {
            cameraIntent()?.let { chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, arrayOf(it)) }
        }

        return try {
            startActivityForResult(chooser, REQ_FILE)
            true
        } catch (e: ActivityNotFoundException) {
            fileCallback = null
            callback.onReceiveValue(null)
            false
        }
    }

    private fun cameraIntent(): Intent? {
        val camera = Intent(MediaStore.ACTION_IMAGE_CAPTURE)
        if (camera.resolveActivity(packageManager) == null) return null
        val dir = File(cacheDir, "camera").apply { mkdirs() }
        val file = File(dir, "photo_${System.currentTimeMillis()}.jpg")
        val uri = try {
            FileProvider.getUriForFile(this, "$packageName.fileprovider", file)
        } catch (e: Exception) {
            return null
        }
        cameraUri = uri
        camera.putExtra(MediaStore.EXTRA_OUTPUT, uri)
        camera.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION)
        return camera
    }

    override fun onActivityResult(requestCode: Int, resultCode: Int, data: Intent?) {
        super.onActivityResult(requestCode, resultCode, data)
        if (requestCode != REQ_FILE) return

        val callback = fileCallback
        fileCallback = null
        val camera = cameraUri
        cameraUri = null
        if (callback == null) return

        if (resultCode != RESULT_OK) {
            callback.onReceiveValue(null)
            return
        }

        val uris = ArrayList<Uri>()
        data?.clipData?.let { clip ->
            for (i in 0 until clip.itemCount) uris.add(clip.getItemAt(i).uri)
        }
        if (uris.isEmpty()) data?.data?.let { uris.add(it) }
        if (uris.isEmpty() && camera != null) uris.add(camera)

        callback.onReceiveValue(if (uris.isEmpty()) null else uris.toTypedArray())
    }

    // endregion

    // region runtime permissions

    private fun handleWebPermissionRequest(request: PermissionRequest) {
        val wantsAudio = request.resources.any { it == PermissionRequest.RESOURCE_AUDIO_CAPTURE }
        if (!wantsAudio) {
            request.deny()
            return
        }
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) ==
            PackageManager.PERMISSION_GRANTED
        ) {
            request.grant(request.resources)
        } else {
            pendingPermissionRequest = request
            ActivityCompat.requestPermissions(this, arrayOf(Manifest.permission.RECORD_AUDIO), REQ_AUDIO)
        }
    }

    override fun onRequestPermissionsResult(
        requestCode: Int,
        permissions: Array<out String>,
        grantResults: IntArray
    ) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        when (requestCode) {
            REQ_AUDIO -> {
                val request = pendingPermissionRequest
                pendingPermissionRequest = null
                if (request != null) {
                    val granted = grantResults.isNotEmpty() &&
                        grantResults[0] == PackageManager.PERMISSION_GRANTED
                    if (granted) request.grant(request.resources) else request.deny()
                }
            }

            REQ_NOTIF -> {
                val granted = grantResults.isNotEmpty() &&
                    grantResults[0] == PackageManager.PERMISSION_GRANTED
                webView.evaluateJavascript(
                    "window.dispatchEvent(new CustomEvent('habitly:notification-permission'," +
                        "{detail:{granted:$granted}}))",
                    null
                )
            }
        }
    }

    // endregion

    // region system bars

    @Suppress("DEPRECATION")
    private fun applyStatusBar(dark: Boolean) {
        window.statusBarColor = ContextCompat.getColor(
            this,
            if (dark) R.color.status_bar_dark else R.color.status_bar_light
        )
        var flags = window.decorView.systemUiVisibility
        flags = if (dark) {
            flags and View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR.inv()
        } else {
            flags or View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            flags = if (dark) {
                flags and View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR.inv()
            } else {
                flags or View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR
            }
        }
        window.decorView.systemUiVisibility = flags
    }

    // endregion

    /** Methods the web app can call as `window.AndroidBridge.*`. */
    private inner class AndroidBridge(private val activity: Activity) {

        /**
         * Replaces the full reminder set with a JSON array of
         * `{id, title, hour, minute, daysMask}`. Returns how many were stored,
         * or -1 if the payload could not be read.
         */
        @JavascriptInterface
        fun setReminders(json: String): Int = try {
            val arr = JSONArray(json)
            val reminders = (0 until arr.length()).map { i -> Reminder.fromJson(arr.getJSONObject(i)) }
            ReminderScheduler.replaceAll(activity, reminders)
            reminders.size
        } catch (e: Exception) {
            -1
        }

        /** Ticks made with "Mark as done" on a notification, as JSON `[{habitId, date}]`; clears the queue. */
        @JavascriptInterface
        fun takePendingActions(): String = ReminderScheduler.takePending(activity)

        @JavascriptInterface
        fun canScheduleExactAlarms(): Boolean = ReminderScheduler.canScheduleExact(activity)

        /** True when battery optimisation will not delay or drop reminders. */
        @JavascriptInterface
        fun isBatteryUnrestricted(): Boolean {
            val pm = activity.getSystemService(Context.POWER_SERVICE) as PowerManager
            return pm.isIgnoringBatteryOptimizations(activity.packageName)
        }

        @JavascriptInterface
        fun openNotificationSettings() {
            activity.runOnUiThread {
                val intent = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, activity.packageName)
                } else {
                    appDetailsIntent()
                }
                openSettings(intent)
            }
        }

        @JavascriptInterface
        fun openBatterySettings() {
            activity.runOnUiThread { openSettings(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) }
        }

        private fun appDetailsIntent() = Intent(
            Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
            Uri.fromParts("package", activity.packageName, null)
        )

        private fun openSettings(intent: Intent) {
            try {
                activity.startActivity(intent)
            } catch (e: ActivityNotFoundException) {
                try {
                    activity.startActivity(appDetailsIntent())
                } catch (e2: ActivityNotFoundException) {
                    Toast.makeText(activity, "Could not open settings", Toast.LENGTH_SHORT).show()
                }
            }
        }

        @JavascriptInterface
        fun requestNotificationPermission() {
            activity.runOnUiThread {
                if (Build.VERSION.SDK_INT >= 33) {
                    ActivityCompat.requestPermissions(
                        activity,
                        arrayOf(Manifest.permission.POST_NOTIFICATIONS),
                        REQ_NOTIF
                    )
                }
            }
        }

        @JavascriptInterface
        fun hasNotificationPermission(): Boolean = NotificationHelper.canPost(activity)

        /** Posts a real notification so the user can check the whole path. */
        @JavascriptInterface
        fun testNotification(): Boolean {
            if (!NotificationHelper.canPost(activity)) return false
            NotificationHelper.ensureChannel(activity)
            val notification = NotificationCompat.Builder(activity, NotificationHelper.CHANNEL_ID)
                .setSmallIcon(R.drawable.ic_notification)
                .setColor(0xFFFFD60A.toInt())
                .setContentTitle("Habitly")
                .setContentText("Notifications are working. Reminders will look like this.")
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setAutoCancel(true)
                .build()
            return try {
                NotificationManagerCompat.from(activity).notify(TEST_NOTIFICATION_ID, notification)
                true
            } catch (e: SecurityException) {
                false
            }
        }

        @JavascriptInterface
        fun setTheme(dark: Boolean) {
            activity.getSharedPreferences(PREFS, Context.MODE_PRIVATE)
                .edit().putBoolean(KEY_DARK, dark).apply()
            activity.runOnUiThread { applyStatusBar(dark) }
        }

        @JavascriptInterface
        fun toast(message: String) {
            activity.runOnUiThread {
                Toast.makeText(activity, message, Toast.LENGTH_SHORT).show()
            }
        }

        /** Writes a base64 payload to cache and opens the Android share sheet. */
        @JavascriptInterface
        fun shareFile(fileName: String, mime: String, base64: String): Boolean {
            activity.runOnUiThread {
                try {
                    val safeName = fileName.replace(Regex("[^A-Za-z0-9._-]"), "_")
                    val dir = File(activity.cacheDir, "exports").apply { mkdirs() }
                    val file = File(dir, safeName)
                    file.writeBytes(android.util.Base64.decode(base64, android.util.Base64.DEFAULT))
                    val uri = FileProvider.getUriForFile(
                        activity,
                        "${activity.packageName}.fileprovider",
                        file
                    )
                    val send = Intent(Intent.ACTION_SEND).apply {
                        type = mime
                        putExtra(Intent.EXTRA_STREAM, uri)
                        addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                    }
                    activity.startActivity(Intent.createChooser(send, null))
                } catch (e: Exception) {
                    Toast.makeText(activity, "Could not export file", Toast.LENGTH_SHORT).show()
                }
            }
            return true
        }
    }

    companion object {
        const val START_URL = "https://appassets.androidplatform.net/www/index.html"
        const val EXTRA_OPEN_HABIT = "openHabit"
        private const val REQ_FILE = 1001
        private const val REQ_AUDIO = 1002
        private const val REQ_NOTIF = 1003
        private const val TEST_NOTIFICATION_ID = 1
        private const val PREFS = "habitly_ui"
        private const val KEY_DARK = "dark"

        fun isDarkTheme(context: Context): Boolean =
            context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean(KEY_DARK, false)
    }
}
