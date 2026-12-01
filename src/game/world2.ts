// @ts-nocheck
// =====================================================================================
// Campanha (missões 3–10): construções, climas e tipos de missão novos.
//  • Construções desenhadas em vetor isométrico e "assadas" uma vez numa imagem
//    (casa zumbi, casas da vila, guarita/posto de rádio, cerca) — nenhuma imagem nova.
//  • Climas por cima do mesmo terreno: deserto (areia), noite (escuridão + faróis),
//    chuva (gotas, poças, relâmpagos) e anoitecer.
//  • Tipos de missão: resgate, destruir, guarita (horda cercando soldados), comboio
//    (escoltar 3 tanques) e defesa (aguentar X minutos).
// =====================================================================================
import { ROAD } from './ground';
import { TankRenderer } from './tank';
import { Sound } from './audio';

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
const FONT = '"Segoe UI", Roboto, Arial, sans-serif';
const INK = '#0b0c08';
let LIGHT = null; // imagem do foco de luz (noite)

// ---------------------------------------------------------------- desenho isométrico
const P = (x, y, z = 0) => [x - y, (x + y) / 2 - z];
function poly(g, pts, fill, stroke = INK, lw = 2) {
  g.beginPath(); pts.forEach(([x, y, z], i) => { const [a, b] = P(x, y, z); i ? g.lineTo(a, b) : g.moveTo(a, b); }); g.closePath();
  if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.lineJoin = 'round'; g.stroke(); }
}
function seg(g, p, q, col, lw) { const [a, b] = P(...p), [c, d] = P(...q); g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); }
const box = (g, x0, y0, x1, y1, z0, z1, top, sx, sy) => { // caixa: topo + faces +x e +y
  poly(g, [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], sy);
  poly(g, [[x1, y1, z0], [x1, y0, z0], [x1, y0, z1], [x1, y1, z1]], sx);
  poly(g, [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], top);
};

// Paletas das casas: 0 branca/telha, 1 bege/telhado verde, 2 adobe (deserto), Z = casa zumbi
const HOUSE = [
  { wall: '#d8d0bb', wallS: '#a89f8a', roof: '#9a4428', roofS: '#6e2e1b', win: '#2a3a46', door: '#5a3a22' },
  { wall: '#c9b285', wallS: '#9a865f', roof: '#55683f', roofS: '#3c4a2c', win: '#2a3a46', door: '#4a3020' },
  { wall: '#cfa577', wallS: '#9f7a52', roof: '#7d5a3a', roofS: '#5a3f27', win: '#24303a', door: '#3e2818' },
];
const ZH = { wall: '#4d3b2a', wallS: '#37291c', roof: '#2f2b25', roofS: '#211e1a', win: '#9dff4a', door: '#0a0604' };

