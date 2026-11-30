import { useState } from 'react';
import { Sound } from '../game/audio';
import { radioOn, setRadioOn } from '../game/radio';

// Volumes separados (efeitos, música, vozes do rádio) + mudo geral. Fica salvo no aparelho.
export default function VolumePanel({ onMute, compact = false }: { onMute?: (m: boolean) => void; compact?: boolean }) {
  const [v, setV] = useState(() => (Sound as any).getVol());
  const [muted, setMuted] = useState(() => (Sound as any).muted);
  const [music, setMusic] = useState(() => (Sound as any).musicOn);
  const [radio, setRadio] = useState(() => radioOn());
  const set = (k: string, x: number) => {
    setV((Sound as any).setVol(k, x));
    if (k === 'music' && x > 0 && !music) setMusic((Sound as any).setMusic(true));
    if (k === 'voice' && x > 0 && !radio) setRadio(setRadioOn(true));
    if (muted && x > 0) { setMuted((Sound as any).setMuted(false)); onMute?.(false); }
  };
  const row = (k: string, icon: string, label: string, on: boolean, toggle: () => void) => (
    <div className="flex items-center gap-3">
      <button onClick={toggle} title={on ? 'Desligar' : 'Ligar'} className={`w-9 h-9 shrink-0 rounded-lg border-2 text-lg ${on ? 'border-lime-400/70 bg-lime-900/40' : 'border-stone-600 bg-black/60 opacity-60'}`}>{icon}</button>
      <div className="flex-1">
        <div className="flex justify-between text-[11px] font-black tracking-widest text-stone-300"><span>{label}</span><span>{on ? Math.round(v[k] * 100) + '%' : 'DESLIGADO'}</span></div>
        <input type="range" min={0} max={100} value={Math.round(v[k] * 100)} onChange={(e) => set(k, +e.target.value / 100)} className="w-full accent-lime-400 h-6" />
      </div>
    </div>
  );
  return (
    <div className={`text-left ${compact ? 'space-y-1' : 'space-y-2'}`} onPointerDown={(e) => e.stopPropagation()}>
      {row('sfx', '💥', 'EFEITOS', !muted, () => { const m = (Sound as any).toggle(); setMuted(m); onMute?.(m); })}
      {row('music', '🎵', 'MÚSICA', music && !muted, () => setMusic((Sound as any).setMusic(!music)))}
      {row('voice', '📻', 'VOZES DO RÁDIO', radio && !muted, () => setRadio(setRadioOn(!radio)))}
      <button onClick={() => { const m = (Sound as any).toggle(); setMuted(m); onMute?.(m); }} className={`w-full mt-1 py-2 rounded-lg border-2 text-xs font-black tracking-widest ${muted ? 'border-red-400/70 text-red-300 bg-red-950/40' : 'border-stone-500 text-stone-200 bg-black/50'}`}>
        {muted ? '🔇 SOM DESLIGADO — TOQUE PARA LIGAR' : '🔇 SILENCIAR TUDO'}
      </button>
    </div>
  );
}
