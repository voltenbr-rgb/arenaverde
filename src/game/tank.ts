// @ts-nocheck
// MERKAN Mk.IV (inspirado no Merkava) — renderizado como "heightmap": camadas empilhadas (extrusão) + texturas planas detalhadas no topo
import { mk } from './assets';
import { TANK_LIST } from './tankdefs';

const K = 3; // resolução das texturas de topo (px por unidade)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sh = (c, k) => `rgb(${clamp(c[0] * k, 0, 255) | 0},${clamp(c[1] * k, 0, 255) | 0},${clamp(c[2] * k, 0, 255) | 0})`;
const rng = (seed) => { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; };
const LIGHT = (() => { const x = -0.55, y = 0.83, l = Math.hypot(x, y); return [x / l, y / l]; })();
const INK = '#0a0b07';
const path = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };

const HULL = [[-64, -25], [32, -25], [58, -19], [68, -8], [68, 8], [58, 19], [32, 25], [-64, 25]];
const TURRET = [[-40, -22], [-24, -27], [8, -26], [30, -16], [40, -6], [40, 6], [30, 16], [8, 26], [-24, 27], [-40, 22]];
const BUSTLE = [[-60, -20], [-40, -23], [-40, 23], [-60, 20]];
const ROOF = [[-30, -15], [4, -15], [22, -8], [22, 8], [4, 15], [-30, 15]];
const TRACK = (s, ty = 28) => [[-62, -7], [-67, -3], [-67, 3], [-62, 7], [56, 7], [66, 2], [66, -2], [56, -7]].map(([x, y]) => [x, y + s * ty]);
const OLIVE = [124, 136, 84], OLIVE_D = [104, 114, 70];

function plate(w, h, ox, oy, fn) { const c = mk(w * K, h * K), g = c.getContext('2d'); g.scale(K, K); g.translate(ox, oy); fn(g); return { c, ox, oy, w, h }; }
function blotches(g, R, n, x0, y0, x1, y1, cols, rmin, rmax) { for (let i = 0; i < n; i++) { g.fillStyle = cols[(R() * cols.length) | 0]; g.beginPath(); g.ellipse(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), rmin + R() * (rmax - rmin), (rmin + R() * (rmax - rmin)) * .6, R() * 3, 0, 7); g.fill(); } }
function grain(g, R, n, x0, y0, x1, y1) { for (let i = 0; i < n; i++) { g.fillStyle = R() < .5 ? 'rgba(0,0,0,.10)' : 'rgba(255,255,220,.07)'; g.fillRect(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), .5 + R() * 1.2, .5 + R() * 1.2); } }
function rivets(g, pts, r = .6) { for (const [x, y] of pts) { g.fillStyle = '#16180f'; g.beginPath(); g.arc(x + .2, y + .25, r, 0, 7); g.fill(); g.fillStyle = 'rgba(255,255,220,.35)'; g.beginPath(); g.arc(x - .1, y - .1, r * .5, 0, 7); g.fill(); } }
function seam(g, x0, y0, x1, y1) { g.strokeStyle = 'rgba(0,0,0,.65)'; g.lineWidth = .7; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); g.strokeStyle = 'rgba(255,255,220,.18)'; g.lineWidth = .5; g.beginPath(); g.moveTo(x0 + .5, y0 + .6); g.lineTo(x1 + .5, y1 + .6); g.stroke(); }
function edgeShade(g, pts) { g.save(); g.lineJoin = 'round'; path(g, pts); g.strokeStyle = 'rgba(0,0,0,.4)'; g.lineWidth = 3.5; g.stroke(); g.strokeStyle = 'rgba(255,255,220,.12)'; g.lineWidth = 1; g.stroke(); g.restore(); }

function paintHull() {
  return plate(146, 56, 72, 28, (g) => {
    const R = rng(11); g.save(); path(g, HULL); g.clip();
    let gr = g.createLinearGradient(0, -26, 0, 26); gr.addColorStop(0, '#5c6842'); gr.addColorStop(.5, '#7a875c'); gr.addColorStop(1, '#4b5535'); g.fillStyle = gr; g.fillRect(-72, -28, 146, 56);
    blotches(g, R, 80, -66, -26, 70, 26, ['rgba(52,60,34,.42)', 'rgba(124,118,80,.32)', 'rgba(38,44,26,.38)'], 3, 11);
    grain(g, R, 1800, -66, -26, 70, 26);
    // glacis dianteiro (placas inclinadas)
    g.fillStyle = 'rgba(0,0,0,.14)'; path(g, [[32, -25], [58, -19], [68, -8], [68, 8], [58, 19], [32, 25]]); g.fill();
    seam(g, 32, -25, 32, 25); seam(g, 46, -21, 46, 21); seam(g, 58, -19, 58, 19); seam(g, 52, -4, 66, -4); seam(g, 52, 4, 66, 4);
    // grade do motor
    g.fillStyle = '#1d2016'; g.fillRect(2, -16, 26, 32); g.strokeStyle = '#0a0b07'; g.lineWidth = .8; g.strokeRect(2, -16, 26, 32);
    for (let y = -15; y < 15; y += 2.3) { g.fillStyle = '#4b513a'; g.fillRect(3, y, 24, 1.1); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(3, y + 1.1, 24, .8); }
    g.fillStyle = 'rgba(255,255,220,.2)'; g.fillRect(2, -16, 26, .8);
    // caixas de ferramenta e cabos de reboque
    for (const s of [-1, 1]) {
      g.fillStyle = '#5d6743'; g.fillRect(-26, s * 19 - 2.5, 24, 5); g.strokeStyle = INK; g.lineWidth = .6; g.strokeRect(-26, s * 19 - 2.5, 24, 5); seam(g, -14, s * 19 - 2.5, -14, s * 19 + 2.5);
      g.strokeStyle = '#1a1a14'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-62, s * 22); g.bezierCurveTo(-30, s * 24, 0, s * 21, 30, s * 22); g.stroke(); g.strokeStyle = '#4c4c42'; g.lineWidth = .6; g.stroke();
      g.fillStyle = '#e4cf72'; g.shadowColor = '#ffe27a'; g.shadowBlur = 3; g.fillRect(62, s * 14 - 2, 4, 4); g.shadowBlur = 0; g.strokeStyle = INK; g.strokeRect(62, s * 14 - 2, 4, 4);
      rivets(g, [[36, s * 22], [50, s * 18], [-52, s * 22], [-38, s * 22]]);
    }
    // painel traseiro (exaustão) e escotilhas
    for (let x = -62; x < -42; x += 2.4) { g.fillStyle = '#20231a'; g.fillRect(x, -17, 1.4, 34); }
    g.strokeStyle = INK; g.lineWidth = .8; g.strokeRect(-62, -17, 20, 34); seam(g, -41, -25, -41, 25);
    // placa numérica
    g.fillStyle = '#e8e6d4'; g.fillRect(53, -6, 9, 12); g.strokeStyle = INK; g.strokeRect(53, -6, 9, 12);
    g.save(); g.translate(57.5, 0); g.rotate(-Math.PI / 2); g.fillStyle = '#111'; g.font = 'bold 6.5px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('R10', 0, .5); g.restore();
    rivets(g, [[4, -19], [26, -19], [4, 19], [26, 19], [34, -23], [34, 23], [48, -19], [48, 19]]);
    // sujeira e desgaste
    blotches(g, R, 24, -66, -26, 70, 26, ['rgba(70,52,30,.2)', 'rgba(30,24,14,.18)'], 2, 7);
    for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(190,185,150,.28)'; g.lineWidth = .4; const x = -64 + R() * 130, y = -24 + R() * 48; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1 + R() * 3, y + (R() - .5) * 2); g.stroke(); }
    g.restore(); edgeShade(g, HULL);
  });
}
function paintTurret() {
  return plate(104, 58, 62, 29, (g) => {
    const R = rng(23); g.save(); path(g, TURRET); g.clip();
    let gr = g.createLinearGradient(-40, -26, 40, 26); gr.addColorStop(0, '#7c8a5e'); gr.addColorStop(.55, '#6c7a50'); gr.addColorStop(1, '#505b38'); g.fillStyle = gr; g.fillRect(-62, -29, 104, 58);
    blotches(g, R, 60, -42, -26, 42, 26, ['rgba(52,60,34,.4)', 'rgba(128,122,84,.3)', 'rgba(38,44,26,.35)'], 2.5, 9);
    grain(g, R, 1400, -42, -27, 42, 27);
    // módulos de blindagem lateral (cunhas)
    for (const s of [-1, 1]) {
      path(g, [[-26, s * 27], [8, s * 26], [30, s * 16], [24, s * 14], [6, s * 19], [-26, s * 20]]); g.fillStyle = 'rgba(0,0,0,.18)'; g.fill();
      for (let x = -22; x < 26; x += 8) seam(g, x, s * 20, x + 3, s * 26.5 - (x > 4 ? (x - 4) * .4 : 0));
      rivets(g, [[-18, s * 23], [-6, s * 23], [6, s * 22], [18, s * 19]]);
    }
    // placa frontal do canhão
    path(g, [[30, -16], [40, -6], [40, 6], [30, 16], [26, 10], [26, -10]]); g.fillStyle = 'rgba(0,0,0,.22)'; g.fill(); seam(g, 30, -16, 30, 16);
    // escotilha do comandante
    const hatch = (x, y, r, col) => { g.fillStyle = '#1f2218'; g.beginPath(); g.arc(x, y, r + 1.4, 0, 7); g.fill(); const h = g.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, r); h.addColorStop(0, sh(col, 1.2)); h.addColorStop(1, sh(col, .75)); g.fillStyle = h; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = .6; g.stroke(); g.strokeStyle = 'rgba(255,255,220,.3)'; g.lineWidth = .5; g.beginPath(); g.arc(x, y, r - 1.4, -2.5, -.6); g.stroke(); g.fillStyle = '#222'; g.fillRect(x - 1, y - 1, 2, 2); };
    hatch(-16, -11, 7, [96, 106, 68]); hatch(-14, 11, 6, [90, 100, 64]);
    // visores / sensores
    const sight = (x, y, w, h) => { g.fillStyle = '#171a12'; g.fillRect(x, y, w, h); const gl = g.createLinearGradient(x, y, x + w, y + h); gl.addColorStop(0, '#5f8a98'); gl.addColorStop(1, '#1c2c33'); g.fillStyle = gl; g.fillRect(x + .8, y + .8, w - 1.6, h - 1.6); g.strokeStyle = INK; g.lineWidth = .6; g.strokeRect(x, y, w, h); };
    sight(6, -14, 9, 6); sight(16, 6, 6, 5); sight(-4, 12, 7, 5);
    // lançadores de fumaça
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { g.fillStyle = '#23261b'; g.beginPath(); g.arc(8 + i * 4.6, s * 22, 1.7, 0, 7); g.fill(); g.fillStyle = '#080905'; g.beginPath(); g.arc(8 + i * 4.6, s * 22, 1, 0, 7); g.fill(); }
    // marca tática
    g.save(); g.translate(-30, 0); g.rotate(-Math.PI / 2); g.fillStyle = 'rgba(235,235,215,.85)'; g.font = 'bold 8px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('V', 0, 0); g.restore();
    blotches(g, R, 18, -42, -26, 42, 26, ['rgba(70,52,30,.2)', 'rgba(30,24,14,.16)'], 2, 6);
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(200,195,160,.3)'; g.lineWidth = .4; const x = -40 + R() * 80, y = -25 + R() * 50; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1 + R() * 3, y + (R() - .5) * 2); g.stroke(); }
    g.restore(); edgeShade(g, TURRET);
  });
}
function paintBustle() {
  return plate(24, 50, 62, 25, (g) => {
    const R = rng(7); g.save(); path(g, BUSTLE); g.clip(); g.fillStyle = '#4e5a38'; g.fillRect(-62, -25, 24, 50);
    g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = .5; for (let x = -60; x < -38; x += 2.4) { g.beginPath(); g.moveTo(x, -24); g.lineTo(x, 24); g.stroke(); } for (let y = -22; y < 23; y += 2.4) { g.beginPath(); g.moveTo(-61, y); g.lineTo(-38, y); g.stroke(); }
    const cols = ['#6b5f3e', '#3f4f2c', '#2c2e22', '#7a6e48', '#5b4c34'];
    for (let i = 0; i < 9; i++) { const x = -58 + R() * 14, y = -21 + (i % 9) * 4.7; g.fillStyle = cols[(R() * cols.length) | 0]; g.fillRect(x, y, 5 + R() * 5, 3.6); g.strokeStyle = INK; g.lineWidth = .5; g.strokeRect(x, y, 5 + R() * 5, 3.6); }
    g.restore(); edgeShade(g, BUSTLE);
  });
}
function paintRoof() {
  return plate(56, 34, 32, 17, (g) => {
    const R = rng(5); g.save(); path(g, ROOF); g.clip(); const gr = g.createLinearGradient(0, -15, 0, 15); gr.addColorStop(0, '#8a966a'); gr.addColorStop(1, '#5e6a44'); g.fillStyle = gr; g.fillRect(-32, -17, 56, 34);
    grain(g, R, 500, -30, -15, 22, 15); seam(g, -14, -15, -14, 15); seam(g, 4, -15, 4, 15); rivets(g, [[-26, -12], [-26, 12], [-8, -12], [-8, 12], [0, -12], [0, 12]]);
    g.restore(); edgeShade(g, ROOF);
  });
}

