from pathlib import Path
import re

page = Path('src/index.html')
html = page.read_text(encoding='utf-8')
html = re.sub(r'<!-- MISSION OVERVIEW -->[\s\S]*?(?=<!-- SHOP BY SPACE -->)', '', html)
html = re.sub(r'<!-- DIGITAL RESOURCES SECTION -->[\s\S]*?(?=<!-- FOOTER -->)', '', html)
html = html.replace('justify-content: flex-start !important;', 'justify-content: center !important;')
html = html.replace('padding-left: 18px !important;', 'padding-left: 6px !important;')
html = html.replace('loading="lazy" src="assets/images/site/landing-page-beton2.jpeg"',
                    'fetchpriority="high" decoding="async" src="assets/images/site/landing-page-beton2.jpeg"')
page.write_text(html, encoding='utf-8')

placeholder = 'assets/images/product-image-pending.svg'
page = Path('src/products.html')
html = page.read_text(encoding='utf-8')
html = html.replace("p.image || 'assets/images/products/sys-01.webp'", f"p.image || '{placeholder}'")
html = html.replace("onerror=\"this.src='assets/images/products/sys-01.webp'\"",
                    f"onerror=\"this.onerror=null;this.src='{placeholder}'\"")
page.write_text(html, encoding='utf-8')

page = Path('src/product-details.html')
html = page.read_text(encoding='utf-8')
html = html.replace('src="assets/images/temporary/beton-product-render.webp" onload=',
                    f'src="{placeholder}" onload=')
page.write_text(html, encoding='utf-8')
