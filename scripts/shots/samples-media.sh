#!/bin/sh
# Makes the sample video, music and archive the screenshots open in
# Offlane's tools, from the pictures samples.mjs draws: a ten-second walk
# along the harbour with a tune under it, shorter ones of the hills and the
# bay, the bay again as an editor exports it (ProRes in a .mov), the tune
# alone, and a zip of three pictures. Everything in them is made here.
#
#   sh scripts/shots/samples-media.sh
#
# It needs ffmpeg with libx264 and the LAME MP3 encoder, and zip.
#
# The videos are full HD at the high bitrate a phone or camera records at,
# with a little moving grain, as a sensor leaves, so that they weigh what a
# real clip does (5 to 10 MB) and compressing or resizing one makes it
# smaller, as it would a real one. They pass the size kept in git, so they
# are made where the screenshots are taken (see shots.yml).
set -eu
cd "$(dirname "$0")/../../shots/samples"

# A tune of plain tones: a slow C major arpeggio over a low drone, faded at
# both ends. Each note is a sine wave that dies away.
tune() {
  seconds=$1
  ffmpeg -hide_banner -loglevel error -y -f lavfi -i "aevalsrc=
'0.18*sin(2*PI*130.81*t)
+0.22*sin(2*PI*(if(lt(mod(t,2),0.5),261.63,if(lt(mod(t,2),1),329.63,if(lt(mod(t,2),1.5),392,523.25))))*t)*exp(-3*mod(t,0.5))
+0.08*sin(2*PI*659.25*t)*exp(-2*mod(t,1))'
:s=44100:d=$seconds" -af "afade=t=in:d=0.6,afade=t=out:st=$(echo "$seconds - 1" | bc):d=1,volume=0.8" "$2"
}

# Full HD at a camera's bitrate, as a phone records: a steady 7 Mbit/s,
# whatever the picture.
CAMERA="-c:v libx264 -preset medium -profile:v high -b:v 7M -minrate 6M -maxrate 8M -bufsize 14M -x264-params nal-hrd=cbr"
# The grain: a little noise that changes each frame, the same each time.
GRAIN="noise=c0s=7:c1s=3:c2s=3:allf=t+u:all_seed=7"

tune 10 /tmp/tune10.wav
tune 6 /tmp/tune6.wav
tune 16 /tmp/tune16.wav

# The harbour, panned slowly from left to right.
ffmpeg -hide_banner -loglevel error -y -loop 1 -i "Harbour morning.jpg" -i /tmp/tune10.wav \
  -filter_complex "[0:v]scale=3200:-2,crop=1920:1080:x='(in_w-1920)*t/10':y=(in_h-1080)/2,$GRAIN,format=yuv420p[v]" \
  -map "[v]" -map 1:a -t 10 -r 30 $CAMERA -c:a aac -b:a 192k -movflags +faststart \
  -metadata title="Harbour walk" "Harbour walk.mp4"

# The hills, with a slow zoom.
ffmpeg -hide_banner -loglevel error -y -loop 1 -i "Hills at dusk.jpg" -i /tmp/tune6.wav \
  -filter_complex "[0:v]scale=2400:-2,zoompan=z='1+0.0015*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=180:s=1920x1080:fps=30,$GRAIN,format=yuv420p[v]" \
  -map "[v]" -map 1:a -t 6 $CAMERA -c:a aac -b:a 192k -movflags +faststart \
  -metadata title="Hills at dusk" "Hills at dusk.mp4"

# The bay: the harbour again, drawing back from the boats.
ffmpeg -hide_banner -loglevel error -y -loop 1 -i "Harbour morning.jpg" -i /tmp/tune6.wav \
  -filter_complex "[0:v]scale=2400:-2,zoompan=z='1.3-0.0015*on':x='iw/2-iw/zoom/2':y='ih-ih/zoom':d=180:s=1920x1080:fps=30,$GRAIN,format=yuv420p[v]" \
  -map "[v]" -map 1:a -t 6 $CAMERA -c:a aac -b:a 192k -movflags +faststart \
  -metadata title="Boats in the bay" "Boats in the bay.mp4"

# The same clip as a video editor exports it for more editing: ProRes 422
# Proxy in a QuickTime movie. MP4 can't hold ProRes, so converting it to MP4
# encodes it afresh, where an H.264 or HEVC clip would only be repacked.
ffmpeg -hide_banner -loglevel error -y -i "Boats in the bay.mp4" \
  -map 0:v -map 0:a -c:v prores_ks -profile:v 0 -vendor apl0 -pix_fmt yuv422p10le \
  -c:a pcm_s16le -metadata title="Boats in the bay" "Boats in the bay.mov"

ffmpeg -hide_banner -loglevel error -y -i /tmp/tune16.wav -c:a libmp3lame -b:a 128k \
  -metadata title="Quay tune" "Quay tune.mp3"

# The pictures with one date, so the zip comes out the same each time.
touch -t 202603020900 "Harbour morning.jpg" "Hills at dusk.jpg" "Desk.jpg"
rm -f "Holiday photos.zip"
zip -q -X "Holiday photos.zip" "Harbour morning.jpg" "Hills at dusk.jpg" "Desk.jpg"

rm -f /tmp/tune10.wav /tmp/tune6.wav /tmp/tune16.wav
ls -l "Harbour walk.mp4" "Hills at dusk.mp4" "Boats in the bay.mp4" "Boats in the bay.mov" "Quay tune.mp3" "Holiday photos.zip"