// --------------------------------------------------------------------------------
// Câmera rígida inclinada: o tanque mantém a mesma proporção em qualquer direção
// (a projeção isométrica pura o esticava 2x na horizontal e achatava na vertical).
export const TILT = 0.78, TSCALE = 1.05, ZS = 0.85;
function groundAngle(A) { const sx = Math.cos(A) - Math.sin(A), sy = (Math.cos(A) + Math.sin(A)) / 2; return Math.atan2(sy / TILT, sx); }
function frame(ox, oy, A) { const p = groundAngle(A), c = Math.cos(p), s = Math.sin(p); return { ox, oy, ax: c * TSCALE, ay: s * TILT * TSCALE, bx: -s * TSCALE, by: c * TILT * TSCALE, c, s, A: p }; }
// Converte um comprimento do modelo (ex.: ponta do canhão) para distância no mundo isométrico.
export function worldLenFor(A, len) { const p = groundAngle(A); const screen = len * TSCALE * Math.hypot(Math.cos(p), TILT * Math.sin(p)); const iso = Math.hypot(Math.cos(A) - Math.sin(A), (Math.cos(A) + Math.sin(A)) / 2); return screen / iso; }
function setT(g, F, z, dpr) { g.setTransform(dpr * F.ax, dpr * F.ay, dpr * F.bx, dpr * F.by, dpr * F.ox, dpr * (F.oy - z * ZS)); }
function scaled(poly, cx, cy, s) { return poly.map(([x, y]) => [cx + (x - cx) * s, cy + (y - cy) * s]); }

function extrude(P) {
  const { poly, z0, z1, base, F, tex, tf } = P, s0 = P.s0 ?? 1, s1 = P.s1 ?? 1;
  let cx = 0, cy = 0; poly.forEach(p => { cx += p[0]; cy += p[1]; }); cx /= poly.length; cy /= poly.length;
  const n = poly.length, ke = [], vis = [];
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n]; let nx = b[1] - a[1], ny = -(b[0] - a[0]); const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
    if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
    const wx = nx * F.c - ny * F.s, wy = nx * F.s + ny * F.c;
    ke.push(clamp(.58 + .45 * (wx * LIGHT[0] + wy * LIGHT[1]), .28, 1.08)); vis.push(wy > -.35);
  }
  const mid = Math.round((z0 + z1) / 2);
  return {
    z0, z1, draw(g, z, dpr) {
      const t = (z - z0) / Math.max(1, z1 - z0), s = s0 + (s1 - s0) * t, pts = scaled(poly, cx, cy, s);
      setT(g, F, z, dpr); g.lineJoin = 'round'; g.lineCap = 'round';
      if (z === z0) { path(g, pts); g.strokeStyle = INK; g.lineWidth = 2.6; g.stroke(); }
      path(g, pts); g.fillStyle = sh(base, .5 + .2 * t); g.fill();
      g.lineWidth = 1.8;
      for (let i = 0; i < n; i++) if (vis[i]) { const a = pts[i], b = pts[(i + 1) % n]; g.strokeStyle = sh(base, ke[i] * (.7 + .32 * t)); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); }
      if (z === mid && z1 - z0 > 5) { path(g, pts); g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = .9; g.stroke(); }
      if (z === z1) {
        if (tex) { g.save(); g.translate(cx, cy); g.scale(s1, s1); g.translate(-cx, -cy); g.drawImage(tex.c, -tex.ox, -tex.oy, tex.w, tex.h); g.restore(); } else if (tf) tf(g, pts);
        path(g, pts); g.strokeStyle = INK; g.lineWidth = 1.3; g.stroke();
      }
    },
  };
}

// =====================================================================================
// M1 ABRAXAS (inspirado no Abrams) — casco retangular, torre em cunha baixa e larga, turbina traseira, areia CARC
const A_HULL = [[-66, -25], [46, -25], [62, -20], [70, -9], [70, 9], [62, 20], [46, 25], [-66, 25]];
const A_TURRET = [[-28, -24], [12, -26], [32, -21], [44, -9], [44, 9], [32, 21], [12, 26], [-28, 24]];
const A_BUSTLE = [[-60, -20], [-28, -23], [-28, 23], [-60, 20]];

