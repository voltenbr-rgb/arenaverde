// =====================================================================
// Cloudflare Worker — API do jogo (Workers + D1)
//
//   POST /api/matches                 salva uma partida (MatchPayload do GameStateAPI)
//   GET  /api/leaderboard?mission=&tank=&limit=   ranking (melhor partida por jogador)
//   GET  /api/players/:id/stats       estatísticas de um jogador
//   GET  /api/health                  verificação simples
//
// Binding esperado no wrangler.toml:  [[d1_databases]] binding = "DB"
// Variável opcional: ALLOWED_ORIGIN (ex.: https://seujogo.pages.dev). Padrão: "*".
// =====================================================================

const json = (data, status, env) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(env) } });

function cors(env) {
  return {
    'Access-Control-Allow-Origin': env.ALLOWED_ORIGIN || '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

const RESULTS = new Set(['victory', 'defeat', 'running']);
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const int = (v, min, max) => (Number.isFinite(v) ? Math.max(min, Math.min(max, Math.round(v))) : null);

// Validação + checagem de sanidade (evita pontuações absurdas enviadas manualmente).
function validate(p) {
  if (!p || typeof p !== 'object') return { error: 'payload inválido' };
  const m = {
    playerId: str(p.playerId, 64),
    playerName: str(p.playerName, 24) || 'Comandante',
    mission: str(p.mission, 64),
    tank: str(p.tank, 40),
    result: RESULTS.has(p.result) ? p.result : null,
    score: int(p.score, 0, 10_000_000),
    timeSeconds: int(p.timeSeconds, 0, 86_400),
    kills: int(p.kills, 0, 100_000),
    rescued: int(p.rescued, 0, 100),
    equipment: Array.isArray(p.unlockedEquipment) ? p.unlockedEquipment.slice(0, 30).map((e) => str(e, 40)) : [],
    version: int(p.version ?? 1, 1, 1000),
  };
  if (!m.playerId || !m.mission || !m.tank || !m.result) return { error: 'campos obrigatórios ausentes' };
  if ([m.score, m.timeSeconds, m.kills, m.rescued].some((v) => v === null)) return { error: 'números inválidos' };
  // Teto plausível: ~300 pts por abate + bônus de ninhos/resgate/extração.
  const ceiling = m.kills * 300 + 3 * 1000 + m.rescued * 800 + 5000;
  if (m.score > ceiling) return { error: 'pontuação inconsistente' };
  if (m.timeSeconds < 20 && m.result === 'victory') return { error: 'tempo inconsistente' };
  return { match: m };
}

async function saveMatch(req, env) {
  let body;
  try { body = await req.json(); } catch { return json({ error: 'JSON inválido' }, 400, env); }
  const { match: m, error } = validate(body);
  if (error) return json({ error }, 422, env);

  await env.DB.prepare(
    `INSERT INTO players (id, name) VALUES (?1, ?2)
     ON CONFLICT(id) DO UPDATE SET name = excluded.name, last_seen = datetime('now')`
  ).bind(m.playerId, m.playerName).run();

  const r = await env.DB.prepare(
    `INSERT INTO matches (player_id, mission, tank, result, score, time_seconds, kills, rescued, equipment, payload_ver)
     VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10)`
  ).bind(m.playerId, m.mission, m.tank, m.result, m.score, m.timeSeconds, m.kills, m.rescued, JSON.stringify(m.equipment), m.version).run();

  return json({ ok: true, id: r.meta?.last_row_id ?? null }, 201, env);
}

async function leaderboard(url, env) {
  const mission = url.searchParams.get('mission') || 'Operação Resgate';
  const tank = url.searchParams.get('tank');
  const limit = Math.max(1, Math.min(100, parseInt(url.searchParams.get('limit') || '20', 10) || 20));
  // Melhor partida de cada jogador (sem repetir o mesmo jogador no ranking).
  const sql = `
    SELECT p.name AS playerName, m.tank, m.score, m.time_seconds AS timeSeconds, m.kills, m.created_at AS createdAt
    FROM matches m JOIN players p ON p.id = m.player_id
    WHERE m.mission = ?1 ${tank ? 'AND m.tank = ?3' : ''}
      AND m.id = (SELECT m2.id FROM matches m2 WHERE m2.player_id = m.player_id AND m2.mission = m.mission ${tank ? 'AND m2.tank = m.tank' : ''}
                  ORDER BY m2.score DESC, m2.time_seconds ASC LIMIT 1)
    ORDER BY m.score DESC, m.time_seconds ASC
    LIMIT ?2`;
  const stmt = tank ? env.DB.prepare(sql).bind(mission, limit, tank) : env.DB.prepare(sql).bind(mission, limit);
  const { results } = await stmt.all();
  return json({ mission, tank: tank || null, entries: results || [] }, 200, env);
}

async function playerStats(id, env) {
  const row = await env.DB.prepare(
    `SELECT COUNT(*) AS matches, SUM(result = 'victory') AS victories, MAX(score) AS bestScore,
            SUM(kills) AS totalKills, SUM(time_seconds) AS totalSeconds
     FROM matches WHERE player_id = ?1`
  ).bind(id).first();
  const fav = await env.DB.prepare(
    `SELECT tank, COUNT(*) AS n FROM matches WHERE player_id = ?1 GROUP BY tank ORDER BY n DESC LIMIT 1`
  ).bind(id).first();
  return json({ playerId: id, ...row, favoriteTank: fav?.tank || null }, 200, env);
}

export default {
  async fetch(req, env) {
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(env) });
    const url = new URL(req.url);
    try {
      if (url.pathname === '/api/health') return json({ ok: true }, 200, env);
      if (url.pathname === '/api/matches' && req.method === 'POST') return await saveMatch(req, env);
      if (url.pathname === '/api/leaderboard' && req.method === 'GET') return await leaderboard(url, env);
      const pm = url.pathname.match(/^\/api\/players\/([\w-]{1,64})\/stats$/);
      if (pm && req.method === 'GET') return await playerStats(pm[1], env);
      return json({ error: 'rota não encontrada' }, 404, env);
    } catch (e) {
      return json({ error: 'erro interno', detail: String(e?.message || e) }, 500, env);
    }
  },
};
