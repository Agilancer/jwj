'use strict';
/* Art for the title show (src/title_show.js): emotes, parachute, sailboat, snowman parts, campfire,
   fishing bobber, leaf pile, spotlight lamp, marshmallow stick, dolphin, stage lift, popcorn puffs, shells.
   Every sprite is authored here with a tiny raster helper (or a text grid) and then outlined in the
   game's dark plum, so the set matches the rest of the roster. All names start with 'ts_'. */
(() => {
  const A = J.art;
  const P = {
    o: '#2a1631', w: '#ffffff', W: '#fff6d8', y: '#ffe27a', Y: '#ffb040', O: '#e07a1e',
    r: '#ff4a5a', R: '#c02a3a', q: '#ff9aa8', b: '#8ee0ff', B: '#3a8ee8', D: '#24479c',
    g: '#9be466', G: '#4cb43a', H: '#1d6a3a', n: '#c8955a', N: '#8a5030', M: '#5e3a24',
    s: '#e6f0ff', S: '#b8c8e8', T: '#8a9ac8', k: '#1a1024', K: '#3a3450', c: '#ff9a2a', C: '#c0501c',
    p: '#ff9ad8', v: '#c890ff', V: '#7a4ac0', e: '#e8343c', l: '#f0d8a8', L: '#b89868',
  };
  // ---- raster helper: plot into a char grid, outline it, define it ----
  const raster = (w, h) => {
    const g = Array.from({ length: h }, () => Array(w).fill('.'));
    const R = {
      w, h, g,
      px(x, y, c) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) g[y][x] = c; return R; },
      rect(x, y, ww, hh, c) { for (let j = 0; j < hh; j++) for (let i = 0; i < ww; i++) R.px(x + i, y + j, c); return R; },
      disc(cx, cy, r, c) { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * 0.6) R.px(cx + x, cy + y, c); return R; },
      // shaded ball: light from the upper left, dark rim lower right
      ball(cx, cy, r, c0, c1, c2) {
        for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
          const d = x * x + y * y; if (d > r * r + r * 0.6) continue;
          const u = (x + y) / (r * 1.6);
          R.px(cx + x, cy + y, u > 0.45 ? c2 : u < -0.35 ? c0 : c1);
        }
        return R;
      },
      line(x0, y0, x1, y1, c) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1); for (let i = 0; i <= n; i++) R.px(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n, c); return R; },
      glyph(x, y, rows, c) { rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (row[i] === '#') R.px(x + i, y + j, c); else if (row[i] !== '.' && row[i] !== ' ') R.px(x + i, y + j, row[i]); }); return R; },
      // a 1-px outline around every filled pixel (8-neighbourhood)
      outline(c = 'o') {
        const src = g.map((r) => r.slice());
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
          if (src[y][x] !== '.') continue;
          let near = false;
          for (let dy = -1; dy <= 1 && !near; dy++) for (let dx = -1; dx <= 1; dx++) { const r = src[y + dy]; if (r && r[x + dx] && r[x + dx] !== '.' && r[x + dx] !== c) { near = true; break; } }
          if (near) g[y][x] = c;
        }
        return R;
      },
      def(name, ax, ay) { A.def(name, P, g.map((r) => r.join('')), { ax: ax ?? Math.floor(w / 2), ay: ay ?? h }); return R; },
    };
    return R;
  };
  // outlined glyph sprite: '#' = fill colour (1 px of margin is added for the outline)
  const glyphSprite = (name, rows, fill, ax, ay) => {
    const w = rows[0].length + 2, h = rows.length + 2;
    raster(w, h).glyph(1, 1, rows, fill).outline().def(name, ax, ay);
  };

  // ================= EMOTES (drawn over heads) =================
  glyphSprite('ts_bang', ['.##.', '.##.', '.##.', '.##.', '.##.', '....', '.##.', '.##.'], 'y');
  glyphSprite('ts_q', ['.###.', '##.##', '...##', '..##.', '.##..', '.....', '.##..', '.##..'], 'y');
  glyphSprite('ts_heart', ['.##.##.', '#w#####', '#######', '.#####.', '..###..', '...#...'].map((r) => r), 'r');
  glyphSprite('ts_note', ['...##.', '...#.#', '...#..', '...#..', '.###..', '####..', '.##...'], 'W');
  glyphSprite('ts_z', ['####', '..#.', '.#..', '####'], 'W');
  glyphSprite('ts_Z', ['#####', '...#.', '..#..', '.#...', '#####'], 'W');
  glyphSprite('ts_anger', ['.#...#.', '.#...#.', '##...##', '.......', '##...##', '.#...#.', '.#...#.'], 'e');
  glyphSprite('ts_drop', ['..#..', '.###.', '.#W#.', '##W##', '#####', '.###.'], 'B');
  glyphSprite('ts_dots', ['#.#.#'], 'W');
  glyphSprite('ts_star', ['..#..', '..#..', '#####', '.###.', '.#.#.'], 'y');

  // ================= PARACHUTE (canopy; the lines are drawn by the show) =================
  {
    const R = raster(28, 13);
    for (let y = 0; y < 10; y++) {
      const hw = Math.round(Math.sqrt(1 - Math.pow((9.5 - y) / 10, 2)) * 13);
      for (let x = -hw; x < hw; x++) {
        const seg = Math.floor((x + 13) / 6.5) & 1;
        let c = seg ? 'W' : 'r';
        if (y < 2 || x < -hw + 2) c = seg ? 'w' : 'q';
        if (x > hw - 3 || y > 7) c = seg ? 'S' : 'R';
        R.px(14 + x, y + 1, c);
      }
    }
    // scalloped hem
    for (let x = 1; x < 27; x++) if ((x % 7) > 1 && (x % 7) < 6) R.px(x, 11, Math.floor((x - 1) / 6.5) & 1 ? 'S' : 'R');
    R.outline().def('ts_chute', 14, 12);
  }

  // ================= SAILBOAT (hull in front of Jamie's legs, sail behind) =================
  {
    const R = raster(36, 11);
    const rows = [[1, 34], [1, 34], [2, 33], [3, 32], [5, 30], [7, 28], [9, 26]];
    rows.forEach(([a, b], k) => R.rect(a, 2 + k, b - a + 1, 1, ['y', 'e', 'e', 'n', 'N', 'N', 'M'][k]));
    for (const px of [9, 17, 25]) { R.px(px, 5, 'W'); R.px(px + 1, 5, 'b'); }
    R.rect(30, 0, 2, 2, 'n'); // bowsprit stub
    R.outline().def('ts_hull', 18, 9);
    const S = raster(26, 40);
    S.rect(5, 2, 2, 37, 'N').rect(5, 2, 1, 37, 'n');
    for (let k = 0; k < 28; k++) { const w = Math.round((k / 27) * 17); S.rect(8, 5 + k, w, 1, k > 17 && k < 22 ? 'e' : 'W'); if (w > 3) S.rect(8 + w - 2, 5 + k, 2, 1, k > 17 && k < 22 ? 'R' : 'S'); }
    S.rect(4, 0, 7, 3, 'y').px(10, 1, 'Y');
    S.outline().def('ts_sail', 6, 38);
  }

  // ================= DOLPHIN (leaps beside the boat) =================
  {
    const rows = [
      '.......o...........',
      '......oBo..........',
      'o....oBBBooooo.....',
      'oo.ooBBBBBBBBBoo...',
      '.ooBBBBBBBBBBBBBoo.',
      'oBBBBBBBBBBBBBBwBBoo',
      '.ooosssssssssssssoo.',
      '....oooooooooooo....',
    ];
    A.def('ts_dolphin', P, rows, { ax: 10, ay: 6 });
  }

  // ================= SNOWMAN PARTS =================
  for (const r of [4, 6, 8]) raster(r * 2 + 3, r * 2 + 3).ball(r + 1, r + 1, r, 'w', 's', 'S').outline().def('ts_snow' + r, r + 1, r * 2 + 2);
  raster(9, 4).glyph(1, 1, ['cccccc', 'CCCC..'], 'c').outline().def('ts_carrot', 1, 2);
  raster(14, 11).rect(3, 1, 8, 6, 'k').rect(1, 7, 12, 2, 'k').rect(3, 5, 8, 1, 'e').px(4, 2, 'K').px(4, 3, 'K').outline().def('ts_tophat', 7, 10);
  raster(10, 8).line(0, 7, 8, 1, 'M').px(6, 0, 'M').px(8, 0, 'M').outline().def('ts_twig', 0, 7);

  // ================= CAMPFIRE =================
  {
    const R = raster(22, 8);
    R.rect(1, 3, 20, 3, 'N').rect(1, 3, 20, 1, 'n').rect(4, 1, 14, 3, 'M').rect(4, 1, 14, 1, 'N');
    R.px(1, 4, 'l').px(20, 4, 'l').px(4, 2, 'L').px(17, 2, 'L');
    R.outline().def('ts_logs', 11, 7);
    // a ring of stones around the fire
    const S = raster(30, 6);
    for (let i = 0; i < 7; i++) S.ball(2 + i * 4.2, 3, 2, 'S', 'T', 'K');
    S.outline().def('ts_stones', 15, 6);
  }
  // marshmallow on a stick (held at the left end)
  raster(18, 6).line(0, 4, 12, 2, 'M').rect(12, 1, 4, 3, 'W').px(12, 1, 'w').px(15, 3, 'l').outline().def('ts_mallow', 1, 5);
  raster(18, 6).line(0, 4, 12, 2, 'M').rect(12, 1, 4, 3, 'M').px(13, 1, 'k').px(14, 2, 'k').outline().def('ts_mallow_burnt', 1, 5);

  // ================= FISHING =================
  raster(6, 8).rect(1, 1, 3, 3, 'e').rect(1, 4, 3, 2, 'w').px(2, 0, 'k').px(2, 6, 'k').outline().def('ts_bobber', 3, 4);
  // rod: a long springy pole, butt at the anchor (held in the hand)
  raster(26, 10).line(0, 9, 24, 1, 'M').line(1, 9, 25, 1, 'N').rect(0, 8, 4, 2, 'k').outline().def('ts_rod', 1, 9);

  // ================= LEAF PILE =================
  {
    const R = raster(44, 16), cols = ['c', 'O', 'Y', 'e', 'C', 'y'];
    for (let y = 0; y < 14; y++) {
      const hw = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((13 - y) / 13, 2))) * 20);
      for (let x = -hw; x <= hw; x++) R.px(22 + x, y + 1, cols[(J.hash(x, y, 9) * cols.length) | 0]);
    }
    R.outline().def('ts_leafpile', 22, 15);
  }

  // ================= STAGE LIGHTS =================
  raster(12, 10).rect(2, 2, 8, 6, 'K').rect(2, 2, 8, 1, 'T').rect(8, 3, 2, 4, 'w').rect(3, 8, 6, 2, 'k').outline().def('ts_spot', 6, 10);
  // the stage lift's deck (the scissor legs are drawn by the show)
  raster(34, 7).rect(1, 1, 32, 3, 'y').rect(1, 1, 32, 1, 'W').rect(1, 4, 32, 2, 'O').glyph(3, 4, ['#.#.#.#.#.#.#.#.#.#.#.#.#.#.#'], 'k').outline().def('ts_liftdeck', 17, 1);

  // ================= PUDDLE / MISC =================
  raster(26, 5).rect(3, 1, 20, 3, 'B').rect(1, 2, 24, 1, 'B').rect(5, 1, 6, 1, 'b').outline('D').def('ts_puddle', 13, 3);
  // a little banner flag on a stick for the parade
  raster(14, 20).rect(1, 0, 1, 20, 'M').rect(2, 1, 10, 7, 'e').rect(2, 1, 10, 2, 'r').glyph(4, 3, ['#.#.#', '.#.#.'], 'y').outline().def('ts_flag', 1, 19);

  // ================= POPCORN PUFFS (bouncy little sky-fallers) =================
  // a lumpy white kernel cloud with a golden husk at the base and two beady eyes
  const popcorn = (name, squash, blink) => {
    const R = raster(14, 13), top = squash ? 4 : 1;
    R.disc(4, top + 4, 3, 'W').disc(9, top + 4, 3, 'W').disc(7, top + 2, 3, 'w').disc(7, top + 6, 4, 'W');
    R.px(5, top + 1, 'w').px(6, top + 1, 'w').px(10, top + 3, 'l').px(3, top + 7, 'l').px(11, top + 6, 'l');
    R.rect(5, 10, 5, 2, 'Y').rect(6, 10, 3, 1, 'y').px(4, 11, 'O').px(10, 11, 'O');
    if (blink) R.rect(5, top + 5, 2, 1, 'k').rect(8, top + 5, 2, 1, 'k');
    else R.rect(5, top + 4, 1, 2, 'k').rect(9, top + 4, 1, 2, 'k').px(7, top + 7, 'e');
    R.outline().def(name, 7, 13);
  };
  popcorn('ts_pop1', false, false); popcorn('ts_pop2', true, false); popcorn('ts_pop_flat', true, true);

  // ================= SHELL (a spinning shell that rains from the sky and gets kicked) =================
  const shell = (name, turn) => {
    const R = raster(16, 12);
    for (let y = 0; y < 9; y++) {
      const hw = Math.round(Math.sqrt(Math.max(0, 1 - Math.pow((8.5 - y) / 9, 2))) * 7);
      for (let x = -hw; x < hw; x++) R.px(8 + x, y + 1, (x + y) < -3 ? 'g' : (x + y) > 5 ? 'H' : 'G');
    }
    // plates: a ring of lighter seams that shifts as it spins
    const o = turn ? 2 : 0;
    R.line(4 + o, 3, 6 + o, 7, 'H').line(10 + o, 3, 9 + o, 7, 'H').rect(5 + o, 2, 4, 1, 'w');
    R.rect(1, 9, 14, 2, 'l').rect(1, 10, 14, 1, 'L').px(4 + o * 2, 9, 'W').px(10 + o, 9, 'W');
    R.outline().def(name, 8, 12);
  };
  shell('ts_shell1', false); shell('ts_shell2', true);
})();