function paintHullA() {
  return plate(146, 56, 72, 28, (g) => {
    const R = rng(91); g.save(); path(g, A_HULL); g.clip();
    const gr = g.createLinearGradient(0, -26, 0, 26); gr.addColorStop(0, '#9c8a62'); gr.addColorStop(.5, '#c2ae84'); gr.addColorStop(1, '#8a7752'); g.fillStyle = gr; g.fillRect(-72, -28, 146, 56);
    blotches(g, R, 70, -66, -26, 70, 26, ['rgba(120,100,64,.32)', 'rgba(220,206,170,.25)', 'rgba(90,74,46,.28)'], 3, 10);
    grain(g, R, 1700, -66, -26, 70, 26);
    g.fillStyle = 'rgba(0,0,0,.12)'; path(g, [[46, -25], [62, -20], [70, -9], [70, 9], [62, 20], [46, 25]]); g.fill();
    seam(g, 46, -25, 46, 25); seam(g, 62, -20, 62, 20);
    // escotilha e periscópios do motorista
    g.fillStyle = '#7d6c4b'; g.beginPath(); g.ellipse(53, 0, 5, 6, 0, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = .7; g.stroke();
    for (const y of [-4, 0, 4]) { g.fillStyle = '#2b3a40'; g.fillRect(58.5, y - 1, 2.5, 2); }
    for (const sd of [-1, 1]) { g.fillStyle = '#f0e2a0'; g.fillRect(64, sd * 15 - 2, 4, 4); g.strokeStyle = INK; g.strokeRect(64, sd * 15 - 2, 4, 4); }
    // deck da turbina com grades
    g.fillStyle = 'rgba(0,0,0,.1)'; g.fillRect(-66, -22, 40, 44);
    for (const [x0, y0, w, h] of [[-62, -19, 16, 16], [-62, 3, 16, 16], [-42, -19, 14, 38]]) {
      g.fillStyle = '#2a261c'; g.fillRect(x0, y0, w, h); g.strokeStyle = INK; g.lineWidth = .8; g.strokeRect(x0, y0, w, h);
      for (let x = x0 + 1; x < x0 + w - .5; x += 2.2) { g.fillStyle = '#8f7f5c'; g.fillRect(x, y0 + 1, 1, h - 2); }
    }
    g.fillStyle = '#1b1915'; g.fillRect(-66, -10, 3, 20); for (let y = -9; y < 10; y += 2) { g.fillStyle = '#4a4436'; g.fillRect(-66, y, 3, .8); }
    for (const [x, y] of [[-20, -18], [-20, 18], [20, -20], [20, 20]]) { g.fillStyle = '#6e5f42'; g.beginPath(); g.arc(x, y, 2.2, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = .5; g.stroke(); }
    for (const sd of [-1, 1]) { g.strokeStyle = '#2d2a20'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-60, sd * 23); g.lineTo(40, sd * 23); g.stroke(); }
    rivets(g, [[48, -22], [48, 22], [30, -22], [30, 22], [-24, -22], [-24, 22]]);
    g.save(); g.translate(8, 0); g.rotate(-Math.PI / 2); g.fillStyle = 'rgba(40,36,26,.7)'; g.font = 'bold 7px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('A-12', 0, 0); g.restore();
    blotches(g, R, 26, -66, -26, 70, 26, ['rgba(110,86,52,.18)', 'rgba(60,48,30,.15)'], 2, 7);
    g.restore(); edgeShade(g, A_HULL);
  });
}
function paintTurretA() {
  return plate(104, 58, 62, 29, (g) => {
    const R = rng(57); g.save(); path(g, A_TURRET); g.clip();
    const gr = g.createLinearGradient(-30, -26, 44, 26); gr.addColorStop(0, '#cdb98f'); gr.addColorStop(.55, '#b9a47a'); gr.addColorStop(1, '#957f57'); g.fillStyle = gr; g.fillRect(-62, -29, 104, 58);
    blotches(g, R, 50, -30, -26, 44, 26, ['rgba(120,100,64,.3)', 'rgba(225,212,178,.25)', 'rgba(90,74,46,.26)'], 2.5, 8);
    grain(g, R, 1300, -30, -27, 44, 27);
    path(g, [[12, -26], [32, -21], [44, -9], [44, 9], [32, 21], [12, 26], [18, 14], [18, -14]]); g.fillStyle = 'rgba(0,0,0,.14)'; g.fill();
    seam(g, 18, -14, 18, 14); seam(g, 12, -26, 18, -14); seam(g, 12, 26, 18, 14);
    const hatch = (x, y, r) => { g.fillStyle = '#54482f'; g.beginPath(); g.arc(x, y, r + 1.3, 0, 7); g.fill(); const h = g.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, r); h.addColorStop(0, '#d8c69e'); h.addColorStop(1, '#8f7b53'); g.fillStyle = h; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = .6; g.stroke(); };
    hatch(-12, -11, 6.5); hatch(-10, 11, 6);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.fillStyle = '#25343a'; g.fillRect(-12 + Math.cos(a) * 8 - 1, -11 + Math.sin(a) * 8 - 1, 2, 2); }
    for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) { const x = 20 + (i % 3) * 4, y = sd * (19 + Math.floor(i / 3) * 3.2); g.fillStyle = '#3b3426'; g.beginPath(); g.arc(x, y, 1.6, 0, 7); g.fill(); g.fillStyle = '#0c0b08'; g.beginPath(); g.arc(x, y, .9, 0, 7); g.fill(); }
    for (const sd of [-1, 1]) { g.fillStyle = 'rgba(70,58,38,.35)'; g.fillRect(-26, sd * 22 - 2, 30, 4); }
    rivets(g, [[-24, -20], [-24, 20], [4, -22], [4, 22], [30, -16], [30, 16]]);
    blotches(g, R, 14, -30, -26, 44, 26, ['rgba(110,86,52,.18)'], 2, 6);
    g.restore(); edgeShade(g, A_TURRET);
  });
}
function paintBustleA() {
  return plate(36, 50, 62, 25, (g) => {
    const R = rng(13); g.save(); path(g, A_BUSTLE); g.clip();
    const gr = g.createLinearGradient(0, -24, 0, 24); gr.addColorStop(0, '#c4b088'); gr.addColorStop(1, '#94815a'); g.fillStyle = gr; g.fillRect(-62, -25, 36, 50);
    grain(g, R, 500, -60, -23, -28, 23);
    // painéis de alívio do paiol de munição
    for (const y of [-19, -6, 7]) { g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = .7; g.strokeRect(-56, y, 22, 11); g.strokeStyle = 'rgba(255,245,210,.25)'; g.strokeRect(-55.5, y + .5, 21, 10); }
    g.strokeStyle = 'rgba(40,34,22,.7)'; g.lineWidth = .5; for (let x = -60; x < -57; x += 1.2) { g.beginPath(); g.moveTo(x, -20); g.lineTo(x, 20); g.stroke(); }
    g.restore(); edgeShade(g, A_BUSTLE);
  });
}

// =====================================================================================
// Especificações dos tanques (atributos vêm de tankdefs.ts)
export const TANKS = {};
for (const d of TANK_LIST) {
  const info = { ...d }; delete info.gen;
  if (d.gen && !info.muzzle) info.muzzle = d.gen.turret.off + d.gen.barrel.x0 + d.gen.barrel.len - 2;
  TANKS[d.id] = info;
}

const block = (T, poly, z0, z1, base, fill) => extrude({ poly, z0, z1, base, F: T, tf: (g, pts) => { path(g, pts); g.fillStyle = fill; g.fill(); } });
const SPECS = {};
function buildSpec(kind) {
  if (SPECS[kind]) return SPECS[kind];
  let S;
  const def = TANK_LIST.find((d) => d.id === kind);
  if (def && def.gen) return (SPECS[kind] = genericSpec(def));
  if (kind === 'abrams') {
    const tex = { hull: paintHullA(), turret: paintTurretA(), bustle: paintBustleA() };
    S = {
      hull: A_HULL, hullZ: [6, 22], hullS1: .95, hullBase: [176, 158, 112], hullTex: tex.hull,
      trackY: 29, skirts: [[-60, -38], [-38, -16], [-16, 6], [6, 28], [28, 50]], skirtBase: [150, 134, 94], skirtGrad: ['#c9b58c', '#8e7b55'],
      tOff: 2, turretShadow: A_TURRET.concat([]).map(([x, y]) => [x * 1.1, y * 1.1]),
      turret: (T) => [
        extrude({ poly: A_BUSTLE, z0: 22, z1: 34, base: [160, 144, 102], F: T, tex: tex.bustle }),
        extrude({ poly: A_TURRET, z0: 22, z1: 35, base: [182, 164, 118], s1: .95, F: T, tex: tex.turret }),
        extrude({ poly: [[42, -9], [50, -7], [50, 7], [42, 9]], z0: 25, z1: 34, base: [150, 134, 94], F: T, tf: (g, pts) => { const gr = g.createLinearGradient(42, 0, 50, 0); gr.addColorStop(0, '#b8a37a'); gr.addColorStop(1, '#85724e'); path(g, pts); g.fillStyle = gr; g.fill(); g.fillStyle = '#1a1712'; g.fillRect(46, -2, 4, 4); } }),
        // mira principal do atirador ("doghouse")
        extrude({ poly: [[16, -20], [28, -20], [28, -12], [16, -12]], z0: 35, z1: 40, base: [168, 150, 108], F: T, tf: (g, pts) => { path(g, pts); g.fillStyle = '#b5a07a'; g.fill(); g.fillStyle = '#2a3a42'; g.fillRect(25, -19, 3, 6); } }),
        // CITV (visor independente do comandante)
        extrude({ poly: [[3, 11], [6, 10], [9, 11], [10, 14], [9, 17], [6, 18], [3, 17], [2, 14]], z0: 35, z1: 43, base: [150, 134, 94], F: T, tf: (g, pts) => { path(g, pts); g.fillStyle = '#a8946b'; g.fill(); g.fillStyle = '#2a3a42'; g.fillRect(7, 12, 2.5, 4); } }),
        // metralhadoras .50 (comandante) e M240 (municiador)
        block(T, [[-16, -15], [-8, -15], [-8, -8], [-16, -8]], 35, 39, [90, 84, 66], '#4d4a3a'),
        block(T, [[-14, -12.4], [14, -12.4], [14, -10.6], [-14, -10.6]], 39, 41, [30, 30, 26], '#22221c'),
        block(T, [[-12, 15], [6, 15], [6, 16.4], [-12, 16.4]], 36, 38, [34, 34, 28], '#26261f'),
      ],
      barrel: { zc: 30, segs: [[48, 70, 3.4, [170, 152, 108]], [70, 72, 3.9, [118, 106, 76]], [72, 81, 4.5, [178, 160, 114]], [81, 83, 3.9, [118, 106, 76]], [83, 97, 3.2, [170, 152, 108]], [97, 98.6, 3.5, [118, 106, 76]], [98.6, 112, 3.2, [170, 152, 108]], [112, 117, 3.7, [52, 48, 38]]] },
      antennas: [[-52, -17, 34, 34], [-52, 17, 34, 44]], cmd: [-12, -11, 37], helmet: '#7a6a48', tMaxY: 26, tZ1: 35, tF: 44, mortarAt: [-23, 0], wheels: 7,
    };
  } else {
    const tex = { hull: paintHull(), turret: paintTurret(), bustle: paintBustle(), roof: paintRoof() };
    S = {
      hull: HULL, hullZ: [6, 23], hullS1: .93, hullBase: OLIVE, hullTex: tex.hull,
      trackY: 28, skirts: [[-46, -29], [-27, -10], [-8, 9], [11, 28], [30, 42]], skirtBase: OLIVE_D, skirtGrad: ['#7a875c', '#4e5a38'],
      tOff: -12, turretShadow: TURRET.map(([x, y]) => [x * 1.1, y * 1.1]),
      turret: (T) => {
        const P = [
          extrude({ poly: BUSTLE, z0: 23, z1: 37, base: [92, 102, 64], F: T, tex: tex.bustle }),
          ...[-1, 1].map((sd) => block(T, [[6, sd * 22 - 2], [24, sd * 22 - 2], [24, sd * 22 + 2], [6, sd * 22 + 2]], 34, 41, [48, 50, 38], '#2d3022')),
          extrude({ poly: TURRET, z0: 23, z1: 45, base: [128, 140, 90], s0: 1, s1: .88, F: T, tex: tex.turret }),
        ];
        for (const side of [-1, 1]) {
          const cheek = [[2, side * 13], [9, side * 24], [24, side * 25], [36, side * 16], [31, side * 10], [10, side * 11]];
          P.push(extrude({ poly: cheek, z0: 29, z1: 42, base: [112, 122, 78], F: T, tf: (g) => {
            const shd = g.createLinearGradient(0, side * 11, 0, side * 25); shd.addColorStop(0, '#839066'); shd.addColorStop(.55, '#68764e'); shd.addColorStop(1, '#4c5938');
            path(g, cheek); g.fillStyle = shd; g.fill(); g.strokeStyle = 'rgba(0,0,0,.52)'; g.lineWidth = .75;
            for (let x = 10; x <= 28; x += 6) { g.beginPath(); g.moveTo(x, side * 12); g.lineTo(x + 4, side * 22); g.stroke(); }
            for (const [x, y] of [[7, side * 15], [12, side * 22], [25, side * 22], [32, side * 16]]) { g.fillStyle = '#202319'; g.beginPath(); g.arc(x, y, 1.3, 0, 7); g.fill(); }
          } }));
        }
        P.push(extrude({ poly: ROOF, z0: 45, z1: 48, base: [130, 142, 94], F: T, tex: tex.roof }));
        P.push(extrude({ poly: [[36, -11], [47, -8], [47, 8], [36, 11]], z0: 29, z1: 45, base: [100, 108, 70], F: T, tf: (g, pts) => { const gr = g.createLinearGradient(36, 0, 47, 0); gr.addColorStop(0, '#6b7650'); gr.addColorStop(1, '#4b5535'); path(g, pts); g.fillStyle = gr; g.fill(); g.fillStyle = '#16180f'; g.fillRect(40, -2, 7, 4); } }));
        P.push(block(T, [[-14, 9], [-8, 9], [-8, 15], [-14, 15]], 48, 53, [60, 62, 46], '#3a3d2c'));
        P.push(block(T, [[-16, 11.2], [10, 11.2], [10, 13.4], [-16, 13.4]], 53, 56, [28, 28, 24], '#1f201a'));
        return P;
      },
      barrel: { zc: 37, segs: [[44, 62, 3.6, [86, 92, 64]], [62, 63.5, 4.5, [60, 64, 46]], [63.5, 72, 5.1, [78, 84, 58]], [72, 73.5, 4.5, [60, 64, 46]], [73.5, 78, 3.8, [236, 236, 224]], [78, 84, 3.8, [84, 90, 62]], [84, 89, 3.8, [236, 236, 224]], [89, 104, 3.8, [84, 90, 62]], [104, 109, 4.6, [34, 36, 28]]] },
      antennas: [[-46, -17, 40, 38], [-46, 17, 40, 50]], cmd: [-16, -11, 48], helmet: '#4f6035', tMaxY: 27, tZ1: 45, tF: 40, mortarAt: [-33, 16], wheels: 7,
    };
  }
  return (SPECS[kind] = S);
}


