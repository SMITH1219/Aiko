#!/bin/bash
# Installe une cuisson du palais dans la page : soudure des sommets, images en WebP puis géométrie compressée (meshopt), emballage JSON.
set -e; SRC=${1:-/tmp/pal_cuit}; G=/tmp/deco/node_modules/.bin/gltf-transform
$G weld $SRC/villa.glb /tmp/pal_1.glb >/dev/null && $G webp /tmp/pal_1.glb /tmp/pal_2.glb --quality 86 >/dev/null && $G meshopt /tmp/pal_2.glb /tmp/pal_3.glb --level medium --quantize-texcoord 16 --quantize-position 16 --quantization-volume mesh >/dev/null
python3 - "$SRC" <<'P'
import json, base64, sys
src = sys.argv[1]; d = '/home/claude/art/monde/'
json.dump({'b64': base64.b64encode(open('/tmp/pal_3.glb', 'rb').read()).decode()}, open(d + 'villa.json', 'w'))
json.dump(json.load(open(src + '/villa-plan.json')), open(d + 'villa-plan.json', 'w'))
import os; print('villa.json', os.path.getsize(d + 'villa.json') // 1024, 'Ko')
P
