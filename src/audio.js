'use strict';
/* Audio: synthesized SFX + a tiny chiptune tracker. All music is original. */
(() => {
  const A = {};
  let ctx = null, master, musicBus, sfxBus, noiseBuf, waves = {}, echo;
  A.ready = false;

  const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
  const freq = (name) => {
    const m = /^([A-G][#b]?)(-?\d)$/.exec(name);
    if (!m) return 0;
    const n = NOTE[m[1]] + (parseInt(m[2], 10) + 1) * 12;
    return 440 * Math.pow(2, (n - 69) / 12);
  };
  A.freq = freq;

  function pulseWave(duty) {
    const n = 64, re = new Float32Array(n), im = new Float32Array(n);
    for (let i = 1; i < n; i++) { re[i] = (2 / (i * Math.PI)) * Math.sin(i * Math.PI * duty); }
    return ctx.createPeriodicWave(re, im);
  }

  A.unlock = () => {
    if (ctx) { if (ctx.state !== 'running' && !document.hidden) ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain(); master.gain.value = 0.55;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.15;
    master.connect(comp); comp.connect(ctx.destination);
    musicBus = ctx.createGain(); musicBus.gain.value = J.save.opts.music ? 0.42 : 0;
    if (J.isTouch) { // phone speakers can't reproduce sub-bass; keep it from pumping the compressor
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 110; hp.Q.value = 0.6;
      musicBus.connect(hp); hp.connect(master);
    } else musicBus.connect(master);
    sfxBus = ctx.createGain(); sfxBus.gain.value = J.save.opts.sfx ? 0.7 : 0; sfxBus.connect(master);
    // echo send used by the cavern theme
    echo = ctx.createDelay(1.0); echo.delayTime.value = 0.32;
    const fb = ctx.createGain(); fb.gain.value = 0.32;
    const wet = ctx.createGain(); wet.gain.value = 0.5;
    echo.connect(fb); fb.connect(echo); echo.connect(wet); wet.connect(musicBus);
    A.echoIn = echo;
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    waves.p12 = pulseWave(0.125); waves.p25 = pulseWave(0.25); waves.p50 = pulseWave(0.5);
    A.ready = true;
    if (pendingSong) { const s = pendingSong; pendingSong = null; A.playSong(s); }
  };
  A.ctx = () => ctx;

  function osc(type, t, dur, f0, f1, vol, bus, opts = {}) {
    const o = ctx.createOscillator();
    if (waves[type]) o.setPeriodicWave(waves[type]); else o.type = ({ tri: 'triangle', saw: 'sawtooth', sq: 'square' })[type] || type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) {
      if (opts.linear) o.frequency.linearRampToValueAtTime(f1, t + dur);
      else o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    }
    const g = ctx.createGain();
    const a = opts.attack || 0.004;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    if (opts.sustain) {
      g.gain.setValueAtTime(vol * opts.sustain, t + a + (opts.decay || 0.05));
      g.gain.linearRampToValueAtTime(vol * opts.sustain, t + dur - 0.02);
      g.gain.linearRampToValueAtTime(0.0001, t + dur + (opts.release || 0.03));
    } else {
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    }
    if (opts.vib) {
      const l = ctx.createOscillator(); const lg = ctx.createGain();
      l.frequency.value = opts.vib; lg.gain.value = f0 * (opts.vibDepth || 0.012);
      l.connect(lg); lg.connect(o.frequency); l.start(t + (opts.vibDelay || 0.08)); l.stop(t + dur + 0.1);
    }
    o.connect(g); g.connect(bus || sfxBus);
    if (opts.send && A.echoIn) g.connect(A.echoIn);
    o.start(t); o.stop(t + dur + (opts.release || 0.03) + 0.05);
    return o;
  }
  function noise(t, dur, vol, filterF, bus, type = 'bandpass', f1) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(filterF, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  // ---------------- SFX ----------------
  const SFX = {
    jump: (t) => { osc('p25', t, 0.16, 300, 720, 0.16); },
    jump2: (t) => { osc('p25', t, 0.16, 420, 980, 0.14); noise(t, 0.12, 0.12, 3000, null, 'highpass'); },
    land: (t) => { noise(t, 0.05, 0.1, 700, null, 'lowpass'); },
    coin: (t) => { osc('p50', t, 0.06, freq('B5'), 0, 0.12); osc('p50', t + 0.06, 0.22, freq('E6'), 0, 0.12); },
    stomp: (t) => { osc('p50', t, 0.12, 520, 90, 0.2); noise(t, 0.08, 0.2, 1200); },
    kick: (t) => { osc('tri', t, 0.12, 300, 60, 0.35); noise(t, 0.06, 0.2, 2000); },
    bump: (t) => { osc('tri', t, 0.1, 160, 70, 0.4); },
    break: (t) => { noise(t, 0.25, 0.35, 900, null, 'lowpass', 200); osc('p50', t, 0.08, 200, 60, 0.15); },
    sprout: (t) => { for (let i = 0; i < 6; i++) osc('p25', t + i * 0.05, 0.06, freq('C5') * Math.pow(2, i / 6), 0, 0.09); },
    powerup: (t) => { const n = ['C5', 'E5', 'G5', 'C6', 'E6', 'G6', 'C7']; n.forEach((x, i) => osc('p25', t + i * 0.045, 0.09, freq(x), 0, 0.12)); },
    powerdown: (t) => { const n = ['G5', 'D5', 'B4', 'G4', 'D4']; n.forEach((x, i) => osc('p50', t + i * 0.06, 0.09, freq(x), 0, 0.12)); },
    hurt: (t) => { osc('saw', t, 0.3, 600, 120, 0.16); noise(t, 0.15, 0.15, 800); },
    oneup: (t) => { ['E6', 'G6', 'E7', 'C7', 'D7', 'G7'].forEach((x, i) => osc('p50', t + i * 0.08, 0.1, freq(x), 0, 0.1)); },
    fire: (t) => { noise(t, 0.12, 0.2, 2500, null, 'bandpass', 600); osc('p25', t, 0.08, 900, 300, 0.08); },
    ice: (t) => { osc('sine', t, 0.18, 2400, 1200, 0.12); osc('p12', t, 0.12, 1800, 2600, 0.05); },
    freeze: (t) => { for (let i = 0; i < 4; i++) osc('sine', t + i * 0.03, 0.1, 3000 - i * 300, 0, 0.08); },
    yoyo: (t) => { osc('p12', t, 0.2, 300, 900, 0.08, null, { linear: true }); },
    dash: (t) => { noise(t, 0.22, 0.3, 4000, null, 'bandpass', 400); osc('saw', t, 0.12, 200, 500, 0.06); },
    pound: (t) => { osc('tri', t, 0.25, 180, 40, 0.5); noise(t, 0.3, 0.35, 500, null, 'lowpass', 80); },
    spring: (t) => { osc('sine', t, 0.32, 220, 880, 0.25, null, { vib: 18, vibDepth: 0.05, vibDelay: 0 }); },
    pogo: (t) => { osc('sine', t, 0.18, 300, 700, 0.16, null, { vib: 25, vibDepth: 0.06, vibDelay: 0 }); },
    jet: (t) => { noise(t, 0.09, 0.08, 1800, null, 'bandpass', 900); },
    flap: (t) => { noise(t, 0.12, 0.08, 600, null, 'lowpass'); },
    door: (t) => { osc('p50', t, 0.08, freq('G4'), 0, 0.1); osc('p50', t + 0.09, 0.08, freq('C5'), 0, 0.1); osc('p50', t + 0.18, 0.16, freq('G5'), 0, 0.1); },
    secret: (t) => { ['G5', 'F#5', 'D#5', 'A4', 'G#4', 'E5', 'G#5', 'C6'].forEach((x, i) => osc('p25', t + i * 0.085, 0.14, freq(x), 0, 0.1, null, { send: true })); },
    gem: (t) => { ['C6', 'G6', 'E6', 'C7', 'G7'].forEach((x, i) => osc('sine', t + i * 0.06, 0.4, freq(x), 0, 0.14)); ['C6', 'E6', 'G6'].forEach((x, i) => osc('p12', t + 0.32 + i * 0.05, 0.3, freq(x) * 2, 0, 0.05)); },
    checkpoint: (t) => { [0, 0.25].forEach((d) => { osc('sine', t + d, 1.0, freq('E6'), 0, 0.18); osc('sine', t + d, 1.0, freq('E7') * 1.01, 0, 0.05); osc('tri', t + d, 0.6, freq('E5'), 0, 0.12); }); },
    bell: (t) => { osc('sine', t, 2.2, freq('C6'), 0, 0.3); osc('sine', t, 2.0, freq('C7') * 1.004, 0, 0.1); osc('sine', t, 1.6, freq('G6') * 2.76 / 2, 0, 0.05); osc('tri', t, 1.2, freq('C5'), 0, 0.15); },
    select: (t) => { osc('p25', t, 0.05, freq('A5'), 0, 0.1); osc('p25', t + 0.05, 0.08, freq('E6'), 0, 0.1); },
    move: (t) => { osc('p25', t, 0.04, freq('E5'), 0, 0.08); },
    pause: (t) => { osc('p50', t, 0.06, freq('E6'), 0, 0.1); osc('p50', t + 0.07, 0.06, freq('C6'), 0, 0.1); osc('p50', t + 0.14, 0.06, freq('E6'), 0, 0.1); osc('p50', t + 0.21, 0.1, freq('C6'), 0, 0.1); },
    die: (t) => { ['B4', 'F5', 'F5', 'F5', 'E5', 'D5', 'C5'].forEach((x, i) => osc('p50', t + 0.3 + i * 0.13, 0.12, freq(x), 0, 0.13)); osc('p25', t, 0.25, 900, 200, 0.12); },
    shield: (t) => { osc('sine', t, 0.4, 400, 1200, 0.15, null, { vib: 12, vibDepth: 0.03 }); },
    pop: (t) => { osc('sine', t, 0.08, 900, 200, 0.2); noise(t, 0.06, 0.1, 3000); },
    thud: (t) => { osc('tri', t, 0.3, 120, 35, 0.6); noise(t, 0.35, 0.4, 300, null, 'lowpass', 60); },
    cannon: (t) => { osc('tri', t, 0.2, 140, 40, 0.5); noise(t, 0.2, 0.3, 600, null, 'lowpass', 100); },
    bosshit: (t) => { osc('saw', t, 0.35, 400, 60, 0.2); noise(t, 0.2, 0.3, 1500); osc('p50', t + 0.05, 0.25, 800, 100, 0.12); },
    roar: (t) => { osc('saw', t, 0.7, 110, 70, 0.22, null, { vib: 9, vibDepth: 0.08, vibDelay: 0 }); noise(t, 0.6, 0.2, 400, null, 'lowpass', 120); },
    crumble: (t) => { noise(t, 0.3, 0.18, 1200, null, 'bandpass', 300); },
    tick: (t) => { osc('p12', t, 0.03, 2000, 0, 0.05); },
    score: (t) => { osc('p25', t, 0.03, freq('C7'), 0, 0.05); },
    vine: (t) => { for (let i = 0; i < 8; i++) osc('p25', t + i * 0.04, 0.05, 200 + i * 90, 0, 0.08); },
    thaw: (t) => { noise(t, 0.2, 0.12, 5000, null, 'highpass'); },
    magnet: (t) => { osc('sine', t, 0.5, 200, 600, 0.12, null, { vib: 30, vibDepth: 0.1 }); },
    giant: (t) => { ['C4', 'G4', 'C5', 'G5', 'C6'].forEach((x, i) => osc('saw', t + i * 0.08, 0.14, freq(x), 0, 0.1)); },
    step: (t) => { osc('tri', t, 0.12, 90, 40, 0.35); },
    slowmo: (t) => { osc('sine', t, 0.8, 900, 150, 0.15, null, { vib: 6, vibDepth: 0.05 }); },
  };
  let lastPlay = {};
  const HAPTIC = { stomp: 12, hurt: 40, thud: 22, pound: 22, die: 60, bosshit: 30 };
  A.play = (name, opts = {}) => {
    if (HAPTIC[name] && J.haptic) J.haptic(HAPTIC[name]);
    if (!A.ready || !J.save.opts.sfx || !SFX[name]) return;
    const now = ctx.currentTime;
    if (!opts.force && lastPlay[name] && now - lastPlay[name] < 0.035) return; // avoid stacking
    lastPlay[name] = now;
    SFX[name](now + 0.005);
  };

  // ---------------- music ----------------
  // token stream: note "C5", chord "C5+E5", hold "-", rest "."; drums: k s h o (open hat) c (crash) t (tom)
  const parse = (str) => str.trim().split(/\s+/);
  const INST = {
    lead: { wave: 'p25', vol: 0.11, attack: 0.006, sustain: 0.7, decay: 0.08, vib: 5.5, vibDepth: 0.008 },
    lead2: { wave: 'p50', vol: 0.085, attack: 0.006, sustain: 0.6, decay: 0.1, vib: 5, vibDepth: 0.007 },
    soft: { wave: 'p12', vol: 0.06, attack: 0.01, sustain: 0.5, decay: 0.1 },
    pluck: { wave: 'p25', vol: 0.06, attack: 0.002, sustain: 0.0, decay: 0.12 },
    bass: { wave: 'triangle', vol: 0.32, attack: 0.004, sustain: 0.85, decay: 0.05 },
    sbass: { wave: 'p50', vol: 0.05, attack: 0.004, sustain: 0.7, decay: 0.05 },
    bell: { wave: 'sine', vol: 0.09, attack: 0.002, sustain: 0.0, decay: 0.4 },
  };
  function playNote(inst, f, t, dur, send) {
    const I = INST[inst];
    if (inst === 'bass' && J.isTouch && f < 130) playNote('sbass', f * 2, t, dur, send); // audible on phone speakers
    const o = { attack: I.attack, sustain: I.sustain || undefined, decay: I.decay, release: 0.04, send };
    if (I.vib && dur > 0.18) { o.vib = I.vib; o.vibDepth = I.vibDepth; o.vibDelay = 0.12; }
    if (!I.sustain) { osc(I.wave, t, Math.max(0.05, Math.min(dur, I.decay * 3)), f, 0, I.vol, musicBus, { attack: I.attack, send }); return; }
    osc(I.wave, t, dur, f, 0, I.vol, musicBus, o);
  }
  function drum(tok, t, vol = 1) {
    if (tok === 'k') { osc('sine', t, 0.14, 150, 45, 0.45 * vol, musicBus); }
    else if (tok === 's') { noise(t, 0.14, 0.22 * vol, 1800, musicBus); osc('tri', t, 0.06, 240, 120, 0.12 * vol, musicBus); }
    else if (tok === 'h') { noise(t, 0.035, 0.07 * vol, 8000, musicBus, 'highpass'); }
    else if (tok === 'o') { noise(t, 0.14, 0.07 * vol, 7000, musicBus, 'highpass'); }
    else if (tok === 'c') { noise(t, 0.6, 0.12 * vol, 6000, musicBus, 'highpass'); }
    else if (tok === 't') { osc('sine', t, 0.16, 220, 90, 0.3 * vol, musicBus); }
  }

  let current = null, pendingSong = null, timer = null;
  A.songName = null;
  A.playSong = (name, opts = {}) => {
    if (A.songName === name && current && !opts.restart) return;
    A.stopSong();
    A.songName = name;
    if (!A.ready) { pendingSong = name; return; }
    const song = SONGS[name];
    if (!song) return;
    const chans = song.ch.map((c) => {
      const seq = [];
      (c.order || song.order).split('').forEach((p) => seq.push(...parse(c.p[p] || '')));
      return { ...c, seq };
    });
    const len = Math.max(...chans.map((c) => c.seq.length));
    current = { song, chans, len, step: 0, next: ctx.currentTime + 0.08, rate: 1, once: !!song.once };
    timer = setInterval(tick, 25);
    tick();
  };
  A.setRate = (r) => { if (current) current.rate = r; };
  A.stopSong = () => { if (timer) clearInterval(timer); timer = null; current = null; A.songName = null; pendingSong = null; };
  function tick() {
    if (!current) return;
    const c = current;
    const stepDur = 60 / (c.song.bpm * c.rate) / 4;
    // after the tab was throttled or the context suspended, skip ahead instead of
    // firing every missed note at once
    if (c.next < ctx.currentTime - 0.05) c.next = ctx.currentTime + 0.02;
    while (c.next < ctx.currentTime + 0.12) {
      const i = c.step % c.len;
      if (c.once && c.step >= c.len) { A.stopSong(); if (c.song.after) A.playSong(c.song.after); return; }
      for (const ch of c.chans) {
        const tok = ch.seq[i % ch.seq.length];
        if (!tok || tok === '-' || tok === '.') continue;
        if (ch.inst === 'drums') { drum(tok, c.next, ch.vol || 1); continue; }
        // duration: count following holds
        let n = 1; while (ch.seq[(i + n) % ch.seq.length] === '-' && n < 64) n++;
        const dur = n * stepDur * (ch.gate || 0.92);
        tok.split('+').forEach((nm) => { const f = freq(nm); if (f) playNote(ch.inst, f * (ch.oct ? Math.pow(2, ch.oct) : 1), c.next, dur, ch.send); });
      }
      c.next += stepDur;
      c.step++;
    }
  }
  A.toggleMusic = () => {
    J.save.opts.music = !J.save.opts.music; J.writeSave();
    if (musicBus) musicBus.gain.value = J.save.opts.music ? 0.42 * (ducked ? 0.3 : 1) : 0;
  };
  A.toggleSfx = () => {
    J.save.opts.sfx = !J.save.opts.sfx; J.writeSave();
    if (sfxBus) sfxBus.gain.value = J.save.opts.sfx ? 0.7 : 0;
  };
  // duck(true) lowers the music (pause menu), duck(false) restores it
  let ducked = false;
  A.duck = (v) => { ducked = !!v; if (musicBus) { const base = J.save.opts.music ? 0.42 : 0; musicBus.gain.setTargetAtTime(v ? base * 0.3 : base, ctx.currentTime, 0.05); } };
  // stop all sound while the page is hidden; resume on the next gesture
  A.suspend = () => { if (ctx && ctx.state === 'running') ctx.suspend(); };

  // ---------------- songs (original compositions) ----------------
  const D4 = 'k . h . s . h . k . h k s . h .';
  const D4b = 'k . h k s . h . k . h . s . o .';
  const SONGS = {
    title: {
      bpm: 132, order: 'AABA',
      ch: [
        { inst: 'lead', p: {
          A: 'C5 - E5 - G5 - - - A5 - G5 - E5 - C5 - D5 - - - E5 - D5 - C5 - A4 - G4 - - - A4 - C5 - D5 - E5 - - - G5 - A5 - G5 - E5 - D5 - - - - - - - - - . . . .',
          B: 'F5 - - - A5 - - - G5 - F5 - E5 - - - D5 - - - F5 - - - E5 - D5 - C5 - - - B4 - - - D5 - - - G5 - - - F5 - E5 - D5 - - - E5 - - - G5 - - - . . . .' } },
        { inst: 'soft', p: {
          A: 'E4 - - - - - - - F4 - - - - - - - E4 - - - - - - - D4 - - - - - - - C4 - - - - - - - F4 - - - - - - - G4 - - - - - - - G4 - - - - - - -',
          B: 'A4 - - - - - - - A4 - - - - - - - G4 - - - - - - - G4 - - - - - - - F4 - - - - - - - F4 - - - - - - - G4 - - - - - - - B4 - - - - - - -' } },
        { inst: 'bass', p: {
          A: 'C3 . C3 . G2 . C3 . F2 . F2 . C3 . F2 . C3 . C3 . G2 . C3 . G2 . G2 . D3 . G2 . A2 . A2 . E3 . A2 . F2 . F2 . C3 . F2 . G2 . G2 . D3 . G2 . G2 . B2 . D3 . G2 .',
          B: 'F2 . F2 . C3 . F2 . F2 . F2 . C3 . F2 . E2 . E2 . B2 . E2 . A2 . A2 . E3 . A2 . D2 . D2 . A2 . D2 . F2 . F2 . C3 . F2 . G2 . G2 . D3 . G2 . G2 . G2 . F2 . D2 .' } },
        { inst: 'drums', p: { A: D4 + ' ' + D4 + ' ' + D4 + ' ' + D4b, B: D4 + ' ' + D4 + ' ' + D4 + ' ' + D4b } },
      ],
    },
    meadows: {
      bpm: 150, order: 'AABC',
      ch: [
        { inst: 'lead', p: {
          A: 'A4 - C5 - F5 - - - E5 - F5 - G5 - A5 - A5 - - - G5 - F5 - D5 - - - . . F5 - D5 - F5 - Bb5 - - - A5 - G5 - F5 - D5 - E5 - - - C5 - D5 - E5 - G5 - - - . .',
          B: 'A4 - C5 - F5 - - - E5 - F5 - A5 - C6 - C6 - - - Bb5 - A5 - E5 - - - . . A5 - Bb5 - A5 - G5 - F5 - G5 - - - D5 - E5 - F5 - - - - - . . C5 - D5 - E5 - . .',
          C: 'D5 - - - F5 - - - A5 - - - G5 - F5 - E5 - - - G5 - - - C6 - - - Bb5 - A5 - D5 - - - F5 - - - Bb5 - - - A5 - G5 - A5 - - - - - G5 - - - - - . . . .' } },
        { inst: 'pluck', p: {
          A: '. . F4+A4 . . . F4+A4 . . . D4+F4 . . . D4+F4 . . . D4+F4 . . . D4+Bb4 . . . E4+G4 . . . E4+G4 . . . F4+A4 . . . F4+A4 . . . D4+F4 . . . D4+F4 . . . D4+F4 . . . D4+Bb4 . . . E4+G4 . . . E4+G4 .',
          B: '. . F4+A4 . . . F4+A4 . . . E4+A4 . . . E4+A4 . . . D4+F4 . . . D4+Bb4 . . . E4+G4 . . . E4+C5 . . . D4+Bb4 . . . D4+Bb4 . . . E4+G4 . . . E4+G4 . . . F4+A4 . . . F4+A4 . . . E4+G4 . . . E4+C5 .',
          C: '. . D4+F4 . . . D4+F4 . . . F4+A4 . . . F4+A4 . . . E4+G4 . . . E4+G4 . . . E4+G4 . . . E4+C5 . . . D4+Bb4 . . . D4+Bb4 . . . F4+A4 . . . F4+A4 . . . E4+G4 . . . E4+G4 . . . E4+Bb4 . . . E4+Bb4 .' } },
        { inst: 'bass', p: {
          A: 'F2 . F3 . F2 . F3 . D2 . D3 . D2 . D3 . Bb1 . Bb2 . Bb1 . Bb2 . C2 . C3 . C2 . C3 . F2 . F3 . F2 . F3 . D2 . D3 . D2 . D3 . Bb1 . Bb2 . Bb1 . Bb2 . C2 . C3 . E2 . G2 .',
          B: 'F2 . F3 . F2 . F3 . A1 . A2 . A1 . A2 . Bb1 . Bb2 . Bb1 . Bb2 . C2 . C3 . C2 . C3 . Bb1 . Bb2 . Bb1 . Bb2 . C2 . C3 . C2 . C3 . F2 . F3 . F2 . F3 . C2 . C3 . E2 . C2 .',
          C: 'D2 . D3 . D2 . D3 . F2 . F3 . F2 . F3 . C2 . C3 . C2 . C3 . C2 . E2 . G2 . C3 . Bb1 . Bb2 . Bb1 . Bb2 . F2 . F3 . F2 . F3 . C2 . C3 . C2 . C3 . C2 . E2 . G2 . Bb2 .' } },
        { inst: 'drums', p: { A: [D4, D4, D4, D4b].join(' '), B: [D4, D4, D4, D4b].join(' '), C: [D4, D4, D4, 'k . k . s . k . s . s . s s s s'].join(' ') } },
      ],
    },
    caverns: {
      bpm: 108, order: 'AABB',
      ch: [
        { inst: 'pluck', send: true, p: {
          A: 'A4 C5 E5 A5 E5 C5 A4 C5 E5 A5 E5 C5 A4 C5 E5 C5 F4 A4 C5 F5 C5 A4 F4 A4 C5 F5 C5 A4 F4 A4 C5 A4 D4 F4 A4 D5 A4 F4 D4 F4 A4 D5 A4 F4 D4 F4 A4 F4 E4 G#4 B4 E5 B4 G#4 E4 G#4 B4 E5 B4 G#4 E4 G#4 B4 G#4',
          B: 'A4 C5 E5 A5 E5 C5 A4 C5 E5 A5 E5 C5 A4 C5 E5 C5 G4 B4 D5 G5 D5 B4 G4 B4 D5 G5 D5 B4 G4 B4 D5 B4 F4 A4 C5 F5 C5 A4 F4 A4 C5 F5 C5 A4 F4 A4 C5 A4 E4 G#4 B4 E5 B4 G#4 E4 G#4 B4 E5 B4 G#4 E4 G#4 B4 D5' } },
        { inst: 'lead2', send: true, p: {
          A: '. . . . . . . . . . . . . . . . E5 - - - - - - - D5 - C5 - - - - - . . . . . . . . . . . . A4 - B4 - C5 - - - - - - - B4 - - - G#4 - - -',
          B: 'E5 - - - - - - - G5 - - - - - - - F5 - - - E5 - - - D5 - - - - - - - C5 - - - - - - - D5 - - - C5 - A4 - B4 - - - - - - - - - - - . . . .' } },
        { inst: 'bass', p: {
          A: 'A1 - - - - - - - - - - - A2 - - - F1 - - - - - - - - - - - F2 - - - D2 - - - - - - - - - - - D2 - - - E1 - - - - - - - - - - - E2 - G#2 -',
          B: 'A1 - - - - - - - - - - - A2 - - - G1 - - - - - - - - - - - G2 - - - F1 - - - - - - - - - - - F2 - - - E1 - - - - - - - E2 - - - B1 - - -' } },
        { inst: 'drums', vol: 0.6, p: {
          A: 'k . . . . . h . . . k . s . . . k . . . . . h . . . k . s . h . k . . . . . h . . . k . s . . . k . . . . . h . . . k . s . h h',
          B: 'k . . . . . h . . . k . s . . . k . . . . . h . . . k . s . h . k . . . . . h . . . k . s . . . k . . . s . h . k . k . s . s s' } },
      ],
    },
    sky: {
      bpm: 160, order: 'AABC',
      ch: [
        { inst: 'lead', p: {
          A: 'D5 - - - A4 - D5 - E5 - F5 - - - E5 - D5 - - - C5 - - - A4 - - - - - - - Bb4 - - - D5 - F5 - G5 - - - F5 - E5 - C5 - - - E5 - - - G5 - - - - - - -',
          B: 'D5 - - - A4 - D5 - E5 - F5 - - - G5 - A5 - - - G5 - F5 - E5 - - - D5 - - - Bb5 - - - A5 - G5 - F5 - - - G5 - A5 - C6 - - - Bb5 - A5 - G5 - - - - - - -',
          C: 'F5 - - - - - E5 - F5 - G5 - - - F5 - E5 - - - - - D5 - C5 - - - D5 - E5 - D5 - - - A5 - - - Bb5 - - - A5 - G5 - E5 - - - - - - - C#5 - - - . . . .' } },
        { inst: 'pluck', p: {
          A: 'D4+F4 . D4+F4 . . . D4+F4 . C4+E4 . C4+E4 . . . C4+E4 . Bb3+D4 . Bb3+D4 . . . Bb3+D4 . C4+E4 . C4+E4 . . . C4+E4 . D4+F4 . D4+F4 . . . D4+F4 . C4+E4 . C4+E4 . . . C4+E4 . Bb3+D4 . Bb3+D4 . . . Bb3+D4 . A3+C#4 . A3+C#4 . . . A3+E4 .',
          B: 'D4+F4 . D4+F4 . . . D4+F4 . C4+E4 . C4+E4 . . . C4+E4 . Bb3+D4 . Bb3+D4 . . . Bb3+D4 . C4+E4 . C4+E4 . . . C4+E4 . G3+Bb3 . G3+Bb3 . . . G3+Bb3 . A3+C4 . A3+C4 . . . A3+C4 . Bb3+D4 . Bb3+D4 . . . Bb3+D4 . A3+C#4 . A3+C#4 . . . A3+E4 .',
          C: 'Bb3+D4 . Bb3+D4 . . . Bb3+D4 . C4+F4 . C4+F4 . . . C4+F4 . A3+D4 . A3+D4 . . . A3+D4 . G3+C4 . G3+C4 . . . G3+C4 . F3+D4 . F3+D4 . . . F3+D4 . G3+E4 . G3+E4 . . . G3+E4 . A3+E4 . A3+E4 . . . A3+E4 . A3+C#4 . A3+C#4 . A3+C#4 . A3+E4 .' } },
        { inst: 'bass', p: {
          A: 'D2 D2 D3 D2 D2 D2 D3 D2 C2 C2 C3 C2 C2 C2 C3 C2 Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 C2 C2 C3 C2 C2 C2 C3 C2 D2 D2 D3 D2 D2 D2 D3 D2 C2 C2 C3 C2 C2 C2 C3 C2 Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 A1 A1 A2 A1 A1 A1 C#2 E2',
          B: 'D2 D2 D3 D2 D2 D2 D3 D2 C2 C2 C3 C2 C2 C2 C3 C2 Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 C2 C2 C3 C2 C2 C2 C3 C2 G1 G1 G2 G1 G1 G1 G2 G1 A1 A1 A2 A1 A1 A1 A2 A1 Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 A1 A1 A2 A1 A1 A1 C#2 E2',
          C: 'Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 F1 F1 F2 F1 F1 F1 F2 F1 D2 D2 D3 D2 D2 D2 D3 D2 C2 C2 C3 C2 C2 C2 C3 C2 Bb1 Bb1 Bb2 Bb1 Bb1 Bb1 Bb2 Bb1 C2 C2 C3 C2 C2 C2 C3 C2 A1 A1 A2 A1 A1 A1 A2 A1 A1 A1 A2 A1 C#2 C#2 E2 E2' } },
        { inst: 'drums', p: { A: [D4b, D4, D4b, D4].join(' '), B: [D4b, D4, D4b, 'k . h k s . h k k . s . s s s s'].join(' '), C: ['c . h . s . h . k . h k s . h .', D4, D4b, 'k . s . k . s . s s s s s s s s'].join(' ') } },
      ],
    },
    boss: {
      bpm: 172, order: 'AB',
      ch: [
        { inst: 'lead', p: {
          A: 'E5 - - - B4 - - - E5 - F#5 - G5 - - - F#5 - E5 - D5 - - - B4 - - - - - - - E5 - - - B4 - - - E5 - F#5 - G5 - - - A5 - - - B5 - - - - - - - . . . .',
          B: 'C6 - - - B5 - A5 - G5 - - - A5 - - - B5 - - - A5 - G5 - F#5 - - - D5 - - - C6 - - - B5 - A5 - G5 - - - F#5 - - - E5 - - - - - - - D#5 - - - - - - -' } },
        { inst: 'sbass', p: {
          A: 'E3 E4 E3 E4 E3 E4 E3 E4 E3 E4 E3 E4 E3 E4 E3 E4 D3 D4 D3 D4 D3 D4 D3 D4 B2 B3 B2 B3 B2 B3 B2 B3 E3 E4 E3 E4 E3 E4 E3 E4 E3 E4 E3 E4 E3 E4 E3 E4 G3 G4 G3 G4 F#3 F#4 F#3 F#4 B2 B3 B2 B3 B2 B3 B2 B3',
          B: 'C3 C4 C3 C4 C3 C4 C3 C4 D3 D4 D3 D4 D3 D4 D3 D4 B2 B3 B2 B3 B2 B3 B2 B3 E3 E4 E3 E4 E3 E4 E3 E4 C3 C4 C3 C4 C3 C4 C3 C4 D3 D4 D3 D4 D3 D4 D3 D4 B2 B3 B2 B3 B2 B3 B2 B3 B2 B3 B2 B3 D#3 D#4 F#3 F#4' } },
        { inst: 'bass', p: {
          A: 'E2 . E2 E2 . E2 E2 . E2 . E2 E2 . E2 G2 . D2 . D2 D2 . D2 D2 . B1 . B1 B1 . B1 D2 . E2 . E2 E2 . E2 E2 . E2 . E2 E2 . E2 G2 . G2 . G2 . F#2 . F#2 . B1 . B1 B1 . B1 D#2 .',
          B: 'C2 . C2 C2 . C2 C2 . D2 . D2 D2 . D2 D2 . B1 . B1 B1 . B1 B1 . E2 . E2 E2 . E2 E2 . C2 . C2 C2 . C2 C2 . D2 . D2 D2 . D2 D2 . B1 . B1 B1 . B1 B1 . B1 . B1 . D#2 . F#2 .' } },
        { inst: 'drums', p: { A: 'k . h k s . h k k . h k s . h s '.repeat(4), B: 'k . h k s . h k k . h k s . h s '.repeat(3) + 'k k s k s s k s s s s s s s s s' } },
      ],
    },
    map: {
      bpm: 116, order: 'AB',
      ch: [
        { inst: 'lead2', p: {
          A: 'G4 - B4 - D5 - - - B4 - D5 - G5 - - - F#5 - - - E5 - - - D5 - - - - - - - E5 - - - C5 - - - A4 - - - C5 - - - B4 - - - G4 - - - A4 - - - - - - -',
          B: 'G4 - B4 - D5 - - - B4 - D5 - G5 - - - A5 - - - G5 - - - E5 - - - - - - - C5 - E5 - G5 - - - F#5 - - - E5 - D5 - - - E5 - F#5 - G5 - - - - - . . . .' } },
        { inst: 'pluck', p: {
          A: 'G3 D4 G4 D4 G3 D4 G4 D4 E3 B3 E4 B3 E3 B3 E4 B3 C3 G3 C4 G3 C3 G3 C4 G3 D3 A3 D4 A3 D3 A3 F#4 A3 C3 G3 C4 G3 C3 G3 C4 G3 G3 D4 G4 D4 G3 D4 G4 D4 A3 E4 A4 E4 A3 E4 A4 E4 D3 A3 D4 A3 D3 A3 F#4 A3',
          B: 'G3 D4 G4 D4 G3 D4 G4 D4 E3 B3 E4 B3 E3 B3 E4 B3 C3 G3 C4 G3 C3 G3 C4 G3 A3 E4 A4 E4 A3 E4 A4 E4 C3 G3 C4 G3 C3 G3 C4 G3 D3 A3 D4 A3 D3 A3 D4 A3 G3 D4 G4 D4 G3 D4 G4 D4 G3 D4 G4 D4 G3 D4 G4 D4' } },
        { inst: 'bass', p: {
          A: 'G2 - - - - - - - E2 - - - - - - - C2 - - - - - - - D2 - - - - - - - C2 - - - - - - - G2 - - - - - - - A2 - - - - - - - D2 - - - - - - -',
          B: 'G2 - - - - - - - E2 - - - - - - - C2 - - - - - - - A2 - - - - - - - C2 - - - - - - - D2 - - - - - - - G2 - - - - - - - G2 - - - - - - -' } },
        { inst: 'drums', vol: 0.55, p: { A: 'k . . . h . . . s . . . h . . . '.repeat(4), B: 'k . . . h . . . s . . . h . . . '.repeat(3) + 'k . . . h . k . s . . . s . s .' } },
      ],
    },
    clear: {
      bpm: 150, order: 'A', once: true, after: null,
      ch: [
        { inst: 'lead', p: { A: 'C5 . E5 . G5 . C6 - - - B5 . G5 . D6 - - - C6 - - - - - - - - - - - . . . .' } },
        { inst: 'lead2', p: { A: 'G4 . C5 . E5 . G5 - - - G5 . D5 . G5 - - - E5 - - - - - - - - - - - . . . .' } },
        { inst: 'bass', p: { A: 'C3 . C3 . C3 . E3 - - - G2 . G2 . G2 - - - C3 - - - - - - - - - - - . . . .' } },
        { inst: 'drums', p: { A: 'k . s . k . c . . . k . s . c . . . c . . . . . . . . . . . . . . .' } },
      ],
    },
    gameover: {
      bpm: 100, order: 'A', once: true,
      ch: [
        { inst: 'lead2', p: { A: 'E5 - - - D#5 - - - D5 - - - C#5 - - - C5 - - - - - - - G4 - - - C4 - - - - - - - . . . .' } },
        { inst: 'bass', p: { A: 'C3 - - - B2 - - - Bb2 - - - A2 - - - Ab2 - - - - - - - G2 - - - C2 - - - - - - - . . . .' } },
      ],
    },
    ending: {
      bpm: 120, order: 'AB',
      ch: [
        { inst: 'lead', p: {
          A: 'E5 - - - G5 - - - C6 - - - B5 - A5 - G5 - - - - - E5 - F5 - G5 - A5 - - - G5 - - - F5 - - - E5 - D5 - C5 - - - - - D5 - E5 - D5 - - - - - - - . .',
          B: 'E5 - - - G5 - - - C6 - - - D6 - E6 - D6 - - - C6 - - - A5 - - - G5 - - - F5 - - - A5 - - - G5 - - - B4 - - - C5 - - - - - - - - - - - . . . .' } },
        { inst: 'soft', p: {
          A: 'C4+E4 - - - - - - - E4+G4 - - - - - - - F4+A4 - - - - - - - E4+G4 - - - - - - - F4+A4 - - - - - - - E4+G4 - - - - - - - D4+F4 - - - - - - - D4+G4 - - - - - - -',
          B: 'C4+E4 - - - - - - - E4+G4 - - - - - - - F4+A4 - - - - - - - E4+G4 - - - - - - - F4+A4 - - - - - - - D4+G4 - - - - - - - C4+E4 - - - - - - - C4+E4 - - - - - - -' } },
        { inst: 'bass', p: {
          A: 'C2 . G2 . C3 . G2 . E2 . B2 . E3 . B2 . F2 . C3 . F3 . C3 . C2 . G2 . C3 . G2 . F2 . C3 . F3 . C3 . C2 . G2 . C3 . G2 . D2 . A2 . D3 . A2 . G2 . D3 . G3 . D3 .',
          B: 'C2 . G2 . C3 . G2 . E2 . B2 . E3 . B2 . F2 . C3 . F3 . C3 . C2 . G2 . C3 . G2 . F2 . C3 . F3 . C3 . G2 . D3 . G3 . D3 . C2 . G2 . C3 . G2 . C2 . G2 . C3 . G2 .' } },
        { inst: 'drums', vol: 0.6, p: { A: D4.repeat(1) + ' ' + [D4, D4, D4b].join(' '), B: [D4, D4, D4, D4b].join(' ') } },
      ],
    },
  };
  A.SONGS = SONGS;
  J.audio = A;
})();
