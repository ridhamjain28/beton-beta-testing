"""One-time deduplication of the original product review and creation of an Excel handoff."""
import csv
import io
import json
import shutil
from pathlib import Path

from PIL import Image, ImageDraw
import xlsxwriter

root = Path.cwd().resolve()
review = root / 'product-image-review'
archive = root / 'bin' / 'product-image-review-dedup'
inventory = review / 'product-image-inventory.csv'
audit = review / 'duplicate-review.csv'
if audit.exists():
    raise SystemExit('Deduplication already completed. Review duplicate-review.csv before running again.')
with inventory.open(encoding='utf-8-sig', newline='') as stream:
    original = {int(row['image_id']): row for row in csv.DictReader(stream)}

# Identical views in different formats or encodings. Different angles and finishes remain.
groups = {
    2: [1, 2], 3: [3, 21], 4: [4, 24], 5: [5, 22], 6: [6, 23],
    7: [7, 28, 29], 9: [8, 9, 11, 26], 13: [12, 13], 14: [14, 18],
    16: [15, 16], 17: [17, 20], 30: [30], 33: [32, 33],
}
taglines = {
    2: 'Spot the details that matter.',
    3: 'Frame the light. Focus the space.',
    4: 'A brighter point of focus.',
    5: 'Frame the light. Focus the space.',
    6: 'Let the light blend into the ceiling.',
    7: 'A brighter point of focus.',
    9: 'Let the light blend into the ceiling.',
    13: 'Bring the spotlight to your story.',
    14: 'Shape the mood, one beam at a time.',
    16: 'Give every space a softer glow.',
    17: 'A fresh perspective in every square.',
    30: 'Let the light lead the way.',
    33: 'A clean finish for every ceiling.',
}

def move_to_archive(path):
    path = path.resolve()
    if not path.is_relative_to(root) or not path.is_file():
        raise ValueError(f'Invalid project file: {path}')
    target = archive / path.relative_to(root)
    if target.exists():
        raise FileExistsError(target)
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(path), str(target))

kept = set(groups)
mapping = {member: canonical for canonical, members in groups.items() for member in members}
assert len(mapping) == sum(map(len, groups.values()))
rows = []
for key in sorted(kept):
    row = original[key].copy()
    row.update(image_id=f'{key:02}', tagline=taglines[key], review_status='name pending', notes='')
    rows.append(row)

# Create the shareable workbook in memory before moving anything.
buffer = io.BytesIO()
workbook = xlsxwriter.Workbook(buffer, {'in_memory': True})
sheet = workbook.add_worksheet('Product review')
heading = workbook.add_format({'bold': True, 'bg_color': '#264796', 'font_color': '#FEFEFE', 'text_wrap': True, 'valign': 'vcenter'})
cell = workbook.add_format({'font_name': 'Montserrat', 'font_size': 11, 'text_wrap': True, 'valign': 'vcenter', 'border': 1, 'border_color': '#D9DEE8'})
editable = workbook.add_format({'font_name': 'Montserrat', 'font_size': 11, 'text_wrap': True, 'valign': 'vcenter', 'border': 1, 'border_color': '#D9DEE8', 'bg_color': '#EEF3FF'})
headers = ['Image ID', 'Light image', 'Product name (fill in)', 'Advertising tagline (edit)', 'Notes / same product as']
sheet.write_row(0, 0, headers, heading)
sheet.set_row(0, 34)
for col, width in enumerate([12, 27, 30, 45, 36]):
    sheet.set_column(col, col, width)
for n, row in enumerate(rows, 1):
    sheet.set_row(n, 118)
    sheet.write(n, 0, row['image_id'], cell)
    for col in range(1, 5):
        sheet.write_blank(n, col, None, editable if col >= 2 else cell)
    sheet.write(n, 3, row['tagline'], editable)
    with Image.open(root / row['source_path']) as source:
        image = source.convert('RGBA')
        image.thumbnail((146, 146), Image.Resampling.LANCZOS)
        data = io.BytesIO()
        image.save(data, format='PNG')
        data.seek(0)
        sheet.insert_image(n, 1, f'{row["image_id"]}.png', {'image_data': data, 'x_offset': 8, 'y_offset': 5, 'object_position': 1})
sheet.freeze_panes(1, 2)
sheet.autofilter(0, 0, len(rows), 4)
sheet.hide_gridlines(2)
sheet.set_landscape()
sheet.fit_to_pages(1, 0)
sheet.repeat_rows(0)
sheet.print_area(0, 0, len(rows), 4)
guide = workbook.add_worksheet('Instructions')
guide.set_column('A:A', 100)
for n, line in enumerate([
    'Beton product review',
    'Enter the actual product name beside each image.',
    'Edit the advertising tagline if needed.',
    'If two different views show the same product, use the same name and note the other image ID.',
    'Image IDs match the original review. The images are embedded in this workbook.',
]):
    guide.write(n, 0, line, heading if n == 0 else cell)
    guide.set_row(n, 30)
workbook.close()

# Preserve original inventories and duplicate assets in the project recycle bin.
for old_id, canonical in sorted(mapping.items()):
    if old_id == canonical:
        continue
    old = original[old_id]['source_path']
    new = original[canonical]['source_path']
    old_url = old.removeprefix('src/')
    new_url = new.removeprefix('src/')
    for file in (root / 'src').rglob('*'):
        if file.is_file() and file.suffix in {'.html', '.js', '.css'} and file.name != 'styles.css':
            content = file.read_bytes()
            if old_url.encode() in content:
                file.write_bytes(content.replace(old_url.encode(), new_url.encode()))
    move_to_archive(root / old)
for thumb in (review / 'images').glob('*.webp'):
    if int(thumb.stem) not in kept:
        move_to_archive(thumb)
for name in ['product-image-inventory.csv', 'product-image-inventory.json', 'candidate-paths.txt',
             'contact-sheet-1.jpg', 'contact-sheet-2.jpg', 'comparison.jpg']:
    file = review / name
    if file.exists():
        move_to_archive(file)
old_book = review / 'product-image-inventory.xlsx'
if old_book.exists():
    try:
        move_to_archive(old_book)
    except PermissionError:
        print('Original workbook is open and remains in place. Close it before archiving.')

with inventory.open('w', encoding='utf-8-sig', newline='') as stream:
    writer = csv.DictWriter(stream, fieldnames=rows[0].keys())
    writer.writeheader()
    writer.writerows(rows)
(review / 'product-image-inventory.json').write_text(json.dumps(rows, indent=2, ensure_ascii=False)+'\n', encoding='utf-8')
with audit.open('w', encoding='utf-8-sig', newline='') as stream:
    writer = csv.writer(stream)
    writer.writerow(['original_id', 'retained_id', 'original_path', 'reason'])
    for key, row in original.items():
        canonical = mapping.get(key)
        reason = 'retained' if key == canonical else 'duplicate view' if canonical else row['review_status']
        writer.writerow([f'{key:02}', f'{canonical:02}' if canonical else '', row['source_path'], reason])
(review / 'product-review-for-family.xlsx').write_bytes(buffer.getvalue())
print(f'Created workbook with {len(rows)} distinct views. Archived {len(mapping)-len(kept)} duplicate source files.')
