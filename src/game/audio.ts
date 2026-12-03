// @ts-nocheck
// Áudio via Web Audio API.
// Sons gravados (public/sfx/*.mp3) entram quando carregam; enquanto isso, ou se faltarem,
// os sons sintetizados abaixo continuam como reserva. Para trocar um som, substitua o MP3
// com o mesmo nome em public/sfx/.
const SFX_FILES = {
  canhao: 'canhao.mp3', // tiro do canhão principal
  metralhadora: 'metralhadora_loop.mp3', // rajada em loop enquanto atira
  morteiro: 'morteiro.mp3', // disparo do morteiro [C]
  missil: 'missil.mp3', // míssil guiado [R]
  foguetes: 'foguetes.mp3', // salva de foguetes [Q] (uma vez por salva)
  acelerando: 'acelerando.mp3', // tanque saindo do lugar
  motor: 'motor_loop.mp3', // motor em movimento (loop)
  esteira: 'esteira_loop.mp3', // esteiras (loop, mais forte nas curvas)
};
const LOOPS = { metralhadora: 0.06, motor: 0.35, esteira: 0.18 }; // segundos de emenda suave do loop
class SoundFX {
  ctx = null; master = null; muted = false; engine = null; last = {}; engineOn = true;
  noiseBuf = null; brownBuf = null;
  buf = {}; loops = {}; mgOn = false; mgLast = 0; moving = false; accelT = 0;

  init() {
    try { const saved = localStorage.getItem('muted'); if (saved !== null) this.muted = saved === '1'; } catch {}
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC();
    // Volumes separados: efeitos (master) · música · vozes → saída geral (mudo) → compressor
    this.vol = this.loadVol();
    this.out = c.createGain(); this.out.gain.value = this.muted ? 0 : 1;
    this.master = c.createGain(); this.master.gain.value = this.vol.sfx * 0.9;
    this.voiceBus = c.createGain(); this.voiceBus.gain.value = this.vol.voice * 1.1;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 5; comp.attack.value = 0.003; comp.release.value = 0.25;
    this.master.connect(this.out); this.voiceBus.connect(this.out); this.out.connect(comp); comp.connect(c.destination);
    const len = c.sampleRate * 2;
    const wb = c.createBuffer(1, len, c.sampleRate), wd = wb.getChannelData(0);
    for (let i = 0; i < len; i++) wd[i] = Math.random() * 2 - 1;
    const bb = c.createBuffer(1, len, c.sampleRate), bd = bb.getChannelData(0); let l = 0;
    for (let i = 0; i < len; i++) { l = (l + 0.02 * (Math.random() * 2 - 1)) / 1.02; bd[i] = l * 3.5; }
    this.noiseBuf = wb; this.brownBuf = bb;
    this.startEngine(); this.startAmbience(); this.loadSamples();
  }

