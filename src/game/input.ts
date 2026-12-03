// @ts-nocheck
// =====================================================================================
// Entrada unificada. Cada jogador tem um "controle" (kbm, kb1, kb2, pad, touch, touchL,
// touchR, remote). A cada quadro, `cmd()` devolve o MESMO formato de comando, seja qual
// for o aparelho — o motor não precisa saber se é teclado, gamepad, celular ou rede.
//
// Comando: { fw, tr, stick, aimMode, sx, sy, dx, dy, rot, fireL, fireR, tac[] }
//   fw/tr ........ acelerador/curva (-1..1)       stick ... vetor de tela {x,y} (modo direção)
//   aimMode ...... 'screen' (mouse) | 'dir' (analógico) | 'rot' (girar torre) | 'auto'
//   fireL/fireR .. canhão / metralhadora          tac ..... táticos acionados neste quadro
// =====================================================================================

export const isTouchDevice = () =>
  typeof window !== 'undefined' && (('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0) && matchMedia('(pointer: coarse)').matches;

// Estado escrito pelos botões/joysticks virtuais (TouchControls.tsx)
const mkTouch = () => ({ mx: 0, my: 0, mOn: false, ax: 0, ay: 0, aOn: false, fireL: false, fireR: false, tac: [] });
export const TouchState = { p: [mkTouch(), mkTouch()], reset() { this.p = [mkTouch(), mkTouch()]; } };

const TAC_STD = { KeyQ: 'KeyQ', KeyE: 'KeyE', KeyR: 'KeyR', KeyF: 'KeyF', KeyC: 'KeyC', Digit1: 'KeyQ', Digit2: 'KeyE', Digit3: 'KeyR', Digit4: 'KeyF', Digit5: 'KeyC' };
export const LAYOUTS = {
  kbm: { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], fireL: [], fireR: [], rotL: [], rotR: [], tac: TAC_STD },
  kb1: { up: ['KeyW'], down: ['KeyS'], left: ['KeyA'], right: ['KeyD'], fireL: ['Space'], fireR: ['ShiftLeft'], rotL: ['KeyQ'], rotR: ['KeyE'],
    tac: { Digit1: 'KeyQ', Digit2: 'KeyE', Digit3: 'KeyR', Digit4: 'KeyF', Digit5: 'KeyC' } },
  kb2: { up: ['ArrowUp'], down: ['ArrowDown'], left: ['ArrowLeft'], right: ['ArrowRight'], fireL: ['Enter', 'NumpadEnter', 'Numpad0'], fireR: ['ShiftRight', 'NumpadDecimal'], rotL: ['Comma'], rotR: ['Period'],
    tac: { Digit6: 'KeyQ', Digit7: 'KeyE', Digit8: 'KeyR', Digit9: 'KeyF', Digit0: 'KeyC', Numpad1: 'KeyQ', Numpad2: 'KeyE', Numpad3: 'KeyR', Numpad4: 'KeyF', Numpad5: 'KeyC' } },
};
// Controle (padrão "standard"; nomes do PS4 / Xbox):
//   R2 (RT) canhão · R1 (RB) metralhadora · □ (X) foguetes · △ (Y) míssil · ○ (B) fumaça
//   ✕ (A) mina · L1 (LB) morteiro · L2 (LT) fumaça · ↓ mina · OPTIONS (START) pausa
//   Analógico esquerdo anda/vira · analógico direito mira (solto = mira automática)
const PAD_TAC = [[2, 'KeyQ'], [3, 'KeyR'], [1, 'KeyE'], [0, 'KeyF'], [4, 'KeyC'], [6, 'KeyE'], [13, 'KeyF']];
export const PAD_ANY = -2; // "qualquer controle conectado" (modo solo)
const DEAD = 0.22;

export class Input {
  constructor(canvas) {
    this.c = canvas; this.keys = {}; this.mouse = { sx: 0, sy: 0, l: false, r: false, moved: false, mv: 0 };
    this.pressed = []; this.padPrev = {}; this.pads = []; this.raw = [];
    this.onKey = null; // callback para teclas de sistema (pausa/som)
  }
  bind() {
    this.h = {
      kd: (e) => {
        if (!e.repeat) this.pressed.push(e.code);
        this.keys[e.code] = true;
        if (this.onKey) this.onKey(e.code);
        if (e.code.startsWith('Arrow') || e.code === 'Space' || e.code === 'Enter') e.preventDefault();
      },
      ku: (e) => { this.keys[e.code] = false; },
      mm: (e) => { const r = this.c.getBoundingClientRect(), z = this.zoom || 1; this.mouse.sx = (e.clientX - r.left) / z; this.mouse.sy = (e.clientY - r.top) / z; this.mouse.moved = true; this.mouse.mv++; },
      md: (e) => { if (e.button === 0) this.mouse.l = true; if (e.button === 2) this.mouse.r = true; },
      mu: (e) => { if (e.button === 0) this.mouse.l = false; if (e.button === 2) this.mouse.r = false; },
      cm: (e) => e.preventDefault(),
      blur: () => { this.keys = {}; this.mouse.l = this.mouse.r = false; },
    };
    addEventListener('keydown', this.h.kd); addEventListener('keyup', this.h.ku); addEventListener('blur', this.h.blur);
    this.c.addEventListener('mousemove', this.h.mm); this.c.addEventListener('mousedown', this.h.md);
    addEventListener('mouseup', this.h.mu); this.c.addEventListener('contextmenu', this.h.cm);
  }
  unbind() {
    removeEventListener('keydown', this.h.kd); removeEventListener('keyup', this.h.ku); removeEventListener('blur', this.h.blur);
    removeEventListener('mouseup', this.h.mu);
    this.c.removeEventListener('mousemove', this.h.mm); this.c.removeEventListener('mousedown', this.h.md); this.c.removeEventListener('contextmenu', this.h.cm);
  }
  // Chamado uma vez por quadro, antes de ler os comandos.
  frame() {
    const gp = (navigator.getGamepads ? navigator.getGamepads() : []) || [];
    this.raw = Array.from(gp); this.pads = this.raw.filter(Boolean);
  }
  endFrame() { this.pressed.length = 0; }

  any(list) { for (const k of list) if (this.keys[k]) return true; return false; }

  readPad(i) {
    // i = número do controle (gamepad.index); PAD_ANY = o primeiro conectado
    const p = i === PAD_ANY ? this.pads[0] : this.raw[i]; if (!p) return null; const key = i === PAD_ANY ? 'any' : i;
    const b = (n) => !!(p.buttons[n] && (p.buttons[n].pressed || p.buttons[n].value > 0.4));
    const ax = (n) => { const v = p.axes[n] || 0; return Math.abs(v) < DEAD ? 0 : v; };
    const prev = this.padPrev[key] || {}, now = {}, tac = [];
    for (const [btn, code] of PAD_TAC) { now[btn] = b(btn); if (now[btn] && !prev[btn]) tac.push(code); }
    now.start = b(9); const start = now.start && !prev.start;
    this.padPrev[key] = now;
    return { mx: ax(0), my: ax(1), ax: ax(2), ay: ax(3), fireL: b(7), fireR: b(5), tac, start };
  }

  // ctrl: nome do controle; padIndex: gamepad associado (ou -1); remote: comando vindo da rede
  cmd(ctrl, padIndex = -1, remote = null) {
    const c = { fw: 0, tr: 0, stick: null, aimMode: 'auto', sx: 0, sy: 0, dx: 0, dy: 0, rot: 0, fireL: false, fireR: false, tac: [], pause: false };
    if (ctrl === 'remote') return remote ? { ...c, ...remote, tac: remote.tac || [] } : c;
    const L = LAYOUTS[ctrl];
    if (L) {
      c.fw = (this.any(L.up) ? 1 : 0) - (this.any(L.down) ? 1 : 0);
      c.tr = (this.any(L.right) ? 1 : 0) - (this.any(L.left) ? 1 : 0);
      c.fireL = this.any(L.fireL); c.fireR = this.any(L.fireR);
      const rot = (this.any(L.rotR) ? 1 : 0) - (this.any(L.rotL) ? 1 : 0);
      if (rot) { c.aimMode = 'rot'; c.rot = rot; }
      for (const code of this.pressed) if (L.tac[code]) c.tac.push(L.tac[code]);
      if (ctrl === 'kbm') { c.aimMode = 'screen'; c.sx = this.mouse.sx; c.sy = this.mouse.sy; c.mmv = this.mouse.mv; c.fireL = this.mouse.r || this.keys.Space; c.fireR = this.mouse.l || this.keys.ShiftLeft; } // mouse: esquerdo = metralhadora, direito = canhão
    }
    if (ctrl === 'touch' || ctrl === 'touchL' || ctrl === 'touchR') {
      const T = TouchState.p[ctrl === 'touchR' ? 1 : 0];
      if (T.mOn && Math.hypot(T.mx, T.my) > 0.15) c.stick = { x: T.mx, y: T.my };
      if (T.aOn && Math.hypot(T.ax, T.ay) > 0.2) { c.aimMode = 'dir'; c.dx = T.ax; c.dy = T.ay; }
      c.fireL = T.fireL; c.fireR = T.fireR; c.tac = T.tac.splice(0);
    }
    // Gamepad soma-se ao teclado (permite jogar com controle em qualquer modo)
    if (padIndex >= 0 || padIndex === PAD_ANY) {
      const P = this.readPad(padIndex);
      if (P) {
        if (Math.hypot(P.mx, P.my) > DEAD) c.stick = { x: P.mx, y: P.my };
        // Analógico direito: só mira com ele bem inclinado. Ao soltar, ele volta ao centro passando por
        // posições intermediárias (e às vezes passa do centro) — esse "caminho de volta" é ignorado.
        const m = Math.hypot(P.ax, P.ay);
        if (m > 0.62) { c.aimMode = 'dir'; c.dx = P.ax; c.dy = P.ay; }
        else if (m > 0.12) c.aimMode = 'hold'; // voltando ao centro: mantém a mira (e não deixa o mouse pegar)
        c.fireL = c.fireL || P.fireL; c.fireR = c.fireR || P.fireR; c.tac.push(...P.tac); c.pause = P.start;
      }
    }
    return c;
  }
}
