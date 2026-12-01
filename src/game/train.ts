// @ts-nocheck
// =====================================================================================
// Missão 11 — O TREM BLINDADO
//  • Um trem (locomotiva + vagões de equipamento) anda pelos trilhos até o quartel.
//    Para quando a escolta fica longe ou quando há zumbi em cima da linha.
//  • Os zumbis atacam os vagões; vagão destruído = equipamento perdido.
//    Locomotiva destruída = missão falha.
//  • No quartel: tanques aliados parados atirando e soldados de guarda. Depois de 55%
//    do caminho a horda começa a cercar o quartel; quando o trem chega ele descarrega
//    e some, e vem o ataque final.
// Os vagões usam a mesma lista do comboio (this.convoy), então alvo dos zumbis,
// ninhos ativos, centros das ondas e minimapa já funcionam.
// =====================================================================================
import { TankRenderer } from './tank';
import { Sound } from './audio';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
const FONT = '"Segoe UI", Roboto, Arial, sans-serif';
const CAR_L = 104;

// cores: [topo, face clara, face escura]
const COL = {
  chassis: ['#2a2d26', '#1d201a', '#141611'],
  loco: ['#5d6e3f', '#4a5932', '#353f24'],
  cab: ['#4b5a33', '#3c4829', '#2a331d'],
  roof: ['#3a3f33', '#2c3027', '#20231c'],
  crate: ['#7a6a45', '#5e5134', '#463c26'],
  tarp: ['#5f7040', '#4b5932', '#384326'],
  burnt: ['#2b2723', '#201d1a', '#161412'],
  gun: ['#3b4030', '#2a2e22', '#1d2018'],
};

