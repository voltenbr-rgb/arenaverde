import { useEffect, useRef, useState } from 'react';
import { Sound } from '../game/audio';

// Tela de carregamento antes de cada missão: confere de verdade se está tudo pronto
//  • arquivos do jogo (imagens) • missão baixada e inteira • terreno preparado em volta do início
//  • sons • desenhos dos tanques • conexão com o parceiro (online)
// Fica no mínimo MIN_MS na tela e libera o jogo (que estava parado) quando tudo fica OK.
export type LoadInfo = { name: string; icon: string; desc?: string; label?: string; online?: boolean; mission: 'run' | 'ok' | 'fail'; err?: string; t0: number };
const MIN_MS = 3500;
const TIPS = [
  'Os equipamentos não vêm com o tanque: pegue mísseis, minas, morteiros e fumaça espalhados pelo mapa.',
  'Destrua as casas-ninho: enquanto estiverem de pé, os zumbis continuam saindo delas.',
  'A mira automática trava no zumbi mais perto. Os mísseis seguem o alvo travado.',
  'Atropelar zumbis funciona, mas os grandões machucam a blindagem.',
  'Fumaça esconde você dos cuspidores. Use para fugir de um cerco.',
  'No escuro e na chuva, fique perto do farol do seu tanque.',
  'Escolta: o comboio e o trem só andam com você por perto.',
  'No celular, a câmera pode ficar Afastada, Média ou Perto, na pausa.',
];
type St = 'wait' | 'run' | 'ok' | 'warn' | 'fail';

export default function LoadingScreen({ load, assetsOk, getGame, onReady, onRetry, onBack }: {
  load: LoadInfo; assetsOk: boolean; getGame: () => any; onReady: () => void; onRetry: () => void; onBack: () => void;
}) {
  const [, tick] = useState(0); const tip = useRef(TIPS[Math.floor(Math.random() * TIPS.length)]); const fired = useRef(false);
  useEffect(() => { const id = setInterval(() => tick((k) => k + 1), 100); return () => clearInterval(id); }, []);
  const g = getGame(), el = performance.now() - load.t0, snd = Sound.sfxStatus();
  const sndDone = snd.ok + snd.fail >= snd.total || el > 5000;
  const net = g && g.net, partnerOk = !load.online || !net || net.open;
  const steps: [string, St, string?][] = [
    ['Arquivos do jogo', assetsOk ? 'ok' : 'run'],
    ['Missão baixada e conferida', load.mission === 'ok' ? 'ok' : load.mission === 'fail' ? 'fail' : 'run'],
    ['Terreno da área inicial', !g ? 'wait' : g.terrain >= 1 ? 'ok' : 'run', g && g.terrain < 1 ? `${Math.round(g.terrain * 100)}%` : undefined],
    ['Sons', sndDone ? (snd.fail ? 'warn' : 'ok') : 'run', snd.fail && sndDone ? 'alguns sons sintetizados' : undefined],
    ['Tanques e efeitos', !g ? 'wait' : g.drawn ? 'ok' : 'run'],
  ];
  if (load.online) steps.push(['Conexão com o parceiro', partnerOk ? 'ok' : el > 4000 ? 'warn' : 'run', !partnerOk && el > 4000 ? 'ele entra quando conectar' : undefined]);
  const done = steps.every(([, s]) => s === 'ok' || s === 'warn');
  const real = steps.filter(([, s]) => s === 'ok' || s === 'warn').length / steps.length;
  // a barra anda junto com o tempo mínimo, para não "pular" de 0 a 100
  const pct = Math.round(Math.min(real, Math.max(0.05, el / MIN_MS)) * 100);
  useEffect(() => { if (done && el >= MIN_MS && !fired.current) { fired.current = true; onReady(); } });
  const icon = (s: St) => (s === 'ok' ? <span className="text-lime-400 font-black">✓</span> : s === 'warn' ? <span className="text-amber-300">!</span> : s === 'fail' ? <span className="text-red-400">✖</span> : s === 'run' ? <span className="inline-block animate-spin text-sky-300">◌</span> : <span className="text-stone-600">•</span>);
  return (
    <div className="absolute inset-0 z-[55] flex items-center justify-center p-4 touch-auto" style={{ background: 'radial-gradient(ellipse at 50% 40%, #26361a 0%, #0d130a 65%, #050805 100%)' }}>
      <div className="w-full max-w-xl text-stone-200">
        <div className="flex items-center gap-4 mb-4">
          <img src="/icons/icon-192.png" alt="" className="w-14 h-14 rounded-xl shadow-lg" />
          <div className="min-w-0">
            <div className="text-[11px] tracking-[0.35em] font-black text-sky-300">{load.label || 'CARREGANDO'}</div>
            <div className="text-2xl md:text-3xl font-black text-amber-200 leading-tight truncate">{load.icon} {load.name}</div>
          </div>
        </div>
        {load.desc && <p className="text-sm text-stone-300 mb-4 line-clamp-2">{load.desc}</p>}
        <div className="h-3 rounded-full bg-black/70 border border-stone-700 overflow-hidden mb-3">
          <div className="h-full bg-gradient-to-r from-lime-600 to-lime-400 transition-[width] duration-150" style={{ width: `${pct}%` }} />
        </div>
        <ul className="grid sm:grid-cols-2 gap-x-6 gap-y-1 text-sm mb-4">
          {steps.map(([l, s, note]) => (
            <li key={l} className="flex items-center gap-2"><span className="w-4 text-center">{icon(s)}</span><span className={s === 'ok' || s === 'warn' ? 'text-stone-200' : 'text-stone-400'}>{l}</span>{note && <span className="text-[11px] text-stone-500">· {note}</span>}</li>
          ))}
        </ul>
        {load.mission === 'fail' ? (
          <div className="rounded-lg border border-red-700 bg-red-950/60 p-3 text-sm">
            <div className="font-black text-red-200 mb-2">⚠ {load.err || 'Não foi possível baixar a missão.'}</div>
            <div className="flex gap-2"><button onClick={onRetry} className="px-4 py-2 rounded-lg font-black bg-lime-700 border-2 border-lime-300/60 text-white">TENTAR DE NOVO</button><button onClick={onBack} className="px-4 py-2 rounded-lg font-black bg-stone-800 border-2 border-stone-500 text-stone-200">VOLTAR</button></div>
          </div>
        ) : (
          <div className="text-xs text-stone-400"><b className="text-amber-200">DICA:</b> {tip.current}</div>
        )}
      </div>
    </div>
  );
}