  // ---------- sons gravados
  // quantos sons gravados já terminaram de carregar (ok ou falha → fica o sintetizado)
  sfxStatus() { return { ok: this.sfxOk || 0, fail: this.sfxFail || 0, total: Object.keys(SFX_FILES).length }; }
  loadSamples() {
    if (this.sfxStarted) return; this.sfxStarted = true;
    const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
    for (const [k, f] of Object.entries(SFX_FILES)) {
      fetch(base + 'sfx/' + f).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(r.status)))
        .then((ab) => new Promise((ok, no) => this.ctx.decodeAudioData(ab, ok, no)))
        .then((b) => { this.buf[k] = LOOPS[k] ? this.seamless(b, LOOPS[k]) : b; if (LOOPS[k] && k !== 'metralhadora') this.startLoop(k); this.sfxOk = (this.sfxOk || 0) + 1; })
        .catch(() => { this.sfxFail = (this.sfxFail || 0) + 1; /* fica o som sintetizado */ });
    }
  }
  // Gera um loop sem emenda: corta as bordas (folga do MP3) e funde o fim no começo
  seamless(b, fade) {
    const c = this.ctx, sr = b.sampleRate, cut = Math.round(0.03 * sr), F = Math.round(fade * sr);
    const L = b.length - 2 * cut - F; if (L <= F * 2) return b;
    const out = c.createBuffer(1, L, sr), o = out.getChannelData(0), d = b.getChannelData(0);
    for (let i = 0; i < L; i++) {
      const v = d[i + cut];
      if (i < F) { const k = i / F; o[i] = v * Math.sqrt(k) + d[i + cut + L] * Math.sqrt(1 - k); } else o[i] = v;
    }
    return out;
  }
  play(k, vol = 1, rate = 1) {
    if (!this.ok || !this.buf[k]) return false;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = this.buf[k]; s.playbackRate.value = rate; g.gain.value = vol; s.connect(g); g.connect(this.master); s.start();
    return true;
  }
  startLoop(k) {
    if (this.loops[k] || !this.buf[k]) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain();
    s.buffer = this.buf[k]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(this.master); s.start(0, Math.random() * this.buf[k].duration);
    this.loops[k] = { s, g };
  }
  loopVol(k, vol, tc = 0.12, rate = null) {
    const L = this.loops[k]; if (!L) return;
    const t = this.ctx.currentTime; L.g.gain.setTargetAtTime(vol, t, tc); if (rate) L.s.playbackRate.setTargetAtTime(rate, t, 0.3);
  }
  get ok() { return !!this.ctx && this.ctx.state === 'running' && !this.muted; }
  toggle() {
    this.muted = !this.muted; try { localStorage.setItem('muted', this.muted ? '1' : '0'); } catch {}
    if (this.out) this.out.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, 0.05);
    return this.muted;
  }
  setMuted(m) { if (this.muted !== m) this.toggle(); return this.muted; }
  // ---------- volumes (0 a 1), guardados no aparelho
  loadVol() { const d = { sfx: 0.8, music: 0.6, voice: 1 }; try { return { ...d, ...JSON.parse(localStorage.getItem('vol') || '{}') }; } catch { return d; } }
  getVol() { return this.vol || this.loadVol(); }
  setVol(kind, v) {
    this.vol = { ...this.getVol(), [kind]: Math.max(0, Math.min(1, v)) }; try { localStorage.setItem('vol', JSON.stringify(this.vol)); } catch { /* */ }
    if (!this.ctx) return this.vol; const t = this.ctx.currentTime;
    if (kind === 'sfx') this.master.gain.setTargetAtTime(this.vol.sfx * 0.9, t, 0.05);
    if (kind === 'voice') this.voiceBus.gain.setTargetAtTime(this.vol.voice * 1.1, t, 0.05);
    if (kind === 'music' && this.mus) this.mus.bus.gain.setTargetAtTime(this.mus.on ? this.vol.music : 0, t, 0.05);
    return this.vol;
  }
  setPaused(p) { if (!this.ctx) return; p ? this.ctx.suspend() : this.ctx.resume(); }
  setEngineActive(on) { this.engineOn = on; if (this.engine) this.engine.out.gain.setTargetAtTime(on ? 0.3 : 0, this.ctx.currentTime, 0.3); if (!on && this.ctx) { this.loopVol('motor', 0, 0.3); this.loopVol('esteira', 0, 0.3); this.loopVol('metralhadora', 0, 0.05); this.mgOn = false; this.moving = false; } }
  throttle(k, ms) { const n = performance.now(); if (this.last[k] && n - this.last[k] < ms) return false; this.last[k] = n; return true; }
  src(brown = false) { const s = this.ctx.createBufferSource(); s.buffer = brown ? this.brownBuf : this.noiseBuf; s.loop = true; return s; }
  env(g, t, a, peak, dec) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec); }

  burst({ brown = false, type = 'lowpass', f = 1000, f2 = null, q = 0.7, vol = 0.5, a = 0.004, dec = 0.3, delay = 0 }) {
    const c = this.ctx, t = c.currentTime + delay, s = this.src(brown), fl = c.createBiquadFilter(), g = c.createGain();
    fl.type = type; fl.frequency.setValueAtTime(f, t); if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + dec); fl.Q.value = q;
    this.env(g, t, a, vol, dec); s.connect(fl); fl.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 1.5); s.stop(t + a + dec + 0.05);
  }
  tone({ type = 'sine', f = 100, f2 = null, vol = 0.3, a = 0.004, dec = 0.3, delay = 0, lp = 0 }) {
    const c = this.ctx, t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + dec);
    this.env(g, t, a, vol, dec);
    if (lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); fl.connect(g); } else o.connect(g);
    g.connect(this.master); o.start(t); o.stop(t + a + dec + 0.05);
  }

  // ---------- contínuos
  startEngine() {
    const c = this.ctx, out = c.createGain(); out.gain.value = 0.3; out.connect(this.master);
    const rum = this.src(true), rf = c.createBiquadFilter(); rf.type = 'lowpass'; rf.frequency.value = 130; const rg = c.createGain(); rg.gain.value = 0.9;
    rum.connect(rf); rf.connect(rg); rg.connect(out); rum.start();
    const osc = c.createOscillator(); osc.type = 'sawtooth'; osc.frequency.value = 32;
    const osc2 = c.createOscillator(); osc2.type = 'square'; osc2.frequency.value = 16.5;
    const of = c.createBiquadFilter(); of.type = 'lowpass'; of.frequency.value = 220; of.Q.value = 2;
    const og = c.createGain(); og.gain.value = 0.2; const og2 = c.createGain(); og2.gain.value = 0.1;
    osc.connect(og); osc2.connect(og2); og.connect(of); og2.connect(of); of.connect(out); osc.start(); osc2.start();
    // chacoalhar das esteiras
    const tn = this.src(), tf = c.createBiquadFilter(); tf.type = 'bandpass'; tf.frequency.value = 1300; tf.Q.value = 1.4;
    const tg = c.createGain(); tg.gain.value = 0; const lfo = c.createOscillator(); lfo.type = 'square'; lfo.frequency.value = 5;
    const lg = c.createGain(); lg.gain.value = 0; lfo.connect(lg); lg.connect(tg.gain);
    tn.connect(tf); tf.connect(tg); tg.connect(out); tn.start(); lfo.start();
    this.engine = { out, rf, osc, osc2, of, tg, lfo, lg };
  }
  engineUpdate(speed, turn = 0) {
    if (!this.ctx) return;
    // metralhadora: o loop para pouco depois do último disparo
    if (this.mgOn && performance.now() - this.mgLast > 140) { this.mgOn = false; this.loopVol('metralhadora', 0, 0.03); }
    if (!this.engine || !this.engineOn || !this.throttle('eng', 90)) return;
    const e = this.engine, t = this.ctx.currentTime, k = Math.min(1.2, Math.abs(speed) / 168 + Math.abs(turn) * 0.3);
    const rec = !!this.loops.motor;
    // sons gravados: motor e esteira acompanham a velocidade; "acelerando" toca ao sair do lugar
    if (rec) {
      const sp = Math.min(1, Math.abs(speed) / 150), tr = Math.min(1, Math.abs(turn) * 0.8);
      if (!this.moving && Math.abs(speed) > 10) { this.moving = true; if (this.ok && performance.now() - this.accelT > 2500) { this.accelT = performance.now(); this.play('acelerando', 0.55); } }
      else if (this.moving && Math.abs(speed) < 4 && Math.abs(turn) < 0.1) this.moving = false;
      this.loopVol('motor', this.ok ? 0.12 + 0.5 * sp : 0, 0.25, 0.85 + 0.3 * sp);
      this.loopVol('esteira', this.ok ? 0.45 * Math.max(sp, tr) : 0, 0.15, 0.85 + 0.25 * Math.max(sp, tr));
    }
    e.out.gain.setTargetAtTime(rec ? 0.12 + 0.05 * k : 0.26 + 0.2 * k, t, 0.25);
    e.osc.frequency.setTargetAtTime(30 + k * 26, t, 0.4); e.osc2.frequency.setTargetAtTime(15.5 + k * 13, t, 0.4);
    e.of.frequency.setTargetAtTime(190 + k * 420, t, 0.35); e.rf.frequency.setTargetAtTime(120 + k * 200, t, 0.35);
    e.tg.gain.setTargetAtTime(0.045 * k, t, 0.15); e.lg.gain.setTargetAtTime(0.05 * k, t, 0.15); e.lfo.frequency.setTargetAtTime(2.5 + k * 10, t, 0.25);
  }
  startAmbience() {
    const c = this.ctx, n = this.src(), f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 450; f.Q.value = 0.6;
    const g = c.createGain(); g.gain.value = 0.045; const lfo = c.createOscillator(); lfo.frequency.value = 0.09; const lg = c.createGain(); lg.gain.value = 260;
    lfo.connect(lg); lg.connect(f.frequency); const lfo2 = c.createOscillator(); lfo2.frequency.value = 0.13; const lg2 = c.createGain(); lg2.gain.value = 0.025; lfo2.connect(lg2); lg2.connect(g.gain);
    n.connect(f); f.connect(g); g.connect(this.master); n.start(); lfo.start(); lfo2.start();
  }

  // ---------- efeitos
  cannon() { if (!this.ok) return;
    if (this.play('canhao', 1, 0.97 + Math.random() * 0.06)) { this.tone({ f: 70, f2: 26, vol: 0.5, dec: 0.6 }); return; } // grave extra para peso
    this.burst({ brown: true, f: 1400, f2: 90, vol: 1.1, dec: 1.4 });
    this.tone({ f: 85, f2: 28, vol: 0.9, dec: 0.7 });
    this.burst({ type: 'highpass', f: 2500, vol: 0.45, dec: 0.09 });
    this.burst({ brown: true, f: 500, f2: 80, vol: 0.35, dec: 1.2, delay: 0.18 });
  }
  mg() { if (!this.ok) return;
    if (this.buf.metralhadora) { this.mgLast = performance.now(); if (!this.loops.metralhadora) this.startLoop('metralhadora'); if (!this.mgOn) { this.mgOn = true; this.loopVol('metralhadora', 0.8, 0.01); } return; }
    if (!this.throttle('mg', 55)) return;
    this.burst({ type: 'bandpass', f: 1700 + Math.random() * 400, q: 0.9, vol: 0.3, dec: 0.05 });
    this.tone({ type: 'square', f: 150, f2: 55, vol: 0.12, dec: 0.045, lp: 900 });
  }
  allyShot(v = 1) { if (!this.ok || !this.throttle('ally', 75)) return; this.burst({ type: 'bandpass', f: 2600, q: 1.2, vol: 0.09 * v, dec: 0.04 }); }
  explosion(size = 1, v = 1) { if (!this.ok || !this.throttle('exp', 40)) return;
    size = Math.min(1.8, Math.max(0.5, size)); const vol = v * (0.65 + size * 0.35);
    this.burst({ brown: true, f: 1300, f2: 70, vol: vol * 1.1, a: 0.006, dec: 1.2 + size * 0.6 });
    this.tone({ f: 60, f2: 22, vol: vol * 0.8, dec: 0.9 });
    this.burst({ f: 3500, f2: 300, vol: vol * 0.3, dec: 0.5 });
    this.burst({ type: 'bandpass', f: 900, q: 0.5, vol: vol * 0.12, a: 0.2, dec: 1.4, delay: 0.25 });
  }
  missile() { if (!this.ok) return;
    if (this.play('missil', 0.85)) return;
    this.burst({ type: 'bandpass', f: 700, f2: 3200, q: 2, vol: 0.4, a: 0.02, dec: 1.0 });
    this.tone({ type: 'sawtooth', f: 180, f2: 620, vol: 0.05, dec: 0.9, lp: 1500 });
  }
  mortar() { if (!this.ok) return;
    if (this.play('morteiro', 0.95)) return;
    this.tone({ f: 130, f2: 45, vol: 0.6, dec: 0.25 }); this.burst({ brown: true, f: 700, vol: 0.5, dec: 0.35 });
    this.tone({ f: 2300, f2: 650, vol: 0.07, a: 0.1, dec: 1.6, delay: 0.15 });
  }
  smoke() { if (!this.ok) return;
    for (let i = 0; i < 6; i++) this.burst({ type: 'bandpass', f: 1100, q: 1.5, vol: 0.3, dec: 0.1, delay: i * 0.07 });
    this.burst({ type: 'highpass', f: 2200, vol: 0.12, a: 0.15, dec: 1.8, delay: 0.3 });
  }
  mine() { if (!this.ok) return; this.tone({ type: 'square', f: 880, vol: 0.1, dec: 0.07, lp: 3000 }); this.tone({ type: 'square', f: 1180, vol: 0.1, dec: 0.07, delay: 0.12, lp: 3000 }); this.burst({ brown: true, f: 400, vol: 0.25, dec: 0.2 }); }
  tree(v = 1) { if (!this.ok) return;
    this.burst({ type: 'bandpass', f: 2400, f2: 500, q: 3, vol: 0.5 * v, dec: 0.25 });
    this.tone({ type: 'sawtooth', f: 120, f2: 70, vol: 0.06 * v, a: 0.05, dec: 0.6, lp: 600 });
    this.burst({ type: 'highpass', f: 3500, vol: 0.1 * v, a: 0.1, dec: 0.8, delay: 0.2 });
    this.burst({ brown: true, f: 320, vol: 0.7 * v, dec: 0.45, delay: 0.95 });
  }
  treeCrack(v = 1) { if (!this.ok || !this.throttle('crack', 120)) return;
    this.burst({ type: 'bandpass', f: 2600, f2: 600, q: 3, vol: 0.5 * v, dec: 0.22 });
    this.burst({ type: 'bandpass', f: 1800, f2: 400, q: 4, vol: 0.3 * v, dec: 0.18, delay: 0.09 });
    this.tone({ type: 'sawtooth', f: 130, f2: 70, vol: 0.06 * v, a: 0.08, dec: 1.0, lp: 600, delay: 0.1 });
    this.burst({ type: 'highpass', f: 3500, vol: 0.08 * v, a: 0.3, dec: 1.0, delay: 0.2 });
  }
  treeThud(v = 1) { if (!this.ok || !this.throttle('thud', 90)) return;
    this.burst({ brown: true, f: 340, vol: 0.75 * v, dec: 0.5 }); this.tone({ f: 70, f2: 40, vol: 0.35 * v, dec: 0.35 });
    this.burst({ type: 'highpass', f: 3000, vol: 0.12 * v, a: 0.05, dec: 0.7 });
  }
  woodHit() { if (!this.ok || !this.throttle('wood', 70)) return; this.burst({ type: 'bandpass', f: 900, q: 3, vol: 0.14, dec: 0.06 }); }
  pickup() { if (!this.ok) return; [660, 880, 1175].forEach((f, i) => this.tone({ type: 'square', f, vol: 0.07, dec: 0.12, delay: i * 0.07, lp: 3500 })); this.burst({ type: 'bandpass', f: 1200, vol: 0.15, dec: 0.15 }); }
  rocket() { if (!this.ok) return;
    if (this.buf.foguetes) { if (this.throttle('salvo', 1200)) this.play('foguetes', 0.8); this.burst({ brown: true, f: 500, vol: 0.12, dec: 0.15 }); return; } // gravado 1x por salva + estalo de cada foguete
    this.burst({ type: 'bandpass', f: 600, f2: 2600, q: 1.5, vol: 0.28, a: 0.01, dec: 0.55 }); this.burst({ brown: true, f: 500, vol: 0.25, dec: 0.2 }); }
  crush() { if (!this.ok || !this.throttle('crush', 120)) return; this.burst({ brown: true, f: 600, vol: 0.45, dec: 0.3 }); this.burst({ type: 'bandpass', f: 1500, vol: 0.12, dec: 0.15 }); }
  hit() { if (!this.ok || !this.throttle('hit', 160)) return;
    this.tone({ type: 'triangle', f: 440, f2: 300, vol: 0.18, dec: 0.3 }); this.tone({ type: 'square', f: 1250, vol: 0.04, dec: 0.12, lp: 4000 });
    this.burst({ type: 'bandpass', f: 3000, vol: 0.15, dec: 0.08 });
  }
  splat(v = 1) { if (!this.ok || !this.throttle('splat', 60)) return; this.burst({ f: 1000, f2: 180, vol: 0.28 * v, dec: 0.2 }); }
  spit(v = 1) { if (!this.ok || !this.throttle('spit', 150)) return; this.burst({ type: 'bandpass', f: 650, f2: 1400, q: 4, vol: 0.18 * v, dec: 0.22 }); }
  // Voz de zumbi: onda áspera passando por dois filtros de "vogal" (formantes), com o tom tremendo.
  // walker = gemido grave, runner = guincho, brute = urro muito grave, spitter = gorgolejo
  zvoice(t, { f, f2, dur, vol, v1, v2, rough = 0.35, gurgle = 0 }) {
    const c = this.ctx, o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain(), a = c.createBiquadFilter(), b = c.createBiquadFilter(), g = c.createGain(), mix = c.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    lfo.frequency.value = gurgle ? 22 : 7 + Math.random() * 5; lg.gain.value = f * rough * (gurgle ? 0.6 : 0.25); lfo.connect(lg); lg.connect(o.frequency);
    a.type = 'bandpass'; a.frequency.setValueAtTime(v1, t); a.frequency.linearRampToValueAtTime(v1 * 0.8, t + dur); a.Q.value = 6;
    b.type = 'bandpass'; b.frequency.value = v2; b.Q.value = 8; mix.gain.value = 1;
    o.connect(a); o.connect(b); a.connect(mix); b.connect(mix); mix.connect(g); this.env(g, t, dur * 0.25, vol, dur * 0.75); g.connect(this.master);
    o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
    this.burst({ type: 'bandpass', f: v1 * 1.6, q: 2, vol: vol * 0.25, a: dur * 0.2, dec: dur * 0.7, delay: t - c.currentTime }); // ar/respiração
  }
  groan(v = 1, type = 'walker') { if (!this.ok || !this.throttle('groan', 700)) return;
    const t = this.ctx.currentTime, r = Math.random();
    if (type === 'brute') this.zvoice(t, { f: 55 + r * 15, f2: 40, dur: 1.4, vol: 0.16 * v, v1: 320, v2: 700, rough: 0.5 });
    else if (type === 'runner') this.zvoice(t, { f: 180 + r * 60, f2: 120, dur: 0.6, vol: 0.09 * v, v1: 900, v2: 2200, rough: 0.6 });
    else if (type === 'spitter') this.zvoice(t, { f: 90 + r * 20, f2: 70, dur: 1.1, vol: 0.1 * v, v1: 500, v2: 1200, gurgle: 1 });
    else this.zvoice(t, { f: 85 + r * 35, f2: 60 + r * 10, dur: 1.0 + r * 0.5, vol: 0.11 * v, v1: 480 + r * 120, v2: 1100, rough: 0.35 });
  }
  // rosnado curto quando o zumbi dá o bote
  snarl(type = 'walker', v = 1) { if (!this.ok || !this.throttle('snarl', 260)) return;
    const t = this.ctx.currentTime, low = type === 'brute';
    this.zvoice(t, { f: low ? 70 : 140, f2: low ? 50 : 95, dur: low ? 0.5 : 0.32, vol: (low ? 0.15 : 0.1) * v, v1: low ? 380 : 750, v2: low ? 800 : 1700, rough: 0.8 });
  }
  // ---------- rádio: clique + chiado curto antes e depois da fala
  radioClick(end = false) { if (!this.ok) return;
    this.tone({ type: 'square', f: end ? 1300 : 1900, vol: 0.05, dec: 0.05, lp: 4000 });
    this.burst({ type: 'bandpass', f: 2200, q: 0.8, vol: 0.09, a: 0.005, dec: end ? 0.25 : 0.18, delay: 0.03 });
  }
  // ---------- ambiente por clima: noite (grilos e coruja) e deserto (rajadas de vento)
  setAmbience(kind) {
    if (this.amb) { this.amb.stop?.(); clearInterval(this.amb.timer); try { this.amb.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.3); } catch { /* */ } this.amb = null; }
    if (!this.ctx || !kind) return;
    const c = this.ctx, g = c.createGain(); g.gain.value = 0.9; g.connect(this.master);
    const A = this.amb = { kind, g, timer: 0 };
    if (kind === 'desert') { // vento contínuo com rajadas
      const n = this.src(true), f = c.createBiquadFilter(), wg = c.createGain(); f.type = 'bandpass'; f.frequency.value = 380; f.Q.value = 0.9; wg.gain.value = 0.05;
      n.connect(f); f.connect(wg); wg.connect(g); n.start(); A.stop = () => { try { n.stop(); } catch { /* */ } };
      A.timer = setInterval(() => { if (!this.ok) return; const t = c.currentTime, k = 0.04 + Math.random() * 0.1; wg.gain.setTargetAtTime(k, t, 0.8); f.frequency.setTargetAtTime(250 + Math.random() * 500, t, 1.2); }, 1600);
    }
    if (kind === 'night') {
      A.timer = setInterval(() => {
        if (!this.ok) return; const t = c.currentTime;
        for (let i = 0; i < 3; i++) if (Math.random() < 0.7) { const f0 = 4200 + Math.random() * 900, d = Math.random() * 0.8; for (let k = 0; k < 3; k++) { const o = c.createOscillator(), og = c.createGain(); o.frequency.value = f0; this.env(og, t + d + k * 0.06, 0.004, 0.012, 0.035); o.connect(og); og.connect(g); o.start(t + d + k * 0.06); o.stop(t + d + k * 0.06 + 0.06); } }
        if (Math.random() < 0.06) for (const [dt, f0] of [[0, 390], [0.45, 370]]) { const o = c.createOscillator(), og = c.createGain(); o.frequency.setValueAtTime(f0, t + dt); o.frequency.linearRampToValueAtTime(f0 * 0.92, t + dt + 0.35); this.env(og, t + dt, 0.06, 0.05, 0.32); o.connect(og); og.connect(g); o.start(t + dt); o.stop(t + dt + 0.5); }
      }, 900);
    }
  }
  stopAmbience() { this.setAmbience(null); }
  // ---------- música de fundo (gerada aqui mesmo: bumbo, caixa militar, baixo, acordes e arpejo)
  // style: { bpm, dark } — missões noturnas são mais lentas e sem melodia
  get musicOn() { try { return localStorage.getItem('music') !== '0'; } catch { return true; } }
  setMusic(on) { try { localStorage.setItem('music', on ? '1' : '0'); } catch { /* */ } if (this.mus) this.mus.on = on; if (this.mus && this.ctx) this.mus.bus.gain.setTargetAtTime(on ? this.getVol().music : 0, this.ctx.currentTime, 0.3); return on; }
  musicStart(style = {}) {
    if (!this.ctx) return; this.musicStop(true);
    const c = this.ctx, bus = c.createGain(); bus.gain.value = 0; bus.gain.setTargetAtTime(this.musicOn ? this.getVol().music : 0, c.currentTime, 1.5); bus.connect(this.out);
    this.mus = { bus, step: 0, next: c.currentTime + 0.2, bpm: style.bpm || 104, dark: !!style.dark, on: this.musicOn, timer: setInterval(() => this.musicTick(), 60) };
  }
  musicStop(now = false) {
    const m = this.mus; if (!m) return; this.mus = null; clearInterval(m.timer);
    try { m.bus.gain.setTargetAtTime(0, this.ctx.currentTime, now ? 0.05 : 0.6); setTimeout(() => { try { m.bus.disconnect(); } catch { /* */ } }, now ? 300 : 3000); } catch { /* */ }
  }
  musicTick() {
    const m = this.mus, c = this.ctx; if (!m || !c || c.state !== 'running') return;
    const spb = 60 / m.bpm / 4; if (m.next < c.currentTime - 0.5) m.next = c.currentTime + 0.05; // voltou de uma pausa
    while (m.next < c.currentTime + 0.3) { this.musicStep(m, m.step, m.next); m.next += spb; m.step++; }
  }
  mT(m, t, { type = 'sine', f, f2 = 0, vol = 0.1, a = 0.005, dec = 0.2, lp = 0 }) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + dec);
    this.env(g, t, a, vol, dec); if (lp) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = lp; o.connect(fl); fl.connect(g); } else o.connect(g);
    g.connect(m.bus); o.start(t); o.stop(t + a + dec + 0.05);
  }
  mN(m, t, { type = 'bandpass', f = 1800, q = 0.8, vol = 0.1, dec = 0.1 }) {
    const c = this.ctx, s = this.src(), fl = c.createBiquadFilter(), g = c.createGain(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    this.env(g, t, 0.002, vol, dec); s.connect(fl); fl.connect(g); g.connect(m.bus); s.start(t, Math.random() * 1.5); s.stop(t + dec + 0.05);
  }
  musicStep(m, i, t) {
    if (!m.on) return; // música desligada: não cria nenhuma nota
    const s = i % 16, bar = Math.floor(i / 16) % 4, part = Math.floor(i / 64) % 4;
    const ROOT = [0, -4, 3, -2][bar], minor = bar === 0, hz = (semi) => 110 * Math.pow(2, semi / 12);
    // percussão
    if (s === 0 || s === 8 || (bar === 3 && s === 10)) this.mT(m, t, { f: 130, f2: 42, vol: 0.55, dec: 0.22 });
    if (s === 4 || s === 12) this.mN(m, t, { f: 1700, vol: 0.2, dec: 0.12 });
    if (bar === 3 && s >= 13) this.mN(m, t, { f: 2000, vol: 0.09 + (s - 13) * 0.03, dec: 0.06 }); // rufar
    if (!m.dark && s % 2 === 0) this.mN(m, t, { type: 'highpass', f: 7000, vol: 0.035, dec: 0.03 });
    // baixo
    if ([0, 3, 6, 8, 11, 14].includes(s)) this.mT(m, t, { type: 'sawtooth', f: hz(ROOT - 12), vol: 0.2, dec: 0.16, lp: m.dark ? 280 : 420 });
    // acordes (pad)
    if (s === 0) { const third = minor ? 3 : 4; for (const iv of [0, third, 7]) this.mT(m, t, { type: 'triangle', f: hz(ROOT + iv), vol: 0.045, a: 0.25, dec: 60 / m.bpm * 3.6, lp: 1300 }); }
    // arpejo / melodia (só nas partes 2 e 4, e não à noite)
    if (!m.dark && (part === 1 || part === 3) && s % 4 === 0) { const sc = [0, minor ? 3 : 4, 7, 12]; this.mT(m, t, { type: 'square', f: hz(ROOT + 12 + sc[(s / 4 + bar) % 4]), vol: 0.04, dec: 0.22, lp: 1900 }); }
  }

  // chuva (ruído filtrado em loop) e trovão
  rainStart() { if (!this.ctx || this.rainN) return; const c = this.ctx, n = this.src(), hp = c.createBiquadFilter(), lp = c.createBiquadFilter(), g = c.createGain(); hp.type = 'highpass'; hp.frequency.value = 900; lp.type = 'lowpass'; lp.frequency.value = 6500; g.gain.value = 0; g.gain.setTargetAtTime(0.07, c.currentTime, 1); n.connect(hp); hp.connect(lp); lp.connect(g); g.connect(this.master); n.start(); this.rainN = { n, g }; }
  rainStop() { if (!this.rainN) return; const { n, g } = this.rainN; this.rainN = null; try { g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); n.stop(this.ctx.currentTime + 1); } catch { /* */ } }
  thunder() { if (!this.ok) return; this.burst({ brown: true, f: 500, f2: 60, vol: 0.75, a: 0.05, dec: 2.8 }); this.tone({ f: 45, f2: 25, vol: 0.5, a: 0.1, dec: 2 }); this.burst({ brown: true, f: 900, f2: 120, vol: 0.3, a: 0.01, dec: 0.6, delay: 0.05 }); }
  reload() { if (!this.ok) return; this.tone({ type: 'square', f: 320, vol: 0.07, dec: 0.04, lp: 2500 }); this.tone({ type: 'square', f: 520, vol: 0.07, dec: 0.05, delay: 0.1, lp: 2500 }); }
  rescue() { if (!this.ok) return; [523, 659, 784].forEach((f, i) => this.tone({ type: 'triangle', f, vol: 0.12, dec: 0.25, delay: i * 0.1 })); }
  victory() { if (!this.ctx || this.muted) return; [392, 523, 659, 784, 1047].forEach((f, i) => this.tone({ type: 'triangle', f, vol: 0.16, dec: i === 4 ? 1.2 : 0.3, delay: i * 0.16 })); }
  defeat() { if (!this.ctx || this.muted) return; [330, 262, 196, 131].forEach((f, i) => this.tone({ type: 'sawtooth', f, vol: 0.1, dec: i === 3 ? 1.4 : 0.35, delay: i * 0.3, lp: 900 })); }
}
export const Sound = new SoundFX();
