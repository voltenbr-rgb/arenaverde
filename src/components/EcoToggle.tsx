import { useEffect, useState } from 'react';
import { getEco, setEco, ecoActive, ecoBattLow, type EcoMode } from '../game/eco';

// Escolha do modo economia (fica salvo no aparelho)
export default function EcoToggle() {
  const [m, setM] = useState<EcoMode>(getEco()); const [, force] = useState(0);
  useEffect(() => { const f = () => { setM(getEco()); force((k) => k + 1); }; addEventListener('eco', f); return () => removeEventListener('eco', f); }, []);
  const opt = (v: EcoMode, label: string) => (
    <button onClick={() => setEco(v)} className={`flex-1 px-2 py-1.5 rounded-lg text-xs font-black border-2 ${m === v ? 'bg-lime-800 border-lime-400 text-white' : 'bg-stone-800 border-stone-600 text-stone-300'}`}>{label}</button>
  );
  return (
    <div className="rounded-xl border border-stone-700 bg-black/40 p-3 text-left">
      <div className="text-xs font-black tracking-widest text-amber-200 mb-1">⚡ MODO ECONOMIA {ecoActive() && <span className="text-lime-300">· ATIVO</span>}</div>
      <div className="flex gap-2">{opt('auto', 'AUTOMÁTICO')}{opt('on', 'LIGADO')}{opt('off', 'DESLIGADO')}</div>
      <div className="text-[11px] text-stone-400 mt-1.5">30 quadros por segundo, imagem um pouco mais leve e menos efeitos: o aparelho esquenta menos e a bateria dura mais.{m === 'auto' && (ecoBattLow() ? ' Ligado agora: bateria baixa.' : ' No automático, liga sozinho com a bateria abaixo de 35%.')}</div>
    </div>
  );
}
