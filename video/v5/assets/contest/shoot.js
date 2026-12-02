// Screenshot the contest style frames: node shoot.js [name ...]   (default: every sf*.html here)
// Writes <name>.png (1920×1080, deviceScaleFactor 1) next to the HTML.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
(async () => {
  const dir = __dirname;
  const names = process.argv.slice(2).length ? process.argv.slice(2) : fs.readdirSync(dir).filter((f) => /^sf\d.*\.html$/.test(f)).map((f) => f.replace(/\.html$/, ''));
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--disable-web-security'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  for (const n of names) {
    await p.goto('file://' + path.join(dir, n + '.html'));
    await p.evaluate(() => window.SF_READY());
    await (await p.$('#stage')).screenshot({ path: path.join(dir, n + '.png') });
    console.log('wrote', n + '.png');
  }
  await b.close();
})();
