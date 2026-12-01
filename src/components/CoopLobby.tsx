import { useEffect, useRef, useState } from 'react';
import { TANKS, CAMOS } from '../game/tank';
import { MISSION_LIST, missionLabel, doneMissions } from '../game/missions';

// =====================================================================================
// Entrada do cooperativo (mesma tela): cada jogador "entra" com o SEU aparelho.
//   J1: ENTER no teclado ou ✕ no controle → escolhe o tanque (←/→ ou direcional) → confirma
//   J2: ✕ em outro controle (ou ENTER no teclado, se o J1 estiver no controle) → tanque → confirma
//   Depois: CONTINUAR (próxima missão não vencida) · NOVO JOGO (missão 01) · ESCOLHER FASE (todas liberadas)
//   Setas/direcional navegam (↑↓ também na grade de tanques) · ✕/ENTER confirma · ○/ESC volta um passo
// =====================================================================================
export type Device = { type: 'kbm' } | { type: 'pad'; index: number; name?: string };
const PCOL = ['#ffd84a', '#6fd3ff'];
const IDS = Object.keys(TANKS);
const devName = (d?: Device | null) => (!d ? '' : d.type === 'kbm' ? '⌨️ Teclado e mouse' : `🎮 Controle ${d.index + 1}`);
const sameDev = (a?: Device | null, b?: Device | null) => !!a && !!b && a.type === b.type && (a.type === 'kbm' || (a as any).index === (b as any).index);

