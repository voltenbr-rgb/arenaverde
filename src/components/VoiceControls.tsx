import { useEffect, useRef, useState } from 'react';
import type { Net } from '../game/net';

// Voz entre os dois jogadores: ligar/desligar o próprio microfone e ouvir/silenciar o parceiro
export default function VoiceControls({ net, compact = false, side = 'right' }: { net: Net | null; compact?: boolean; side?: 'left' | 'right' }) {
  const [, force] = useState(0);
  useEffect(() => { if (!net) return; return net.on('voice', () => force((k) => k + 1)); }, [net]);
  // barrinhas de volume (atualizadas direto no DOM, sem redesenhar o React)
  const micBar = useRef<HTMLSpanElement>(null), parBar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!net) return; let raf = 0;
    const f = () => { const n: any = net; if (micBar.current) micBar.current.style.width = `${Math.round(n.level('mic') * 100)}%`; if (parBar.current) parBar.current.style.width = `${Math.round(n.level('partner') * 100)}%`; raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f); return () => cancelAnimationFrame(raf);
  }, [net]);
  const bar = (r: any, col: string) => <span className="absolute left-1 right-1 bottom-1 h-1 rounded bg-black/60 overflow-hidden"><span ref={r} className="block h-full" style={{ width: 0, background: col }} /></span>;
  if (!net) return null;
  const n: any = net;
  const mic = () => n.setMic(!n.micOn), hear = () => n.setHear(!n.hear);
  if (compact) {
    const b = 'relative w-12 h-12 rounded-lg bg-gradient-to-b from-stone-700 to-stone-900 border-2 text-white text-xl shadow-lg';
    return (<>
      {n.voiceErr && <div className={`absolute top-full mt-1 ${side === 'left' ? 'left-0' : 'right-0'} w-64 text-xs text-red-200 bg-red-950/90 border border-red-600 rounded p-2 z-30`}>{n.voiceErr}</div>}
      <button onClick={mic} title="Microfone" className={`${b} ${n.micOn ? 'border-lime-400' : 'border-stone-400/60 opacity-80'}`}>🎤{!n.micOn && <span className="absolute inset-0 flex items-center justify-center text-red-500 text-3xl font-black">／</span>}{bar(micBar, '#9be85a')}</button>
      <button onClick={hear} title="Ouvir parceiro" className={`${b} ${n.hear ? 'border-sky-400' : 'border-stone-400/60 opacity-80'}`}>🎧{!n.hear && <span className="absolute inset-0 flex items-center justify-center text-red-500 text-3xl font-black">／</span>}{n.partnerMic && n.hear && <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-lime-400 animate-pulse" />}{bar(parBar, '#6fd3ff')}</button>
    </>);
  }
  const b = 'flex-1 px-3 py-2 rounded-lg font-black text-sm border-2 transition';
  return (
    <div className="rounded-xl border border-stone-700 bg-black/50 p-3 text-left">
      <div className="text-xs font-black tracking-widest text-sky-300 mb-2">🎙️ VOZ COM O PARCEIRO</div>
      <div className="flex gap-2">
        <button onClick={mic} className={`${b} ${n.micOn ? 'bg-lime-800 border-lime-400 text-white' : 'bg-stone-800 border-stone-500 text-stone-300'}`}>🎤 MICROFONE {n.micOn ? 'LIGADO' : 'DESLIGADO'}</button>
        <button onClick={hear} className={`${b} ${n.hear ? 'bg-sky-800 border-sky-400 text-white' : 'bg-stone-800 border-stone-500 text-stone-300'}`}>🎧 PARCEIRO {n.hear ? 'COM SOM' : 'MUDO'}</button>
      </div>
      <div className="text-[11px] mt-2 text-stone-400">{n.voiceErr ? <span className="text-red-300">{n.voiceErr}</span> : n.partnerMic ? <span className="text-lime-300">● O parceiro está com o microfone ligado</span> : 'O parceiro está com o microfone desligado.'} Use fone de ouvido para evitar eco.</div>
    </div>
  );
}
