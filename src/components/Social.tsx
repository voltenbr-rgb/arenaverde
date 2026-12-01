import { useState } from 'react';
import { api, saveProfile, type Profile, type Pub, type SocialState } from '../game/social';

const btn = 'px-3 py-1.5 rounded-lg font-black text-xs tracking-wide border-2 disabled:opacity-40 transition whitespace-nowrap';
const dot = (p: Pub) => <span className={`inline-block w-2.5 h-2.5 rounded-full shrink-0 ${p.online ? (p.status === 'jogando' ? 'bg-amber-400' : 'bg-lime-400') : 'bg-stone-600'}`} />;
const sub = (p: Pub) => (p.online ? (p.status === 'jogando' ? 'em partida' : 'online') : 'offline');

// Cadastro (apelido + PIN) ou entrar com uma conta que já existe
function Signup({ onDone }: { onDone: (p: Profile) => void }) {
  const [mode, setMode] = useState<'new' | 'login'>('new');
  const [nick, setNick] = useState(''); const [pin, setPin] = useState(''); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const go = async () => {
    setErr(''); setBusy(true);
    try { const r = await api(mode === 'new' ? '/register' : '/login', { nick: nick.trim(), pin }); const p = { token: r.token, nick: r.me.nick }; saveProfile(p); onDone(p); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };
  const inp = 'w-full rounded-lg bg-black/70 border-2 border-stone-600 px-3 py-2 text-lg font-black text-amber-200 outline-none focus:border-sky-400';
  return (
    <div className="max-w-md space-y-3">
      <h2 className="text-3xl font-black text-amber-200">{mode === 'new' ? 'CRIE SEU PERFIL' : 'ENTRAR NA SUA CONTA'}</h2>
      <p className="text-sm text-stone-300">{mode === 'new' ? 'Escolha um apelido único. É por ele que seus amigos vão te achar na lista de jogadores.' : 'Use o apelido e o PIN que você criou (serve para jogar em outro aparelho).'}</p>
      <input className={inp} value={nick} maxLength={16} placeholder="APELIDO" onChange={(e) => setNick(e.target.value.replace(/[^A-Za-z0-9_]/g, ''))} />
      <input className={`${inp} tracking-[0.5em]`} value={pin} inputMode="numeric" maxLength={4} placeholder="PIN (4 números)" onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && go()} />
      {mode === 'new' && <p className="text-[11px] text-stone-400">Guarde o PIN: com ele você entra no mesmo perfil em outro celular ou computador.</p>}
      {err && <div className="text-sm text-red-300 bg-red-950/60 border border-red-700 rounded-lg p-2">⚠ {err}</div>}
      <button disabled={busy || nick.length < 3 || pin.length !== 4} onClick={go} className="w-full px-5 py-3 rounded-lg font-black tracking-widest border-2 bg-gradient-to-b from-sky-600 to-sky-800 border-sky-300/60 text-white disabled:opacity-50">{busy ? '…' : mode === 'new' ? 'CRIAR PERFIL ▶' : 'ENTRAR ▶'}</button>
      <button onClick={() => { setMode(mode === 'new' ? 'login' : 'new'); setErr(''); }} className="text-sm text-sky-300 underline">{mode === 'new' ? 'Já tenho perfil — entrar com apelido e PIN' : 'Não tenho perfil — criar um novo'}</button>
    </div>
  );
}

