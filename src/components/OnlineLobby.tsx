import { useEffect, useRef, useState } from 'react';
import { Net, myRoomCode, roomLink } from '../game/net';
import { TANKS } from '../game/tank';

export type OnlineStart = { role: 'host' | 'client'; net: Net; seed: number; kinds: string[]; mission?: string; resume?: any; partnerKind?: string };

// Sala online: o anfitrião cria e compartilha o link; o convidado entra pelo link (?sala=CÓDIGO)
// ou digitando o código. Quando os dois conectam, a partida começa automaticamente.
export default function OnlineLobby({ kind, mission, initialCode, autoHost, onStart, onBack }: { kind: string; mission?: string; initialCode?: string | null; autoHost?: boolean; onStart: (s: OnlineStart) => void; onBack: () => void }) {
  const [status, setStatus] = useState<'idle' | 'creating' | 'waiting' | 'joining' | 'waitHost' | 'starting' | 'error'>('idle');
  const [note, setNote] = useState('');
  const [code, setCode] = useState(''); const [link, setLink] = useState(''); const [err, setErr] = useState('');
  const [input, setInput] = useState(initialCode || ''); const [copied, setCopied] = useState(false);
  const netRef = useRef<Net | null>(null), startedRef = useRef(false), autoJoined = useRef(false);

  useEffect(() => () => { if (!startedRef.current) netRef.current?.close(); }, []);
  useEffect(() => { if (autoJoined.current) return; if (autoHost) { autoJoined.current = true; create(); } else if (initialCode) { autoJoined.current = true; join(initialCode); } }, [initialCode, autoHost]);

  const fail = (e: any) => { setErr(String(e?.message || e)); setStatus('error'); netRef.current?.close(); netRef.current = null; };
  const begin = (s: OnlineStart) => { startedRef.current = true; onStart(s); };

  async function create() {
    setErr(''); setStatus('creating');
    // a sala é sempre a mesma deste aparelho: o link enviado uma vez vale para as próximas partidas
    const c = myRoomCode(), net = new Net(); netRef.current = net;
    net.on('status', (t: string) => setNote(t));
    try { await net.host(c); } catch (e) { return fail(e); }
    setNote(''); setCode(c); setLink(roomLink(c)); setStatus('waiting');
    try { const u = new URL(location.href); u.searchParams.set('sala', c); history.replaceState(null, '', u.toString()); } catch { /* */ }
    const off = net.on('message', (m: any) => {
      if (m?.type !== 'hello') return;
      off(); setStatus('starting');
      const pk = (TANKS as any)[m.kind] ? m.kind : 'abrams', seed = (Math.random() * 1e9) | 0, kinds = [kind, pk];
      net.send({ type: 'start', seed, kinds, mission });
      setTimeout(() => begin({ role: 'host', net, seed, kinds, mission, partnerKind: pk }), 150);
    });
  }
  async function join(raw: string, tries = 0) {
    const c = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (c.length < 4) { setErr('Digite o código da sala (5 letras).'); return; }
    setErr(''); setStatus('joining'); setCode(c);
    const net = new Net(); netRef.current = net;
    try { await net.join(c); } catch (e) { return fail(e); }
    try { const u = new URL(location.href); u.searchParams.set('sala', c); history.replaceState(null, '', u.toString()); } catch { /* */ }
    const off = net.on('message', (m: any) => {
      // "sala cheia" logo depois de cair costuma ser a própria conexão antiga ainda presa: tenta de novo
      if (m?.type === 'full') { off(); offO(); if (tries < 4) { net.close(); netRef.current = null; setStatus('joining'); setTimeout(() => join(c, tries + 1), 3000); } else fail('Sala cheia: já há dois jogadores.'); }
      if (m?.type === 'wait') setStatus('waitHost');
      if (m?.type === 'start') { off(); offO(); setStatus('starting'); begin({ role: 'client', net, seed: m.seed, kinds: m.kinds, mission: m.mission, resume: m.resume }); }
    });
    // se a conexão cair aqui na espera, ao voltar se apresenta de novo
    const offO = net.on('open', () => net.send({ type: 'hello', kind }));
    net.send({ type: 'hello', kind });
  }
  const copy = async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 1800); } catch { /* */ } };
  const share = async () => { try { await (navigator as any).share({ title: 'Operação Resgate', text: `Bora jogar comigo! Sala ${code}`, url: link }); } catch { copy(); } };
  const busy = status === 'creating' || status === 'joining' || status === 'starting';
  const btn = 'px-5 py-3 rounded-lg font-black tracking-widest border-2 shadow-lg shadow-black/60 disabled:opacity-50 transition';

  return (
    <div className="space-y-4">
      <div className="text-[10px] tracking-[0.35em] text-sky-300 font-black">🌐 ONLINE COOPERATIVO · 2 JOGADORES</div>
      <p className="text-sm text-stone-300">Sua sala tem um link fixo: envie uma vez e use sempre. Quem abrir o link entra direto na sua missão — no PC ou no celular. Se alguém cair, é só abrir o mesmo link de novo.</p>

      {status !== 'waiting' && status !== 'starting' && status !== 'waitHost' && (
        <div className="grid sm:grid-cols-2 gap-3">
          <button disabled={busy} onClick={create} className={`${btn} bg-gradient-to-b from-sky-600 to-sky-800 border-sky-300/60 text-white`}>{status === 'creating' ? 'CRIANDO…' : '➕ CRIAR SALA'}</button>
          <div className="flex gap-2">
            <input value={input} onChange={(e) => setInput(e.target.value.toUpperCase())} maxLength={8} placeholder="CÓDIGO"
              className="min-w-0 flex-1 rounded-lg bg-black/70 border-2 border-stone-600 px-3 text-center text-lg font-black tracking-[0.3em] text-amber-200 outline-none focus:border-sky-400" />
            <button disabled={busy} onClick={() => join(input)} className={`${btn} bg-gradient-to-b from-lime-600 to-lime-800 border-lime-300/60 text-white`}>{status === 'joining' ? '…' : 'ENTRAR'}</button>
          </div>
        </div>
      )}

      {(status === 'waiting' || status === 'starting') && link && (
        <div className="rounded-xl border-2 border-sky-400/70 bg-black/70 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs text-stone-400">CÓDIGO DA SALA</span>
            <span className="text-3xl font-black tracking-[0.35em] text-amber-200">{code}</span>
          </div>
          <div className="text-[11px] text-stone-300 break-all bg-black/60 rounded p-2 border border-stone-700">{link}</div>
          <div className="flex flex-wrap gap-2">
            <button onClick={copy} className={`${btn} py-2 bg-stone-700 border-stone-400/60 text-white`}>{copied ? '✔ COPIADO' : '📋 COPIAR LINK'}</button>
            {'share' in navigator && <button onClick={share} className={`${btn} py-2 bg-stone-700 border-stone-400/60 text-white`}>📤 COMPARTILHAR</button>}
            <a href={`https://wa.me/?text=${encodeURIComponent('Bora jogar Operação Resgate comigo! ' + link)}`} target="_blank" rel="noreferrer" className={`${btn} py-2 bg-green-700 border-green-300/60 text-white`}>WhatsApp</a>
          </div>
          <div className="flex items-center gap-2 text-sm text-sky-200">
            <span className="inline-block w-3 h-3 rounded-full bg-sky-400 animate-pulse" />
            {status === 'starting' ? 'Parceiro conectado! Iniciando…' : 'Aguardando o parceiro abrir o link…'}
          </div>
        </div>
      )}

      {status === 'joining' && <div className="text-sm text-sky-200 animate-pulse">Conectando à sala {code}…</div>}
      {status === 'waitHost' && <div className="text-sm text-lime-300 animate-pulse">Conectado à sala {code}! Aguardando o anfitrião iniciar a missão…</div>}
      {note && status === 'creating' && <div className="text-sm text-sky-200 animate-pulse">{note}</div>}
      {err && <div className="text-sm text-red-300 bg-red-950/60 border border-red-700 rounded-lg p-2">⚠ {err}</div>}
      <p className="text-[11px] text-stone-500">Conexão direta entre os navegadores (WebRTC). Em algumas redes corporativas/4G restritas a conexão pode ser bloqueada.</p>
      <button onClick={onBack} className="text-sm text-stone-400 underline">← voltar</button>
    </div>
  );
}
