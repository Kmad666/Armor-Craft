#!/bin/sh
# Packs the models and their pictures small for the web: run after rebuilding anything in model/ or garments/.
# needs: npm (for gltfpack), python3 with Pillow
set -e; cd "$(dirname "$0")"; mkdir -p packed
for f in model/hero garments/shirt garments/trousers garments/socks; do k=; [ $f = model/hero ] && k='-kv -vc 8'; ${GLTFPACK:-npx --yes gltfpack} -i $f.glb -o packed/$(basename $f).glb -cc -kn -km -vp 16 -vtf -vn 10 $k; done
python3 -c "
from PIL import Image
for n in ('shirt','trousers','socks'): Image.open(f'garments/{n}.png').save(f'packed/{n}.webp',quality=86,method=6)"
