import { useState } from 'react';
import { getCam, setCam, type CamMode } from '../game/camzoom';

// Distância da câmera (só no celular/tablet)
export default function CamToggle() {
  const [m, setM] = useState<CamMode>(getCam());
  const opt = (v: CamMode, label: string) => (
    <button onClick={() => { setCam(v); setM(v); }} className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-black border-2 ${m === v ? 'bg-sky-800 border-sky-400 text-white' : 'bg-stone-800 border-stone-600 text-stone-300'}`}>{label}</button>
  );
  return (
    <div className="rounded-xl border border-stone-700 bg-black/40 p-3 text-left">
      <div className="text-xs font-black tracking-widest text-sky-300 mb-1">🎥 CÂMERA</div>
      <div className="flex gap-2">{opt('longe', 'AFASTADA')}{opt('media', 'MÉDIA')}{opt('perto', 'PERTO')}</div>
      <div className="text-[11px] text-stone-400 mt-1.5">Afastada mostra mais do mapa, com tanque e textos menores.</div>
    </div>
  );
}
