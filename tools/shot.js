// usage: node shot.js <url> <out.png> [w] [h] [waitms]
const { chromium } = require('playwright');
(async () => {
  const [url, out, w = 1800, h = 1000, wait = 300] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', e => errs.push('pageerror: ' + e.message));
  await p.goto(url);
  await p.waitForTimeout(+wait);
  await p.screenshot({ path: out, fullPage: true });
  if (errs.length) console.log(errs.join('\n'));
  await b.close();
})();
