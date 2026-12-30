#!/usr/bin/env bash
# Drives and records an Android phone or emulator. Set ANDROID_SERIAL if more than one is connected.
#   setup | restore          clean status bar (9:41, full battery) and light mode; restore puts all of it back
#   dark | light             switch the phone's mode
#   ls                       what is on screen: label and x,y to tap
#   tap LABEL|x,y            tap it
#   back
#   shot FILE.jpg            small screenshot
#   rec NAME SECS [T@x,y | T=text ..]
#                            record NAME.mp4 in this folder, tapping x,y or typing T seconds in; writes NAME.taps.json
set -euo pipefail
STATE=${XDG_RUNTIME_DIR:-/tmp}/app-demo-phone-state
sh_() { adb shell "$@" </dev/null; }
demo() { sh_ am broadcast -a com.android.systemui.demo -e command "$@" >/dev/null; }
put_back() { if [ "$3" = null ]; then sh_ settings delete "$1" "$2" >/dev/null; else sh_ settings put "$1" "$2" "$3"; fi; }
nodes() {
  sh_ uiautomator dump /sdcard/_u.xml >/dev/null 2>&1; adb exec-out cat /sdcard/_u.xml; sh_ rm -f /sdcard/_u.xml
}
list() {
  nodes | python3 -c '
import re,sys,html
seen=set()
for n in re.findall(r"<node [^>]*>",sys.stdin.read()):
    a=lambda k:html.unescape((re.search(r"\b"+k+r"=\"([^\"]*)\"",n) or ["",""])[1])
    label=(a("content-desc") or a("text")).replace("\n"," ")
    if not label or label in seen: continue
    seen.add(label); x,y,X,Y=map(int,re.findall(r"\d+",a("bounds")))
    print(f"{(x+X)//2},{(y+Y)//2}\t{label[:60]}")'
}
case ${1:-} in
setup)
  # Kept from the first setup: a second one would save its own changes.
  [ -e "$STATE" ] || echo "$(sh_ settings get global sysui_demo_allowed) $(sh_ cmd uimode night | awk '{print $NF}') $(sh_ settings get secure stylus_handwriting_enabled)" > "$STATE"
  sh_ settings put global sysui_demo_allowed 1; demo enter; demo clock -e hhmm 0941
  demo battery -e level 100 -e plugged false; demo network -e wifi show -e level 4; demo notifications -e visible false
  # Or an emulator covers the fields with a small floating toolbar while typing.
  sh_ settings put secure stylus_handwriting_enabled 0
  sh_ cmd uimode night no >/dev/null; cat "$STATE" ;;
restore)
  read -r allowed night stylus < "$STATE"; demo exit
  put_back global sysui_demo_allowed "$allowed"; put_back secure stylus_handwriting_enabled "$stylus"
  sh_ cmd uimode night "$night"; rm "$STATE" ;;
dark) sh_ cmd uimode night yes; sleep 2.5 ;;
light) sh_ cmd uimode night no; sleep 2.5 ;;
back) sh_ input keyevent BACK; sleep 1.5 ;;
ls) list ;;
tap)
  at=$2; [[ $at =~ ^[0-9]+,[0-9]+$ ]] || at=$(list | awk -F'\t' -v q="$2" '$2==q{print $1; f=1; exit} index($2,q)&&!p{p=$1} END{if(!f&&p)print p}')
  [ -n "$at" ] || { echo "not on screen: $2" >&2; exit 1; }
  sh_ input tap "${at/,/ }"; echo "tapped $at"; sleep 1.5 ;;
shot) adb exec-out screencap -p | ffmpeg -v error -y -i - -vf scale=400:-1 "$2" ;;
rec)
  name=$2 secs=$3; shift 3; start=$(python3 -c 'import time;print(time.time())')
  sh_ screenrecord --bit-rate 24000000 --time-limit "$secs" /sdcard/_r.mp4 & pid=$!
  for t in "$@"; do
    at=${t%%[@=]*}; what=${t#*[@=]}
    sleep "$(python3 -c "import time;print(max(0,$start+$at-time.time()))")"
    # %s is how `input text` writes a space.
    if [[ $t == "$at="* ]]; then sh_ input text "'${what// /%s}'"; else sh_ input tap "${what/,/ }"; fi
  done
  wait $pid; sleep .7; adb pull -q /sdcard/_r.mp4 "$name.mp4" >/dev/null; sh_ rm /sdcard/_r.mp4
  # The recording starts a moment after it is asked to, so each tap is placed just before the change it caused.
  ffmpeg -hide_banner -i "$name.mp4" -vf "fps=30,scale=108:-1,select='gt(scene,0.03)',metadata=print:file=-" -f null - 2>/dev/null |
    python3 -c '
import json,re,sys
name,taps=sys.argv[1],sys.argv[2:]
cuts=[float(x) for x in re.findall(r"pts_time:([\d.]+)",sys.stdin.read())]
out=[]
for t in taps:
    if "@" not in t.split("=")[0]: continue
    s,xy=t.split("@"); s=float(s)
    c=next((c for c in cuts if s-.4<=c<=s+1.2),None)
    out.append([round(c-.1 if c else s,2),*map(int,xy.split(","))])
    if not c: print(f"no screen change seen after the tap at {s}: check it on the sheet")
json.dump(out,open(name+".taps.json","w")); print(name,"taps",out)' "$name" "$@" ;;
*) sed -n '2,11p' "$0" ;;
esac
