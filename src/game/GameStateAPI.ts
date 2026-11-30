// =====================================================================================
// GameStateAPI — camada de estado DESACOPLADA da renderização.
// O motor (engine.ts) só emite eventos e entrega um payload JSON; quem persiste é esta
// camada. Para trocar de backend (Cloudflare Workers + D1, Supabase, REST próprio),
// altere apenas este arquivo — a lógica do jogo não precisa ser reescrita.
// =====================================================================================

export const PAYLOAD_VERSION = 2;

export type GameEvent =
  | 'onMissionComplete' // vitória — payload: MatchPayload
  | 'onPlayerDeath'     // derrota — payload: MatchPayload
  | 'onScoreUpdate'     // pontuação mudou — payload: { score, kills }
  | 'onPause'           // pausa alternada — payload: boolean
  | 'onMute'            // som alternado — payload: boolean
  | 'onMatchSubmitted'  // partida salva no servidor — payload: { ok: true, id?: string }
  | 'onSubmitError';    // falha ao salvar — payload: { error: string }

type Handler = (payload: any) => void;

export interface MatchPayload {
  version: number;
  playerId: string;
  playerName: string;
  mission: string;
  tank: string;
  score: number;
  timeSeconds: number;
  kills: number;
  rescued: number;
  result: 'victory' | 'defeat' | 'running';
  unlockedEquipment: string[];
  timestamp: string;
}

export interface LeaderboardEntry {
  playerName: string;
  tank: string;
  score: number;
  timeSeconds: number;
  kills: number;
  createdAt: string;
}

const LS = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* modo privado */ } },
};

function uuid(): string {
  const c: any = (globalThis as any).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return 'p-' + Math.random().toString(36).slice(2) + Date.now().toString(36);
}

class GameStateAPIClass {
  private handlers: Record<string, Handler[]> = {};
  /** URL base da API. Definida por VITE_API_URL no build; null = modo offline (só localStorage). */
  endpoint: string | null = (import.meta.env?.VITE_API_URL || '').replace(/\/$/, '') || null;

  // ---------------------------------------------------------------- eventos
  on(evt: GameEvent, h: Handler) {
    (this.handlers[evt] ||= []).push(h);
    return () => { this.handlers[evt] = (this.handlers[evt] || []).filter((x) => x !== h); };
  }
  emit(evt: GameEvent, payload: any) { (this.handlers[evt] || []).forEach((h) => h(payload)); }

  // ---------------------------------------------------------------- jogador
  get playerId(): string {
    let id = LS.get('playerId');
    if (!id) { id = uuid(); LS.set('playerId', id); }
    return id;
  }
  get playerName(): string { return LS.get('playerName') || 'Comandante'; }
  setPlayerName(name: string) { LS.set('playerName', name.trim().slice(0, 24) || 'Comandante'); }

  // ---------------------------------------------------------------- payload
  buildPayload(s: { score: number; time: number; kills: number; rescued: number; result: MatchPayload['result']; tank?: string; mission?: string }): MatchPayload {
    const unlocked = ['Canhão 120mm', 'Metralhadora .50', 'Fumaça', 'Míssil Guiado', 'Mina', 'Morteiro'];
    if (s.result === 'victory') unlocked.push('Blindagem Reativa (Fase 2)');
    return {
      version: PAYLOAD_VERSION,
      playerId: this.playerId,
      playerName: this.playerName,
      mission: s.mission || 'Operação Resgate',
      tank: s.tank || 'MERKAVA Mk.4',
      score: Math.round(s.score),
      timeSeconds: Math.round(s.time),
      kills: s.kills,
      rescued: s.rescued,
      result: s.result,
      unlockedEquipment: unlocked,
      timestamp: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------- persistência
  /** Salva localmente (histórico das últimas 20 partidas) e, se houver endpoint, envia ao servidor. */
  async submit(p: MatchPayload) {
    LS.set('lastMatch', JSON.stringify(p));
    try {
      const hist = JSON.parse(LS.get('matchHistory') || '[]');
      hist.unshift(p); LS.set('matchHistory', JSON.stringify(hist.slice(0, 20)));
    } catch { /* ignore */ }
    if (!this.endpoint) return;
    try {
      const res = await fetch(`${this.endpoint}/api/matches`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(p),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json().catch(() => ({}));
      this.emit('onMatchSubmitted', { ok: true, id: data.id });
    } catch (e: any) {
      this.emit('onSubmitError', { error: String(e?.message || e) });
    }
  }

  /** Ranking global (requer endpoint). Retorna [] em modo offline ou erro. */
  async fetchLeaderboard(opts: { mission?: string; tank?: string; limit?: number } = {}): Promise<LeaderboardEntry[]> {
    if (!this.endpoint) return [];
    const q = new URLSearchParams();
    if (opts.mission) q.set('mission', opts.mission);
    if (opts.tank) q.set('tank', opts.tank);
    q.set('limit', String(opts.limit ?? 20));
    try {
      const res = await fetch(`${this.endpoint}/api/leaderboard?${q}`);
      if (!res.ok) return [];
      const data = await res.json();
      return Array.isArray(data.entries) ? data.entries : [];
    } catch { return []; }
  }

  /** Histórico local (funciona offline). */
  localHistory(): MatchPayload[] {
    try { return JSON.parse(LS.get('matchHistory') || '[]'); } catch { return []; }
  }
}

export const GameStateAPI = new GameStateAPIClass();
