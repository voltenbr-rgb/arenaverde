import { useEffect, useRef, useState } from 'react';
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

type HudItem = { x?: number; y?: number; opacity: number };
type HudConfig = Record<string, HudItem>;
const HUD_KEY = 'arenaverde-hud-v1';
function loadHud(): HudConfig { try { return JSON.parse(localStorage.getItem(HUD_KEY) || '{}'); } catch { return {}; } }
// Estado mostrado em cima do botão: usos restantes (n), recarga (cd segundos de max) ou vazio
export type BtnStat = { n?: number; cd: number; max: number; empty?: boolean } | null;
type BtnProps = { id: string; label: string; icon: string; size: number; style: React.CSSProperties; color: string; onDown: () => void; onUp?: () => void; editing: boolean; item?: HudItem; onSave: (id: string, item: HudItem) => void; root: React.RefObject<HTMLDivElement | null>; stat?: () => BtnStat };
function Btn({ id, label, icon, size, style, color, onDown, onUp, editing, item, onSave, root, stat }: BtnProps) {
  const ref = useRef<HTMLButtonElement>(null), drag = useRef<number>(-1), draft = useRef<HudItem | null>(null);
  const ringR = useRef<SVGCircleElement>(null), shadeR = useRef<HTMLSpanElement>(null), timeR = useRef<HTMLSpanElement>(null), cntR = useRef<HTMLSpanElement>(null), xR = useRef<HTMLSpanElement>(null);
  // Atualiza contador/recarga/vazio direto no DOM ~10x por segundo (sem redesenhar o React)
  useEffect(() => {
    if (!stat) return; let alive = true, last = '';
    const C = 2 * Math.PI * ((size - 6) / 2 - 2.5);
    const tick = () => {
      if (!alive) return; const S = stat();
      const n = S?.n, empty = !!S && (S.empty || n === 0), k = S && S.cd > 0 && !empty ? Math.min(1, S.cd / (S.max || 1)) : 0, sec = S && S.cd > 0 ? (S.cd < 1 ? S.cd.toFixed(1) : String(Math.ceil(S.cd))) : '';
      const sig = `${n}|${empty}|${k.toFixed(2)}|${sec}`;
      if (sig !== last) {
        last = sig;
        if (ringR.current) { ringR.current.style.strokeDashoffset = String(C * (1 - k)); ringR.current.style.opacity = k > 0 ? '1' : '0'; }
        if (shadeR.current) { shadeR.current.style.opacity = k > 0 || empty ? '1' : '0'; shadeR.current.style.background = empty ? 'rgba(20,20,20,.72)' : 'rgba(0,0,0,.55)'; }
        if (timeR.current) { timeR.current.textContent = k > 0 ? sec : ''; }
        if (cntR.current) { cntR.current.textContent = n === undefined ? '' : String(n); cntR.current.style.display = n === undefined ? 'none' : 'flex'; cntR.current.style.background = empty ? '#7a1f1f' : '#111'; }
        if (xR.current) xR.current.style.opacity = empty ? '1' : '0';
      }
      setTimeout(() => alive && requestAnimationFrame(tick), 100);
    };
    tick(); return () => { alive = false; };
  }, [stat, size]);
  const [preview, setPreview] = useState<HudItem | null>(null);
  useEffect(() => {
    const b = ref.current!; let pointer = -1;
    if (editing) { onUp?.(); return; }
    const d = (e: PointerEvent) => { e.preventDefault(); e.stopPropagation(); pointer = e.pointerId; try { b.setPointerCapture(pointer); } catch { /* */ } b.style.transform = 'scale(.9)'; buzz(); onDown(); };
    const u = (e: PointerEvent) => { if (e.pointerId !== pointer) return; pointer = -1; b.style.transform = ''; onUp?.(); };
    b.addEventListener('pointerdown', d); b.addEventListener('pointerup', u); b.addEventListener('pointercancel', u); b.addEventListener('lostpointercapture', u as any);
    return () => { b.removeEventListener('pointerdown', d); b.removeEventListener('pointerup', u); b.removeEventListener('pointercancel', u); b.removeEventListener('lostpointercapture', u as any); onUp?.(); };
  }, [onDown, onUp, editing]);
  const active = preview || item;
  const positionStyle: React.CSSProperties = active && active.x !== undefined && active.y !== undefined ? { left: `${active.x}%`, top: `${active.y}%`, right: 'auto', bottom: 'auto' } : style;
  const pointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!editing) return;
    e.preventDefault(); e.stopPropagation(); drag.current = e.pointerId;
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { /* */ }
    const rect = root.current?.getBoundingClientRect(); if (!rect) return;
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left - size / 2) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top - size / 2) / rect.height) * 100));
    const next = { x, y, opacity: active?.opacity ?? 0.9 }; draft.current = next; setPreview(next);
  };
  const pointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!editing || drag.current !== e.pointerId) return;
    const rect = root.current?.getBoundingClientRect(); if (!rect) return;
    const next = { x: Math.max(0, Math.min(100, ((e.clientX - rect.left - size / 2) / rect.width) * 100)), y: Math.max(0, Math.min(100, ((e.clientY - rect.top - size / 2) / rect.height) * 100)), opacity: active?.opacity ?? 0.9 };
    draft.current = next; setPreview(next);
  };
  const pointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (drag.current !== e.pointerId) return; drag.current = -1;
    if (draft.current) onSave(id, draft.current); draft.current = null; setPreview(null);
  };
  return (
    <button ref={ref} type="button" onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp} onPointerCancel={pointerUp}
      className={`pointer-events-auto absolute rounded-full touch-none select-none flex flex-col items-center justify-center font-black text-white transition-transform duration-75 ${editing ? 'ring-4 ring-lime-300 cursor-move' : ''}`}
      style={{ width: size, height: size, ...positionStyle, opacity: active?.opacity ?? 0.9, touchAction: 'none', background: `radial-gradient(circle at 35% 30%, ${color}ee, ${color}88 60%, #000a)`, border: '3px solid rgba(255,255,255,.55)', boxShadow: '0 4px 14px rgba(0,0,0,.55)', textShadow: '0 1px 2px #000' }}>
      <span style={{ fontSize: size * 0.34, lineHeight: 1 }}>{icon}</span>
      <span style={{ fontSize: Math.max(8, size * 0.13), letterSpacing: '.05em', marginTop: 2 }}>{label}</span>
      {stat && <>
        {/* recarga: o botão escurece e um anel claro vai se fechando, com os segundos no meio */}
        <span ref={shadeR} className="absolute inset-0 rounded-full pointer-events-none transition-opacity" style={{ background: 'rgba(0,0,0,.55)', opacity: 0 }} />
        <svg className="absolute inset-0 pointer-events-none" width={size - 6} height={size - 6} style={{ transform: 'rotate(-90deg)' }}>
          <circle ref={ringR} cx={(size - 6) / 2} cy={(size - 6) / 2} r={(size - 6) / 2 - 2.5} fill="none" stroke="#ffe27a" strokeWidth={4} strokeLinecap="round" strokeDasharray={2 * Math.PI * ((size - 6) / 2 - 2.5)} style={{ strokeDashoffset: 0, opacity: 0 }} />
        </svg>
        <span ref={timeR} className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ fontSize: size * 0.36, color: '#fff', textShadow: '0 0 4px #000, 0 1px 2px #000' }} />
        <span ref={cntR} className="absolute -top-1 -right-1 rounded-full items-center justify-center pointer-events-none" style={{ minWidth: 20, height: 20, padding: '0 5px', fontSize: 12, border: '2px solid rgba(255,255,255,.75)', display: 'none' }} />
        <span ref={xR} className="absolute inset-0 flex items-center justify-center pointer-events-none" style={{ fontSize: size * 0.62, color: '#ff5a4a', textShadow: '0 0 4px #000', opacity: 0 }}>✕</span>
      </>}
    </button>
  );
}
const TACS: [string, string, string, string][] = [['KeyQ', '🚀', 'FOGUETE', '#c56a1a'], ['KeyE', '💨', 'FUMAÇA', '#5f6b72'], ['KeyR', '🎯', 'MÍSSIL', '#a33b2b'], ['KeyF', '✴️', 'MINA', '#6b6b2a'], ['KeyC', '🧨', 'MORTEIRO', '#7a5a22']];

