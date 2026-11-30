import { useEffect, useRef } from 'react';
import { TouchState } from '../game/input';

// =====================================================================================
// Controles de toque. Escrevem direto em TouchState (sem re-render do React por toque),
// e o motor lê esse estado a cada quadro via Input.cmd('touch' | 'touchL' | 'touchR').
//  • layout 'full'  — 1 jogador: joystick flutuante (esq.), arrastar para mirar (dir.),
//                     CANHÃO, METRALHADORA e 5 táticos.
//  • layout 'split' — 2 jogadores no mesmo aparelho: cada metade tem joystick + 3 botões
//                     (a torre mira sozinha; ★ usa o melhor tático disponível).
// =====================================================================================

const buzz = () => { try { navigator.vibrate?.(12); } catch { /* sem vibração */ } };

type StickProps = { player: 0 | 1; kind: 'move' | 'aim'; zone: React.CSSProperties; home: { x: string; y: string }; color: string; hint?: string };
function Stick({ player, kind, zone, home, color, hint }: StickProps) {
  const zoneRef = useRef<HTMLDivElement>(null), baseRef = useRef<HTMLDivElement>(null), knobRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const z = zoneRef.current!, base = baseRef.current!, knob = knobRef.current!;
    let id = -1, ox = 0, oy = 0; const R = 54;
    const write = (x: number, y: number, on: boolean) => {
      const T: any = TouchState.p[player];
      if (kind === 'move') { T.mx = x; T.my = y; T.mOn = on; } else { T.ax = x; T.ay = y; T.aOn = on; }
    };
    const rest = () => { base.style.left = home.x; base.style.top = home.y; base.style.opacity = kind === 'aim' ? '0' : '.45'; knob.style.transform = 'translate(-50%,-50%)'; };
    const down = (e: PointerEvent) => {
      if (id !== -1) return; id = e.pointerId; try { z.setPointerCapture(id); } catch { /* */ }
      const r = z.getBoundingClientRect(); ox = e.clientX - r.left; oy = e.clientY - r.top;
      base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.style.opacity = '1'; write(0, 0, true); e.preventDefault();
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== id) return; const r = z.getBoundingClientRect();
      let dx = e.clientX - r.left - ox, dy = e.clientY - r.top - oy; const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`; write(dx / R, dy / R, true);
    };
    const up = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; write(0, 0, false); rest(); };
    rest();
    z.addEventListener('pointerdown', down); z.addEventListener('pointermove', move);
    z.addEventListener('pointerup', up); z.addEventListener('pointercancel', up); z.addEventListener('lostpointercapture', up as any);
    return () => { z.removeEventListener('pointerdown', down); z.removeEventListener('pointermove', move); z.removeEventListener('pointerup', up); z.removeEventListener('pointercancel', up); z.removeEventListener('lostpointercapture', up as any); write(0, 0, false); };
  }, [player, kind, home.x, home.y]);
  return (
    <div ref={zoneRef} className="absolute touch-none select-none" style={zone}>
      {hint && <div className="absolute bottom-2 w-full text-center text-[10px] tracking-widest text-white/40 font-bold pointer-events-none">{hint}</div>}
      <div ref={baseRef} className="absolute w-28 h-28 rounded-full pointer-events-none transition-opacity duration-150"
        style={{ transform: 'translate(-50%,-50%)', border: `3px solid ${color}`, background: 'radial-gradient(circle, rgba(0,0,0,.25), rgba(0,0,0,.45))', boxShadow: '0 0 18px rgba(0,0,0,.5)' }}>
        <div ref={knobRef} className="absolute left-1/2 top-1/2 w-12 h-12 rounded-full" style={{ background: color, boxShadow: '0 2px 10px rgba(0,0,0,.6), inset 0 -3px 0 rgba(0,0,0,.25)' }} />
      </div>
    </div>
  );
}

type BtnProps = { label: string; icon: string; size: number; style: React.CSSProperties; color: string; onDown: () => void; onUp?: () => void };
function Btn({ label, icon, size, style, color, onDown, onUp }: BtnProps) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const b = ref.current!; let id = -1;
    const d = (e: PointerEvent) => { e.preventDefault(); e.stopPropagation(); id = e.pointerId; try { b.setPointerCapture(id); } catch { /* */ } b.style.transform = 'scale(.9)'; buzz(); onDown(); };
    const u = (e: PointerEvent) => { if (e.pointerId !== id) return; id = -1; b.style.transform = ''; onUp?.(); };
    b.addEventListener('pointerdown', d); b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('lostpointercapture', u as any);
    return () => { b.removeEventListener('pointerdown', d); b.removeEventListener('pointerup', u); b.removeEventListener('pointercancel', u); b.removeEventListener('lostpointercapture', u as any); onUp?.(); };
  }, [onDown, onUp]);
  return (
    <button ref={ref} className="absolute rounded-full touch-none select-none flex flex-col items-center justify-center font-black text-white transition-transform duration-75"
      style={{ width: size, height: size, ...style, background: `radial-gradient(circle at 35% 30%, ${color}ee, ${color}88 60%, #000a)`, border: '3px solid rgba(255,255,255,.55)', boxShadow: '0 4px 14px rgba(0,0,0,.55)', textShadow: '0 1px 2px #000' }}>
      <span style={{ fontSize: size * 0.34, lineHeight: 1 }}>{icon}</span>
      <span style={{ fontSize: Math.max(8, size * 0.13), letterSpacing: '.05em', marginTop: 2 }}>{label}</span>
    </button>
  );
}

