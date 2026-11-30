# Camada de dados — GameStateAPI e API (Workers + D1 / Supabase)

## Contrato no front-end (`src/game/GameStateAPI.ts`)

### Eventos

    import { GameStateAPI } from './game/GameStateAPI';
    const off = GameStateAPI.on('onMissionComplete', (payload) => { /* ... */ });
    off(); // cancela a inscrição

| Evento | Quando | Payload |
|---|---|---|
| `onMissionComplete` | Vitória (chegou à extração com o esquadrão) | `MatchPayload` |
| `onPlayerDeath` | Tanque destruído ou todos os aliados mortos | `MatchPayload` |
| `onScoreUpdate` | Pontuação mudou | `{ score, kills }` |
| `onPause` / `onMute` | Pausa ou som alternados | `boolean` |
| `onMatchSubmitted` | Servidor confirmou o salvamento | `{ ok: true, id }` |
| `onSubmitError` | Falha de rede ou validação | `{ error }` |

### Payload (`MatchPayload`, versão 2)

    {
      "version": 2,
      "playerId": "6f1c…",          // UUID salvo no localStorage
      "playerName": "Comandante",
      "mission": "Operação Resgate",
      "tank": "LEOPARD 2A7",
      "score": 12450,
      "timeSeconds": 512,
      "kills": 187,
      "rescued": 5,
      "result": "victory",          // victory | defeat | running
      "unlockedEquipment": ["Canhão 120mm", "..."],
      "timestamp": "2026-01-01T12:00:00.000Z"
    }

### Métodos

| Método | Descrição |
|---|---|
| `buildPayload(dados)` | Monta o JSON. Chamado pelo motor em `finish()`. |
| `submit(payload)` | Salva em `localStorage` (`lastMatch` e as últimas 20 em `matchHistory`) e, se houver endpoint, faz `POST {VITE_API_URL}/api/matches`. |
| `fetchLeaderboard({ mission, tank, limit })` | `GET /api/leaderboard`. Retorna `[]` offline. |
| `localHistory()` | Histórico local. |
| `setPlayerName(nome)` / `playerId` / `playerName` | Identidade do jogador. |

O endpoint vem de `VITE_API_URL`, lida **no momento do build**. Sem ela o jogo funciona 100% offline.

---

## Opção A — Cloudflare Workers + D1 (recomendado)

Arquivos em `backend/worker/`:

| Arquivo | Conteúdo |
|---|---|
| `src/index.js` | Rotas da API, CORS, validação e checagem de pontuação plausível |
| `schema.sql` | Tabelas `players` e `matches`, com índices para o ranking |
| `wrangler.toml` | Ligação `DB` com o D1 e a variável `ALLOWED_ORIGIN` |

### Passo a passo

    cd backend/worker
    npm install
    npx wrangler login
    npx wrangler d1 create tank-game-db          # copie o database_id para o wrangler.toml
    npm run db:init                              # aplica o schema.sql no banco remoto
    npm run deploy                               # publica: https://tank-game-api.<usuario>.workers.dev

Depois, no projeto do **Cloudflare Pages**, crie a variável `VITE_API_URL` com a URL acima e faça um novo deploy. Em produção, troque `ALLOWED_ORIGIN = "*"` pelo domínio do jogo.

Desenvolvimento local: `npm run db:init:local` e `npm run dev` (o Worker roda em `http://localhost:8787`). No jogo, coloque `VITE_API_URL=http://localhost:8787` no `.env`.

### Rotas

| Método | Rota | Resposta |
|---|---|---|
| `POST` | `/api/matches` | `201 { ok, id }`, `422 { error }` se o payload for inválido |
| `GET` | `/api/leaderboard?mission=&tank=&limit=` | `{ mission, tank, entries: LeaderboardEntry[] }`, com a melhor partida de cada jogador |
| `GET` | `/api/players/:id/stats` | `{ matches, victories, bestScore, totalKills, totalSeconds, favoriteTank }` |
| `GET` | `/api/health` | `{ ok: true }` |

### Segurança

- Os dados são validados e limitados no servidor: textos cortados, números com limites.
- Pontuações acima do plausível (`abates × 300 + bônus`) e vitórias em menos de 20 s são recusadas.
- Para produção séria, considere limitar requisições (Cloudflare Rate Limiting ou WAF) e assinar a partida no servidor.

---

## Opção B — Supabase

1. Execute `backend/supabase/schema.sql` no SQL Editor. Ele cria a tabela `matches`, as políticas de segurança por linha (RLS) e a view `leaderboard`.
2. Adapte `GameStateAPI.submit()` para usar a API REST do Supabase:
   - `POST {SUPABASE_URL}/rest/v1/matches`, com os cabeçalhos `apikey` e `Authorization: Bearer <anon key>`.
   - Converta os nomes dos campos para o padrão da tabela: `player_id`, `player_name`, `time_seconds`, `equipment`, `payload_ver`.
3. Ranking: `GET {SUPABASE_URL}/rest/v1/leaderboard?mission=eq.Operação%20Resgate&order=score.desc&limit=20`.

> A anon key do Supabase é pública por natureza. Quem protege a tabela são as políticas RLS do schema, que permitem inserir e ler mas não editar nem apagar.