export default function TouchControls({ layout, extraBtn = false, getGame }: { layout: 'full' | 'split'; extraBtn?: boolean; getGame?: () => any }) {
  useEffect(() => { TouchState.reset(); return () => TouchState.reset(); }, [layout]);
  const T = (i: 0 | 1) => TouchState.p[i] as any;
  const root = useRef<HTMLDivElement>(null);
  const [hud, setHud] = useState<HudConfig>(loadHud);
  const [editing, setEditing] = useState(false);
  const [selected, setSelected] = useState('cannon');
  const saveItem = (id: string, item: HudItem) => setHud((old) => { const next = { ...old, [id]: item }; try { localStorage.setItem(HUD_KEY, JSON.stringify(next)); } catch { /* */ } return next; });
  const setOpacity = (value: number) => saveItem(selected, { ...(hud[selected] || {}), opacity: value });
  // Estado de cada botão lido do jogo (jogador local nº i). Sem jogo (ainda carregando) = nada.
  const statRefs = useRef<Record<string, () => BtnStat>>({});
  const pl = (i: number) => { const g = getGame?.(); if (!g) return null; return layout === 'full' ? g.players[g.locals[0]] : g.players[i]; };
  const memo = (k: string, f: () => BtnStat) => (statRefs.current[k] ||= f);
  const tacStat = (i: number, code: string) => memo(`t${i}${code}`, () => { const p = pl(i); const s = p?.tac?.[code]; return s ? { n: s.n, cd: s.cd, max: s.max, empty: s.n <= 0 } : null; });
  const cannonStat = (i: number) => memo(`c${i}`, () => { const p = pl(i); return p ? { cd: p.t.cannonCd, max: 2.5 } : null; });
  const mgStat = (i: number) => memo(`m${i}`, () => { const p = pl(i); return p ? { cd: p.t.mgCooling, max: 10 } : null; });
  const actionButtons = layout === 'full'
    ? [
      { id: 'cannon', label: 'CANHÃO', icon: '💥', size: 96, color: '#c0392b', style: { right: 22, bottom: 26 }, down: () => { T(0).fireL = true; }, up: () => { T(0).fireL = false; }, stat: cannonStat(0) },
      { id: 'mg', label: 'METRALH.', icon: '🔫', size: 74, color: '#b7791f', style: { right: 132, bottom: 20 }, down: () => { T(0).fireR = true; }, up: () => { T(0).fireR = false; }, stat: mgStat(0) },
      ...TACS.map(([code, icon, label, color], i) => ({ id: `tac-${code}`, label, icon, size: 54, color, style: { right: 18 + i * 60, bottom: 136 }, down: () => { T(0).tac.push(code); }, stat: tacStat(0, code) })),
    ]
    : [0, 1].flatMap((i) => {
      const side = i === 0 ? 'left' : 'right';
      return [
        { id: `p${i}-cannon`,  label: 'CANHÃO', icon: '💥', size: 76, color: '#c0392b', style: { [side]: '31%', bottom: 22 }, down: () => { T(i as 0 | 1).fireL = true; }, up: () => { T(i as 0 | 1).fireL = false; }, stat: cannonStat(i) },
        { id: `p${i}-mg`, label: 'METRALH.', icon: '🔫', size: 60, color: '#b7791f', style: { [side]: 'calc(31% + 84px)', bottom: 18 }, down: () => { T(i as 0 | 1).fireR = true; }, up: () => { T(i as 0 | 1).fireR = false; } },
        { id: `p${i}-special`, label: 'ESPECIAL', icon: '★', size: 56, color: '#6a4fb3', style: { [side]: '31%', bottom: 108 }, down: () => { T(i as 0 | 1).tac.push('AUTO'); } },
      ];
    });
  return (
    <div ref={root} className="absolute inset-0 pointer-events-none">
      <div className="absolute inset-0 pointer-events-none">
        {layout === 'full' ? <>
          <div className="pointer-events-auto">
            <Stick player={0} kind="move" zone={{ left: 0, bottom: 0, width: '45%', height: '62%' }} home={{ x: '120px', y: 'calc(100% - 110px)' }} color="#ffd84a" hint="MOVER" />
            <Stick player={0} kind="aim" zone={{ right: 0, bottom: 0, width: '55%', height: '62%' }} home={{ x: '50%', y: '50%' }} color="#ff7a5a" hint="ARRASTE PARA MIRAR · SOLTE = MIRA AUTOMÁTICA" />
          </div>
        </> : <div className="pointer-events-auto">{([0, 1] as const).map((i) => {
          const side = i === 0 ? 'left' : 'right', color = i === 0 ? '#ffd84a' : '#6fd3ff';
          return <Stick key={i} player={i} kind="move" zone={{ [side]: 0, bottom: 0, width: '30%', height: '70%' } as any} home={{ x: i === 0 ? '90px' : 'calc(100% - 90px)', y: 'calc(100% - 95px)' }} color={color} hint={`J${i + 1} MOVER`} />;
        })}</div>}
        {actionButtons.map((b: any) => <Btn key={b.id} {...b} editing={editing} item={hud[b.id]} onSave={saveItem} root={root} onDown={b.down} onUp={b.up} stat={b.stat} />)}
      </div>
      {/* Ao lado dos botões de som e pausa, para não cobrir o painel de status */}
      <div className={`absolute ${extraBtn ? 'right-[11rem]' : 'right-[7.5rem]'} top-2 z-40 pointer-events-auto flex flex-col items-end gap-2`}>
        <button type="button" onClick={() => setEditing((v) => !v)} title="Personalizar controles" className="h-12 rounded-lg border-2 border-lime-300/60 bg-black/70 px-3 text-xs font-black tracking-wider text-lime-200 shadow-lg">
          {editing ? '✓ OK' : '⚙ HUD'}
        </button>
        {editing && <div className="w-56 rounded-xl border border-stone-400/60 bg-black/90 p-3 text-white shadow-2xl">
          <div className="mb-2 text-xs font-black text-amber-200">PERSONALIZAR CONTROLES</div>
          <div className="mb-2 text-[10px] text-stone-300">Escolha um botão e arraste-o na tela.</div>
          <select value={selected} onChange={(e) => setSelected(e.target.value)} className="w-full rounded bg-stone-800 p-2 text-xs">
            {actionButtons.map((b) => <option key={b.id} value={b.id}>{b.label}{b.id.startsWith('p0-') ? ' · J1' : b.id.startsWith('p1-') ? ' · J2' : ''}</option>)}
          </select>
          <label className="mt-3 block text-xs text-stone-200">Transparência: {Math.round((hud[selected]?.opacity ?? 0.9) * 100)}%</label>
          <input aria-label="Transparência do botão" className="mt-2 w-full accent-lime-400" type="range" min="20" max="100" step="5" value={Math.round((hud[selected]?.opacity ?? 0.9) * 100)} onChange={(e) => setOpacity(Number(e.target.value) / 100)} />
          <button type="button" onClick={() => { try { localStorage.removeItem(HUD_KEY); } catch { /* */ } setHud({}); }} className="mt-3 w-full rounded border border-stone-500 px-2 py-1.5 text-[10px] font-bold text-stone-200">RESTAURAR PADRÃO</button>
          <p className="mt-2 text-[10px] text-lime-200">As alterações são salvas automaticamente neste aparelho.</p>
        </div>}
      </div>
    </div>
  );
}
