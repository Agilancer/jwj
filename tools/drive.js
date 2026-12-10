// Drive the game with scripted input and take screenshots.
// usage: node tools/drive.js "<query string>" <outPrefix> "<script>" [w] [h]
//   query:  e.g. "level=12&x=40&y=10&power=flame"  (see README debug parameters)
//   script: comma-separated steps, run in order:
//     wait:N        advance N milliseconds
//     down:Key      hold a key   (ArrowLeft ArrowRight ArrowUp ArrowDown z=jump x=action c=action2 Escape)
//     up:Key        release a key
//     tap:Key       press and release (80 ms)
//     shot          save <outPrefix>-<n>.png
//     eval:<js>     run JS in the page (no commas), e.g. eval:J.game.level.player.x=600
//   script may also be @file: one step per line (then eval code may contain commas)
// Console errors and warnings are printed. Screenshots are 1280x720 by default.
const { chromium } = require('playwright');
const path = require('path');
(async () => {
  const [query, out, script = 'wait:800,shot', w = 1280, h = 720] = process.argv.slice(2);
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: +w, height: +h } });
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  const url = /^(file|http)/.test(query) ? query : 'file://' + path.resolve(__dirname, '..', 'index.html') + (query ? '?' + query : '');
  await p.goto(url);
  await p.waitForTimeout(300);
  let n = 0;
  const steps = script[0] === '@' ? require('fs').readFileSync(script.slice(1), 'utf8').split('\n').filter((l) => l.trim() && !l.startsWith('#')) : script.split(',');
  for (const step of steps) {
    const i = step.indexOf(':'), cmd = i < 0 ? step : step.slice(0, i), arg = i < 0 ? '' : step.slice(i + 1);
    if (cmd === 'wait') await p.waitForTimeout(+arg);
    else if (cmd === 'down') await p.keyboard.down(arg);
    else if (cmd === 'up') await p.keyboard.up(arg);
    else if (cmd === 'tap') { await p.keyboard.down(arg); await p.waitForTimeout(80); await p.keyboard.up(arg); }
    else if (cmd === 'shot') await p.screenshot({ path: `${out}-${n++}.png` });
    else if (cmd === 'eval') { const r = await p.evaluate(arg); if (r !== undefined) console.log('eval:', JSON.stringify(r)); }
  }
  if (errs.length) console.log([...new Set(errs)].join('\n'));
  await b.close();
})();
