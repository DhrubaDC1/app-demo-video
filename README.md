<div align="center">

# app-demo-video

**Tell your AI agent "make a demo video of my app". Get a finished one.**

Real screen recordings in, a polished 1080p60 video with music out. No video editor, no npm packages, no cloud, no watermark.

[![test](https://github.com/DhrubaDC1/app-demo-video/actions/workflows/test.yml/badge.svg)](https://github.com/DhrubaDC1/app-demo-video/actions/workflows/test.yml)
[![MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

<img src="docs/demo.gif" width="800" alt="A demo video of a plant care app: title lines, a phone that zooms in on each tap, and four phones side by side in light and dark mode">

[Watch it with sound](https://github.com/DhrubaDC1/app-demo-video/raw/main/docs/demo.mp4). Fernly is a made-up app; the video is this skill's own output, from [13 lines of JSON](example/demo.json).

</div>

## Install: give your agent this prompt

Paste this into Claude Code, Codex, Cursor, or any agent that can run shell commands:

```text
Install the "app-demo-video" skill for me. Clone https://github.com/DhrubaDC1/app-demo-video,
read INSTALL.md in it, and follow it. Check that the tools it needs are there, try it on the
sample, show me the picture it makes, and tell me how to start it.
```

Then say what you want:

> Make a demo video of what we shipped this week.

<details>
<summary>Other ways to install</summary>

With the [skills CLI](https://github.com/vercel-labs/skills):

```bash
npx skills add DhrubaDC1/app-demo-video
```

By hand, for Claude Code (use your agent's own skills folder if it is another):

```bash
git clone https://github.com/DhrubaDC1/app-demo-video
mkdir -p ~/.claude/skills
cp -r app-demo-video/skills/app-demo-video ~/.claude/skills/
```

</details>

## What you get

- **A camera that follows the action.** The phone fills the frame, moves in on what matters, and pulls back.
- **Taps you can see**, placed on the frame where the screen reacts.
- **Title lines** between features, in your app's own fonts and colors.
- **Light and dark side by side**, two to four phones playing at once.
- **Music and sound** made in code, on the beat of the cuts: nothing to license.
- **Easy changes.** Swap a title or one clip and render again. Nothing is filmed twice.

## How it works

1. **Pick.** The agent reads your git history for what's new, or you tell it.
2. **Record.** It drives your Android phone or emulator, with a clean 9:41 status bar. On iPhone, record the screen yourself and hand it the files.
3. **Write.** It writes one short `demo.json`. The scripts do the rest, so it costs few tokens.
4. **Check.** It looks at one sheet of stills before rendering.
5. **Render.** Headless Chrome draws every frame, ffmpeg joins them. The 31 second sample takes about 31 seconds on a desktop PC.

Everything runs on your computer. The scripts upload nothing.

## Try it without a phone

The sample's recordings are in the repository:

```bash
git clone https://github.com/DhrubaDC1/app-demo-video && cd app-demo-video
node skills/app-demo-video/demo.mjs render example/demo.json out.mp4
```

## You need

| | For |
|---|---|
| [Node](https://nodejs.org) 22+ | the scripts |
| [ffmpeg](https://ffmpeg.org) with `drawtext` | reading and joining frames. On macOS: `brew install ffmpeg-full` |
| Chrome, Chromium or Edge | drawing them (`CHROME=/path/to/it` if it isn't found) |
| [adb](https://developer.android.com/tools/adb) and Python 3 | recording an Android phone; not needed for your own recordings |

## Without an agent

A video is a list of scenes. This is all of one:

```json
{
  "brand": "brand.json",
  "scenes": [
    { "intro": "New in", "date": "Spring update" },
    { "title": ["Water a plant", "in two taps."] },
    { "clip": "water", "focus": [[2.4, 700, 2400]] },
    { "row": [{ "clip": "water" }, { "clip": "d_water" }], "dark": true },
    { "end": true }
  ]
}
```

```bash
phone.sh rec water 8 1.2@540,553      # record 8 s, with a tap 1.2 s in
demo.mjs sheet water.mp4              # 24 frames with their times
demo.mjs stills demo.json             # every scene, before you render
demo.mjs render demo.json out.mp4
```

Every field is in [SKILL.md](skills/app-demo-video/SKILL.md).

## Status

| | Making the video | Recording Android |
|---|---|---|
| Linux | tested on every push | tested by hand on an emulator |
| macOS | tested on every push | not tested |
| Windows | tested on every push | not tested; needs WSL or Git Bash |

iPhone and iOS simulator recordings go in like any other video file, but I haven't tried one yet.

Found a bug, or made a video with it? [Open an issue](https://github.com/DhrubaDC1/app-demo-video/issues): I'd like to see it. If it saved you an afternoon in a video editor, a star helps others find it.

## License

[MIT](LICENSE). The sample's font, Schibsted Grotesk, is under the [SIL Open Font License](example/fonts/OFL.txt).
