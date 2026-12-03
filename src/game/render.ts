// @ts-nocheck
import { ROAD, TREE_FALL, TREE_LIE, TREE_FADE } from './ground';
import { worldLenFor } from './tank';


const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const INIT = { KeyQ: 8, KeyE: 6, KeyR: 8, KeyF: 6, KeyC: 6 };
const FONT = '"Segoe UI", Roboto, Arial, sans-serif';

function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function drawPanel(g, x, y, w, h, r) {
  g.save(); rr(g, x + 1, y + 3, w, h, r); g.fillStyle = 'rgba(0,0,0,.35)'; g.fill(); rr(g, x, y, w, h, r);
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(38,46,28,.92)'); gr.addColorStop(1, 'rgba(14,18,10,.94)'); g.fillStyle = gr; g.fill(); g.restore();
  g.save(); rr(g, x, y, w, h, r); g.strokeStyle = 'rgba(150,162,104,.55)'; g.lineWidth = 1.5; g.stroke(); rr(g, x + 2.5, y + 2.5, w - 5, h - 5, r - 2); g.strokeStyle = 'rgba(255,255,230,.07)'; g.lineWidth = 1; g.stroke();
  g.fillStyle = 'rgba(120,130,84,.8)'; for (const [bx, by] of [[x + 7, y + 7], [x + w - 7, y + 7], [x + 7, y + h - 7], [x + w - 7, y + h - 7]]) { g.beginPath(); g.arc(bx, by, 1.6, 0, 7); g.fill(); }
  g.restore();
}
// Painéis do HUD desenhados uma vez e reaproveitados como imagem (antes: gradientes e caminhos a cada quadro)
const PANELS = new Map();
function panel(g, x, y, w, h, r = 9) {
  w = Math.round(w); h = Math.round(h); const key = w * 4096 + h * 8 + r;
  let c = PANELS.get(key);
  if (!c) {
    const S = 2; c = document.createElement('canvas'); c.width = (w + 4) * S; c.height = (h + 6) * S;
    const cg = c.getContext('2d'); cg.scale(S, S); drawPanel(cg, 1, 1, w, h, r);
    PANELS.set(key, c); if (PANELS.size > 80) PANELS.delete(PANELS.keys().next().value);
  }
  g.drawImage(c, x - 1, y - 1, w + 4, h + 6);
}
function txt(g, s, x, y, size, col = '#e6e3c8', align = 'left', weight = '700') {
  g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.75)'; g.lineJoin = 'round'; g.strokeText(s, x, y); g.fillStyle = col; g.fillText(s, x, y);
}
function gauge(g, x, y, w, h, v, c1, c2) {
  v = clamp(v, 0, 1); rr(g, x, y, w, h, h / 2); g.fillStyle = 'rgba(0,0,0,.65)'; g.fill();
  if (v > 0) { const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, c1); gr.addColorStop(1, c2); rr(g, x + 1, y + 1, Math.max(h - 2, (w - 2) * v), h - 2, (h - 2) / 2); g.fillStyle = gr; g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; rr(g, x + 2, y + 1.5, Math.max(2, (w - 4) * v), (h - 2) / 2.4, 2); g.fill(); }
  g.strokeStyle = 'rgba(0,0,0,.9)'; g.lineWidth = 1; rr(g, x, y, w, h, h / 2); g.stroke();
}
function icon(g, type, cx, cy, s, col) {
  g.save(); g.translate(cx, cy); g.scale(s, s); g.lineJoin = 'round'; g.lineWidth = 1.7; g.strokeStyle = '#05070a'; g.fillStyle = col;
  if (type === 'KeyQ') { for (let i = -1; i <= 1; i++) { g.save(); g.translate(i * 7, i * -3); g.rotate(-Math.PI / 4); g.beginPath(); g.moveTo(-10, -2.6); g.lineTo(6, -2.6); g.lineTo(11, 0); g.lineTo(6, 2.6); g.lineTo(-10, 2.6); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#ff8a2a'; g.beginPath(); g.moveTo(-10, -1.6); g.lineTo(-16, 0); g.lineTo(-10, 1.6); g.fill(); g.fillStyle = col; g.restore(); } }
  if (type === 'SUP') { g.beginPath(); g.rect(-11, -11, 22, 22); g.fill(); g.stroke(); g.fillStyle = '#d33'; g.fillRect(-3, -8, 6, 16); g.fillRect(-8, -3, 16, 6); }
  if (type === 'KeyE') { for (const [x, y, r] of [[-8, 4, 7], [0, -2, 9], [8, 4, 7], [0, 6, 6]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(-2, -5, 4, 0, 7); g.fill(); }
  if (type === 'KeyR') { g.rotate(-Math.PI / 4); g.beginPath(); g.moveTo(-14, -4); g.lineTo(11, -4); g.lineTo(20, 0); g.lineTo(11, 4); g.lineTo(-14, 4); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#d34'; g.beginPath(); g.moveTo(-14, -4); g.lineTo(-20, -10); g.lineTo(-8, -4); g.moveTo(-14, 4); g.lineTo(-20, 10); g.lineTo(-8, 4); g.fill(); g.stroke(); g.fillStyle = '#ff9a2a'; g.beginPath(); g.moveTo(-14, -2.5); g.lineTo(-25, 0); g.lineTo(-14, 2.5); g.fill(); }
  if (type === 'KeyF') { for (let i = 0; i < 8; i++) { g.save(); g.rotate(i * Math.PI / 4); g.fillRect(-1.6, -14, 3.2, 6); g.strokeRect(-1.6, -14, 3.2, 6); g.restore(); } g.beginPath(); g.arc(0, 0, 9.5, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#e33'; g.beginPath(); g.arc(0, 0, 3.2, 0, 7); g.fill(); g.stroke(); }
  if (type === 'KeyC') { g.save(); g.rotate(-0.7); g.beginPath(); g.moveTo(-5, -14); g.quadraticCurveTo(0, -22, 5, -14); g.lineTo(5, 6); g.lineTo(-5, 6); g.closePath(); g.fill(); g.stroke(); g.fillStyle = '#c9a53a'; g.fillRect(-5, 0, 10, 3); g.fillStyle = col; g.fillRect(-3, 6, 6, 5); g.strokeRect(-3, 6, 6, 5); g.restore(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.setLineDash([2, 3]); g.beginPath(); g.arc(-4, 14, 14, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); }
  g.restore();
}

// Pedra desenhada uma única vez (antes eram gradientes por pedra a cada quadro).
function makeRockSprite() {
  const c = document.createElement('canvas'); c.width = 60; c.height = 36; const g = c.getContext('2d'); g.scale(2, 2); g.translate(14, 14);
  g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(4, 1, 11, 4.5, 0, 0, 7); g.fill();
  const gr = g.createRadialGradient(-3, -8, 1, 0, -4, 12); gr.addColorStop(0, '#9b9888'); gr.addColorStop(1, '#4d4c43'); g.fillStyle = gr; g.strokeStyle = '#0b0c08'; g.lineWidth = 1.6;
  g.beginPath(); g.moveTo(-10, -2); g.lineTo(-6, -9); g.lineTo(3, -11); g.lineTo(10, -5); g.lineTo(8, 0); g.lineTo(-3, 1.5); g.closePath(); g.fill(); g.stroke();
  g.strokeStyle = 'rgba(255,255,235,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-5, -8); g.lineTo(2, -10); g.stroke();
  return c;
}

// Sprites "assados" na resolução exata da tela (com a sombra projetada embutida):
// cada árvore/objeto vira UMA cópia de pixels 1:1, sem escala nem transformação por quadro.
const BAKE = new Map();
function bakeSprite(key, dpr, sp, scale, flip, shadowAlpha, yOff, tint = null) {
  const k = key + '|' + dpr + (tint || ''); let e = BAKE.get(k); if (e) return e;
  let img = sp.img;
  if (tint) { // árvore seca (deserto): mesma imagem, tingida uma única vez
    const t = document.createElement('canvas'); t.width = img.width; t.height = img.height; const tg = t.getContext('2d');
    tg.drawImage(img, 0, 0); tg.globalCompositeOperation = 'source-atop'; tg.fillStyle = tint; tg.fillRect(0, 0, t.width, t.height); img = t;
  }
  const dw = sp.w * scale, dh = sp.h * scale, padR = shadowAlpha ? dh * 0.5 + 4 : 2, padB = shadowAlpha ? dh * 0.2 + 6 : 4;
  const w = dw + padR + 4, h = dh + padB + Math.abs(yOff) + 4, ox = dw / 2 + 2, oy = dh - yOff + 2;
  const c = document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
  const g = c.getContext('2d'); g.scale(dpr, dpr); g.imageSmoothingQuality = 'high';
  if (shadowAlpha) { g.save(); g.globalAlpha = shadowAlpha; g.transform(1, 0, -0.5, -0.2, ox, oy - yOff + 2); if (flip) g.scale(-1, 1); g.drawImage(sp.shadow, -dw / 2, -dh, dw, dh); g.restore(); }
  g.save(); g.translate(ox, oy); if (flip) g.scale(-1, 1); g.drawImage(img, -dw / 2, -dh, dw, dh); g.restore();
  e = { c, ox, oy, w: c.width / dpr, h: c.height / dpr }; BAKE.set(k, e);
  if (BAKE.size > 400) BAKE.delete(BAKE.keys().next().value);
  return e;
}
// Versão pré-escalada (sem sombra) para personagens animados
function scaledSprite(key, dpr, sp, which) {
  const k = 'S' + key + which + '|' + dpr; let e = BAKE.get(k); if (e) return e;
  const c = document.createElement('canvas'); c.width = Math.ceil(sp.w * dpr); c.height = Math.ceil(sp.h * dpr);
  const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(sp[which], 0, 0, c.width, c.height); BAKE.set(k, c); return c;
}

// ---------------------------------------------------------------- zumbis animados
// A partir do desenho original, cada zumbi é cortado no quadril: tronco + perna de trás + perna
// da frente. As pernas balançam em sentidos opostos e o tronco sobe/desce e gira um pouco →
// 8 quadros de caminhada por tipo, "assados" uma vez só (nenhuma imagem nova para baixar).
const ZHIP = [0.53, 0.48, 0.56, 0.62], ZN = 8, ZSWING = [0.3, 0.42, 0.22, 0.24];
function zombieFrames(v, sp, dpr) {
  const key = 'ZF' + v + '|' + dpr; let F = BAKE.get(key); if (F) return F;
  const w = sp.w, h = sp.h, src = sp.img, k = src.width / w, hip = h * ZHIP[v], mid = w * 0.5;
  const padX = w * 0.35, padT = h * 0.12, padB = h * 0.1, cw = w + padX * 2, ch = h + padT + padB;
  const frames = [];
  for (let i = 0; i < ZN; i++) {
    const ph = (i / ZN) * Math.PI * 2, sw = Math.sin(ph) * ZSWING[v], bob = Math.abs(Math.cos(ph)) * h * 0.035, sway = Math.sin(ph) * 0.035;
    const c = document.createElement('canvas'); c.width = Math.ceil(cw * dpr); c.height = Math.ceil(ch * dpr);
    const g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(padX, padT); g.imageSmoothingQuality = 'high';
    const leg = (x0, x1, ang) => { // metade das pernas girando em volta do quadril
      g.save(); g.translate((x0 + x1) / 2, hip); g.rotate(ang); g.translate(-(x0 + x1) / 2, -hip);
      g.drawImage(src, x0 * k, (hip - 2) * k, (x1 - x0) * k, (h - hip + 2) * k, x0, hip - 2, x1 - x0, h - hip + 2); g.restore();
    };
    leg(0, mid, -sw); leg(mid, w, sw); // perna de trás, depois a da frente
    g.save(); g.translate(mid, hip); g.rotate(sway); g.translate(-mid, -hip - bob);
    g.drawImage(src, 0, 0, w * k, (hip + 3) * k, 0, 0, w, hip + 3); g.restore();
    const white = document.createElement('canvas'); white.width = c.width; white.height = c.height; const wg = white.getContext('2d'); wg.drawImage(c, 0, 0); wg.globalCompositeOperation = 'source-in'; wg.fillStyle = '#fff'; wg.fillRect(0, 0, white.width, white.height);
    frames.push({ c, white });
  }
  F = { frames, ox: padX + w / 2, oy: padT + h, cw, ch }; BAKE.set(key, F); return F;
}

const byDepth = (a, b) => a.d - b.d;

export const RenderMethods = {
  _zs: { x: 0, y: 0 },
  // Desenha 1 ou 2 viewports (tela dividida); cada uma com câmera e HUD do seu jogador.
  render() {
    const g = this.ctx, dpr = this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#05070a'; g.fillRect(0, 0, this.c.width, this.c.height);
    const views = this.getViews();
    for (const v of views) {
      this.vx = v.x; this.vy = v.y; this.vw = v.w; this.vh = v.h; this.setCur(v.p);
      g.save(); g.setTransform(dpr, 0, 0, dpr, v.x * dpr, v.y * dpr); g.beginPath(); g.rect(0, 0, v.w, v.h); g.clip();
      this.renderView(g, views.length > 1);
      g.restore();
    }
    this.vx = 0; this.vy = 0; this.vw = this.fullW; this.vh = this.fullH;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (views.length > 1) {
      const side = views[1].x > 0; g.fillStyle = '#0b0e08';
      if (side) { g.fillRect(views[1].x - 4, 0, 4, this.fullH); g.fillStyle = 'rgba(180,190,130,.5)'; g.fillRect(views[1].x - 2.5, 0, 1, this.fullH); }
      else { g.fillRect(0, views[1].y - 4, this.fullW, 4); g.fillStyle = 'rgba(180,190,130,.5)'; g.fillRect(0, views[1].y - 2.5, this.fullW, 1); }
    }
    if (this.versus) this.drawVersusBar(g);
    if (this.paused && !this.over) { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, this.fullW, this.fullH); }
  },
  // Camada do HUD em cache por viewport: só redesenha quando a assinatura (valores exibidos) muda
  hudCache(name, sig, w, h, draw) {
    const C = (this._hud ||= {}), k = name + '_' + Math.round(this.vx) + '_' + Math.round(this.vy), dpr = this.dpr;
    let e = C[k];
    if (!e || e.sig !== sig || e.dpr !== dpr || e.w !== w || e.h !== h) {
      const c = (e && e.c) || document.createElement('canvas'); c.width = Math.ceil(w * dpr); c.height = Math.ceil(h * dpr);
      const cg = c.getContext('2d'); cg.setTransform(dpr, 0, 0, dpr, 0, 0); cg.clearRect(0, 0, w, h); draw(cg);
      e = C[k] = { c, sig, dpr, w, h };
    }
    return e.c;
  },
  baseT(g) { g.setTransform(this.dpr, 0, 0, this.dpr, this.vx * this.dpr, this.vy * this.dpr); },
  renderView(g, split) {
    const vw = this.vw, vh = this.vh;
    this.baseT(g); g.fillStyle = '#0d130a'; g.fillRect(0, 0, vw, vh);
    const sh = this.shake; g.save(); g.translate(rnd(-sh, sh) * 0.5, rnd(-sh, sh) * 0.5);
    this.drawGround(g); this.drawGroundFx(g); if (this.tut) this.drawTutMarks(g); this.drawWorld(g); this.drawProjectiles(g); this.drawParticles(g);
    g.restore();
    if (!this.versus) this.drawWeather(g); // anoitecer, chuva, noite (missões 4–10)
    if (this.cinematic) return; // gravação do vídeo de abertura: só o mundo, sem painel
    this.drawTags(g);
    if (this.shared) { const me = this.cur; for (const q of this.players) if (q.alive && !q.gone) { this.setCur(q); this.drawCrosshair(g); } this.setCur(me); }
    else this.drawCrosshair(g);
    const t = this.tank;
    if (this.q > 0) {
      if (!this._vig || this._vig.width !== Math.ceil(vw / 2) || this._vig.height !== Math.ceil(vh / 2)) {
        const c = document.createElement('canvas'); c.width = Math.ceil(vw / 2); c.height = Math.ceil(vh / 2); const vgc = c.getContext('2d');
        const gr = vgc.createRadialGradient(c.width / 2, c.height / 2, c.height * 0.35, c.width / 2, c.height / 2, Math.max(c.width, c.height) * 0.78); gr.addColorStop(0, 'rgba(255,225,160,.04)'); gr.addColorStop(1, 'rgba(4,8,2,.6)');
        vgc.fillStyle = gr; vgc.fillRect(0, 0, c.width, c.height); this._vig = c;
      }
      g.drawImage(this._vig, 0, 0, vw, vh);
    }
    if (this.cur.alive && t.hp < 35) { const a = (0.18 + Math.sin(this.t * 6) * 0.1) * (1 - t.hp / 35); const vg = g.createRadialGradient(vw / 2, vh / 2, vh * 0.3, vw / 2, vh / 2, Math.max(vw, vh) * 0.7); vg.addColorStop(0, 'rgba(160,0,0,0)'); vg.addColorStop(1, `rgba(160,0,0,${a * 3})`); g.fillStyle = vg; g.fillRect(0, 0, vw, vh); }
    this.drawHUD(g, split);
    if (this.shared && this.players[1]) this.drawCoopPanel(g, this.players[1]);
    if (this.tut) this.drawTutorial(g);
    this.drawRadio(g);
    if (this.netLost) { // convidado: conexão caiu, o jogo tenta voltar sozinho
      const vw = this.vw, vh = this.vh; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, vh / 2 - 46, vw, 92);
      txt(g, 'CONEXÃO CAIU — RECONECTANDO À SALA…', vw / 2, vh / 2 - 4, 22, '#ffd84a', 'center', '900');
      txt(g, 'Não feche o jogo: você volta para a mesma missão.', vw / 2, vh / 2 + 24, 13, '#e6e3c8', 'center');
    }
  },
  // Etiquetas J1/J2 sobre os tanques (cooperativo/versus/online)
  drawTags(g) {
    if (this.players.length < 2) return;
    for (const p of this.players) {
      if (!p.alive || p.gone) continue; const s = this.iso(p.t.x, p.t.y, 88);
      g.font = `800 11px ${FONT}`; const w = Math.max(30, g.measureText(p.name).width + 14);
      g.fillStyle = 'rgba(8,10,6,.8)'; rr(g, s.x - w / 2, s.y - 14, w, 17, 5); g.fill(); g.strokeStyle = p.col; g.lineWidth = 1.5; g.stroke();
      txt(g, p.name, s.x, s.y - 2, 11, p.col, 'center', '800');
      g.fillStyle = p.col; g.beginPath(); g.moveTo(s.x - 5, s.y + 3); g.lineTo(s.x + 5, s.y + 3); g.lineTo(s.x, s.y + 9); g.fill();
      if (p !== this.cur) { g.fillStyle = 'rgba(0,0,0,.7)'; g.fillRect(s.x - 18, s.y + 11, 36, 4); g.fillStyle = p.t.hp > 40 ? '#7ee05a' : '#ff6a5a'; g.fillRect(s.x - 18, s.y + 11, 36 * Math.max(0, p.t.hp) / 100, 4); }
    }
  },
  drawVersusBar(g) {
    const [a, b] = this.players, W0 = this.fullW, H0 = this.fullH, side = W0 >= H0, w = 150, h = 58;
    const x = side ? W0 / 2 - w / 2 : W0 - w - 10, y = side ? H0 / 2 - h / 2 : H0 / 2 - h / 2;
    g.save(); g.globalAlpha = 0.92; panel(g, x, y, w, h, 10); g.restore();
    txt(g, a.name, x + 14, y + 25, 13, a.col, 'left', '900'); txt(g, b.name, x + w - 14, y + 25, 13, b.col, 'right', '900');
    txt(g, `${a.frags} × ${b.frags}`, x + w / 2, y + 27, 20, '#fff', 'center', '900');
    txt(g, `PRIMEIRO A ${this.fragGoal}`, x + w / 2, y + 47, 9, '#c6cba8', 'center');
  },

  // Chão em camada com margem: só é redesenhado (projeção isométrica dos blocos) quando a câmera
  // sai da margem ou o terreno recebe marcas novas (no máximo ~4x/s). Nos demais quadros: 1 cópia.
  drawGround(g) {
    const gd = this.ground, vw = this.vw, vh = this.vh, dpr = this.dpr, M = 220, cam = this.cam;
    const C0 = (this._gl ||= {}), key = Math.round(this.vx) + '_' + Math.round(this.vy);
    let L = C0[key];
    const moved = L && (Math.abs(cam.x - L.cx) > M - 12 || Math.abs(cam.y - L.cy) > M - 12);
    const dirty = L && (gd.ver || 0) !== L.ver;
    if (!L || L.w !== vw || L.h !== vh || L.dpr !== dpr || moved || dirty || L.pending) {
      if (!L || L.w !== vw || L.h !== vh || L.dpr !== dpr) { const c = (L && L.c) || document.createElement('canvas'); c.width = Math.ceil((vw + 2 * M) * dpr); c.height = Math.ceil((vh + 2 * M) * dpr); L = C0[key] = { c, w: vw, h: vh, dpr }; }
      const lg = L.c.getContext('2d'); lg.setTransform(1, 0, 0, 1, 0, 0); lg.fillStyle = '#0d130a'; lg.fillRect(0, 0, L.c.width, L.c.height); lg.setTransform(dpr, 0, 0, dpr, 0, 0);
      L.pending = !this.paintGround(lg, vw + 2 * M, vh + 2 * M, cam.x - M, cam.y - M);
      L.cx = cam.x; L.cy = cam.y; L.ver = gd.ver || 0; L.t = this.t; L.seq = gd.fxSeq;
    } else if (L.seq !== gd.fxSeq) {
      // marcas novas (trilhas, crateras, sangue): pinta só elas por cima da camada já pronta
      const lg = L.c.getContext('2d'), F = gd.fx;
      if (!F.length || F[0].s > L.seq + 1) L.ver = -1;
      else {
        lg.setTransform(dpr, 0, 0, dpr, 0, 0); lg.transform(1, 0.5, -1, 0.5, -(L.cx - M) + vw / 2, -(L.cy - M) + vh / 2);
        for (const f of F) if (f.s > L.seq) { lg.save(); f.fn(lg); lg.restore(); }
        lg.setTransform(1, 0, 0, 1, 0, 0);
      }
      L.seq = gd.fxSeq;
    }
    // adianta o chão: assa um bloco por quadro em volta da câmera antes de ele aparecer
    if (!L.pending) gd.prebake(cam.y + cam.x / 2, cam.y - cam.x / 2);
    const dx = Math.round((-M - (cam.x - L.cx)) * dpr) / dpr, dy = Math.round((-M - (cam.y - L.cy)) * dpr) / dpr;
    g.drawImage(L.c, dx, dy, vw + 2 * M, vh + 2 * M);
    gd.drawTracks(g, -cam.x + vw / 2, -cam.y + vh / 2, vw, vh);
  },
  // Desenha os blocos do terreno visíveis numa área (w×h) com a câmera deslocada; devolve false se faltou assar blocos
  paintGround(g, w, h, camX, camY) {
    const gd = this.ground, C = gd.C, n = gd.n; this._fr = (this._fr || 0) + 1; let budget = this._fr < 3 ? 40 : 2, complete = true;
    const offX = -camX + this.vw / 2, offY = -camY + this.vh / 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const ox = i * C, oy = j * C, x0 = ox - oy - C + offX, x1 = ox - oy + C + offX, y0 = (ox + oy) / 2 + offY, y1 = (ox + oy + 2 * C) / 2 + offY;
      if (x1 < -4 || x0 > w + 4 || y1 < -4 || y0 > h + 4) continue;
      let ch = gd.get(i, j, false); if (!ch) { if (budget <= 0) { complete = false; continue; } budget--; ch = gd.get(i, j, true); }
      g.save(); g.transform(1, 0.5, -1, 0.5, offX, offY); g.drawImage(ch.c, ox, oy, C + 1.5, C + 1.5); g.restore();
    }
    return complete;
  },

  drawGroundFx(g) {
    const vw = this.vw, vh = this.vh;
    // pedras
    if (!this._rockSpr) this._rockSpr = makeRockSprite();
    for (const r of this.rocks) {
      const s = this.iso(r.x, r.y); if (s.x < -30 || s.x > vw + 30 || s.y < -30 || s.y > vh + 30) continue; const k = r.s;
      g.drawImage(this._rockSpr, s.x - 14 * k, s.y - 14 * k, 30 * k, 18 * k); continue;
      g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(s.x + 4 * k, s.y + 1, 11 * k, 4.5 * k, 0, 0, 7); g.fill();
      const gr = g.createRadialGradient(s.x - 3 * k, s.y - 8 * k, 1, s.x, s.y - 4 * k, 12 * k); gr.addColorStop(0, '#9b9888'); gr.addColorStop(1, '#4d4c43'); g.fillStyle = gr; g.strokeStyle = '#0b0c08'; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(s.x - 10 * k, s.y - 2 * k); g.lineTo(s.x - 6 * k, s.y - 9 * k); g.lineTo(s.x + 3 * k, s.y - 11 * k); g.lineTo(s.x + 10 * k, s.y - 5 * k); g.lineTo(s.x + 8 * k, s.y); g.lineTo(s.x - 3 * k, s.y + 1.5 * k); g.closePath(); g.fill(); g.stroke();
      g.strokeStyle = 'rgba(255,255,235,.3)'; g.lineWidth = 1; g.beginPath(); g.moveTo(s.x - 5 * k, s.y - 8 * k); g.lineTo(s.x + 2 * k, s.y - 10 * k); g.stroke();
    }
    // feixe de extração
    { const e = this.extract, s = this.iso(e.x, e.y); if (s.x > -200 && s.x < vw + 200 && s.y > -100 && s.y < vh + 400) {
      const open = this.extractLabel === 'BASE' || this.extractLabel === 'QUARTEL' || this.nests.every(n => n.hp <= 0), a = (open ? 0.5 : 0.18) + Math.sin(this.t * 3) * 0.06;
      g.globalCompositeOperation = 'lighter'; const gr = g.createLinearGradient(0, s.y - 340, 0, s.y); gr.addColorStop(0, 'rgba(255,220,90,0)'); gr.addColorStop(1, `rgba(255,220,90,${a})`); g.fillStyle = gr; g.beginPath(); g.moveTo(s.x - 70, s.y); g.lineTo(s.x - 26, s.y - 340); g.lineTo(s.x + 26, s.y - 340); g.lineTo(s.x + 70, s.y); g.closePath(); g.fill(); g.globalCompositeOperation = 'source-over';
      txt(g, '▼ ' + (this.extractLabel || 'EXTRAÇÃO'), s.x, s.y - 52, 15, open ? '#ffe27a' : '#9a9680', 'center');
    } }
    // nuvens de fumaça (base)
    for (const sm of this.smokes) { const s = this.iso(sm.x, sm.y); g.save(); g.translate(s.x, s.y); g.scale(1, 0.55); const gr = g.createRadialGradient(0, 0, 0, 0, 0, sm.r * 1.2); gr.addColorStop(0, `rgba(210,214,200,${0.4 * Math.min(1, sm.life / 2)})`); gr.addColorStop(1, 'rgba(210,214,200,0)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, sm.r * 1.2, 0, 7); g.fill(); g.restore(); }
    // minas
    for (const m of this.mines) { const s = this.iso(m.x, m.y); g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(s.x + 2, s.y + 3, 15, 7, 0, 0, 7); g.fill();
      let gr = g.createLinearGradient(0, s.y - 8, 0, s.y + 4); gr.addColorStop(0, '#5a5f45'); gr.addColorStop(1, '#2b2f20'); g.fillStyle = gr; g.strokeStyle = '#06070a'; g.lineWidth = 1.8; g.beginPath(); g.ellipse(s.x, s.y - 2, 14, 7.5, 0, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#3a3e2c'; g.beginPath(); g.ellipse(s.x, s.y - 4, 9, 4.6, 0, 0, 7); g.fill(); g.stroke();
      const on = m.arm <= 0 && Math.sin(this.t * 9) > 0; g.fillStyle = on ? '#ff3b2b' : '#5a1410'; if (on) { g.shadowColor = '#f33'; g.shadowBlur = 10; } g.beginPath(); g.arc(s.x, s.y - 5, 2.2, 0, 7); g.fill(); g.shadowBlur = 0; }
    // alvos do morteiro
    for (const m of this.mortars) { const s = this.iso(m.x, m.y), k = m.t / m.T; g.save(); g.translate(s.x, s.y); g.scale(1, 0.55);
      const gr = g.createRadialGradient(0, 0, 0, 0, 0, 190); gr.addColorStop(0, `rgba(255,60,40,${0.1 + k * 0.25})`); gr.addColorStop(1, 'rgba(255,60,40,.04)'); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 190, 0, 7); g.fill();
      g.strokeStyle = 'rgba(255,70,50,.95)'; g.lineWidth = 3.5; g.beginPath(); g.arc(0, 0, 190, 0, 7); g.stroke(); g.rotate(this.t * 1.5); g.setLineDash([16, 12]); g.lineWidth = 3; g.beginPath(); g.arc(0, 0, 190 * (1 - k * 0.3), 0, 7); g.stroke(); g.setLineDash([]); g.rotate(-this.t * 1.5);
      g.lineWidth = 4; g.beginPath(); g.moveTo(-45, 0); g.lineTo(-12, 0); g.moveTo(12, 0); g.lineTo(45, 0); g.moveTo(0, -45); g.lineTo(0, -12); g.moveTo(0, 12); g.lineTo(0, 45); g.stroke(); g.restore(); }
  },

  // Desenho do mundo em ordem de profundidade. Otimizado: árvores e objetos guardam a própria
  // imagem pronta (sem montar nomes de cache a cada quadro) e as entradas da lista são reaproveitadas
  // (sem criar funções novas por objeto a cada quadro → menos pausas do coletor de lixo).
  drawWorld(g) {
    const A = this.A, vw = this.vw, vh = this.vh, t = this.tank, ts = this.iso(t.x, t.y);
    const pool = (this._dpool ||= []), list = (this._dlist ||= []); list.length = 0; let pi = 0;
    const ent = (d, k, o, x, y) => { let e = pool[pi++]; if (!e) pool.push((e = {})); e.d = d; e.k = k; e.o = o; e.x = x; e.y = y; e.f = null; list.push(e); return e; };
    const inView = (s, w, h) => s.x > -w && s.x < vw + w && s.y > -40 && s.y - h < vh;
    const stamp = this.dpr * 10 + this.q, dryT = this.theme && this.theme.dry ? 'rgba(168,128,62,.5)' : null, ox = -this.cam.x + vw / 2, oy = -this.cam.y + vh / 2;
    const tanks = this.players.filter((q) => q.alive && !q.gone).map((q) => ({ x: q.t.x, y: q.t.y, sx: q.t.x - q.t.y + ox, sy: (q.t.x + q.t.y) / 2 + oy }));
    const tree = (p) => {
      if (p.state === 'gone') return;
      if (!p.state || p.state === 'standing') {
        const sx = p.x - p.y + ox, sy = (p.x + p.y) / 2 + oy, sp = A.trees[p.v], dw = sp.w * p.s, dh = sp.h * p.s;
        if (sx < -dw || sx > vw + dw || sy < -40 || sy - dh > vh) return;
        if (p._bs !== stamp) { const sq = Math.round(p.s * 10) / 10; p._B = bakeSprite(`T${p.v}_${sq}_${this.q > 0 ? 1 : 0}`, this.dpr, sp, sq, false, this.q > 0 ? 0.3 : 0, -6 * sq, dryT); p._bs = stamp; p._dw = dw; p._dh = dh; }
        ent(p.x + p.y, 1, p, sx, sy); return;
      }
      const s = this.iso(p.x, p.y), sp = A.trees[p.v], dw = sp.w * p.s, dh = sp.h * p.s;
      // Queda pseudo-3D: o eixo da árvore gira do vertical até deitar no plano do chão
      // (com encurtamento de perspectiva), acelerando como sob gravidade, com um leve quique.
      const raw = clamp(p.fallT / TREE_FALL, 0, 1);
      let phi = raw * raw * Math.PI / 2;
      const lie = p.lieT || 0;
      if (p.state === 'fallen') phi = Math.PI / 2 - Math.sin(Math.min(1, lie / 0.35) * Math.PI) * 0.08;
      const alpha = p.state === 'fallen' ? clamp(1 - (lie - TREE_LIE) / TREE_FADE, 0, 1) : 1;
      if (alpha <= 0) return;
      const wa = p.fallWorldAngle, Lw = dh / 1.2;
      const Gx = (Math.cos(wa) - Math.sin(wa)) * Lw, Gy = (Math.cos(wa) + Math.sin(wa)) / 2 * Lw;
      const wp = wa + Math.PI / 2; let Px = (Math.cos(wp) - Math.sin(wp)) / 1.2, Py = (Math.cos(wp) + Math.sin(wp)) / 2 / 1.2; if (Px < 0) { Px = -Px; Py = -Py; }
      const sn = Math.sin(phi), cs = Math.cos(phi), topX = Gx * sn, topY = -dh * cs + Gy * sn, ux = cs + Px * sn, uy = Py * sn;
      if (!inView(s, dw + Math.abs(Gx), dh + Math.abs(Gy))) return;
      list.push({ d: p.x + p.y + (Math.cos(wa) + Math.sin(wa)) * Lw * 0.5 * sn, f: () => {
        const bx = s.x, by = s.y + 6 * p.s;
        g.save(); g.globalAlpha = alpha * 0.26; g.fillStyle = '#000'; g.beginPath(); g.ellipse(bx + topX * 0.5 + 6, by + Gy * sn * 0.5 + 3, Math.max(dw * 0.3, Math.abs(Gx) * 0.5 * sn + 12), Math.max(9, Math.abs(Gy) * 0.5 * sn + 7), 0, 0, 7); g.fill(); g.restore();
        g.save(); g.globalAlpha = alpha; g.transform(ux, uy, -topX / dh, -topY / dh, bx, by); g.drawImage(sp.img, -dw / 2, -dh, dw, dh); g.restore();
      } });
    };
    const noShadow = this.q === 0;
    for (const L of this.visibleCells()) for (const p of L) {
      if (p.decor || p.type === 'tree') { tree(p); continue; }
      if (p.hp <= 0) continue;
      if (p.struct) { const s = this.iso(p.x, p.y); if (inView(s, 160, 330)) this.drawStruct(g, p, s, list); continue; }
      const sp = A.props[p.i], sx = p.x - p.y + ox, sy = (p.x + p.y) / 2 + oy; if (sx < -sp.w || sx > vw + sp.w || sy < -40 || sy - sp.h > vh) continue;
      if (p._bs !== stamp) { p._B = bakeSprite(`P${p.i}_${p.flip ? 1 : 0}_${noShadow ? 0 : 1}`, this.dpr, sp, 1, p.flip, noShadow ? 0 : 0.3, 5); p._bs = stamp; }
      ent(p.x + p.y, 2, p, sx, sy);
    }
    for (const pk of this.pickups) { const s = this.iso(pk.x, pk.y); if (inView(s, 90, 130)) list.push({ d: pk.x + pk.y, f: () => this.drawPickup(g, pk, s) }); }
    for (const n of this.nests) { const s = this.iso(n.x, n.y); if (inView(s, 140, 160)) list.push({ d: n.x + n.y, f: () => this.drawNest(g, n, s) }); }
    for (const z of this.zombies) { const sx = z.x - z.y + ox, sy = (z.x + z.y) / 2 + oy; if (sx > -70 && sx < vw + 70 && sy > -40 && sy - 110 < vh) ent(z.x + z.y, 3, z, sx, sy); }
    if (this.corpses.length) { this.corpses = this.corpses.filter((c) => this.t - c.t0 < 2.7); for (const c of this.corpses) { const s = this.iso(c.x, c.y); if (inView(s, 110, 110)) list.push({ d: c.x + c.y - 30, f: () => this.drawCorpse(g, c, s) }); } }
    const op = this.mission.outpost;
    for (const a of this.allies) if (a.hp > 0) { const s = this.iso(a.x, a.y, a.z || 0); if (inView(s, 70, 110)) list.push({ d: a.stay && op ? op[0] + op[1] : a.x + a.y, f: () => this.drawSoldier(g, a, s) }); }
    this.drawConvoy(g, list, inView);
    for (const p of this.players) { if (p.gone || !p.alive) continue; const s = this.iso(p.t.x, p.t.y); if (!inView(s, 170, 170)) continue; list.push({ d: p.t.x + p.t.y, f: () => p.tankR.draw(g, p.t, s.x, s.y, this.dpr, this.t) }); }
    list.sort(byDepth);
    for (const e of list) {
      if (e.k === 1) { // árvore em pé (fica translúcida se esconder um tanque)
        const p = e.o, B = p._B, d = e.d; let hide = false;
        for (const q of tanks) if (d > q.x + q.y && Math.abs(e.x - q.sx) < p._dw * 0.38 + 55 && e.y > q.sy - 30 && e.y - p._dh < q.sy + 20) { hide = true; break; }
        if (hide) g.globalAlpha = 0.38; g.drawImage(B.c, Math.round(e.x - B.ox), Math.round(e.y - B.oy), B.w, B.h); if (hide) g.globalAlpha = 1;
      } else if (e.k === 2) { const B = e.o._B; g.drawImage(B.c, Math.round(e.x - B.ox), Math.round(e.y - B.oy), B.w, B.h); }
      else if (e.k === 3) { this._zs.x = e.x; this._zs.y = e.y; this.drawZombie(g, e.o, this._zs); }
      else e.f();
    }
    list.length = 0;
  },

  drawPickup(g, pk, s) {
    const PK = { rocket: ['255,150,40', 'KeyQ', '#ffb347', 'LANÇA-FOGUETES', '#ffcf80'], supply: ['90,200,255', 'SUP', '#e8f6ff', 'SUPRIMENTOS', '#bfefff'],
      missile: ['255,90,70', 'KeyR', '#ffd0c8', 'MÍSSEIS', '#ffb0a0'], mortar: ['240,200,90', 'KeyC', '#ffe0a0', 'MORTEIROS', '#ffe9a0'],
      mine: ['200,210,110', 'KeyF', '#e8edb0', 'MINAS', '#e6f0a0'], smoke: ['200,205,215', 'KeyE', '#f0f2f5', 'FUMAÇA', '#e8ecf2'] }[pk.type] || ['90,200,255', 'SUP', '#e8f6ff', 'SUPRIMENTOS', '#bfefff'];
    const rocket = pk.type === 'rocket', col = PK[0], pulse = (Math.sin(this.t * 4 + pk.t) + 1) / 2;
    g.save(); g.translate(s.x, s.y); g.scale(1, 0.5);
    g.globalCompositeOperation = 'lighter'; const gr = g.createRadialGradient(0, 0, 4, 0, 0, 62); gr.addColorStop(0, `rgba(${col},${0.3 + pulse * 0.2})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.beginPath(); g.arc(0, 0, 62, 0, 7); g.fill();
    g.globalCompositeOperation = 'source-over'; g.strokeStyle = `rgba(${col},${0.6 + pulse * 0.4})`; g.lineWidth = 3; g.setLineDash([10, 8]); g.lineDashOffset = -this.t * 30; g.beginPath(); g.arc(0, 0, 42 + pulse * 5, 0, 7); g.stroke(); g.setLineDash([]); g.restore();
    const sp = this.A.props[2], k = 0.72, w = sp.w * k, h = sp.h * k, bob = Math.sin(this.t * 3 + pk.t) * 3;
    g.save(); g.globalAlpha = 0.3; g.transform(1, 0, -0.5, -0.2, s.x, s.y + 2); g.drawImage(sp.shadow, -w / 2, -h, w, h); g.restore();
    g.drawImage(sp.img, s.x - w / 2, s.y - h + 4, w, h);
    if (rocket) { const x = s.x - 17, y = s.y - h - 6; g.fillStyle = '#56603d'; g.strokeStyle = '#07080a'; g.lineWidth = 1.6; g.fillRect(x, y, 34, 12); g.strokeRect(x, y, 34, 12); g.fillStyle = '#d8b13a'; g.fillRect(x + 2, y + 2, 30, 1.6); for (let c = 0; c < 3; c++) { g.fillStyle = '#141510'; g.beginPath(); g.arc(x + 31, y + 5 + c * 2.5, 1.5, 0, 7); g.fill(); g.fillStyle = '#d33'; g.beginPath(); g.arc(x + 31, y + 5 + c * 2.5, 0.8, 0, 7); g.fill(); } }
    const iy = s.y - h - 30 + bob;
    g.fillStyle = 'rgba(10,14,8,.85)'; g.strokeStyle = `rgb(${col})`; g.lineWidth = 2; g.beginPath(); g.arc(s.x, iy, 14, 0, 7); g.fill(); g.stroke();
    icon(g, PK[1], s.x, iy, 0.55, PK[2]);
    txt(g, PK[3], s.x, iy - 20, 10, PK[4], 'center');
  },

  drawNest(g, n, s) {
    if (this.mission.nestStyle === 'casa') return this.drawZHouse(g, n, s);
    if (n.hp <= 0) { g.fillStyle = '#120b08'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.ellipse(s.x, s.y, 54, 26, 0, 0, 7); g.fill(); g.stroke(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { const x = s.x + Math.cos(i * 1.7 + this.t) * 20, y = s.y + Math.sin(i * 1.7) * 8; g.fillStyle = `rgba(255,${100 + i * 20},30,${0.3 + Math.sin(this.t * 5 + i) * 0.15})`; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over'; return; }
    const pulse = 1 + Math.sin(this.t * 2.6) * 0.045; g.lineJoin = 'round'; g.lineCap = 'round';
    g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.ellipse(s.x + 8, s.y + 6, 70, 30, 0, 0, 7); g.fill();
    // raízes/tentáculos
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, x1 = s.x + Math.cos(a) * 78, y1 = s.y + Math.sin(a) * 34, wob = Math.sin(this.t * 2 + i) * 6; g.strokeStyle = '#06030a'; g.lineWidth = 11; g.beginPath(); g.moveTo(s.x, s.y - 8); g.quadraticCurveTo(s.x + Math.cos(a) * 40, s.y - 26 + wob, x1, y1); g.stroke(); g.strokeStyle = '#5b2a28'; g.lineWidth = 7; g.stroke(); g.strokeStyle = 'rgba(210,130,110,.4)'; g.lineWidth = 2; g.stroke(); }
    // massa principal
    const gr = g.createRadialGradient(s.x - 16, s.y - 56, 4, s.x, s.y - 30, 70); gr.addColorStop(0, '#b56e62'); gr.addColorStop(.55, '#6a2c28'); gr.addColorStop(1, '#2c0f10'); g.fillStyle = gr; g.strokeStyle = '#06030a'; g.lineWidth = 3.2;
    g.beginPath(); g.ellipse(s.x, s.y - 30 * pulse, 52 * pulse, 42 * pulse, 0, 0, 7); g.fill(); g.stroke();
    g.beginPath(); g.ellipse(s.x - 22, s.y - 16, 26, 20, 0, 0, 7); g.fill(); g.stroke(); g.beginPath(); g.ellipse(s.x + 26, s.y - 14, 24, 18, 0, 0, 7); g.fill(); g.stroke();
    // veias e pústulas luminosas
    g.strokeStyle = 'rgba(40,10,14,.8)'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(s.x + Math.cos(i) * 8, s.y - 34); g.quadraticCurveTo(s.x + Math.cos(i * 2) * 30, s.y - 50 + i * 4, s.x + Math.cos(i * 1.3) * 46, s.y - 24 + Math.sin(i) * 14); g.stroke(); }
    g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { const x = s.x + Math.cos(i * 1.9) * 32, y = s.y - 30 + Math.sin(i * 2.4) * 22, r = 5 + Math.sin(this.t * 3 + i) * 1.5; const pg = g.createRadialGradient(x, y, 0, x, y, r * 3); pg.addColorStop(0, 'rgba(190,255,80,.9)'); pg.addColorStop(1, 'rgba(120,220,40,0)'); g.fillStyle = pg; g.beginPath(); g.arc(x, y, r * 3, 0, 7); g.fill(); } g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#0a0406'; g.beginPath(); g.ellipse(s.x, s.y - 36, 17, 12, 0, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#e8e0c0'; for (let i = -3; i <= 3; i++) { g.beginPath(); g.moveTo(s.x + i * 4.4 - 2, s.y - 46); g.lineTo(s.x + i * 4.4, s.y - 38); g.lineTo(s.x + i * 4.4 + 2, s.y - 46); g.fill(); }
    // barra de vida
    const bw = 76, by = s.y - 102; panel(g, s.x - bw / 2 - 5, by - 14, bw + 10, 26, 6); txt(g, 'NINHO', s.x, by - 3, 10, '#ffd9d0', 'center'); gauge(g, s.x - bw / 2, by + 1, bw, 7, n.hp / n.max, '#ff6a5a', '#b02418');
  },

  drawZombie(g, z, s) {
    const sp = this.A.zombies[z.v], w = sp.w, h = sp.h, flip = (Math.cos(z.a) - Math.sin(z.a)) < 0 ? -1 : 1, dpr = this.dpr;
    const F = zombieFrames(z.v, sp, dpr), fi = ((Math.floor(z.walk / (Math.PI * 2) * ZN) % ZN) + ZN) % ZN, fr = F.frames[fi];
    const lunge = z.lunge > 0 ? Math.sin((1 - z.lunge / 0.3) * Math.PI) : 0; // bote do ataque
    const rise = z.rise > 0 ? z.rise / 0.6 : 0; // saindo da terra
    if (!rise) {
      if (this.q > 0) { g.save(); g.globalAlpha = 0.32; g.transform(1, 0, -0.5, -0.2, s.x, s.y + 1); g.scale(flip, 1); g.drawImage(scaledSprite('Z' + z.v, dpr, sp, 'shadow'), -w / 2, -h, w, h); g.restore(); }
      else { g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.ellipse(s.x + 3, s.y + 2, w * 0.35, 4, 0, 0, 7); g.fill(); }
    }
    g.save();
    if (rise) { g.beginPath(); g.rect(s.x - w * 1.5, s.y - h * 2, w * 3, h * 2 + 5); g.clip(); }
    g.translate(s.x + flip * lunge * 10, s.y + 3 + rise * h * 0.95); g.scale(flip, 1); g.rotate(lunge * 0.32 + Math.sin(z.walk) * 0.02);
    g.drawImage(fr.c, -F.ox, -F.oy, F.cw, F.ch);
    if (z.flash > 0) { g.globalAlpha = 0.75; g.drawImage(fr.white, -F.ox, -F.oy, F.cw, F.ch); }
    g.restore();
    if (rise) { g.fillStyle = 'rgba(60,44,26,.75)'; g.beginPath(); g.ellipse(s.x, s.y + 3, w * 0.5, 7, 0, 0, 7); g.fill(); }
    if (z.hp < z.max) { const bw = 26, y = s.y - h - 8; g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(s.x - bw / 2 - 1, y - 1, bw + 2, 5); g.fillStyle = z.hp / z.max > 0.4 ? '#e8c53a' : '#e33'; g.fillRect(s.x - bw / 2, y, bw * z.hp / z.max, 3); }
  },
  // zumbi abatido: tomba para trás, fica no chão e some aos poucos
  drawCorpse(g, c, s) {
    const sp = this.A.zombies[c.v], F = zombieFrames(c.v, sp, this.dpr), age = this.t - c.t0;
    const k = Math.min(1, age / 0.38), fall = 1 - (1 - k) * (1 - k), alpha = age < 1.7 ? 1 : Math.max(0, 1 - (age - 1.7) / 0.9);
    if (alpha <= 0) return;
    g.save(); g.globalAlpha = alpha; g.translate(s.x, s.y + 3 + fall * 4); g.scale(c.f, 1); g.rotate(-fall * 1.42);
    g.drawImage(F.frames[0].c, -F.ox, -F.oy, F.cw, F.ch); g.restore();
  },

  drawSoldier(g, a, s) {
    const sp = this.A.soldiers[a.v], w = sp.w, h = sp.h, flip = (Math.cos(a.a) - Math.sin(a.a)) < 0 ? -1 : 1, bob = a.freed ? Math.abs(Math.sin(a.walk)) * 2 : 0;
    if (!a.freed && !a.guard) { g.save(); g.translate(s.x, s.y); g.scale(1, 0.5); g.strokeStyle = `rgba(255,216,74,${0.5 + Math.sin(this.t * 5) * 0.4})`; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 26 + Math.sin(this.t * 5) * 4, 0, 7); g.stroke(); g.restore(); }
    const dpr = this.dpr;
    if (this.q > 0) { g.save(); g.globalAlpha = 0.32; g.transform(1, 0, -0.5, -0.2, s.x, s.y + 1); g.scale(flip, 1); g.drawImage(scaledSprite('A' + a.v, dpr, sp, 'shadow'), -w / 2, -h, w, h); g.restore(); }
    g.save(); g.translate(s.x, s.y + 3); g.scale(flip, 1); g.drawImage(scaledSprite('A' + a.v, dpr, sp, 'img'), -w / 2, -h - bob, w, h); g.restore();
    if (!a.freed && !a.guard) txt(g, 'SOS', s.x, s.y - h - 12 + Math.sin(this.t * 6) * 2, 13, '#ffd84a', 'center');
    const bw = 24, y = s.y - h - (a.freed ? 6 : 0); g.fillStyle = 'rgba(0,0,0,.75)'; g.fillRect(s.x - bw / 2 - 1, y - 1, bw + 2, 5); g.fillStyle = '#6f4'; g.fillRect(s.x - bw / 2, y, bw * a.hp / 60, 3);
  },

  drawProjectiles(g) {
    const fx = this.A.fx; g.lineCap = 'round';
    g.globalCompositeOperation = 'lighter';
    for (const b of this.bullets) { const p = this.iso(b.x, b.y, 30), q = this.iso(b.x - Math.cos(b.a) * 34, b.y - Math.sin(b.a) * 34, 30); g.strokeStyle = b.ally ? 'rgba(255,240,170,.25)' : 'rgba(255,150,40,.3)'; g.lineWidth = 6; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke(); g.strokeStyle = b.ally ? '#fff2b8' : '#fff0c0'; g.lineWidth = 2; g.stroke(); }
    for (const s of this.shells) { const p = this.iso(s.x, s.y, 36), q = this.iso(s.x - Math.cos(s.a) * 70, s.y - Math.sin(s.a) * 70, 36); const gr = g.createLinearGradient(q.x, q.y, p.x, p.y); gr.addColorStop(0, 'rgba(255,140,40,0)'); gr.addColorStop(1, 'rgba(255,230,160,.9)'); g.strokeStyle = gr; g.lineWidth = 7; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke(); g.drawImage(fx.glow, p.x - 24, p.y - 24, 48, 48); g.fillStyle = '#fff'; g.beginPath(); g.arc(p.x, p.y, 3.5, 0, 7); g.fill(); }
    for (const e of this.enemyShots) { const p = this.iso(e.x, e.y, 18); const gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, 14); gr.addColorStop(0, 'rgba(220,255,120,1)'); gr.addColorStop(.4, 'rgba(120,230,40,.7)'); gr.addColorStop(1, 'rgba(60,160,10,0)'); g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, 14, 0, 7); g.fill(); }
    g.globalCompositeOperation = 'source-over';
    for (const m of this.missiles) { const p = this.iso(m.x, m.y, 30), q = this.iso(m.x - Math.cos(m.a) * 18, m.y - Math.sin(m.a) * 18, 30);
      g.strokeStyle = '#05070a'; g.lineWidth = 7; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke(); g.strokeStyle = '#d8d8cc'; g.lineWidth = 4; g.stroke(); g.strokeStyle = '#c33'; g.lineWidth = 4; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x + (p.x - q.x) * 0.15, p.y + (p.y - q.y) * 0.15); g.stroke();
      g.globalCompositeOperation = 'lighter'; const fl = 22 + Math.random() * 8; g.drawImage(fx.fire, q.x - fl / 2, q.y - fl / 2, fl, fl); g.globalCompositeOperation = 'source-over'; }
    for (const r of this.rockets) { const p = this.iso(r.x, r.y, 30), q = this.iso(r.x - Math.cos(r.a) * 13, r.y - Math.sin(r.a) * 13, 30);
      g.strokeStyle = '#05070a'; g.lineWidth = 5; g.beginPath(); g.moveTo(q.x, q.y); g.lineTo(p.x, p.y); g.stroke(); g.strokeStyle = '#cfcfbe'; g.lineWidth = 2.4; g.stroke();
      g.globalCompositeOperation = 'lighter'; const fl = 15 + Math.random() * 7; g.drawImage(this.A.fx.fire, q.x - fl / 2, q.y - fl / 2, fl, fl); g.globalCompositeOperation = 'source-over'; }
    for (const gr of this.grenades) { if (gr.t < 0) continue; const k = gr.t / gr.T, x = gr.sx + (gr.x - gr.sx) * k, y = gr.sy + (gr.y - gr.sy) * k, p = this.iso(x, y, 46 + Math.sin(k * Math.PI) * 55);
      g.fillStyle = 'rgba(230,232,220,.35)'; g.beginPath(); g.arc(p.x, p.y, 6 + k * 4, 0, 7); g.fill();
      g.fillStyle = '#5a6340'; g.strokeStyle = '#05070a'; g.lineWidth = 1.5; g.beginPath(); g.ellipse(p.x, p.y, 3.4, 2.4, k * 6, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#e8c23a'; g.fillRect(p.x - 1, p.y - .6, 2, 1.2); }
    for (const m of this.mortars) { const k = m.t / m.T, x = m.sx + (m.x - m.sx) * k, y = m.sy + (m.y - m.sy) * k, h = Math.sin(k * Math.PI) * 420 + 40, p = this.iso(x, y, h), gp = this.iso(x, y);
      g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(gp.x, gp.y, 9, 4.5, 0, 0, 7); g.fill();
      g.fillStyle = '#2c2f24'; g.strokeStyle = '#05070a'; g.lineWidth = 2; g.beginPath(); g.ellipse(p.x, p.y, 6, 9, 0.5, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#c9a53a'; g.fillRect(p.x - 3, p.y - 1, 6, 2); }
  },

  drawParticles(g) {
    const fx = this.A.fx, vw = this.vw, vh = this.vh;
    for (const p of this.parts) {
      const s = this.iso(p.x, p.y, p.z); if (s.x < -150 || s.x > vw + 150 || s.y < -150 || s.y > vh + 150) continue;
      const k = Math.max(0, p.life / p.max);
      switch (p.k) {
        case 'fire': { const sz = 14 + 34 * k; g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, k * 1.3); g.drawImage(fx.fire, s.x - sz / 2, s.y - sz / 2, sz, sz); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; break; }
        case 'smoke': case 'smokeW': { const dark = p.k === 'smoke'; if (p.sv === undefined) p.sv = (Math.random() * 6) | 0; const spr = dark ? fx.smokeD[p.sv % 3] : fx.smokeL[p.sv % 2], sz = (p.s || 14) * (1.9 - k) * (dark ? 3.6 : 3.0); g.globalAlpha = Math.min(1, k * (dark ? 1.1 : 0.5)); g.drawImage(spr, s.x - sz / 2, s.y - sz / 2, sz, sz); g.globalAlpha = 1; break; }
        case 'dust': { const sz = (p.s || 12) * (2.4 - k * 1.2); g.fillStyle = `rgba(128,106,74,${k * 0.32})`; g.beginPath(); g.ellipse(s.x, s.y, sz, sz * 0.7, 0, 0, 7); g.fill(); break; }
        case 'leaf': { const cols = ['#425b29', '#667b37', '#8a8940', '#b0a75b']; g.save(); g.translate(s.x, s.y); g.rotate(p.rot || 0); g.fillStyle = cols[(p.id || 0) % cols.length]; g.strokeStyle = 'rgba(15,22,10,.7)'; g.lineWidth = 0.8; g.beginPath(); g.ellipse(0, 0, p.s || 4, (p.s || 4) * 0.42, 0, 0, 7); g.fill(); g.stroke(); g.strokeStyle = 'rgba(225,220,155,.55)'; g.lineWidth = 0.55; g.beginPath(); g.moveTo(-(p.s || 4) * 0.7, 0); g.lineTo((p.s || 4) * 0.7, 0); g.stroke(); g.restore(); break; }
        case 'debris': g.fillStyle = '#3a2f24'; g.strokeStyle = '#0a0806'; g.lineWidth = 1; g.fillRect(s.x - 2.5, s.y - 2.5, 5, 4); g.strokeRect(s.x - 2.5, s.y - 2.5, 5, 4); break;
        case 'casing': g.fillStyle = '#e0b040'; g.fillRect(s.x - 2, s.y - 1, 4, 2); break;
        case 'blood': g.fillStyle = '#7a1a10'; g.beginPath(); g.arc(s.x, s.y, 2, 0, 7); g.fill(); break;
        case 'wave': g.save(); g.translate(s.x, s.y); g.scale(1, 0.5); g.globalCompositeOperation = 'lighter'; g.strokeStyle = `rgba(255,235,190,${k * 0.8})`; g.lineWidth = 8 * k + 1; g.beginPath(); g.arc(0, 0, p.R * (1.4 - k), 0, 7); g.stroke(); g.restore(); break;
        case 'glow': { const sz = p.R * 3.8; g.save(); g.translate(s.x, s.y); g.scale(1, 0.58); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, k * 1.2); g.drawImage(fx.glow, -sz / 2, -sz / 2, sz, sz); g.restore(); break; }
        case 'flash': { const sz = (p.R || 40) * 2.2 * (0.5 + k * 0.7); g.globalCompositeOperation = 'lighter'; g.globalAlpha = Math.min(1, k * 1.5); g.drawImage(fx.flash, s.x - sz / 2, s.y - sz / 2, sz, sz); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; break; }
      }
    }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  },

  // Trava de alvo: cantos girando em volta do inimigo mais próximo (míssil, foguetes e morteiro vão nele)
  drawLock(g) {
    const P = this.cur, L = P.lock && (P.lock.t || P.lock); if (!L || !P.alive) return;
    const big = P.lock.r >= 50 || !!P.lock.t, z = P.lock.t ? 30 : big ? 60 : 30, s = this.iso(L.x, L.y, z), R = (big ? 46 : 24) + Math.sin(this.t * 6) * 2, rot = this.t * 1.5;
    g.save(); g.translate(s.x, s.y); g.rotate(rot); g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 4.5;
    const corners = () => { g.beginPath(); for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.moveTo(R, R * 0.45); g.lineTo(R, R); g.lineTo(R * 0.45, R); } g.stroke(); };
    corners(); g.strokeStyle = P.col && this.players.length > 1 ? P.col : '#ff5a3a'; g.lineWidth = 2.2; corners(); g.restore();
  },
  drawCrosshair(g) {
    if (!this.cur.alive) return;
    if (!String(this.cur.ctrl).startsWith('touch')) this.drawLock(g);
    const t = this.tank, m = this.cur.aimW, L = worldLenFor(t.ta, this.stats.muzzle), a = this.iso(t.x + Math.cos(t.ta) * L, t.y + Math.sin(t.ta) * L, 32), b = this.iso(m.x, m.y);
    g.setLineDash([5, 9]); g.strokeStyle = 'rgba(255,90,60,.45)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.stroke(); g.setLineDash([]);
    const rdy = t.cannonCd <= 0; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 4; const cross = () => { g.beginPath(); g.arc(b.x, b.y, 14, 0, 7); g.moveTo(b.x - 24, b.y); g.lineTo(b.x - 8, b.y); g.moveTo(b.x + 8, b.y); g.lineTo(b.x + 24, b.y); g.moveTo(b.x, b.y - 24); g.lineTo(b.x, b.y - 8); g.moveTo(b.x, b.y + 8); g.lineTo(b.x, b.y + 24); g.stroke(); };
    cross(); g.strokeStyle = rdy ? '#8dff7a' : '#ff9a5a'; g.lineWidth = 2; cross();
    if (!rdy) { g.beginPath(); g.strokeStyle = '#ffe27a'; g.lineWidth = 3.5; g.arc(b.x, b.y, 19, -Math.PI / 2, -Math.PI / 2 + (1 - t.cannonCd / 2.5) * 6.283); g.stroke(); }
  },

  // Cooperativo na mesma tela: painel compacto do jogador 2 (o do jogador 1 é o painel normal)
  drawCoopPanel(g, P) {
    const t = P.t, vw = this.vw, ms = this.touch ? Math.min(104, vw * 0.2) : 0, w = 232, h = 100;
    const x = this.touch ? vw - ms - 34 - w : vw - w - 12, y = this.touch ? 70 : 66;
    const sig = `${Math.round(t.hp)}|${Math.round(t.shield)}|${t.mgCooling > 0 ? 'c' + t.mgCooling.toFixed(1) : t.mgFire.toFixed(0)}|${t.cannonCd.toFixed(1)}|${P.alive ? 1 : Math.ceil(P.respawnT)}|${['KeyQ', 'KeyR', 'KeyE', 'KeyF', 'KeyC'].map((k) => P.tac[k].n).join(',')}`;
    const pad = P.pad >= 0;
    const c = this.hudCache('P2', sig, w + 6, h + 8, (g) => {
      panel(g, 1, 1, w, h, 9);
      txt(g, `${P.name} · ${P.stats.name}`, 14, 19, 11, P.col, 'left', '900'); txt(g, pad ? '🎮' : '⌨️', w - 12, 19, 11, '#fff', 'right');
      if (!P.alive) { txt(g, `TANQUE DESTRUÍDO · volta em ${Math.max(0, Math.ceil(P.respawnT))} s`, 14, 52, 11, '#ff9a8a'); return; }
      const hpc = t.hp > 55 ? ['#9be85a', '#3f8f1e'] : t.hp > 28 ? ['#ffd24a', '#c27a10'] : ['#ff6a5a', '#b02418'];
      txt(g, 'BLINDAGEM', 14, 37, 9, '#c6cba8'); gauge(g, 84, 30, w - 96, 9, t.hp / 100, hpc[0], hpc[1]);
      txt(g, 'ESCUDO', 14, 51, 9, '#c6cba8'); gauge(g, 84, 45, w - 96, 7, t.shield / 100, '#7fd6ff', '#2a7fb8');
      const cool = t.mgCooling > 0; txt(g, 'MG', 14, 65, 9, cool ? '#ffae5a' : '#c6cba8'); gauge(g, 34, 58, 70, 7, cool ? 1 - t.mgCooling / 10 : t.mgFire / 20, '#ffe27a', '#c8962a');
      txt(g, 'CANHÃO', 114, 65, 9, '#c6cba8'); gauge(g, 160, 58, w - 172, 7, 1 - t.cannonCd / 2.5, t.cannonCd > 0 ? '#e8a060' : '#9be85a', t.cannonCd > 0 ? '#a05a20' : '#3f8f1e');
      const L = pad ? ['□', '△', '○', '✕', 'L1'] : ['6', '8', '7', '9', '0'];
      ['KeyQ', 'KeyR', 'KeyE', 'KeyF', 'KeyC'].forEach((k, i) => { const xx = 14 + i * 43; txt(g, L[i], xx, 88, 11, '#ffd84a', 'left', '900'); txt(g, String(P.tac[k].n), xx + (L[i].length > 1 ? 17 : 12), 88, 11, P.tac[k].n ? '#fff' : '#777'); });
    });
    g.drawImage(c, x, y, w + 6, h + 8);
    if (P.toast) { g.save(); g.globalAlpha = Math.min(1, P.toast.t * 2); txt(g, P.toast.text, x + w / 2, y + h + 22, 11, P.toast.col || '#fff', 'center', '800'); g.restore(); }
  },
  drawHUD(g, split) {
    const t = this.tank, vw = this.vw, vh = this.vh, P = this.cur;
    this.baseT(g);
    // ---------- painel esquerdo
    // No celular o painel encolhe também pela altura (tela deitada é baixa), liberando a visão
    const sc = this.touch ? Math.min(0.72, vw / 900, vh / 560) : Math.min(1, vw / 880, vh / 620);
    { const LW = 322 * sc, LH = 190 * sc;
      const draw = (g) => { g.scale(sc, sc);
    panel(g, 12, 12, 306, 170);
    txt(g, (this.players.length > 1 ? P.name + ' · ' : (this.mission.n === 0 ? 'TREINAMENTO · ' : 'MISSÃO ' + String(this.mission.n).padStart(2, '0') + ' · ')) + this.stats.name, 26, 31, 10, this.players.length > 1 ? P.col : '#9fb070'); txt(g, this.versus ? 'VERSUS' : this.mission.name, 26, 48, this.mission.name.length > 18 ? 13 : 16, '#f0e6b4');
    txt(g, '▶ ' + this.phase, 26, 66, 11, '#ffd84a', 'left', '600');
    const hpc = t.hp > 55 ? ['#9be85a', '#3f8f1e'] : t.hp > 28 ? ['#ffd24a', '#c27a10'] : ['#ff6a5a', '#b02418'];
    txt(g, 'BLINDAGEM', 26, 87, 10, '#c6cba8'); gauge(g, 108, 78, 198, 11, t.hp / 100, hpc[0], hpc[1]); txt(g, Math.max(0, Math.round(t.hp)) + '%', 300, 87, 9, '#fff', 'right');
    txt(g, 'ESCUDO', 26, 104, 10, '#c6cba8'); gauge(g, 108, 96, 198, 9, t.shield / 100, '#7fd6ff', '#2a7fb8');
    const cool = t.mgCooling > 0;
    txt(g, cool ? 'MG RECARGA' : 'METRALHADORA', 26, 121, 10, cool ? '#ffae5a' : '#c6cba8'); gauge(g, 108, 113, 140, 9, cool ? 1 - t.mgCooling / 10 : t.mgFire / 20, cool ? '#ffb03a' : '#ffe27a', cool ? '#c25a10' : '#c8962a'); txt(g, (cool ? t.mgCooling : t.mgFire).toFixed(1) + 's', 306, 121, 10, '#fff', 'right');
    txt(g, 'CANHÃO 120', 26, 138, 10, '#c6cba8'); gauge(g, 108, 130, 140, 9, 1 - t.cannonCd / 2.5, t.cannonCd > 0 ? '#e8a060' : '#9be85a', t.cannonCd > 0 ? '#a05a20' : '#3f8f1e'); txt(g, t.cannonCd > 0 ? t.cannonCd.toFixed(1) + 's' : 'PRONTO', 306, 138, 10, t.cannonCd > 0 ? '#fff' : '#9be85a', 'right');
    g.strokeStyle = 'rgba(150,162,104,.3)'; g.beginPath(); g.moveTo(24, 148); g.lineTo(306, 148); g.stroke();
    if (this.versus) { txt(g, `ABATES ${P.frags}/${this.fragGoal}`, 26, 170, 18, P.col); txt(g, `ONDA ${this.wave}`, 306, 168, 11, '#c6cba8', 'right'); }
    else { txt(g, 'PTS ' + String(this.score).padStart(6, '0'), 26, 170, 18, '#fff'); txt(g, `ABATES ${this.kills}   ONDA ${this.wave}`, 306, 168, 11, '#c6cba8', 'right'); }
      };
      g.drawImage(this.hudCache('L', `${Math.round(t.hp)}|${Math.round(t.shield)}|${t.mgCooling > 0 ? 'c' + t.mgCooling.toFixed(1) : t.mgFire.toFixed(1)}|${t.cannonCd.toFixed(1)}|${this.score}|${this.kills}|${this.wave}|${this.phase}|${P.frags}|${P.name}|${this.stats.name}|${sc.toFixed(3)}`, LW, LH, draw), 0, 0, LW, LH); }
    // ---------- progresso
    const pw = Math.min(480, vw * (this.touch ? 0.33 : 0.38)), px = vw / 2 - pw / 2; // no celular deixa espaço para os botões do topo
    if (!this.versus) {
    panel(g, px - 18, 12, pw + 36, 46, 10);
    gauge(g, px, 34, pw, 9, this.progress || 0, '#c4f06a', '#5d9a22');
    for (const [f, l] of this.mission.marks) {
      const on = (this.progress || 0) >= f - 0.001, x = px + pw * f; g.save(); g.translate(x, 38.5); g.rotate(Math.PI / 4); g.fillStyle = on ? '#ffd84a' : '#4a4d3a'; g.strokeStyle = '#000'; g.lineWidth = 1.4; g.fillRect(-4, -4, 8, 8); g.strokeRect(-4, -4, 8, 8); g.restore(); txt(g, l, x, 28, 8.5, on ? '#ffe9a0' : '#8a8c74', 'center');
    }
    }
    // ---------- barra tática
    const keys = ['KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyC'], bw = 92, gap = 10, tw = keys.length * bw + 4 * gap, mmW = split ? Math.min(112, vw * 0.17) + 40 : 0, bsc = Math.min(1, vw / 720, (vw - mmW * 2 - 10) / tw);
    const LBL = { kb1: ['1', '2', '3', '4', '5'], kb2: ['6', '7', '8', '9', '0'] }[P.ctrl];
    if (!this.touch) {
      const BW = tw * bsc + 4, BH = 92 * bsc + 4;
      const draw = (g) => { g.translate(1, 1); g.scale(bsc, bsc);
    keys.forEach((k, i) => {
      const s = this.tac[k], x = i * (bw + gap), empty = s.n <= 0, rdy = !empty && s.cd <= 0;
      panel(g, x, 0, bw, 88, 10); if (rdy) { g.save(); rr(g, x, 0, bw, 88, 10); g.strokeStyle = 'rgba(140,220,255,.85)'; g.lineWidth = 2.5; g.stroke(); g.restore(); }
      icon(g, k, x + bw / 2, 30, 1.05, empty ? '#5a5d50' : ['#ffb347', '#d8dccb', '#e8e6d8', '#b8c08a', '#e8c46a'][i]);
      txt(g, s.name, x + bw / 2, 60, 10, empty ? '#777' : '#eee', 'center');
      for (let p = 0; p < INIT[k]; p++) { g.fillStyle = p < s.n ? '#ffd84a' : 'rgba(255,255,255,.12)'; g.fillRect(x + bw / 2 - INIT[k] * 6 / 2 + p * 6 + 0.5, 67, 4.5, 5); }
      txt(g, `x${s.n}`, x + bw - 8, 82, 10, '#ffd84a', 'right');
      g.fillStyle = '#10150c'; g.strokeStyle = 'rgba(200,210,150,.7)'; g.lineWidth = 1.2; rr(g, x + 7, 7, 18, 18, 4); g.fill(); g.stroke(); txt(g, LBL ? LBL[i] : k[3], x + 16, 20, 12, '#fff', 'center');
      if (s.cd > 0 && !empty) { g.save(); rr(g, x + 2, 2, bw - 4, 84, 9); g.clip(); g.fillStyle = 'rgba(0,0,0,.62)'; g.beginPath(); g.moveTo(x + bw / 2, 44); g.arc(x + bw / 2, 44, 80, -Math.PI / 2, -Math.PI / 2 + (s.cd / s.max) * 6.2832); g.closePath(); g.fill(); g.restore(); txt(g, s.cd.toFixed(1), x + bw / 2 + 4, 36, 16, '#fff', 'center'); }
      if (empty) txt(g, 'ACHE NO MAPA', x + bw / 2, 49, 9.5, '#ffcf80', 'center');
    });
      };
      g.drawImage(this.hudCache('T', keys.map((k) => { const q = this.tac[k]; return q.n + ':' + Math.ceil(q.cd * 10); }).join(',') + '|' + (this.tank.pod ? 1 : 0) + '|' + P.ctrl + '|' + bsc.toFixed(3), BW, BH, draw), vw / 2 - tw * bsc / 2 - 1, vh - 14 - 92 * bsc - 1, BW, BH);
    }
    // ---------- minimapa
    const Zm = this.zoom || 1, ms = this.touch ? Math.min(96 / Zm, vw * 0.2) : split ? Math.min(112, vw * 0.17) : Math.min(150, vw * 0.2), mx = vw - ms - 14 / Zm, my = this.touch ? 76 / Zm : vh - ms - 14, W = this.W || 3200, mp = (o) => [mx + o.x / W * ms, my + o.y / W * ms];
    panel(g, mx - 6, my - 6, ms + 12, ms + 12, 8); g.save(); g.beginPath(); g.rect(mx, my, ms, ms); g.clip();
    if (!this._mm || this._mmS !== Math.round(ms)) {
      const S = 2, c = document.createElement('canvas'); c.width = c.height = Math.round(ms) * S; const cg = c.getContext('2d'); cg.scale(S, S);
      cg.fillStyle = this.theme && this.theme.ground === 'sand' ? '#5c4a2a' : this.theme && this.theme.night ? '#121a14' : '#1f2a16'; cg.fillRect(0, 0, ms, ms); cg.strokeStyle = '#7a6a45'; cg.lineWidth = 4; cg.lineJoin = 'round'; cg.beginPath(); ROAD.forEach((p, i) => { const a = p.x / W * ms, b = p.y / W * ms; i ? cg.lineTo(a, b) : cg.moveTo(a, b); }); cg.stroke();
      this._mm = c; this._mmS = Math.round(ms);
    }
    g.drawImage(this._mm, mx, my, ms, ms);
    for (const z of this.zombies) { const [a, b] = mp(z); g.fillStyle = '#ff4a3a'; g.fillRect(a - 1, b - 1, 2.2, 2.2); }
    for (const pk of this.pickups) { const [a, b] = mp(pk); g.fillStyle = { rocket: '#ff9a2a', supply: '#5ac8ff', missile: '#ff5a46', mortar: '#f0c85a', mine: '#c8d26e', smoke: '#dfe3ea' }[pk.type] || '#5ac8ff'; g.save(); g.translate(a, b); g.rotate(Math.PI / 4); g.fillRect(-2.6, -2.6, 5.2, 5.2); g.restore(); }
    for (const n of this.nests) if (n.hp > 0) { const [a, b] = mp(n); g.fillStyle = '#d65aff'; g.beginPath(); g.arc(a, b, 4, 0, 7); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); }
    this.drawMiniExtra(g, mp);
    for (const a2 of this.allies) if (a2.hp > 0) { const [a, b] = mp(a2); g.fillStyle = a2.freed ? '#6fff6f' : '#ffd84a'; g.fillRect(a - 2, b - 2, 4, 4); }
    { const [a, b] = mp(this.extract); g.strokeStyle = '#ffd84a'; g.lineWidth = 1.6; g.strokeRect(a - 5, b - 5, 10, 10); for (const q of this.players) { if (!q.alive || q.gone) continue; const [c, d] = mp(q.t); g.fillStyle = this.players.length > 1 ? q.col : '#fff'; g.save(); g.translate(c, d); g.rotate(q.t.a); g.beginPath(); g.moveTo(6, 0); g.lineTo(-4, 4); g.lineTo(-4, -4); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1; g.stroke(); g.restore(); } }
    g.restore();
    // ---------- seta do objetivo
    const arrow = (o, col, label) => {
      const s2 = this.iso(o.x, o.y), cx2 = vw / 2, cy2 = vh / 2, dx2 = s2.x - cx2, dy2 = s2.y - cy2;
      if (Math.abs(dx2) < vw / 2 - 40 && Math.abs(dy2) < vh / 2 - 40) return;
      const k = Math.min((vw / 2 - 60) / Math.abs(dx2 || 1), (vh / 2 - 135) / Math.abs(dy2 || 1)), ax = cx2 + dx2 * k, ay = cy2 + dy2 * k;
      g.save(); g.translate(ax, ay); g.rotate(Math.atan2(dy2, dx2)); g.fillStyle = col; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(14, 0); g.lineTo(-7, -10); g.lineTo(-3, 0); g.lineTo(-7, 10); g.closePath(); g.fill(); g.stroke(); g.restore();
      txt(g, label, ax, ay + 24, 10, col, 'center');
    };
    for (const q of this.players) if (q !== P && q.alive && !q.gone) arrow(q.t, q.col, q.name);
    let tgt = this.versus ? null : this.objTarget(t);
    const ts = tgt ? this.iso(tgt.x, tgt.y) : { x: vw / 2, y: vh / 2 }, cx = vw / 2, cy = vh / 2, dx = ts.x - cx, dy = ts.y - cy;
    if (tgt && (Math.abs(dx) > vw / 2 - 40 || Math.abs(dy) > vh / 2 - 40)) {
      const k = Math.min((vw / 2 - 60) / Math.abs(dx || 1), (vh / 2 - 90) / Math.abs(dy || 1)), ax = cx + dx * k, ay = cy + dy * k, ang = Math.atan2(dy, dx), d = Math.round(Math.hypot(tgt.x - t.x, tgt.y - t.y) / 10);
      g.save(); g.translate(ax, ay); g.rotate(ang); g.fillStyle = 'rgba(255,216,74,.92)'; g.strokeStyle = '#000'; g.lineWidth = 2; g.beginPath(); g.moveTo(16, 0); g.lineTo(-8, -11); g.lineTo(-3, 0); g.lineTo(-8, 11); g.closePath(); g.fill(); g.stroke(); g.restore(); txt(g, d + ' m', ax, ay + 26, 11, '#ffe9a0', 'center');
    }
    const ty0 = this.versus && this.vy === 0 ? 74 : 70, fs = vw < 520 ? 12 : 15;
    if (P.toast) { const a = Math.min(1, P.toast.t * 2); g.save(); g.globalAlpha = a; g.font = `800 ${fs}px ${FONT}`; const w = Math.min(vw - 20, g.measureText(P.toast.text).width + 40); panel(g, vw / 2 - w / 2, ty0, w, 34, 8); txt(g, P.toast.text, vw / 2, ty0 + 22, fs, P.toast.col, 'center', '800'); g.restore(); }
    if (!P.alive && !this.over) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(0, 0, vw, vh); txt(g, P.gone ? 'DESCONECTADO' : 'TANQUE DESTRUÍDO', vw / 2, vh / 2 - 6, 28, '#ff7a6a', 'center', '900'); if (!P.gone) txt(g, `Reforço em ${Math.max(0, P.respawnT).toFixed(1)} s`, vw / 2, vh / 2 + 22, 15, '#fff', 'center'); }
  },
};
