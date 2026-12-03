// @ts-nocheck
// Terreno em "chunks" pré-renderizados: textura de grama + estrada de terra batida + clareiras + decalques permanentes.
import { mk } from './assets';

// Árvores: queda suave (s), tempo deitada no chão (s) e desaparecimento (s)
export const TREE_FALL = 1.5, TREE_LIE = 2.5, TREE_FADE = 1.3;
// rastros de esteira somem depois de 18 s
export const TRACK_LIFE = 18;

// A operação começa no sudeste e avança para o noroeste (para cima na projeção isométrica).
export const ROAD_WP = [[3140, 3140], [2780, 2820], [2500, 2640], [2200, 2340], [1950, 1950], [1650, 1500], [1500, 1300], [1150, 1100], [800, 900], [700, 850], [450, 500], [250, 250]];
function cr(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return [0, 1].map(k => 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * t + (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * t2 + (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * t3)); }
// A estrada muda conforme a missão (setRoad). Quem importa ROAD sempre vê a da missão atual.
const buildRoad = (w) => {
  const pts = [];
  for (let i = 0; i < w.length - 1; i++) {
    const p0 = w[Math.max(0, i - 1)], p1 = w[i], p2 = w[i + 1], p3 = w[Math.min(w.length - 1, i + 2)];
    const n = Math.max(2, Math.round(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / 26));
    for (let s = 0; s < n; s++) { const [x, y] = cr(p0, p1, p2, p3, s / n); pts.push({ x, y }); }
  }
  pts.push({ x: w[w.length - 1][0], y: w[w.length - 1][1] }); return pts;
};
export let ROAD = buildRoad(ROAD_WP);
export function setRoad(wp) { ROAD = buildRoad(wp || ROAD_WP); }
export function roadDist(x, y) { let m = 1e9; for (const p of ROAD) { const d = Math.hypot(p.x - x, p.y - y); if (d < m) m = d; } return m; }
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967295; }
const rng = (seed) => { let s = (seed >>> 0) || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };

// Telas auxiliares reaproveitadas entre um bloco e outro (antes: 4 telas novas de 512×512 por bloco → coleta de lixo e engasgos)
const SCR = [];
function scratch(k, C) {
  let c = SCR[k]; if (!c || c.width !== C) c = SCR[k] = mk(C, C);
  const g = c.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, C, C);
  return c;
}

