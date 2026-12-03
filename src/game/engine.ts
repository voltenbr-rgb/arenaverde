// @ts-nocheck
// =====================================================================================
// Motor do jogo — multijogador (solo, cooperativo local, versus em tela dividida e online).
//  • N jogadores (players[]), cada um com tanque, táticos, câmera e controle próprios.
//  • Online: o ANFITRIÃO simula tudo e envia snapshots + eventos; o CONVIDADO só aplica
//    o estado recebido (com suavização) e manda seus comandos (ver net.ts).
//  • O mundo é gerado com semente (seed) compartilhada → idêntico nas duas máquinas.
// =====================================================================================
import { GameStateAPI } from './GameStateAPI';
import { RenderMethods } from './render';
import { Ground, ROAD, roadDist, setRoad, TREE_FALL, TREE_LIE, TREE_FADE } from './ground';
import { World2 } from './world2';
import { ecoActive } from './eco';
import { camZoom } from './camzoom';
import { Train } from './train';
import { Tutorial } from './tutorial';
import { Radio, loadVoices, stopVoice, pauseVoice } from './radio';
import { TankRenderer, worldLenFor, TANKS, mountPoints } from './tank';
import { Sound } from './audio';
import { Input, PAD_ANY } from './input';

let W = 3200; // tamanho do mundo (cada missão pode ter o seu: "world" no JSON — as da campanha têm 6400)
let RNG = Math.random; // trocado por gerador com semente durante a geração do mundo
const rnd = (a, b) => a + RNG() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angDiff = (a, b) => ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
const angLerp = (a, b, t) => a + angDiff(a, b) * t;
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export const TAC_KEYS = ['KeyQ', 'KeyE', 'KeyR', 'KeyF', 'KeyC'];
// Caixas de equipamento no mapa: [tecla, quanto dá, máximo, nome]
const PICK = { missile: ['KeyR', 3, 8, 'MÍSSEIS'], mortar: ['KeyC', 3, 6, 'MORTEIROS'], mine: ['KeyF', 3, 6, 'MINAS'], smoke: ['KeyE', 3, 6, 'FUMAÇA'] };
const PICK_CAP = { KeyE: 6, KeyR: 8, KeyF: 6, KeyC: 6 };
const TAC_DEF = () => ({ KeyQ: { name: 'FOGUETES', n: 0, cd: 0, max: 2.5 }, KeyE: { name: 'FUMAÇA', n: 4, cd: 0, max: 8 }, KeyR: { name: 'MÍSSIL', n: 6, cd: 0, max: 4 }, KeyF: { name: 'MINA', n: 5, cd: 0, max: 3 }, KeyC: { name: 'MORTEIRO', n: 5, cd: 0, max: 6 } });
export const PCOL = ['#ffd84a', '#6fd3ff'];
export const VERSUS_FRAGS = 5;
const ZTYPES = ['walker', 'runner', 'brute', 'spitter'], ZSTAT = { walker: [40, 39, 14], runner: [25, 84, 12], brute: [180, 29, 22], spitter: [35, 36, 13] };
// Qualidade: o nível (q) corta partículas e sombras. A NITIDEZ não cai abaixo da tela:
//  • PC: resolução da tela (até 2× em telas de alta densidade); aliviando, nunca menos que 1:1
//  • Celular: 1,25× a 1,5× (telas de celular têm 2–3×; acima disso o custo sobe demais)
const QUALITY = { pc: [0.8, 0.9, 1], touch: [1.1, 1.3, 1.5], parts: [300, 550, 900] };
// Ajuste de "sensação" (mais ágil): velocidade, aceleração, curva e giro da torre
const FEEL = { speed: 1.12, accel: 1.3, turn: 1.22, turret: 2.0 };
const newTank = (x, y, a) => ({ x, y, a, ta: a, v: 0, turnVel: 0, turretVel: 0, hp: 100, shield: 100, recoil: 0, cannonCd: 0, mgFire: 20, mgCooling: 0, mgT: 0, tread: 0, tp: 0, hit: 0, eq: 14, pod: false });

