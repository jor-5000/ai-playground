// Renders every mock-up state in headless Chromium, checks the callouts, and writes screenshots.
// node shots.cjs [outDir] [--thumbs] [--only m01,m02]
//   outDir: where full-size state screenshots go (default: no screenshots)
//   --thumbs: also write thumbs/<id>.png (state 1, half size) for the gallery
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');

const args = process.argv.slice(2);
const thumbs = args.includes('--thumbs');
const onlyAt = args.indexOf('--only');
const only = onlyAt >= 0 ? args[onlyAt + 1].split(',') : null;
const out = args.find((a, i) => !a.startsWith('--') && (onlyAt < 0 || i !== onlyAt + 1));
const dir = __dirname;
const pages = fs.readdirSync(dir).filter(f => /^m\d\d-.*\.html$/.test(f)).sort().filter(f => !only || only.includes(f.slice(0, 3)));

(async () => {
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 1480, height: 1300 }, deviceScaleFactor: 1 });
  const tctx = thumbs ? await browser.newContext({ viewport: { width: 1480, height: 1300 }, deviceScaleFactor: 0.5 }) : null;
  if (out) fs.mkdirSync(out, { recursive: true });
  if (thumbs) fs.mkdirSync(path.join(dir, 'thumbs'), { recursive: true });
  let problems = 0;
  for (const f of pages) {
    const id = f.slice(0, 3);
    const page = await ctx.newPage();
    const errs = [];
    page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
    page.on('pageerror', e => errs.push(String(e)));
    await page.goto('file://' + path.join(dir, f));
    await page.waitForFunction(() => window.__mock);
    await page.evaluate(() => document.fonts.ready);
    const n = await page.evaluate(() => window.__mock.count);
    for (let s = 0; s < n; s++) {
      const report = await page.evaluate(async s => {
        window.__mock.show(s);
        await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
        const board = document.querySelector('.board'), b = board.getBoundingClientRect();
        const sc = b.width / 1400;
        const R = el => { const r = el.getBoundingClientRect(); return { l: (r.left - b.left) / sc, t: (r.top - b.top) / sc, r: (r.right - b.left) / sc, b: (r.bottom - b.top) / sc }; };
        const notes = [...board.querySelectorAll('.note')].map(R);
        const scr = R(board.querySelector('.screen'));
        const issues = [];
        const hit = (a, c) => a.l < c.r - 1 && c.l < a.r - 1 && a.t < c.b - 1 && c.t < a.b - 1;
        notes.forEach((a, i) => {
          if (a.l < 0 || a.t < 0 || a.r > 1400 || a.b > 860) issues.push(`note ${i + 1} leaves the board`);
          if (hit(a, scr)) issues.push(`note ${i + 1} covers the screen`);
          notes.forEach((c, j) => { if (j > i && hit(a, c)) issues.push(`notes ${i + 1} and ${j + 1} overlap`); });
        });
        // game UI text that overflows its own box (clipped names etc.)
        const scrEl = board.querySelector('.screen');
        for (const el of scrEl.querySelectorAll('.win, .wb > *')) {
          if (el.scrollHeight > el.clientHeight + 2 && getComputedStyle(el).overflow !== 'visible') issues.push(`content clipped in ${el.className || el.tagName}`);
        }
        const wb = scrEl.querySelector('.wb');
        if (wb) { const r = wb.getBoundingClientRect(); for (const c of wb.children) { const cr = c.getBoundingClientRect(); if (cr.bottom > r.bottom + 2 && getComputedStyle(c).position !== 'absolute') issues.push(`${c.className || c.tagName} runs past the window bottom by ${Math.round((cr.bottom - r.bottom) / sc)}px`); } }
        return { notes: notes.length, issues };
      }, s);
      const tag = `${id} state ${s + 1}`;
      if (report.notes === 0) report.issues.push('no callouts');
      for (const i of report.issues) { console.log(`${tag}: ${i}`); problems++; }
      if (out) await (await page.$('.fit')).screenshot({ path: path.join(out, `${id}-s${s + 1}.png`) });
    }
    for (const e of errs) { console.log(`${id}: console: ${e}`); problems++; }
    await page.close();
    if (tctx) {
      const tp = await tctx.newPage();
      await tp.goto('file://' + path.join(dir, f));
      await tp.waitForFunction(() => window.__mock);
      await tp.evaluate(() => document.fonts.ready);
      await tp.evaluate(() => window.__mock.show(0));
      await tp.waitForTimeout(100);
      await (await tp.$('.fit')).screenshot({ path: path.join(dir, 'thumbs', `${id}.png`) });
      await tp.close();
    }
  }
  console.log(`${pages.length} pages checked, ${problems} problems`);
  await browser.close();
})();