const TACS: [string, string, string, string][] = [['KeyQ', '🚀', 'FOGUETE', '#c56a1a'], ['KeyE', '💨', 'FUMAÇA', '#5f6b72'], ['KeyR', '🎯', 'MÍSSIL', '#a33b2b'], ['KeyF', '✴️', 'MINA', '#6b6b2a'], ['KeyC', '🧨', 'MORTEIRO', '#7a5a22']];

export default function TouchControls({ layout }: { layout: 'full' | 'split' }) {
  useEffect(() => { TouchState.reset(); return () => TouchState.reset(); }, [layout]);
  const T = (i: 0 | 1) => TouchState.p[i] as any;
  if (layout === 'full') {
    return (
      <div className="absolute inset-0 pointer-events-none">
        <div className="pointer-events-auto">
          <Stick player={0} kind="move" zone={{ left: 0, bottom: 0, width: '45%', height: '62%' }} home={{ x: '120px', y: 'calc(100% - 110px)' }} color="#ffd84a" hint="MOVER" />
          <Stick player={0} kind="aim" zone={{ right: 0, bottom: 0, width: '55%', height: '62%' }} home={{ x: '50%', y: '50%' }} color="#ff7a5a" hint="ARRASTE PARA MIRAR · SOLTE = MIRA AUTOMÁTICA" />
          <Btn label="CANHÃO" icon="💥" size={96} color="#c0392b" style={{ right: 22, bottom: 26 }} onDown={() => { T(0).fireL = true; }} onUp={() => { T(0).fireL = false; }} />
          <Btn label="METRALH." icon="🔫" size={74} color="#b7791f" style={{ right: 132, bottom: 20 }} onDown={() => { T(0).fireR = true; }} onUp={() => { T(0).fireR = false; }} />
          {TACS.map(([code, icon, label, col], i) => (
            <Btn key={code} label={label} icon={icon} size={54} color={col} style={{ right: 18 + i * 60, bottom: 136 }} onDown={() => { T(0).tac.push(code); }} />
          ))}
        </div>
      </div>
    );
  }
  // tela dividida no mesmo aparelho: metade esquerda = J1, metade direita = J2
  const half = (i: 0 | 1) => {
    const side = i === 0 ? 'left' : 'right', col = i === 0 ? '#ffd84a' : '#6fd3ff';
    return (
      <div key={i} className="pointer-events-auto">
        <Stick player={i} kind="move" zone={{ [side]: 0, bottom: 0, width: '30%', height: '70%' } as any} home={{ x: i === 0 ? '90px' : 'calc(100% - 90px)', y: 'calc(100% - 95px)' }} color={col} hint={`J${i + 1} MOVER`} />
        <Btn label="CANHÃO" icon="💥" size={76} color="#c0392b" style={{ [side]: '31%', bottom: 22 } as any} onDown={() => { T(i).fireL = true; }} onUp={() => { T(i).fireL = false; }} />
        <Btn label="METRALH." icon="🔫" size={60} color="#b7791f" style={{ [side]: 'calc(31% + 84px)', bottom: 18 } as any} onDown={() => { T(i).fireR = true; }} onUp={() => { T(i).fireR = false; }} />
        <Btn label="ESPECIAL" icon="★" size={56} color="#6a4fb3" style={{ [side]: '31%', bottom: 108 } as any} onDown={() => { T(i).tac.push('AUTO'); }} />
      </div>
    );
  };
  return <div className="absolute inset-0 pointer-events-none">{half(0)}{half(1)}</div>;
}
