// Arena Verde — Cloudflare Worker
// Serve o jogo (pasta public/) e a API que salva tudo no banco D1 "arenaverde".
//
// Rotas:
//   POST /api/players        { nome, apelido }                         -> { id, token }
//   GET  /api/progress       (cabeçalhos do jogador)                   -> { progresso, cartas }
//   PUT  /api/progress       { wave_atual, moedas, pontuacao }
//   POST /api/unlock         { carta_id }
//   POST /api/ranking        { pontuacao, wave_maxima, zumbis_mortos }
//   GET  /api/ranking                                                  -> { ranking: top 10 }
//
// Rotas que mudam dados de um jogador pedem os cabeçalhos x-player-id e x-player-token.
// O token é criado aqui e fica guardado só no aparelho do jogador.

const CARTAS = new Set(["rifle", "grenade", "tank", "missile", "mine", "wire", "mg", "mortar"]);

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

const int = (v, min, max) => {
  const n = Math.floor(Number(v));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
};
const clean = (s, max) =>
  String(s || "")
    .replace(/[\u0000-\u001f<>]/g, "")
    .trim()
    .slice(0, max);

async function body(request) {
  try {
    return await request.json();
  } catch {
    return null;
  }
}

// Confere id + token do jogador
async function auth(request, env) {
  const id = int(request.headers.get("x-player-id"), 1, 1e12);
  const token = request.headers.get("x-player-token") || "";
  if (!id || token.length < 20) return null;
  const row = await env.DB.prepare("SELECT id FROM players WHERE id = ?1 AND token = ?2").bind(id, token).first();
  return row ? id : null;
}

async function api(request, env, path) {
  const m = request.method;

  if (path === "players" && m === "POST") {
    const b = await body(request);
    const apelido = clean(b && b.apelido, 12)
      .toUpperCase()
      .replace(/[^A-Z0-9 _-]/g, "");
    if (!apelido) return json({ error: "apelido obrigatório" }, 400);
    const nome = clean(b.nome, 30);
    const token = crypto.randomUUID() + crypto.randomUUID();
    const r = await env.DB.prepare("INSERT INTO players (nome, apelido, token) VALUES (?1, ?2, ?3)")
      .bind(nome, apelido, token)
      .run();
    return json({ id: r.meta.last_row_id, token }, 201);
  }

  if (path === "ranking" && m === "GET") {
    const { results } = await env.DB.prepare(
      `SELECT p.apelido, r.pontuacao, r.wave_maxima, r.zumbis_mortos, r.data
         FROM ranking r JOIN players p ON p.id = r.player_id
        ORDER BY r.pontuacao DESC, r.id ASC LIMIT 10`,
    ).all();
    return json({ ranking: results });
  }

  // daqui em diante: precisa ser o próprio jogador
  const pid = await auth(request, env);
  if (!pid) return json({ error: "jogador não autenticado" }, 401);

  if (path === "progress" && m === "GET") {
    const progresso = await env.DB.prepare("SELECT wave_atual, moedas, pontuacao FROM progresso WHERE player_id = ?1")
      .bind(pid)
      .first();
    const { results } = await env.DB.prepare("SELECT carta_id FROM cartas_desbloqueadas WHERE player_id = ?1")
      .bind(pid)
      .all();
    return json({ progresso, cartas: results.map((r) => r.carta_id) });
  }

  if (path === "progress" && m === "PUT") {
    const b = await body(request);
    const w = int(b && b.wave_atual, 1, 11),
      mo = int(b && b.moedas, 0, 1e7),
      pt = int(b && b.pontuacao, 0, 1e8);
    if (w == null || mo == null || pt == null) return json({ error: "dados inválidos" }, 400);
    await env.DB.prepare(
      `INSERT INTO progresso (player_id, wave_atual, moedas, pontuacao, updated_at) VALUES (?1, ?2, ?3, ?4, datetime('now'))
       ON CONFLICT(player_id) DO UPDATE SET wave_atual = ?2, moedas = ?3, pontuacao = ?4, updated_at = datetime('now')`,
    )
      .bind(pid, w, mo, pt)
      .run();
    await env.DB.prepare("UPDATE players SET nivel = MAX(nivel, ?2) WHERE id = ?1").bind(pid, w).run();
    return json({ ok: true });
  }

  if (path === "unlock" && m === "POST") {
    const b = await body(request);
    const carta = clean(b && b.carta_id, 20);
    if (!CARTAS.has(carta)) return json({ error: "carta inválida" }, 400);
    await env.DB.prepare("INSERT OR IGNORE INTO cartas_desbloqueadas (player_id, carta_id) VALUES (?1, ?2)")
      .bind(pid, carta)
      .run();
    return json({ ok: true });
  }

  if (path === "ranking" && m === "POST") {
    const b = await body(request);
    const pt = int(b && b.pontuacao, 0, 1e8),
      w = int(b && b.wave_maxima, 0, 10),
      k = int(b && b.zumbis_mortos, 0, 1e6);
    if (pt == null || w == null || k == null) return json({ error: "dados inválidos" }, 400);
    await env.DB.prepare(
      "INSERT INTO ranking (player_id, pontuacao, wave_maxima, zumbis_mortos) VALUES (?1, ?2, ?3, ?4)",
    )
      .bind(pid, pt, w, k)
      .run();
    await env.DB.prepare("UPDATE players SET nivel = MAX(nivel, ?2) WHERE id = ?1").bind(pid, w).run();
    return json({ ok: true }, 201);
  }

  return json({ error: "rota não encontrada" }, 404);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/tank-lobby") {
      const id = env.TANK_LOBBY.idFromName("public");
      return env.TANK_LOBBY.get(id).fetch(request);
    }
    const roomMatch = url.pathname.match(/^\/api\/tank-room\/([a-zA-Z0-9_-]{6,32})$/);
    if (roomMatch) {
      const id = env.TANK_ROOMS.idFromName(roomMatch[1]);
      return env.TANK_ROOMS.get(id).fetch(request);
    }
    if (url.pathname.startsWith("/api/")) {
      try {
        return await api(request, env, url.pathname.slice(5));
      } catch (e) {
        return json({ error: "erro interno" }, 500);
      }
    }
    return env.ASSETS.fetch(request);
  },
};


