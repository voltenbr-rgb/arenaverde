// @ts-nocheck
// =====================================================================================
// Treinamento (missão 00) e estrelas das missões.
// O treino é uma missão curta, em 7 passos, que só avança quando o jogador faz o que
// foi pedido. As dicas mudam conforme o aparelho: celular, teclado/mouse ou controle.
// Não há ondas de zumbis e o tanque não é destruído (a blindagem não cai abaixo de 25%).
// =====================================================================================
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const FONT = '"Segoe UI", Roboto, Arial, sans-serif';
const TACS = ['KeyE', 'KeyR', 'KeyF', 'KeyC'];

// [título, dica PC, dica celular, dica controle]
const STEPS = [
  ['Leve o tanque até o círculo amarelo', 'W/S ou ↑/↓ anda · A/D ou ←/→ vira', 'Use o analógico da ESQUERDA (MOVER)', 'Analógico esquerdo: andar e virar'],
  ['Destrua os 3 alvos com a METRALHADORA', 'Mire com o MOUSE e SEGURE o clique ESQUERDO', 'Arraste o dedo no lado direito para mirar e segure METRALH.', 'Analógico direito mira · segure R1'],
  ['Derrube a CASA ZUMBI com o CANHÃO', 'Clique DIREITO (ou Espaço) dispara o canhão', 'Toque no botão CANHÃO', 'R2 dispara o canhão'],
  ['Pegue o LANÇA-FOGUETES', 'Passe com o tanque por cima da caixa laranja', 'Passe com o tanque por cima da caixa laranja', 'Passe com o tanque por cima da caixa laranja'],
  ['Dispare uma salva de FOGUETES', 'Aperte Q (os foguetes vão onde o mouse mira)', 'Toque no botão FOGUETE', '□ (quadrado) dispara os foguetes'],
  ['Experimente outro equipamento', 'E fumaça · R míssil · F mina · C morteiro', 'Toque em MÍSSIL, FUMAÇA, MINA ou MORTEIRO', '△ míssil · ○ fumaça · ✕ mina · L1 morteiro'],
  ['Última prova: elimine a horda!', 'Use tudo o que aprendeu — passar por cima também mata zumbis', 'Use tudo o que aprendeu — passar por cima também mata zumbis', 'Use tudo o que aprendeu — passar por cima também mata zumbis'],
];

function wrap(g, text, maxW) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

