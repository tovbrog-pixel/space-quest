#!/bin/sh
# Processes the pilot's Chatterbox lines (tools/pilot_raw/*.flac) into audio/*.mp3: 1.5 semitones deeper with the
# formants lowered too, 10% faster, a little more low end, trimmed and levelled to match the other voices.
# Tune PITCH (ratio) and TEMPO here and rerun.
PITCH=${PITCH:-0.917}; TEMPO=${TEMPO:-1.1}
cd "$(dirname "$0")/.."
for f in tools/pilot_raw/*.flac; do i=$(basename "$f" .flac)
  ffmpeg -loglevel error -y -i "$f" -af "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse,rubberband=pitch=$PITCH:tempo=$TEMPO:formant=shifted:pitchq=quality,bass=g=3:f=160,loudnorm=I=-18:TP=-1.5,adelay=80,apad=pad_dur=0.12" -ac 1 -ar 24000 -b:a 48k "audio/$i.mp3"
  echo "$i $(ffprobe -v error -show_entries format=duration -of csv=p=0 audio/$i.mp3)"; done
