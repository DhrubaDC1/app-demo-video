# Installing app-demo-video

Instructions for an AI agent. Do these in order, and tell the user before installing any program.

1. **Find your skills folder.** Claude Code: `~/.claude/skills/`. Codex and others: `~/.agents/skills/`, or the one your own docs name. Create it if it is missing.
2. **Copy the skill** into it: the folder `skills/app-demo-video` of this repository, whole, so that `<skills folder>/app-demo-video/SKILL.md` exists. If there is one already, show the user what differs and ask before replacing it.
3. **Check the tools** and list the missing ones with the command that installs them on this system. Install them only if the user says yes.

   | Tool | For | Check |
   |---|---|---|
   | Node 22+ | everything | `node --version` |
   | ffmpeg, with `drawtext` | everything | `ffmpeg -hide_banner -filters` lists `drawtext` |
   | Chrome, Chromium or Edge | drawing the video | installed, or `CHROME` set to its path |
   | adb and Python 3 | recording an Android phone | `adb version`, `python3 --version` |

4. **Try it** on the sample in this repository; it needs no phone:

       node <skills folder>/app-demo-video/demo.mjs stills example/demo.json

   It ends with `total 31.2s` and leaves `example/stills.jpg`. Look at the picture: it should show a plant app on a phone.
5. **Tell the user** it is installed, that a new session may be needed before it is listed, and how to start it: "make a demo video of my app", or `/app-demo-video` in Claude Code.

No skills support? Leave the clone where it is, and when the user asks for a demo video, read `skills/app-demo-video/SKILL.md` and follow it.