export const Tutorial = {
  setupTutorial(M) {
    const p = this.players[0];
    this.tut = { step: 0, okT: 0, target: { x: M.tut.move[0], y: M.tut.move[1] }, base: null, dummies: [], horde: false };
    this.tutSnap(p);
  },
  // guarda as munições do momento, para saber quando o jogador usou algo
  tutSnap(p) { this.tut.base = { q: p.tac.KeyQ.n, t: TACS.map((k) => p.tac[k].n) }; },
  spawnDummy(x, y) {
    this.spawnZombie(x, y); const z = this.zombies[this.zombies.length - 1];
    Object.assign(z, { type: 'walker', v: 0, hp: 40, max: 40, sp: 0, r: 14, dummy: true, a: Math.PI * 0.25 });
    return z;
  },
  tutorialStep(dt) {
    const T = this.tut, M = this.mission, p = this.players[0], t = p.t;
    this.progress = (T.step + (T.okT > 0 ? 1 : 0)) / STEPS.length;
    this.phase = `Treinamento ${Math.min(T.step + 1, STEPS.length)}/${STEPS.length}`;
    if (T.okT > 0) { // "Muito bem!" por um instante, depois o próximo passo
      T.okT -= dt; if (T.okT > 0) return;
      T.step++; this.tutSnap(p); this.tutEnter(T.step); return;
    }
    let done = false;
    switch (T.step) {
      case 0: done = dist(t, T.target) < 120; break;
      case 1: done = T.dummies.every((z) => z.hp <= 0); break;
      case 2: done = this.nests.every((n) => n.hp <= 0); break;
      case 3: done = p.tac.KeyQ.n > 0; break;
      case 4: done = !!p.salvo || p.tac.KeyQ.n < T.base.q; break;
      case 5: done = TACS.some((k, i) => p.tac[k].n < T.base.t[i]); break;
      case 6: done = T.horde && this.zombies.filter((z) => z.hp > 0).length === 0; break;
    }
    if (!done) return;
    Sound.rescue();
    if (T.step === STEPS.length - 1) { this.addScore(1000); this.finish('victory'); return; }
    T.okT = 1.3; this.addScore(100);
  },
  tutEnter(step) {
    const T = this.tut, M = this.mission, t = this.players[0].t;
    // alvos surgem logo à frente do tanque (visíveis até na tela estreita do celular)
    if (step === 1 && !T.dummies.length) { const ca = Math.cos(t.a), sa = Math.sin(t.a); T.dummies = [[100, -120], [125, 0], [100, 120]].map(([f, l]) => this.spawnDummy(t.x + ca * f - sa * l, t.y + sa * f + ca * l)); }
    if (step === 3 && this.players[0].tac.KeyQ.n > 0) this.tutSnap(this.players[0]);
    if (step === 6) {
      for (let i = 0; i < 7; i++) { const a = t.a + Math.PI + (i - 3) * 0.35, d = 560 + (i % 3) * 60; this.spawnZombie(t.x + Math.cos(a) * d, t.y + Math.sin(a) * d); const z = this.zombies[this.zombies.length - 1]; if (z.type === 'brute' || z.type === 'spitter') Object.assign(z, { type: 'walker', v: 0, hp: 40, max: 40, r: 14 }); }
      T.horde = true;
    }
  },
  tutTarget() {
    const T = this.tut; if (!T) return null;
    switch (T.step) {
      case 0: return T.target;
      case 1: return T.dummies.filter((z) => z.hp > 0).sort((a, b) => dist(a, this.tank) - dist(b, this.tank))[0] || null;
      case 2: return this.nests.find((n) => n.hp > 0) || null;
      case 3: return this.pickups.find((k) => k.type === 'rocket' && !k.taken) || null;
      case 6: return this.zombies.filter((z) => z.hp > 0).sort((a, b) => dist(a, this.tank) - dist(b, this.tank))[0] || null;
    }
    return null;
  },
  // marcas no mundo: círculo de destino e seta pulando em cima do alvo
  drawTutMarks(g) {
    const T = this.tut; if (!T || T.okT > 0) return;
    const pulse = (Math.sin(this.t * 5) + 1) / 2;
    if (T.step === 0) { const s = this.iso(T.target.x, T.target.y); g.save(); g.translate(s.x, s.y); g.scale(1, 0.5); g.strokeStyle = `rgba(255,216,74,${0.6 + pulse * 0.4})`; g.lineWidth = 6; g.setLineDash([18, 12]); g.lineDashOffset = -this.t * 40; g.beginPath(); g.arc(0, 0, 110, 0, 7); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(255,216,74,.12)'; g.fill(); g.restore(); }
    const list = T.step === 1 ? T.dummies.filter((z) => z.hp > 0) : [this.tutTarget()].filter(Boolean);
    for (const o of list.slice(0, 4)) {
      const s = this.iso(o.x, o.y, o === T.target ? 20 : o.r === 50 || o.r === 80 ? 170 : 90), y = s.y - 14 - pulse * 10;
      g.fillStyle = '#ffd84a'; g.strokeStyle = '#000'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(s.x - 13, y - 16); g.lineTo(s.x + 13, y - 16); g.lineTo(s.x, y); g.closePath(); g.fill(); g.stroke();
    }
  },
  // painel com a instrução do passo atual
  drawTutorial(g) {
    const T = this.tut; if (!T || this.over) return;
    const vw = this.vw, sc = this.touch ? Math.min(0.72, vw / 900, this.vh / 560) : Math.min(1, vw / 880, this.vh / 620);
    const side = 322 * sc + 14, w = Math.max(250, Math.min(540, vw - side * 2)), x = vw / 2 - w / 2, y = this.touch ? 60 : 70;
    const S = STEPS[Math.min(T.step, STEPS.length - 1)], pad = (this.input.pads || []).length > 0;
    const ok = T.okT > 0, title = ok ? '✓ MUITO BEM!' : S[0], hint = ok ? 'Próximo passo…' : pad ? S[3] : this.touch ? S[2] : S[1];
    const fs = this.touch ? 12 : 16, hs = this.touch ? 10 : 13;
    g.font = `800 ${fs}px ${FONT}`; const tl = wrap(g, title, w - 28); g.font = `600 ${hs}px ${FONT}`; const hl = wrap(g, hint, w - 28);
    const h = (this.touch ? 24 : 30) + tl.length * (fs + 3) + hl.length * (hs + 3);
    g.save(); g.fillStyle = ok ? 'rgba(20,60,10,.9)' : 'rgba(10,14,8,.88)'; g.strokeStyle = ok ? '#9be85a' : '#ffd84a'; g.lineWidth = 2;
    g.beginPath(); g.roundRect ? g.roundRect(x, y, w, h, 10) : g.rect(x, y, w, h); g.fill(); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    g.font = `800 9px ${FONT}`; g.fillStyle = '#c6cba8'; g.fillText(`PASSO ${Math.min(T.step + 1, STEPS.length)} DE ${STEPS.length}`, vw / 2, y + 14);
    let yy = y + 16 + fs; g.font = `800 ${fs}px ${FONT}`; g.fillStyle = ok ? '#c4f06a' : '#ffe27a'; for (const l of tl) { g.fillText(l, vw / 2, yy); yy += fs + 3; }
    g.font = `600 ${hs}px ${FONT}`; g.fillStyle = '#f2f0e0'; for (const l of hl) { g.fillText(l, vw / 2, yy + 1); yy += hs + 3; }
    g.restore();
  },

  // ---------- estrelas (1: venceu · 2: blindagem acima de 50% · 3: critério da missão)
  starInfo() {
    const M = this.mission; if (M.type === 'tutorial' || this.versus) return null;
    const ps = this.locals.map((i) => this.players[i]), hp = ps.reduce((s, p) => s + (p.alive ? Math.max(0, p.t.hp) : 0), 0) / ps.length;
    const crit = [{ label: 'Missão cumprida', ok: true }, { label: 'Blindagem acima de 50%', ok: hp >= 50 }];
    const s3 = M.star3;
    if (s3 === 'allies') { const n = this.allies.filter((a) => a.hp > 0).length; crit.push({ label: `Esquadrão inteiro vivo (${n}/${this.allies.length})`, ok: n === this.allies.length }); }
    else if (s3 === 'convoy') { const n = this.convoy.filter((c) => c.alive).length; crit.push({ label: `Os 3 tanques do comboio chegaram (${n}/3)`, ok: n === this.convoy.length }); }
    else if (s3 === 'train') { const w = this.convoy.filter((c) => !c.loco), n = w.filter((c) => c.alive).length; crit.push({ label: `Todos os vagões inteiros (${n}/${w.length})`, ok: n === w.length }); }
    else if (s3 && s3.base) { const v = this.base ? Math.round(this.base.hp / this.base.max * 100) : 0; crit.push({ label: `Posto de rádio acima de ${s3.base}% (${v}%)`, ok: v >= s3.base }); }
    else if (s3 && s3.t) { const m = Math.floor(s3.t / 60), sec = s3.t % 60; crit.push({ label: `Em menos de ${m}:${String(sec).padStart(2, '0')}`, ok: this.t <= s3.t }); }
    return { stars: crit.filter((c) => c.ok).length, crit };
  },
};
import { Sound } from './audio';
