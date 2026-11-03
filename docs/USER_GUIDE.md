# AURA BREAK User Guide

AURA BREAK is a break coach that sits in the Windows tray. Everything stays on your PC. It has no account and no network connection.

The breaks, wellness and yoga content is educational, not medical advice. For any back, eye or health concern, consult a qualified professional.

## The valley

The app is one place, a valley, with a small water spirit called Aura as your guide. Each kind of break has its own location:

- **The Far Ridge:** eyes
- **The Lotus Lake:** breath
- **The Cedar Terrace:** movement
- **The Lamp Sanctum:** meditation

Every break you finish or log lights a lantern over the valley. Lanterns raise your level: First Light, Lamp Bearer (5), Path Walker (15), Valley Friend (40), Ridge Keeper (100), Keeper of the Valley (250). A missed break takes nothing away.

## First run

A setup of seven short cards appears the first time, each in a different location.

1. **Welcome.** Read and click Next.
2. **Your day.** Explains that work hours, meals and yoga are editable later.
3. **Your body.** Click the parts to protect on the figure: lower back or slip disc, knee, wrist, neck. Lower-back mode replaces loaded forward bends with a standing back-extension.
4. **What matters most.** An explanation of priorities.
5. **Coaching style.** Choose gentle, firm or drill-sergeant.
6. **How it senses fatigue.** Keyboard and mouse timing and counts only, never what you type. It never uses a camera.
7. **You're set.** A break comes after 52 minutes of focus, with a short eye break every 20.

## The tray icon

The ring near the clock shows the time to your next break. Click it to open the dashboard. Right-click it for:

- **Open dashboard**
- **Start break now**
- **Snooze 5 min**
- **Log a break...** opens a short form for a break you took away from the app
- **Pause AURA BREAK**
- **Quit**

Closing the main window keeps the app running. Use **Quit** to stop it.

## How breaks reach you

1. A chime and a spoken line first.
2. A small floating card if you carry on. **Start now** begins the session, **Snooze 5 min** delays it, and the cross skips it.
3. A full-screen guided session if you keep ignoring it. Gentle coaching stops at the card.

While you are full-screen in a creative application, normal breaks wait. Eye-strain and lower-back breaks do not.

When your PC is busy with a long render, AURA BREAK offers a longer recovery session.

## During a break

A calm voice talks you through the session while a background track plays under it. The screen takes you to the location for that break and shows the name, an animated guide to follow and a timer. In a breathing session you hear the introduction first, with **Listen** on screen. Then a lotus opens as you breathe in and closes as you breathe out, and the voice counts the first few rounds in. When the time is up, a chime and a closing line play, a lantern rises, and the app asks whether it helped.

To start any session yourself, click a location on the valley map, or click **Sessions** on the dashboard. They are:

- **Eyes:** 20-20-20 distance gaze, palming, figure-8 and saccades, blink restoration, candle gaze.
- **Breath:** box breathing, Nadi Shodhana, Bhramari, gentle Kapalabhati (daytime only), 4-7-8, Ujjayi, coherent breathing.
- **Movement:** standing back-extension, seated cat-cow, wrist and finger flow, neck rolls, shoulder rolls, wall chest-opener, legs up the wall, seated spinal twist.
- **Meditation:** body scan, yoga nidra.

## The dashboard

Open it from the tray. The valley fills the window, and the panels along the bottom show the time to your next break, focus hours, breaks taken and skipped, hydration (**+ glass** adds one) and your Strain Index. **Start break now** picks a session for you. Aura's note at the top right gives one plain insight. Use **Day** and **Week** to change the range, and the **Mood** and **Energy** buttons to note how you feel.

The Strain Index compares your typing and mouse rhythm with your own 7-day baseline, so it takes about a week to settle.

**Export:** click the CSV or Markdown export button on the dashboard. The file is written to your data folder as `aura_export.csv` or `aura_export.md`.

**Log a break** records a break you took away from the app, and lights a lantern for it.

## Settings

Open the dashboard, then Settings.

**Schedule**

1. Each anchor (breakfast, lunch, dinner, yoga class) shows its allowed window.
2. Pick a new time, then click away to save. It stays inside the window.
3. Click **Start today's yoga class (1 h)** when your class begins. The yoga anchor needs this each day.
4. **Focus cycle:** 25, 52 or 90 minutes of focus before a longer break.
5. **Lock the keyboard and mouse:** off by default. It needs the app to run as administrator, or Windows ignores it.

**Sound**

- **Spoken guidance:** on or off.
- **Voice volume** and **Background volume**.
- **Background:** Auto fits each break. You can also choose Silence or one track for all breaks. **Hear background** and **Hear voice** let you test them. The binaural tracks work best on headphones.
- **Valley music on the dashboard:** off by default. Switch it on to hear a quiet valley theme while the dashboard is open. It stops when you close the window to the tray, and a break's own background takes over during a break.

**Sensing**

- **Keystroke and mouse rhythm:** on or off.
- **Recalibrate Strain Index:** restarts your baseline.

**Circadian**

- Set work start, work end, wind-down start and target bedtime as times such as `11:00`.
- Turn the warm-screen suggestion after sunset on or off.

**Privacy**

- Shows where your data lives, with **Export all data (CSV)**.

**Motion**

- **Full** or **Calm**. Calm stills the drifting and the particles. The app also follows the Windows setting to reduce animation.

## Backing up

Close the app from the tray, then copy `%APPDATA%\AuraBreak\data.sqlite`. For the portable version, copy its `data` folder. To restore, close the app and copy the file back.

## On your phone

The Android version has the valley, all 22 voiced sessions with the music, lanterns and levels, and the day panel. It cannot read your typing, so it has no Strain Index and no flow guard. It reminds you every 52 minutes (or the cycle you choose) during your reminder hours instead.

1. Copy the APK to the phone and open it. Allow installs from that source if Android asks, and choose Install anyway if Play Protect asks.
2. Answer the seven cards and allow notifications.
3. Tap a reminder to start that break. Tap **Start break now** on the valley for one at any time.
4. In Settings, choose your reminder hours, the cycle, the voice and the background. **Break reminders** turns the reminders off.

Update by installing the newer APK over the old one. Your lanterns and settings stay. Everything is kept on the phone, and nothing is sent anywhere.

## Reinstalling

Running the one-click installer over an existing copy upgrades it and keeps your data. The wizard installer (built with `-Advanced`) offers three choices:

- **Upgrade:** installs the new version and keeps your data.
- **Repair:** re-extracts app files and keeps your data.
- **Clean reinstall:** deletes `%APPDATA%\AuraBreak` first. Back up before choosing this.

## Troubleshooting

- **No break appeared:** check the tray menu in case it is paused, and check for a full-screen application holding non-urgent breaks.
- **No sound:** check **Settings**, **Sound**, then the Windows volume mixer. **Hear voice** tests it.
- **Sunset time seems off:** location is estimated from your PC's time zone.
