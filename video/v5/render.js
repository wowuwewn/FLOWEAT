// Renders film.html frames with Playwright.
//   node render.js stills OUTDIR t1 t2 ...        → PNG stills for review
//   node render.js video OUT.mp4 START END        → frames [START,END) at 30 fps piped into ffmpeg (video only)
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const FPS = 30;
const url = 'file://' + path.join(__dirname, process.env.PAGE || 'op.html');

(async () => {
  const [mode, out, ...rest] = process.argv.slice(2);
  const b = await chromium.launch({ args: ['--allow-file-access-from-files', '--disable-web-security'] });
  const p = await b.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  p.on('pageerror', (e) => console.error('PAGE ERROR', e.message));
  p.on('console', (m) => { if (m.type() === 'error') console.error('console', m.text()); });
  await p.goto(url);
  await p.evaluate(() => window.FILM_READY);
  // warm fonts (all glyphs used in UI) once
  await p.evaluate(() => window.renderAt(1));
  await p.waitForTimeout(800);
  const stage = await p.$('#stage');
  if (mode === 'stills') {
    fs.mkdirSync(out, { recursive: true });
    for (const s of rest) {
      const t = +s;
      await p.evaluate((t) => window.renderAt(t), t);
      await stage.screenshot({ path: path.join(out, `t${t.toFixed(2).padStart(6, '0')}.png`) });
    }
  } else {
    const start = +rest[0], end = +rest[1];
    const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '15', '-pix_fmt', 'yuv420p', '-r', String(FPS), out], { stdio: ['pipe', 'inherit', 'inherit'] });
    const n0 = Math.round(start * FPS), n1 = Math.round(end * FPS);
    const t0 = Date.now();
    for (let n = n0; n < n1; n++) {
      const t = n / FPS;
      await p.evaluate((t) => window.renderAt(t), t);
      const buf = await stage.screenshot({ type: 'jpeg', quality: 95 });
      if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
      if ((n - n0) % 150 === 0) console.log(`${out}: frame ${n - n0}/${n1 - n0} (${((Date.now() - t0) / 1000).toFixed(0)}s)`);
    }
    ff.stdin.end();
    await new Promise((r) => ff.on('close', r));
  }
  await b.close();
})();
