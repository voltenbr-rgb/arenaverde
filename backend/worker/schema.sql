-- =====================================================================
-- Esquema do banco Cloudflare D1 (SQLite) para o GameStateAPI
-- Aplicar:  npx wrangler d1 execute tank-game-db --file=./schema.sql --remote
-- =====================================================================

CREATE TABLE IF NOT EXISTS players (
  id          TEXT PRIMARY KEY,              -- playerId gerado no navegador (UUID)
  name        TEXT NOT NULL DEFAULT 'Comandante',
  created_at  TEXT NOT NULL DEFAULT (datetime('now')),
  last_seen   TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS matches (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  player_id     TEXT NOT NULL REFERENCES players(id),
  mission       TEXT NOT NULL,
  tank          TEXT NOT NULL,
  result        TEXT NOT NULL CHECK (result IN ('victory', 'defeat', 'running')),
  score         INTEGER NOT NULL,
  time_seconds  INTEGER NOT NULL,
  kills         INTEGER NOT NULL,
  rescued       INTEGER NOT NULL,
  equipment     TEXT NOT NULL DEFAULT '[]',   -- JSON com equipamentos desbloqueados
  payload_ver   INTEGER NOT NULL DEFAULT 1,
  created_at    TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_matches_rank   ON matches (mission, score DESC);
CREATE INDEX IF NOT EXISTS idx_matches_tank   ON matches (mission, tank, score DESC);
CREATE INDEX IF NOT EXISTS idx_matches_player ON matches (player_id, created_at DESC);
