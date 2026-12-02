# Habitly

A habit tracker with streaks, a journal with photos and voice notes, reminders, and light/dark themes.
It runs in the browser on your computer and as an Android app (APK) on your phone. All data stays on
the device; there is no account and nothing is uploaded.

Habitly is an original app modelled on the feature set of *Habit Tracker – TickOff*. It does not use
that app's code, name, or artwork.

## Features

| Area | What you get |
| --- | --- |
| Habits | Simple (done / not done), count (e.g. 8 glasses, with a target and unit), and quit habits (count clean days, log slips) |
| Schedules | Every day, chosen weekdays, or N times a week; morning / afternoon / evening / anytime groups |
| Home screen | **Streak view** (cards with current and best streak and the last 7 days) or **List view** (compact rows with a week strip to log past days) |
| Habit detail | Current and best streak, 30-day completion rate, total days kept, 16-week heatmap, linked journal entries, edit, archive, delete |
| Journal | Timeline of entries with text, photos (compressed on the device) and voice notes; link entries to a habit; filter by habit |
| Stats | Today's progress, perfect days in the last 30, total check-ins, 7-day chart, per-habit rates |
| Reminders | Per-habit daily reminder time. On Android, real alarms that fire when the app is closed and survive a reboot. In the browser, while the tab is open |
| Themes | Light, dark, or follow the system |
| Backup | Export / import a JSON file (includes photos and audio), merge or replace on import, automatic daily snapshots on the device (last 3 kept) |

## Run it on your computer

You need [Node.js](https://nodejs.org) 18 or newer.

```bash
git clone https://github.com/Jaganravi131/project-Videos.git
cd project-Videos
git checkout arena/d2fd2500-project-videos   # until this branch is merged
npm install
npm run dev
```

Open http://localhost:5173. To use it from your phone's browser on the same Wi-Fi, open the
`Network:` address Vite prints.

For the optimised build:

```bash
npm run build
npm run serve        # http://localhost:4173
```

Other commands: `npm test` (42 unit and UI tests), `npm run typecheck`.

## Install on Android

A ready-made debug APK is at [`artifacts/habitly-debug.apk`](artifacts/habitly-debug.apk). It is rebuilt
automatically by GitHub Actions whenever the app changes on this branch.

1. Download `habitly-debug.apk` to your phone (open the file on GitHub and tap **Download raw file**).
2. Open it. Android asks you to allow installs from that source (your browser or file manager): allow it.
3. Tap **Install**. Play Protect may warn about an unknown developer; choose **Install anyway**.
4. Open Habitly and allow notifications when asked so reminders can fire.

Requires Android 7.0 (API 24) or newer. The APK is signed with a debug key, so to update it later
you install the new APK over the old one; if Android refuses, uninstall first (export a backup first).

To check the download: `sha256sum -c artifacts/habitly-debug.apk.sha256` from the repository root.

### Building the APK yourself

You need JDK 17, the Android SDK (platform 34, build-tools 34.0.0) and Gradle 8.9.

```bash
npm ci && npm run build
mkdir -p android/app/src/main/assets/www && cp -r dist/. android/app/src/main/assets/www/
cd android && gradle assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

The same steps run in [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml).

## How it is built

- **Web app** (`src/`): React 18, TypeScript, Vite, Tailwind CSS. Data is stored in IndexedDB (`src/lib/db.ts`).
  Streak and completion maths lives in `src/lib/streaks.ts`.
- **Android shell** (`android/`): a small Kotlin app that loads the built web app from its own assets in a
  WebView and adds what a browser can't do: exact alarms for reminders (`ReminderScheduler.kt`),
  rescheduling after a reboot (`BootReceiver.kt`), notification permission, the system share sheet
  for backups, and a status bar that follows the theme.
- **Icons**: `scripts/make-icons.py` generates the web and Android launcher icons.

## Repository extras

`.claude/skills/` holds reverse-engineering agent skills installed earlier in this project; they are
not part of the app.