// Sala efêmera de cooperação online (máximo de dois jogadores).
export class TankRoom {
  constructor(state, env) { this.state = state; this.env = env; }
  async fetch(request) {
    if (request.headers.get("Upgrade") !== "websocket") return new Response("WebSocket required", { status: 426 });
    const sockets = this.state.getWebSockets();
    if (sockets.length >= 2) return new Response("Sala cheia", { status: 409 });
    const pair = new WebSocketPair(), client = pair[0], server = pair[1];
    const role = sockets.length === 0 ? "host" : "guest";
    this.state.acceptWebSocket(server);
    server.serializeAttachment({ role, ready: false });
    server.send(JSON.stringify({ type: "joined", role }));
    const peerReady = sockets.some(peer => (peer.deserializeAttachment() || {}).ready);
    server.send(JSON.stringify({ type: "ready-state", peerReady }));
    for (const peer of sockets) peer.send(JSON.stringify({ type: "peer-joined" }));
    return new Response(null, { status: 101, webSocket: client });
  }
  webSocketMessage(ws, message) {
    let data; try { data = JSON.parse(message); } catch { return; }
    const own = ws.deserializeAttachment() || {};
    const peers = this.state.getWebSockets().filter(peer => peer !== ws);
    if (data.type === "ready") {
      own.ready = !!data.ready; ws.serializeAttachment(own);
      const all = this.state.getWebSockets();
      const peerReady = all.some(peer => peer !== ws && (peer.deserializeAttachment() || {}).ready);
      ws.send(JSON.stringify({ type: "ready-state", peerReady }));
      for (const peer of peers) peer.send(JSON.stringify({ type: "ready-state", peerReady: own.ready }));
      return;
    }
    if (data.type === "start-request") {
      const all = this.state.getWebSockets();
      if (own.role !== "host" || all.length !== 2 || !all.every(peer => (peer.deserializeAttachment() || {}).ready)) return;
      for (const peer of all) peer.send(JSON.stringify({ type: "start" }));
      return;
    }
    if (data.type === "input" || data.type === "snapshot" || data.type === "ended") {
      const payload = JSON.stringify(data);
      for (const peer of peers) peer.send(payload);
    }
  }
  webSocketClose(ws) {
    for (const peer of this.state.getWebSockets()) if (peer !== ws) peer.send(JSON.stringify({ type: "peer-left" }));
  }
  webSocketError(ws) { this.webSocketClose(ws); }
}