export default function CoopLobby({ kinds, setKind, setActive, mission, setMission, onStart, versus = false, camos = {}, setCamo }: {
  kinds: string[]; setKind: (i: number, id: string) => void; setActive: (i: number) => void;
  mission: string; setMission: (id: string) => void; onStart: (devices: Device[], missionId?: string) => void; versus?: boolean; camos?: Record<string, string>; setCamo?: (tank: string, camo: string) => void;
}) {
  // passos: 0 J1 entra · 1 J1 tanque · 2 J2 entra · 3 J2 tanque · 4 menu (continuar/novo/fase) · 5 escolher fase
  const [step, setStep] = useState(0);
  const [opt, setOpt] = useState(0); // opção do menu
  const [fase, setFase] = useState(() => Math.max(0, MISSION_LIST.findIndex((m) => m.id === mission)));
  const [dev, setDev] = useState<(Device | null)[]>([null, null]);
  const [pads, setPads] = useState<string[]>([]);
  const S = useRef<any>({}); S.current = { step, dev, kinds, mission, setKind, setMission, onStart, versus, opt, fase, camos, setCamo }; // sempre a versão mais nova
  useEffect(() => { setActive(step >= 2 ? 1 : 0); }, [step]);

  // ações comuns a teclado e controle
  // próxima missão ainda não vencida (para o CONTINUAR)
  const nextMission = () => { const d = doneMissions(); return MISSION_LIST.find((m) => m.n >= 1 && !d.includes(m.id)) || MISSION_LIST[MISSION_LIST.length - 1]; };
  const OPTS = [
    { k: 'cont', label: () => `▶ CONTINUAR — ${missionLabel(nextMission())} · ${nextMission().name}` },
    { k: 'novo', label: () => '★ NOVO JOGO — começar pela Missão 01' },
    { k: 'fase', label: () => '☰ ESCOLHER FASE' },
  ];
  const go = (id: string) => { S.current.setMission(id); S.current.onStart(S.current.dev as Device[], id); };
  // ações comuns a teclado e controle
  type A = 'ok' | 'back' | 'left' | 'right' | 'up' | 'down' | 'start' | 'cprev' | 'cnext';
  const act = (d: Device, a: A) => {
    const { step, dev, kinds, versus, opt, fase, setKind } = S.current, who = step <= 1 ? 0 : 1;
    if (a === 'back') { if (step > 0) { if (step === 2) setDev([dev[0], null]); if (step === 1) setDev([null, null]); setStep(step === 5 ? 4 : step - 1); } return; }
    if (step === 0 && (a === 'ok' || a === 'start')) { setDev([d, null]); setStep(1); return; }
    if (step === 2 && (a === 'ok' || a === 'start')) { if (sameDev(d, dev[0])) return; setDev([dev[0], d]); setStep(3); return; }
    if ((step === 1 || step === 3) && sameDev(d, dev[who])) {
      if (a === 'ok' || a === 'start') { setStep(step + 1); setOpt(0); return; }
      if (a === 'cprev' || a === 'cnext') { const C = S.current, k = kinds[who], i = CAMOS.findIndex((c) => c.id === (C.camos[k] || 'original')); C.setCamo?.(k, CAMOS[(i + (a === 'cnext' ? 1 : -1) + CAMOS.length) % CAMOS.length].id); return; }
      const delta = { left: -1, right: 1, up: -5, down: 5 }[a as string]; // grade de 5 colunas
      if (delta) { const i = IDS.indexOf(kinds[who]), n = (i + delta + IDS.length * 2) % IDS.length; setKind(who, IDS[n]); }
      return;
    }
    if (!(sameDev(d, dev[0]) || sameDev(d, dev[1]))) return;
    if (step === 4) {
      if (versus) { if (a === 'ok' || a === 'start') S.current.onStart(dev as Device[]); return; }
      if (a === 'up' || a === 'left') setOpt((opt + OPTS.length - 1) % OPTS.length);
      if (a === 'down' || a === 'right') setOpt((opt + 1) % OPTS.length);
      if (a === 'ok' || a === 'start') { const k = OPTS[opt].k; if (k === 'cont') go(nextMission().id); else if (k === 'novo') go(MISSION_LIST.find((m) => m.n === 1)!.id); else setStep(5); }
      return;
    }
    if (step === 5) {
      const n = MISSION_LIST.length, delta = { left: -1, right: 1, up: -3, down: 3 }[a as string]; // grade de 3 colunas
      if (delta) setFase(Math.max(0, Math.min(n - 1, fase + delta)));
      if (a === 'ok' || a === 'start') go(MISSION_LIST[fase].id);
    }
  };

  // teclado
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const map: any = { Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'back', Backspace: 'back', ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down', KeyQ: 'cprev', KeyE: 'cnext' };
      const a = map[e.code]; if (!a) return; e.preventDefault(); act({ type: 'kbm' }, a);
    };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, []);
  // controles (lidos ~60x por segundo, só a borda de cada botão)
  useEffect(() => {
    let raf = 0; const prev: Record<number, Record<string, boolean>> = {};
    const loop = () => {
      const gp = Array.from((navigator.getGamepads && navigator.getGamepads()) || []).filter(Boolean) as Gamepad[];
      const names = gp.map((p) => `Controle ${p.index + 1}: ${p.id.replace(/\s*\(.*$/, '')}`);
      setPads((o) => (o.join('|') === names.join('|') ? o : names));
      for (const p of gp) {
        const b = (n: number) => !!(p.buttons[n] && p.buttons[n].pressed), x = p.axes[0] || 0, y = p.axes[1] || 0;
        const now: Record<string, boolean> = { ok: b(0), back: b(1), start: b(9), left: b(14) || x < -0.6, right: b(15) || x > 0.6, up: b(12) || y < -0.6, down: b(13) || y > 0.6, cprev: b(4), cnext: b(5) }, pv = prev[p.index] || {};
        for (const a of ['ok', 'back', 'start', 'left', 'right', 'up', 'down', 'cprev', 'cnext']) if (now[a] && !pv[a]) act({ type: 'pad', index: p.index }, a as any);
        prev[p.index] = now;
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf);
  }, []);

  const who = step <= 1 ? 0 : 1, tk: any = (TANKS as any)[kinds[who]];
  const joinHint = (i: number) => i === 0 ? <>Aperte <b>ENTER</b> no teclado ou <b>✕</b> no controle</> : dev[0]?.type === 'kbm' ? <>Aperte <b>✕</b> no controle do jogador 2</> : <>Aperte <b>✕</b> em outro controle ou <b>ENTER</b> no teclado</>;
  const isPad = (d?: Device | null) => d?.type === 'pad';
  const card = (i: number) => {
    const joined = !!dev[i], done = (i === 0 && step >= 2) || (i === 1 && step >= 4), current = who === i && step < 4;
    return (
      <div className={`rounded-xl border-2 p-3 transition ${current ? 'bg-stone-900/90' : 'bg-black/55'}`} style={{ borderColor: current || done ? PCOL[i] : '#57534e' }}>
        <div className="flex justify-between items-center">
          <span className="text-xs font-black tracking-[0.3em]" style={{ color: PCOL[i] }}>JOGADOR {i + 1}</span>
          <span className="text-[11px] text-stone-300">{joined ? devName(dev[i]) : ''}</span>
        </div>
        {!joined ? (
          <div className={`mt-2 text-sm ${current || (i === 1 && step === 2) ? 'text-amber-100 animate-pulse' : 'text-stone-500'}`}>{(i === 0 && step === 0) || (i === 1 && step === 2) ? joinHint(i) : 'Aguardando…'}</div>
        ) : (
          <div className="mt-1">
            <div className="font-black text-amber-100">{(TANKS as any)[kinds[i]]?.name} <span className="text-[10px] text-stone-400 font-bold">· {CAMOS.find((c) => c.id === (camos[kinds[i]] || 'original'))?.name}</span> {done && <span className="text-lime-400">✓</span>}</div>
            {!done && <div className="text-xs text-stone-300 mt-1">{isPad(dev[i]) ? <>Direcional <b>◀ ▶ ▲ ▼</b> troca o tanque · <b>L1/R1</b> camuflagem · <b>✕</b> confirma · <b>○</b> volta</> : <>Setas <b>← → ↑ ↓</b> troca o tanque · <b>Q/E</b> camuflagem · <b>ENTER</b> confirma · <b>ESC</b> volta</>}</div>}
          </div>
        )}
      </div>
    );
  };
  return (
    <div className="space-y-2">
      <div className="text-xs tracking-[0.3em] font-black text-stone-400">ENTRADA DOS JOGADORES</div>
      <div className="grid sm:grid-cols-2 gap-2">{card(0)}{card(1)}</div>
      {step === 4 && versus && (
        <div className="rounded-xl border-2 border-lime-400/70 bg-lime-950/40 p-3">
          <div className="text-sm text-lime-200 font-black">PRONTOS PARA O DUELO! Primeiro a 5 abates vence.</div>
          <div className="text-xs text-stone-300 mt-1"><b>✕</b> / <b>ENTER</b> / <b>OPTIONS</b> começa</div>
          <button onClick={() => onStart(dev as Device[])} className="mt-2 px-6 py-3 rounded-lg font-black tracking-widest border-2 text-white bg-gradient-to-b from-lime-600 to-lime-800 border-lime-300/50">INICIAR ▶</button>
        </div>
      )}
      {step === 4 && !versus && (
        <div className="rounded-xl border-2 border-lime-400/70 bg-black/60 p-2 space-y-1.5">
          <div className="text-[11px] font-black tracking-[0.3em] text-lime-300 px-1">PRONTOS! ESCOLHAM:</div>
          {OPTS.map((o, i) => (
            <button key={o.k} onMouseEnter={() => setOpt(i)} onClick={() => { setOpt(i); S.current.opt = i; act(dev[0] as Device, 'ok'); }}
              className={`w-full text-left px-3 py-2.5 rounded-lg border-2 font-black text-sm transition ${opt === i ? 'border-amber-300 bg-amber-300/15 text-amber-100' : 'border-stone-700 bg-black/40 text-stone-300'}`}>{o.label()}</button>
          ))}
          <div className="text-[11px] text-stone-400 px-1">↑ ↓ escolhe · <b>✕</b> / <b>ENTER</b> confirma · <b>○</b> / <b>ESC</b> volta</div>
        </div>
      )}
      {step === 5 && (
        <div className="rounded-xl border-2 border-amber-300/70 bg-black/60 p-2">
          <div className="text-[11px] font-black tracking-[0.3em] text-amber-200 px-1 mb-1.5">ESCOLHER FASE · todas liberadas</div>
          <div className="grid grid-cols-3 gap-1.5">
            {MISSION_LIST.map((m, i) => (
              <button key={m.id} onMouseEnter={() => setFase(i)} onClick={() => go(m.id)}
                className={`text-left rounded-lg border-2 px-2 py-1.5 transition ${fase === i ? 'border-amber-300 bg-amber-300/15' : 'border-stone-700 bg-black/40'}`}>
                <div className="text-[9px] font-black tracking-widest text-stone-400">{missionLabel(m)} {doneMissions().includes(m.id) && <span className="text-lime-400">✓</span>}</div>
                <div className="text-xs font-black text-amber-100 leading-tight">{m.icon} {m.name.replace('OPERAÇÃO ', '')}</div>
              </button>
            ))}
          </div>
          <div className="text-[11px] text-stone-400 px-1 mt-1.5">Setas/direcional escolhem · <b>✕</b> / <b>ENTER</b> começa · <b>○</b> / <b>ESC</b> volta</div>
        </div>
      )}
      {step < 4 && (
        <div className="flex flex-wrap gap-2 items-center">
          {(step === 1 || step === 3) && dev[who]?.type === 'kbm' && <button onClick={() => { setStep(step + 1); setOpt(0); }} className="px-4 py-2 rounded-lg font-black text-sm border-2 border-amber-300/60 text-amber-100 bg-black/50">CONFIRMAR {tk?.name} ✓</button>}
          {step === 0 && <button onClick={() => act({ type: 'kbm' }, 'ok')} className="px-4 py-2 rounded-lg text-xs font-black border-2 border-stone-500 text-stone-200 bg-black/50">J1 COM TECLADO E MOUSE</button>}
          {step === 2 && dev[0]?.type !== 'kbm' && <button onClick={() => act({ type: 'kbm' }, 'ok')} className="px-4 py-2 rounded-lg text-xs font-black border-2 border-stone-500 text-stone-200 bg-black/50">J2 COM TECLADO E MOUSE</button>}
          {step > 0 && <button onClick={() => act(dev[who] || { type: 'kbm' }, 'back')} className="px-3 py-2 rounded-lg text-xs border border-stone-600 text-stone-300">← voltar</button>}
        </div>
      )}
      <div className="text-[11px] text-stone-400">
        {pads.length ? pads.map((n) => <div key={n}>🎮 {n}</div>) : <div>🎮 Nenhum controle detectado — conecte e <b>aperte qualquer botão</b> (o navegador só mostra o controle depois disso).</div>}
      </div>
    </div>
  );
}
