// =====================================================================================
// Worker do site: entrega o jogo (arquivos de dist/) e a API dos jogadores em /api/*.
//  • Cadastro só com apelido + PIN de 4 números (o PIN serve para entrar em outro aparelho)
//  • Lista de jogadores (quem está online), amigos (pedido → aceitar) e convites para jogar
//  • O jogo em si continua direto entre os aparelhos (WebRTC): aqui só passam nomes e convites
// Tabelas no D1 (banco "arenaverde"): ar_users, ar_friends, ar_invites (veja worker/schema.sql)
// =====================================================================================

const ONLINE_S = 45;      // visto nos últimos 45 s = online
const TOUCH_S = 20;       // grava "visto agora" no máximo a cada 20 s (economiza escrita no banco)
const INVITE_S = 120;     // convite vale 2 minutos

const now = () => Math.floor(Date.now() / 1000);
const json = (data, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
const err = (msg, status = 400) => json({ error: msg }, status);
const NICK_RE = /^[A-Za-z0-9_]{3,16}$/;

async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const newToken = () => [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');
const pinHash = (nick, pin) => sha('arenaverde:' + nick.toLowerCase() + ':' + pin);
const pub = (u, t) => ({ id: u.id, nick: u.nick, online: t - u.last_seen <= ONLINE_S, status: u.status || '', tank: u.tank || '' });

async function me(env, token) {
  if (typeof token !== 'string' || token.length < 20) return null;
  return env.DB.prepare('SELECT * FROM ar_users WHERE token = ?').bind(token).first();
}

async function register(env, b) {
  const nick = String(b.nick || '').trim(), pin = String(b.pin || '');
  if (!NICK_RE.test(nick)) return err('O apelido precisa ter de 3 a 16 letras ou números (sem espaço).');
  if (!/^\d{4}$/.test(pin)) return err('O PIN precisa ter 4 números.');
  const ex = await env.DB.prepare('SELECT id FROM ar_users WHERE nick_lc = ?').bind(nick.toLowerCase()).first();
  if (ex) return err('Esse apelido já existe. Escolha outro (ou entre com o PIN, se for seu).', 409);
  const token = newToken(), t = now();
  await env.DB.prepare('INSERT INTO ar_users (nick, nick_lc, pin_hash, token, last_seen, created_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(nick, nick.toLowerCase(), await pinHash(nick, pin), token, t, t).run();
  const u = await me(env, token);
  return json({ token, me: pub(u, t) });
}

async function login(env, b) {
  const nick = String(b.nick || '').trim(), pin = String(b.pin || '');
  const u = await env.DB.prepare('SELECT * FROM ar_users WHERE nick_lc = ?').bind(nick.toLowerCase()).first();
  if (!u || u.pin_hash !== (await pinHash(u.nick, pin))) return err('Apelido ou PIN errado.', 401);
  return json({ token: u.token, me: pub(u, now()) });
}

// Chamado a cada poucos segundos pelo jogo: marca "online" e devolve tudo que a tela precisa
async function state(env, b) {
  const u = await me(env, b.token); if (!u) return err('Sessão inválida.', 401);
  const t = now(), status = b.status === 'jogando' ? 'jogando' : 'livre', tank = String(b.tank || '').slice(0, 20);
  if (t - u.last_seen >= TOUCH_S || u.status !== status || u.tank !== tank) {
    await env.DB.prepare('UPDATE ar_users SET last_seen = ?, status = ?, tank = ? WHERE id = ?').bind(t, status, tank, u.id).run();
    u.last_seen = t; u.status = status; u.tank = tank;
  }
  const [users, rel, inv, rep] = await env.DB.batch([
    env.DB.prepare('SELECT id, nick, status, tank, last_seen FROM ar_users ORDER BY last_seen DESC LIMIT 300'),
    env.DB.prepare('SELECT a, b, state FROM ar_friends WHERE a = ? OR b = ?').bind(u.id, u.id),
    env.DB.prepare("SELECT i.id, i.room, i.mission, u.id AS fid, u.nick FROM ar_invites i JOIN ar_users u ON u.id = i.from_id WHERE i.to_id = ? AND i.state = 'pending' AND i.created_at > ? ORDER BY i.id DESC LIMIT 5").bind(u.id, t - INVITE_S),
    env.DB.prepare("SELECT i.id, i.state, u.nick FROM ar_invites i JOIN ar_users u ON u.id = i.to_id WHERE i.from_id = ? AND i.state IN ('accepted', 'rejected') AND i.created_at > ? ORDER BY i.id DESC LIMIT 5").bind(u.id, t - INVITE_S),
  ]);
  const byId = new Map(users.results.map((x) => [x.id, x]));
  const friends = [], incoming = [], outgoing = [];
  for (const r of rel.results) {
    const other = r.a === u.id ? r.b : r.a, o = byId.get(other); if (!o) continue;
    if (r.state === 'ok') friends.push(pub(o, t));
    else if (r.b === u.id) incoming.push(pub(o, t));
    else outgoing.push(o.id);
  }
  const players = users.results.filter((x) => x.id !== u.id).map((x) => pub(x, t)).sort((p, q) => (q.online - p.online) || p.nick.localeCompare(q.nick));
  return json({ me: pub(u, t), players, friends, incoming, outgoing, invites: inv.results.map((i) => ({ id: i.id, room: i.room, mission: i.mission, from: { id: i.fid, nick: i.nick } })), replies: rep.results });
}

async function friend(env, b) {
  const u = await me(env, b.token); if (!u) return err('Sessão inválida.', 401);
  const to = Number(b.to); if (!Number.isInteger(to) || to === u.id) return err('Jogador inválido.');
  const o = await env.DB.prepare('SELECT id FROM ar_users WHERE id = ?').bind(to).first(); if (!o) return err('Jogador não encontrado.', 404);
  const mine = await env.DB.prepare('SELECT * FROM ar_friends WHERE a = ? AND b = ?').bind(u.id, to).first();
  const theirs = await env.DB.prepare('SELECT * FROM ar_friends WHERE a = ? AND b = ?').bind(to, u.id).first();
  const t = now();
  switch (b.action) {
    case 'add':
      if (theirs) { await env.DB.prepare("UPDATE ar_friends SET state = 'ok' WHERE a = ? AND b = ?").bind(to, u.id).run(); return json({ ok: true, state: 'ok' }); } // ele já tinha pedido: viram amigos
      if (!mine) await env.DB.prepare("INSERT INTO ar_friends (a, b, state, created_at) VALUES (?, ?, 'pending', ?)").bind(u.id, to, t).run();
      return json({ ok: true, state: mine ? mine.state : 'pending' });
    case 'accept':
      if (!theirs) return err('Não há pedido desse jogador.');
      await env.DB.prepare("UPDATE ar_friends SET state = 'ok' WHERE a = ? AND b = ?").bind(to, u.id).run(); return json({ ok: true, state: 'ok' });
    case 'reject': case 'remove':
      await env.DB.prepare('DELETE FROM ar_friends WHERE (a = ? AND b = ?) OR (a = ? AND b = ?)').bind(u.id, to, to, u.id).run(); return json({ ok: true });
  }
  return err('Ação inválida.');
}

async function invite(env, b) {
  const u = await me(env, b.token); if (!u) return err('Sessão inválida.', 401);
  const to = Number(b.to), room = String(b.room || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  if (!room) return err('Sala inválida.');
  const f = await env.DB.prepare("SELECT 1 FROM ar_friends WHERE state = 'ok' AND ((a = ? AND b = ?) OR (a = ? AND b = ?))").bind(u.id, to, to, u.id).first();
  if (!f) return err('Só dá para chamar quem é seu amigo.', 403);
  const t = now();
  await env.DB.batch([
    env.DB.prepare("UPDATE ar_invites SET state = 'old' WHERE from_id = ? AND to_id = ? AND state = 'pending'").bind(u.id, to),
    env.DB.prepare('INSERT INTO ar_invites (from_id, to_id, room, mission, created_at) VALUES (?, ?, ?, ?, ?)').bind(u.id, to, room, String(b.mission || '').slice(0, 20), t),
    env.DB.prepare('DELETE FROM ar_invites WHERE created_at < ?').bind(t - 3600),
  ]);
  return json({ ok: true });
}

async function answer(env, b) {
  const u = await me(env, b.token); if (!u) return err('Sessão inválida.', 401);
  const i = await env.DB.prepare("SELECT * FROM ar_invites WHERE id = ? AND to_id = ?").bind(Number(b.id), u.id).first();
  if (!i) return err('Convite não encontrado.', 404);
  if (i.state !== 'pending' || now() - i.created_at > INVITE_S) return err('Esse convite expirou.', 410);
  await env.DB.prepare('UPDATE ar_invites SET state = ? WHERE id = ?').bind(b.accept ? 'accepted' : 'rejected', i.id).run();
  return json({ ok: true, room: i.room, mission: i.mission });
}

const ROUTES = { '/api/register': register, '/api/login': login, '/api/state': state, '/api/friend': friend, '/api/invite': invite, '/api/invite/answer': answer };

export async function handleApi(request, env) {
  const url = new URL(request.url);
  if (url.pathname === '/api/health') return json({ ok: true, db: !!env.DB });
  const fn = ROUTES[url.pathname]; if (!fn) return err('Rota não encontrada.', 404);
  if (request.method !== 'POST') return err('Use POST.', 405);
  if (!env.DB) return err('Banco de dados não configurado.', 503);
  let body; try { body = await request.json(); } catch { return err('JSON inválido.'); }
  try { return await fn(env, body || {}); } catch (e) { return err('Erro no servidor: ' + (e && e.message || e), 500); }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) return handleApi(request, env);
    return env.ASSETS.fetch(request);
  },
};
