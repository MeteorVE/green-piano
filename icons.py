"""Draw the app icons and the link-preview image. Run: python3 icons.py"""
from PIL import Image, ImageDraw, ImageFont

LACQUER, DEEP, FELT, IVORY, INK, PRESS = "#0d3b2a", "#08281c", "#b52a35", "#fbf8ec", "#111b16", "#8fd3a0"

def keys(d, x, y, w, h, n, sharps, pressed):
    kw, gap = w / n, w / n * 0.035
    for i in range(n):
        d.rounded_rectangle([x + i*kw + gap, y, x + (i+1)*kw - gap, y + h], radius=kw*.16, fill=PRESS if i == pressed else IVORY)
    d.rectangle([x, y - h*.09, x + w, y + h*.03], fill=FELT)
    for i in sharps:
        cx = x + (i+1)*kw
        d.rounded_rectangle([cx - kw*.3, y + h*.03, cx + kw*.3, y + h*.6], radius=kw*.09, fill=INK)

def icon():
    s = 2048
    im = Image.new("RGB", (s, s), LACQUER)
    # everything sits inside the central 80% so Android's round mask never cuts it
    keys(ImageDraw.Draw(im), s*.2, s*.29, s*.6, s*.45, 3, [0, 1], 1)
    return im

base = icon()
for size, name in ((512, "icon-512"), (192, "icon-192"), (180, "apple-touch-icon")):
    base.resize((size, size), Image.LANCZOS).save(f"site/{name}.png")

og = Image.new("RGB", (2400, 1260), LACQUER)
d = ImageDraw.Draw(og)
keys(d, 0, 700, 2400, 640, 10, [0, 1, 3, 4, 5, 7, 8], 4)
serif = "/System/Library/Fonts/Supplemental/Songti.ttc"
d.text((130, 120), "綠鋼琴", font=ImageFont.truetype(serif, 300, index=2), fill=IVORY)
d.text((145, 490), "凱文柯恩，打開就能聽", font=ImageFont.truetype(serif, 96, index=2), fill="#a9dcb9")
og.resize((1200, 630), Image.LANCZOS).save("site/og.png")
