// Jogadores: cadastro com apelido + PIN, amigos e convites (API em worker/index.js, mesmo site)
export type Pub = { id: number; nick: string; online: boolean; status: string; tank: string };
export type SocialState = { me: Pub; players: Pub[]; friends: Pub[]; incoming: Pub[]; outgoing: number[]; invites: { id: number; room: string; mission: string; from: { id: number; nick: string } }[]; replies: { id: number; state: string; nick: string }[] };
export type Profile = { token: string; nick: string };

const KEY = 'perfil';
export const loadProfile = (): Profile | null => { try { const p = JSON.parse(localStorage.getItem(KEY) || 'null'); return p && p.token ? p : null; } catch { return null; } };
export const saveProfile = (p: Profile | null) => { try { if (p) localStorage.setItem(KEY, JSON.stringify(p)); else localStorage.removeItem(KEY); } catch { /* */ } };

export async function api(path: string, body: any): Promise<any> {
  let r: Response;
  try { r = await fetch('/api' + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
  catch { throw new Error('Sem conexão com o servidor. Verifique a internet.'); }
  const j = await r.json().catch(() => ({ error: 'O servidor não respondeu direito. Tente de novo.' }));
  if (!r.ok) { const e: any = new Error(j.error || 'Erro'); e.status = r.status; throw e; }
  return j;
}
