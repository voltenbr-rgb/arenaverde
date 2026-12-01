// @ts-nocheck
// =====================================================================================
// Rede P2P (WebRTC via PeerJS). Sem servidor próprio: usa o broker público gratuito do
// PeerJS apenas para o "aperto de mão"; depois os dados vão direto entre os navegadores.
//
// Modelo: ANFITRIÃO autoritativo. O anfitrião simula o jogo e envia "snapshots" (15/s)
// + eventos de efeitos; o convidado envia apenas seus comandos de controle (~30/s).
// Para trocar por um servidor próprio (ex.: Cloudflare Durable Objects), basta manter a
// mesma interface: send(obj), on('message'|'open'|'close'|'error'), close().
// =====================================================================================

const PREFIX = 'opresgate-v1-';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sem O/0/I/1 para evitar confusão

export function makeRoomCode(n = 5) { let s = ''; for (let i = 0; i < n; i++) s += ALPHA[(Math.random() * ALPHA.length) | 0]; return s; }
export function roomLink(code) { const u = new URL(location.href); u.search = ''; u.hash = ''; u.searchParams.set('sala', code); return u.toString(); }
export function roomFromUrl() { try { const c = new URL(location.href).searchParams.get('sala'); return c ? c.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) : null; } catch { return null; } }

const PEER_OPTS = { debug: 0, config: { iceServers: [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }] } };

