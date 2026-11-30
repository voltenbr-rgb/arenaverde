// @ts-nocheck
// Carregamento de arte: recorta fundo magenta (chroma-key), separa sprites das folhas e pré-escala.
import grassUrl from '../assets/ground_grass.jpg';
import dirtUrl from '../assets/ground_dirt.jpg';
import treesUrl from '../assets/trees.jpg';
import propsUrl from '../assets/props.jpg';
import zombiesUrl from '../assets/zombies.jpg';
import soldiersUrl from '../assets/soldiers.jpg';
export { default as splashUrl } from '../assets/splash.jpg';

export const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

function keyOut(img) {
  const c = mk(img.width, img.height); const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], gg = p[i + 1], b = p[i + 2], m = Math.min(r, b) - gg;
    if (m >= 120) { p[i + 3] = 0; continue; }
    if (m > 45) p[i + 3] = (1 - (m - 45) / 75) * 255;
    if (m > 18) { const lim = gg + 18; if (r > lim) p[i] = lim; if (b > lim) p[i + 2] = lim; }
  }
  g.putImageData(d, 0, 0); return c;
}

function slice(c, n) {
  const g = c.getContext('2d', { willReadFrequently: true }), w = c.width, h = c.height, d = g.getImageData(0, 0, w, h).data;
  const col = new Int32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 100) col[x]++;
  const cuts = [0];
  for (let k = 1; k < n; k++) {
    const c0 = Math.round(w * k / n), win = Math.floor(w / n * 0.35); let bv = 1e9;
    for (let x = c0 - win; x <= c0 + win; x++) bv = Math.min(bv, col[x]);
    const xs = []; for (let x = c0 - win; x <= c0 + win; x++) if (col[x] <= bv) xs.push(x);
    cuts.push(xs[xs.length >> 1]);
  }
  cuts.push(w);
  const out = [];
  for (let k = 0; k < n; k++) {
    const x0 = cuts[k], x1 = cuts[k + 1]; let minX = 1e9, minY = 1e9, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) for (let x = x0; x < x1; x++) if (d[(y * w + x) * 4 + 3] > 40) { if (x < minX) minX = x; if (x > maxX) maxX = x; if (y < minY) minY = y; if (y > maxY) maxY = y; }
    const o = mk(maxX - minX + 1, maxY - minY + 1); o.getContext('2d').drawImage(c, minX, minY, o.width, o.height, 0, 0, o.width, o.height); out.push(o);
  }
  return out;
}

function trim(c) {
  const g = c.getContext('2d', { willReadFrequently: true }), d = g.getImageData(0, 0, c.width, c.height).data;
  let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
  for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3] > 40) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  if (x1 < x0 || y1 < y0) return c;
  const out = mk(x1 - x0 + 1, y1 - y0 + 1);
  out.getContext('2d').drawImage(c, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out;
}

function scaleTo(c, h) {
  let cur = c;
  while (cur.height / 2 >= h) { const n = mk(cur.width / 2, cur.height / 2), g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, n.width, n.height); cur = n; }
  const k = h / cur.height, n = mk(cur.width * k, h), g = n.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, n.width, n.height); return n;
}
function silhouette(c, color) { const s = mk(c.width, c.height), g = s.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, s.width, s.height); return s; }
const Q = 2; // sprites guardados com 2x de resolução
function sprite(c, displayH) {
  const img = scaleTo(c, displayH * Q);
  return { img, w: img.width / Q, h: img.height / Q, shadow: silhouette(img, '#000'), white: silhouette(img, '#fff') };
}

function puff(r, g0, b0, seed) {
  const s = 128, c = mk(s, s), g = c.getContext('2d'); let sd = seed; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) { const a = R() * 6.28, d = R() * 26, x = 64 + Math.cos(a) * d, y = 64 + Math.sin(a) * d, rr = 22 + R() * 22; const gr = g.createRadialGradient(x, y, 0, x, y, rr); gr.addColorStop(0, `rgba(${r},${g0},${b0},.55)`); gr.addColorStop(.6, `rgba(${r},${g0},${b0},.3)`); gr.addColorStop(1, `rgba(${r},${g0},${b0},0)`); g.fillStyle = gr; g.fillRect(0, 0, s, s); }
  return c;
}
function radial(size, stops) { const c = mk(size, size), g = c.getContext('2d'), gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, size, size); return c; }
function flashStar() {
  const s = 128, c = mk(s, s), g = c.getContext('2d'); g.translate(64, 64);
  const gl = g.createRadialGradient(0, 0, 0, 0, 0, 60); gl.addColorStop(0, 'rgba(255,255,230,1)'); gl.addColorStop(.25, 'rgba(255,210,90,.9)'); gl.addColorStop(1, 'rgba(255,120,20,0)'); g.fillStyle = gl; g.fillRect(-64, -64, 128, 128);
  g.fillStyle = 'rgba(255,245,200,.95)'; for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.beginPath(); g.moveTo(0, -3); g.lineTo(i % 2 ? 36 : 62, 0); g.lineTo(0, 3); g.fill(); g.restore(); }
  return c;
}

export async function loadAssets() {
  const [gi, di, treeSheet, pi, zi, si] = await Promise.all([grassUrl, dirtUrl, treesUrl, propsUrl, zombiesUrl, soldiersUrl].map(load));
  const tile = (img, s) => { const c = mk(s, s); c.getContext('2d').drawImage(img, 0, 0, s, s); return c; };
  const trees = slice(keyOut(treeSheet), 4), props = slice(keyOut(pi), 5), zom = slice(keyOut(zi), 4), sol = slice(keyOut(si), 4);
  return {
    grass: tile(gi, gi.width), dirt: tile(di, di.width),
    trees: trees.map((c, i) => sprite(c, [210, 220, 215, 200][i])),
    props: props.map((c, i) => sprite(c, [66, 50, 72, 58, 62][i])),
    zombies: zom.map((c, i) => sprite(c, [56, 54, 84, 68][i])),
    soldiers: sol.map((c) => sprite(c, 56)),
    fx: {
      fire: radial(64, [[0, 'rgba(255,255,235,1)'], [.25, 'rgba(255,200,80,.95)'], [.6, 'rgba(240,90,20,.55)'], [1, 'rgba(120,20,0,0)']]),
      glow: radial(128, [[0, 'rgba(255,190,90,.9)'], [.4, 'rgba(255,120,30,.35)'], [1, 'rgba(255,80,0,0)']]),
      smokeD: [puff(70, 64, 56, 3), puff(70, 64, 56, 17), puff(70, 64, 56, 41)],
      smokeL: [puff(215, 218, 205, 5), puff(215, 218, 205, 23)],
      flash: flashStar(),
    },
  };
}
