import csv
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

root = Path.cwd()
review = root / 'product-image-review'
with (review / 'product-image-inventory.csv').open(encoding='utf-8-sig', newline='') as f:
    rows = list(csv.DictReader(f))

def normalized(path):
    with Image.open(path) as source:
        rgba = source.convert('RGBA')
        base = Image.new('RGBA', rgba.size, 'white')
        base.alpha_composite(rgba)
        rgb = base.convert('RGB')
        corners = [rgb.getpixel(p) for p in [(0,0),(rgb.width-1,0),(0,rgb.height-1),(rgb.width-1,rgb.height-1)]]
        bg = tuple(sorted(c[i] for c in corners)[2] for i in range(3))
        diff = ImageChops.difference(rgb, Image.new('RGB', rgb.size, bg)).convert('L')
        box = diff.point(lambda x: 255 if x > 28 else 0).getbbox()
        if box:
            rgb = rgb.crop(box)
        rgb.thumbnail((96, 96))
        canvas = Image.new('RGB', (96,96), bg)
        canvas.paste(rgb, ((96-rgb.width)//2, (96-rgb.height)//2))
        return canvas

images = {}
for row in rows:
    if row['review_status'] in {'unreadable', 'non-product', 'reference only'}:
        continue
    images[row['image_id']] = normalized(root / row['source_path'])
for key, image in images.items():
    scores = []
    for other, candidate in images.items():
        if other <= key:
            continue
        difference = ImageChops.difference(image, candidate)
        scores.append((round(sum(ImageStat.Stat(difference).mean)/3, 1), other))
    if scores:
        print(key, sorted(scores)[:4])