// Sala fixa: quem cria a sala usa sempre o mesmo código (fica salvo no aparelho), então o link
// compartilhado vale para sempre. Quem entrou pelo link volta sozinho se a conexão cair.
const LSK = { mine: 'room_mine', last: 'room_last', mic: 'vc_mic', hear: 'vc_hear' };
const ls = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch { /* */ } }, del: (k) => { try { localStorage.removeItem(k); } catch { /* */ } } };
export function myRoomCode() { let c = ls.get(LSK.mine); if (!c || !/^[A-Z0-9]{5}$/.test(c)) { c = makeRoomCode(); ls.set(LSK.mine, c); } return c; }
// última sala em que a pessoa esteve (para o botão "voltar para a sala")
export function lastRoom() { try { const r = JSON.parse(ls.get(LSK.last) || 'null'); return r && Date.now() - r.t < 12 * 3600e3 ? r : null; } catch { return null; } }
export function saveLastRoom(code, role) { ls.set(LSK.last, JSON.stringify({ code, role, t: Date.now() })); }
export function forgetRoom() { ls.del(LSK.last); }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export class Net {
  constructor() { this.peer = null; this.conn = null; this.handlers = {}; this.role = null; this.code = null; this.open = false; this.closed = false; this.stats = { sent: 0, recv: 0 };
    this.mic = null; this.micOn = false; this.hear = ls.get(LSK.hear) !== '0'; this.partnerMic = false; this.outCall = null; this.inCall = null; this.audio = null; this.voiceErr = ''; }
  on(evt, fn) { (this.handlers[evt] ||= []).push(fn); return () => { this.handlers[evt] = (this.handlers[evt] || []).filter((f) => f !== fn); }; }
  emit(evt, data) { (this.handlers[evt] || []).slice().forEach((f) => f(data)); }

  async _peer(id) {
    const { Peer } = await import('peerjs');
    return new Promise((res, rej) => {
      const p = id ? new Peer(id, PEER_OPTS) : new Peer(PEER_OPTS);
      const to = setTimeout(() => { rej(new Error('Tempo esgotado ao conectar ao servidor de sinalização')); try { p.destroy(); } catch { /* */ } }, 12000);
      p.on('open', () => { clearTimeout(to); res(p); });
      p.on('error', (e) => { clearTimeout(to); rej(e); });
    });
  }
  _setupPeer(p) {
    p.on('call', (call) => this._incoming(call));
    p.on('disconnected', () => { if (!this.closed) setTimeout(() => { try { if (!this.closed && p.disconnected && !p.destroyed) p.reconnect(); } catch { /* */ } }, 1500); });
  }
  _wire(conn) {
    this.conn = conn;
    conn.on('open', () => { if (this.conn !== conn) return; this.open = true; this.lastRecv = Date.now(); this._beat(); this.emit('open'); if (this.micOn) setTimeout(() => this._call(), 600); });
    conn.on('data', (d) => { this.stats.recv++; this.lastRecv = Date.now(); if (d && d.type === 'hb') return; if (d && d.type === 'vc') { this.partnerMic = !!d.on; this.emit('voice'); } this.emit('message', d); });
    conn.on('close', () => this._lost(conn));
    conn.on('error', (e) => this.emit('error', e));
  }
  _lost(conn) {
      if (this.conn !== conn || conn._lost) return; conn._lost = true; const was = this.open; this.open = false; this.partnerMic = false; this.emit('voice');
      if (was) this.emit('close');
      if (this.role === 'guest' && !this.closed) this._retry();
  }
  // batimento: a cada 2 s um sinal curto; 9 s sem nada do outro lado = conexão caiu
  _beat() {
    if (this.hb) return;
    this.hb = setInterval(() => {
      if (this.closed) { clearInterval(this.hb); return; }
      if (!this.open || !this.conn) return;
      if (Date.now() - (this.lastRecv || Date.now()) > 9000) { const c = this.conn; try { c.close(); } catch { /* */ } this._lost(c); return; }
      this.send({ type: 'hb' });
    }, 2000);
  }

  // Cria (ou reabre) a sala. Se o próprio código ainda estiver preso no servidor (página recarregada), tenta de novo.
  async host(code) {
    this.role = 'host'; this.code = code;
    for (let k = 0; ; k++) {
      try { this.peer = await this._peer(PREFIX + code); break; }
      catch (e) {
        if (e?.type === 'unavailable-id' && k < 7) { this.emit('status', 'Reabrindo a sala…'); await sleep(2500); continue; }
        if (e?.type === 'unavailable-id') throw new Error('Essa sala já está aberta em outra aba ou aparelho.');
        throw new Error(friendly(e));
      }
    }
    this._setupPeer(this.peer);
    this.peer.on('connection', (conn) => {
      // já tem parceiro ativo: sala cheia. Se o antigo está mudo há um tempo, é ele voltando: troca.
      if (this.conn && this.open && Date.now() - (this.lastRecv || 0) < 5000) { conn.on('open', () => { conn.send({ type: 'full' }); setTimeout(() => conn.close(), 300); }); return; }
      if (this.conn && this.open) { const old = this.conn; this._lost(old); try { old.close(); } catch { /* */ } }
      this._wire(conn);
    });
    saveLastRoom(code, 'host');
    return this;
  }

  // Entra numa sala existente. Resolve quando o canal de dados abre.
  async join(code) {
    this.role = 'guest'; this.code = code;
    try { this.peer = await this._peer(null); } catch (e) { throw new Error(friendly(e)); }
    this._setupPeer(this.peer);
    await this._connect(15000).catch((e) => { throw new Error(e?.type === 'peer-unavailable' ? 'Sala não encontrada (o anfitrião ainda não abriu a sala ou o código está errado).' : friendly(e)); });
    saveLastRoom(code, 'guest');
    return this;
  }
  _connect(ms) {
    return new Promise((res, rej) => {
      const p = this.peer, conn = p.connect(PREFIX + this.code, { reliable: true, serialization: 'json' });
      const done = (ok, e) => { clearTimeout(to); p.off('error', onErr); if (ok) res(this); else { try { conn.close(); } catch { /* */ } rej(e || new Error('timeout')); } };
      const onErr = (e) => done(false, e);
      const to = setTimeout(() => done(false), ms);
      p.on('error', onErr);
      this._wire(conn); conn.on('open', () => done(true));
    });
  }
  // convidado: conexão caiu → tenta voltar sozinho (o anfitrião pode estar recarregando a página)
  async _retry() {
    if (this.retrying) return; this.retrying = true; this.emit('status', 'reconnecting');
    while (!this.closed && !this.open) {
      try {
        if (!this.peer || this.peer.destroyed) { this.peer = await this._peer(null); this._setupPeer(this.peer); }
        else if (this.peer.disconnected) { this.peer.reconnect(); await sleep(1500); }
        await this._connect(8000);
      } catch { await sleep(3000); }
    }
    this.retrying = false;
  }

  send(obj) { if (this.conn && this.open) { try { this.conn.send(obj); this.stats.sent++; } catch { /* canal fechando */ } } }
  close() { this.closed = true; clearInterval(this.hb); this.setMic(false, true); try { this.inCall?.close(); } catch { /* */ } try { this.conn?.close(); } catch { /* */ } try { this.peer?.destroy(); } catch { /* */ } this.open = false; if (this.audio) { this.audio.srcObject = null; this.audio = null; } this.handlers = {}; }

  // ---------------------------------------------------------------- voz (só áudio, econômica)
  partnerId() { return this.role === 'host' ? this.conn?.peer : PREFIX + this.code; }
  async setMic(on, quiet = false) {
    if (!on) {
      this.micOn = false; try { this.outCall?.close(); } catch { /* */ } this.outCall = null;
      this.mic?.getTracks().forEach((t) => t.stop()); this.mic = null; this.micAn = null;
      if (!quiet) { ls.set(LSK.mic, '0'); this.send({ type: 'vc', on: false }); this.emit('voice'); }
      return true;
    }
    try {
      this.voiceErr = '';
      if (!navigator.mediaDevices?.getUserMedia) throw { name: 'NoApi' };
      if (!this.mic) {
        try { this.mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } }); }
        catch (e) { if (e?.name === 'NotAllowedError' || e?.name === 'NotFoundError') throw e; this.mic = await navigator.mediaDevices.getUserMedia({ audio: true }); } // aparelho que não aceita as opções: tenta o padrão
        this.micAn = this._meter(this.mic);
      }
      this.micOn = true; ls.set(LSK.mic, '1'); this._call(); this.emit('voice'); return true;
    } catch (e) {
      this.micOn = false; this.voiceErr = e?.name === 'NotAllowedError' ? 'Microfone bloqueado. Toque no cadeado ao lado do endereço do site, permita o microfone e tente de novo.' : e?.name === 'NotFoundError' ? 'Nenhum microfone encontrado neste aparelho.' : e?.name === 'NoApi' ? 'Este navegador não permite microfone aqui (abra pelo endereço https do jogo).' : 'Não foi possível usar o microfone.'; this.emit('voice'); setTimeout(() => { this.voiceErr = ''; this.emit('voice'); }, 9000); return false;
    }
  }
  _call() {
    if (!this.mic || !this.open || !this.peer) return; const id = this.partnerId(); if (!id) return;
    try { this.outCall?.close(); } catch { /* */ }
    const call = this.peer.call(id, this.mic); this.outCall = call; this.send({ type: 'vc', on: true });
    // limita a taxa de envio da voz (~24 kbps): conversa clara gastando pouco
    setTimeout(() => { try { call.peerConnection?.getSenders().forEach((s) => { const p = s.getParameters(); p.encodings = [{ ...(p.encodings?.[0] || {}), maxBitrate: 24000 }]; s.setParameters(p).catch(() => {}); }); } catch { /* */ } }, 1500);
  }
  _incoming(call) {
    try { this.inCall?.close(); } catch { /* */ } this.inCall = call;
    call.answer(this.mic || silentStream());
    call.on('stream', (st) => {
      if (!this.audio) { this.audio = new Audio(); this.audio.autoplay = true; (this.audio as any).playsInline = true; }
      this.audio.srcObject = st; this.audio.muted = !this.hear; this._play();
      this.partnerAn = this._meter(st); this.partnerMic = true; this.emit('voice');
    });
  }
  // o navegador pode bloquear som que começa sozinho: aí pede um toque no 🎧
  _play() { if (!this.audio) return; this.audio.play().then(() => { if (this.needTap) { this.needTap = false; this.voiceErr = ''; this.emit('voice'); } }).catch(() => { this.needTap = true; this.voiceErr = 'Toque no 🎧 para ouvir o parceiro.'; this.emit('voice'); }); }
  setHear(on) {
    if (this.needTap && !on) on = true; // primeiro toque depois do bloqueio: libera o som
    this.hear = on; ls.set(LSK.hear, on ? '1' : '0'); if (this.audio) { this.audio.muted = !on; if (on) this._play(); } try { this._ac?.resume(); } catch { /* */ } this.emit('voice');
  }
  // medidor de volume (barrinha no botão): mostra que o microfone está captando e quando o parceiro fala
  _meter(stream) {
    try { const ac = (this._ac ||= new AudioContext()); ac.resume?.(); const an = ac.createAnalyser(); an.fftSize = 256; ac.createMediaStreamSource(stream).connect(an); return an; } catch { return null; }
  }
  level(which) {
    const an = which === 'mic' ? (this.micOn && this.micAn) : (this.hear && this.partnerAn); if (!an) return 0;
    const d = (this._lvl ||= new Uint8Array(256)); an.getByteTimeDomainData(d); let m = 0; for (let i = 0; i < d.length; i++) { const v = Math.abs(d[i] - 128); if (v > m) m = v; } return Math.min(1, m / 64);
  }
  wantsMic() { return ls.get(LSK.mic) === '1'; }
}

// trilha de áudio muda (para responder a uma chamada sem ligar o próprio microfone)
let SILENT = null;
function silentStream() {
  if (SILENT) return SILENT;
  try { const ac = new AudioContext(), d = ac.createMediaStreamDestination(); const o = ac.createConstantSource(); o.offset.value = 0; o.connect(d); o.start(); SILENT = d.stream; } catch { SILENT = new MediaStream(); }
  return SILENT;
}

function friendly(e) {
  const t = e?.type || '';
  if (t === 'browser-incompatible') return 'Seu navegador não suporta WebRTC.';
  if (t === 'network' || t === 'server-error' || t === 'socket-error') return 'Falha de rede ao contatar o servidor de salas.';
  return e?.message || 'Erro de conexão.';
}