// Lista de todos os jogadores + meus amigos; daqui sai o convite para jogar
export default function Social({ profile, data, error, refresh, onProfile, onInvite, onGarage, onCode, onBack }: {
  profile: Profile | null; data: SocialState | null; error: string; refresh: () => void; onProfile: (p: Profile | null) => void;
  onInvite: (f: Pub) => void; onGarage: () => void; onCode: () => void; onBack: () => void;
}) {
  const [busy, setBusy] = useState<number | null>(null); const [msg, setMsg] = useState(''); const [q, setQ] = useState('');
  if (!profile) return (<div className="space-y-4"><button onClick={onBack} className="text-sm text-stone-400 underline">← menu</button><Signup onDone={(p) => onProfile(p)} /></div>);
  const act = async (to: number, action: string) => {
    setBusy(to); setMsg('');
    try { await api('/friend', { token: profile.token, to, action }); refresh(); } catch (e: any) { setMsg(e.message); } finally { setBusy(null); }
  };
  const friends = data?.friends || [], incoming = data?.incoming || [], outgoing = new Set(data?.outgoing || []);
  const fset = new Set(friends.map((f) => f.id)), inset = new Set(incoming.map((f) => f.id));
  const players = (data?.players || []).filter((p) => !q || p.nick.toLowerCase().includes(q.toLowerCase()));
  const online = (data?.players || []).filter((p) => p.online).length;
  const box = 'rounded-xl border-2 bg-black/60 p-3 flex flex-col min-h-0';
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <button onClick={onBack} className="text-sm text-stone-400 underline">← menu</button>
        <div className="text-xs tracking-[0.35em] font-black text-sky-300">🌐 JOGAR ONLINE</div>
        <div className="ml-auto text-sm text-stone-300">Você é <b className="text-amber-200">{profile.nick}</b> · <button className="underline text-stone-400" onClick={() => { if (confirm('Sair deste perfil neste aparelho? (Você volta depois com o apelido e o PIN.)')) { saveProfile(null); onProfile(null); } }}>sair do perfil</button></div>
      </div>
      {error && <div className="text-sm text-red-300 bg-red-950/60 border border-red-700 rounded-lg p-2">⚠ {error}</div>}
      {msg && <div className="text-sm text-amber-200 bg-black/60 border border-amber-700 rounded-lg p-2">{msg}</div>}
      <div className="grid md:grid-cols-2 gap-3">
        {/* ---------------- amigos */}
        <div className={box} style={{ borderColor: '#9be85a99' }}>
          <div className="text-xs font-black tracking-widest text-lime-300 mb-2">🤝 MEUS AMIGOS ({friends.length})</div>
          {incoming.map((p) => (
            <div key={'i' + p.id} className="flex items-center gap-2 py-1.5 border-b border-stone-800 bg-amber-950/30 -mx-1 px-1 rounded">
              {dot(p)}<span className="font-black text-amber-100 truncate">{p.nick}</span><span className="text-[10px] text-amber-300">quer ser seu amigo</span>
              <span className="ml-auto flex gap-1"><button disabled={busy === p.id} onClick={() => act(p.id, 'accept')} className={`${btn} bg-lime-700 border-lime-300/60 text-white`}>ACEITAR</button><button disabled={busy === p.id} onClick={() => act(p.id, 'reject')} className={`${btn} bg-stone-800 border-stone-500 text-stone-300`}>✕</button></span>
            </div>
          ))}
          {friends.length === 0 && incoming.length === 0 && <div className="text-sm text-stone-400 py-3">Você ainda não tem amigos aqui. Adicione alguém na lista de jogadores — quando ele aceitar, aparece aqui.</div>}
          <div className="overflow-y-auto max-h-[38vh] md:max-h-[46vh]">
            {[...friends].sort((a, b) => Number(b.online) - Number(a.online)).map((p) => (
              <div key={p.id} className="flex items-center gap-2 py-1.5 border-b border-stone-800">
                {dot(p)}<span className="font-black text-stone-100 truncate">{p.nick}</span><span className="text-[10px] text-stone-400">{sub(p)}</span>
                <span className="ml-auto flex gap-1">
                  {p.online && p.status !== 'jogando'
                    ? <button onClick={() => onInvite(p)} className={`${btn} bg-sky-700 border-sky-300/60 text-white`}>🎮 CHAMAR PARA JOGAR</button>
                    : <span className="text-[10px] text-stone-500 self-center">{p.online ? 'espere ele terminar a partida' : 'aguarde ficar online'}</span>}
                  <button title="Desfazer amizade" disabled={busy === p.id} onClick={() => confirm(`Desfazer amizade com ${p.nick}?`) && act(p.id, 'remove')} className={`${btn} bg-stone-900 border-stone-700 text-stone-500`}>✕</button>
                </span>
              </div>
            ))}
          </div>
        </div>
        {/* ---------------- todos os jogadores */}
        <div className={box} style={{ borderColor: '#6fd3ff99' }}>
          <div className="flex items-center gap-2 mb-2"><div className="text-xs font-black tracking-widest text-sky-300">👥 JOGADORES ({data?.players.length ?? '…'}) · {online} online</div>
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="buscar" className="ml-auto w-28 rounded bg-black/70 border border-stone-600 px-2 py-0.5 text-sm text-stone-200 outline-none" /></div>
          <div className="overflow-y-auto max-h-[38vh] md:max-h-[46vh]">
            {!data && <div className="text-sm text-stone-400 animate-pulse py-3">Carregando jogadores…</div>}
            {data && players.length === 0 && <div className="text-sm text-stone-400 py-3">{q ? 'Ninguém com esse apelido.' : 'Ainda não há outros jogadores cadastrados. Mande o jogo para um amigo criar o perfil dele!'}</div>}
            {players.map((p) => (
              <div key={p.id} className="flex items-center gap-2 py-1.5 border-b border-stone-800">
                {dot(p)}<span className="font-black text-stone-100 truncate">{p.nick}</span><span className="text-[10px] text-stone-400">{sub(p)}</span>
                <span className="ml-auto">
                  {fset.has(p.id) ? <span className="text-[11px] text-lime-300 font-black">AMIGO ✓</span>
                    : inset.has(p.id) ? <button disabled={busy === p.id} onClick={() => act(p.id, 'accept')} className={`${btn} bg-lime-700 border-lime-300/60 text-white`}>ACEITAR PEDIDO</button>
                    : outgoing.has(p.id) ? <span className="text-[11px] text-stone-400">pedido enviado…</span>
                    : <button disabled={busy === p.id} onClick={() => act(p.id, 'add')} className={`${btn} bg-stone-700 border-stone-400/60 text-white`}>+ ADICIONAR</button>}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap gap-2 items-center">
        <button onClick={onGarage} className={`${btn} text-sm px-4 py-2 bg-stone-700 border-stone-400/60 text-white`}>🛠️ ESCOLHER TANQUE E MISSÃO</button>
        <button onClick={onCode} className={`${btn} text-sm px-4 py-2 bg-stone-800 border-stone-500 text-stone-200`}>🔗 JOGAR POR LINK / CÓDIGO</button>
        <span className="text-[11px] text-stone-400">Partidas online são em dupla. Se o amigo estiver em partida, espere ele terminar.</span>
      </div>
    </div>
  );
}
