import { useEffect, useRef } from 'react';

// Vídeo de abertura (gravado com o próprio jogo — public/video). Celular recebe a versão 480p.
const base = (() => { try { return (import.meta as any).env?.BASE_URL || '/'; } catch { return '/'; } })();
export const INTRO_SRC = () => base + (typeof innerWidth !== 'undefined' && Math.max(innerWidth, innerHeight) < 1000 ? 'video/abertura_480.mp4' : 'video/abertura.mp4');
export const INTRO_POSTER = base + 'video/abertura_capa.jpg';
export const introSeen = () => { try { return localStorage.getItem('intro_seen') === '1'; } catch { return true; } };
export const markIntroSeen = () => { try { localStorage.setItem('intro_seen', '1'); } catch { /* */ } };

export default function IntroVideo({ onClose }: { onClose: () => void }) {
  const v = useRef<HTMLVideoElement>(null);
  const close = () => { markIntroSeen(); onClose(); };
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') close(); };
    addEventListener('keydown', k); v.current?.play().catch(() => { /* navegador bloqueou: o jogador toca no play */ });
    return () => removeEventListener('keydown', k);
  }, []);
  return (
    <div className="fixed inset-0 z-[60] bg-black flex items-center justify-center touch-auto">
      <video ref={v} src={INTRO_SRC()} poster={INTRO_POSTER} playsInline autoPlay muted onEnded={close} onClick={(e) => { const el = e.currentTarget; if (el.paused) el.play(); }} className="w-full h-full object-contain" />
      <button onClick={close} className="absolute top-3 right-3 px-4 py-2 rounded-lg bg-black/70 border-2 border-amber-300/70 text-amber-200 text-sm font-black tracking-widest">PULAR ⏭</button>
    </div>
  );
}