// ---------------------------------------------------------------- construtor paramétrico
function boundsOf(poly) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of poly) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } return { x0, y0, x1, y1 }; }
function paintCamo(g, R, pal, B) {
  const { x0, y0, x1, y1 } = B, w = x1 - x0, h = y1 - y0;
  if (pal.camoType === 'nato') {
    for (const col of pal.camo) for (let i = 0; i < Math.ceil(w * h / 900); i++) { g.fillStyle = col; g.beginPath(); const cx = x0 + R() * w, cy = y0 + R() * h; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.283, rr = (5 + R() * 8); const px = cx + Math.cos(a) * rr * 1.5, py = cy + Math.sin(a) * rr; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.fill(); }
  } else if (pal.camoType === 'splinter') {
    for (const col of pal.camo) for (let i = 0; i < Math.ceil(w * h / 700); i++) { g.fillStyle = col; g.beginPath(); const cx = x0 + R() * w, cy = y0 + R() * h, n = 3 + ((R() * 2) | 0); for (let k = 0; k < n; k++) { const px = cx + (R() - .5) * 26, py = cy + (R() - .5) * 14; k ? g.lineTo(px, py) : g.moveTo(px, py); } g.closePath(); g.fill(); }
  } else if (pal.camoType === 'digital') {
    const q = 2.2;
    for (const col of pal.camo) for (let i = 0; i < Math.ceil(w * h / 500); i++) { const cx = x0 + R() * w, cy = y0 + R() * h; g.fillStyle = col; for (let k = 0; k < 22; k++) g.fillRect(Math.round((cx + (R() - .5) * 14) / q) * q, Math.round((cy + (R() - .5) * 9) / q) * q, q, q); }
  } else blotches(g, R, 40, x0, y0, x1, y1, ['rgba(40,48,28,.25)', 'rgba(150,150,110,.14)'], 3, 9);
}
function bricks(g, x0, x1, y0, y1, bw, bh, col) {
  for (let x = x0; x < x1 - .5; x += bw) for (let y = y0; y < y1 - .5; y += bh) { g.fillStyle = col; g.fillRect(x + .3, y + .3, bw - .6, bh - .6); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = .5; g.strokeRect(x + .3, y + .3, bw - .6, bh - .6); g.fillStyle = 'rgba(255,255,230,.18)'; g.fillRect(x + .5, y + .5, bw - 1, .5); }
}
function genericPlate(poly, pal, seed, detail) {
  const B = boundsOf(poly), ox = -B.x0 + 3, oy = -B.y0 + 3, w = B.x1 - B.x0 + 6, h = B.y1 - B.y0 + 6;
  return plate(w, h, ox, oy, (g) => {
    const R = rng(seed); g.save(); path(g, poly); g.clip();
    const gr = g.createLinearGradient(B.x0, B.y0, B.x1, B.y1); gr.addColorStop(0, pal.light); gr.addColorStop(.55, pal.mid); gr.addColorStop(1, pal.shade);
    g.fillStyle = gr; g.fillRect(B.x0 - 3, B.y0 - 3, w, h);
    paintCamo(g, R, pal, B); grain(g, R, Math.round(w * h * .3), B.x0, B.y0, B.x1, B.y1);
    detail(g, R, B);
    blotches(g, R, 16, B.x0, B.y0, B.x1, B.y1, ['rgba(70,52,30,.18)', 'rgba(30,24,14,.15)'], 2, 6);
    for (let i = 0; i < 30; i++) { g.strokeStyle = 'rgba(200,195,160,.28)'; g.lineWidth = .4; const x = B.x0 + R() * (B.x1 - B.x0), y = B.y0 + R() * (B.y1 - B.y0); g.beginPath(); g.moveTo(x, y); g.lineTo(x + 1 + R() * 3, y + (R() - .5) * 2); g.stroke(); }
    g.restore(); edgeShade(g, poly);
  });
}
const mixHex = (hex, k) => { const n = parseInt(hex.slice(1), 16); return `rgb(${clamp(((n >> 16) & 255) * k, 0, 255) | 0},${clamp(((n >> 8) & 255) * k, 0, 255) | 0},${clamp((n & 255) * k, 0, 255) | 0})`; };
function txtMark(g, text, x, y, size, col, rot = -Math.PI / 2) { g.save(); g.translate(x, y); g.rotate(rot); g.fillStyle = col; g.font = `bold ${size}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 0, 0); g.restore(); }
function hatchAt(g, x, y, r, pal) { g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.arc(x, y, r + 1.3, 0, 7); g.fill(); const h = g.createRadialGradient(x - 1.5, y - 1.5, 0, x, y, r); h.addColorStop(0, mixHex(pal.light, 1.2)); h.addColorStop(1, mixHex(pal.mid, .8)); g.fillStyle = h; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = .6; g.stroke(); g.fillStyle = '#222'; g.fillRect(x - 1, y - 1, 2, 2); }

function genericSpec(def) {
  const G = def.gen, pal = G.pal, H = G.hull, TT = G.turret, BA = G.barrel, EX = G.ex || {};
  const hull = [[-H.L, -H.W], [H.F - H.glacis, -H.W], [H.F - H.glacis * .35, -(H.W - H.taper * .55)], [H.F, -(H.W - H.taper)], [H.F, H.W - H.taper], [H.F - H.glacis * .35, H.W - H.taper * .55], [H.F - H.glacis, H.W], [-H.L, H.W]];
  const hullTex = genericPlate(hull, pal, def.id.length * 31 + 7, (g, R) => {
    path(g, [[H.F - H.glacis, -H.W], [H.F - H.glacis * .35, -(H.W - H.taper * .55)], [H.F, -(H.W - H.taper)], [H.F, H.W - H.taper], [H.F - H.glacis * .35, H.W - H.taper * .55], [H.F - H.glacis, H.W]]); g.fillStyle = 'rgba(0,0,0,.13)'; g.fill();
    seam(g, H.F - H.glacis, -H.W, H.F - H.glacis, H.W);
    if (H.era) bricks(g, H.F - H.glacis + 2, H.F - 3, -(H.W - H.taper) + 1, H.W - H.taper - 1, 4.6, 4.2, mixHex(pal.mid, .95));
    else hatchAt(g, H.F - H.glacis * .55, 0, 4.4, pal);
    for (const sd of [-1, 1]) { g.fillStyle = '#ece0a0'; g.fillRect(H.F - 5, sd * (H.W - H.taper - 3) - 2, 3.5, 4); g.strokeStyle = INK; g.lineWidth = .5; g.strokeRect(H.F - 5, sd * (H.W - H.taper - 3) - 2, 3.5, 4); }
    // deck do motor (traseira) com grades
    for (const [gy, gh] of [[-H.W + 4, H.W - 6], [2, H.W - 6]]) { const x0 = -H.L + 4, w = 26; g.fillStyle = '#23241b'; g.fillRect(x0, gy, w, gh); g.strokeStyle = INK; g.lineWidth = .7; g.strokeRect(x0, gy, w, gh); for (let x = x0 + 1; x < x0 + w - .5; x += 2.2) { g.fillStyle = mixHex(pal.mid, .85); g.fillRect(x, gy + 1, 1, gh - 2); } }
    seam(g, -H.L + 33, -H.W, -H.L + 33, H.W);
    for (const sd of [-1, 1]) { g.fillStyle = mixHex(pal.mid, .9); g.fillRect(-14, sd * (H.W - 4) - 2.5, 24, 5); g.strokeStyle = INK; g.lineWidth = .5; g.strokeRect(-14, sd * (H.W - 4) - 2.5, 24, 5); g.strokeStyle = '#1d1c16'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(-H.L + 6, sd * (H.W - 1.5)); g.lineTo(H.F - H.glacis - 4, sd * (H.W - 1.5)); g.stroke(); }
    rivets(g, [[H.F - H.glacis - 3, -H.W + 3], [H.F - H.glacis - 3, H.W - 3], [-H.L + 3, -H.W + 3], [-H.L + 3, H.W - 3], [0, -H.W + 2], [0, H.W - 2]]);
    if (pal.cross) { g.save(); g.translate(-H.L + 40, 0); g.fillStyle = '#f2f2ea'; g.fillRect(-4, -1.6, 8, 3.2); g.fillRect(-1.6, -4, 3.2, 8); g.fillStyle = '#111'; g.fillRect(-3.2, -.9, 6.4, 1.8); g.fillRect(-.9, -3.2, 1.8, 6.4); g.restore(); }
  });
  // ---------------- torre
  const F = TT.F, Rr = TT.R, W = TT.W; let tpoly;
  if (TT.type === 'wedge') { const pt = TT.point ?? .15; tpoly = [[-Rr, -W * .92], [F * .12, -W], [F * .55, -W * .94], [F, -W * pt], [F, W * pt], [F * .55, W * .94], [F * .12, W], [-Rr, W * .92]]; }
  else if (TT.type === 'round') { tpoly = []; for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2, c = Math.cos(a); tpoly.push([c * (c > 0 ? F : Rr), Math.sin(a) * W]); } }
  else if (TT.type === 'armata') tpoly = [[-Rr, -W * .85], [-Rr * .6, -W], [F * .5, -W], [F, -W * .55], [F, W * .55], [F * .5, W], [-Rr * .6, W], [-Rr, W * .85]];
  else { const ch = TT.chamfer ?? .7; tpoly = [[-Rr, -W], [F * ch, -W], [F, -W * .68], [F, W * .68], [F * ch, W], [-Rr, W]]; }
  const tz0 = TT.z[0], tz1 = TT.z[1];
  const turretTex = genericPlate(tpoly, pal, def.id.length * 17 + 3, (g, R) => {
    if (TT.type === 'wedge' || TT.type === 'armata') { path(g, [[F * .55, -W * .94], [F, -W * (TT.point ?? .55)], [F, W * (TT.point ?? .55)], [F * .55, W * .94]]); g.fillStyle = 'rgba(0,0,0,.14)'; g.fill(); seam(g, F * .55, -W, F * .55, W); }
    if (TT.era === 'front') for (const sd of [-1, 1]) { g.save(); path(g, [[F * .55, sd * W * .94], [F, sd * W * (TT.point ?? .2)], [F * .9, 0], [F * .55, 0]]); g.clip(); bricks(g, F * .5, F, -W, W, 4.4, 4, mixHex(pal.mid, 1.05)); g.restore(); }
    if (TT.era === 'bricks') { for (let i = 0; i < 26; i++) { const a = (R() - .5) * 2.2, d = 8 + R() * 14; const x = Math.cos(a) * d + 4, y = Math.sin(a) * d * 1.1; g.fillStyle = mixHex(pal.mid, .95 + R() * .15); g.fillRect(x - 2.2, y - 1.8, 4.4, 3.6); g.strokeStyle = 'rgba(0,0,0,.55)'; g.lineWidth = .5; g.strokeRect(x - 2.2, y - 1.8, 4.4, 3.6); } }
    if (TT.type === 'box') { seam(g, F * (TT.chamfer ?? .7), -W, F * (TT.chamfer ?? .7), W); seam(g, 0, -W, 0, W); }
    if (EX.cupola) { hatchAt(g, EX.cupola[0], EX.cupola[1], 6.4, pal); for (let i = 0; i < 6; i++) { const a = i / 6 * 6.283; g.fillStyle = '#25343a'; g.fillRect(EX.cupola[0] + Math.cos(a) * 8 - 1, EX.cupola[1] + Math.sin(a) * 8 - 1, 2, 2); } }
    if (EX.hatch2) hatchAt(g, EX.hatch2[0], EX.hatch2[1], 5.4, pal);
    if (EX.smoke === 'tubes') for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const x = F * .3 + i * 3.6, y = sd * (W * .82); g.fillStyle = '#2d3022'; g.beginPath(); g.arc(x, y, 1.5, 0, 7); g.fill(); g.fillStyle = '#0a0b08'; g.beginPath(); g.arc(x, y, .8, 0, 7); g.fill(); }
    rivets(g, [[-Rr + 4, -W * .7], [-Rr + 4, W * .7], [F * .3, -W * .8], [F * .3, W * .8]]);
    if (pal.mark) txtMark(g, pal.mark, -Rr + 9, 0, 7, pal.markCol);
  });
  const parts = [];
  const zc = Math.round(tz0 + (tz1 - tz0) * .5);
  const tMaxY = W;
  // canhão
  const b0 = BA.x0, b1 = BA.x0 + BA.len, col = BA.col, dark = col.map((v) => v * .62);
  const segs = [[b0, b1 - 4, BA.r, col]];
  for (const f of BA.rings || []) { const x = b0 + BA.len * f; segs.push([x, x + 1.6, BA.r + .45, dark]); }
  if (BA.evac) { const x = b0 + BA.len * BA.evac[0]; segs.push([x, x + BA.evac[1], BA.evac[2], col.map((v) => v * 1.04)]); segs.push([x - 1, x, BA.evac[2] - .4, dark]); segs.push([x + BA.evac[1], x + BA.evac[1] + 1, BA.evac[2] - .4, dark]); }
  segs.push([b1 - 4, b1, BA.r + (BA.muzzle === 'ref' ? .2 : .5), [44, 46, 36]]);
  const bustleTex = TT.bustle ? genericPlate([[-Rr - TT.bustle.len, -W * .78], [-Rr + 1, -W * .85], [-Rr + 1, W * .85], [-Rr - TT.bustle.len, W * .78]], pal, 77, (g) => {
    g.strokeStyle = 'rgba(30,30,20,.6)'; g.lineWidth = .5; for (let x = -Rr - TT.bustle.len + 1; x < -Rr; x += 2.4) { g.beginPath(); g.moveTo(x, -W * .76); g.lineTo(x, W * .76); g.stroke(); }
  }) : null;
  const S = {
    hull, hullZ: H.z, hullS1: .94, hullBase: pal.base, hullTex,
    trackY: G.track.y, wheels: G.track.wheels, skirtStyle: G.track.skirt,
    skirts: G.track.skirt === 'rubber' ? [[-56, -38], [-38, -20], [-20, -2], [-2, 16], [16, 34], [34, 48]] : [[-H.L + 6, -H.L + 28], [-H.L + 28, -H.L + 50], [-H.L + 50, -H.L + 72], [-H.L + 72, -H.L + 94], [-H.L + 94, H.F - 18]],
    skirtBase: pal.dark, skirtGrad: [pal.light, pal.shade],
    hullExtras: EX.drums ? (Fr) => [extrude({ poly: [[-H.L - 9, -18], [-H.L - 1, -18], [-H.L - 1, 18], [-H.L - 9, 18]], z0: 11, z1: 19, base: [70, 78, 50], F: Fr, tf: (g, pts) => { path(g, pts); const gr = g.createLinearGradient(-H.L - 9, 0, -H.L - 1, 0); gr.addColorStop(0, '#3e4730'); gr.addColorStop(.5, '#6c7a4c'); gr.addColorStop(1, '#3a432c'); g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = .7; for (const y of [-6, 6]) { g.beginPath(); g.moveTo(-H.L - 9, y); g.lineTo(-H.L - 1, y); g.stroke(); } } })] : null,
    tOff: TT.off, tMaxY, tZ1: tz1, tF: F, mortarAt: [-Rr + 7, W * .42], turretShadow: tpoly.map(([x, y]) => [x * 1.1, y * 1.1]),
    turret: (T) => {
      const P = [];
      if (TT.bustle) P.push(extrude({ poly: [[-Rr - TT.bustle.len, -W * .78], [-Rr + 1, -W * .85], [-Rr + 1, W * .85], [-Rr - TT.bustle.len, W * .78]], z0: tz0 + 1, z1: TT.bustle.top, base: pal.dark, F: T, tex: bustleTex }));
      P.push(extrude({ poly: tpoly, z0: tz0, z1: tz1, base: pal.base, s1: TT.s1, F: T, tex: turretTex }));
      if (TT.era === 'brow') for (const sd of [-1, 1]) { const poly = [[F * .3, sd * 3], [F * 1.02, sd * 4], [F * .78, sd * W * .86], [F * .05, sd * W * .98]]; P.push(extrude({ poly, z0: tz0 + 4, z1: tz1 - 2, base: pal.base, F: T, tf: (g) => { path(g, poly); g.save(); g.clip(); g.fillStyle = pal.mid; g.fill(); bricks(g, 0, F + 4, -W, W, 4.6, 4.2, mixHex(pal.light, .95)); g.restore(); } })); }
      if (TT.type !== 'round') P.push(extrude({ poly: [[F - 2, -8], [F + 6, -6.5], [F + 6, 6.5], [F - 2, 8]], z0: zc - 5, z1: zc + 5, base: pal.dark, F: T, tf: (g, pts) => { path(g, pts); g.fillStyle = pal.shade; g.fill(); g.fillStyle = '#16180f'; g.fillRect(F + 2, -2, 4, 4); } }));
      else P.push(extrude({ poly: [[F - 5, -6], [F + 3, -5], [F + 3, 5], [F - 5, 6]], z0: zc - 4, z1: zc + 4, base: pal.dark, F: T, tf: (g, pts) => { path(g, pts); g.fillStyle = pal.shade; g.fill(); } }));
      for (const [x0, y0, x1, y1, h] of EX.sights || []) P.push(extrude({ poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0: tz1 - 1, z1: tz1 + h, base: pal.base, F: T, tf: (g, pts) => { path(g, pts); g.fillStyle = pal.mid; g.fill(); g.fillStyle = '#2a3a42'; g.fillRect(x1 - 2.6, y0 + 1, 2.2, y1 - y0 - 2); } }));
      if (EX.smoke === 'block') for (const sd of [-1, 1]) P.push(block(T, [[F * .2, sd * W * .9 - 2], [F * .62, sd * W * .9 - 2], [F * .62, sd * W * .9 + 2], [F * .2, sd * W * .9 + 2]], tz1 - 6, tz1, [48, 50, 38], '#2d3022'));
      if (EX.snorkel) P.push(extrude({ poly: [[-Rr - 2, -W * .55], [-Rr + 20, -W * .55], [-Rr + 20, -W * .55 + 3.2], [-Rr - 2, -W * .55 + 3.2]], z0: tz1 - 7, z1: tz1 - 3, base: [74, 80, 54], F: T, tf: (g, pts) => { path(g, pts); g.fillStyle = '#5a6340'; g.fill(); } }));
      if (EX.mg && EX.cupola) { const [cx, cy] = EX.cupola; P.push(block(T, [[cx - 4, cy - 3], [cx + 3, cy - 3], [cx + 3, cy + 3], [cx - 4, cy + 3]], tz1, tz1 + 4, [60, 62, 46], '#3a3d2c')); P.push(block(T, [[cx - 4, cy - .9], [cx + 18, cy - .9], [cx + 18, cy + .9], [cx - 4, cy + .9]], tz1 + 4, tz1 + 6, [28, 28, 24], '#1f201a')); }
      if (EX.rws) { const [cx, cy] = EX.rws; P.push(block(T, [[cx - 5, cy - 4], [cx + 5, cy - 4], [cx + 5, cy + 4], [cx - 5, cy + 4]], tz1, tz1 + 5, [80, 84, 64], '#4a4e3a')); P.push(block(T, [[cx, cy - .9], [cx + 20, cy - .9], [cx + 20, cy + .9], [cx, cy + .9]], tz1 + 3, tz1 + 5, [28, 28, 24], '#1f201a')); }
      return P;
    },
    barrel: { zc, segs },
    antennas: [[-Rr + 4, -W * .7, tz1, 34], [-Rr + 4, W * .7, tz1, 44]],
    cmd: EX.cupola ? [EX.cupola[0], EX.cupola[1], tz1] : null, helmet: '#3f4a2c',
  };
  return S;
}

// ================================================================ EQUIPAMENTOS MONTADOS
// Face VERTICAL frontal de uma peça (plano em x = constante): mostra bocas de tubos e ogivas.
function vface(F, x, zTop, draw) {
  return { z0: zTop, z1: zTop, draw(g, z, r) {
    if (F.s < 0.12) return; // só quando a frente está virada para a câmera
    g.setTransform(r * F.bx, r * F.by, 0, -r * ZS, r * (F.ox + x * F.ax), r * (F.oy + x * F.ay)); draw(g);
  } };
}
const HAZ = (g, x0, y0, w, h) => { g.save(); g.beginPath(); g.rect(x0, y0, w, h); g.clip(); g.fillStyle = '#e8c23a'; g.fillRect(x0, y0, w, h); g.fillStyle = '#16140e'; for (let x = x0 - h; x < x0 + w + h; x += 3.2) { g.beginPath(); g.moveTo(x, y0); g.lineTo(x + 1.6, y0); g.lineTo(x + 1.6 - h, y0 + h); g.lineTo(x - h, y0 + h); g.fill(); } g.restore(); g.strokeStyle = INK; g.lineWidth = .5; g.strokeRect(x0, y0, w, h); };
const cylTop = (g, x0, x1, yc, rad, c0, c1, c2) => { const gr = g.createLinearGradient(0, yc - rad, 0, yc + rad); gr.addColorStop(0, c0); gr.addColorStop(.45, c1); gr.addColorStop(1, c2); g.fillStyle = gr; g.beginPath(); g.moveTo(x0, yc - rad); g.lineTo(x1, yc - rad); g.arc(x1, yc, rad, -Math.PI / 2, Math.PI / 2); g.lineTo(x0, yc + rad); g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = .7; g.stroke(); };

// [Q] Casulo de foguetes — lateral direita da torre
function podParts(T, S) {
  const W = S.tMaxY, y0 = W + 1.5, y1 = W + 15, x0 = -16, x1 = 20, z1 = S.tZ1 + 2, z0 = z1 - 12;
  return [
    block(T, [[x0 + 9, W - 4], [x1 - 9, W - 4], [x1 - 9, y0 + 1], [x0 + 9, y0 + 1]], z0 + 3, z0 + 7, [60, 62, 48], '#3a3d2e'),
    extrude({ poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, base: [104, 112, 74], F: T, tf: (g, pts) => {
      const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, '#93a06a'); gr.addColorStop(1, '#55603c'); path(g, pts); g.fillStyle = gr; g.fill();
      HAZ(g, x0 + 2, y0 + 1.2, 9, y1 - y0 - 2.4);
      for (let c = 0; c < 3; c++) { const yc = y0 + 2.6 + c * 4.2; cylTop(g, x0 + 13, x1 - 2, yc, 1.7, '#c9cdb8', '#8a907a', '#4a4f40'); g.fillStyle = '#d23a2a'; g.beginPath(); g.moveTo(x1 - 2, yc - 1.5); g.lineTo(x1 + 1.6, yc); g.lineTo(x1 - 2, yc + 1.5); g.fill(); }
      rivets(g, [[x0 + 12, y0 + 1.5], [x0 + 12, y1 - 1.5], [x1 - 3, y0 + 1.2], [x1 - 3, y1 - 1.2]], .7);
    } }),
    vface(T, x1, z1, (g) => {
      g.fillStyle = '#3c4430'; g.fillRect(y0, z0, y1 - y0, z1 - z0); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(y0, z0, y1 - y0, z1 - z0);
      for (let rr = 0; rr < 2; rr++) for (let c = 0; c < 3; c++) { const u = y0 + 2.4 + c * 4.3, v = z0 + 3 + rr * 5.4; g.fillStyle = '#0b0c09'; g.beginPath(); g.arc(u, v, 2.1, 0, 7); g.fill(); g.fillStyle = '#e04030'; g.beginPath(); g.arc(u, v, 1.2, 0, 7); g.fill(); g.fillStyle = 'rgba(255,230,200,.8)'; g.beginPath(); g.arc(u - .4, v + .4, .4, 0, 7); g.fill(); }
    }),
  ];
}
// [R] Lançador de mísseis guiados (2 tubos) — lateral esquerda da torre
function atgmParts(T, S) {
  const W = S.tMaxY, y1 = -(W + 1.5), y0 = -(W + 14), x0 = -12, x1 = 24, z1 = S.tZ1 + 1, z0 = z1 - 10;
  return [
    block(T, [[x0 + 10, y1 - 1], [x1 - 12, y1 - 1], [x1 - 12, -(W - 4)], [x0 + 10, -(W - 4)]], z0 + 3, z0 + 7, [60, 62, 48], '#3a3d2e'),
    extrude({ poly: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], z0, z1, base: [88, 96, 64], F: T, tf: (g, pts) => {
      path(g, pts); g.fillStyle = '#3f4832'; g.fill();
      for (const yc of [y0 + 3.3, y0 + 9.3]) { cylTop(g, x0 + 1, x1 - 2.5, yc, 2.9, '#a2ad7c', '#6c7650', '#384029'); g.fillStyle = '#f2f0e4'; g.fillRect(x1 - 10, yc - 2.9, 2.2, 5.8); g.fillStyle = '#e8c23a'; g.fillRect(x0 + 5, yc - 2.9, 1.6, 5.8); g.fillStyle = '#ff8a24'; g.beginPath(); g.moveTo(x1 - 2.5, yc - 2.2); g.lineTo(x1 + 1.8, yc); g.lineTo(x1 - 2.5, yc + 2.2); g.fill(); g.strokeStyle = INK; g.lineWidth = .5; g.stroke(); }
    } }),
    vface(T, x1, z1, (g) => {
      g.fillStyle = '#2f3626'; g.fillRect(y0, z0, y1 - y0, z1 - z0); g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(y0, z0, y1 - y0, z1 - z0);
      for (const u of [y0 + 3.3, y0 + 9.3]) { const v = (z0 + z1) / 2; g.fillStyle = '#0b0c09'; g.beginPath(); g.arc(u, v, 3, 0, 7); g.fill(); g.fillStyle = '#ff8a24'; g.beginPath(); g.arc(u, v, 1.9, 0, 7); g.fill(); g.fillStyle = '#ffd9a0'; g.beginPath(); g.arc(u - .5, v + .5, .7, 0, 7); g.fill(); }
    }),
  ];
}
// [E] Lançadores de granadas de fumaça — dois blocos de 4 tubos na frente da torre
function smokeParts(T, S) {
  const P = [], x0 = S.tF * .12, x1 = x0 + 14, z0 = S.tZ1 - 2, z1 = S.tZ1 + 5;
  for (const sd of [-1, 1]) {
    const yc = sd * S.tMaxY * .74, ya = yc - 3.4, yb = yc + 3.4;
    P.push(extrude({ poly: [[x0, ya], [x1, ya], [x1, yb], [x0, yb]], z0, z1, base: [70, 76, 54], F: T, tf: (g, pts) => {
      path(g, pts); g.fillStyle = '#4a5238'; g.fill();
      for (let i = 0; i < 4; i++) { const x = x0 + 2.2 + i * 3.25; g.fillStyle = '#0d0e0a'; g.beginPath(); g.arc(x, yc, 1.5, 0, 7); g.fill(); g.strokeStyle = '#e8c23a'; g.lineWidth = .55; g.stroke(); g.fillStyle = '#c8c4b0'; g.beginPath(); g.arc(x, yc, .75, 0, 7); g.fill(); }
    } }));
    P.push(vface(T, x1, z1, (g) => {
      g.fillStyle = '#3a4130'; g.fillRect(ya, z0, yb - ya, z1 - z0); g.strokeStyle = INK; g.lineWidth = .8; g.strokeRect(ya, z0, yb - ya, z1 - z0);
      for (const [du, dv] of [[-1.6, 1.8], [1.6, 1.8], [-1.6, 5], [1.6, 5]]) { g.fillStyle = '#0b0c09'; g.beginPath(); g.arc(yc + du, z0 + dv, 1.3, 0, 7); g.fill(); g.fillStyle = '#d8d4c0'; g.beginPath(); g.arc(yc + du, z0 + dv, .6, 0, 7); g.fill(); }
    }));
  }
  return P;
}
// [C] Morteiro de 60 mm — tubo inclinado em 3D (empilhamento de discos) com placa-base e bipé
function mortarParts(T, S) {
  const [bx, by] = S.mortarAt, zb = S.tZ1, L = 22, tilt = .5;
  const base = [[bx - 6, by - 5], [bx + 6, by - 5], [bx + 6, by + 5], [bx - 6, by + 5]];
  return [
    extrude({ poly: base, z0: zb, z1: zb + 2, base: [56, 58, 46], F: T, tf: (g, pts) => { path(g, pts); g.fillStyle = '#3a3c30'; g.fill(); rivets(g, [[bx - 4.5, by - 3.5], [bx + 4.5, by - 3.5], [bx - 4.5, by + 3.5], [bx + 4.5, by + 3.5]], .6); } }),
    { z0: zb + 2, z1: zb + 2 + L, draw(g, z, r) {
      setT(g, T, z, r); const k = z - zb - 2, cx = bx + k * tilt, rad = 3.1;
      if (k <= 11) for (const sd of [-1, 1]) { const f = k / 11, lx = bx + 11 + (cx + 0 - (bx + 11)) * f, ly = by + sd * 6 * (1 - f); g.fillStyle = '#1f211a'; g.beginPath(); g.arc(lx, ly, .8, 0, 7); g.fill(); }
      const gr = g.createRadialGradient(cx - 1.2, by - 1.2, .3, cx, by, rad); gr.addColorStop(0, '#a6b07e'); gr.addColorStop(.6, '#5f6a44'); gr.addColorStop(1, '#2c3220');
      g.fillStyle = INK; g.beginPath(); g.arc(cx, by, rad + .8, 0, 7); g.fill();
      g.fillStyle = (k > 15 && k < 18) ? '#e8c23a' : gr; g.beginPath(); g.arc(cx, by, rad, 0, 7); g.fill();
      if (k === L) { g.fillStyle = '#070806'; g.beginPath(); g.arc(cx, by, rad * .62, 0, 7); g.fill(); g.strokeStyle = '#8c9470'; g.lineWidth = .6; g.beginPath(); g.arc(cx, by, rad * .85, 0, 7); g.stroke(); }
    } },
  ];
}
export const EQ = { rockets: 1, missile: 2, smoke: 4, mortar: 8 };
function equipmentParts(T, S, eq) {
  const P = [];
  if (eq & EQ.rockets) P.push(...podParts(T, S));
  if (eq & EQ.missile) P.push(...atgmParts(T, S));
  if (eq & EQ.smoke) P.push(...smokeParts(T, S));
  if (eq & EQ.mortar) P.push(...mortarParts(T, S));
  return P;
}
// Posições de montagem (coordenadas locais da torre) usadas pelo motor para originar os disparos.
export function mountPoints(kind) {
  const S = buildSpec(TANKS[kind] ? kind : 'merkava');
  return { tOff: S.tOff, rockets: [20, S.tMaxY + 8], missile: [24, -(S.tMaxY + 8)], smoke: [S.tF * .12 + 14, S.tMaxY * .74], mortar: [S.mortarAt[0] + 11, S.mortarAt[1]] };
}

function barrelPart(T, B, rk) {
  const { zc, segs } = B; let mr = 0; for (const s of segs) mr = Math.max(mr, s[2]);
  const z0 = Math.floor(zc - mr), z1 = Math.ceil(zc + mr), last = segs[segs.length - 1];
  return { z0, z1, draw(g, z, dpr) {
    setT(g, T, z, dpr);
    const dz = z - zc;
    for (const [x0, x1, r, col] of segs) {
      if (Math.abs(dz) > r) continue; const w = Math.sqrt(r * r - dz * dz), k = .5 + .75 * ((dz + r) / (2 * r));
      g.fillStyle = sh(col, k); g.fillRect(x0 - rk, -w, x1 - x0, w * 2);
      if (Math.abs(dz) > r - 1.1 || z === z0) { g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x0 - rk, -w, x1 - x0, .8); g.fillRect(x0 - rk, w - .8, x1 - x0, .8); }
    }
    if (Math.abs(dz) < 1.6) { g.fillStyle = '#060708'; g.fillRect(last[1] - 1.5 - rk, -1.4, 1.5, 2.8); }
    if (z === z1 || z === z0) for (const [x0, x1, r] of segs) { const w = Math.sqrt(Math.max(0, r * r - dz * dz)); if (w <= 0) continue; g.strokeStyle = INK; g.lineWidth = 1; g.strokeRect(x0 - rk, -w, x1 - x0, w * 2); }
  } };
}

function layer(parts, g, r) { let zmax = 0; for (const p of parts) zmax = Math.max(zmax, p.z1); for (let z = 0; z <= zmax; z++) for (const p of parts) if (z >= p.z0 && z <= p.z1) p.draw(g, z, r); }
const proj = (F, pts) => pts.map(([x, y]) => [F.ox + x * F.ax + y * F.bx, F.oy + x * F.ay + y * F.by]);

class LRU {
  constructor(max) { this.max = max; this.m = new Map(); }
  get(k) { const v = this.m.get(k); if (v) { this.m.delete(k); this.m.set(k, v); } return v; }
  set(k, v) { this.m.set(k, v); if (this.m.size > this.max) this.m.delete(this.m.keys().next().value); }
  clear() { this.m.clear(); }
}
const DIRS = 128, STEP = Math.PI * 2 / DIRS;
const PW = 300, PH = 250, POX = 150, POY = 165;

// Renderiza casco e torre separadamente e guarda cada direção em cache:
// o desenho pesado em camadas só acontece quando o ângulo muda.
// ---------------------------------------------------------------- camuflagens
// Recolorem a pintura (por luminância → paleta da camuflagem), mantendo o padrão de manchas,
// sombras e detalhes do tanque. Contornos, esteiras, vidros e luzes não mudam.
export const CAMOS = [
  { id: 'original', name: 'Original', ramp: null },
  { id: 'floresta', name: 'Floresta', ramp: ['#1b2414', '#33442a', '#4f6840', '#7f965f'] },
  { id: 'deserto', name: 'Deserto', ramp: ['#4a3b24', '#8a7048', '#c2a676', '#ead8a8'] },
  { id: 'neve', name: 'Neve', ramp: ['#3a4045', '#8c959a', '#d2d8db', '#f7f9f9'] },
  { id: 'urbano', name: 'Urbano', ramp: ['#25272b', '#53575d', '#8b9096', '#c6c9cd'] },
  { id: 'noturna', name: 'Noturna', ramp: ['#0b0e14', '#1b222d', '#323d4c', '#56677a'] },
  { id: 'selva', name: 'Selva', ramp: ['#1a2a0f', '#3f5b1d', '#71902c', '#bba75a'] },
  { id: 'oceano', name: 'Oceano', ramp: ['#172734', '#34536a', '#5e8199', '#a6bfcf'] },
  { id: 'tigre', name: 'Tigre', ramp: ['#170f08', '#6b3a12', '#c86a1e', '#f2a84c'] },
];
const LUTS = {};
function camoLut(id) {
  if (id in LUTS) return LUTS[id]; const C = CAMOS.find((c) => c.id === id); if (!C || !C.ramp) return (LUTS[id] = null);
  const st = C.ramp.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]), lut = new Uint8ClampedArray(256 * 3);
  for (let L = 0; L < 256; L++) { const t = Math.max(0, Math.min(1, 0.5 + ((L / 255 - 0.06) / 0.62 - 0.45) * 1.55)) * (st.length - 1), i = Math.min(st.length - 2, Math.floor(t)), f = t - i; for (let k = 0; k < 3; k++) lut[L * 3 + k] = st[i][k] + (st[i + 1][k] - st[i][k]) * f; }
  return (LUTS[id] = lut);
}
function recolor(g, w, h, lut) {
  const d = g.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 8) continue; const r = p[i], gg = p[i + 1], b = p[i + 2], mx = r > gg ? (r > b ? r : b) : (gg > b ? gg : b), mn = r < gg ? (r < b ? r : b) : (gg < b ? gg : b);
    if (mx < 22 || (mx - mn) < mx * 0.07) continue; // contorno/esteira (escuro ou cinza neutro)
    if (b > gg + 8) continue; // vidro/azul
    if (r > 120 && r > gg * 1.45) continue; // luzes vermelhas/laranja
    const o = ((r * 77 + gg * 150 + b * 29) >> 8) * 3; p[i] = lut[o]; p[i + 1] = lut[o + 1]; p[i + 2] = lut[o + 2];
  }
  g.putImageData(d, 0, 0);
}

export class TankRenderer {
  constructor(kind = 'merkava', hullCache = 34, turretCache = 50, camo = 'original') { this.hullC = new LRU(hullCache); this.turC = new LRU(turretCache); this.res = 0; this.lut = camoLut(camo); this.setKind(kind); }
  setCamo(camo) { const l = camoLut(camo); if (l !== this.lut) { this.lut = l; this.hullC.clear(); this.turC.clear(); this.res = 0; } }
  setKind(kind) { this.kind = TANKS[kind] ? kind : 'merkava'; this.S = buildSpec(this.kind); this.hullC.clear(); this.turC.clear(); }
  ensure(res) { if (this.res !== res) { this.res = res; this.hullC.clear(); this.turC.clear(); this.tb = mk(PW * res, PH * res); if (this.lut) this.tb.getContext('2d', { willReadFrequently: true }); this.ts = mk(PW * res, PH * res); } }

  compose(drawBody, polys, dx, dy) {
    const r = this.res, out = mk(PW * r, PH * r), og = out.getContext('2d');
    og.save(); og.setTransform(r, 0, 0, r, 0, 0); og.shadowColor = 'rgba(0,0,0,.5)'; og.shadowBlur = 9 * r; og.shadowOffsetX = 5000 * r; og.fillStyle = '#000';
    for (const pts of polys) { og.beginPath(); pts.forEach(([x, y], i) => i ? og.lineTo(x + dx - 5000, y + dy) : og.moveTo(x + dx - 5000, y + dy)); og.closePath(); og.fill(); }
    og.restore();
    const b = this.tb, bg = b.getContext('2d'); bg.setTransform(1, 0, 0, 1, 0, 0); bg.globalCompositeOperation = 'source-over'; bg.clearRect(0, 0, b.width, b.height);
    drawBody(bg);
    if (this.lut) recolor(bg, b.width, b.height, this.lut); // camuflagem escolhida
    bg.setTransform(1, 0, 0, 1, 0, 0); bg.globalCompositeOperation = 'source-atop';
    const gr = bg.createLinearGradient(0, (POY - 90) * r, 0, (POY + 40) * r); gr.addColorStop(0, 'rgba(255,250,215,.12)'); gr.addColorStop(.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,12,.18)');
    bg.fillStyle = gr; bg.fillRect(0, 0, b.width, b.height); bg.globalCompositeOperation = 'source-over';
    const s = this.ts, sg = s.getContext('2d'); sg.globalCompositeOperation = 'source-over'; sg.clearRect(0, 0, s.width, s.height); sg.drawImage(b, 0, 0); sg.globalCompositeOperation = 'source-in'; sg.fillStyle = '#07080a'; sg.fillRect(0, 0, s.width, s.height);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; og.drawImage(s, Math.cos(a) * 1.5 * r, Math.sin(a) * 1.5 * r); }
    og.drawImage(b, 0, 0);
    return { c: out };
  }

  // Lateral da esteira num plano VERTICAL: rodas em pé, roda motriz dentada, tensora e sapatas.
  trackFace(g, F, s, ph) {
    const r = this.res, yo = s * (this.S.trackY + 7), ox = F.ox + yo * F.bx, oy = F.oy + yo * F.by;
    g.setTransform(r * F.ax, r * F.ay, 0, -r * ZS, r * ox, r * oy);
    g.lineJoin = 'round';
    const L0 = -67, L1 = 66, H = 12;
    g.beginPath(); g.moveTo(L0 + 6, 0); g.lineTo(L1 - 6, 0); g.quadraticCurveTo(L1, 0, L1, 6); g.quadraticCurveTo(L1, H, L1 - 6, H); g.lineTo(L0 + 6, H); g.quadraticCurveTo(L0, H, L0, 6); g.quadraticCurveTo(L0, 0, L0 + 6, 0); g.closePath();
    g.fillStyle = '#1e1d17'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
    const off = ((ph % 5) + 5) % 5;
    for (let u = L0 + 4 + off; u < L1 - 4; u += 5) { g.fillStyle = '#4d4a3e'; g.fillRect(u, 0, 3, 2.3); g.fillRect(u, H - 2.3, 3, 2.3); g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(u + 3, 0, 1, 2.3); g.fillRect(u + 3, H - 2.3, 1, 2.3); }
    const wheel = (u, v, rad, sprocket) => {
      g.fillStyle = '#121310'; g.beginPath(); g.arc(u, v, rad + .7, 0, 7); g.fill();
      const gr = g.createRadialGradient(u - rad * .3, v + rad * .35, rad * .1, u, v, rad); gr.addColorStop(0, '#94907a'); gr.addColorStop(.55, '#575641'); gr.addColorStop(1, '#25261d');
      g.fillStyle = gr; g.beginPath(); g.arc(u, v, rad, 0, 7); g.fill(); g.strokeStyle = INK; g.lineWidth = .9; g.stroke();
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = .6; g.beginPath(); g.arc(u, v, rad * .72, 0, 7); g.stroke();
      g.fillStyle = '#2a2b22'; g.beginPath(); g.arc(u, v, rad * .38, 0, 7); g.fill();
      const n = sprocket ? 6 : 5; g.fillStyle = '#c0ba9f';
      for (let b = 0; b < n; b++) { const a = b / n * Math.PI * 2 + ph * .5; g.beginPath(); g.arc(u + Math.cos(a) * rad * .56, v + Math.sin(a) * rad * .56, .55, 0, 7); g.fill(); }
      if (sprocket) { g.fillStyle = '#3b3a2e'; for (let b = 0; b < 10; b++) { const a = b / 10 * Math.PI * 2 + ph * .5; g.beginPath(); g.arc(u + Math.cos(a) * rad, v + Math.sin(a) * rad, .9, 0, 7); g.fill(); } }
    };
    const nW = this.S.wheels || 7, wr = nW <= 6 ? 6.1 : 5.3;
    for (let i = 0; i < nW; i++) wheel(-49 + i * (96 / (nW - 1)), wr + .3, wr, false);
    wheel(59.5, 6.5, 5, true); wheel(-60.5, 6.5, 4.6, false);
  }

  bakeHull(aq, phL, phR) {
    const S = this.S, r = this.res, F = frame(POX, POY, aq * STEP), parts = [];
    for (const sd of [-1, 1]) {
      const ph = sd < 0 ? phL : phR, yc = sd * S.trackY;
      parts.push(extrude({ poly: TRACK(sd, S.trackY), z0: 0, z1: 11, base: [44, 42, 34], F, tf: (g, pts) => {
        path(g, pts); g.fillStyle = '#1a1912'; g.fill();
        for (let x = -64 + (((ph % 5) + 5) % 5); x < 64; x += 5) { g.fillStyle = '#3b392f'; g.fillRect(x, yc - 6.6, 3, 13.2); g.fillStyle = 'rgba(255,255,230,.14)'; g.fillRect(x, yc - 6.6, 3, 1); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x + 3, yc - 6.6, 2, 13.2); }
        g.fillStyle = '#26251d'; g.fillRect(-64, yc - 1.5, 128, 3);
      } }));
    }
    const near = F.c >= 0 ? 1 : -1;
    if (Math.abs(F.c) > 0.04) parts.push({ z0: 11, z1: 11, draw: (g) => this.trackFace(g, F, near, near < 0 ? phL : phR) });
    parts.push(extrude({ poly: S.hull, z0: S.hullZ[0], z1: S.hullZ[1], base: S.hullBase, s0: 1, s1: S.hullS1, F, tex: S.hullTex }));
    for (const sd of [-1, 1]) for (const [a, b] of S.skirts) {
      const y0 = sd * S.trackY - 8.5, y1 = sd * S.trackY + 8.5;
      const rubber = S.skirtStyle === 'rubber';
      parts.push(extrude({ poly: [[a, y0], [b, y0], [b, y1], [a, y1]], z0: rubber ? 12 : 13, z1: S.hullZ[1] - (rubber ? 5 : 3), base: rubber ? [44, 46, 36] : S.skirtBase, F, tf: rubber ? (g, pts) => { path(g, pts); g.fillStyle = '#2c2e24'; g.fill(); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = .6; for (let x = a + 3; x < b; x += 4) { g.beginPath(); g.moveTo(x, y0 + 1); g.lineTo(x, y1 - 1); g.stroke(); } } : (g, pts) => {
        const gr = g.createLinearGradient(0, y0, 0, y1); gr.addColorStop(0, S.skirtGrad[0]); gr.addColorStop(1, S.skirtGrad[1]); path(g, pts); g.fillStyle = gr; g.fill();
        g.fillStyle = '#16180f'; for (const [px, py] of [[a + 3, y0 + 3], [b - 3, y0 + 3], [a + 3, y1 - 3], [b - 3, y1 - 3]]) { g.beginPath(); g.arc(px, py, .8, 0, 7); g.fill(); }
      } }));
    }
    if (S.hullExtras) parts.push(...S.hullExtras(F));
    const polys = [proj(F, S.hull.map(([x, y]) => [x, y * 1.35])), proj(F, TRACK(1, S.trackY)), proj(F, TRACK(-1, S.trackY))];
    return this.compose((bg) => layer(parts, bg, r), polys, 11, 6);
  }

  bakeTurret(tq, rq, eq) {
    const S = this.S, r = this.res, T = frame(POX, POY, tq * STEP);
    const parts = S.turret(T); parts.push(...equipmentParts(T, S, eq)); parts.push(barrelPart(T, S.barrel, rq * 3));
    return this.compose((bg) => layer(parts, bg, r), [proj(T, S.turretShadow)], 20, 0);
  }

  draw(g, t, sx, sy, dpr, time) {
    const r = Math.min(dpr, 2); this.ensure(r);
    const S = this.S, md = (v, m) => ((v % m) + m) % m;
    const aq = md(Math.round(t.a / STEP), DIRS), tq = md(Math.round(t.ta / STEP), DIRS);
    const phL = md(Math.floor(t.tread - (t.tp || 0)), 5), phR = md(Math.floor(t.tread + (t.tp || 0)), 5);
    const rq = t.recoil > 0.03 ? Math.max(1, Math.round(t.recoil * 4)) : 0;
    const hk = aq * 25 + phL * 5 + phR; let HC = this.hullC.get(hk); if (!HC) { HC = this.bakeHull(aq, phL, phR); this.hullC.set(hk, HC); }
    const eq = (t.eq ?? (t.pod ? 1 : 0)) & 15, tk = (tq * 8 + rq) * 16 + eq; let TC = this.turC.get(tk); if (!TC) { TC = this.bakeTurret(tq, rq, eq); this.turC.set(tk, TC); }
    const drive = clamp(Math.abs(t.v) / 168, 0, 1), bob = Math.sin(time * 8 + t.tread * .018) * drive * 1.1;
    const F = frame(sx, sy + bob, aq * STEP), tx = sx + S.tOff * F.ax, ty = sy + bob + S.tOff * F.ay;
    g.drawImage(HC.c, sx - POX, sy + bob - POY, PW, PH);
    g.drawImage(TC.c, tx - POX, ty - POY, PW, PH);
    if (t.hit > 0) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(.45, t.hit * 1.8); g.drawImage(HC.c, sx - POX, sy + bob - POY, PW, PH); g.drawImage(TC.c, tx - POX, ty - POY, PW, PH); g.restore(); }
    // antenas (balançam) e comandante — desenhados ao vivo, são baratos
    const T = frame(tx, ty, tq * STEP); g.save(); g.lineCap = 'round';
    for (const [lx, ly, bz, h] of S.antennas) {
      const X = T.ox + lx * T.ax + ly * T.bx, Y = T.oy + lx * T.ay + ly * T.by - bz * ZS, sw = Math.sin(time * 3 + ly) * 1.5 - Math.min(3, Math.abs(t.v) * .02) * Math.sign(t.v || 1);
      g.strokeStyle = INK; g.lineWidth = 2.2; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X + sw * .3, Y - h * .5, X + sw, Y - h); g.stroke();
      g.strokeStyle = '#8f9380'; g.lineWidth = .9; g.stroke(); g.fillStyle = '#d33'; g.beginPath(); g.arc(X + sw, Y - h, 1.3, 0, 7); g.fill();
    }
    if (S.cmd) { const [cx, cy, cz] = S.cmd, X = T.ox + cx * T.ax + cy * T.bx, Y = T.oy + cx * T.ay + cy * T.by - cz * ZS;
    g.strokeStyle = INK; g.lineWidth = 1.2; g.fillStyle = '#c99a74'; g.beginPath(); g.arc(X, Y - 4, 3.4, 0, 7); g.fill(); g.stroke();
    g.fillStyle = S.helmet; g.beginPath(); g.arc(X, Y - 5.4, 4.2, Math.PI, 0); g.fill(); g.stroke(); g.fillStyle = '#2a2f20'; g.fillRect(X - 4, Y - 6, 8, 1.4); }
    g.restore();
  }
}
