'use strict';
/* Audio: synthesized SFX + a tiny chiptune tracker. All music is original. */
(() => {
  const A = {};
  let ctx = null, master, musicBus, sfxBus, noiseBuf, waves = {}, echo, echoFb;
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
    const fb = ctx.createGain(); fb.gain.value = 0.32; echoFb = fb;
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
  A.sfxOut = () => sfxBus; // for modules with their own little synths (props), so they share the mix

  function osc(type, t, dur, f0, f1, vol, bus, opts = {}) {
    const o = ctx.createOscillator();
    if (waves[type]) o.setPeriodicWave(waves[type]); else o.type = ({ tri: 'triangle', saw: 'sawtooth', sq: 'square' })[type] || type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0 && opts.slideT) {
      o.frequency.setValueAtTime(f0, t + (opts.slideAt || 0));
      o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + (opts.slideAt || 0) + opts.slideT);
    } else if (f1 && f1 !== f0) {
      if (opts.linear) o.frequency.linearRampToValueAtTime(f1, t + dur);
      else o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    }
    const g = ctx.createGain();
    const a = opts.attack || 0.004;
    g.gain.value = 0; // silent until the envelope starts (the default 1 lets a sample slip through)
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + a);
    if (opts.sustain) {
      const dk = a + (opts.decay || 0.05);
      g.gain.linearRampToValueAtTime(vol * opts.sustain, t + Math.min(dk, Math.max(a + 0.004, dur - 0.025)));
      g.gain.linearRampToValueAtTime(vol * opts.sustain, t + Math.max(dur - 0.02, a + 0.006));
      g.gain.linearRampToValueAtTime(0.0001, t + dur + (opts.release || 0.03));
    } else {
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    }
    if (opts.detune) o.detune.value = opts.detune;
    if (opts.arp) { // chip arpeggio: cycle through the chord tones
      const st = opts.arpStep || 0.045;
      for (let k = 1, tt = t + st; tt < t + dur; k++, tt += st) o.frequency.setValueAtTime(opts.arp[k % opts.arp.length], tt);
    }
    if (opts.vib) {
      const l = ctx.createOscillator(); const lg = ctx.createGain();
      l.frequency.value = opts.vib; lg.gain.value = f0 * (opts.vibDepth || 0.012);
      l.connect(lg); lg.connect(o.frequency); l.start(t + (opts.vibDelay || 0.08)); l.stop(t + dur + 0.1);
    }
    if (opts.lp) {
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = opts.lpQ || 0.7;
      lp.frequency.setValueAtTime(opts.lp, t);
      if (opts.lp1) lp.frequency.exponentialRampToValueAtTime(opts.lp1, t + dur);
      o.connect(lp); lp.connect(g);
    } else o.connect(g);
    g.connect(bus || sfxBus);
    if (opts.send && A.echoIn) g.connect(opts.send === true ? A.echoIn : opts.send);
    o.start(t); o.stop(t + dur + (opts.release || 0.03) + 0.05);
    return o;
  }
  function noise(t, dur, vol, filterF, bus, type = 'bandpass', f1, att) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.setValueAtTime(filterF, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    f.Q.value = 0.8;
    const g = ctx.createGain(); g.gain.value = 0;
    if (att) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); } else g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  }

  // ---------------- SFX ----------------
  const SFX = {
    jump: (t) => { osc('p25', t, 0.16, 300, 720, 0.16); },
    jump2: (t) => { osc('p25', t, 0.16, 420, 980, 0.14); noise(t, 0.12, 0.12, 3000, null, 'highpass'); },
    land: (t) => { noise(t, 0.05, 0.1, 700, null, 'lowpass'); },
    click: (t) => { osc('p25', t, 0.025, 1800, 0, 0.1); noise(t, 0.02, 0.12, 4000, null, 'highpass'); },
    chain: (t) => { for (let i = 0; i < 4; i++) { noise(t + i * 0.05, 0.04, 0.14, 2600 + i * 300, null, 'bandpass'); osc('tri', t + i * 0.05, 0.03, 900 + (i % 2) * 260, 0, 0.06); } },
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
    tick: (t) => { osc('p12', t, 0.03, 2000, 0, 0.06); noise(t, 0.012, 0.05, 5000, null, 'highpass'); },
    score: (t) => { osc('p25', t, 0.03, freq('C7'), 0, 0.05); },
    vine: (t) => { for (let i = 0; i < 8; i++) osc('p25', t + i * 0.04, 0.05, 200 + i * 90, 0, 0.08); },
    thaw: (t) => { noise(t, 0.2, 0.12, 5000, null, 'highpass'); },
    magnet: (t) => { osc('sine', t, 0.5, 200, 600, 0.12, null, { vib: 30, vibDepth: 0.1 }); },
    giant: (t) => { ['C4', 'G4', 'C5', 'G5', 'C6'].forEach((x, i) => osc('saw', t + i * 0.08, 0.14, freq(x), 0, 0.1)); },
    step: (t) => { osc('tri', t, 0.12, 90, 40, 0.35); },
    slowmo: (t) => { osc('sine', t, 0.8, 900, 150, 0.15, null, { vib: 6, vibDepth: 0.05 }); },
    // ---- expansion ----
    zap: (t) => { osc('saw', t, 0.16, 2200, 180, 0.1, null, { vib: 70, vibDepth: 0.25, vibDelay: 0 }); osc('p12', t, 0.1, 3200, 900, 0.06); noise(t, 0.07, 0.12, 5000, null, 'highpass'); },
    boom: (t) => { noise(t, 0.05, 0.3, 3500, null, 'highpass'); osc('tri', t, 0.5, 170, 30, 0.55); osc('sine', t, 0.6, 90, 28, 0.4); noise(t, 0.6, 0.45, 1100, null, 'lowpass', 70); },
    swish: (t) => { noise(t, 0.13, 0.22, 900, null, 'bandpass', 5200, 0.03); osc('p12', t, 0.09, 700, 1900, 0.03); },
    splash: (t) => { noise(t, 0.36, 0.28, 1500, null, 'bandpass', 320); noise(t + 0.04, 0.3, 0.1, 6000, null, 'highpass'); osc('sine', t, 0.14, 520, 150, 0.16); osc('sine', t + 0.13, 0.07, 500, 1100, 0.07); osc('sine', t + 0.2, 0.06, 700, 1500, 0.05); },
    warp: (t) => { osc('sine', t, 0.55, 180, 1900, 0.14, null, { vib: 14, vibDepth: 0.06, vibDelay: 0, send: true }); osc('p12', t, 0.5, 2400, 300, 0.045, null, { vib: 22, vibDepth: 0.05, vibDelay: 0 }); ['C6', 'G5', 'E5', 'C5', 'G4'].forEach((x, i) => osc('p25', t + 0.1 + i * 0.07, 0.09, freq(x), 0, 0.05, null, { send: true })); },
    charge: (t) => { osc('saw', t, 0.62, 110, 990, 0.07, null, { lp: 500, lp1: 4500, vib: 24, vibDepth: 0.03, vibDelay: 0, sustain: 0.9, attack: 0.08 }); osc('p12', t + 0.1, 0.52, 440, 2600, 0.05, null, { linear: true }); noise(t, 0.6, 0.05, 500, null, 'bandpass', 5000, 0.3); },
    laser: (t) => { osc('p25', t, 0.15, 1900, 260, 0.11); osc('p12', t, 0.1, 2800, 600, 0.06); noise(t, 0.03, 0.08, 6000, null, 'highpass'); },
    bubble: (t) => { osc('sine', t, 0.09, 320, 900, 0.18); osc('sine', t + 0.08, 0.07, 520, 1400, 0.12); },
    clank: (t) => { [523, 831, 1243, 1976].forEach((f, i) => osc('p50', t, 0.16 - i * 0.02, f, f * 0.985, 0.07 - i * 0.012)); noise(t, 0.04, 0.2, 2600); osc('tri', t, 0.07, 180, 90, 0.2); },
    whoosh: (t) => { noise(t, 0.38, 0.26, 280, null, 'bandpass', 2600, 0.12); noise(t + 0.12, 0.3, 0.1, 3000, null, 'bandpass', 700, 0.08); },
    growl: (t) => { osc('saw', t, 0.5, 96, 62, 0.15, null, { lp: 700, vib: 31, vibDepth: 0.14, vibDelay: 0, sustain: 0.85, attack: 0.04 }); osc('saw', t, 0.5, 49, 33, 0.1, null, { lp: 500 }); noise(t, 0.45, 0.09, 320, null, 'lowpass', 140, 0.05); },
    laugh: (t) => { [660, 590, 620, 520, 550, 440].forEach((f, i) => osc('p50', t + i * 0.105, 0.085, f * 1.12, f * 0.82, 0.1, null, { lp: 2600 })); osc('p50', t + 0.63, 0.3, 392, 262, 0.1, null, { lp: 2400, vib: 11, vibDepth: 0.04, vibDelay: 0 }); },
    buzz: (t) => { osc('saw', t, 0.26, 150, 138, 0.08, null, { lp: 1500, vib: 47, vibDepth: 0.1, vibDelay: 0, sustain: 0.9 }); osc('p12', t, 0.26, 300, 276, 0.028, null, { sustain: 0.9 }); },
    chomp: (t) => { osc('p50', t, 0.07, 340, 90, 0.16); noise(t, 0.06, 0.25, 1700, null, 'lowpass', 300); osc('tri', t + 0.085, 0.09, 190, 60, 0.3); noise(t + 0.085, 0.07, 0.25, 900, null, 'lowpass', 200); },
    squeak: (t) => { osc('sine', t, 0.07, 1500, 2700, 0.13); osc('sine', t + 0.08, 0.1, 2300, 1700, 0.1); osc('p12', t, 0.06, 3000, 5200, 0.025); },
    gust: (t) => { noise(t, 0.8, 0.2, 420, null, 'bandpass', 1500, 0.3); noise(t + 0.2, 0.7, 0.07, 2600, null, 'bandpass', 900, 0.25); osc('sine', t + 0.1, 0.6, 620, 880, 0.02, null, { attack: 0.25, vib: 5, vibDepth: 0.05, vibDelay: 0 }); },
    thunder: (t) => { noise(t, 0.09, 0.4, 4200, null, 'highpass'); noise(t + 0.03, 1.5, 0.5, 520, null, 'lowpass', 45); osc('tri', t + 0.03, 1.1, 78, 30, 0.4); for (let i = 0; i < 4; i++) noise(t + 0.22 + i * 0.19, 0.22, 0.2 - i * 0.04, 260 - i * 30, null, 'lowpass'); },
    shatter: (t) => { noise(t, 0.3, 0.26, 5200, null, 'highpass'); noise(t, 0.08, 0.2, 2200); [3520, 5270, 4180, 6270, 2960, 4700, 3730].forEach((f, i) => osc('sine', t + 0.015 + i * 0.033, 0.16, f, f * 0.97, 0.07)); },
    magic: (t) => { ['E5', 'G5', 'B5', 'D6', 'E6', 'G6', 'B6', 'E7'].forEach((x, i) => { osc('sine', t + i * 0.052, 0.34, freq(x), 0, 0.1, null, { send: true }); osc('p12', t + i * 0.052, 0.07, freq(x) * 2, 0, 0.025); }); noise(t + 0.2, 0.5, 0.035, 9000, null, 'highpass', 0, 0.2); },
    roar2: (t) => { osc('saw', t, 1.05, 190, 52, 0.12, null, { lp: 1500, lp1: 380, vib: 13, vibDepth: 0.1, vibDelay: 0, sustain: 0.9, attack: 0.05 }); osc('saw', t, 1.05, 96, 27, 0.13, null, { lp: 800, sustain: 0.9, attack: 0.05 }); osc('p50', t + 0.04, 0.5, 380, 110, 0.035, null, { vib: 19, vibDepth: 0.12, vibDelay: 0 }); noise(t, 1.0, 0.2, 700, null, 'lowpass', 110, 0.06); },
    reel: (t) => { for (let i = 0; i < 7; i++) { osc('p12', t + i * 0.034, 0.022, 1500 + (i % 2) * 420, 0, 0.07); noise(t + i * 0.034, 0.012, 0.05, 4200); } },
    win: (t) => { ['C5', 'E5', 'G5'].forEach((x, i) => osc('p25', t + i * 0.085, 0.09, freq(x), 0, 0.12)); [['C6', 0.13], ['G5', 0.08], ['E5', 0.08]].forEach(([x, v]) => osc('p25', t + 0.255, 0.5, freq(x), 0, v, null, { sustain: 0.7, vib: 6, vibDepth: 0.008, send: true })); osc('tri', t + 0.255, 0.5, freq('C3'), 0, 0.3, null, { sustain: 0.8 }); noise(t + 0.255, 0.4, 0.06, 7000, null, 'highpass'); },
    lose: (t) => { [['Bb4', 0.22], ['A4', 0.22], ['Ab4', 0.22], ['G4', 0.62]].forEach(([x, d], i) => osc('saw', t + i * 0.25, d, freq(x) * 1.03, freq(x) * (i === 3 ? 0.9 : 0.985), 0.12, null, { lp: 1300, lp1: i === 3 ? 500 : 1000, sustain: 0.85, attack: 0.03, vib: i === 3 ? 5.5 : 0, vibDepth: 0.03, vibDelay: 0.1 })); },
    cheer: (t) => { noise(t, 1.3, 0.22, 1300, null, 'bandpass', 2100, 0.3); noise(t, 1.3, 0.1, 3600, null, 'bandpass', 2800, 0.35); [880, 1100, 990, 1320].forEach((f, i) => osc('sine', t + 0.12 + i * 0.17, 0.3, f, f * 1.5, 0.035, null, { attack: 0.06, vib: 9, vibDepth: 0.03, vibDelay: 0 })); for (let i = 0; i < 9; i++) noise(t + 0.25 + i * 0.105 + (i % 3) * 0.02, 0.035, 0.09, 1400 + (i % 4) * 250); },
    sparkle: (t) => { [2637, 3951, 3322, 4699, 3136].forEach((f, i) => osc('sine', t + i * 0.035, 0.14, f, f * 1.02, 0.05)); noise(t, 0.2, 0.03, 9000, null, 'highpass', 0, 0.02); },
    clap: (t) => { for (let i = 0; i < 3; i++) noise(t + i * 0.012, 0.03, 0.22, 1250); noise(t + 0.036, 0.13, 0.26, 1500); },
  };
  // four pitched drums (memory game) and an eight-note scale (note blocks)
  // (C3 E3 G3 C4: a major arpeggio, so a sequence is easy to hum back; the 2nd harmonic
  //  keeps them audible on phone speakers)
  [131, 165, 196, 262].forEach((f, i) => {
    const g = [1.45, 1.25, 1.1, 0.95][i]; // equal loudness: low drums need more energy
    SFX['drum' + (i + 1)] = (t) => {
      osc('sine', t, 0.34, f * 1.6, f, 0.42 * g, null, { slideT: 0.04 });
      osc('triangle', t, 0.22, f * 2.4, f * 2, 0.14 * g, null, { slideT: 0.03 });
      noise(t, 0.04, 0.15, 700 + i * 450);
    };
  });
  ['C5', 'D5', 'E5', 'F5', 'G5', 'A5', 'B5', 'C6'].forEach((n, i) => {
    SFX['note' + (i + 1)] = (t) => { const f = freq(n); osc('sine', t, 0.45, f, 0, 0.22); osc('triangle', t, 0.09, f * 4, 0, 0.05); osc('p25', t, 0.16, f, 0, 0.05); };
  });
  A.SFX = SFX;
  let lastPlay = {};
  const HAPTIC = { stomp: 12, hurt: 40, thud: 22, pound: 22, die: 60, bosshit: 30, boom: 35, thunder: 30, roar2: 25 };
  A.play = (name, opts = {}) => {
    if (HAPTIC[name] && J.haptic) J.haptic(HAPTIC[name]);
    if (!A.ready || !J.save.opts.sfx || !SFX[name]) return;
    const now = ctx.currentTime;
    if (!opts.force && lastPlay[name] && now - lastPlay[name] < 0.035) return; // avoid stacking
    lastPlay[name] = now;
    SFX[name](now + 0.005);
  };

  // ---------------- music ----------------
  /* Token stream, one token per 16th-note step:
       note "C5" · chord "C5+E5" (all at once) · chip arpeggio "C5~E5~G5" (one voice cycling fast)
       glide "C5>E5" (scoops from the first pitch into the second) · hold "-" · rest "."
       a trailing "!" accents a note or drum hit, a trailing "?" ghosts it
     drums: k kick, s snare, h hat, o open hat, c crash, t tom, T floor tom, K timpani boom,
            S big snare, r rim click, x clap, m shaker, b cowbell, w woodblock, g tambourine
     Song: { bpm, order, intro (patterns played once before the loop), swing (0..0.33),
             echo: { steps | time, fb }, once, after, ch: [...] }
     Channel: { inst, p: { A: '...' }, vol, oct, gate, send (true or 0..1), pan (-1..1), detune (cents),
             order (overrides the song's) }.  A pattern a channel leaves out is silent. */
  const parse = (str) => str.trim().split(/\s+/).filter(Boolean);
  const INST = {
    lead: { wave: 'p25', vol: 0.11, attack: 0.006, sustain: 0.7, decay: 0.08, vib: 5.5, vibDepth: 0.008 },
    lead2: { wave: 'p50', vol: 0.085, attack: 0.006, sustain: 0.6, decay: 0.1, vib: 5, vibDepth: 0.007 },
    soft: { wave: 'p12', vol: 0.06, attack: 0.01, sustain: 0.5, decay: 0.1 },
    pluck: { wave: 'p25', vol: 0.06, attack: 0.002, sustain: 0.0, decay: 0.12 },
    bass: { wave: 'triangle', vol: 0.32, attack: 0.004, sustain: 0.85, decay: 0.05 },
    sbass: { wave: 'p50', vol: 0.05, attack: 0.004, sustain: 0.7, decay: 0.05 },
    bell: { wave: 'sine', vol: 0.09, attack: 0.002, sustain: 0.0, decay: 0.4 },
    // ---- expansion voices ----
    // struck / plucked (no sustain: they ring for up to decay x 3)
    marimba: { wave: 'sine', vol: 0.19, attack: 0.002, decay: 0.1, add: [{ wave: 'triangle', mul: 4, vol: 0.05, len: 0.045 }] },
    kalimba: { wave: 'triangle', vol: 0.12, attack: 0.002, decay: 0.16, add: [{ wave: 'sine', mul: 3, vol: 0.03, len: 0.07 }] },
    harp: { wave: 'triangle', vol: 0.15, attack: 0.003, decay: 0.24 },
    glass: { wave: 'sine', vol: 0.085, attack: 0.003, decay: 0.5, add: [{ wave: 'sine', mul: 2.005, vol: 0.028, len: 0.9 }] },
    musicbox: { wave: 'sine', vol: 0.1, attack: 0.002, decay: 0.3, add: [{ wave: 'sine', mul: 4.02, vol: 0.02, len: 0.25 }] },
    chip: { wave: 'p12', vol: 0.07, attack: 0.002, sustain: 0.6, decay: 0.05, release: 0.02 },
    // sustained
    hero: { wave: 'saw', vol: 0.085, attack: 0.008, sustain: 0.72, decay: 0.09, lp: 3400, vib: 5.8, vibDepth: 0.008 },
    brass: { wave: 'saw', vol: 0.08, attack: 0.03, sustain: 0.78, decay: 0.1, lp: 1900, vib: 5.2, vibDepth: 0.006 },
    strings: { wave: 'saw', vol: 0.04, attack: 0.08, sustain: 0.9, decay: 0.1, release: 0.14, lp: 1500, add: [{ wave: 'saw', mul: 1.007, vol: 0.035, lp: 1500 }] },
    pad: { wave: 'triangle', vol: 0.1, attack: 0.1, sustain: 0.9, decay: 0.1, release: 0.18 },
    organ: { wave: 'p50', vol: 0.042, attack: 0.012, sustain: 0.92, decay: 0.04, add: [{ wave: 'sine', mul: 2, vol: 0.03 }, { wave: 'sine', mul: 0.5, vol: 0.05 }] },
    accordion: { wave: 'p25', vol: 0.06, attack: 0.022, sustain: 0.88, decay: 0.06, add: [{ wave: 'p25', mul: 1.009, vol: 0.042 }] },
    whistle: { wave: 'sine', vol: 0.085, attack: 0.02, sustain: 0.85, decay: 0.08, vib: 6, vibDepth: 0.011 },
    theremin: { wave: 'sine', vol: 0.078, attack: 0.05, sustain: 0.9, decay: 0.1, release: 0.1, vib: 6.4, vibDepth: 0.018, glide: 0.11 },
    pbass: { wave: 'p25', vol: 0.085, attack: 0.003, sustain: 0.62, decay: 0.07, lp: 1300, add: [{ wave: 'triangle', mul: 1, vol: 0.2 }] },
    fuzz: { wave: 'saw', vol: 0.1, attack: 0.004, sustain: 0.7, decay: 0.08, lp: 820, add: [{ wave: 'triangle', mul: 1, vol: 0.16 }] },
  };
  A.INST = INST;
  const NOTE_RE = /^[A-G][#b]?-?\d$/;
  const DRUM_RE = /^[kshoctTKSrxmbwg]$/;
  /* Turns one token into an event (or null for hold/rest, undefined if malformed).
     Shared with tools/songcheck.js so the checker and the player always agree. */
  A.parseTok = (tok, isDrum) => {
    if (tok === '-' || tok === '.') return null;
    let acc = 1, body = tok;
    const last = tok[tok.length - 1];
    if (last === '!') { acc = 1.3; body = tok.slice(0, -1); } else if (last === '?') { acc = 0.5; body = tok.slice(0, -1); }
    if (isDrum) return DRUM_RE.test(body) ? { drum: body, acc } : undefined;
    const kind = body.includes('~') ? 'arp' : body.includes('>') ? 'slide' : 'chord';
    const names = body.split(kind === 'arp' ? '~' : kind === 'slide' ? '>' : '+');
    if (!names.every((n) => NOTE_RE.test(n)) || (kind === 'slide' && names.length !== 2)) return undefined;
    return { kind, f: names.map(freq), acc };
  };
  function playNote(inst, f, t, dur, send, x) {
    const I = INST[inst] || INST.lead;
    x = x || {};
    const bus = x.bus || musicBus, vol = I.vol * (x.vol || 1);
    if (inst === 'bass' && J.isTouch && f < 130) { // an octave-up square so it is audible on phone speakers
      playNote('sbass', f * 2, t, dur, send, x.from || x.arp ? { ...x, from: x.from && x.from * 2, arp: x.arp && x.arp.map((v) => v * 2) } : x);
    }
    const o = { attack: I.attack, sustain: I.sustain || undefined, decay: I.decay, release: I.release || 0.04, send, detune: x.detune, lp: I.lp };
    if (x.arp) { o.arp = x.arp; o.arpStep = x.arpStep; }
    let f0 = f, f1 = 0;
    if (x.from) { f0 = x.from; f1 = f; o.slideT = Math.min(I.glide || 0.07, dur * 0.5); }
    if (I.vib && dur > 0.18) { o.vib = I.vib; o.vibDepth = I.vibDepth; o.vibDelay = 0.12; }
    const len = I.sustain ? dur : Math.max(0.05, Math.min(dur, I.decay * 3));
    osc(I.wave, t, len, f0, f1, vol, bus, o);
    if (I.add) {
      for (const p of I.add) {
        const po = { attack: I.attack, send, detune: x.detune, lp: p.lp };
        if (I.sustain) { po.sustain = I.sustain; po.decay = I.decay; po.release = o.release; }
        if (x.arp) { po.arp = x.arp.map((v) => v * p.mul); po.arpStep = x.arpStep; }
        osc(p.wave, t, I.sustain ? dur : Math.min(len, p.len || len), f0 * p.mul, f1 * p.mul, p.vol * (x.vol || 1), bus, po);
      }
    }
  }
  function drum(tok, t, vol = 1, bus) {
    bus = bus || musicBus;
    if (tok === 'k') { osc('sine', t, 0.14, 150, 45, 0.45 * vol, bus); }
    else if (tok === 's') { noise(t, 0.14, 0.22 * vol, 1800, bus); osc('tri', t, 0.06, 240, 120, 0.12 * vol, bus); }
    else if (tok === 'h') { noise(t, 0.035, 0.07 * vol, 8000, bus, 'highpass'); }
    else if (tok === 'o') { noise(t, 0.14, 0.07 * vol, 7000, bus, 'highpass'); }
    else if (tok === 'c') { noise(t, 0.6, 0.12 * vol, 6000, bus, 'highpass'); }
    else if (tok === 't') { osc('sine', t, 0.16, 220, 90, 0.3 * vol, bus); }
    else if (tok === 'T') { osc('sine', t, 0.22, 140, 55, 0.38 * vol, bus); }
    else if (tok === 'K') { osc('sine', t, 0.42, 120, 42, 0.5 * vol, bus); osc('tri', t, 0.3, 82, 60, 0.18 * vol, bus); noise(t, 0.12, 0.1 * vol, 300, bus, 'lowpass'); }
    else if (tok === 'S') { noise(t, 0.2, 0.3 * vol, 1500, bus); noise(t, 0.09, 0.12 * vol, 5000, bus, 'highpass'); osc('tri', t, 0.08, 260, 130, 0.16 * vol, bus); }
    else if (tok === 'r') { osc('tri', t, 0.03, 1700, 900, 0.14 * vol, bus); noise(t, 0.02, 0.08 * vol, 3500, bus); }
    else if (tok === 'x') { for (let i = 0; i < 3; i++) noise(t + i * 0.011, 0.03, 0.16 * vol, 1300, bus); noise(t + 0.033, 0.11, 0.18 * vol, 1500, bus); }
    else if (tok === 'm') { noise(t, 0.05, 0.045 * vol, 6500, bus, 'highpass'); }
    else if (tok === 'b') { osc('p50', t, 0.11, 800, 0, 0.07 * vol, bus); osc('p50', t, 0.11, 540, 0, 0.07 * vol, bus); }
    else if (tok === 'w') { osc('sine', t, 0.05, 1050, 900, 0.22 * vol, bus); }
    else if (tok === 'g') { noise(t, 0.1, 0.13 * vol, 7500, bus, 'highpass'); noise(t + 0.028, 0.07, 0.08 * vol, 9500, bus, 'highpass'); }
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
    const intro = song.intro || '';
    // a channel that skips a pattern rests for as long as that pattern lasts elsewhere
    const patLen = {};
    for (const c of song.ch) for (const k in c.p) patLen[k] = Math.max(patLen[k] || 0, parse(c.p[k]).length);
    const rest = (k) => Array(patLen[k] || 0).fill('.');
    const expand = (c, order) => { const seq = []; order.split('').forEach((k) => seq.push(...(c.p[k] ? parse(c.p[k]) : rest(k)))); return seq; };
    const stepBase = 60 / song.bpm / 4, nodes = [];
    const chans = song.ch.map((c) => {
      const head = expand(c, intro), seq = head.concat(expand(c, c.order || song.order));
      const isDrum = c.inst === 'drums';
      const ch = { ...c, isDrum, seq, ev: seq.map((tk) => A.parseTok(tk, isDrum) || null), bus: musicBus, sendTo: c.send ? true : undefined };
      if (c.pan && ctx.createStereoPanner) { const pn = ctx.createStereoPanner(); pn.pan.value = c.pan; pn.connect(musicBus); ch.bus = pn; nodes.push(pn); }
      if (typeof c.send === 'number' && A.echoIn) { const sg = ctx.createGain(); sg.gain.value = c.send; sg.connect(A.echoIn); ch.sendTo = sg; nodes.push(sg); }
      return ch;
    });
    const len = Math.max(...chans.map((c) => c.seq.length));
    const loop = Math.min(len - 1, Math.max(0, ...song.ch.map((c) => expand(c, intro).length)));
    if (echo) {
      const e = song.echo || {};
      echo.delayTime.setValueAtTime(Math.min(0.95, e.steps ? e.steps * stepBase : e.time || 0.32), ctx.currentTime);
      echoFb.gain.setValueAtTime(e.fb == null ? 0.32 : e.fb, ctx.currentTime);
    }
    current = { song, chans, len, loop, nodes, step: 0, next: ctx.currentTime + 0.08, rate: 1, once: !!song.once };
    timer = setInterval(tick, 25);
    tick();
  };
  A.setRate = (r) => { if (current) current.rate = r; };
  A.stopSong = () => {
    if (timer) clearInterval(timer);
    // per-song pan/send nodes: let the last notes ring out, then detach them
    if (current && current.nodes.length) { const ns = current.nodes; setTimeout(() => ns.forEach((n) => n.disconnect()), 2500); }
    timer = null; current = null; A.songName = null; pendingSong = null;
  };
  /* Musical position of the playing song (for beat-synced visuals), or null. */
  A.songPos = () => (current ? { step: current.step, beat: Math.floor(current.step / 4), bpm: current.song.bpm * current.rate } : null);
  function tick() {
    if (!current) return;
    const c = current;
    const stepDur = 60 / (c.song.bpm * c.rate) / 4;
    const span = c.len - c.loop;
    // after the tab was throttled or the context suspended, skip ahead instead of
    // firing every missed note at once
    if (c.next < ctx.currentTime - 0.05) c.next = ctx.currentTime + 0.02;
    while (c.next < ctx.currentTime + 0.12) {
      if (c.once && c.step >= c.len) { A.stopSong(); if (c.song.after) A.playSong(c.song.after); return; }
      const i = c.step < c.len ? c.step : c.loop + (c.step - c.loop) % span;
      const t = c.next + (c.song.swing && (i & 1) ? c.song.swing * stepDur : 0);
      for (const ch of c.chans) {
        const n0 = ch.seq.length, e = ch.ev[i % n0];
        if (!e) continue;
        if (ch.isDrum) { drum(e.drum, t, (ch.vol || 1) * e.acc, ch.bus); continue; }
        // duration: count following holds (wrapping to the loop point, not the intro)
        let n = 1, j = i;
        for (;;) { j = j + 1 < c.len ? j + 1 : (c.once ? -1 : c.loop); if (j < 0 || ch.seq[j % n0] !== '-' || n >= 256) break; n++; }
        const dur = n * stepDur * (ch.gate || 0.92);
        const mul = ch.oct ? Math.pow(2, ch.oct) : 1;
        const x = { bus: ch.bus === musicBus ? null : ch.bus, vol: (ch.vol || 1) * e.acc, detune: ch.detune };
        if (x.vol === 1 && !x.bus && !x.detune && e.kind === 'chord') { for (const f of e.f) if (f) playNote(ch.inst, f * mul, t, dur, ch.sendTo); continue; }
        if (e.kind === 'arp') { x.arp = e.f.map((f) => f * mul); x.arpStep = Math.max(0.03, stepDur / 2.5); playNote(ch.inst, x.arp[0], t, dur, ch.sendTo, x); }
        else if (e.kind === 'slide') { x.from = e.f[0] * mul; playNote(ch.inst, e.f[1] * mul, t, dur, ch.sendTo, x); }
        else for (const f of e.f) if (f) playNote(ch.inst, f * mul, t, dur, ch.sendTo, x);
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
