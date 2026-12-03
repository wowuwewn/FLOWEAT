// Deterministic captures of the REAL FLOWEAT app (no UI is faked). Each state is a real screenshot.
const { chromium } = require('playwright');
const fs = require('fs');
const OUT = '/tmp/claude-0/cap';
const BASE = 'http://localhost:3000';
const FILM = 'sc=peak&date=2026-11-30&t=12:18:00';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const log = {};
const phoneOpts = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };
const ease = (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2);
async function shot(p, name, opts = {}) { const f = `${OUT}/${name}.png`; await p.screenshot({ path: f, ...opts }); return f; }
async function boxOf(loc) { const b = await loc.boundingBox(); return b && { x: b.x, y: b.y, w: b.width, h: b.height }; }
async function scrollSeq(p, name, y0, y1, n) {
  fs.mkdirSync(`${OUT}/${name}`, { recursive: true });
  for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * ease(i / (n - 1)); await p.evaluate((y) => window.scrollTo(0, y), y); await sleep(15); await p.screenshot({ path: `${OUT}/${name}/${String(i).padStart(3, '0')}.png` }); }
}
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch();
  const which = process.argv[2] || 'all';

  if (which === 'all' || which === 'home') {
    const c = await b.newContext(phoneOpts);
    const p = await c.newPage();
    await p.goto(`${BASE}/app?${FILM}`, { waitUntil: 'load' });
    await p.getByTestId('home-wait').waitFor(); await sleep(2500);
    await shot(p, 'home_top');
    const L2 = p.locator('button[data-kiosk="L2"]').first();
    const R1 = p.locator('button[data-kiosk="R1"]').first();
    log.home = { L2: await boxOf(L2), R1: await boxOf(R1), status: await boxOf(p.getByText('줄이 아주 길어요').first()), card: await boxOf(p.getByText('가기 전에').first()) };
    await L2.tap(); await sleep(900);
    await shot(p, 'home_L2');
    log.home.selLine = await p.evaluate(() => document.body.innerText.match(/왼쪽 가운데 · 한 건에[^\n]*/)?.[0]);
    const seatsY = await p.evaluate(() => { const el = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim() === '지금 좌석'); return el.getBoundingClientRect().top + window.scrollY - 90; });
    await scrollSeq(p, 'home_scroll1', 0, seatsY, 30);
    await shot(p, 'home_seats');
    log.home.seatsY = seatsY;
    await p.getByRole('button', { name: '구역별로 보기' }).first().tap(); await sleep(2500);
    const zoneY = await p.evaluate(() => { const el = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim().startsWith('추정치 · 지도')); return el ? el.getBoundingClientRect().top + window.scrollY - 330 : null; });
    log.home.afterTapY = await p.evaluate(() => window.scrollY); const zoneY2 = log.home.afterTapY; log.home.zoneY = zoneY;
    await shot(p, 'home_afterzones');
    await p.evaluate((y) => window.scrollTo(0, y), seatsY); await sleep(300);
    await scrollSeq(p, 'home_scroll2', seatsY, zoneY2, 36);
    await shot(p, 'home_zones');
    await c.close();
  }

  if (which === 'all' || which === 'vision') {
    const c = await b.newContext(phoneOpts);
    await c.addInitScript(() => localStorage.setItem('floweat.visionLink', '1'));
    const p = await c.newPage();
    await p.clock.setFixedTime(1795000281000);
    await p.goto(`${BASE}/app?${FILM}`, { waitUntil: 'load' });
    await p.getByTestId('home-wait').waitFor();
    await sleep(4500);
    await shot(p, 'vis_home');
    const L3 = p.locator('button[data-kiosk="L3"]').first();
    log.vis = { L1: await boxOf(p.locator('button[data-kiosk="L1"]').first()), L2: await boxOf(p.locator('button[data-kiosk="L2"]').first()), L3: await boxOf(L3) };
    log.vis.labels = await p.locator('button[data-kiosk]').evaluateAll((els) => els.map((e) => e.getAttribute('data-kiosk') + ':' + e.getAttribute('aria-label')));
    log.vis.nowMod = await p.evaluate(() => [(Date.now() / 1000) % 150.1, (Date.now() / 1000) % 32.8]);
    await L3.tap(); await sleep(900);
    await shot(p, 'vis_L3');
    log.vis.selLine = await p.evaluate(() => document.body.innerText.match(/왼쪽 안쪽 · 한 건에[^\n]*/)?.[0]);
    await p.getByRole('button', { name: '구역별로 보기' }).first().tap(); await sleep(3000);
    const zoneY = await p.evaluate(() => { const el = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && /사전 분석 영상·나머지|추정치 · 지도/.test(e.textContent.trim())); return el ? el.getBoundingClientRect().top + window.scrollY - 330 : null; });
    await p.evaluate((y) => window.scrollTo(0, y), zoneY); await sleep(700);
    await shot(p, 'vis_zones');
    log.vis.zoneText = await p.evaluate(() => document.body.innerText.match(/중앙 칸막이석[\s\S]{0,60}/)?.[0]);
    log.vis.nowMod2 = await p.evaluate(() => [(Date.now() / 1000) % 150.1, (Date.now() / 1000) % 32.8]);
    await c.close();
  }

  if (which === 'all' || which === 'ops') {
    const c = await b.newContext({ viewport: { width: 1920, height: 1500 }, deviceScaleFactor: 2 });
    const p = await c.newPage();
    await p.goto(`${BASE}/ops?${FILM}`, { waitUntil: 'load' });
    await sleep(3000);
    for (const [tab, name, t0, t1] of [[null, 'ops_queue', 10.0, 14.0], ['테이블', 'ops_tables', 8.0, 12.0]]) {
      if (tab) { await p.getByRole('tab', { name: tab }).click(); await sleep(2500); }
      const v = p.locator('video');
      await v.evaluate((el) => { el.pause(); el.controls = false; });
      fs.mkdirSync(`${OUT}/${name}`, { recursive: true });
      const vb = await boxOf(v);
      const sig = p.locator('section[aria-labelledby="sig-h"]');
      const sb = await boxOf(sig);
      log[name] = { video: vb, signals: sb, frames: [] };
      const n = Math.round((t1 - t0) * 30);
      for (let i = 0; i <= n; i++) {
        const t = t0 + i / 30;
        await v.evaluate((el, t) => new Promise((res) => { el.addEventListener('seeked', () => res(), { once: true }); el.currentTime = t; }), t);
        await sleep(70);
        const idx = String(i).padStart(3, '0');
        await p.screenshot({ path: `${OUT}/${name}/v${idx}.png`, clip: { x: vb.x, y: vb.y, width: vb.w, height: vb.h } });
        if (i % 6 === 0) await p.screenshot({ path: `${OUT}/${name}/s${idx}.png`, clip: { x: sb.x, y: sb.y, width: sb.w, height: sb.h } });
      }
      log[name].signalsText = await sig.innerText();
      await shot(p, `${name}_full`);
    }
    await c.close();
  }

  if (which === 'all' || which === 'order') {
    const S = 'FILMCV';
    const kc = await b.newContext({ viewport: { width: 900, height: 1300 }, deviceScaleFactor: 2 });
    const k = await kc.newPage();
    await k.goto(`${BASE}/kiosk?s=${S}&k=L2&mode=auto&${FILM}`, { waitUntil: 'load' }); await sleep(2000);
    await shot(k, 'k0_start');
    log.k = { start: await boxOf(k.getByRole('button', { name: '주문하기' })) };
    await k.getByRole('button', { name: '주문하기' }).click(); await sleep(1200);
    await shot(k, 'k1_menu');
    const tab = k.getByRole('tab', { name: /^바비든든/ });
    log.k.tab = await boxOf(tab);
    await tab.click(); await sleep(1000);
    await shot(k, 'k2_babi');
    const item = k.getByRole('button', { name: /제육덮밥/ }).first();
    log.k.item = await boxOf(item);
    await item.click(); await sleep(1000);
    await shot(k, 'k3_cart');
    const pay = k.getByRole('button', { name: /결제하기/ });
    log.k.pay = await boxOf(pay);
    await pay.click(); await sleep(1200);
    await shot(k, 'k4_pay');
    const done = k.getByRole('button', { name: '모의 결제 완료' });
    log.k.done = await boxOf(done);
    await done.click(); await k.getByTestId('ticket').first().waitFor(); await sleep(1500);
    await shot(k, 'k5_ticket');
    log.k.ticket = await boxOf(k.getByTestId('ticket').first());
    log.k.number = await k.getByTestId('ticket-number').allTextContents();
    const link = await k.getByTestId('ticket-link').first().evaluate((a) => new URL(a.href).pathname);
    log.k.link = link;

    const pc = await b.newContext(phoneOpts);
    const p = await pc.newPage();
    await p.goto(`${BASE}/app?s=${S}&${FILM}`, { waitUntil: 'load' }); await sleep(1500);
    await p.goto(`${BASE}${link}`, { waitUntil: 'load' });
    await p.getByText(/이 휴대폰에 주문을 연결했어요/).waitFor(); await sleep(1200);
    await shot(p, 'p1_linked');
    log.p1 = await p.evaluate(() => document.body.innerText.slice(0, 600));
    await p.goto(`${BASE}/app/orders`, { waitUntil: 'load' }); await p.getByTestId('order-card').first().waitFor(); await sleep(1500);
    await shot(p, 'p2_orders');
    log.p2 = await p.evaluate(() => document.body.innerText.slice(0, 800));
    log.p2card = await boxOf(p.getByTestId('order-card').first());

    const sc = await b.newContext({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 2 });
    await sc.addInitScript(() => localStorage.setItem('floweat.operatorKey', 'filmkey123'));
    const s = await sc.newPage();
    await s.goto(`${BASE}/staff?s=${S}&b=babi`, { waitUntil: 'load' }); await sleep(2500);
    await shot(s, 's0_staff');
    const num = log.k.number[0].trim();
    let i = 0;
    for (const d of num) { await s.getByRole('button', { name: `숫자 ${d}` }).click(); await sleep(300); await shot(s, `s1_digit${i++}`); }
    log.s = { call: await boxOf(s.getByRole('button', { name: '호출', exact: true })), digits: {} };
    for (const d of num) log.s.digits[d] = await boxOf(s.getByRole('button', { name: `숫자 ${d}` }));
    await s.getByRole('button', { name: '호출', exact: true }).click(); await sleep(400);
    await shot(s, 's2_called');
    await p.locator('[data-testid="order-card"][data-status="ready"]').first().waitFor({ timeout: 8000 });
    await sleep(500);
    await shot(p, 'p3_ready');
    log.p3 = await p.evaluate(() => document.body.innerText.slice(0, 800));
    await sleep(2500);
    await shot(p, 'p4_ready_later');
    const mc = await b.newContext({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 1.5 });
    const m = await mc.newPage();
    await m.goto(`${BASE}/monitor?s=${S}&screen=1`, { waitUntil: 'load' }); await sleep(2500);
    await shot(m, 'm0_monitor');
  }
  fs.writeFileSync(`${OUT}/log_${which}.json`, JSON.stringify(log, null, 1));
  console.log(JSON.stringify(log, null, 1).slice(0, 6000));
  await b.close();
})();
