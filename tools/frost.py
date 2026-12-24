"""Grows frost ferns inwards from the edges of the window glass.   python tools/frost.py out.png"""
import sys, math, random
from PIL import Image, ImageDraw, ImageFilter, ImageChops
random.seed(24); S = 2; W, H = 1056 * S, 736 * S; PX = W / 1.32          # 1.32 m by 0.92 m of glass
im = Image.new('L', (W, H), 0); d = ImageDraw.Draw(im)
def fern(x, y, a, length, level, bend, shade):
    n = max(4, int(length / (5 * S))); step = length / n; side = random.choice((-1, 1))
    for i in range(n):
        t = i / n; a += bend * step / length + random.gauss(0, .035); nx, ny = x + math.cos(a) * step, y + math.sin(a) * step; w = max(1, (3.2 - level * .9) * S * .5 * (1 - t * .75)); c = int(shade * (1 - .55 * t)); d.line((x, y, nx, ny), fill=max(c, im.getpixel((min(W - 1, max(0, int(x))), min(H - 1, max(0, int(y)))))), width=int(round(w))); x, y = nx, ny
        if not (-40 < x < W + 40 and -40 < y < H + 40): return
        if level < 3 and i > 0:
            for s in (-1, 1):
                if random.random() < (.92 if level < 2 else .7): fern(x, y, a + s * (.86 + random.gauss(0, .07)), length * (.40 if level == 0 else .34) * (1 - t) ** .75 * random.uniform(.6, 1.1), level + 1, -s * random.uniform(.1, .5), shade * .86)
def edge(u):      # a point round the rim and the direction inwards
    per = 2 * (1.3 + .88); s = u * per; x0, y0, w, h = .01 * PX, .02 * PX, 1.30 * PX, .88 * PX
    if s < 1.3: return x0 + s * PX, y0 + h, -math.pi / 2, abs(s / 1.3 - .5) * 2
    s -= 1.3
    if s < .88: return x0 + w, y0 + h - s * PX, math.pi, abs(s / .88 - .5) * 2
    s -= .88
    if s < 1.3: return x0 + w - s * PX, y0, math.pi / 2, abs(s / 1.3 - .5) * 2
    s -= 1.3; return x0, y0 + s * PX, 0, abs(s / .88 - .5) * 2
for i in range(620):
    x, y, a, k = edge(random.random()); low = 1.0 if y > H * .5 else .62; ln = (.012 + .120 * k ** 6 * low + .034 * random.random() ** 2 * low) * PX * random.uniform(.5, 1.3); q = .035 * PX * k ** 8; x += math.copysign(q, W / 2 - x) * random.random(); y += math.copysign(q, H / 2 - y) * random.random(); fern(x, y, a + random.gauss(0, .5), ln, 0 if ln > .05 * PX else 1, random.uniform(-.9, .9), random.randint(120, 235))
# a thin rime along the rim, thicker in the corners
rim = Image.new('L', (W // 8, H // 8), 0); rp = rim.load(); nz = Image.effect_noise((W // 8, H // 8), 90).filter(ImageFilter.GaussianBlur(2.2)).load()
for j in range(H // 8):
    for i in range(W // 8):
        X, Y = abs(i * 8 / PX - .66) , abs(j * 8 / PX - .46); qx, qy = X - .565, Y - .355; e = .085 - (math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0)); wide = .012 + .05 * max(0, min(1, (X / .65) * (Y / .44))) ** 4; v = max(0, 1 - max(e, 0) / wide); rp[i, j] = int(min(255, 175 * v ** 1.6 * (.4 + 1.2 * nz[i, j] / 255)))
rim = rim.resize((W, H), Image.BICUBIC)
soft = im.filter(ImageFilter.GaussianBlur(5 * S)); im = ImageChops.add(im.filter(ImageFilter.GaussianBlur(.6 * S)), soft.point(lambda v: int(v * .75)))
grain = Image.effect_noise((W // 2, H // 2), 60).resize((W, H)); im = Image.composite(im, im.point(lambda v: int(v * .7)), grain)
im = ImageChops.screen(im, rim); im.resize((W // S, H // S), Image.LANCZOS).save(sys.argv[1]); print('frost saved')
