import { useEffect, useRef, useState } from 'react';

// Botão que só age se for SEGURADO por um tempo (evita sair da sala sem querer)
export default function HoldButton({ label, onDone, ms = 1600, className = '' }: { label: string; onDone: () => void; ms?: number; className?: string }) {
  const [p, setP] = useState(0); const raf = useRef(0), t0 = useRef(0), fired = useRef(false);
  const stop = () => { cancelAnimationFrame(raf.current); raf.current = 0; if (!fired.current) setP(0); };
  const start = (e: any) => {
    e.preventDefault(); fired.current = false; t0.current = performance.now();
    const step = () => { const k = Math.min(1, (performance.now() - t0.current) / ms); setP(k); if (k >= 1) { fired.current = true; onDone(); return; } raf.current = requestAnimationFrame(step); };
    raf.current = requestAnimationFrame(step);
  };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);
  return (
    <button onPointerDown={start} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      className={`relative overflow-hidden px-4 py-2 rounded-lg font-black tracking-wider text-sm border-2 border-red-400/60 bg-red-950/80 text-red-100 select-none touch-none ${className}`}>
      <span className="absolute inset-y-0 left-0 bg-red-600/70" style={{ width: `${p * 100}%` }} />
      <span className="relative">{p > 0 && p < 1 ? 'CONTINUE SEGURANDO…' : label}</span>
    </button>
  );
}
