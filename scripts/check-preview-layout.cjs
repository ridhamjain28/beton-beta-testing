const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve('src');
const output = path.resolve('product-image-review/layout-previews');
fs.mkdirSync(output, { recursive: true });
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
  if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404).end(); return; }
  res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
  fs.createReadStream(file).pipe(res);
});
if (process.argv.includes('--serve')) {
  server.listen(4173, '127.0.0.1', () => console.log('Preview at http://127.0.0.1:4173'));
} else (async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  try {
    browser = await chromium.launch({ headless: true });
    for (const width of [360, 390, 430, 768, 1024, 1280, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 850 } });
      await page.goto(`http://127.0.0.1:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(500);
      const metrics = await page.evaluate(() => ({
        viewport: innerWidth, document: document.documentElement.scrollWidth,
        hero: document.querySelector('.home-hero')?.getBoundingClientRect().width,
        sticky: [...document.querySelectorAll('.beton-sticky-enquiry a')].map(a => ({ text: a.textContent.trim(), alignment: getComputedStyle(a).justifyContent }))
      }));
      if (metrics.document > width) throw new Error(`Horizontal overflow at ${width}`);
      if (width < 768 && metrics.sticky.some(a => a.alignment !== 'center')) throw new Error(`Uncentered action at ${width}`);
      if ([390, 1440].includes(width)) await page.screenshot({ path: path.join(output, `home-${width}.png`) });
      console.log(JSON.stringify(metrics));
      await page.close();
    }
  } finally {
    if (browser) await browser.close();
    server.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