export class Ground {
  constructor(A, W) { this.A = A; this.W = W; this.C = 512; this.n = Math.ceil(W / this.C); this.chunks = new Map(); this.fx = []; this.fxSeq = 0; this.pat = null; this.setup([], { x: W - 250, y: W - 250 }); }
  // theme: { tint: cor por cima da grama (ex.: mata mais escura), clearings: nº de clareiras de terra }
  // blobs: áreas extras de terra batida (quintais da vila, pátio da guarita)
  setup(nests, extract, theme = {}, blobs = []) {
    this.theme = theme; this.pat = null;
    this.chunks.clear(); this.fx = []; this.trk = []; this.ver = (this.ver || 0) + 1; this.lastL = this.lastR = null; this.nests = nests; this.extract = extract;
    const B = this.blobs = [];
    ROAD.forEach((p, i) => { const r = 86 + hash(i, 1) * 36; B.push({ x: p.x, y: p.y, r }); for (let k = 0; k < 2; k++) { const a = hash(i, k + 5) * 6.28, d = r * (0.7 + hash(i, k + 9) * 0.45); B.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: 18 + hash(i, k + 12) * 30 }); } });
    nests.forEach((n, i) => { B.push({ x: n.x, y: n.y, r: 140 }); for (let k = 0; k < 7; k++) { const a = k * 0.9 + i, d = 120; B.push({ x: n.x + Math.cos(a) * d, y: n.y + Math.sin(a) * d, r: 40 + hash(i, k) * 30 }); } });
    B.push({ x: extract.x, y: extract.y, r: 210 });
    for (let i = 0; i < (theme.clearings ?? 22); i++) B.push({ x: hash(i, 77) * this.W, y: hash(i, 99) * this.W, r: 50 + hash(i, 5) * 80 });
    for (const b of blobs) B.push(b);
    // poças de lama (missões de chuva)
    this.puddles = []; for (let i = 0; i < (theme.puddles || 0); i++) { const p = ROAD[(hash(i, 31) * ROAD.length) | 0], a = hash(i, 41) * 6.28, d = hash(i, 51) * 260; this.puddles.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, r: 26 + hash(i, 61) * 50, e: 0.5 + hash(i, 71) * 0.4 }); }
  }
  patterns(g) { if (!this.pat) { this.pat = { grass: g.createPattern(this.A.grass, 'repeat'), dirt: g.createPattern(this.A.dirt, 'repeat') }; } return this.pat; }
  get(i, j, make = true) {
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return null; const k = i * 100 + j; let ch = this.chunks.get(k);
    if (!ch && make) {
      // mapas grandes: guarda até 48 blocos; ao passar disso descarta o MAIS LONGE da câmera e reaproveita a tela dele
      let spare = null;
      if (this.chunks.size >= 48) { const f = this.focus || { x: 0, y: 0 }; let far = -1, fk = null; for (const [kk, c] of this.chunks) { const d = Math.hypot(c.ox + this.C / 2 - f.x, c.oy + this.C / 2 - f.y); if (d > far) { far = d; fk = kk; } } spare = this.chunks.get(fk).c; this.chunks.delete(fk); }
      ch = this.bake(i, j, spare); this.chunks.set(k, ch);
    }
    return ch;
  }
  // Assa com antecedência UM bloco por quadro (o mais próximo ainda não assado) perto da câmera,
  // assim o chão já está pronto quando aparece na tela e não há engasgo ao andar pelo mapa
  // quantos blocos do raio já estão prontos [prontos, total]
  coverage(x, y, R) {
    const C = this.C; let h = 0, n = 0;
    const i0 = Math.max(0, Math.floor((x - R) / C)), i1 = Math.min(this.n - 1, Math.floor((x + R) / C)), j0 = Math.max(0, Math.floor((y - R) / C)), j1 = Math.min(this.n - 1, Math.floor((y + R) / C));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { if (Math.hypot(i * C + C / 2 - x, j * C + C / 2 - y) >= R) continue; n++; if (this.chunks.has(i * 100 + j)) h++; }
    return [h, n];
  }
  prebake(x, y, R = 1500) {
    const C = this.C; this.focus = { x, y }; let best = 1e9, bi = -1, bj = -1;
    const i0 = Math.max(0, Math.floor((x - R) / C)), i1 = Math.min(this.n - 1, Math.floor((x + R) / C)), j0 = Math.max(0, Math.floor((y - R) / C)), j1 = Math.min(this.n - 1, Math.floor((y + R) / C));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { if (this.chunks.has(i * 100 + j)) continue; const d = Math.hypot(i * C + C / 2 - x, j * C + C / 2 - y); if (d < R && d < best) { best = d; bi = i; bj = j; } }
    if (bi >= 0) this.get(bi, bj, true);
  }
  blobPaint(g, b, k, ox, oy, C) {
    const r = b.r * k; if (b.x + r < ox - 4 || b.x - r > ox + C + 4 || b.y + r < oy - 4 || b.y - r > oy + C + 4) return;
    const gr = g.createRadialGradient(b.x, b.y, 0, b.x, b.y, r); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.5, 'rgba(255,255,255,.96)'); gr.addColorStop(.78, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(b.x - r, b.y - r, r * 2, r * 2);
  }
  bake(i, j, spare = null) {
    const C = this.C, c = spare || mk(C, C), g = c.getContext('2d'), ox = i * C, oy = j * C, P = this.patterns(g), R = rng(i * 7919 + j * 104729 + 3);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; if (spare) g.clearRect(0, 0, C, C);
    g.translate(-ox, -oy);
    const sand = this.theme && this.theme.ground === 'sand';
    if (sand) { // deserto: a mesma textura de terra, clareada para areia
      g.save(); g.rotate(Math.PI / 5); g.fillStyle = P.dirt; g.fillRect(-6000, -6000, 12000, 12000); g.restore();
      g.fillStyle = 'rgba(232,192,120,.62)'; g.fillRect(ox, oy, C, C);
      // manchas claras/escuras em posições fixas do MUNDO (atravessam os blocos sem emenda)
      for (let k = 0; k < 90; k++) { const x = hash(k, 3) * this.W, y = hash(k, 4) * this.W, r = 160 + hash(k, 5) * 240; if (x + r < ox || x - r > ox + C || y + r < oy || y - r > oy + C) continue; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, hash(k, 6) < 0.5 ? 'rgba(255,228,165,.2)' : 'rgba(150,100,50,.14)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
      g.strokeStyle = 'rgba(150,105,55,.16)'; g.lineWidth = 2; for (let k = 0; k < 14; k++) { const x = ox + R() * C, y = oy + R() * C; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 40, y - 18, x + 90, y - 6); g.stroke(); } // dunas
    } else g.fillStyle = P.grass, g.fillRect(ox, oy, C, C);
    if (this.theme && this.theme.tint) { g.fillStyle = this.theme.tint; g.fillRect(ox, oy, C, C); } // tom do terreno da missão
    // variação tonal ampla
    if (!sand) for (let k = 0; k < 5; k++) { const x = ox + R() * C, y = oy + R() * C, r = 90 + R() * 160, dark = R() < 0.6; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, dark ? 'rgba(8,16,6,.34)' : 'rgba(150,160,70,.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
    // máscara de terra
    const mask = scratch(0, C), mg = mask.getContext('2d'); mg.translate(-ox, -oy);
    for (const b of this.blobs) this.blobPaint(mg, b, 1, ox, oy, C);
    const dirt = scratch(3, C), dg = dirt.getContext('2d'); dg.translate(-ox, -oy); dg.save(); dg.rotate(Math.PI / 4); dg.fillStyle = P.dirt; dg.fillRect(-5200, -5200, 10400, 10400); dg.restore();
    if (sand) { dg.fillStyle = 'rgba(200,150,90,.35)'; dg.fillRect(ox, oy, C, C); } // estrada de areia batida
    dg.setTransform(1, 0, 0, 1, 0, 0); dg.globalCompositeOperation = 'destination-in'; dg.drawImage(mask, 0, 0);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(dirt, 0, 0); g.restore();
    // sulcos da estrada
    g.lineCap = 'round'; g.lineJoin = 'round';
    if (this.theme && this.theme.rail) this.paintRail(g, ox, oy, C);
    else for (const off of [-24, 24]) for (const [w, a] of [[18, .05], [11, .08], [5, .12]]) {
      g.strokeStyle = `rgba(32,24,12,${a})`; g.lineWidth = w; g.beginPath();
      ROAD.forEach((p, k) => { const q = ROAD[Math.min(k + 1, ROAD.length - 1)], pr = ROAD[Math.max(k - 1, 0)], dx = q.x - pr.x, dy = q.y - pr.y, l = Math.hypot(dx, dy) || 1, x = p.x - dy / l * off, y = p.y + dx / l * off; k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke();
    }
    for (const p of this.puddles || []) { if (p.x + p.r < ox || p.x - p.r > ox + C || p.y + p.r < oy || p.y - p.r > oy + C) continue;
      g.save(); g.translate(p.x, p.y); g.rotate(p.e * 3); g.scale(1, p.e); const gr = g.createRadialGradient(0, 0, p.r * 0.2, 0, 0, p.r); gr.addColorStop(0, 'rgba(40,58,70,.85)'); gr.addColorStop(0.8, 'rgba(46,60,66,.7)'); gr.addColorStop(1, 'rgba(30,26,18,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, p.r, 0, 7); g.fill();
      g.strokeStyle = 'rgba(170,195,210,.25)'; g.lineWidth = 2; g.beginPath(); g.arc(-p.r * 0.2, -p.r * 0.2, p.r * 0.5, 3.6, 4.8); g.stroke(); g.restore(); }
    // clareiras dos ninhos (terra queimada)
    for (const n of this.nests) { const gr = g.createRadialGradient(n.x, n.y, 10, n.x, n.y, 170); gr.addColorStop(0, 'rgba(26,8,8,.8)'); gr.addColorStop(.5, 'rgba(50,14,12,.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(n.x - 170, n.y - 170, 340, 340); }
    // pista de extração
    const e = this.extract; if (Math.abs(e.x - (ox + C / 2)) < C && Math.abs(e.y - (oy + C / 2)) < C) {
      const gr = g.createRadialGradient(e.x, e.y, 0, e.x, e.y, 165); gr.addColorStop(0, '#85857a'); gr.addColorStop(.9, '#6a6a60'); gr.addColorStop(1, '#4e4e46'); g.fillStyle = gr; g.beginPath(); g.arc(e.x, e.y, 165, 0, 7); g.fill();
      const RR = rng(5); for (let k = 0; k < 500; k++) { const a = RR() * 6.28, d = Math.sqrt(RR()) * 160; g.fillStyle = RR() < .5 ? 'rgba(30,30,26,.25)' : 'rgba(200,200,185,.18)'; g.fillRect(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 2 + RR() * 3, 2 + RR() * 3); }
      g.lineWidth = 12; g.strokeStyle = '#d7b73a'; g.setLineDash([26, 26]); g.beginPath(); g.arc(e.x, e.y, 150, 0, 7); g.stroke(); g.strokeStyle = '#1b1b16'; g.lineDashOffset = 26; g.beginPath(); g.arc(e.x, e.y, 150, 0, 7); g.stroke(); g.setLineDash([]);
      g.fillStyle = 'rgba(235,225,140,.85)'; g.font = 'bold 150px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', e.x, e.y + 6);
    }
    return { c, g, ox, oy };
  }
  // ferrovia: lastro de brita, dormentes de madeira e dois trilhos de aço (gravados no chão)
  paintRail(g, ox, oy, C) {
    const off = (P, k, d) => { const q = ROAD[Math.min(k + 1, ROAD.length - 1)], pr = ROAD[Math.max(k - 1, 0)], dx = q.x - pr.x, dy = q.y - pr.y, l = Math.hypot(dx, dy) || 1; return [P.x - dy / l * d, P.y + dx / l * d, dx / l, dy / l]; };
    const line = (d, w, col) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); ROAD.forEach((p, k) => { const [x, y] = off(p, k, d); k ? g.lineTo(x, y) : g.moveTo(x, y); }); g.stroke(); };
    g.lineCap = 'round'; g.lineJoin = 'round';
    line(0, 64, 'rgba(70,66,58,.55)'); line(0, 50, 'rgba(118,112,100,.55)');
    // brita
    const R = rng(Math.round(ox * 3 + oy * 7) + 11);
    for (let k = 0; k < ROAD.length; k++) { const p = ROAD[k]; if (p.x < ox - 40 || p.x > ox + C + 40 || p.y < oy - 40 || p.y > oy + C + 40) continue;
      for (let m = 0; m < 9; m++) { const [x, y] = off(p, k, (R() - 0.5) * 50); g.fillStyle = R() < 0.5 ? 'rgba(40,38,34,.45)' : 'rgba(170,165,150,.4)'; g.fillRect(x + (R() - 0.5) * 20, y + (R() - 0.5) * 20, 2 + R() * 2, 2 + R() * 2); } }
    // dormentes a cada ~22 unidades
    let acc = 0;
    for (let k = 1; k < ROAD.length; k++) {
      const a = ROAD[k - 1], b = ROAD[k], L = Math.hypot(b.x - a.x, b.y - a.y);
      for (let t = 22 - acc; t < L; t += 22) {
        const x = a.x + (b.x - a.x) * t / L, y = a.y + (b.y - a.y) * t / L; if (x < ox - 40 || x > ox + C + 40 || y < oy - 40 || y > oy + C + 40) continue;
        const ux = (b.x - a.x) / L, uy = (b.y - a.y) / L, nx = -uy, ny = ux;
        g.strokeStyle = '#2a1c10'; g.lineWidth = 9; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x - nx * 26, y - ny * 26); g.lineTo(x + nx * 26, y + ny * 26); g.stroke();
        g.strokeStyle = '#5a4026'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - nx * 25, y - ny * 25); g.lineTo(x + nx * 25, y + ny * 25); g.stroke();
      }
      acc = (acc + L) % 22;
    }
    // trilhos
    g.lineCap = 'round';
    for (const d of [-15, 15]) { line(d + 1.5, 5, 'rgba(10,10,8,.6)'); line(d, 3.5, '#5b5f63'); line(d - 0.8, 1.4, '#c9ced2'); }
  }
  forChunks(x, y, r, fn) {
    const C = this.C, i0 = Math.floor((x - r) / C), i1 = Math.floor((x + r) / C), j0 = Math.floor((y - r) / C), j1 = Math.floor((y + r) / C);
    // só nos blocos já assados (assar aqui no meio do quadro causava engasgo)
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const ch = this.get(i, j, false); if (ch) fn(ch.g); }
    // a marca também é pintada direto na camada de chão da tela (sem redesenhar a camada inteira)
    this.fx.push({ s: ++this.fxSeq, fn }); if (this.fx.length > 300) this.fx.shift();
  }
  crater(x, y, r) {
    const R = rng((x * 31 + y * 17) | 0);
    this.forChunks(x, y, r * 2.2, (g) => {
      let gr = g.createRadialGradient(x, y, r * .3, x, y, r * 2.1); gr.addColorStop(0, 'rgba(10,8,5,.5)'); gr.addColorStop(1, 'rgba(10,8,5,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 2.1, 0, 7); g.fill();
      gr = g.createRadialGradient(x, y, 0, x, y, r * 1.2); gr.addColorStop(0, 'rgba(8,6,4,.95)'); gr.addColorStop(.6, 'rgba(24,18,11,.85)'); gr.addColorStop(.85, 'rgba(70,56,36,.6)'); gr.addColorStop(1, 'rgba(70,56,36,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 1.2, 0, 7); g.fill();
      for (let k = 0; k < 14; k++) { const a = R() * 6.28, d = r * (1 + R() * 1.1); g.fillStyle = R() < .5 ? 'rgba(20,15,9,.7)' : 'rgba(90,76,50,.6)'; g.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.5 + R() * 3, 1.5 + R() * 3); }
    });
  }
  blood(x, y, r) {
    const R = rng((x * 13 + y * 7) | 0);
    this.forChunks(x, y, r * 2, (g) => { for (let k = 0; k < 6; k++) { const a = R() * 6.28, d = R() * r, rr = r * (.3 + R() * .5); const gr = g.createRadialGradient(x + Math.cos(a) * d, y + Math.sin(a) * d, 0, x + Math.cos(a) * d, y + Math.sin(a) * d, rr); gr.addColorStop(0, 'rgba(92,16,10,.7)'); gr.addColorStop(1, 'rgba(92,16,10,0)'); g.fillStyle = gr; g.fillRect(x - r * 2, y - r * 2, r * 4, r * 4); } });
  }
  // Toco que fica no lugar da árvore derrubada (gravado no chão, custo zero por quadro)
  stump(x, y, k = 1) {
    this.forChunks(x, y, 30, (g) => {
      let gr = g.createRadialGradient(x, y, 2, x, y, 22 * k); gr.addColorStop(0, 'rgba(20,14,8,.45)'); gr.addColorStop(1, 'rgba(20,14,8,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 22 * k, 0, 7); g.fill();
      g.fillStyle = '#3a2a1a'; g.strokeStyle = '#120c06'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, 7 * k, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#9a7a52'; g.beginPath(); g.arc(x, y, 5 * k, 0, 7); g.fill();
      g.strokeStyle = 'rgba(80,56,30,.8)'; g.lineWidth = .7; for (const r of [1.5, 3, 4.2]) { g.beginPath(); g.arc(x, y, r * k, 0, 7); g.stroke(); }
      for (let i = 0; i < 6; i++) { const a = i * 1.05; g.fillStyle = 'rgba(60,44,24,.8)'; g.fillRect(x + Math.cos(a) * 11 * k, y + Math.sin(a) * 11 * k, 2.5, 1.5); }
    });
  }
  // Rastros da esteira: não ficam gravados no chão — cada trecho some sozinho depois de TRACK_LIFE s
  // (lista curta e limitada; desenhados por cima da camada do chão)
  track(t) {
    const a = t.a, ca = Math.cos(a), sa = Math.sin(a), side = 28, now = performance.now() / 1000;
    const L = { x: t.x - sa * -side, y: t.y + ca * -side }, Rr = { x: t.x - sa * side, y: t.y + ca * side };
    const T = (this.trk ||= []);
    for (const [k, p] of [['_lastL', L], ['_lastR', Rr]]) {
      const q = t[k]; if (!q) { t[k] = { x: p.x, y: p.y }; continue; }
      const d = Math.hypot(p.x - q.x, p.y - q.y); if (d < 12) continue;
      if (d < 80) T.push({ x1: q.x, y1: q.y, x2: p.x, y2: p.y, t: now });
      t[k] = { x: p.x, y: p.y };
    }
    if (T.length > 1400) T.splice(0, T.length - 1400);
  }
  drawTracks(g, offX, offY, vw, vh) {
    const T = this.trk; if (!T || !T.length) return;
    const now = performance.now() / 1000; let cut = 0; while (cut < T.length && now - T[cut].t > TRACK_LIFE) cut++; if (cut) T.splice(0, cut);
    if (!T.length) return;
    g.save(); g.transform(1, 0.5, -1, 0.5, offX, offY); g.lineCap = 'butt'; g.lineJoin = 'round';
    // 4 faixas de idade = 4 traços (barato): os mais velhos mais claros
    for (let bkt = 0; bkt < 4; bkt++) {
      const a0 = (bkt / 4) * TRACK_LIFE, a1 = ((bkt + 1) / 4) * TRACK_LIFE; let any = false;
      g.beginPath();
      for (const s of T) {
        const age = now - s.t; if (age < a0 || age >= a1) continue;
        const sx = s.x2 - s.y2 + offX, sy = (s.x2 + s.y2) / 2 + offY; if (sx < -60 || sx > vw + 60 || sy < -60 || sy > vh + 60) continue;
        g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); any = true;
      }
      if (any) { g.strokeStyle = `rgba(22,16,9,${(0.34 * (1 - bkt / 4)).toFixed(3)})`; g.lineWidth = 11; g.stroke(); }
    }
    g.restore();
  }
  clearTracks() { this.trk = []; }
}
