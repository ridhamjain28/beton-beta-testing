import zipfile
import xml.etree.ElementTree as ET
from pathlib import Path

book = Path('product-image-review/product-image-inventory.xlsx')
ns = {'m': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
with zipfile.ZipFile(book) as z:
    strings = []
    if 'xl/sharedStrings.xml' in z.namelist():
        root = ET.fromstring(z.read('xl/sharedStrings.xml'))
        strings = [''.join(e.text or '' for e in si.findall('.//m:t', ns)) for si in root.findall('m:si', ns)]
    for sheet in (n for n in z.namelist() if n.startswith('xl/worksheets/sheet') and n.endswith('.xml')):
        print(sheet)
        root = ET.fromstring(z.read(sheet))
        for row in root.findall('.//m:row', ns):
            cells = []
            for cell in row.findall('m:c', ns):
                value = cell.findtext('m:v', '', ns)
                if cell.get('t') == 's' and value:
                    value = strings[int(value)]
                elif cell.get('t') == 'inlineStr':
                    value = ''.join(t.text or '' for t in cell.findall('.//m:t', ns))
                if value:
                    cells.append(f'{cell.get("r")}={value}')
            print(' | '.join(cells))
