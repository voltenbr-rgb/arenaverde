-- =====================================================================
-- Alternativa: Supabase (PostgreSQL) — execute no SQL Editor do Supabase.
-- O front-end pode gravar direto via REST do Supabase (anon key) graças às políticas RLS.
-- =====================================================================

create table if not exists public.matches (
  id            bigint generated always as identity primary key,
  player_id     text        not null,
  player_name   text        not null default 'Comandante',
  mission       text        not null,
  tank          text        not null,
  result        text        not null check (result in ('victory', 'defeat', 'running')),
  score         integer     not null check (score >= 0 and score <= 10000000),
  time_seconds  integer     not null check (time_seconds >= 0),
  kills         integer     not null check (kills >= 0),
  rescued       integer     not null check (rescued >= 0),
  equipment     jsonb       not null default '[]'::jsonb,
  payload_ver   integer     not null default 1,
  created_at    timestamptz not null default now()
);

create index if not exists matches_rank_idx on public.matches (mission, score desc);

alter table public.matches enable row level security;

-- Qualquer visitante pode ler o ranking e inserir partidas (não pode editar/apagar).
create policy "leitura publica"  on public.matches for select using (true);
create policy "insercao publica" on public.matches for insert with check (
  score <= kills * 300 + 3000 + rescued * 800 + 5000
);

-- Ranking: melhor partida por jogador
create or replace view public.leaderboard as
select distinct on (player_id, mission)
  player_name as "playerName", tank, score, time_seconds as "timeSeconds", kills, created_at as "createdAt", mission
from public.matches
order by player_id, mission, score desc, time_seconds asc;
