import csv
import json
from pathlib import Path
from PIL import Image, ImageOps

root = Path.cwd()
review = root / 'product-image-review'
images = review / 'images'
images.mkdir(parents=True, exist_ok=True)
paths = [line.split(' ', 1)[1] for line in (review / 'candidate-paths.txt').read_text(encoding='utf-8').splitlines()]

# Descriptions describe visible features only. Names and specifications require review.
descriptions = [
 ('Black recessed downlight with a deep circular reflector and finned rear housing.', 'A clean aperture with a deep black reflector.'),
 ('Black recessed downlight with a deep circular reflector and finned rear housing.', 'A clean aperture with a deep black reflector.'),
 ('Round recessed downlight with a white trim, black reflector and side mounting clips.', 'A crisp white trim frames a dark reflector.'),
 ('Round downlight with a silver trim, black reflector and visible yellow light source.', 'A silver rim around a dark optical chamber.'),
 ('Round recessed downlight with a white trim, black reflector and side mounting clips.', 'A crisp white trim frames a dark reflector.'),
 ('White round downlight with a recessed white reflector and dark finned housing.', 'A white aperture with a softly recessed form.'),
 ('Round downlight with a silver trim, black reflector and visible yellow light source.', 'A silver rim around a dark optical chamber.'),
 ('White round downlight with a recessed white reflector and dark finned housing.', 'A white aperture with a softly recessed form.'),
 ('White round downlight with a recessed white reflector and dark finned housing.', 'A white aperture with a softly recessed form.'),
 ('Concrete corridor with parallel lines of ceiling lighting.', ''),
 ('White round downlight with a recessed reflector and finned rear housing.', 'A white aperture with a softly recessed form.'),
 ('Black recessed downlight with a circular reflector, yellow light source and finned housing.', 'A deep black reflector in a compact round form.'),
 ('Black recessed downlight with a circular reflector, yellow light source and finned housing.', 'A deep black reflector in a compact round form.'),
 ('Grey round recessed downlight with a deep reflector and finned rear housing.', 'A simple circular aperture in a grey finish.'),
 ('White circular panel downlight with a flat diffuser and side clips.', 'A broad white diffuser in a round profile.'),
 ('White circular panel downlight with a flat diffuser and side clips.', 'A broad white diffuser in a round profile.'),
 ('White square panel downlight with a flat diffuser and a trailing cable.', 'A clean square profile with a broad diffuser.'),
 ('Grey round recessed downlight with a deep reflector and finned rear housing.', 'A simple circular aperture in a grey finish.'),
 ('Image file is empty or unreadable. Replace before publishing.', ''),
 ('White square panel downlight with a flat diffuser and a trailing cable.', 'A clean square profile with a broad diffuser.'),
 ('Round recessed downlight with a white trim, black reflector and side mounting clips.', 'A crisp white trim frames a dark reflector.'),
 ('Round recessed downlight with a white trim, black reflector and side mounting clips.', 'A crisp white trim frames a dark reflector.'),
 ('White round downlight with a recessed white reflector and dark finned housing.', 'A white aperture with a softly recessed form.'),
 ('Round downlight with a silver trim, black reflector and visible yellow light source.', 'A silver rim around a dark optical chamber.'),
 ('Image file is empty or unreadable. Replace before publishing.', ''),
 ('White round downlight with a recessed white reflector and dark finned housing.', 'A white aperture with a softly recessed form.'),
 ('Image file is empty or unreadable. Replace before publishing.', ''),
 ('Round downlight with a silver trim, black reflector and visible yellow light source.', 'A silver rim around a dark optical chamber.'),
 ('Round downlight with a silver trim, black reflector and visible yellow light source.', 'A silver rim around a dark optical chamber.'),
 ('Round downlight viewed from the front with a black trim and finned housing.', 'A dark circular aperture with a recessed centre.'),
 ('Image file is empty or unreadable. Replace before publishing.', ''),
 ('Round downlight viewed from the front with a white trim and finned housing.', 'A clean white aperture with a recessed centre.'),
 ('Round downlight viewed from the front with a white trim and finned housing.', 'A clean white aperture with a recessed centre.'),
 ('White round downlight viewed from the front against a dark background.', 'A white circular aperture with a textured reflector.'),
 ('Rear view of a round downlight showing closely spaced cooling fins.', 'A compact housing with closely spaced cooling fins.'),
 ('Dark opening frame from a Philips reference video.', ''),
 ('Close-up of fins from a Philips reference video.', ''),
 ('Dark transition frame from a Philips reference video.', ''),
 ('Side view of a white round fixture from a Philips reference video.', ''),
 ('Exploded fixture view from a Philips reference video.', ''),
 ('Recessed fixture body from a Philips reference video.', ''),
 ('Round ceiling aperture from a Philips reference video.', ''),
 ('Small recessed ceiling light from a Philips reference video.', ''),
 ('Architectural interior from a Philips reference video.', ''),
 ('Interior lighting scene from a Philips reference video.', ''),
 ('Philips logo frame from a reference video.', ''),
]
assert len(paths) == len(descriptions)
rows = []
for index, (path, (alt, tagline)) in enumerate(zip(paths, descriptions), 1):
    status = 'reference only' if index >= 34 else 'needs review'
    thumbnail = ''
    try:
        with Image.open(root / path) as source:
            thumb = ImageOps.contain(source.convert('RGB'), (320, 240))
            thumbnail = f'images/{index:02d}.webp'
            thumb.save(review / thumbnail, quality=82)
    except (OSError, ValueError):
        status = 'unreadable'
    rows.append(dict(image_id=f'{index:02d}', source_path=path, thumbnail=thumbnail,
                     product_name='', alt_text=alt, tagline=tagline, review_status='non-product' if index == 10 else status, notes=''))
with (review / 'product-image-inventory.csv').open('w', newline='', encoding='utf-8-sig') as output:
    writer = csv.DictWriter(output, fieldnames=rows[0].keys())
    writer.writeheader()
    writer.writerows(rows)
(review / 'product-image-inventory.json').write_text(json.dumps(rows, indent=2, ensure_ascii=False)+'\n', encoding='utf-8')
