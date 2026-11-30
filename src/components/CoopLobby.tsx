import { useEffect, useRef, useState } from 'react';
import { TANKS } from '../game/tank';
import { MISSION_LIST, missionLabel } from '../game/missions';

// =====================================================================================
// Entrada do cooperativo (mesma tela): cada jogador "entra" com o SEU aparelho.
//   J1: ENTER no teclado ou ✕ no controle → escolhe o tanque (←/→ ou direcional) → confirma
//   J2: ✕ em outro controle (ou ENTER no teclado, se o J1 estiver no controle) → tanque → confirma
//   Pronto: ←/→ troca a missão · ✕/ENTER/OPTIONS começa · ○/ESC volta um passo
// =====================================================================================
export type Device = { type: 'kbm' } | { type: 'pad'; index: number; name?: string };
const PCOL = ['#ffd84a', '#6fd3ff'];
const IDS = Object.keys(TANKS);
const devName = (d?: Device | null) => (!d ? '' : d.type === 'kbm' ? '⌨️ Teclado e mouse' : `🎮 Controle ${d.index + 1}`);
const sameDev = (a?: Device | null, b?: Device | null) => !!a && !!b && a.type === b.type && (a.type === 'kbm' || (a as any).index === (b as any).index);

export default function CoopLobby({ kinds, setKind, setActive, mission, setMission, onStart, versus = false }: {
  kinds: string[]; setKind: (i: number, id: string) => void; setActive: (i: number) => void;
  mission: string; setMission: (id: string) => void; onStart: (devices: Device[]) => void; versus?: boolean;
}) {
  // passos: 0 J1 entra · 1 J1 tanque · 2 J2 entra · 3 J2 tanque · 4 pronto
  const [step, setStep] = useState(0);
  const [dev, setDev] = useState<(Device | null)[]>([null, null]);
  const [pads, setPads] = useState<string[]>([]);
  const S = useRef<any>({}); S.current = { step, dev, kinds, mission, setKind, setMission, onStart, versus }; // sempre a versão mais nova
  useEffect(() => { setActive(step >= 2 ? 1 : 0); }, [step]);

  // ações comuns a teclado e controle
  const act = (d: Device, a: 'ok' | 'back' | 'left' | 'right' | 'start') => {
    const { step, dev, kinds, mission, setKind, setMission, onStart, versus } = S.current, who = step <= 1 ? 0 : 1;
    if (a === 'back') { if (step > 0) { if (step === 2) setDev([dev[0], null]); if (step === 1) setDev([null, null]); setStep(step - 1); } return; }
    if (step === 0 && a === 'ok') { setDev([d, null]); setStep(1); return; }
    if (step === 2 && a === 'ok') { if (sameDev(d, dev[0])) return; setDev([dev[0], d]); setStep(3); return; }
    if ((step === 1 || step === 3) && sameDev(d, dev[who])) {
      if (a === 'ok') setStep(step + 1);
      if (a === 'left' || a === 'right') { const i = IDS.indexOf(kinds[who]), n = (i + (a === 'right' ? 1 : -1) + IDS.length) % IDS.length; setKind(who, IDS[n]); }
      return;
    }
    if (step === 4 && (sameDev(d, dev[0]) || sameDev(d, dev[1]))) {
      if (a === 'ok' || a === 'start') onStart(dev as Device[]);
      if (!versus && (a === 'left' || a === 'right')) { const L = MISSION_LIST, i = L.findIndex((m) => m.id === mission); setMission(L[(i + (a === 'right' ? 1 : -1) + L.length) % L.length].id); }
    }
  };

  // teclado
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const map: any = { Enter: 'ok', NumpadEnter: 'ok', Escape: 'back', Backspace: 'back', ArrowLeft: 'left', ArrowRight: 'right' };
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
        const b = (n: number) => !!(p.buttons[n] && p.buttons[n].pressed), x = p.axes[0] || 0;
        const now: Record<string, boolean> = { ok: b(0), back: b(1), start: b(9), left: b(14) || x < -0.6, right: b(15) || x > 0.6 }, pv = prev[p.index] || {};
        for (const a of ['ok', 'back', 'start', 'left', 'right']) if (now[a] && !pv[a]) act({ type: 'pad', index: p.index }, a as any);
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
            <div className="font-black text-amber-100">{(TANKS as any)[kinds[i]]?.name} {done && <span className="text-lime-400">✓</span>}</div>
            {!done && <div className="text-xs text-stone-300 mt-1">{isPad(dev[i]) ? <>Direcional <b>◀ ▶</b> troca o tanque · <b>✕</b> confirma · <b>○</b> volta</> : <>Setas <b>← →</b> ou clique no tanque · <b>ENTER</b> confirma · <b>ESC</b> volta</>}</div>}
          </div>
        )}
      </div>
    );
  };
  return (
    <div className="space-y-2">
      <div className="text-xs tracking-[0.3em] font-black text-stone-400">ENTRADA DOS JOGADORES</div>
      <div className="grid sm:grid-cols-2 gap-2">{card(0)}{card(1)}</div>
      {step === 4 ? (
        <div className="rounded-xl border-2 border-lime-400/70 bg-lime-950/40 p-3">
          <div className="text-sm text-lime-200 font-black">{versus ? 'PRONTOS PARA O DUELO! Primeiro a 5 abates vence.' : <>PRONTOS! {MISSION_LIST.find((m) => m.id === mission)?.icon} {missionLabel(MISSION_LIST.find((m) => m.id === mission))} · {MISSION_LIST.find((m) => m.id === mission)?.name}</>}</div>
          <div className="text-xs text-stone-300 mt-1">{versus ? '' : '◀ ▶ troca a missão · '}<b>✕</b> / <b>ENTER</b> / <b>OPTIONS</b> começa</div>
          <button onClick={() => onStart(dev as Device[])} className="mt-2 px-6 py-3 rounded-lg font-black tracking-widest border-2 text-white bg-gradient-to-b from-lime-600 to-lime-800 border-lime-300/50">INICIAR ▶</button>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2 items-center">
          {(step === 1 || step === 3) && dev[who]?.type === 'kbm' && <button onClick={() => setStep(step + 1)} className="px-4 py-2 rounded-lg font-black text-sm border-2 border-amber-300/60 text-amber-100 bg-black/50">CONFIRMAR {tk?.name} ✓</button>}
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
