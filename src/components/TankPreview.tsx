import { useEffect, useRef } from 'react';
import { TankRenderer } from '../game/tank';

// Prévia do tanque (usa o mesmo renderizador do jogo). `still` desenha uma única vez (miniaturas).
export default function TankPreview({ kind, camo = 'original', active = false, still = false, w = 260, h = 170, scale = 1, delay = 0 }:
  { kind: string; camo?: string; active?: boolean; still?: boolean; w?: number; h?: number; scale?: number; delay?: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current; if (!c) return;
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);
    c.width = w * dpr; c.height = h * dpr;
    const g = c.getContext('2d')!; let tr: any = null;
    let raf = 0, timer = 0; const t0 = performance.now();
    const draw = (now: number) => {
      if (!tr) tr = new (TankRenderer as any)(kind, 2, still ? 2 : 16, camo);
      const time = (now - t0) / 1000;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      const gr = g.createRadialGradient(w / 2, h * 0.68, 6, w / 2, h * 0.68, w * 0.5);
      gr.addColorStop(0, 'rgba(120,110,70,.55)'); gr.addColorStop(1, 'rgba(20,26,14,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(w / 2, h * 0.68, w * 0.48, h * 0.28, 0, 0, 7); g.fill();
      const hull = -Math.PI * 0.6;
      // A torre oscila em poucas posições: reaproveita o cache e mantém a prévia leve.
      const sweep = still ? 0.35 : Math.round(Math.sin(time * (active ? 0.9 : 0.4)) * 6) / 6 * 0.9;
      g.setTransform(dpr * scale, 0, 0, dpr * scale, (w / 2 + 6) * dpr * (1 - scale), h * 0.66 * dpr * (1 - scale));
      tr.draw(g, { a: hull, ta: hull + sweep, v: 0, tread: 0, tp: 0, recoil: 0, hit: 0, eq: 15 }, w / 2 + 6, h * 0.66, dpr * scale, time);
      if (!still && visible) raf = requestAnimationFrame(draw); else { running = false; if (still) tr = null; }
    };
    // Só anima quando a prévia está visível (economiza CPU/bateria na landing e na garagem)
    let visible = true, running = false;
    const startLoop = () => { if (running || !visible) return; running = true; raf = requestAnimationFrame(draw); };
    const io = 'IntersectionObserver' in window ? new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) startLoop(); else { cancelAnimationFrame(raf); running = false; } }) : null;
    io?.observe(c);
    timer = window.setTimeout(startLoop, delay);
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); io?.disconnect(); };
  }, [kind, camo, active, still, w, h, scale, delay]);
  return <canvas ref={ref} style={{ width: w, height: h }} className="block mx-auto max-w-full" />;
}
