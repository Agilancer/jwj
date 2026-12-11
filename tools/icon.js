// Renders the app icons from tools/icon.html (the game's own sprites) and writes them to the repo.
// usage: node tools/icon.js
//   icons/icon-192.png, icons/icon-512.png             manifest, purpose "any"
//   icons/icon-maskable-192.png, -512.png              manifest, purpose "maskable" (Android masks)
//   icons/apple-touch-icon.png                         180 x 180, iOS "Add to Home Screen"
//   icons/favicon-32.png, icons/favicon-48.png         browser tabs (PNG fallback)
//   icon.svg                                           browser tabs: the 16 x 16 favicon as crisp pixels
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT = [
  ['icons/icon-192.png', 192, 'any'],
  ['icons/icon-512.png', 512, 'any'],
  ['icons/icon-maskable-192.png', 192, 'maskable'],
  ['icons/icon-maskable-512.png', 512, 'maskable'],
  ['icons/apple-touch-icon.png', 180, 'any'],
  ['icons/favicon-32.png', 32, 'favicon'],
  ['icons/favicon-48.png', 48, 'favicon'],
];

// one <path> per colour, made of 1-pixel-high horizontal runs
function pixelSvg(w, h, px) {
  const byCol = new Map();
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w;) {
      const i = (y * w + x) * 4;
      if (px[i + 3] < 128) { x++; continue; }
      const col = '#' + [px[i], px[i + 1], px[i + 2]].map((v) => v.toString(16).padStart(2, '0')).join('');
      let n = 1;
      while (x + n < w) { const j = (y * w + x + n) * 4; if (px[j + 3] < 128 || px[j] !== px[i] || px[j + 1] !== px[i + 1] || px[j + 2] !== px[i + 2]) break; n++; }
      if (!byCol.has(col)) byCol.set(col, []);
      byCol.get(col).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  }
  const paths = [...byCol].map(([c, d]) => `  <path fill="${c}" d="${d.join('')}"/>`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">\n${paths}\n</svg>\n`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.type() + ': ' + m.text()); });
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  await page.goto('file://' + path.join(ROOT, 'tools/icon.html') + '?sheet=0');
  fs.mkdirSync(path.join(ROOT, 'icons'), { recursive: true });
  for (const [file, size, kind] of OUT) {
    const url = await page.evaluate(([s, k]) => J.icon(s, k).toDataURL('image/png'), [size, kind]);
    fs.writeFileSync(path.join(ROOT, file), Buffer.from(url.split(',')[1], 'base64'));
    console.log(file.padEnd(32), size + 'x' + size, kind);
  }
  const fav = await page.evaluate(() => { const c = J.favScene(); return [c.width, c.height, Array.from(c.ctx.getImageData(0, 0, c.width, c.height).data)]; });
  fs.writeFileSync(path.join(ROOT, 'icon.svg'), pixelSvg(...fav));
  console.log('icon.svg'.padEnd(32), fav[0] + 'x' + fav[1], 'favicon (vector pixels)');
  await browser.close();
  if (errs.length) { console.log(errs.join('\n')); process.exitCode = 1; }
})();