// Sala pública do Modo Tanque: dois jogadores ativos, espectadores e fila.
export class TankLobby {
  constructor(state, env) { this.state=state; this.env=env; this.started=false; this.lastSnapshot=null; this.ready=state.blockConcurrencyWhile(async()=>{this.started=!!(await state.storage.get("started"));}); }
  sockets(){ return this.state.getWebSockets(); }
  attachment(ws){ return ws.deserializeAttachment()||{}; }
  counts(){ const all=this.sockets(),players=all.filter(s=>["host","guest"].includes(this.attachment(s).role));return {playerCount:players.length,spectatorCount:all.length-players.length,queueCount:all.filter(s=>this.attachment(s).queued).length}; }
  sendState(ws){const a=this.attachment(ws);try{ws.send(JSON.stringify({type:"room-state",...this.counts(),queued:!!a.queued,started:this.started}));}catch{}}
  broadcast(data,filter=()=>true){const p=JSON.stringify(data);for(const ws of this.sockets())if(filter(this.attachment(ws),ws))try{ws.send(p);}catch{}}
  assignQueue(){
    if(this.started)return;
    const all=this.sockets(),players=all.filter(s=>["host","guest"].includes(this.attachment(s).role));
    let slots=["host","guest"].filter(role=>!players.some(s=>this.attachment(s).role===role));
    const waiting=all.filter(s=>{const a=this.attachment(s);return a.role==="spectator"&&a.queued;});
    for(const ws of waiting){const role=slots.shift();if(!role)break;const a=this.attachment(ws);a.role=role;a.queued=false;a.ready=false;ws.serializeAttachment(a);try{ws.send(JSON.stringify({type:"role",role,...this.counts(),message:role==="host"?"Você assumiu a próxima partida.":"Você entrou como segundo jogador."}));}catch{}}
    for(const ws of all)this.sendState(ws);
  }
  async fetch(request){
    await this.ready;
    if(request.headers.get("Upgrade")!=="websocket")return new Response("WebSocket required",{status:426});
    const pair=new WebSocketPair(),client=pair[0],server=pair[1];this.state.acceptWebSocket(server);server.serializeAttachment({role:"spectator",queued:false,ready:false});
    server.send(JSON.stringify({type:"joined",role:"spectator",...this.counts()}));
    if(this.lastSnapshot)server.send(this.lastSnapshot);if(this.started)this.broadcast({type:"snapshot-request"},a=>a.role==="host");
    this.sendState(server);return new Response(null,{status:101,webSocket:client});
  }
  async webSocketMessage(ws,message){
    await this.ready;
    let m;try{m=JSON.parse(message);}catch{return;}
    const a=this.attachment(ws),all=this.sockets(),host=all.find(s=>this.attachment(s).role==="host");
    if(m.type==="queue"){a.queued=true;ws.serializeAttachment(a);this.assignQueue();return;}
    if(m.type==="ready"){a.ready=!!m.ready;ws.serializeAttachment(a);this.sendState(ws);return;}
    if(m.type==="start-request"&&a.role==="host"&&!this.started){
      this.started=true;await this.state.storage.put("started",true);this.lastSnapshot=null;this.broadcast({type:"start",...this.counts()},x=>x.role==="host"||x.role==="guest");for(const s of all)this.sendState(s);return;
    }
    if(m.type==="input"&&a.role==="guest"&&host){try{host.send(JSON.stringify(m));}catch{}return;}
    if(m.type==="snapshot"&&a.role==="host"){this.lastSnapshot=JSON.stringify(m);this.broadcast(m,(_x,s)=>s!==ws);return;}
    if(m.type==="snapshot-request"&&a.role==="spectator"&&host){try{host.send(JSON.stringify({type:"snapshot-request"}));}catch{}return;}
    if(m.type==="eliminated"){if(a.role==="guest"){a.role="spectator";ws.serializeAttachment(a);if(host)try{host.send(JSON.stringify({type:"player-left"}));}catch{}}this.broadcast({type:"eliminated",slot:m.slot||0},x=>x.role==="spectator");for(const s of this.sockets())this.sendState(s);return;}
    if(m.type==="ended"&&a.role==="host"){this.started=false;await this.state.storage.put("started",false);this.lastSnapshot=null;for(const s of all){const x=this.attachment(s);x.role="spectator";x.ready=false;s.serializeAttachment(x);}this.broadcast({type:"ended",won:!!m.won});this.assignQueue();return;}
  }
  async webSocketClose(ws){
    await this.ready;
    const a=this.attachment(ws),all=this.sockets();
    if(a.role==="host"&&this.started){this.started=false;await this.state.storage.put("started",false);this.lastSnapshot=null;this.broadcast({type:"ended",won:false});for(const s of all){const x=this.attachment(s);x.role="spectator";x.ready=false;s.serializeAttachment(x);}this.assignQueue();}
    else if(a.role==="host"){for(const s of all){const x=this.attachment(s);if(x.role==="guest"){x.role="spectator";x.ready=false;s.serializeAttachment(x);try{s.send(JSON.stringify({type:"role",role:"spectator",...this.counts(),message:"O jogador 1 saiu. Você pode assistir ou entrar na fila."}));}catch{}}}this.assignQueue();}
    else if(a.role==="guest"){const host=all.find(s=>this.attachment(s).role==="host");if(host)try{host.send(JSON.stringify({type:"player-left"}));}catch{}}
    this.assignQueue();for(const s of this.sockets())this.sendState(s);
  }
  webSocketError(ws){this.webSocketClose(ws);}
}
