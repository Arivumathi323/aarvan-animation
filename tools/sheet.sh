#!/usr/bin/env bash
# tile out/<slug>/stills/*.png into out/<slug>/sheet.png (6 columns)
d="out/$1/stills"; files=$(ls $d/*.png | sort); n=$(echo "$files" | wc -l)
inputs=""; filt=""; i=0; layout=""
for f in $files; do inputs="$inputs -i $f"; filt="$filt[$i]scale=270:480[v$i];"; layout="$layout$(( (i%6)*270 ))_$(( (i/6)*480 ))|"; i=$((i+1)); done
for j in $(seq 0 $((n-1))); do filt="$filt[v$j]"; done
ffmpeg -y -loglevel error $inputs -filter_complex "${filt}xstack=inputs=$n:layout=${layout%|}" "out/$1/sheet.png"