export class Game {
  // cfg: { mode: 'solo'|'coop'|'versus'|'online', kinds: [k1, k2], role: 'local'|'host'|'client', net, seed, touch, names }
  constructor(canvas, assets, cfg) {
    if (!cfg || typeof cfg === 'string') cfg = { mode: 'solo', kinds: [cfg || 'merkava'] };
    this.cfg = cfg; this.mode = cfg.mode || 'solo'; this.role = cfg.role || 'local'; this.net = cfg.net || null; this.touch = !!cfg.touch;
    this.versus = this.mode === 'versus'; this.seed = cfg.seed ?? ((Math.random() * 1e9) | 0);
    // dados da missão (baixados antes de começar — ver missions.ts); o versus usa o mapa da 1
    this.mission = cfg.missionData; if (!this.mission) throw new Error('missão não carregada');
    this.theme = this.versus ? {} : this.mission.theme || {};
    W = this.mission.world || 3200; this.W = W;
    this.A = assets; this.ground = new Ground(assets, W);
    this.c = canvas; this.ctx = canvas.getContext('2d');
    this.input = new Input(canvas);
    this.input.onKey = (code) => { if (code === 'KeyP' || code === 'Escape') this.togglePause(); if (code === 'KeyM') GameStateAPI.emit('onMute', Sound.toggle()); };
    this.input.bind();
    const n = this.mode === 'solo' ? 1 : 2, kinds = cfg.kinds || ['merkava'];
    this.players = [];
    for (let i = 0; i < n; i++) {
      const kind = TANKS[kinds[i]] ? kinds[i] : 'merkava';
      this.players.push({ i, kind, stats: TANKS[kind], tankR: new TankRenderer(kind, 34, 50, (cfg.camos && cfg.camos[i]) || 'original'), mounts: mountPoints(kind), ctrl: 'none', pad: -1, name: (cfg.names && cfg.names[i]) || `J${i + 1}`, col: PCOL[i] });
    }
    const local = this.touch ? 'touch' : 'kbm';
    if (this.mode === 'solo') { Object.assign(this.players[0], { ctrl: local, pad: PAD_ANY }); this.locals = [0]; }
    else if (this.mode === 'online') {
      if (this.role === 'client') { Object.assign(this.players[1], { ctrl: local, pad: PAD_ANY }); this.locals = [1]; }
      else { Object.assign(this.players[0], { ctrl: local, pad: PAD_ANY }); this.players[1].ctrl = 'remote'; this.locals = [0]; }
    } else {
      Object.assign(this.players[0], { ctrl: this.touch ? 'touchL' : 'kb1', pad: 0 });
      Object.assign(this.players[1], { ctrl: this.touch ? 'touchR' : 'kb2', pad: 1 });
      // Aparelho escolhido na tela de entrada: { type: 'kbm' } (teclado e mouse) ou { type: 'pad', index }
      if (cfg.devices) cfg.devices.forEach((d, i) => { if (!d || !this.players[i]) return; Object.assign(this.players[i], d.type === 'kbm' ? { ctrl: 'kbm', pad: -1 } : { ctrl: 'none', pad: d.index }); });
      this.locals = [0, 1];
    }
    // Cooperativo local: os dois na MESMA tela (câmera entre eles). Tela dividida só no versus.
    this.shared = this.mode === 'coop';
    this.remoteCmd = null; this.remoteTac = []; this.tacQ = []; this.sendT = 0; this.evOut = []; this.snapN = 0;
    this.qMax = this.touch ? 1 : 2; this.q = (this.touch || this.locals.length > 1) ? 1 : 2; this.frameEMA = 16; this.perfT = 0;
    this.paused = false; this.over = false; this.raf = 0;
    this.onRs = () => this.resize(); addEventListener('resize', this.onRs);
    this.eco = ecoActive(); this.onEco = () => { this.eco = ecoActive(); this.resize(); }; addEventListener('eco', this.onEco); addEventListener('camzoom', this.onRs);
    // Pausa automática: ao sair do app/aba, atender ligação ou bloquear a tela
    this.onVis = () => {
      if (document.hidden) { if (this.mode === 'online') Sound.setPaused(true); else if (!this.paused && !this.over) this.togglePause(); }
      else if (this.mode === 'online') Sound.setPaused(false);
    };
    document.addEventListener('visibilitychange', this.onVis); addEventListener('pagehide', this.onVis);
    this.resize(); this.reset();
    if (this.net) this.wireNet();
    if (cfg.resume) this.applyResume(cfg.resume);
    this.hold = !!cfg.hold; this.terrain = 0; this.drawn = false;
    this.last = performance.now();
    const loop = (now) => {
      // modo economia: no máximo ~30 quadros por segundo (pula os quadros intermediários da tela)
      if (this.eco && now - this.last < 30) { this.raf = requestAnimationFrame(loop); return; }
      // tela de carregamento: o jogo fica parado preparando o terreno em volta do início
      if (this.hold) { this.holdWork(); this.last = now; this.raf = requestAnimationFrame(loop); return; }
      // o 1º quadro pode vir com tempo negativo: o passo de tempo nunca é menor que zero
      const raw = now - this.last, dt = Math.max(0, Math.min(0.05, raw / 1000)); this.last = now;
      const w0 = performance.now();
      if (!this.over && (!this.paused || this.mode === 'online')) this.update(dt);
      this.render(); this.input.endFrame();
      this.perf(raw, performance.now() - w0);
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  destroy() { (this.netOffs || []).forEach((f) => f()); stopVoice(); Sound.setAmbience(null); Sound.rainStop(); Sound.musicStop(true); document.removeEventListener('visibilitychange', this.onVis); removeEventListener('pagehide', this.onVis); cancelAnimationFrame(this.raf); this.input.unbind(); removeEventListener('resize', this.onRs); removeEventListener('eco', this.onEco); removeEventListener('camzoom', this.onRs); }

  // Qualidade adaptativa: baixa resolução/partículas se o aparelho não sustenta ~45 fps.
  // Mede o TRABALHO de cada quadro (atualizar + desenhar), não o intervalo entre quadros — assim
  // funciona igual em telas de 60, 120 ou 144 Hz. Se precisar baixar a qualidade, baixa e não sobe
  // mais nesta partida (antes ela subia e descia sem parar, e cada troca causava um engasgo).
  perf(ms, work = ms) {
    if (ms > 250 || this.paused) return;
    this.frameEMA += (ms - this.frameEMA) * 0.05; this.workEMA = (this.workEMA ?? work) + (work - (this.workEMA ?? work)) * 0.05; this.perfT += ms / 1000;
    if (this.perfT < 3) return; this.perfT = 0;
    if ((this.workEMA > 13 || this.frameEMA > (this.eco ? 45 : 28)) && this.q > 0) { this.q--; this.noUp = true; this.resize(); }
    else if (!this.noUp && this.workEMA < 5 && this.frameEMA < (this.eco ? 38 : 20) && this.q < this.qMax) { this.q++; this.resize(); }
  }
  resize() {
    const dev = Math.min(2, devicePixelRatio || 1);
    this.dpr = this.touch ? Math.min(dev, QUALITY.touch[this.q]) : Math.min(dev, Math.max(1, dev * QUALITY.pc[this.q]));
    this.partCap = QUALITY.parts[this.q]; this._vig = null;
    // economia: imagem mais leve no celular (1x) e menos fumaça/faíscas
    if (this.eco) { this.dpr = this.touch ? Math.min(dev, 1) : Math.min(this.dpr, 1.25); this.partCap = Math.min(this.partCap, 220); }
    // celular: câmera mais afastada — o jogo enxerga uma área maior e tudo (mapa, tanque e textos) fica menor
    const Z = this.zoom = camZoom(this.touch); this.input.zoom = Z; this.dpr *= Z;
    this.fullW = innerWidth / Z; this.fullH = innerHeight / Z; this.vw = this.fullW; this.vh = this.fullH; this.vx = 0; this.vy = 0;
    this.c.width = Math.round(innerWidth * this.dpr / Z); this.c.height = Math.round(innerHeight * this.dpr / Z); this.c.style.width = innerWidth + 'px'; this.c.style.height = innerHeight + 'px';
  }
  togglePause() { if (this.over) return; this.paused = !this.paused; pauseVoice(this.paused); if (this.mode !== 'online') Sound.setPaused(this.paused); GameStateAPI.emit('onPause', this.paused); }

  // Viewports: 1 jogador = tela cheia; 2 locais = tela dividida (lado a lado em paisagem, empilhada em retrato)
  getViews() {
    const L = this.locals, W0 = this.fullW, H0 = this.fullH;
    if (L.length === 1 || this.shared) return [{ p: this.players[L[0]], x: 0, y: 0, w: W0, h: H0 }];
    const [a, b] = L.map((i) => this.players[i]);
    if (W0 >= H0) { const w = Math.floor(W0 / 2); return [{ p: a, x: 0, y: 0, w: w - 2, h: H0 }, { p: b, x: w + 2, y: 0, w: W0 - w - 2, h: H0 }]; }
    const h = Math.floor(H0 / 2); return [{ p: a, x: 0, y: 0, w: W0, h: h - 2 }, { p: b, x: 0, y: h + 2, w: W0, h: H0 - h - 2 }];
  }
  // Define o "jogador corrente" (aliases usados por render.ts e pelas armas)
  setCur(p) { this.cur = p; this.tank = p.t; this.tac = p.tac; this.stats = p.stats; this.mounts = p.mounts; this.tankR = p.tankR; this.toast = p.toast; this._cam = p.cam; }

  reset() {
    RNG = mulberry32(this.seed);
    this.t = 0; this.score = 0; this.kills = 0; this.shake = 0; this.result = null; this.winner = -1; this.zid = 1;
    this.bullets = []; this.shells = []; this.parts = []; this.smokes = []; this.mines = []; this.mortars = []; this.missiles = []; this.enemyShots = [];
    this.zombies = []; this.corpses = []; this.allies = []; this.props = []; this.nests = []; this.decor = []; this.rocks = [];
    this.rockets = []; this.grenades = []; this.pickups = []; this.fallingTrees = [];
    const M = this.mission; setRoad(M.road);
    const starts = this.versus ? [[W * 0.66, W * 0.66, -Math.PI * 0.75], [W * 0.34, W * 0.34, Math.PI * 0.25]] : M.start;
    this.starts = starts;
    for (const p of this.players) {
      const [x, y, a] = starts[p.i]; p.t = newTank(x, y, a); p.tac = TAC_DEF();
      // equipamentos são coletados no mapa (treino e versus começam com o arsenal)
      if (!this.versus && M.type !== 'tutorial') for (const k of TAC_KEYS) p.tac[k].n = 0;
      p.salvo = null; p.alive = true; p.respawnT = 0; p.frags = 0; p.toast = null; p.gone = false;
      p.cam = this.shared && p.i > 0 ? this.players[0].cam : { x: x - y, y: (x + y) / 2 }; p.aimW = { x: x + Math.cos(a) * 300, y: y + Math.sin(a) * 300 }; p.aimRel = 0; p.aimDist = 420; p.mmv = undefined; p.msx = undefined; p.msy = undefined; p.lock = null; p.lockT = 0; p.aimAng = a; p.manualT = 0; p.atT = 0; p.target = null; p.tgt = null;
    }
    const MV = this.versus ? { type: 'versus' } : M; // no versus: só o mapa, sem objetivos
    this.convoy = []; this.base = null; this.defs = []; this.quartel = null; this.trainLoco = null;
    if (!this.versus) {
      M.nests.forEach(([x, y, big]) => { const hp = M.nestHp * (big ? 4 : 1); this.nests.push({ x, y, hp, max: hp, spawn: 0, r: big ? 80 : 50, big: !!big }); });
      this.setupMission(M, rnd);
    }
    this.extract = MV.extract ? { x: MV.extract[0], y: MV.extract[1] } : { x: -9000, y: -9000 };
    this.extractLabel = MV.type === 'comboio' ? 'BASE' : MV.type === 'trem' ? 'QUARTEL' : 'EXTRAÇÃO';
    const TH = this.theme, structs = this.versus ? [] : this.setupStructures(M);
    this.ground.setup(this.nests, this.extract, TH, this.versus ? [] : this.structBlobs(M)); this._fr = 0;
    this.structLights = TH.night ? [...(M.outpost ? [{ x: M.outpost[0], y: M.outpost[1], r: 260 }] : []), ...(this.base ? [{ x: this.base.x, y: this.base.y, r: 300 }] : []), ...(M.houses || []).map(([x, y]) => ({ x, y, r: 120 }))] : [];
    // ---- cenário (determinístico pela semente)
    const squad = MV.type === 'resgate' && M.squad ? { x: M.squad[0], y: M.squad[1] } : null;
    const blocked = (x, y, m = 0) => this.nests.some((n) => dist(n, { x, y }) < (n.big ? 240 : 180) + m) || dist(this.extract, { x, y }) < 240 || starts.some(([sx, sy]) => dist({ x: sx, y: sy }, { x, y }) < 160) || (squad && dist(squad, { x, y }) < 150) || (!this.versus && this.nearStruct(x, y, M));
    for (let i = 0; i < M.trees * 2.4 && this.props.length < M.trees; i++) { const x = rnd(0, W), y = rnd(0, W); if (roadDist(x, y) < 125 || blocked(x, y)) continue; this.props.push({ type: 'tree', v: (RNG() * 4) | 0, x, y, r: 22, s: rnd(0.75, 1.2), state: 'standing', fallT: 0, fallWorldAngle: 0, thp: 0 }); }
    for (let i = 0; i < (TH.ground === 'sand' ? 260 : 900); i++) { const x = rnd(-700, W + 700), y = rnd(-700, W + 700); if (x > -40 && x < W + 40 && y > -40 && y < W + 40) continue; this.decor.push({ v: (RNG() * 4) | 0, x, y, s: rnd(0.8, 1.3), decor: true }); }
    const DEF = { sand: { i: 0, r: 30, hp: 45, crush: true }, barrel: { i: 1, r: 16, hp: 30, crush: true }, crate: { i: 2, r: 26, hp: 40, crush: true }, barrier: { i: 3, r: 28, hp: 170 }, hog: { i: 4, r: 24, hp: 130 } };
    const addProp = (type, x, y) => { if (x < 60 || y < 60 || x > W - 60 || y > W - 60) return; this.props.push({ type, ...DEF[type], x, y, s: 1, flip: RNG() < 0.5 }); };
    for (let i = 0; i < M.props; i++) { const rp = ROAD[(RNG() * ROAD.length) | 0]; const side = RNG() < 0.5 ? -1 : 1, off = side * rnd(140, 240), a = rnd(0, 6.28); const x = rp.x + off * 0.7, y = rp.y - off * 0.7; if (blocked(x, y, -60)) continue; const types = ['sand', 'sand', 'barrel', 'barrel', 'crate', 'barrier', 'hog']; const n = 1 + ((RNG() * 3) | 0); for (let k = 0; k < n; k++) addProp(types[(RNG() * types.length) | 0], x + Math.cos(a + k * 2) * rnd(20, 60), y + Math.sin(a + k * 2) * rnd(20, 60)); }
    this.props.push(...structs);
    this.nests.forEach((n, ni) => { for (let k = 0; k < 8; k++) { const a = k * 0.8 + ni, d = 200 + rnd(-10, 25); addProp(k % 3 === 0 ? 'barrel' : k % 3 === 1 ? 'sand' : 'hog', n.x + Math.cos(a) * d, n.y + Math.sin(a) * d); } });
    // caixas da missão: o 1º lança-foguetes fica; os demais viram míssil/morteiro (agora começa-se sem arsenal)
    let nRk = 0; const PK = (M.pickups || []).map(([x, y, ty]) => [x, y, ty === 'rocket' && nRk++ > 0 ? (nRk % 2 ? 'missile' : 'mortar') : ty]);
    if (!this.versus && M.type !== 'tutorial' && M.autoPickups !== false) {
      // a cada ~650 unidades da estrada, uma caixa de um lado: míssil, morteiro, mina, fumaça, suprimentos (rodízio)
      const kinds = ['missile', 'mine', 'smoke', 'mortar', 'supply', 'missile', 'rocket', 'mortar', 'mine', 'supply'];
      let acc = 0, k = 0;
      for (let i = 1; i < ROAD.length; i++) {
        acc += Math.hypot(ROAD[i].x - ROAD[i - 1].x, ROAD[i].y - ROAD[i - 1].y); if (acc < 480) continue; acc = 0;
        const q = ROAD[i], pr = ROAD[i - 1], dx = q.x - pr.x, dy = q.y - pr.y, l = Math.hypot(dx, dy) || 1, side = RNG() < 0.5 ? -1 : 1, off = rnd(150, 240) * side;
        const x = q.x - dy / l * off, y = q.y + dx / l * off; if (x < 80 || y < 80 || x > W - 80 || y > W - 80 || blocked(x, y, -40)) continue;
        if (PK.some(([px, py]) => Math.hypot(px - x, py - y) < 260)) continue;
        PK.push([x, y, kinds[k++ % kinds.length]]);
      }
    }
    PK.forEach(([x, y, type], id) => this.pickups.push({ id, x, y, type, t: rnd(0, 6), off: 0 }));
    this.pickupList = this.pickups.slice();
    this.props = this.props.filter((p) => p.struct || this.pickups.every((k) => dist(k, p) > (p.type === 'tree' ? 80 : 95)));
    this.props.forEach((p, id) => { p.id = id; }); this.propList = this.props.slice();
    // Grade espacial dos objetos estáticos: o render só percorre as células visíveis na tela
    this.sgrid = new Map();
    for (const o of [...this.decor, ...this.props]) { const k = this.cellKey(o.x, o.y); let l = this.sgrid.get(k); if (!l) this.sgrid.set(k, (l = [])); l.push(o); }
    this.treeGrid = new Map();
    for (const p of this.props) if (p.type === 'tree') { p.thp = 80 + 40 * p.s; const k = Math.floor(p.x / 200) * 1000 + Math.floor(p.y / 200); if (!this.treeGrid.has(k)) this.treeGrid.set(k, []); this.treeGrid.get(k).push(p); }
    for (let i = 0; i < (TH.rocks || 110); i++) this.rocks.push({ x: rnd(0, W), y: rnd(0, W), s: rnd(0.5, 1.5), v: (RNG() * 3) | 0 });
    RNG = Math.random; // jogabilidade volta a usar aleatório comum
    if (!this.versus) this.setupSiege(M);
    this.flashL = 0; this.boltT = undefined; this._rain = null;
    if (TH.rain) Sound.rainStart(); else Sound.rainStop();
    this.rQ = []; this.rSaid = new Set(); this.radioMsg = null; this.rLow = -99; this.rHorde = -99; this.rWait = -99; loadVoices();
    if (!this.versus && M.type !== 'tutorial') this.say('start_' + M.id, 1.4);
    Sound.setAmbience(this.versus ? null : TH.night ? 'night' : TH.ground === 'sand' ? 'desert' : null);
    Sound.musicStart({ bpm: this.versus ? 112 : TH.night ? 84 : M.type === 'tutorial' ? 96 : M.id === 'ninhomae' ? 118 : 104, dark: !!TH.night });
    this.waveT = this.versus ? 20 : M.type === 'defesa' ? 6 : 9; this.wave = 0; this.progress = 0; this.fragGoal = VERSUS_FRAGS;
    this.phase = this.versus ? `VERSUS · primeiro a ${VERSUS_FRAGS} abates` : '';
    if (!this.versus) this.objectives(this.nests.length, 0);
    this.paused = false; this.over = false; Sound.setEngineActive(true); Sound.setPaused(false);
    this.setCur(this.players[this.locals[0]]);
  }

  // ---------------------------------------------------------------- utilidades
  cellKey(x, y) { return (Math.floor((x + 1024) / 256) * 100) + Math.floor((y + 1024) / 256); }
  // Células da grade que intersectam a tela (com margem para árvores altas abaixo da borda)
  visibleCells() {
    const c = [this.unIso(-120, -90), this.unIso(this.vw + 120, -90), this.unIso(-120, this.vh + 260), this.unIso(this.vw + 120, this.vh + 260)];
    const x0 = Math.min(...c.map((p) => p.x)), x1 = Math.max(...c.map((p) => p.x)), y0 = Math.min(...c.map((p) => p.y)), y1 = Math.max(...c.map((p) => p.y));
    const out = [], i0 = Math.floor((x0 + 1024) / 256), i1 = Math.floor((x1 + 1024) / 256), j0 = Math.floor((y0 + 1024) / 256), j1 = Math.floor((y1 + 1024) / 256);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const l = this.sgrid.get(i * 100 + j); if (l) out.push(l); }
    return out;
  }
  iso(x, y, z = 0) { return { x: (x - y) - this.cam.x + this.vw / 2, y: (x + y) / 2 - z - this.cam.y + this.vh / 2 }; }
  unIso(sx, sy) { const X = sx - this.vw / 2 + this.cam.x, Y = (sy - this.vh / 2 + this.cam.y) * 2; return { x: (Y + X) / 2, y: (Y - X) / 2 }; }
  get cam() { return this._cam || this.players[0].cam; }
  // Volume/realce por distância ao(s) jogador(es) desta tela
  ear(x, y, range = 1100) { let m = 1e9; for (const i of this.locals) { const t = this.players[i].t; m = Math.min(m, Math.hypot(t.x - x, t.y - y)); } return clamp(1 - m / range, 0.06, 1); }
  e(ev) { if (this.role === 'host') this.evOut.push(ev); }
  alivePlayers() { return this.players.filter((p) => p.alive && !p.gone); }
  nearestPlayer(o, maxD = 1e9) { let best = null, bd = maxD; for (const p of this.players) if (p.alive && !p.gone) { const d = dist(o, p.t); if (d < bd) { bd = d; best = p; } } return best; }
  mountPos(lx, ly) {
    const t = this.tank, k = 0.85, o = this.mounts.tOff * k, c = Math.cos(t.ta), s = Math.sin(t.ta);
    return { x: t.x + Math.cos(t.a) * o + (lx * c - ly * s) * k, y: t.y + Math.sin(t.a) * o + (lx * s + ly * c) * k };
  }
  launchFx(p, z, a, n = 4) {
    this.parts.push({ x: p.x, y: p.y, z, vx: 0, vy: 0, vz: 0, life: 0.09, max: 0.09, k: 'flash', R: 30 });
    for (let i = 0; i < n; i++) this.parts.push({ x: p.x, y: p.y, z, vx: -Math.cos(a) * rnd(20, 70) + rnd(-20, 20), vy: -Math.sin(a) * rnd(20, 70) + rnd(-20, 20), vz: rnd(10, 40), life: 1.3, max: 1.3, k: 'smoke', s: rnd(9, 15) });
  }
  setToast(p, text, col = '#ffe9a0', t = 3) { p.toast = { text, t, col }; if (this.cur === p) this.toast = p.toast; this.e({ k: 'toast', p: p.i, text, col, t }); }

  // ---------------------------------------------------------------- comandos → intenção
  // Converte o comando do controle em acelerador/curva e ponto de mira no mundo.
  applyCmd(p, c, dt) {
    const t = p.t; let fw = c.fw, tr = c.tr; p.stickMode = false;
    if (c.stick) { // modo direção (analógico/joystick virtual): o tanque vira e anda para onde o stick aponta na tela
      const u = c.stick.x, v = c.stick.y, m = Math.min(1, Math.hypot(u, v));
      const want = Math.atan2((2 * v - u) / 2, (2 * v + u) / 2), d = angDiff(t.a, want);
      tr = clamp(d * 2.4, -1, 1); fw = m * Math.max(0.14, Math.cos(d)); if (Math.abs(d) > 1.6) fw = 0.12 * m; p.stickMode = true;
    }
    p.fw = fw; p.tr = tr;
    const ahead = (ang, d = 420) => ({ x: t.x + Math.cos(ang) * d, y: t.y + Math.sin(ang) * d });
    // PC/controle: a torre só gira quando o jogador mira (mouse mexendo ou analógico direito).
    // Celular: mira automática no alvo mais próximo (como antes).
    if (c.aimMode === 'screen') {
      if (Math.hypot(c.sx - (p.msx ?? c.sx), c.sy - (p.msy ?? c.sy)) > 3 || p.msx === undefined) { // o mouse se mexeu de verdade: nova direção
        p.msx = c.sx; p.msy = c.sy; if (p.mmv === undefined) { p.mmv = 1; p.aimW = ahead(p.aimAng || t.a, p.aimDist || 420); return; }
        const v = this.getViews().find((vv) => vv.p === p) || { w: this.fullW, h: this.fullH }; const ow = this.vw, oh = this.vh, oc = this._cam; this.vw = v.w; this.vh = v.h; this._cam = p.cam; const W = this.unIso(c.sx, c.sy); this.vw = ow; this.vh = oh; this._cam = oc;
        p.aimAng = Math.atan2(W.y - t.y, W.x - t.x); p.aimDist = clamp(Math.hypot(W.x - t.x, W.y - t.y), 140, 900);
      }
      p.aimW = ahead(p.aimAng, p.aimDist || 420); p.aimRel = angDiff(t.a, p.aimAng); p.manualT = 0;
    }
    else if (c.aimMode === 'world') { p.aimW = { x: c.wx, y: c.wy }; }
    else if (c.aimMode === 'hold') { p.aimW = ahead(p.aimAng, p.aimDist || 420); }
    else if (c.aimMode === 'dir') { const ang = Math.atan2((2 * c.dy - c.dx) / 2, (2 * c.dy + c.dx) / 2); p.aimAng = ang; p.aimRel = angDiff(t.a, ang); p.aimW = ahead(ang); p.manualT = 1.2; }
    else if (c.aimMode === 'rot') { p.aimAng = (p.manualT > 0 ? p.aimAng : t.ta) + c.rot * p.stats.traverse * 1.2 * dt; p.aimW = ahead(p.aimAng); p.manualT = 2.5; }
    else if (p.ctrl === 'none' || p.ctrl === 'kbm') { // controle solto: a torre fica parada em relação ao casco
      p.aimAng = t.a + (p.aimRel || 0); p.aimW = ahead(p.aimAng, p.aimDist || 420);
    }
    else { // celular/teclado sem mouse: mira automática no alvo mais próximo (zumbi, ninho ou tanque rival)
      if (p.manualT > 0) { p.manualT -= dt; p.aimW = ahead(p.aimAng); }
      else {
        p.atT -= dt; if (p.atT <= 0) { p.atT = 0.2; p.target = this.autoTarget(p); }
        const g = p.target; if (g && (g.hp === undefined || g.hp > 0) && !(g.t && !g.alive)) { const o = g.t || g; p.aimW = { x: o.x, y: o.y }; } else p.aimW = ahead(t.a);
      }
    }
  }
  autoTarget(p) {
    const t = p.t; let best = null, bd = 650;
    if (this.versus) for (const q of this.players) if (q !== p && q.alive) { const d = dist(q.t, t); if (d < 780) return q; }
    for (const z of this.zombies) { if (z.hp <= 0) continue; const d = dist(z, t); if (d < bd) { bd = d; best = z; } }
    for (const n of this.nests) { if (n.hp <= 0) continue; const d = dist(n, t) - 40; if (d < bd) { bd = d; best = n; } }
    return best;
  }

  // ---------------------------------------------------------------- táticos
  useTactical(code) {
    if (this.over) return; const p = this.cur, s = this.tac[code]; if (!p.alive || !s || s.n <= 0 || s.cd > 0) return;
    s.n--; s.cd = s.max; const t = this.tank, L = p.lock && (p.lock.t || p.lock), m = L ? { x: L.x, y: L.y } : p.aimW; // teleguiados vão no alvo travado
    ({ KeyQ: () => {}, KeyE: () => Sound.smoke(), KeyR: () => Sound.missile(), KeyF: () => Sound.mine(), KeyC: () => Sound.mortar() })[code]();
    this.e({ k: 'l', p: p.i, w: code });
    if (code === 'KeyQ') p.salvo = { left: 6, t: 0, tx: m.x, ty: m.y };
    if (code === 'KeyE') for (let i = 0; i < 6; i++) {
      const sd = i % 2 ? 1 : -1, mp = this.mountPos(this.mounts.smoke[0], this.mounts.smoke[1] * sd), a = t.ta + (i - 2.5) * 0.5;
      this.grenades.push({ sx: mp.x, sy: mp.y, x: t.x + Math.cos(a) * 110, y: t.y + Math.sin(a) * 110, t: -i * 0.05, T: 0.5 });
      if (i < 2) this.launchFx(mp, 48, t.ta, 3);
    }
    if (code === 'KeyR') { const mp = this.mountPos(...this.mounts.missile); this.missiles.push({ x: mp.x, y: mp.y, a: t.ta, v: 240, tx: m.x, ty: m.y, life: 4, o: p.i, tgt: p.lock || null }); this.launchFx(mp, 40, t.ta, 6); }
    if (code === 'KeyF') this.mines.push({ x: t.x - Math.cos(t.a) * 60, y: t.y - Math.sin(t.a) * 60, arm: 1, o: p.i });
    if (code === 'KeyC') { const d = Math.min(900, Math.hypot(m.x - t.x, m.y - t.y)), a = Math.atan2(m.y - t.y, m.x - t.x), mp = this.mountPos(...this.mounts.mortar); this.mortars.push({ sx: mp.x, sy: mp.y, x: t.x + Math.cos(a) * d, y: t.y + Math.sin(a) * d, t: 0, T: 1.8, o: p.i }); this.parts.push({ x: mp.x, y: mp.y, z: 62, vx: 0, vy: 0, vz: 0, life: 0.1, max: 0.1, k: 'flash', R: 34 }); for (let i = 0; i < 6; i++) this.parts.push({ x: mp.x, y: mp.y, z: 60, vx: rnd(-15, 15), vy: rnd(-15, 15), vz: rnd(40, 90), life: 1.4, max: 1.4, k: 'smoke', s: rnd(9, 14) }); }
  }

  // Botão "★ ESPECIAL" (toque): usa o melhor tático disponível no momento
  autoTac(p) {
    const t = p.t, near = p.target && (p.target.t || p.target), dn = near ? dist(near, t) : 9999;
    const order = dn < 420 ? ['KeyQ', 'KeyR', 'KeyC', 'KeyF', 'KeyE'] : ['KeyR', 'KeyQ', 'KeyC', 'KeyE', 'KeyF'];
    if (t.hp < 35) order.unshift('KeyE');
    return order.find((k) => p.tac[k].n > 0 && p.tac[k].cd <= 0) || 'KeyQ';
  }
  // ---------------------------------------------------------------- árvores
  treesNear(x, y, r, fn) {
    const C = 200;
    for (let i = Math.floor((x - r) / C); i <= Math.floor((x + r) / C); i++) for (let j = Math.floor((y - r) / C); j <= Math.floor((y + r) / C); j++) {
      const L = this.treeGrid.get(i * 1000 + j); if (L) for (const p of L) if (p.state === 'standing' && Math.hypot(p.x - x, p.y - y) < r) fn(p);
    }
  }
  treeHit(x, y, r) { let hit = false; this.treesNear(x, y, r, () => { hit = true; }); return hit; }
  fellTree(p, wa) {
    if (p.state !== 'standing') return;
    p.state = 'falling'; p.fallT = 0; p.lieT = 0; p.fallWorldAngle = wa; p.r = 0;
    this.fallingTrees.push(p); this.e({ k: 't', id: p.id, a: Math.round(wa * 100) / 100 });
    Sound.treeCrack(this.ear(p.x, p.y));
    for (let i = 0; i < 10; i++) { const a = rnd(0, 6.28), v = rnd(15, 70); this.parts.push({ x: p.x, y: p.y, z: rnd(40, 110) * p.s, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vz: rnd(10, 50), life: rnd(1, 1.8), max: 1.8, k: 'leaf', s: rnd(3, 6), rot: rnd(0, 6.28), rv: rnd(-4, 4), id: i }); }
  }
  updateFallingTrees(dt) {
    if (!this.fallingTrees.length) return;
    let gone = false;
    for (const p of this.fallingTrees) {
      if (p.state === 'falling') {
        p.fallT += dt;
        if (p.fallT >= TREE_FALL) {
          p.fallT = TREE_FALL; p.state = 'fallen'; p.lieT = 0;
          const L = 150 * p.s, vol = this.ear(p.x, p.y); Sound.treeThud(vol); if (vol > 0.6) this.shake = Math.max(this.shake, 3);
          for (let i = 0; i < 9; i++) { const f = 0.35 + i / 12, px = p.x + Math.cos(p.fallWorldAngle) * L * f, py = p.y + Math.sin(p.fallWorldAngle) * L * f; this.parts.push({ x: px, y: py, z: 2, vx: rnd(-20, 20), vy: rnd(-20, 20), vz: 10, life: 1.2, max: 1.2, k: 'dust', s: rnd(14, 22) }); if (i % 2) this.parts.push({ x: px, y: py, z: 8, vx: rnd(-40, 40), vy: rnd(-40, 40), vz: rnd(30, 70), life: 1.2, max: 1.2, k: 'leaf', s: rnd(3, 6), rot: 0, rv: rnd(-5, 5), id: i }); }
        }
      } else if (p.state === 'fallen') { p.lieT += dt; if (p.lieT > TREE_LIE + TREE_FADE) { p.state = 'gone'; gone = true; this.ground.stump(p.x, p.y, p.s); } }
    }
    if (gone) { this.fallingTrees = this.fallingTrees.filter((p) => p.state !== 'gone'); this.props = this.props.filter((p) => p.state !== 'gone'); }
  }

  // ---------------------------------------------------------------- explosões e dano
  fxExplode(x, y, R, big) {
    const ear = this.ear(x, y, 1500);
    Sound.explosion(R / 120, ear);
    this.shake = Math.max(this.shake, (big ? 14 : 6) * Math.min(1, ear * 1.6));
    const np = this.q === 0 ? 0.5 : 1;
    for (let i = 0; i < (big ? 40 : 18) * np; i++) { const a = rnd(0, 6.28), s = rnd(40, 260) * (R / 90); this.parts.push({ x, y, z: rnd(0, 10), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rnd(50, 250), life: rnd(0.4, 1), max: 1, k: Math.random() < 0.6 ? 'fire' : 'debris' }); }
    for (let i = 0; i < 10 * np; i++) this.parts.push({ x: x + rnd(-R / 3, R / 3), y: y + rnd(-R / 3, R / 3), z: 10, vx: rnd(-20, 20), vy: rnd(-20, 20), vz: rnd(20, 60), life: rnd(1.2, 2.2), max: 2.2, k: 'smoke', s: rnd(14, 30) });
    this.parts.push({ x, y, z: 0, vx: 0, vy: 0, vz: 0, life: 0.45, max: 0.45, k: 'wave', R });
    this.ground.crater(x, y, R * 0.42); this.parts.push({ x, y, z: 0, vx: 0, vy: 0, vz: 0, life: 0.45, max: 0.45, k: 'glow', R });
    if (big) this.parts.push({ x, y, z: 20, vx: 0, vy: 0, vz: 0, life: 0.14, max: 0.14, k: 'flash', R });
  }
  explode(x, y, R, dmg, big = true, owner = -1) {
    this.treesNear(x, y, R * 0.85, (p) => this.fellTree(p, Math.atan2(p.y - y, p.x - x)));
    this.fxExplode(x, y, R, big); this.e({ k: 'x', x: Math.round(x), y: Math.round(y), R, b: big ? 1 : 0 });
    for (const z of this.zombies) { const d = dist(z, { x, y }); if (d < R) { z.hp -= dmg * (1 - d / R * 0.6); z.kx += (z.x - x) / (d + 1) * 200; z.ky += (z.y - y) / (d + 1) * 200; } }
    for (const n of this.nests) if (n.hp > 0 && dist(n, { x, y }) < R + n.r) this.hitNest(n, dmg);
    for (const p of this.props) if (p.hp !== undefined && p.hp > 0 && dist(p, { x, y }) < R + p.r) { p.hp -= dmg; if (p.hp <= 0) { if (p.type !== 'fence') this.ground.crater(p.x, p.y, 16); this.e({ k: 'p', id: p.id }); if (p.type === 'barrel') setTimeout(() => !this.over && this.explode(p.x, p.y, 110, 80), 80); } }
    if (this.versus && dmg > 0) for (const q of this.players) if (q.alive && q.i !== owner) { const d = dist(q.t, { x, y }); if (d < R + 20) this.damageTank(q, dmg * 0.42 * (1 - d / (R + 20) * 0.6), owner); }
  }
  hitNest(n, d) { n.hit = 0.12; n.hp -= d; if (n.hp <= 0) { n.hp = 0; this.nestRadio(); this.addScore(1000); this.explode(n.x, n.y, 150, 60); } }
  addScore(v) { this.score += v; GameStateAPI.emit('onScoreUpdate', { score: this.score, kills: this.kills }); }
  damageTank(p, d, src = -1) {
    const t = p.t; if (!p.alive || this.over || p.gone) return;
    d *= p.stats.armor; if (t.shield > 0) { const s = Math.min(t.shield, d * 0.7); t.shield -= s; d -= s; }
    t.hp -= d; if (this.mission.type === 'tutorial' && t.hp < 25) t.hp = 25; t.hit = 0.25;
    if (t.hp < 30 && t.hp > 0 && this.t - this.rLow > 35) { this.rLow = this.t; this.say('blindagem', 0, false); } this.e({ k: 'h', p: p.i });
    if (this.locals.includes(p.i)) { this.shake = Math.max(this.shake, 4); Sound.hit(); }
    if (t.hp <= 0) this.killTank(p, src);
  }
  killTank(p, src) {
    p.alive = false; p.t.hp = 0; p.t.v = 0; p.salvo = null;
    this.explode(p.t.x, p.t.y, 120, 0, true, p.i);
    if (this.mode === 'solo') return this.finish('defeat');
    if (this.versus) {
      p.respawnT = 3;
      if (src >= 0 && src !== p.i) { const k = this.players[src]; k.frags++; this.setToast(k, `ABATEU ${p.name}! (${k.frags}/${VERSUS_FRAGS})`, k.col); this.setToast(p, `ABATIDO POR ${k.name} · renascendo…`, '#ff8a7a'); if (k.frags >= VERSUS_FRAGS) { this.winner = k.i; this.finish('victory'); } }
      else this.setToast(p, 'TANQUE DESTRUÍDO · renascendo…', '#ff8a7a');
      return;
    }
    const other = this.players.find((q) => q !== p && q.alive && !q.gone);
    if (!other) return this.finish('defeat');
    p.respawnT = 8; this.setToast(p, 'TANQUE DESTRUÍDO! Reforço chegando em 8 s', '#ff8a7a'); this.setToast(other, `${p.name} foi abatido — proteja a área!`, '#ffcf80');
  }
  respawn(p) {
    let x, y, a;
    if (this.versus) { [x, y, a] = this.starts[p.i]; }
    else { const o = this.players.find((q) => q !== p && q.alive) || this.players[0]; a = o.t.a; x = clamp(o.t.x - Math.cos(a) * 140 + Math.sin(a) * 60, 60, W - 60); y = clamp(o.t.y - Math.sin(a) * 140 - Math.cos(a) * 60, 60, W - 60); }
    const keep = p.t; p.t = newTank(x, y, a); p.t.pod = keep.pod; p.alive = true; p.respawnT = 0;
    if (!this.versus) { p.t.hp = 70; p.t.shield = 60; }
    if (!this.shared) p.cam = { x: x - y, y: (x + y) / 2 };
    this.setToast(p, 'DE VOLTA À AÇÃO!', '#9be85a', 2);
  }
  finish(res) {
    if (this.over) return;
    this.over = true; this.result = res; Sound.setEngineActive(false);
    const localWin = this.versus ? this.locals.includes(this.winner) || this.locals.length > 1 : res === 'victory';
    localWin ? Sound.victory() : Sound.defeat(); Sound.setAmbience(null);
    if (res === 'victory' && !this.versus && this.mission.type !== 'tutorial' && this.role !== 'client') { this.radioShow('vitoria'); this.e({ k: 'rd', key: 'vitoria' }); }
    this.e({ k: 'over', res, w: this.winner }); this.flushNet();
    const me = this.players[this.locals[0]];
    const tankName = this.locals.length > 1 ? this.players.map((p) => p.stats.name).join(' + ') : me.stats.name;
    Sound.rainStop(); Sound.musicStop();
    const RI = this.versus ? null : this.rescuedInfo(), SI = res === 'victory' ? this.starInfo() : null;
    const payload = GameStateAPI.buildPayload({ score: this.score, time: this.t, kills: this.kills, rescued: RI ? RI.rescued : 0, result: res, tank: tankName, mission: this.versus ? 'Versus' : this.mission.name });
    if (!this.versus) GameStateAPI.submit(payload).catch(() => {});
    GameStateAPI.emit(res === 'victory' ? 'onMissionComplete' : 'onPlayerDeath', { ...payload, ...(RI || {}), stars: SI ? SI.stars : 0, starCrit: SI ? SI.crit : null, tutorial: this.mission.type === 'tutorial', missionId: this.versus ? null : this.mission.id, mode: this.mode, winner: this.winner, frags: this.players.map((p) => p.frags), names: this.players.map((p) => p.name) });
  }
  inSmoke(o) { return this.smokes.some((s) => dist(s, o) < s.r); }
  spawnZombie(x, y) {
    const r = Math.random(); const type = r < 0.15 + this.wave * 0.02 ? 'brute' : r < 0.45 ? 'runner' : r < 0.55 ? 'spitter' : 'walker';
    const st = ZSTAT[type];
    this.zombies.push({ id: this.zid++, x, y, type, v: ZTYPES.indexOf(type), hp: st[0], max: st[0], sp: st[1] * rnd(0.85, 1.15), r: st[2], kx: 0, ky: 0, a: 0, walk: rnd(0, 6), atk: 0, flash: 0 });
  }

  // =================================================================== LOOP (anfitrião/local)
  update(dt) {
    if (this.role === 'client') return this.clientUpdate(dt);
    this.t += dt; this.input.frame();
    for (const p of this.players) {
      if (p.gone) continue;
      let c = this.input.cmd(p.ctrl, p.pad, p.ctrl === 'remote' ? this.remoteCmd : null);
      if (p.ctrl === 'remote') { c = { ...c, tac: this.remoteTac.splice(0) }; }
      if (c.pause) this.togglePause();
      this.setCur(p);
      if (p.alive) { this.applyCmd(p, c, dt); this.updatePlayer(p, c, dt); }
      else { p.respawnT -= dt; if (p.respawnT <= 0 && !this.over && (this.versus || this.alivePlayers().length)) this.respawn(p); this.followCam(p, dt); }
      if (p.toast && (p.toast.t -= dt) <= 0) p.toast = null;
    }
    const lead = this.players[this.locals[0]];
    Sound.engineUpdate(lead.alive ? lead.t.v : 0, lead.alive ? lead.t.turnVel : 0);
    this.updateFallingTrees(dt);
    this.updateWorld(dt); this.radioTick();
    if (this.role === 'host') this.netTick(dt);
  }
  followCam(p, dt) {
    if (this.shared) { // câmera única no meio dos tanques vivos
      if (p !== this.players[0]) return;
      const live = this.players.filter((q) => q.alive && !q.gone), L = live.length ? live : this.players;
      const mx = L.reduce((s, q) => s + q.t.x, 0) / L.length, my = L.reduce((s, q) => s + q.t.y, 0) / L.length, k = Math.min(1, dt * 3);
      const tc = { x: mx - my, y: (mx + my) / 2 - Math.min(50, this.fullH * 0.06) };
      p.cam.x += (tc.x - p.cam.x) * k; p.cam.y += (tc.y - p.cam.y) * k; return;
    }
    let o = p.t; if (!p.alive && !this.versus) { const q = this.players.find((x) => x.alive && x !== p); if (q) o = q.t; }
    const view = this.getViews().find((v) => v.p === p), vh = view?.h || this.fullH, single = this.locals.length === 1;
    // Celular (1 jogador): tanque mais embaixo (~70% da altura), para enxergar os inimigos à frente.
    // PC: deslocamento leve. Em tela dividida, centralizado.
    const lowerOffset = !single ? 0 : this.touch ? Math.min(140, vh * 0.2) : Math.min(78, vh * 0.085);
    // Olhar à frente: a câmera avança na direção em que o tanque anda (projetada na tela)
    const lead = single ? Math.max(-1, Math.min(1, (o.v || 0) / 150)) * Math.min(this.touch ? 70 : 90, vh * 0.14) : 0;
    const hx = Math.cos(o.a || 0) - Math.sin(o.a || 0), hy = (Math.cos(o.a || 0) + Math.sin(o.a || 0)) / 2, hl = Math.hypot(hx, hy) || 1;
    const tc = { x: o.x - o.y + (hx / hl) * lead, y: (o.x + o.y) / 2 - lowerOffset + (hy / hl) * lead }, k = Math.min(1, dt * 2.8);
    p.cam.x += (tc.x - p.cam.x) * k; p.cam.y += (tc.y - p.cam.y) * k;
  }

  // Física, armas e coleta de um jogador (aliases this.tank/this.tac já apontam para ele)
  updatePlayer(p, c, dt) {
    p.lockT = (p.lockT || 0) - dt; if (p.lockT <= 0) { p.lockT = 0.25; p.lock = this.autoTarget(p); }
    if (p.lock && ((p.lock.hp !== undefined && p.lock.hp <= 0) || (p.lock.t && !p.lock.alive))) p.lock = null;
    const t = p.t, st = p.stats, ak = st.accel / 1.75 * FEEL.accel, fw = p.fw, tr = p.tr;
    const speedTarget = fw * (fw > 0 ? st.speed : st.reverse) * FEEL.speed;
    const changingDirection = Math.abs(t.v) > 8 && fw !== 0 && Math.sign(t.v) !== Math.sign(fw);
    t.v += (speedTarget - t.v) * Math.min(1, dt * ak * (fw === 0 ? 1.15 : changingDirection ? 2.35 : 1.75));
    if (Math.abs(t.v) < 0.35 && fw === 0) t.v = 0;
    const speedFactor = clamp(Math.abs(t.v) / 150, 0, 1), reverseSign = t.v < -5 ? -1 : 1;
    const turnBase = p.stickMode ? 0.8 + speedFactor * 0.45 : 0.3 + speedFactor * 0.78;
    t.turnVel += (tr * turnBase * reverseSign * st.turn * FEEL.turn - t.turnVel) * Math.min(1, dt * 4.2);
    t.a += t.turnVel * dt;
    let nx = clamp(t.x + Math.cos(t.a) * t.v * dt, 40, W - 40), ny = clamp(t.y + Math.sin(t.a) * t.v * dt, 40, W - 40);
    for (const pr of this.props) if (pr.r && (pr.hp === undefined || pr.hp > 0)) {
      const dx = nx - pr.x, dy = ny - pr.y; if (dx > 120 || dx < -120 || dy > 120 || dy < -120) continue;
      const d = Math.hypot(dx, dy);
      if (pr.type === 'tree') { if (pr.state !== 'standing') continue; if (d < 70 && Math.abs(t.v) > 12) { this.fellTree(pr, t.a + (t.v < 0 ? Math.PI : 0)); this.parts.push({ x: pr.x, y: pr.y, z: 0, vx: 0, vy: 0, vz: 14, life: 1.1, max: 1.1, k: 'dust', s: 24 }); continue; } }
      if (d < pr.r + 42) {
        if (pr.crush) { const was = pr.hp > 0; pr.hp -= 160 * dt; if (was && pr.hp <= 0) { this.e({ k: 'p', id: pr.id }); if (pr.type === 'barrel') this.explode(pr.x, pr.y, 110, 80); else { Sound.crush(); this.e({ k: 'cr' }); } } if (pr.type === 'fence') continue; }
        const push = (pr.r + 42 - d) / (d || 1); nx += dx * push; ny += dy * push; t.v *= 0.92;
      }
    }
    if (this.convoy.length) [nx, ny] = this.convoyPush(nx, ny, t);
    // Coleira do cooperativo: um tanque não se afasta a ponto de sair da tela do outro
    if (this.shared) for (const q of this.players) if (q !== p && q.alive && !q.gone) {
      const lx = this.fullW - 220, ly = this.fullH - 230, sx = (nx - ny) - (q.t.x - q.t.y), sy = (nx + ny) / 2 - (q.t.x + q.t.y) / 2, ox = (t.x - t.y) - (q.t.x - q.t.y), oy = (t.x + t.y) / 2 - (q.t.x + q.t.y) / 2;
      if ((Math.abs(sx) > lx && Math.abs(sx) > Math.abs(ox)) || (Math.abs(sy) > ly && Math.abs(sy) > Math.abs(oy))) { nx = t.x; ny = t.y; t.v *= 0.6; if (this.locals.includes(p.i) && (!p.leashT || this.t - p.leashT > 3)) { p.leashT = this.t; this.setToast(p, 'FIQUE PERTO DO SEU PARCEIRO!', '#ffcf80', 1.6); } }
    }
    for (const q of this.players) if (q !== p && q.alive && !q.gone) { const dx = nx - q.t.x, dy = ny - q.t.y, d = Math.hypot(dx, dy); if (d < 78 && d > 0) { const push = (78 - d) / d * 0.5; nx += dx * push; ny += dy * push; t.v *= 0.9; } }
    t.x = nx; t.y = ny; t.tread += t.v * dt + tr * 40 * dt;
    t.hit = Math.max(0, t.hit - dt); t.tp += tr * dt * 45; this.ground.track(t);
    if (Math.abs(t.v) > 50 && Math.random() < dt * 28 * (this.q ? 1 : 0.4)) { const a = t.a + Math.PI + rnd(-0.5, 0.5); this.parts.push({ x: t.x - Math.cos(t.a) * 55, y: t.y - Math.sin(t.a) * 55, z: 4, vx: Math.cos(a) * 30, vy: Math.sin(a) * 30, vz: 18, life: 1, max: 1, k: 'dust', s: rnd(10, 18) }); }
    if (t.hp < 40 && Math.random() < dt * 14) this.parts.push({ x: t.x + Math.cos(t.a) * 40, y: t.y + Math.sin(t.a) * 40, z: 26, vx: rnd(-10, 10), vy: rnd(-10, 10), vz: 40, life: 1.6, max: 1.6, k: 'smoke', s: rnd(12, 20) });
    this.followCam(p, dt);
    // torre
    const aim = Math.atan2(p.aimW.y - t.y, p.aimW.x - t.x), aimError = angDiff(t.ta, aim);
    const tmax = st.traverse * FEEL.turret, traverseRate = clamp(aimError * 5, -tmax, tmax);
    t.turretVel += (traverseRate - t.turretVel) * Math.min(1, dt * 9); t.ta += t.turretVel * dt;
    t.recoil = Math.max(0, t.recoil - dt * 2.2); const hadCd = t.cannonCd > 0; t.cannonCd = Math.max(0, t.cannonCd - dt); if (hadCd && t.cannonCd === 0 && this.locals.includes(p.i)) Sound.reload();
    t.shield = Math.min(100, t.shield + dt * 3);
    // canhão
    if (c.fireL && t.cannonCd <= 0) {
      t.cannonCd = 2.5; t.recoil = 1; if (this.locals.includes(p.i)) this.shake = Math.max(this.shake, 8);
      const mz = this.fxCannon(p); this.e({ k: 'c', p: p.i });
      this.shells.push({ x: mz.x, y: mz.y, a: t.ta, v: 740, life: 1.35, o: p.i });
    }
    // metralhadora: 20 s disparo / 10 s recarga
    if (t.mgCooling > 0) { t.mgCooling -= dt; if (t.mgCooling <= 0) { t.mgCooling = 0; t.mgFire = 20; if (this.locals.includes(p.i)) Sound.reload(); } }
    else if (c.fireR && t.mgFire > 0) {
      t.mgFire -= dt; t.mgT -= dt;
      if (t.mgT <= 0) {
        t.mgT = 0.09; Sound.mg(); p.mgN = (p.mgN || 0) + 1; if (p.mgN % 2) this.e({ k: 'g', p: p.i });
        const mz = { x: t.x - Math.cos(t.ta) * 2 - Math.sin(t.ta) * 12, y: t.y - Math.sin(t.ta) * 2 + Math.cos(t.ta) * 12 }, a = t.ta + rnd(-0.05, 0.05);
        this.bullets.push({ x: mz.x, y: mz.y, a, v: 1050, life: 0.68, o: p.i });
        this.parts.push({ x: t.x, y: t.y, z: 36, vx: Math.cos(t.ta + 1.6) * 80, vy: Math.sin(t.ta + 1.6) * 80, vz: 120, life: 0.7, max: 0.7, k: 'casing' });
        this.parts.push({ x: mz.x + Math.cos(t.ta) * 22, y: mz.y + Math.sin(t.ta) * 22, z: 52, vx: 0, vy: 0, vz: 0, life: 0.05, max: 0.05, k: 'flash', R: 24 });
      }
      if (t.mgFire <= 0) t.mgCooling = 10;
    }
    for (const s of Object.values(p.tac)) s.cd = Math.max(0, s.cd - dt);
    for (const code of c.tac) this.useTactical(code === 'AUTO' ? this.autoTac(p) : code);
    t.eq = (p.tac.KeyQ.n > 0 ? 1 : 0) | (p.tac.KeyR.n > 0 ? 2 : 0) | (p.tac.KeyE.n > 0 ? 4 : 0) | (p.tac.KeyC.n > 0 ? 8 : 0);
    // salva de foguetes
    if (p.salvo) {
      const sv = p.salvo; sv.t -= dt;
      if (sv.t <= 0) {
        sv.t = 0.11; sv.left--;
        const mp = this.mountPos(...p.mounts.rockets);
        this.rockets.push({ x: mp.x, y: mp.y, a: t.ta + rnd(-0.08, 0.08), v: 380, tx: sv.tx + rnd(-75, 75), ty: sv.ty + rnd(-75, 75), life: 3, o: p.i });
        this.parts.push({ x: mp.x, y: mp.y, z: 34, vx: 0, vy: 0, vz: 0, life: 0.08, max: 0.08, k: 'flash', R: 26 });
        for (let i = 0; i < 3; i++) this.parts.push({ x: mp.x, y: mp.y, z: 30, vx: -Math.cos(t.ta) * rnd(30, 80) + rnd(-20, 20), vy: -Math.sin(t.ta) * rnd(30, 80) + rnd(-20, 20), vz: 15, life: 1.2, max: 1.2, k: 'smoke', s: rnd(8, 13) });
        Sound.rocket(); this.e({ k: 'l', p: p.i, w: 'rk' });
        if (sv.left <= 0) p.salvo = null;
      }
    }
    // coletáveis
    for (const pk of this.pickups) if (!pk.taken && pk.off <= 0 && dist(pk, t) < 64) {
      pk.taken = true; if (this.locals.includes(p.i)) Sound.pickup(); this.e({ k: 'k', p: p.i, id: pk.id }); this.addScore(150);
      if (pk.type === 'rocket') { t.pod = true; p.tac.KeyQ.n = Math.min(8, p.tac.KeyQ.n + 4); this.setToast(p, this.touch ? 'LANÇA-FOGUETES EQUIPADO!  Botão 🚀' : 'LANÇA-FOGUETES EQUIPADO!  [Q] SALVA DE 6 FOGUETES', '#ffcf80', 3.5); }
      else if (PICK[pk.type]) { const [k, add, cap, name] = PICK[pk.type]; p.tac[k].n = Math.min(cap, p.tac[k].n + add); this.setToast(p, `${name} +${add}`, '#ffe27a', 2.5); }
      else { for (const k of ['KeyE', 'KeyR', 'KeyF', 'KeyC']) if (p.tac[k].n > 0) p.tac[k].n = Math.min(PICK_CAP[k], p.tac[k].n + 1); t.hp = Math.min(100, t.hp + 30); t.shield = 100; this.setToast(p, 'SUPRIMENTOS: REPARO + MUNIÇÃO', '#bfefff'); }
    }
  }
  fxCannon(p) {
    const t = p.t, L = worldLenFor(t.ta, p.stats.muzzle), mz = { x: t.x + Math.cos(t.ta) * L, y: t.y + Math.sin(t.ta) * L };
    if (this.ear(mz.x, mz.y, 1400) > 0.08) Sound.cannon();
    this.parts.push({ x: mz.x, y: mz.y, z: 32, vx: 0, vy: 0, vz: 0, life: 0.12, max: 0.12, k: 'flash', R: 70 });
    for (let i = 0; i < 12; i++) this.parts.push({ x: mz.x, y: mz.y, z: 34, vx: Math.cos(t.ta + rnd(-0.6, 0.6)) * rnd(60, 220), vy: Math.sin(t.ta + rnd(-0.6, 0.6)) * rnd(60, 220), vz: rnd(-10, 30), life: rnd(0.4, 1.2), max: 1.2, k: i < 4 ? 'fire' : 'smoke', s: rnd(8, 16) });
    return mz;
  }

  // Projéteis, inimigos, aliados, ondas e objetivos (compartilhado por todos os jogadores)
  updateWorld(dt) {
    const hitZ = (o, r, dmg) => { for (const z of this.zombies) if (z.hp > 0 && Math.abs(z.x - o.x) < 40 && dist(z, o) < z.r + r) { z.hp -= dmg; z.flash = 0.1; return z; } return null; };
    const hitTank = (o, r, owner) => { if (!this.versus) return null; for (const q of this.players) if (q.alive && q.i !== owner && dist(q.t, o) < r) return q; return null; };
    for (const b of this.bullets) {
      b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * dt; b.life -= dt;
      const z = hitZ(b, 3, b.dmg || 9); if (z) { b.life = 0; this.parts.push({ x: b.x, y: b.y, z: 14, vx: rnd(-60, 60), vy: rnd(-60, 60), vz: 60, life: 0.4, max: 0.4, k: 'blood' }); }
      for (const n of this.nests) if (n.hp > 0 && dist(n, b) < n.r) { b.life = 0; this.hitNest(n, 2); }
      if (!b.ally && b.life > 0) { const q = hitTank(b, 32, b.o); if (q) { b.life = 0; this.damageTank(q, 3.5, b.o); this.parts.push({ x: b.x, y: b.y, z: 30, vx: rnd(-40, 40), vy: rnd(-40, 40), vz: 60, life: 0.3, max: 0.3, k: 'fire' }); } }
      if (!b.ally && b.life > 0) this.treesNear(b.x, b.y, 18, (p) => { if (b.life <= 0) return; b.life = 0; p.thp -= 9; Sound.woodHit(); this.parts.push({ x: b.x, y: b.y, z: rnd(15, 40), vx: rnd(-50, 50), vy: rnd(-50, 50), vz: rnd(30, 80), life: 0.6, max: 0.6, k: 'debris' }); if (p.thp <= 0) this.fellTree(p, b.a); });
    }
    for (const s of this.shells) { s.x += Math.cos(s.a) * s.v * dt; s.y += Math.sin(s.a) * s.v * dt; s.life -= dt; const hit = s.life <= 0 || hitZ(s, 6, 0) || hitTank(s, 38, s.o) || this.nests.some((n) => n.hp > 0 && dist(n, s) < n.r) || this.props.some((p) => (p.hp > 0 || p.solid) && Math.abs(p.x - s.x) < 70 && dist(p, s) < p.r) || this.treeHit(s.x, s.y, 22); if (hit) { s.life = -1; this.explode(s.x, s.y, 120, 120, true, s.o); } }
    for (const m of this.missiles) { if (m.tgt) { const o = m.tgt.t || m.tgt; if ((m.tgt.hp === undefined || m.tgt.hp > 0) && !(m.tgt.t && !m.tgt.alive)) { m.tx = o.x; m.ty = o.y; } else m.tgt = null; } const ta = Math.atan2(m.ty - m.y, m.tx - m.x); m.a = angLerp(m.a, ta, Math.min(1, dt * 4.5)); m.v = Math.min(680, m.v + dt * 560); m.x += Math.cos(m.a) * m.v * dt; m.y += Math.sin(m.a) * m.v * dt; m.life -= dt; this.parts.push({ x: m.x, y: m.y, z: 26, vx: rnd(-10, 10), vy: rnd(-10, 10), vz: 8, life: 1, max: 1, k: 'smoke', s: 8 }); if (m.life <= 0 || Math.hypot(m.tx - m.x, m.ty - m.y) < 20 || hitZ(m, 8, 0) || hitTank(m, 36, m.o)) { m.life = -1; this.explode(m.x, m.y, 130, 260, true, m.o); } }
    for (const r of this.rockets) { const ta = Math.atan2(r.ty - r.y, r.tx - r.x); r.a = angLerp(r.a, ta, Math.min(1, dt * 3)); r.v = Math.min(950, r.v + dt * 900); r.x += Math.cos(r.a) * r.v * dt; r.y += Math.sin(r.a) * r.v * dt; r.life -= dt; if (Math.random() < 0.7) this.parts.push({ x: r.x, y: r.y, z: 28, vx: rnd(-8, 8), vy: rnd(-8, 8), vz: 6, life: 0.8, max: 0.8, k: 'smoke', s: 6 }); if (r.life <= 0 || Math.hypot(r.tx - r.x, r.ty - r.y) < 22 || hitZ(r, 8, 0) || hitTank(r, 34, r.o)) { r.life = -1; this.explode(r.x, r.y, 95, 130, false, r.o); } }
    for (const mo of this.mortars) { mo.t += dt; if (mo.t >= mo.T) { mo.done = true; this.explode(mo.x, mo.y, 190, 200, true, mo.o); } }
    for (const mi of this.mines) { mi.arm -= dt; if (mi.arm <= 0 && (this.zombies.some((z) => dist(z, mi) < 30) || hitTank(mi, 38, mi.o))) { mi.done = true; this.explode(mi.x, mi.y, 140, 220, true, mi.o); } }
    for (const s of this.smokes) { s.r = Math.min(120, s.r + dt * 120); s.life -= dt; if (Math.random() < 0.5 * (this.q ? 1 : 0.5)) this.parts.push({ x: s.x + rnd(-s.r, s.r) * 0.6, y: s.y + rnd(-s.r, s.r) * 0.6, z: 5, vx: rnd(-8, 8), vy: rnd(-8, 8), vz: 10, life: 2.5, max: 2.5, k: 'smokeW', s: rnd(20, 40) }); }
    for (const e of this.enemyShots) { e.x += e.vx * dt; e.y += e.vy * dt; e.life -= dt; for (const q of this.players) if (q.alive && !q.gone && dist(e, q.t) < 40) { e.life = 0; this.damageTank(q, 6); } for (const a of this.allies) if (a.hp > 0 && (!a.stay || a.guard) && dist(a, e) < 12) { a.hp -= 10; e.life = 0; } if (e.life > 0) this.shotHitsExtra(e); }
    for (const gr of this.grenades) { gr.t += dt; if (gr.t >= gr.T) { gr.done = true; this.smokes.push({ x: gr.x, y: gr.y, r: 10, life: 9 }); for (let i = 0; i < 4; i++) this.parts.push({ x: gr.x, y: gr.y, z: 6, vx: rnd(-30, 30), vy: rnd(-30, 30), vz: rnd(10, 30), life: 2, max: 2, k: 'smokeW', s: rnd(18, 28) }); } }
    if (this.grenades.length) this.grenades = this.grenades.filter((g2) => !g2.done);
    // coletáveis: no versus reaparecem depois de 35 s
    for (const pk of this.pickups) { if (pk.taken) { if (this.versus) { pk.taken = false; pk.off = 35; } } else if (pk.off > 0) pk.off -= dt; }
    if (!this.versus && this.pickups.some((k) => k.taken)) this.pickups = this.pickups.filter((k) => !k.taken);
    this.rockets = this.rockets.filter((r) => r.life > 0);
    // ondas e ninhos
    const alive = this.alivePlayers();
    this.waveT -= dt;
    if (this.waveT <= 0 && alive.length && this.mission.type !== 'tutorial') {
      this.wave++; this.waveT = this.versus ? 25 : Math.max(10, 20 - this.wave * 0.45);
      const count = this.versus ? Math.min(6, 2 + this.wave) : Math.min(14, 4 + this.wave) + (this.players.length > 1 ? 3 : 0);
      if (count >= 8 && this.t - this.rHorde > 50) { this.rHorde = this.t; this.say('horda', 0, false); }
      const SC = this.spawnCenters(alive);
      // teto global de zumbis vivos (missões longas não acumulam hordas infinitas)
      const room = Math.max(0, 110 - this.zombies.length);
      for (let i = 0; i < Math.min(count, room); i++) { const t = SC.list[i % SC.list.length], a = rnd(0, 6.28), d = rnd(SC.d0, SC.d1); this.spawnZombie(clamp(t.x + Math.cos(a) * d, 20, W - 20), clamp(t.y + Math.sin(a) * d, 20, W - 20)); }
    }
    for (const n of this.nests) { if (n.hit > 0) n.hit -= dt; }
    for (const n of this.nests) if (n.hp > 0 && this.nestActive(n)) { n.spawn -= dt; if (n.spawn <= 0) { n.spawn = (this.players.length > 1 ? 3 : 3.8) * (n.big ? 0.6 : 1) * (this.base ? 1.4 : 1); if (this.zombies.length < 90) { this.spawnZombie(n.x + rnd(-60, 60), n.y + rnd(30, 90)); const zn = this.zombies[this.zombies.length - 1]; zn.rise = 0.6; for (let q = 0; q < 4; q++) this.parts.push({ x: zn.x + rnd(-14, 14), y: zn.y + rnd(-8, 8), z: 2, vx: rnd(-40, 40), vy: rnd(-30, 30), vz: rnd(40, 110), life: 0.6, max: 0.6, k: 'debris' }); } } }
    // aliados
    const nestsLeft = this.nests.filter((n) => n.hp > 0).length;
    for (const a of this.allies) {
      if (a.hp <= 0) continue;
      const lead = this.nearestPlayer(a); const lt = lead ? lead.t : this.players[0].t;
      if (!a.freed && !a.stay && lead && dist(a, lt) < 220) { a.freed = true; this.addScore(300); Sound.rescue(); this.e({ k: 'r' }); }
      let target = null, bd = 420; for (const z of this.zombies) { if (Math.abs(z.x - a.x) > 420) continue; const d = dist(a, z); if (d < bd && z.hp > 0) { bd = d; target = z; } }
      if (a.freed) { const i = this.allies.indexOf(a); const fx = lt.x - Math.cos(lt.a) * 100 + Math.cos(i * 1.3) * 78, fy = lt.y - Math.sin(lt.a) * 100 + Math.sin(i * 1.3) * 78; const d = Math.hypot(fx - a.x, fy - a.y); if (d > 25) { a.x += (fx - a.x) / d * Math.min(d, 112 * dt); a.y += (fy - a.y) / d * Math.min(d, 112 * dt); a.walk += dt * 7; a.a = Math.atan2(fy - a.y, fx - a.x); } }
      // soldados presos na guarita só atiram quando o tanque chega para ajudar (senão limpariam a horda sozinhos)
      if (a.stay && !a.guard && !this.nearestPlayer(a, 700)) target = null;
      a.cd -= dt; if (target) { a.a = Math.atan2(target.y - a.y, target.x - a.x); if (a.cd <= 0) { a.cd = a.stay ? rnd(0.8, 1.3) : rnd(0.38, 0.68); Sound.allyShot(this.ear(a.x, a.y, 900)); this.bullets.push({ x: a.x + Math.cos(a.a) * 14, y: a.y + Math.sin(a.a) * 14, a: a.a + rnd(-0.08, 0.08), v: 900, life: 0.52, dmg: 7, ally: true }); } }
    }
    // zumbis
    for (const z of this.zombies) {
      if (z.hp <= 0) { if (!z.dead) this.zDie(z); continue; } // morto por tiro/explosão neste quadro
      z.flash -= dt; z.atk -= dt; if (z.lunge > 0) z.lunge -= dt; if (z.rise > 0) z.rise -= dt;
      const T = z.dummy || (z.sg && this.siegeStep(z, dt)) ? null : this.zTarget(z);
      if (T) {
      const { tgt, tgtP, bd } = T;
      const blind = tgtP && this.inSmoke(tgt) && bd > 80; const ang = Math.atan2(tgt.y - z.y, tgt.x - z.x) + (blind ? Math.sin(this.t * 2 + z.walk) * 1.6 : 0);
      z.a = ang; const range = z.type === 'spitter' ? 300 : T.range;
      if (bd > range) { z.x += Math.cos(ang) * z.sp * dt; z.y += Math.sin(ang) * z.sp * dt; z.walk += dt * z.sp / 8; }
      else if (z.atk <= 0) {
        z.atk = z.type === 'spitter' ? 2.6 : z.type === 'brute' ? 1.7 : 1.3; z.lunge = 0.3;
        if (z.type !== 'spitter' && Math.random() < 0.35) Sound.snarl(z.type, this.ear(z.x, z.y, 700));
        if (z.type === 'spitter') { const inacc = blind ? 0.6 : 0.1, a2 = ang + rnd(-inacc, inacc); Sound.spit(this.ear(z.x, z.y, 700)); this.enemyShots.push({ x: z.x, y: z.y, vx: Math.cos(a2) * 260, vy: Math.sin(a2) * 260, life: 1.7 }); }
        else this.zHit(T, z);
      }
      }
      z.x += z.kx * dt; z.y += z.ky * dt; z.kx *= 0.9; z.ky *= 0.9;
      for (const q of this.players) if (q.alive && Math.abs(q.t.v) > 120 && z.type !== 'brute' && dist(z, q.t) < 40) z.hp = 0; // atropelamento
      if (z.hp <= 0) this.zDie(z);
    }
    if (this.zombies.length && Math.random() < dt * 0.7) { const z = this.zombies[(Math.random() * this.zombies.length) | 0], v = this.ear(z.x, z.y, 650); if (v > 0.06) Sound.groan(v, z.type); }
    this.updateConvoy(dt); this.sideFx(dt); this.weatherTick(dt);
    // separação simples (grade de células para não ser O(n²) com muitos zumbis)
    const cell = new Map();
    for (const z of this.zombies) { const k = ((z.x / 48) | 0) * 1000 + ((z.y / 48) | 0); let l = cell.get(k); if (!l) cell.set(k, (l = [])); l.push(z); }
    for (const a of this.zombies) { const cx = (a.x / 48) | 0, cy = (a.y / 48) | 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const l = cell.get((cx + i) * 1000 + cy + j); if (l) for (const b of l) { if (b === a || b.id < a.id) continue; const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m3 = a.r + b.r; if (d < m3 && d > 0) { const pp = (m3 - d) / d * 0.5; a.x -= dx * pp; a.y -= dy * pp; b.x += dx * pp; b.y += dy * pp; } } } }
    this.updateParts(dt);
    const alive2 = (o) => (o.life === undefined ? true : o.life > 0);
    this.bullets = this.bullets.filter(alive2); this.shells = this.shells.filter(alive2); this.missiles = this.missiles.filter(alive2); this.enemyShots = this.enemyShots.filter(alive2);
    this.smokes = this.smokes.filter(alive2); this.mortars = this.mortars.filter((m) => !m.done); this.mines = this.mines.filter((m) => !m.done);
    this.zombies = this.zombies.filter((z) => z.hp > 0);
    // objetivos (por tipo de missão — ver world2.ts)
    if (this.versus || this.over) return;
    this.objectives(nestsLeft, dt);
  }
  // abate: conta, pontua, efeito e aviso ao convidado (uma única vez por zumbi)
  zDie(z) {
    z.dead = true; this.kills++; this.addScore({ walker: 50, runner: 70, brute: 200, spitter: 90 }[z.type] || 50);
    const zf = (Math.cos(z.a) - Math.sin(z.a)) < 0 ? -1 : 1; this.fxZombieDeath(z.x, z.y, z.r, z.v, zf);
    this.e({ k: 'd', x: Math.round(z.x), y: Math.round(z.y), r: z.r, v: z.v, f: zf });
  }
  fxZombieDeath(x, y, r, v = 0, f = 1) {
    if (this.corpses.length < 40) this.corpses.push({ x, y, v, f, t0: this.t });
    this.ground.blood(x, y, r * 1.5); Sound.splat(this.ear(x, y, 1000));
    for (let i = 0; i < (this.q ? 8 : 4); i++) this.parts.push({ x, y, z: 12, vx: rnd(-90, 90), vy: rnd(-90, 90), vz: rnd(40, 140), life: 0.6, max: 0.6, k: 'blood' });
  }
  updateParts(dt) {
    for (const p of this.parts) { p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.rot !== undefined) p.rot += p.rv * dt; if (p.k !== 'smoke' && p.k !== 'smokeW' && p.k !== 'wave' && p.k !== 'glow' && p.k !== 'flash' && p.k !== 'dust') p.vz -= 500 * dt; if (p.z < 0) { p.z = 0; p.vz *= -0.3; p.vx *= 0.6; p.vy *= 0.6; } p.life -= dt; }
    this.parts = this.parts.filter((o) => o.life > 0); if (this.parts.length > this.partCap) this.parts.splice(0, this.parts.length - this.partCap);
    this.shake *= 0.88;
  }

  // =================================================================== REDE
  wireNet() {
    this.netOffs = [];
    this.netOffs.push(this.net.on('open', () => { this.netLost = false; }));
    this.netOffs.push(this.net.on('message', (m) => {
      if (!m || typeof m !== 'object') return;
      if (this.role === 'host' && m.type === 'in') { this.remoteCmd = m.c; if (m.c && m.c.tac && m.c.tac.length) this.remoteTac.push(...m.c.tac); }
      if (this.role === 'client' && m.type === 's') { this.netLost = false; this.applySnap(m.s, m.e || []); }
    }));
    // a sala continua aberta: quem cair pode voltar pelo mesmo link e entra de novo nesta missão
    this.netOffs.push(this.net.on('close', () => {
      if (this.over) return;
      if (this.role === 'host') { const g = this.players[1]; g.gone = true; g.alive = false; this.setToast(this.players[0], 'PARCEIRO CAIU — ele pode voltar pelo mesmo link', '#ff8a7a', 5); }
      else this.netLost = true;
    }));
  }
  // Carregamento: assa o chão em volta dos tanques (até 3 blocos por quadro) e desenha um quadro
  // para preparar os desenhos dos tanques. loadInfo() diz quanto falta (usado pela tela de carregamento).
  holdWork() {
    const R = 1300, pts = this.players.filter((p) => !p.gone).map((p) => p.t);
    for (let k = 0; k < 3; k++) for (const t of pts) this.ground.prebake(t.x, t.y, R);
    let have = 0, need = 0; for (const t of pts) { const [h, n] = this.ground.coverage(t.x, t.y, R); have += h; need += n; }
    this.terrain = need ? have / need : 1;
    if (this.terrain >= 1 && !this.drawn) { try { this.render(); this.drawn = true; } catch { /* */ } }
  }
  // anfitrião: o parceiro voltou para a sala no meio da missão
  guestBack() {
    const g = this.players[1]; if (!g || !g.gone) return;
    g.gone = false; this.respawn(g); this.setToast(this.players[0], 'PARCEIRO VOLTOU!', '#8ff07a', 3);
  }
  // o que não vem nos "snapshots" (árvores caídas, objetos destruídos, falas já ditas): enviado só ao reconectar
  resumeState() {
    return { t: Math.round(this.t), pr: this.propList.filter((p) => p.type !== 'tree' && p.hp !== undefined && p.hp <= 0).map((p) => p.id), tr: this.propList.filter((p) => p.type === 'tree' && p.state && p.state !== 'standing').map((p) => p.id), rs: [...(this.rSaid || [])] };
  }
  applyResume(st) {
    if (!st) return; this.t = st.t || 0; this.rSaid = new Set(st.rs || []);
    for (const id of st.pr || []) { const p = this.propList[id]; if (p) p.hp = 0; }
    for (const id of st.tr || []) { const p = this.propList[id]; if (p) { p.state = 'gone'; p.r = 0; this.ground.stump(p.x, p.y, p.s); } }
    this.props = this.props.filter((p) => p.state !== 'gone');
  }
  netTick(dt) {
    if (!this.net || !this.net.open) { this.evOut.length = 0; return; }
    this.sendT += dt;
    if (this.sendT >= 1 / 15) { this.sendT = 0; this.flushNet(); }
  }
  flushNet() { if (this.role === 'host' && this.net && this.net.open) { this.net.send({ type: 's', s: this.snapshot(), e: this.evOut }); this.evOut = []; } }
  snapshot() {
    const r = Math.round, r1 = (v) => Math.round(v * 10) / 10, r2 = (v) => Math.round(v * 100) / 100;
    return {
      t: r1(this.t), sc: this.score, k: this.kills, w: this.wave, ph: this.phase, pr: r2(this.progress),
      P: this.players.map((p) => { const t = p.t; return [r(t.x), r(t.y), r2(t.a), r2(t.ta), r(t.v), r(t.hp), r(t.shield), r1(t.recoil), r1(t.cannonCd), r1(t.mgFire), r1(t.mgCooling), t.eq | 0, t.pod ? 1 : 0, p.alive && !p.gone ? 1 : 0, r1(p.respawnT), TAC_KEYS.map((k) => [p.tac[k].n, r1(p.tac[k].cd)]), r1(t.tp), p.frags]; }),
      Z: this.zombies.map((z) => [z.id, r(z.x), r(z.y), z.v, r(z.hp / z.max * 100), r1(z.a), z.flash > 0 ? 1 : 0]),
      A: this.allies.map((a) => [r(a.x), r(a.y), r(a.hp), a.freed ? 1 : 0, r1(a.a)]),
      N: this.nests.map((n) => r(n.hp)),
      B: this.bullets.map((b) => [r(b.x), r(b.y), r2(b.a), b.ally ? 1 : 0]),
      S: this.shells.map((s) => [r(s.x), r(s.y), r2(s.a)]),
      M: this.missiles.map((m) => [r(m.x), r(m.y), r2(m.a), r(m.v)]),
      R: this.rockets.map((m) => [r(m.x), r(m.y), r2(m.a), r(m.v)]),
      O: this.mortars.map((m) => [r(m.sx), r(m.sy), r(m.x), r(m.y), r2(m.t), m.T]),
      G: this.grenades.map((g) => [r(g.sx), r(g.sy), r(g.x), r(g.y), r2(g.t), g.T]),
      I: this.mines.map((m) => [r(m.x), r(m.y), m.arm <= 0 ? 1 : 0]),
      F: this.smokes.map((s) => [r(s.x), r(s.y), r(s.r), r1(s.life)]),
      E: this.enemyShots.map((e) => [r(e.x), r(e.y), r(e.vx), r(e.vy)]),
      K: this.pickups.filter((p) => p.off <= 0).map((p) => p.id),
      ...this.snapExtra(),
    };
  }
  // ---------------------------------------------------------------- convidado
  applySnap(s, evs) {
    this.snapN++;
    this.score = s.sc; this.kills = s.k; this.wave = s.w; this.phase = s.ph; this.progress = s.pr;
    s.P.forEach((d, i) => {
      const p = this.players[i]; if (!p) return; const t = p.t;
      p.tgt = { x: d[0], y: d[1], a: d[2], ta: d[3] };
      if (this.snapN === 1 || Math.hypot(t.x - d[0], t.y - d[1]) > 300) { t.x = d[0]; t.y = d[1]; t.a = d[2]; t.ta = d[3]; }
      t.v = d[4]; t.hp = d[5]; t.shield = d[6]; t.recoil = d[7]; t.cannonCd = d[8]; t.mgFire = d[9]; t.mgCooling = d[10]; t.eq = d[11]; t.pod = !!d[12];
      p.alive = !!d[13]; p.respawnT = d[14]; d[15].forEach(([n, cd], j) => { const k = p.tac[TAC_KEYS[j]]; k.n = n; k.cd = cd; }); t.tp = d[16]; p.frags = d[17];
    });
    const byId = new Map(this.zombies.map((z) => [z.id, z]));
    this.zombies = s.Z.map(([id, x, y, v, hp, a, fl]) => {
      let z = byId.get(id); const type = ZTYPES[v];
      if (!z) z = { id, x, y, v, type, max: 100, r: ZSTAT[type][2], walk: Math.random() * 6, kx: 0, ky: 0, flash: 0 };
      z.tx = x; z.ty = y; z.hp = hp; z.a = a; z.flash = fl ? 0.1 : z.flash; return z;
    });
    s.A.forEach(([x, y, hp, fr, a], i) => { const al = this.allies[i]; if (!al) return; al.tx = x; al.ty = y; al.hp = hp; al.freed = !!fr; al.a = a; });
    s.N.forEach((hp, i) => { if (this.nests[i]) this.nests[i].hp = hp; });
    this.bullets = s.B.map(([x, y, a, al]) => ({ x, y, a, ally: !!al, v: al ? 900 : 1050, life: 1 }));
    this.shells = s.S.map(([x, y, a]) => ({ x, y, a, v: 740, life: 1 }));
    this.missiles = s.M.map(([x, y, a, v]) => ({ x, y, a, v, life: 1 }));
    this.rockets = s.R.map(([x, y, a, v]) => ({ x, y, a, v, life: 1 }));
    this.mortars = s.O.map(([sx, sy, x, y, t, T]) => ({ sx, sy, x, y, t, T }));
    this.grenades = s.G.map(([sx, sy, x, y, t, T]) => ({ sx, sy, x, y, t, T }));
    this.mines = s.I.map(([x, y, armed]) => ({ x, y, arm: armed ? 0 : 1 }));
    this.smokes = s.F.map(([x, y, r, life]) => ({ x, y, r, life }));
    this.enemyShots = s.E.map(([x, y, vx, vy]) => ({ x, y, vx, vy, life: 1 }));
    const K = new Set(s.K); for (const pk of this.pickupList) pk.off = K.has(pk.id) ? 0 : 1; this.pickups = this.pickupList.filter((pk) => pk.off <= 0);
    this.applyExtra(s);
    for (const ev of evs) this.applyEv(ev);
  }
  applyEv(ev) {
    const me = this.players[this.locals[0]];
    switch (ev.k) {
      case 'x': this.fxExplode(ev.x, ev.y, ev.R, ev.b); break;
      case 't': { const p = this.propList[ev.id]; if (p && p.state === 'standing') this.fellTree(p, ev.a); break; }
      case 'p': { const p = this.propList[ev.id]; if (p && p.hp > 0) { p.hp = 0; if (p.type !== 'fence') this.ground.crater(p.x, p.y, 16); } break; }
      case 'd': this.fxZombieDeath(ev.x, ev.y, ev.r, ev.v || 0, ev.f || 1); break;
      case 'c': this.fxCannon(this.players[ev.p]); if (ev.p === me.i) this.shake = Math.max(this.shake, 8); break;
      case 'g': if (this.ear(this.players[ev.p].t.x, this.players[ev.p].t.y) > 0.2) Sound.mg(); break;
      case 'h': this.players[ev.p].t.hit = 0.25; if (ev.p === me.i) { Sound.hit(); this.shake = Math.max(this.shake, 4); } break;
      case 'k': if (ev.p === me.i) Sound.pickup(); break;
      case 'toast': this.players[ev.p].toast = { text: ev.text, t: ev.t, col: ev.col }; break;
      case 'r': Sound.rescue(); break;
      case 'cr': Sound.crush(); break;
      case 'l': ({ KeyE: () => Sound.smoke(), KeyR: () => Sound.missile(), KeyF: () => Sound.mine(), KeyC: () => Sound.mortar(), rk: () => Sound.rocket() })[ev.w]?.(); break;
      case 'rd': this.radioShow(ev.key); break;
      case 'over': this.winner = ev.w; this.finish(ev.res); break;
    }
  }
  clientUpdate(dt) {
    this.t += dt; this.input.frame();
    const me = this.players[this.locals[0]];
    const c = this.input.cmd(me.ctrl, me.pad); if (c.pause) this.togglePause();
    this.setCur(me); this.applyCmd(me, c, dt);
    this.tacQ.push(...c.tac); this.sendT += dt;
    if (this.sendT >= 1 / 30 && this.net && this.net.open) {
      this.sendT = 0;
      this.net.send({ type: 'in', c: { fw: c.fw, tr: c.tr, stick: c.stick, aimMode: 'world', wx: Math.round(me.aimW.x), wy: Math.round(me.aimW.y), fireL: !!c.fireL, fireR: !!c.fireR, tac: this.tacQ.splice(0) } });
    }
    // suavização em direção ao estado do anfitrião
    const k = Math.min(1, dt * 12);
    for (const p of this.players) {
      const t = p.t, g = p.tgt; if (!g) continue;
      const ox = t.x, oy = t.y; t.x += (g.x - t.x) * k; t.y += (g.y - t.y) * k; t.a = angLerp(t.a, g.a, k); t.ta = angLerp(t.ta, g.ta, k);
      t.tread += t.v * dt; t.hit = Math.max(0, t.hit - dt);
      if (p.alive && Math.hypot(t.x - ox, t.y - oy) > 0.5) this.ground.track(t);
      this.followCam(p, dt);
      if (p.toast && (p.toast.t -= dt) <= 0) p.toast = null;
    }
    for (const z of this.zombies) if (z.tx !== undefined) { const ox = z.x, oy = z.y; z.x += (z.tx - z.x) * k; z.y += (z.ty - z.y) * k; z.walk += Math.hypot(z.x - ox, z.y - oy) / 8; z.flash -= dt; }
    for (const a of this.allies) if (a.tx !== undefined) { const ox = a.x, oy = a.y; a.x += (a.tx - a.x) * k; a.y += (a.ty - a.y) * k; if (Math.hypot(a.x - ox, a.y - oy) > 0.3) a.walk += dt * 7; }
    for (const L of [this.bullets, this.shells, this.missiles, this.rockets]) for (const b of L) { b.x += Math.cos(b.a) * b.v * dt; b.y += Math.sin(b.a) * b.v * dt; }
    for (const e of this.enemyShots) { e.x += e.vx * dt; e.y += e.vy * dt; }
    for (const m of this.mortars) m.t = Math.min(m.T, m.t + dt);
    for (const g of this.grenades) g.t = Math.min(g.T, g.t + dt);
    for (const s of this.smokes) { s.r = Math.min(120, s.r + dt * 120); if (Math.random() < 0.4) this.parts.push({ x: s.x + rnd(-s.r, s.r) * 0.6, y: s.y + rnd(-s.r, s.r) * 0.6, z: 5, vx: rnd(-8, 8), vy: rnd(-8, 8), vz: 10, life: 2.5, max: 2.5, k: 'smokeW', s: rnd(20, 40) }); }
    Sound.engineUpdate(me.alive ? me.t.v : 0, 0);
    this.clientExtra(dt); this.weatherTick(dt);
    this.updateFallingTrees(dt);
    this.updateParts(dt);
  }
}
Object.assign(Game.prototype, RenderMethods, World2, Train, Tutorial, Radio);