function drawHouse(g, C, zombie, k = 1) {
  const w = 120 * k, d = 92 * k, h = 56 * k, rh = 40 * k, ov = 9 * k, X = w / 2, Y = d / 2;
  // sombra no chão
  g.save(); g.globalAlpha = 0.32; poly(g, [[-X, Y, 0], [X + 46 * k, Y, 0], [X + 46 * k, -Y - 30 * k, 0], [-X, -Y - 30 * k, 0]], '#000', null); g.restore();
  // paredes
  poly(g, [[-X, Y, 0], [X, Y, 0], [X, Y, h], [-X, Y, h]], C.wallS);
  poly(g, [[X, Y, 0], [X, -Y, 0], [X, -Y, h], [X, 0, h + rh], [X, Y, h]], C.wall);
  // tábuas / reboco
  g.save(); g.globalAlpha = zombie ? 0.55 : 0.18;
  for (let z = 8 * k; z < h; z += (zombie ? 8 : 14) * k) { seg(g, [-X, Y, z], [X, Y, z], INK, 1); seg(g, [X, Y, z], [X, -Y, z], INK, 1); }
  g.restore();
  // janelas na face +y
  for (const cx of [-X * 0.55, X * 0.35]) {
    const q = [[cx - 14 * k, Y, 20 * k], [cx + 14 * k, Y, 20 * k], [cx + 14 * k, Y, 40 * k], [cx - 14 * k, Y, 40 * k]];
    if (zombie) {
      poly(g, q, '#7bd83a'); g.save(); g.globalCompositeOperation = 'lighter'; poly(g, q, 'rgba(190,255,90,.55)', null); g.restore();
      seg(g, [cx - 16 * k, Y, 18 * k], [cx + 16 * k, Y, 42 * k], '#6a4a2a', 4 * k); seg(g, [cx - 16 * k, Y, 40 * k], [cx + 16 * k, Y, 22 * k], '#5a3d22', 4 * k);
    } else { poly(g, q, C.win, '#efe8d6', 2.5); seg(g, [cx, Y, 20 * k], [cx, Y, 40 * k], '#efe8d6', 1.6); }
  }
  // porta na face +x
  { const q = [[X, 13 * k, 0], [X, -13 * k, 0], [X, -13 * k, 36 * k], [X, 13 * k, 36 * k]];
    poly(g, q, C.door);
    if (zombie) { g.save(); g.globalCompositeOperation = 'lighter'; const [a, b] = P(X, 0, 12 * k); const gr = g.createRadialGradient(a, b, 0, a, b, 26 * k); gr.addColorStop(0, 'rgba(160,255,70,.55)'); gr.addColorStop(1, 'rgba(160,255,70,0)'); g.fillStyle = gr; g.fillRect(a - 30 * k, b - 30 * k, 60 * k, 60 * k); g.restore(); seg(g, [X, 16 * k, 30 * k], [X, -16 * k, 8 * k], '#6a4a2a', 4 * k); }
    else { const [a, b] = P(X, -8 * k, 18 * k); g.fillStyle = '#d9b44a'; g.beginPath(); g.arc(a, b, 2 * k, 0, 7); g.fill(); }
  }
  // telhado
  poly(g, [[-X - ov, 0, h + rh], [X + ov, 0, h + rh], [X + ov, -Y - ov, h - ov * 0.6], [-X - ov, -Y - ov, h - ov * 0.6]], C.roofS);
  poly(g, [[-X - ov, 0, h + rh], [X + ov, 0, h + rh], [X + ov, Y + ov, h - ov * 0.6], [-X - ov, Y + ov, h - ov * 0.6]], C.roof);
  g.save(); g.globalAlpha = 0.35; for (let t = 0.2; t < 1; t += 0.2) { const yy = (Y + ov) * t, zz = h + rh - (rh + ov * 0.6) * t; seg(g, [-X - ov, yy, zz], [X + ov, yy, zz], INK, 1.2); } g.restore();
  seg(g, [-X - ov, 0, h + rh], [X + ov, 0, h + rh], INK, 3);
  if (zombie) {
    // buraco no telhado, gosma escorrendo e musgo
    poly(g, [[-10 * k, 16 * k, h + rh * 0.55], [22 * k, 14 * k, h + rh * 0.6], [26 * k, 30 * k, h + rh * 0.25], [-4 * k, 34 * k, h + rh * 0.2]], '#090605', INK, 1.5);
    g.fillStyle = 'rgba(120,200,40,.85)';
    for (let i = 0; i < 7; i++) { const x = -X + (i + 0.5) * (w / 7), L = (6 + ((i * 37) % 13)) * k, [a, b] = P(x, Y + ov, h - ov * 0.6); g.beginPath(); g.ellipse(a, b + L / 2, 2.4 * k, L / 2 + 2, 0, 0, 7); g.fill(); }
    g.fillStyle = 'rgba(70,110,30,.55)'; for (let i = 0; i < 9; i++) { const [a, b] = P(-X + ((i * 53) % w), Y, (i * 7) % 14); g.beginPath(); g.ellipse(a, b, 9 * k, 4 * k, 0, 0, 7); g.fill(); }
    // ossos e tábuas soltas na frente
    seg(g, [X + 22 * k, 30 * k, 0], [X + 40 * k, 6 * k, 0], '#6a4a2a', 5 * k); seg(g, [X + 10 * k, Y + 20 * k, 0], [X + 30 * k, Y + 26 * k, 0], '#ddd6c0', 3 * k);
  } else {
    // chaminé
    box(g, -X * 0.5 - 8 * k, -10 * k, -X * 0.5 + 8 * k, 4 * k, h + rh * 0.4, h + rh + 14 * k, '#5a5248', '#8a7e70', '#6e6458');
  }
}
function drawRubble(g, k = 1) {
  g.save(); g.globalAlpha = 0.5; poly(g, [[-70 * k, 60 * k, 0], [80 * k, 60 * k, 0], [80 * k, -60 * k, 0], [-70 * k, -60 * k, 0]], '#0d0907', null); g.restore();
  for (let i = 0; i < 9; i++) { const x = ((i * 47) % 110 - 55) * k, y = ((i * 31) % 90 - 45) * k; box(g, x - 12 * k, y - 8 * k, x + 12 * k, y + 8 * k, 0, (6 + (i % 4) * 5) * k, '#2a1d14', '#3a2a1c', '#21160f'); }
  for (let i = 0; i < 6; i++) { const a = i * 1.1, x = Math.cos(a) * 40 * k, y = Math.sin(a) * 34 * k; seg(g, [x - 30 * k, y, 6 * k], [x + 26 * k, y + 10 * k, 22 * k], '#1a120c', 6 * k); seg(g, [x - 30 * k, y, 6 * k], [x + 26 * k, y + 10 * k, 22 * k], '#4a3422', 3 * k); }
}
// Guarita (ou posto de rádio): back = pernas, plataforma e parapeito de trás; front = parapeito da frente
function drawTower(g, part, radio) {
  const L = 34, S = 44, Z = 74, sand = '#b9a476', sandS = '#8f7c54', sandT = '#d3c193';
  if (part === 'back') {
    g.save(); g.globalAlpha = 0.3; poly(g, [[-S, S, 0], [S + 70, S, 0], [S + 70, -S - 40, 0], [-S, -S - 40, 0]], '#000', null); g.restore();
    for (const [x, y] of [[-L, -L], [L, -L], [-L, L], [L, L]]) { seg(g, [x, y, 0], [x, y, Z], INK, 8); seg(g, [x, y, 0], [x, y, Z], '#6b4b2c', 5); }
    for (const [p, q] of [[[-L, L, 8], [L, L, Z - 8]], [[L, L, 8], [-L, L, Z - 8]], [[L, L, 8], [L, -L, Z - 8]], [[L, -L, 8], [L, L, Z - 8]]]) { seg(g, p, q, INK, 5); seg(g, p, q, '#7a5734', 3); }
    // escada
    seg(g, [S + 26, 8, 0], [S, 8, Z], INK, 4); seg(g, [S + 26, -8, 0], [S, -8, Z], INK, 4);
    for (let i = 1; i < 7; i++) { const t = i / 7; seg(g, [S + 26 - 26 * t, 8, Z * t], [S + 26 - 26 * t, -8, Z * t], '#7a5734', 2.5); }
    box(g, -S, -S, S, S, Z - 8, Z, '#8a6a44', '#6b4f30', '#5a4128');
    g.save(); g.globalAlpha = 0.3; for (let i = -S + 11; i < S; i += 11) seg(g, [i, -S, Z], [i, S, Z], INK, 1); g.restore();
    box(g, -S, -S, S, -S + 9, Z, Z + 18, sandT, sand, sandS); box(g, -S, -S, -S + 9, S, Z, Z + 18, sandT, sand, sandS);
    if (radio) {
      seg(g, [-S + 4, -S + 4, Z], [-S + 4, -S + 4, Z + 150], INK, 5); seg(g, [-S + 4, -S + 4, Z], [-S + 4, -S + 4, Z + 150], '#9aa0a0', 2.5);
      for (let i = 1; i < 6; i++) { const z = Z + i * 25; seg(g, [-S - 6, -S + 4, z - 12], [-S + 14, -S + 4, z], '#9aa0a0', 1.4); }
      const [a, b] = P(-S + 4, -S + 4, Z + 120); g.fillStyle = '#d8dad0'; g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.ellipse(a + 12, b, 13, 8, -0.3, 0, 7); g.fill(); g.stroke();
    } else { seg(g, [-S + 4, -S + 4, Z], [-S + 4, -S + 4, Z + 92], INK, 4); seg(g, [-S + 4, -S + 4, Z], [-S + 4, -S + 4, Z + 92], '#bcb6a2', 2); }
  } else {
    box(g, -S, S - 9, S, S, Z, Z + 18, sandT, sand, sandS); box(g, S - 9, -S, S, S, Z, Z + 18, sandT, sand, sandS);
    g.save(); g.globalAlpha = 0.35; for (let i = -S + 12; i < S; i += 14) { seg(g, [i, S, Z + 9], [i + 7, S, Z + 9], INK, 1); seg(g, [S, i, Z + 9], [S, i + 7, Z + 9], INK, 1); } g.restore();
  }
}
// Imagens assadas (1 por modelo e resolução)
const CACHE = new Map();
function baked(key, dpr, W0, H0, ox, oy, fn) {
  const k = key + '|' + dpr; let e = CACHE.get(k); if (e) return e;
  const c = document.createElement('canvas'); c.width = Math.ceil(W0 * dpr); c.height = Math.ceil(H0 * dpr);
  const g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(ox, oy); g.lineCap = 'round'; fn(g);
  e = { c, ox, oy, w: W0, h: H0 }; CACHE.set(k, e); return e;
}

