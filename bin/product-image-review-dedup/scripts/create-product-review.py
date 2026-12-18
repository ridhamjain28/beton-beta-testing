from pathlib import Path
import os
from PIL import Image, ImageDraw, ImageOps

ROOT = Path.cwd()
OUT = ROOT / 'product-image-review'
OUT.mkdir(exist_ok=True)
extensions = {'.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.jfif', '.tif', '.tiff'}
excluded = {'.git', 'node_modules', '.agents', '.codex', '.codex-worktrees', 'bin', 'scratch', 'product-image-review', 'plugins'}
paths = []
for directory, folders, files in os.walk(ROOT):
    folders[:] = [name for name in folders if name not in excluded]
    paths.extend(Path(directory) / name for name in files if Path(name).suffix.lower() in extensions)
paths.sort()
paths = [p for p in paths if 'products' in p.parts or 'unused' in p.parts or 'Video' in p.parts or 'temporary' in p.parts]
for start in range(0, len(paths), 24):
    batch = paths[start:start+24]
    sheet = Image.new('RGB', (960, ((len(batch)+3)//4)*180), 'white')
    draw = ImageDraw.Draw(sheet)
    for index, path in enumerate(batch):
        x, y = (index % 4)*240, (index//4)*180
        try:
            with Image.open(path) as source:
                thumb = ImageOps.contain(source.convert('RGB'), (232, 138))
                sheet.paste(thumb, (x+(240-thumb.width)//2, y))
        except (OSError, ValueError):
            draw.text((x+12, y+55), 'Unreadable image', fill='red')
        draw.text((x+5, y+140), f'{start+index+1:02d} {path.name[:29]}', fill='black')
        draw.text((x+5, y+155), path.parent.name[:32], fill='black')
    sheet.save(OUT / f'contact-sheet-{start//24+1}.jpg', quality=87)
(OUT / 'candidate-paths.txt').write_text('\n'.join(f'{i+1:02d} {p.relative_to(ROOT).as_posix()}' for i,p in enumerate(paths))+'\n', encoding='utf-8')
