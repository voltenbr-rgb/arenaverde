import { TANKS, CAMOS } from '../game/tank';
import TankPreview from './TankPreview';

const PCOL = ['#ffd84a', '#6fd3ff'];

// Seleção de tanque. Com 2 jogadores locais, abas J1/J2 escolhem tanques independentes.
export default function Garage({ kinds, setKind, players, active, setActive, compact, camos = {}, setCamo }:
  { kinds: string[]; setKind: (i: number, id: string) => void; players: 1 | 2; active: number; setActive: (i: number) => void; compact?: boolean; camos?: Record<string, string>; setCamo?: (tank: string, camo: string) => void }) {
  const all = Object.values(TANKS) as any[];
  const tk: any = (TANKS as any)[kinds[active]] || (TANKS as any).merkava;
  return (
    <div>
      {players === 2 && (
        <div className="flex gap-2 mb-3">
          {[0, 1].map((i) => (
            <button key={i} onClick={() => setActive(i)} className={`flex-1 rounded-lg border-2 px-3 py-2 text-left transition ${active === i ? 'bg-stone-800/95' : 'bg-black/60 border-stone-700 hover:border-stone-500'}`}
              style={{ borderColor: active === i ? PCOL[i] : undefined }}>
              <div className="text-[10px] tracking-[0.3em] font-black" style={{ color: PCOL[i] }}>JOGADOR {i + 1}</div>
              <div className="text-sm font-bold text-stone-200 truncate">{(TANKS as any)[kinds[i]]?.name}</div>
            </button>
          ))}
        </div>
      )}
      <div className="rounded-xl border-2 bg-gradient-to-b from-stone-800/95 to-stone-950/95 p-3 mb-3 grid sm:grid-cols-[260px_1fr] gap-3 items-center"
        style={{ borderColor: PCOL[active] + 'cc', boxShadow: `0 0 24px ${PCOL[active]}22` }}>
        {!compact && <TankPreview kind={tk.id} camo={camos[tk.id] || 'original'} active />}
        <div>
          <div className="flex items-baseline justify-between gap-2"><span className="font-black text-lg tracking-wide" style={{ color: PCOL[active] }}>{tk.name}</span><span className="text-[10px] tracking-widest text-stone-400 uppercase">{tk.origin}</span></div>
          <p className="text-xs text-stone-300 my-2">{tk.desc}</p>
          {Object.entries(tk.stats).map(([k, v]: any) => (
            <div key={k} className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-stone-400 mb-1">
              <span className="w-20">{k}</span>
              <div className="flex-1 h-2 rounded-full bg-black/70 overflow-hidden border border-black"><div className="h-full" style={{ width: `${v * 100}%`, background: `linear-gradient(90deg, ${PCOL[active]}99, ${PCOL[active]})` }} /></div>
            </div>
          ))}
        </div>
      </div>
      {setCamo && (
        <div className="mb-3 rounded-xl border border-stone-700 bg-black/55 p-2">
          <div className="flex justify-between text-[10px] font-black tracking-[0.25em] text-stone-400 mb-1.5"><span>CAMUFLAGEM</span><span style={{ color: PCOL[active] }}>{CAMOS.find((c) => c.id === (camos[tk.id] || 'original'))?.name}</span></div>
          <div className="flex flex-wrap gap-1.5">
            {CAMOS.map((c) => {
              const on = (camos[tk.id] || 'original') === c.id;
              const bg = c.ramp ? `linear-gradient(135deg, ${c.ramp[3]} 0 22%, ${c.ramp[1]} 22% 45%, ${c.ramp[2]} 45% 70%, ${c.ramp[0]} 70%)` : 'repeating-linear-gradient(45deg,#5a6441 0 6px,#3c442a 6px 12px)';
              return <button key={c.id} title={c.name} onClick={() => setCamo(tk.id, c.id)} className={`w-9 h-9 rounded-lg border-2 transition ${on ? 'scale-110' : 'border-stone-700 hover:border-stone-400'}`} style={{ background: bg, borderColor: on ? PCOL[active] : undefined, boxShadow: on ? `0 0 10px ${PCOL[active]}88` : undefined }} />;
            })}
          </div>
        </div>
      )}
      <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
        {all.map((t, i) => {
          const on = kinds[active] === t.id, other = players === 2 && kinds[1 - active] === t.id;
          return (
            <button key={t.id} onClick={() => setKind(active, t.id)} title={t.name}
              className={`relative rounded-lg border-2 p-1 pb-1.5 transition bg-black/70 ${on ? 'bg-stone-800/90' : 'border-stone-700 hover:border-stone-400'}`} style={{ borderColor: on ? PCOL[active] : undefined }}>
              {other && <span className="absolute top-1 right-1 text-[8px] font-black px-1 rounded" style={{ background: PCOL[1 - active], color: '#000' }}>J{2 - active}</span>}
              <TankPreview kind={t.id} camo={camos[t.id] || 'original'} still w={104} h={64} scale={0.42} delay={i * 60} />
              <div className={`text-[9px] font-bold leading-tight tracking-wide truncate ${on ? 'text-amber-100' : 'text-stone-300'}`}>{t.name}</div>
              <div className="text-[8px] text-stone-500 uppercase tracking-wider">{t.origin}</div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