// ---------------------------------------------------------------- clima e tipos de missão
export const World2 = {
  // ---------- montagem (chamada no reset do mapa, com o gerador com semente ativo)
  setupStructures(M, rnd0) {
    const out = [];
    for (const [x, y, v] of M.houses || []) out.push({ type: 'house', v: v || 0, x, y, r: 64, solid: true, struct: true });
    for (const [x1, y1, x2, y2] of M.fences || []) {
      const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(1, Math.round(L / 70));
      for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, ax = x1 + (x2 - x1) * a, ay = y1 + (y2 - y1) * a, bx = x1 + (x2 - x1) * b, by = y1 + (y2 - y1) * b; out.push({ type: 'fence', x: (ax + bx) / 2, y: (ay + by) / 2, x1: ax, y1: ay, x2: bx, y2: by, r: 14, hp: 22, crush: true, struct: true }); }
    }
    if (M.outpost) out.push({ type: 'tower', x: M.outpost[0], y: M.outpost[1], r: 52, solid: true, struct: true });
    if (M.base) out.push({ type: 'tower', radio: true, x: M.base[0], y: M.base[1], r: 52, solid: true, struct: true });
    return out;
  },
  // blobs de terra batida em volta das construções (quintal, pátio da guarita)
  structBlobs(M) {
    const B = [];
    for (const [x, y] of M.houses || []) B.push({ x, y, r: 95 });
    if (M.outpost) B.push({ x: M.outpost[0], y: M.outpost[1], r: 150 });
    if (M.base) B.push({ x: M.base[0], y: M.base[1], r: 230 });
    if (M.quartel) { const [qx, qy] = M.quartel.at; B.push({ x: qx, y: qy, r: 420 }, { x: qx + 380, y: qy + 380, r: 330 }); }
    return B;
  },
  nearStruct(x, y, M) {
    for (const [hx, hy] of M.houses || []) if (Math.hypot(hx - x, hy - y) < 130) return true;
    if (M.outpost && Math.hypot(M.outpost[0] - x, M.outpost[1] - y) < 230) return true;
    if (M.quartel && Math.hypot(M.quartel.at[0] - x, M.quartel.at[1] - y) < 900) return true;
    if (M.tut) { for (const [dx, dy] of M.tut.dummies) if (Math.hypot(dx - x, dy - y) < 120) return true; if (Math.hypot(M.tut.move[0] - x, M.tut.move[1] - y) < 140) return true; }
    if (M.base && Math.hypot(M.base[0] - x, M.base[1] - y) < (M.clear || 260)) return true;
    for (const [x1, y1, x2, y2] of M.fences || []) { const dx = x2 - x1, dy = y2 - y1, l2 = dx * dx + dy * dy || 1, t = clamp(((x - x1) * dx + (y - y1) * dy) / l2, 0, 1); if (Math.hypot(x1 + dx * t - x, y1 + dy * t - y) < 55) return true; }
    return false;
  },
  setupMission(M, rnd0) {
    const T = M.type;
    this.convoy = []; this.base = null; this.holdT = 0; this.siegeTot = 0; this.tut = null; this.defs = []; this.quartel = null; this.trainLoco = null;
    if (T === 'tutorial') this.setupTutorial(M);
    if (T === 'resgate') { const [sx, sy] = M.squad || [1250, 1150]; for (let i = 0; i < 5; i++) this.allies.push({ x: sx - i * 22, y: sy + i * 18, hp: 60, a: -Math.PI * 0.75, cd: rnd0(0, 1), freed: false, walk: 0, v: i % 4 }); }
    if (T === 'guarita' && M.outpost) { const [ox, oy] = M.outpost; [[-18, -16], [16, -20], [-14, 18], [20, 14]].forEach(([dx, dy], i) => this.allies.push({ x: ox + dx, y: oy + dy, z: 76, stay: true, hp: 60, a: Math.PI * 0.25, cd: rnd0(0, 1), freed: false, walk: 0, v: i % 4 })); }
    if (T === 'defesa' && M.base) { this.base = { x: M.base[0], y: M.base[1], hp: M.base[2] || 500, max: M.base[2] || 500, r: 60 }; this.holdT = M.hold || 180; }
    if (T === 'comboio' || T === 'trem') {
      // pontos da estrada por distância percorrida (o comboio/trem anda sobre ela)
      const cum = [0]; for (let i = 1; i < ROAD.length; i++) cum.push(cum[i - 1] + Math.hypot(ROAD[i].x - ROAD[i - 1].x, ROAD[i].y - ROAD[i - 1].y));
      this.roadCum = cum; this.roadLen = cum[cum.length - 1];
    }
    if (T === 'trem') this.setupTrain(M, rnd0);
    if (T === 'comboio' && M.convoy) {
      const C = M.convoy; (C.kinds || ['abrams', 'leopard', 'challenger']).forEach((kind, i) => {
        const s = (C.lead || 500) - i * (C.gap || 170), p = this.roadAt(s);
        this.convoy.push({ i, kind, R: new TankRenderer(kind, 30, 40), s, sEnd: this.roadLen - 90 - i * 150, hp: 160, max: 160, alive: true, arrived: false, cd: rnd0(0, 0.3), v: 0,
          t: { x: p.x, y: p.y, a: p.a, ta: p.a, v: 0, turnVel: 0, recoil: 0, tread: 0, tp: 0, hit: 0, eq: 0, pod: false, hp: 100 } });
      });
    }
  },
  // hordas que ficam em volta de um ponto (guarita / Casa-Mãe) sem alcançar ninguém lá dentro
  setupSiege(M) {
    const add = (x, y, n, r0, r1) => { for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + Math.random() * 0.3, R = rnd(r0, r1); this.spawnZombie(x + Math.cos(a) * R, y + Math.sin(a) * R); const z = this.zombies[this.zombies.length - 1]; z.sg = { x, y, R, a, dir: Math.random() < 0.5 ? -1 : 1 }; z.sgo = true; } };
    if (M.type === 'guarita' && M.outpost) add(M.outpost[0], M.outpost[1], M.siege || 26, 215, 330);
    if (M.guards) add(M.guards[0], M.guards[1], M.guards[2] || 18, 150, 260);
    this.siegeTot = this.zombies.filter((z) => z.sgo).length;
  },
  roadAt(s) {
    const cum = this.roadCum; s = clamp(s, 0, this.roadLen);
    let i = 1; while (i < cum.length - 1 && cum[i] < s) i++;
    const a = ROAD[i - 1], b = ROAD[i], k = (s - cum[i - 1]) / Math.max(1, cum[i] - cum[i - 1]);
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, a: Math.atan2(b.y - a.y, b.x - a.x) };
  },

  // ---------- regras por quadro (anfitrião / local)
  nestActive(n) {
    if (this.mission.type === 'tutorial') return false;
    if (this.mission.type === 'defesa') return true;
    if (this.nearestPlayer(n, 950)) return true;
    return this.convoy.some((c) => c.alive && dist(c.t, n) < 900);
  },
  spawnCenters(alive) {
    if (this.base) return { list: [this.base], d0: 1050, d1: 1350 };
    const list = alive.map((p) => p.t); for (const c of this.convoy) if (c.alive && !c.arrived) list.push(c.t);
    return { list, d0: 720, d1: 980 };
  },
  // a horda da guarita circula em volta da cerca; só parte para cima quando um tanque chega perto ou leva tiro
  siegeStep(z, dt) {
    const S = z.sg;
    if (z.hp < z.max || this.nearestPlayer(z, 430)) { z.sg = null; return false; }
    S.a += dt * 0.1 * S.dir; const tx = S.x + Math.cos(S.a) * S.R, ty = S.y + Math.sin(S.a) * S.R, d = Math.hypot(tx - z.x, ty - z.y);
    if (d > 10) { const a = Math.atan2(ty - z.y, tx - z.x); z.a = a; const v = Math.min(d, z.sp * 0.45 * dt); z.x += Math.cos(a) * v; z.y += Math.sin(a) * v; z.walk += dt * z.sp * 0.45 / 8; }
    else z.a = Math.atan2(S.y - z.y, S.x - z.x);
    return true;
  },
  zTarget(z) {
    let best = null, bd = 1e9;
    for (const q of this.players) if (q.alive && !q.gone) { const d = dist(z, q.t); if (d < bd) { bd = d; best = { tgt: q.t, tgtP: q, kind: 'p', range: 48 + z.r }; } }
    for (const a of this.allies) if (a.hp > 0 && ((a.freed && !a.stay) || a.guard)) { const d = dist(z, a); if (d < bd) { bd = d; best = { tgt: a, kind: 'a', range: 14 + z.r }; } }
    for (const c of this.convoy) if (c.alive && !c.gone) { const d = dist(z, c.t); if (d < bd) { bd = d; best = { tgt: c.t, kind: 'c', ref: c, range: (c.train ? 46 : 50) + z.r }; } }
    for (const d0 of this.defs) if (d0.alive) { const d = dist(z, d0.t); if (d < bd) { bd = d; best = { tgt: d0.t, kind: 'd', ref: d0, range: 50 + z.r }; } }
    if (this.base && this.base.hp > 0) { const d = dist(z, this.base); if (d * 0.55 < bd) { bd = d; best = { tgt: this.base, kind: 'b', range: 62 + z.r }; } }
    if (best) best.bd = dist(z, best.tgt);
    return best;
  },
  zHit(T, z) {
    const brute = z.type === 'brute';
    if (T.kind === 'p') this.damageTank(T.tgtP, brute ? 9 : 3);
    else if (T.kind === 'c') this.hurtConvoy(T.ref, brute ? 9 : 3);
    else if (T.kind === 'd') this.hurtDef(T.ref, brute ? 9 : 3);
    else if (T.kind === 'b') { this.base.hp = Math.max(0, this.base.hp - (brute ? 16 : 5)); this.e({ k: 'bh' }); }
    else T.tgt.hp -= brute ? 25 : 10;
  },
  shotHitsExtra(e) {
    for (const c of this.convoy) if (c.alive && !c.gone && dist(e, c.t) < 40) { e.life = 0; this.hurtConvoy(c, 6); return; }
    for (const d of this.defs) if (d.alive && dist(e, d.t) < 40) { e.life = 0; this.hurtDef(d, 6); return; }
    if (this.base && this.base.hp > 0 && dist(e, this.base) < 60) { e.life = 0; this.base.hp = Math.max(0, this.base.hp - 5); }
  },
  hurtConvoy(c, d) {
    if (c.train) return this.hurtTrain(c, d);
    if (!c.alive) return; c.hp -= d; c.t.hit = 0.2;
    if (c.hp <= 0) { c.hp = 0; c.alive = false; this.say('comboio_perda', 0, false); this.explode(c.t.x, c.t.y, 130, 0, true); for (const q of this.players) this.setToast(q, 'UM TANQUE DO COMBOIO FOI DESTRUÍDO!', '#ff8a7a', 3); }
  },
  updateConvoy(dt) {
    if (this.trainLoco) return this.updateTrain(dt);
    if (!this.convoy.length) return;
    const C = this.mission.convoy || {}, live = this.convoy.filter((c) => c.alive && !c.arrived);
    const mid = live[Math.floor(live.length / 2)];
    this.convoyWait = !!mid && !this.nearestPlayer(mid.t, 820);
    for (const c of this.convoy) {
      if (!c.alive) { if (Math.random() < dt * 3) this.parts.push({ x: c.t.x + rnd(-20, 20), y: c.t.y + rnd(-20, 20), z: 20, vx: rnd(-8, 8), vy: rnd(-8, 8), vz: 30, life: 2.5, max: 2.5, k: 'smoke', s: rnd(14, 24) }); continue; }
      const t = c.t; t.hit = Math.max(0, t.hit - dt);
      // anda pela estrada; para se a escolta ficou longe, se o da frente está perto ou se há zumbi bloqueando
      let want = C.speed || 60;
      const ahead = this.convoy.filter((o) => o.alive && o.s > c.s).sort((a, b) => a.s - b.s)[0];
      if (this.convoyWait || c.s >= c.sEnd || (ahead && ahead.s - c.s < (C.gap || 170) * 0.8)) want = 0;
      for (const z of this.zombies) { if (Math.abs(z.x - t.x) > 110 || Math.abs(z.y - t.y) > 110) continue; const dx = z.x - t.x, dy = z.y - t.y; if (Math.hypot(dx, dy) < 95 && (dx * Math.cos(t.a) + dy * Math.sin(t.a)) > 20) { want = 0; break; } }
      c.v += (want - c.v) * Math.min(1, dt * 1.5); c.s += c.v * dt; t.v = c.v; t.tread += c.v * dt;
      const p = this.roadAt(c.s); t.x = p.x; t.y = p.y; t.a += angDiff(t.a, p.a) * Math.min(1, dt * 3);
      if (Math.abs(c.v) > 20 && Math.random() < dt * 10) this.parts.push({ x: t.x - Math.cos(t.a) * 50, y: t.y - Math.sin(t.a) * 50, z: 4, vx: rnd(-20, 20), vy: rnd(-20, 20), vz: 14, life: 1, max: 1, k: 'dust', s: rnd(10, 16) });
      if (c.s >= c.sEnd && c.v < 5 && !c.arrived) { c.arrived = true; this.addScore(500); }
      // torre e metralhadora coaxial
      let tg = null, bd = 430; for (const z of this.zombies) { if (z.hp <= 0 || Math.abs(z.x - t.x) > 430) continue; const d = dist(z, t); if (d < bd) { bd = d; tg = z; } }
      const aim = tg ? Math.atan2(tg.y - t.y, tg.x - t.x) : t.a; t.ta += clamp(angDiff(t.ta, aim), -dt * 2, dt * 2);
      c.cd -= dt;
      if (tg && c.cd <= 0 && Math.abs(angDiff(t.ta, aim)) < 0.25) { c.cd = 0.17; Sound.allyShot(this.ear(t.x, t.y, 900)); this.bullets.push({ x: t.x + Math.cos(t.ta) * 40, y: t.y + Math.sin(t.ta) * 40, a: t.ta + rnd(-0.06, 0.06), v: 950, life: 0.5, dmg: 8, ally: true }); }
    }
  },
  // empurra o tanque do jogador para fora dos tanques do comboio
  convoyPush(nx, ny, t) {
    for (const c of [...this.convoy, ...this.defs]) { if (!c.alive || c.gone) continue; const dx = nx - c.t.x, dy = ny - c.t.y, d = Math.hypot(dx, dy); if (d < 82 && d > 0) { const k = (82 - d) / d; nx += dx * k; ny += dy * k; t.v *= 0.85; } }
    return [nx, ny];
  },
  objectives(nestsLeft, dt) {
    const M = this.mission, T = M.type, tot = this.nests.length, done = tot - nestsLeft;
    if (T === 'tutorial') return this.tutorialStep(dt);
    if (T === 'trem') return this.trainObjectives(dt);
    if (T === 'destruir') {
      this.progress = done / tot;
      const mom = this.nests.find((n) => n.big && n.hp > 0);
      this.phase = mom && nestsLeft === 1 ? 'Destrua a CASA-MÃE!' : `Destrua as casas dos zumbis (${done}/${tot})`;
      if (nestsLeft === 0) { this.addScore(3000); this.finish('victory'); }
      return;
    }
    if (T === 'guarita') {
      const left = this.zombies.filter((z) => z.sgo && z.hp > 0).length;
      this.progress = (done / tot) * 0.6 + (this.siegeTot ? (1 - left / this.siegeTot) * 0.4 : 0.4);
      if (nestsLeft === 0 && left > 0) this.say('casas_ok');
      this.phase = nestsLeft > 0 ? `Destrua as casas (${done}/${tot}) · horda: ${left}` : left > 0 ? `Limpe a horda da guarita (${left})` : 'Soldados livres!';
      if (nestsLeft === 0 && left === 0) { this.addScore(2500 + this.allies.filter((a) => a.hp > 0).length * 400); this.finish('victory'); }
      return;
    }
    if (T === 'comboio') {
      const alive = this.convoy.filter((c) => c.alive), arr = alive.filter((c) => c.arrived).length;
      if (!alive.length) return this.finish('defeat');
      this.progress = clamp(alive.reduce((s, c) => s + c.s / c.sEnd, 0) / alive.length, 0, 1);
      this.phase = `Escolte o comboio (${alive.length}/${this.convoy.length})` + (this.convoyWait ? ' · esperando você' : '');
      if (this.convoyWait && this.t > 8 && this.t - this.rWait > 30) { this.rWait = this.t; this.say('comboio_espera', 0, false); }
      if (arr === alive.length) { this.addScore(2000 + alive.length * 800); this.finish('victory'); }
      return;
    }
    if (T === 'defesa') {
      const b = this.base; this.holdT = Math.max(0, this.holdT - dt);
      if (b.hp <= 0) { this.explode(b.x, b.y, 160, 0, true); return this.finish('defeat'); }
      if (b.hp < b.max * 0.5) this.say('posto_ataque'); if (this.holdT <= 60) this.say('um_minuto');
      const s = Math.ceil(this.holdT); this.phase = `Defenda o posto de rádio ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} · ${Math.round(b.hp / b.max * 100)}%`;
      this.progress = 1 - this.holdT / (M.hold || 180);
      if (this.holdT <= 0) { this.addScore(2500 + Math.round(b.hp / b.max * 2000)); this.finish('victory'); }
      return;
    }
    // resgate: destruir ninhos → resgatar → escoltar até a extração
    const freed = this.allies.filter((a) => a.freed && a.hp > 0).length, living = this.allies.filter((a) => a.hp > 0).length;
    if (living === 0) return this.finish('defeat');
    const near = this.nearestPlayer(this.extract); const dEx = near ? dist(near.t, this.extract) : 9999;
    if (nestsLeft === 0) this.say('ninhos_ok'); if (nestsLeft === 0 && freed === living) this.say('resgatados');
    if (nestsLeft > 0) this.phase = `Destrua os ninhos (${done}/${tot})`;
    else if (freed < living) this.phase = 'Resgate o esquadrão aliado';
    else { this.phase = 'Escolte até a extração'; if (dEx < 150) { this.addScore(2000 + living * 500); this.finish('victory'); } }
    this.progress = done / tot * 0.5 + (living ? freed / living : 0) * 0.2 + (nestsLeft === 0 && freed === living ? 0.3 * (1 - clamp(dEx / 2500, 0, 1)) : 0);
  },
  // fala da Central quando uma casa/ninho cai
  nestRadio() {
    if (this.versus || this.mission.type === 'tutorial') return;
    const left = this.nests.filter((n) => n.hp > 0);
    if (left.length === 1 && left[0].big) return this.say('so_a_mae');
    if (left.length > 0) this.say('alvo_' + (1 + (this.nests.length - left.length - 1) % 3), 0.3, false);
  },
  // alvo da seta na borda da tela
  objTarget(t) {
    if (this.mission.type === 'tutorial') return this.tutTarget();
    const T = this.mission.type, nest = this.nests.filter((n) => n.hp > 0).sort((a, b) => dist(a, t) - dist(b, t))[0];
    if (T === 'comboio') { const c = this.convoy.filter((c) => c.alive && !c.arrived).sort((a, b) => b.s - a.s)[0]; if (c && dist(c.t, t) > 700) return c.t; return nest || (c && c.t) || this.extract; }
    if (T === 'trem') { const L = this.trainLoco; if (!this.trainArr) return L && dist(L.t, t) > 700 ? L.t : nest || this.quartel; const z = this.zombies.filter((z) => z.fin && z.hp > 0).sort((a, b) => dist(a, t) - dist(b, t))[0]; return z && dist(z, t) > 500 ? z : this.quartel; }
    if (T === 'defesa') return this.base && dist(this.base, t) > 900 ? this.base : nest || this.base;
    if (T === 'guarita') return nest || { x: this.mission.outpost[0], y: this.mission.outpost[1] };
    return nest || this.allies.find((a) => a.hp > 0 && !a.freed) || this.extract;
  },
  rescuedInfo() {
    const T = this.mission.type;
    if (T === 'comboio') return { rescued: this.convoy.filter((c) => c.alive).length, rescuedOf: this.convoy.length, rescuedLabel: 'Tanques do comboio' };
    if (T === 'trem') { const w = this.convoy.filter((c) => !c.loco); return { rescued: w.filter((c) => c.alive).length, rescuedOf: w.length, rescuedLabel: 'Vagões de equipamento' }; }
    if (T === 'resgate' || T === 'guarita') return { rescued: this.allies.filter((a) => a.hp > 0).length, rescuedOf: this.allies.length, rescuedLabel: 'Aliados vivos' };
    if (T === 'defesa') return { rescued: Math.round(this.base.hp / this.base.max * 100), rescuedOf: 100, rescuedLabel: 'Posto de rádio (%)' };
    return null;
  },
  sideFx(dt) {
    // casas zumbis danificadas soltam fumaça
    for (const n of this.nests) if (n.hp > 0 && n.hp < n.max * 0.6 && Math.random() < dt * 4) this.parts.push({ x: n.x + rnd(-30, 30), y: n.y + rnd(-30, 30), z: 70, vx: rnd(-8, 8), vy: rnd(-8, 8), vz: 30, life: 2.4, max: 2.4, k: n.hp < n.max * 0.3 ? 'smoke' : 'smokeW', s: rnd(14, 22) });
  },

  // ---------- rede
  snapExtra() {
    const r = Math.round, r2 = (v) => Math.round(v * 100) / 100;
    return { C: this.convoy.map((c) => [r(c.t.x), r(c.t.y), r2(c.t.a), r2(c.t.ta), r(c.hp), c.alive ? 1 : 0, r(c.v), r2(c.fade ?? 1)]), BH: this.base ? r(this.base.hp) : 0, D: this.defs.map((d) => [r2(d.t.ta), r(d.hp), d.alive ? 1 : 0]) };
  },
  applyExtra(s) {
    (s.C || []).forEach(([x, y, a, ta, hp, al, v, fd], i) => { const c = this.convoy[i]; if (!c) return; c.tx = x; c.ty = y; c.t.a = a; c.t.ta = ta; c.hp = hp; c.alive = !!al; c.v = v; if (fd !== undefined) { c.fade = fd; c.gone = fd <= 0; } });
    (s.D || []).forEach(([ta, hp, al], i) => { const d = this.defs[i]; if (!d) return; d.t.ta = ta; d.hp = hp; d.alive = !!al; });
    if (this.base && s.BH !== undefined) this.base.hp = s.BH;
  },
  clientExtra(dt) {
    const k = Math.min(1, dt * 12);
    for (const c of this.convoy) if (c.tx !== undefined) { c.t.x += (c.tx - c.t.x) * k; c.t.y += (c.ty - c.t.y) * k; c.t.tread += (c.v || 0) * dt; }
  },

  // ---------- desenho
  drawStruct(g, p, s, list) {
    const dpr = this.dpr;
    if (p.type === 'fence') {
      list.push({ d: p.x + p.y, f: () => {
        const a = this.iso(p.x1, p.y1), b = this.iso(p.x2, p.y2); g.lineCap = 'round';
        for (const z of [9, 19]) { g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.moveTo(a.x, a.y - z); g.lineTo(b.x, b.y - z); g.stroke(); g.strokeStyle = '#8a6440'; g.lineWidth = 2.6; g.stroke(); }
        for (const q of [a, b]) { g.strokeStyle = INK; g.lineWidth = 6; g.beginPath(); g.moveTo(q.x, q.y + 1); g.lineTo(q.x, q.y - 27); g.stroke(); g.strokeStyle = '#6b4a2a'; g.lineWidth = 3.4; g.stroke(); }
      } });
      return;
    }
    if (p.type === 'house') {
      const B = baked('H' + p.v, dpr, 270, 250, 130, 170, (bg) => drawHouse(bg, HOUSE[p.v % 3], false));
      list.push({ d: p.x + p.y, f: () => g.drawImage(B.c, Math.round(s.x - B.ox), Math.round(s.y - B.oy), B.w, B.h) });
      return;
    }
    if (p.type === 'tower') {
      const back = baked('TB' + (p.radio ? 1 : 0), dpr, 240, 360, 110, 300, (bg) => drawTower(bg, 'back', p.radio));
      const front = baked('TF', dpr, 240, 360, 110, 300, (bg) => drawTower(bg, 'front', p.radio));
      const d = p.x + p.y;
      list.push({ d: d - 1, f: () => g.drawImage(back.c, Math.round(s.x - back.ox), Math.round(s.y - back.oy), back.w, back.h) });
      list.push({ d: d + 1, f: () => {
        g.drawImage(front.c, Math.round(s.x - front.ox), Math.round(s.y - front.oy), front.w, front.h);
        if (p.radio) {
          const on = Math.sin(this.t * 4) > 0, lp = this.iso(p.x - 40, p.y - 40, 224);
          if (on) { g.globalCompositeOperation = 'lighter'; g.drawImage(this.A.fx.glow, lp.x - 16, lp.y - 16, 32, 32); g.globalCompositeOperation = 'source-over'; }
          g.fillStyle = on ? '#ff4030' : '#601810'; g.beginPath(); g.arc(lp.x, lp.y, 3, 0, 7); g.fill();
          if (this.base) { const bw = 90, by = s.y - 135; this.hpBar(g, s.x, by, bw, 'POSTO DE RÁDIO', this.base.hp / this.base.max, '#7fd6ff', '#2a7fb8'); }
        } else {
          // bandeira tremulando
          const fp = this.iso(p.x - 40, p.y - 40, 166); g.fillStyle = '#4f7a2c'; g.strokeStyle = INK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(fp.x, fp.y);
          for (let i = 0; i <= 6; i++) g.lineTo(fp.x + i * 5, fp.y + Math.sin(this.t * 6 + i) * 2.5 + 2); for (let i = 6; i >= 0; i--) g.lineTo(fp.x + i * 5, fp.y + 16 + Math.sin(this.t * 6 + i) * 2.5); g.closePath(); g.fill(); g.stroke();
        }
      } });
    }
  },
  // casa dos zumbis (missões com nestStyle 'casa')
  drawZHouse(g, n, s) {
    const k = n.big ? 1.5 : 1, dpr = this.dpr;
    if (n.hp <= 0) { const R = baked('ZR' + k, dpr, 300 * k, 220 * k, 150 * k, 110 * k, (bg) => drawRubble(bg, k)); g.drawImage(R.c, Math.round(s.x - R.ox), Math.round(s.y - R.oy), R.w, R.h);
      g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const x = s.x + Math.cos(i * 1.7 + this.t) * 26 * k, y = s.y + Math.sin(i * 1.7) * 10 * k; g.fillStyle = `rgba(255,${100 + i * 20},30,${0.25 + Math.sin(this.t * 5 + i) * 0.12})`; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; return; }
    const B = baked('ZH' + k, dpr, 290 * k, 260 * k, 140 * k, 180 * k, (bg) => drawHouse(bg, ZH, true, k));
    if (n.hit > 0) { g.save(); g.translate(rnd(-2, 2), 0); }
    g.drawImage(B.c, Math.round(s.x - B.ox), Math.round(s.y - B.oy), B.w, B.h);
    if (n.hit > 0) g.restore();
    // brilho pulsando nas janelas
    g.globalCompositeOperation = 'lighter'; const p = 0.35 + Math.sin(this.t * 3 + n.x) * 0.2;
    for (const cx of [-60 * 0.55 * k, 60 * 0.35 * k]) { const w = this.iso(n.x + cx, n.y + 46 * k, 30 * k); g.globalAlpha = p; g.drawImage(this.A.fx.glow, w.x - 26 * k, w.y - 22 * k, 52 * k, 44 * k); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    if (n.hp < n.max * 0.35) { g.globalCompositeOperation = 'lighter'; const f = this.iso(n.x, n.y, 100 * k); const sz = 40 + Math.sin(this.t * 13) * 8; g.drawImage(this.A.fx.fire, f.x - sz / 2, f.y - sz / 2, sz, sz); g.globalCompositeOperation = 'source-over'; }
    this.hpBar(g, s.x, s.y - 150 * k, n.big ? 110 : 80, n.big ? 'CASA-MÃE' : 'CASA ZUMBI', n.hp / n.max, '#ff6a5a', '#b02418');
  },
  hpBar(g, x, y, bw, label, v, c1, c2) {
    g.fillStyle = 'rgba(10,12,8,.82)'; g.strokeStyle = 'rgba(150,162,104,.6)'; g.lineWidth = 1.2; g.beginPath(); g.roundRect ? g.roundRect(x - bw / 2 - 6, y - 15, bw + 12, 27, 6) : g.rect(x - bw / 2 - 6, y - 15, bw + 12, 27); g.fill(); g.stroke();
    g.font = `700 10px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = '#ffe6d8'; g.fillText(label, x, y - 3);
    g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(x - bw / 2, y + 1, bw, 7); const gr = g.createLinearGradient(0, y + 1, 0, y + 8); gr.addColorStop(0, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.fillRect(x - bw / 2, y + 1, bw * clamp(v, 0, 1), 7);
  },
  drawConvoy(g, list, inView) {
    this.drawDefs(g, list, inView);
    for (const c of this.convoy) {
      const s = this.iso(c.t.x, c.t.y); if (!inView(s, 170, 170)) continue;
      if (c.train) { if (!c.gone) list.push({ d: c.t.x + c.t.y, f: () => this.drawTrainCar(g, c, s) }); continue; }
      list.push({ d: c.t.x + c.t.y, f: () => {
        if (!c.alive) { g.fillStyle = 'rgba(12,8,6,.75)'; g.beginPath(); g.ellipse(s.x, s.y, 46, 22, 0, 0, 7); g.fill(); return; }
        c.R.draw(g, c.t, s.x, s.y, this.dpr, this.t);
        const bw = 44, y = s.y - 78; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(s.x - bw / 2 - 1, y - 1, bw + 2, 6); g.fillStyle = c.hp / c.max > 0.4 ? '#6fd3ff' : '#ff6a5a'; g.fillRect(s.x - bw / 2, y, bw * c.hp / c.max, 4);
        g.font = `800 9px ${FONT}`; g.textAlign = 'center'; g.fillStyle = '#bfefff'; g.strokeStyle = 'rgba(0,0,0,.8)'; g.lineWidth = 3; g.strokeText('COMBOIO', s.x, y - 4); g.fillText('COMBOIO', s.x, y - 4);
      } });
    }
  },
  drawMiniExtra(g, mp) {
    for (const d of this.defs) if (d.alive) { const [a, b] = mp(d.t); g.fillStyle = '#8ff07a'; g.fillRect(a - 2.5, b - 2.5, 5, 5); }
    if (this.quartel) { const [a, b] = mp(this.quartel); g.strokeStyle = '#8ff07a'; g.lineWidth = 1.6; g.strokeRect(a - 6, b - 6, 12, 12); }
    for (const c of this.convoy) if (c.alive && !c.gone) { const [a, b] = mp(c.t); g.fillStyle = '#6fd3ff'; g.fillRect(a - 3, b - 3, 6, 6); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(a - 3, b - 3, 6, 6); }
    const M = this.mission;
    if (M.outpost) { const [a, b] = mp({ x: M.outpost[0], y: M.outpost[1] }); g.strokeStyle = '#fff'; g.lineWidth = 1.6; g.strokeRect(a - 4, b - 4, 8, 8); }
    if (this.base) { const [a, b] = mp(this.base); g.fillStyle = '#7fd6ff'; g.beginPath(); g.arc(a, b, 4.5, 0, 7); g.fill(); g.strokeStyle = '#000'; g.stroke(); }
    for (const [x, y] of M.houses || []) { const [a, b] = mp({ x, y }); g.fillStyle = 'rgba(220,210,180,.7)'; g.fillRect(a - 2, b - 2, 4, 4); }
  },

  // ---------- clima (desenhado por cima do mundo, antes do HUD)
  drawWeather(g) {
    const th = this.theme, vw = this.vw, vh = this.vh;
    if (th.overlay) { g.fillStyle = th.overlay; g.fillRect(0, 0, vw, vh); }
    if (th.rain) this.drawRain(g);
    if (th.night) this.drawNight(g);
    if (this.flashL > 0) { g.fillStyle = `rgba(220,230,255,${this.flashL * 0.45})`; g.fillRect(0, 0, vw, vh); }
  },
  weatherTick(dt) {
    const th = this.theme; if (!th.rain) return;
    this.flashL = Math.max(0, (this.flashL || 0) - dt * 2.2);
    this.boltT = (this.boltT ?? rnd(6, 12)) - dt;
    if (this.boltT <= 0) { this.boltT = rnd(9, 18); this.flashL = 1; setTimeout(() => this.flashL = Math.max(this.flashL, 0.7), 120); setTimeout(() => { if (!this.over) Sound.thunder(); }, rnd(250, 900)); }
  },
  drawRain(g) {
    const vw = this.vw, vh = this.vh, n = this.q > 0 ? 220 : 120;
    if (!this._rain || this._rain.length !== n) this._rain = Array.from({ length: n }, () => ({ x: Math.random() * vw, y: Math.random() * vh, l: rnd(10, 22), v: rnd(700, 1000) }));
    const dt = Math.min(0.05, (this.t - (this._rt ?? this.t)) || 0.016); this._rt = this.t;
    g.fillStyle = 'rgba(20,32,48,.16)'; g.fillRect(0, 0, vw, vh);
    g.strokeStyle = 'rgba(190,210,235,.38)'; g.lineWidth = 1.2; g.beginPath();
    for (const d of this._rain) {
      d.y += d.v * dt; d.x -= d.v * 0.22 * dt;
      if (d.y > vh + 20 || d.x < -20) { d.y = -20 - Math.random() * 40; d.x = Math.random() * (vw + 80); }
      g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * 0.22, d.y - d.l);
    }
    g.stroke();
    // respingos no chão
    g.strokeStyle = 'rgba(200,220,240,.3)'; g.lineWidth = 1;
    for (let i = 0; i < 26; i++) { const x = (Math.sin(i * 91.7 + Math.floor(this.t * 8 + i) * 13.3) * 0.5 + 0.5) * vw, y = (Math.cos(i * 37.1 + Math.floor(this.t * 8 + i) * 7.9) * 0.5 + 0.5) * vh, k = (this.t * 8 + i) % 1; g.beginPath(); g.ellipse(x, y, 2 + k * 6, 1 + k * 2.5, 0, 0, 7); g.stroke(); }
  },
  // Noite: camada escura (meia resolução) com furos de luz — faróis, fogo, explosões, casas zumbis
  drawNight(g) {
    const vw = this.vw, vh = this.vh, W2 = Math.ceil(vw / 2), H2 = Math.ceil(vh / 2);
    let c = this._night; if (!c || c.width !== W2 || c.height !== H2) { c = this._night = document.createElement('canvas'); c.width = W2; c.height = H2; }
    const L = c.getContext('2d'); L.globalCompositeOperation = 'source-over'; L.clearRect(0, 0, W2, H2);
    const dark = 0.9 * (1 - (this.flashL || 0) * 0.7);
    L.fillStyle = `rgba(2,5,16,${dark})`; L.fillRect(0, 0, W2, H2);
    L.globalCompositeOperation = 'destination-out';
    // foco de luz: uma imagem pronta (feita 1 vez) carimbada com transparência — bem mais leve que um gradiente por luz
    if (!LIGHT) { LIGHT = document.createElement('canvas'); LIGHT.width = LIGHT.height = 128; const lg = LIGHT.getContext('2d'), gr = lg.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#000'); gr.addColorStop(0.55, 'rgba(0,0,0,.75)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); lg.fillStyle = gr; lg.fillRect(0, 0, 128, 128); }
    const hole = (x, y, r, a = 1) => { if (x < -r || y < -r || x > vw + r || y > vh + r) return; L.globalAlpha = a; L.drawImage(LIGHT, (x - r) / 2, (y - r) / 2, r, r); };
    const beam = (t, len, spread) => {
      const o = this.iso(t.x, t.y, 10), p1 = this.iso(t.x + Math.cos(t.a - spread) * len, t.y + Math.sin(t.a - spread) * len), p2 = this.iso(t.x + Math.cos(t.a + spread) * len, t.y + Math.sin(t.a + spread) * len), f = this.iso(t.x + Math.cos(t.a) * len, t.y + Math.sin(t.a) * len);
      const gr = L.createLinearGradient(o.x / 2, o.y / 2, f.x / 2, f.y / 2); gr.addColorStop(0, 'rgba(0,0,0,.95)'); gr.addColorStop(0.7, 'rgba(0,0,0,.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      L.globalAlpha = 1; L.fillStyle = gr; L.beginPath(); L.moveTo(o.x / 2, o.y / 2); L.lineTo(p1.x / 2, p1.y / 2); L.lineTo(p2.x / 2, p2.y / 2); L.closePath(); L.fill();
    };
    for (const p of this.players) if (p.alive && !p.gone) { const s = this.iso(p.t.x, p.t.y, 20); hole(s.x, s.y, 250, 0.97); beam(p.t, 640, 0.36); }
    for (const cv of this.convoy) if (cv.alive) { const s = this.iso(cv.t.x, cv.t.y, 20); hole(s.x, s.y, 170, 0.9); beam(cv.t, 420, 0.3); }
    for (const n of this.nests) if (n.hp > 0) { const s = this.iso(n.x, n.y, 40); hole(s.x, s.y, n.big ? 220 : 150, 0.75); }
    for (const pr of this.structLights || []) { const s = this.iso(pr.x, pr.y, 60); hole(s.x, s.y, pr.r, 0.85); }
    for (const pk of this.pickups) { const s = this.iso(pk.x, pk.y); hole(s.x, s.y, 80, 0.7); }
    let nL = 0;
    for (const q of this.parts) {
      if (nL > 60) break;
      if (q.k === 'glow' || q.k === 'flash') { const s = this.iso(q.x, q.y, q.z); hole(s.x, s.y, (q.R || 40) * (q.k === 'glow' ? 2.6 : 2.2), Math.min(1, q.life / q.max * 1.6)); nL++; }
      else if (q.k === 'fire' && (nL & 1) === 0 && q.life / q.max > 0.4) { const s = this.iso(q.x, q.y, q.z); hole(s.x, s.y, 60, 0.6); nL++; }
    }
    for (const sh of this.shells) { const s = this.iso(sh.x, sh.y, 36); hole(s.x, s.y, 70, 0.8); }
    for (const m of this.missiles) { const s = this.iso(m.x, m.y, 30); hole(s.x, s.y, 70, 0.8); }
    for (const r of this.rockets) { const s = this.iso(r.x, r.y, 30); hole(s.x, s.y, 50, 0.7); }
    L.globalAlpha = 1; g.drawImage(c, 0, 0, vw, vh);
  },
};
