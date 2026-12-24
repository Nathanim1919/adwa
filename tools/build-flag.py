"""Turn a photo of the Lion of Judah flag into a clean cloth texture.  usage: build-flag.py <flag-image> <out.webp>"""
import sys
from PIL import Image, ImageFilter, ImageDraw
src, out = sys.argv[1:3]
im = Image.open(src).convert("RGB"); w, h = im.size
clean = im.filter(ImageFilter.MedianFilter(3)).resize((1536, 1024), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.6)).filter(ImageFilter.UnsharpMask(4, 130, 2))
def tone(x0, y0, x1, y1): return im.crop([int(v) for v in (x0 * w, y0 * h, x1 * w, y1 * h)]).resize((1, 1), Image.BOX).getpixel((0, 0))
rows = [int(1024 * v) for v in (0, .334, .672, 1)]; cols = [tone(.72, .08, .95, .28), tone(.72, .40, .95, .62), tone(.10, .75, .90, .93)]
flag = Image.new("RGB", (1536, 1024)); d = ImageDraw.Draw(flag)
for i, c in enumerate(cols): d.rectangle([0, rows[i], 1536, rows[i + 1]], fill=c)
# keep only pixels that differ from the plain stripes, inside the lion's area
import itertools
a, b = clean.load(), flag.load(); mask = Image.new("L", flag.size, 0); m = mask.load()
for x, y in itertools.product(range(int(.31 * 1536), int(.68 * 1536)), range(int(.25 * 1024), int(.673 * 1024))):
    dist = lambda c: sum(abs(p - q) for p, q in zip(a[x, y], c)); e = dist(b[x, y])
    for r, i in ((rows[1], 0), (rows[2], 1)):  # beside a seam, blends of the two stripes are not part of the lion
        if abs(y - r) < 16: e = min(dist(tuple(int(p + (q - p) * t / 6) for p, q in zip(cols[i], cols[i + 1]))) for t in range(7))
    m[x, y] = max(0, min(255, int((e - 80) * 4)))
mask = mask.filter(ImageFilter.MedianFilter(5)).filter(ImageFilter.GaussianBlur(1))
Image.composite(clean, flag, mask).save(out, quality=90, method=5)
