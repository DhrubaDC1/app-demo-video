---
name: app-demo-video
description: Make a finished demo video of a phone app from real screen recordings - title lines, a phone that zooms in and follows the action, tap marks, light and dark side by side, music. Cheap to run, since the scripts do the work and only a short JSON is written. Use when the user wants a demo, showcase, release or "what's new" video of a phone app ("make a demo video of what's done today", "demo this feature", "a video for the release post"), or wants to change one made this way.
---

# App demo video

`K` is the folder this file is in. Record the phone, write `demo.json`, look at one sheet, render.
Don't read or rewrite `film.html`, `demo.mjs` or `phone.sh` unless one fails: running a script without arguments prints its usage.
Needs Node 22+, ffmpeg and Chrome or Chromium; `adb` and Python 3 to record Android.

## 1. What to show

- In a code repository, "today" or "this release" means every branch: `git log --all --since=midnight --format='%h %D %s'`, also in the app's backend. Commit subjects are enough; open code only for a screen you can't reach.
- Pick 2-5 features. Leave out what can't be seen on screen. Tell the user what is on an unmerged branch.
- Ask before anything that costs money, sends something, or changes a real account.

## 2. Record

Work in `~/Videos/app-demos/<app>-<date>/`; keep it, so that the video can be changed later.

**Android phone or emulator** (macOS, Linux; on Windows in WSL or Git Bash):

    $K/phone.sh setup                       # clean status bar, light mode
    $K/phone.sh ls                          # labels with the x,y to tap
    $K/phone.sh rec profile 13 1.5@975,220  # profile.mp4: 13 s, a tap 1.5 s in
    $K/phone.sh rec form 9 1.5@540,1002 "3=Ada Lovelace"
    $K/phone.sh restore                     # always, also after a failure

**iPhone, or any recording the user has:** put each one in the folder as `NAME.mp4`. Convert a `.mov` with
`ffmpeg -i in.mov -an NAME.mp4`. In the iOS simulator:

    xcrun simctl status_bar booted override --time 9:41 --batteryState charged --batteryLevel 100
    xcrun simctl io booted recordVideo --codec h264 NAME.mov    # Ctrl-C ends it

Its taps aren't known, so read them off the sheet and list them in the scene: `"taps": [[seconds, x, y]]`, in px of the recording.

Then, for each recording:

    node $K/demo.mjs sheet profile.mp4      # profile.jpg: 24 frames with their times

- Start on the screen before the feature, so the tap that opens it is seen.
- Look at one sheet per recording; `sheet CLIP FROM TO` zooms into a stretch. Use made-up names, emails and codes, and no notifications or location that give someone away.
- For light and dark, record the same thing again after `phone.sh dark`.
- An emulator another session is using: ask first. Never stop servers you didn't start.

## 3. demo.json

All times are seconds in the recording, as on its sheet.

```json
{
  "brand": "../myapp.json",
  "scenes": [
    { "intro": "New in", "date": "29 December 2026" },
    { "title": ["Guests see", "why to sign up."] },
    { "clip": "profile", "to": 11.3, "focus": [[2.4, 335, 1685]], "ticks": [4.1, 6.7, 9.3] },
    { "title": ["Both in", "light and dark."] },
    { "row": [{ "clip": "profile" }, { "clip": "d_profile" }], "dark": true },
    { "end": true }
  ]
}
```

| Scene | Fields |
|---|---|
| `{"intro": "New in", "date": "29 December 2026"}` | |
| `{"title": ["Guests see", "why to sign up."]}` | plain words, then the highlighted ones; at most 7 words |
| `{"clip": "profile", ...}` | `focus`: `[[time, top, bottom, seconds?]]`, the camera has moved in on that band of the screen (px of the recording) by that time; without it the whole phone stays in view. It pulls back by itself at the end; `"stay": true` stops that. `from`, `to`: part to use. `skip`: `[[from, to, hold?]]` cuts out a wait. `ticks`: times of a soft note, when something appears. `taps`: instead of the recorded ones. `bars`: length in 2.3 s bars, if the default is wrong. `card`: something shown beside the phone, such as an email: `in`, `out`, `small`, `head`, `big`, `strong`, `body`. |
| `{"row": [{"clip": "a", "from": 2}, ...], "dark": true}` | 2-4 phones playing at once, the right half of them on black. `rate`: speed, 1.3 if left out. `bars`: 2.5 if left out |
| `{"end": true}` | or a line of text for under the name |

Put a title before each clip; 45-90 s in all.
Claims on screen must be true of the app. Text on a card is quoted from the real thing.

**Brand:** `brand` is the path of a file with the app's `name`, `logo`, `fonts` and `colors`; keep it one folder up, for the app's next video. Take them from the app's own icon and theme file. Paths in it start from its folder. All but `name` and `logo` can be left out:

```json
{
  "name": "My App",
  "logo": "logo.svg",
  "logoGap": 16,
  "fonts": { "400": "Brand-Regular.ttf", "600": "Brand-SemiBold.ttf" },
  "colors": { "canvas": "#F7F7F8", "ink": "#111114", "accent": "#2E6BFF", "end1": "#2E6BFF", "end2": "#173C9C", "endInk": "#FFFFFF" }
}
```

## 4. Check, render, hand over

    node $K/demo.mjs stills demo.json            # stills.jpg: look at it once, fix, repeat only if something was wrong
    node $K/demo.mjs render demo.json OUT.mp4    # 1-2 minutes: run it in the background and wait to be told

The render checks its own length and removes its temporary files. The stills already showed the pictures: no more sheets of the result.
Save it where the project keeps recordings, uncommitted. Tell the user the path, what is in it by time,
what isn't merged or live yet, and anything private in shot.
To send it somewhere with a size limit: `ffmpeg -i OUT.mp4 -vf scale=1280:-2,fps=30 -crf 26 -movflags +faststart small.mp4`.

**Changing one:** edit `demo.json` in its folder, re-record only the clip that changed, then stills and render.