export const Train = {
  setupTrain(M, rnd0) {
    const C = M.train || {}, cars = 1 + (C.wagons || 4);
    for (let i = 0; i < cars; i++) {
      const loco = i === 0, hp = loco ? (C.locoHp || 500) : (C.wagonHp || 240);
      this.convoy.push({ i, train: true, loco, gun: i === 1 || i === 3, s: 0, sEnd: this.roadLen - 40 - i * (C.gap || 112), hp, max: hp, alive: true, arrived: false, cd: rnd0(0, 0.3), v: 0, fade: 1,
        t: { x: 0, y: 0, a: 0, ta: 0, v: 0, hit: 0 } });
    }
    this.trainLoco = this.convoy[0]; this.trainLoco.s = C.lead || 600; this.trainArr = 0; this.trainFinal = 0; this.quartelOn = false; this.quartelT = 0;
    this.placeTrain();
    // quartel: tanques aliados parados e soldados de guarda
    const Q = M.quartel || {};
    this.defs = (Q.tanks || []).map(([x, y, a, kind], i) => ({ i, kind, R: new TankRenderer(kind || 'leopard', 24, 30), hp: 300, max: 300, alive: true, cd: rnd0(0, 1), cd2: rnd0(1, 3),
      t: { x, y, a, ta: a, v: 0, turnVel: 0, recoil: 0, tread: 0, tp: 0, hit: 0, eq: 0, pod: false, hp: 100 } }));
    (Q.guards || []).forEach(([x, y], i) => this.allies.push({ x, y, hp: 70, a: Math.PI * 0.25, cd: rnd0(0, 1), freed: false, stay: true, guard: true, walk: 0, v: i % 4 }));
    if (Q.at) this.quartel = { x: Q.at[0], y: Q.at[1] };
  },
  // posição de cada carro: frente e traseira sobre o trilho (faz a curva certinho)
  placeTrain() {
    const gap = (this.mission.train && this.mission.train.gap) || 112, L = this.trainLoco;
    for (const c of this.convoy) {
      c.s = L.s - c.i * gap; const f = this.roadAt(c.s + CAR_L / 2), b = this.roadAt(c.s - CAR_L / 2);
      c.t.x = (f.x + b.x) / 2; c.t.y = (f.y + b.y) / 2; c.t.a = Math.atan2(f.y - b.y, f.x - b.x); if (!c.gun) c.t.ta = c.t.a;
    }
  },
  updateTrain(dt) {
    const C = this.mission.train || {}, L = this.trainLoco; if (!L) return;
    for (const c of this.convoy) c.t.hit = Math.max(0, c.t.hit - dt);
    if (this.trainArr) { // descarregando: o trem some aos poucos
      const f = clamp(1 - (this.t - this.trainArr) / 2.5, 0, 1); for (const c of this.convoy) { c.fade = f; if (f <= 0) c.gone = true; }
      this.updateDefs(dt); return;
    }
    const last = this.convoy[this.convoy.length - 1];
    this.convoyWait = !this.nearestPlayer(L.t, 900) && !this.nearestPlayer(last.t, 900);
    let want = C.speed || 64; const fa = L.t.a, fx = L.t.x + Math.cos(fa) * 70, fy = L.t.y + Math.sin(fa) * 70;
    if (this.convoyWait || L.s >= L.sEnd) want = 0;
    // zumbi em cima da linha logo à frente: o trem freia
    this.trainBlock = false;
    for (const z of this.zombies) { if (z.hp <= 0 || Math.abs(z.x - fx) > 90 || Math.abs(z.y - fy) > 90) continue; if (Math.hypot(z.x - fx, z.y - fy) < 70) { want = 0; this.trainBlock = true; break; } }
    L.v += (want - L.v) * Math.min(1, dt * (want < L.v ? 2.2 : 0.8)); L.s = Math.min(L.sEnd, L.s + L.v * dt);
    this.placeTrain();
    for (const c of this.convoy) c.t.v = L.v;
    // fumaça da chaminé
    if (Math.random() < dt * (L.v > 10 ? 14 : 4)) { const t = L.t; this.parts.push({ x: t.x + Math.cos(t.a) * 26, y: t.y + Math.sin(t.a) * 26, z: 78, vx: rnd(-10, 10) - Math.cos(t.a) * L.v * 0.6, vy: rnd(-10, 10) - Math.sin(t.a) * L.v * 0.6, vz: 40, life: 2.2, max: 2.2, k: 'smoke', s: rnd(12, 20) }); }
    for (const c of this.convoy) {
      if (!c.alive) { if (Math.random() < dt * 3) this.parts.push({ x: c.t.x + rnd(-20, 20), y: c.t.y + rnd(-20, 20), z: 24, vx: rnd(-8, 8), vy: rnd(-8, 8), vz: 30, life: 2.5, max: 2.5, k: 'smoke', s: rnd(14, 24) }); continue; }
      if (!c.gun) continue;
      // metralhadora do vagão de escolta
      const t = c.t; let tg = null, bd = 460; for (const z of this.zombies) { if (z.hp <= 0 || Math.abs(z.x - t.x) > 460) continue; const d = dist(z, t); if (d < bd) { bd = d; tg = z; } }
      const aim = tg ? Math.atan2(tg.y - t.y, tg.x - t.x) : t.a; t.ta += clamp(angDiff(t.ta, aim), -dt * 3, dt * 3);
      c.cd -= dt;
      if (tg && c.cd <= 0 && Math.abs(angDiff(t.ta, aim)) < 0.25) { c.cd = 0.2; Sound.allyShot(this.ear(t.x, t.y, 900)); this.bullets.push({ x: t.x + Math.cos(t.ta) * 24, y: t.y + Math.sin(t.ta) * 24, a: t.ta + rnd(-0.06, 0.06), v: 950, life: 0.5, dmg: 7, ally: true }); }
    }
    if (L.alive && L.s >= L.sEnd && L.v < 4) this.trainArrive();
    this.updateDefs(dt);
  },
  trainArrive() {
    this.trainArr = this.t; for (const c of this.convoy) c.arrived = true;
    const n = this.convoy.filter((c) => c.alive && !c.loco).length; this.addScore(1500 + n * 600);
    this.say('trem_chegou');
    for (const q of this.players) this.setToast(q, 'TREM NO QUARTEL! SEGURE O ATAQUE FINAL', '#ffe27a', 3.5);
    // ataque final: a horda vem com força pelos lados do quartel
    const Q = this.quartel, N = (this.mission.quartel && this.mission.quartel.horde) || 30, room = Math.max(0, 125 - this.zombies.length);
    for (let i = 0; i < Math.min(N, room); i++) { const a = rnd(-0.5, 2.1), R = rnd(850, 1150); this.spawnZombie(clamp(Q.x + Math.cos(a) * R, 30, 6370), clamp(Q.y + Math.sin(a) * R, 30, 6370)); this.zombies[this.zombies.length - 1].fin = true; }
    this.trainFinal = this.zombies.filter((z) => z.fin).length;
  },
  // horda que cerca o quartel enquanto o trem se aproxima
  quartelTick(dt) {
    if (!this.quartel || this.trainArr) return;
    const L = this.trainLoco, p = L.s / L.sEnd;
    if (p < 0.55) return;
    if (!this.quartelOn) { this.quartelOn = true; this.say('quartel_ataque'); }
    this.quartelT -= dt; if (this.quartelT > 0) return;
    this.quartelT = 6.5; const Q = this.quartel, room = Math.max(0, 115 - this.zombies.length);
    for (let i = 0; i < Math.min(6, room); i++) { const a = rnd(-0.4, 2.0), R = rnd(950, 1200); this.spawnZombie(clamp(Q.x + Math.cos(a) * R, 30, 6370), clamp(Q.y + Math.sin(a) * R, 30, 6370)); }
  },
  // tanques do quartel: parados, giram a torre, metralhadora e um tiro de canhão de vez em quando
  updateDefs(dt) {
    for (const d of this.defs || []) {
      const t = d.t; t.hit = Math.max(0, t.hit - dt); t.recoil = Math.max(0, t.recoil - dt * 3);
      if (!d.alive) { if (Math.random() < dt * 3) this.parts.push({ x: t.x + rnd(-20, 20), y: t.y + rnd(-20, 20), z: 20, vx: rnd(-8, 8), vy: rnd(-8, 8), vz: 30, life: 2.5, max: 2.5, k: 'smoke', s: rnd(14, 24) }); continue; }
      let tg = null, bd = 620; for (const z of this.zombies) { if (z.hp <= 0 || Math.abs(z.x - t.x) > 620) continue; const k = dist(z, t); if (k < bd) { bd = k; tg = z; } }
      const aim = tg ? Math.atan2(tg.y - t.y, tg.x - t.x) : t.a; t.ta += clamp(angDiff(t.ta, aim), -dt * 1.8, dt * 1.8);
      d.cd -= dt; d.cd2 -= dt; if (!tg || Math.abs(angDiff(t.ta, aim)) > 0.2) continue;
      if (d.cd <= 0) { d.cd = 0.3; Sound.allyShot(this.ear(t.x, t.y, 900)); this.bullets.push({ x: t.x + Math.cos(t.ta) * 44, y: t.y + Math.sin(t.ta) * 44, a: t.ta + rnd(-0.07, 0.07), v: 950, life: 0.6, dmg: 7, ally: true }); }
      if (d.cd2 <= 0 && bd > 160) { d.cd2 = rnd(2.8, 3.8); t.recoil = 1; if (this.ear(t.x, t.y, 1200) > 0.3) Sound.cannon(); this.shells.push({ x: t.x + Math.cos(t.ta) * 60, y: t.y + Math.sin(t.ta) * 60, a: t.ta, v: 740, life: Math.min(1.1, bd / 740 + 0.1), o: -1 });
        for (let k = 0; k < 4; k++) this.parts.push({ x: t.x + Math.cos(t.ta) * 64, y: t.y + Math.sin(t.ta) * 64, z: 30, vx: Math.cos(t.ta) * 60 + rnd(-20, 20), vy: Math.sin(t.ta) * 60 + rnd(-20, 20), vz: 20, life: 0.8, max: 0.8, k: 'smokeW', s: rnd(10, 16) }); }
    }
  },
  hurtDef(d, n) {
    if (!d.alive) return; d.hp -= n; d.t.hit = 0.2;
    if (d.hp <= 0) { d.hp = 0; d.alive = false; this.explode(d.t.x, d.t.y, 130, 0, true); for (const q of this.players) this.setToast(q, 'PERDEMOS UM TANQUE DO QUARTEL!', '#ff8a7a', 3); }
  },
  hurtTrain(c, n) {
    if (!c.alive || c.gone) return; c.hp -= n; c.t.hit = 0.2;
    if (c.hp > 0) { if (c.loco && c.hp < c.max * 0.4) this.say('trem_perigo'); return; }
    c.hp = 0; c.alive = false; this.explode(c.t.x, c.t.y, 130, 0, true);
    if (!c.loco) { this.say('trem_vagao', 0, false); for (const q of this.players) this.setToast(q, 'UM VAGÃO DE EQUIPAMENTO FOI DESTRUÍDO!', '#ff8a7a', 3); }
  },
  trainObjectives(dt) {
    const L = this.trainLoco, wag = this.convoy.filter((c) => !c.loco), ok = wag.filter((c) => c.alive).length;
    if (!L.alive) return this.finish('defeat');
    this.quartelTick(dt);
    if (!this.trainArr) {
      this.progress = clamp(L.s / L.sEnd, 0, 1) * 0.8;
      this.phase = `Escolte o trem até o quartel · vagões ${ok}/${wag.length}` + (this.convoyWait ? ' · esperando você' : this.trainBlock ? ' · zumbi nos trilhos!' : '');
      if (this.convoyWait && this.t > 8 && this.t - this.rWait > 30) { this.rWait = this.t; this.say('trem_espera', 0, false); }
      return;
    }
    const left = this.zombies.filter((z) => z.fin && z.hp > 0).length;
    this.progress = 0.8 + 0.2 * (this.trainFinal ? 1 - left / this.trainFinal : 1);
    this.phase = left ? `Defenda o quartel: ataque final (${left})` : 'Quartel seguro!';
    if (!left && this.t - this.trainArr > 3) { this.addScore(2500 + this.defs.filter((d) => d.alive).length * 300); this.finish('victory'); }
  },

  // ---------- desenho
  // caixa orientada (comprimento ao longo de a), vista isométrica: desenha só as faces voltadas para a câmera
  isoBox(g, cx, cy, a, off, L, Wd, z0, H, col) {
    const ca = Math.cos(a), sa = Math.sin(a), x = cx + ca * off, y = cy + sa * off;
    const P = [[L / 2, Wd / 2], [L / 2, -Wd / 2], [-L / 2, -Wd / 2], [-L / 2, Wd / 2]].map(([lx, ly]) => ({ x: x + ca * lx - sa * ly, y: y + sa * lx + ca * ly }));
    const S = (p, z) => this.iso(p.x, p.y, z);
    for (let k = 0; k < 4; k++) {
      const p = P[k], q = P[(k + 1) % 4], nx = (p.y - q.y), ny = (q.x - p.x); // normal para fora (sentido horário)
      if (nx + ny <= 0) continue;
      const a1 = S(p, z0), b1 = S(q, z0), b2 = S(q, z0 + H), a2 = S(p, z0 + H);
      g.fillStyle = nx - ny > 0 ? col[1] : col[2]; g.beginPath(); g.moveTo(a1.x, a1.y); g.lineTo(b1.x, b1.y); g.lineTo(b2.x, b2.y); g.lineTo(a2.x, a2.y); g.closePath(); g.fill(); g.stroke();
    }
    g.fillStyle = col[0]; g.beginPath(); P.forEach((p, k) => { const s = S(p, z0 + H); k ? g.lineTo(s.x, s.y) : g.moveTo(s.x, s.y); }); g.closePath(); g.fill(); g.stroke();
  },
  drawTrainCar(g, c, s) {
    const t = c.t, a = t.a, burnt = !c.alive;
    g.save(); g.globalAlpha = c.fade ?? 1; g.strokeStyle = '#0b0c08'; g.lineWidth = 1.4; g.lineJoin = 'round';
    // sombra
    g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(s.x + 6, s.y + 4, 64, 34, 0, 0, 7); g.fill();
    // engate com o carro da frente
    if (c.i > 0) { const f = this.iso(t.x + Math.cos(a) * (CAR_L / 2 + 8), t.y + Math.sin(a) * (CAR_L / 2 + 8), 10), b = this.iso(t.x + Math.cos(a) * CAR_L / 2, t.y + Math.sin(a) * CAR_L / 2, 10); g.strokeStyle = '#111'; g.lineWidth = 4; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(b.x, b.y); g.stroke(); g.lineWidth = 1.4; g.strokeStyle = '#0b0c08'; }
    const parts = [];
    const add = (off, L, Wd, z0, H, col) => parts.push({ off, L, Wd, z0, H, col: burnt ? COL.burnt : col });
    add(0, CAR_L + 8, 50, 4, 10, COL.chassis);
    if (c.loco) {
      add(12, 76, 42, 14, 34, COL.loco);
      add(-34, 30, 46, 14, 48, COL.cab);
      add(-34, 34, 50, 62, 4, COL.roof);
      add(30, 10, 10, 48, 18, COL.chassis); // chaminé
    } else if (c.gun) {
      add(22, 40, 40, 14, 26, COL.crate); add(-26, 34, 42, 14, 12, COL.tarp);
    } else { add(24, 44, 42, 14, 30, COL.tarp); add(-24, 44, 42, 14, 30, COL.crate); }
    // ordem de profundidade: o que está mais "longe" (menor x+y) primeiro
    const ca = Math.cos(a), sa = Math.sin(a);
    parts.sort((p, q) => (p.z0 === 4 ? -1e9 : 0) + p.off * (ca + sa) - ((q.z0 === 4 ? -1e9 : 0) + q.off * (ca + sa)));
    for (const p of parts) this.isoBox(g, t.x, t.y, a, p.off, p.L, p.Wd, p.z0, p.H, p.col);
    if (c.loco && !burnt) { // farol e faixa de aviso
      const h = this.iso(t.x + ca * 52, t.y + sa * 52, 34); g.fillStyle = '#ffe9a0'; g.beginPath(); g.arc(h.x, h.y, 4, 0, 7); g.fill();
      g.globalCompositeOperation = 'lighter'; g.drawImage(this.A.fx.glow, h.x - 18, h.y - 14, 36, 28); g.globalCompositeOperation = 'source-over';
    }
    if (c.gun && !burnt) { // metralhadora com atirador
      const b = this.iso(t.x - ca * 26, t.y - sa * 26, 26), e = this.iso(t.x - ca * 26 + Math.cos(t.ta) * 30, t.y - sa * 26 + Math.sin(t.ta) * 30, 30);
      g.fillStyle = '#58613f'; g.beginPath(); g.arc(b.x, b.y - 8, 6, 0, 7); g.fill(); g.stroke();
      g.strokeStyle = '#15170f'; g.lineWidth = 3.5; g.beginPath(); g.moveTo(b.x, b.y - 4); g.lineTo(e.x, e.y); g.stroke();
    }
    if (t.hit > 0 && !burnt) { g.globalAlpha = 0.35 * (c.fade ?? 1); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(s.x, s.y - 24, 56, 34, 0, 0, 7); g.fill(); }
    g.restore();
    if (!c.alive || (c.fade ?? 1) < 1) return;
    const bw = 46, y = s.y - (c.loco ? 92 : 72); g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(s.x - bw / 2 - 1, y - 1, bw + 2, 6); g.fillStyle = c.hp / c.max > 0.4 ? '#6fd3ff' : '#ff6a5a'; g.fillRect(s.x - bw / 2, y, bw * c.hp / c.max, 4);
    if (c.loco || c.i === 1) { const lb = c.loco ? 'LOCOMOTIVA' : 'VAGÕES'; g.font = `800 9px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#bfefff'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3; g.strokeText(lb, s.x, y - 4); g.fillText(lb, s.x, y - 4); }
  },
  drawDefs(g, list, inView) {
    for (const d of this.defs || []) {
      const s = this.iso(d.t.x, d.t.y); if (!inView(s, 170, 170)) continue;
      list.push({ d: d.t.x + d.t.y, f: () => {
        if (!d.alive) { g.fillStyle = 'rgba(12,8,6,.75)'; g.beginPath(); g.ellipse(s.x, s.y, 46, 22, 0, 0, 7); g.fill(); return; }
        d.R.draw(g, d.t, s.x, s.y, this.dpr, this.t);
        const bw = 44, y = s.y - 78; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(s.x - bw / 2 - 1, y - 1, bw + 2, 6); g.fillStyle = d.hp / d.max > 0.4 ? '#8ff07a' : '#ff6a5a'; g.fillRect(s.x - bw / 2, y, bw * d.hp / d.max, 4);
        g.font = `800 9px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#d8ffcf'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3; g.strokeText('QUARTEL', s.x, y - 4); g.fillText('QUARTEL', s.x, y - 4);
      } });
    }
  },
};
