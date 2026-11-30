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

export class Net {
  constructor() { this.peer = null; this.conn = null; this.handlers = {}; this.role = null; this.code = null; this.open = false; this.stats = { sent: 0, recv: 0 }; }
  on(evt, fn) { (this.handlers[evt] ||= []).push(fn); return () => { this.handlers[evt] = this.handlers[evt].filter((f) => f !== fn); }; }
  emit(evt, data) { (this.handlers[evt] || []).forEach((f) => f(data)); }

  async _peer(id) {
    const { Peer } = await import('peerjs');
    return new Promise((res, rej) => {
      const p = id ? new Peer(id, PEER_OPTS) : new Peer(PEER_OPTS);
      const to = setTimeout(() => rej(new Error('Tempo esgotado ao conectar ao servidor de sinalização')), 12000);
      p.on('open', () => { clearTimeout(to); res(p); });
      p.on('error', (e) => { clearTimeout(to); rej(e); });
    });
  }
  _wire(conn) {
    this.conn = conn;
    conn.on('open', () => { this.open = true; this.emit('open'); });
    conn.on('data', (d) => { this.stats.recv++; this.emit('message', d); });
    conn.on('close', () => { this.open = false; this.emit('close'); });
    conn.on('error', (e) => this.emit('error', e));
  }

  // Cria a sala. Resolve quando o servidor de sinalização aceita o código.
  async host(code) {
    this.role = 'host'; this.code = code;
    try { this.peer = await this._peer(PREFIX + code); }
    catch (e) { if (e?.type === 'unavailable-id') throw new Error('Código de sala em uso. Tente outro.'); throw new Error(friendly(e)); }
    this.peer.on('connection', (conn) => {
      if (this.conn && this.open) { conn.on('open', () => { conn.send({ type: 'full' }); setTimeout(() => conn.close(), 300); }); return; }
      this._wire(conn);
    });
    this.peer.on('disconnected', () => { try { this.peer.reconnect(); } catch { /* */ } });
    return this;
  }

  // Entra numa sala existente. Resolve quando o canal de dados abre.
  async join(code) {
    this.role = 'guest'; this.code = code;
    try { this.peer = await this._peer(null); } catch (e) { throw new Error(friendly(e)); }
    return new Promise((res, rej) => {
      const to = setTimeout(() => rej(new Error('Não foi possível conectar à sala. Confira o código.')), 15000);
      this.peer.on('error', (e) => { clearTimeout(to); rej(new Error(e?.type === 'peer-unavailable' ? 'Sala não encontrada (o anfitrião fechou ou o código está errado).' : friendly(e))); });
      const conn = this.peer.connect(PREFIX + code, { reliable: true, serialization: 'json' });
      this._wire(conn);
      conn.on('open', () => { clearTimeout(to); res(this); });
    });
  }

  send(obj) { if (this.conn && this.open) { try { this.conn.send(obj); this.stats.sent++; } catch { /* canal fechando */ } } }
  close() { try { this.conn?.close(); } catch { /* */ } try { this.peer?.destroy(); } catch { /* */ } this.open = false; this.handlers = {}; }
}

function friendly(e) {
  const t = e?.type || '';
  if (t === 'browser-incompatible') return 'Seu navegador não suporta WebRTC.';
  if (t === 'network' || t === 'server-error' || t === 'socket-error') return 'Falha de rede ao contatar o servidor de salas.';
  return e?.message || 'Erro de conexão.';
}
