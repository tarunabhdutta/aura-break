# AURA BREAK User Guide

AURA BREAK is a break coach that sits in the Windows tray. Everything stays on your PC. It has no account and no network connection.

The breaks, wellness and yoga content is educational, not medical advice. For any back, eye or health concern, consult a qualified professional.

This version has no audio or pose animations yet, so breaks are shown on screen in silence.

## First run

A setup of seven short cards appears the first time.

1. **Welcome.** Read and click Next.
2. **Your day.** Explains that work hours, meals and yoga are editable later.
3. **Your body.** Tick anything to protect: lower back or slip disc, knee, wrist, neck. Lower-back mode replaces loaded forward bends with a standing back-extension.
4. **What matters most.** An explanation of priorities.
5. **Coaching style.** Choose gentle, firm or drill-sergeant.
6. **How it senses fatigue.** Keyboard and mouse timing and counts only, never what you type. The webcam stays off.
7. **You're set.** The default cycle is 52 minutes of focus and 17 minutes of break.

## The tray icon

The ring near the clock shows the time to your next break. Right-click it for:

- **Open dashboard**
- **Start break now**
- **Snooze 5 min**
- **Log a break...** opens the dashboard (a log form is not built yet)
- **Pause AURA BREAK**
- **Quit**

Closing the main window keeps the app running. Use **Quit** to stop it.

## How breaks reach you

1. A soft cue first.
2. A small floating card if you carry on. Click the cross to skip it.
3. A full-screen guided session if you keep ignoring it.

While you are full-screen in a creative application, normal breaks wait. Eye-strain and lower-back breaks do not.

When your PC is busy with a long render, AURA BREAK offers a longer recovery session.

## During a break

The break screen shows the name, the guidance and a timer. Breathing breaks have a visual pacer that shows when to inhale, hold and exhale.

The library includes:

- **Eyes:** 20-20-20 distance gaze, palming, figure-8 and saccades, blink restoration, candle gaze.
- **Breath:** box breathing, Nadi Shodhana, Bhramari, gentle Kapalabhati (daytime only), 4-7-8, Ujjayi, coherent breathing.
- **Movement:** standing back-extension, seated cat-cow, wrist and finger flow, neck rolls, shoulder rolls, wall chest-opener, legs up the wall, seated spinal twist.
- **Meditation:** body scan, yoga nidra.

## The dashboard

Open it from the tray. It shows the time to your next break, focus hours, breaks taken and skipped, hydration (**+ glass** adds one), your Strain Index and one plain insight. Use **day** and **week** to change the range, and the **Mood** and **Energy** buttons to note how you feel.

The Strain Index compares your typing and mouse rhythm with your own 7-day baseline, so it takes about a week to settle.

**Export:** click the CSV or Markdown export button on the dashboard. The file is written to your data folder as `aura_export.csv` or `aura_export.md`.

## Settings

Open the dashboard, then Settings.

**Schedule**

1. Each anchor (breakfast, lunch, dinner, yoga class) shows its allowed window.
2. Pick a new time, then click away to save. It stays inside the window.
3. Click **Start today's yoga class (1 h)** when your class begins. The yoga anchor needs this each day.

**Sensing**

- **Tier 1, keystroke and mouse dynamics:** on or off.
- **Tier 2, webcam:** this version has no working webcam sensing.
- **Recalibrate Strain Index:** restarts your baseline.

**Circadian**

- Set work start, work end, wind-down start and target bedtime as times such as `11:00`.
- Turn the warm-screen suggestion after sunset on or off.

**Privacy**

- Shows where your data lives, with **Export all data (CSV)**.

## Backing up

Close the app from the tray, then copy `%APPDATA%\AuraBreak\data.sqlite`. For the portable version, copy its `data` folder. To restore, close the app and copy the file back.

## Reinstalling

Running the installer over an existing copy offers three choices:

- **Upgrade:** installs the new version and keeps your data.
- **Repair:** re-extracts app files and keeps your data.
- **Clean reinstall:** deletes `%APPDATA%\AuraBreak` first. Back up before choosing this.

## Troubleshooting

- **No break appeared:** check the tray menu in case it is paused, and check for a full-screen application holding non-urgent breaks.
- **No sound:** this version has no audio files.
- **Sunset time seems off:** location is estimated from your PC's time zone.
