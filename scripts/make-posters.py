# scripts/make-posters.py — assemble les affiches (public/occasions/images/<id>.webp) depuis scripts/dump-posters.mjs.
# Illustrations générées hors navigateur : remplacez-les par de vraies captures avec scripts/capture-occasions.mjs (Playwright) si vous le souhaitez.
import json, glob, math, random, sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageChops
src, dst = (sys.argv[1] if len(sys.argv) > 1 else "/tmp/posters"), (sys.argv[2] if len(sys.argv) > 2 else "public/occasions/images")
FONT = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"; SANS = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
hexrgb = lambda h: tuple(int(h[i:i+2], 16) for i in (1, 3, 5))
def glow(img, r=7, k=0.9):
    b = img.filter(ImageFilter.GaussianBlur(r)); return ImageChops.add(img, b.point(lambda v: int(v * k)))
def bgimg(w, h, bg):
    im = Image.new("RGB", (w, h), hexrgb(bg[0])); px = im.load(); c0 = hexrgb(bg[1])
    for y in range(h):
        for x in range(0, w):
            d = math.hypot(x / w - .5, y / h - .45) * 1.5; t = max(0, 1 - d); r0 = hexrgb(bg[0])
            px[x, y] = tuple(int(r0[i] + (c0[i] - r0[i]) * t * .8) for i in range(3))
    return im
for f in glob.glob(f"{src}/*.json"):
    d = json.load(open(f)); W, H = 900, 1200; im = bgimg(W, H, d["bg"]); dr = ImageDraw.Draw(im)
    if d["kind"] == "ascii":
        cw, ch = W / d["cols"], H / d["rows"]; font = ImageFont.truetype(FONT, int(ch * .85)); D = d["data"]; cs = d["charset"]
        for r in range(d["rows"]):
            for c in range(d["cols"]):
                k = (r * d["cols"] + c) * 4; i = D[k]
                if i: dr.text((c * cw, r * ch), cs[i], font=font, fill=(D[k+1], D[k+2], D[k+3]))
    else:
        ang = 0.42; ca, sa = math.cos(ang), math.sin(ang); P, N, S, F = d["pos"], d["nor"], d["size"], d["face"]; col = [hexrgb(c) for c in d["colors"]]
        words = ["I love you", "Je t'aime", "Te quiero", "Ti amo", "Ich liebe dich", "Eu te amo", "Seni seviyorum", "Σ' αγαπώ", "Kocham cię", "Aloha au iā ʻoe", "Mahal kita", "Nakupenda", "Jag älskar dig", "Te iubesc"]
        random.seed(3); items = []
        for i in range(len(F)):
            if F[i] < 0: continue
            x, y, z = P[i*3:i*3+3]; nx, ny, nz = N[i*3:i*3+3]
            X = x * ca + z * sa; Z = -x * sa + z * ca; NX = nx * ca + nz * sa; NZ = -nx * sa + nz * ca
            if NZ < 0.12: continue
            items.append((Z, i, X, y, NX, ny, NZ))
        items.sort()
        sc = 360; 
        for Z, i, X, y, NX, NY, NZ in items:
            w_, h_ = S[i*2] * sc * max(0.25, NZ), S[i*2+1] * sc; t = min(1, max(0, (y + 1.1) / 2.4)); a = col[0] if t < .33 else col[1] if t < .66 else col[2]
            shade = .35 + .75 * max(0, NX * -.4 + NY * .6 + NZ * .7); c = tuple(min(255, int(v * shade * 1.15)) for v in a)
            if h_ < 3: continue
            fnt = ImageFont.truetype(SANS, max(5, int(h_ * .78))); txt = random.choice(words)
            tmp = Image.new("L", (int(h_ * 8), int(h_ * 1.2)), 0); ImageDraw.Draw(tmp).text((2, 0), txt, font=fnt, fill=255); bb = tmp.getbbox()
            if not bb: continue
            tmp = tmp.crop(bb).resize((max(2, int(w_ * .92)), max(2, int(h_ * .8))))
            layer = Image.new("RGB", tmp.size, c); im.paste(layer, (int(W / 2 + X * sc - tmp.width / 2), int(H * .46 - (y - .1) * sc - tmp.height / 2)), tmp)
    im = glow(im, 9, .85).resize((600, 800), Image.LANCZOS); im.save(f"{dst}/{d['id']}.webp", quality=84); print(d["id"])
