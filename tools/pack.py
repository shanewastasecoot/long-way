"""Turns the baked layers into small pictures for the page.   python tools/pack.py from-folder docs/carriage"""
import sys, os
from PIL import Image
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True); total = 0
def put(im, name, **o):
    global total; f = os.path.join(out, name + '.webp'); im.save(f, method=6, **o); n = os.path.getsize(f); total += n; print(f'{name:13} {im.width}x{im.height} {n // 1024} KB')
op = lambda n: Image.open(os.path.join(src, n + '.png'))
for n, q in (('lamp', 90), ('fairy', 88), ('day', 88)): put(op(n), n, quality=q)
for n, q in (('colour', 86), ('facing', 90)): im = op(n); put(im.resize((im.width // 2, im.height // 2), Image.BOX), n, quality=q)
im = op('depth'); put(im.resize((im.width // 2, im.height // 2), Image.NEAREST), 'depth', lossless=True, exact=True); put(op('hole').convert('L').convert('RGB'), 'hole', lossless=True)
for n in ('mirror-lamp', 'mirror-fairy'): put(op(n).transpose(Image.FLIP_LEFT_RIGHT), n, quality=88)
put(op('frost').convert('RGB'), 'frost', quality=88); print('total', total // 1024, 'KB')
