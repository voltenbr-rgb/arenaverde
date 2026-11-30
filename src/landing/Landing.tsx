import { useEffect, useRef, useState } from 'react';
import IntroVideo, { INTRO_SRC, INTRO_POSTER } from '../components/IntroVideo';
import { TANKS } from '../game/tank';
import TankPreview from '../components/TankPreview';
import heroImg from '../assets/landing/hero.jpg';
import acaoImg from '../assets/landing/acao.jpg';
import coopImg from '../assets/landing/coop.jpg';
import versusImg from '../assets/landing/versus.jpg';
import resgateImg from '../assets/landing/resgate.jpg';
import garagemImg from '../assets/landing/garagem.jpg';
import mobileImg from '../assets/landing/mobile.jpg';

// =====================================================================================
// Landing page de apresentação. Todas as imagens são capturas REAIS do motor do jogo.
// "Jogar" leva ao menu do jogo no mesmo link (#jogar); onPlay(modo) já abre o modo escolhido.
// =====================================================================================

const STENCIL: React.CSSProperties = { fontFamily: "'Black Ops One', 'Impact', system-ui, sans-serif", letterSpacing: '.02em' };
const FLAGS: Record<string, string> = { Israel: '🇮🇱', EUA: '🇺🇸', Alemanha: '🇩🇪', 'Reino Unido': '🇬🇧', França: '🇫🇷', 'Coreia do Sul': '🇰🇷', Rússia: '🇷🇺', China: '🇨🇳' };

const SHOTS = [
  { src: acaoImg, title: 'Assalto ao ninho', text: 'Canhão de 120 mm, salva de foguetes e hordas de zumbis em combate total.' },
  { src: coopImg, title: 'Cooperativo em tela dividida', text: 'Dois tanques, uma missão. Cada jogador com a sua câmera e o seu HUD.' },
  { src: versusImg, title: 'Versus: duelo de blindados', text: 'Tela dividida, J1 × J2. O primeiro a destruir o rival 5 vezes vence.' },
  { src: resgateImg, title: 'Resgate do esquadrão', text: 'Liberte os soldados, cubra a retirada com fumaça e escolte todos até a extração.' },
  { src: garagemImg, title: 'Garagem com 10 lendas', text: 'Merkan, Abraxas, Leopax, T-14 Armada e mais: cada um com visual e atributos próprios.' },
  { src: mobileImg, title: 'No celular também', text: 'Joystick, mira automática e botões grandes. Jogue em qualquer lugar.' },
];
const MODES = [
  { id: 'solo', icon: '🎯', title: 'Solo', img: acaoImg, col: '#9be85a', text: 'A campanha Operação Resgate: destrua 3 ninhos, resgate o esquadrão e chegue à extração no norte.' },
  { id: 'coop', icon: '🤝', title: 'Cooperativo', img: coopImg, col: '#ffd84a', text: 'Dois jogadores no mesmo aparelho, tela dividida. Se um tanque cair, o reforço chega em 8 s.' },
  { id: 'versus', icon: '⚔️', title: 'Versus', img: versusImg, col: '#ff7a5a', text: 'Duelo em tela dividida com zumbis no meio do caminho. Primeiro a 5 abates leva.' },
  { id: 'online', icon: '🌐', title: 'Online', img: resgateImg, col: '#6fd3ff', text: 'Crie uma sala, mande o link e jogue junto com um amigo — PC ou celular, sem cadastro.' },
];
const WEAPONS = [
  { icon: '💥', name: 'Canhão 120 mm', key: 'Clique esq.', text: 'Explosão em área com onda de choque e recuo do cano. Recarga de 2,5 s.' },
  { icon: '🔫', name: 'Metralhadora .50', key: 'Clique dir.', text: '20 s de rajada contínua com traçantes e cápsulas; depois 10 s de resfriamento.' },
  { icon: '🚀', name: 'Lança-foguetes', key: 'Q', text: 'Encontre o casulo no mapa: salva de 6 foguetes com dispersão devastadora.' },
  { icon: '🎯', name: 'Míssil guiado', key: 'R', text: 'Persegue o ponto mirado deixando rastro de fumaça. Dano massivo no impacto.' },
  { icon: '💨', name: 'Granadas de fumaça', key: 'E', text: '6 granadas em arco criam uma cortina que confunde os inimigos.' },
  { icon: '🧨', name: 'Morteiro 60 mm', key: 'C', text: 'Tiro parabólico com marcador de alvo no chão e o maior raio de explosão.' },
  { icon: '✴️', name: 'Mina terrestre', key: 'F', text: 'Plantada atrás do tanque, detona quando o inimigo passa por cima.' },
];
const FEATURES = [
  { icon: '🌲', title: 'Floresta destrutível', text: 'Árvores tombam em 3D ao serem atropeladas, metralhadas ou explodidas — e deixam o toco no chão.' },
  { icon: '🕳️', title: 'Campo de batalha vivo', text: 'Crateras, rastros de esteira e marcas de combate ficam gravados no terreno.' },
  { icon: '🧟', title: '4 tipos de zumbi', text: 'Comuns, corredores, brutamontes blindados e cuspidores de ácido que atacam de longe.' },
  { icon: '🔊', title: 'Áudio 100% sintetizado', text: 'Ronco do motor que responde à velocidade, estrondos, estalos de madeira — tudo gerado em tempo real.' },
  { icon: '⚙️', title: 'Equipamento visível', text: 'Casulo de foguetes, lançador de mísseis, morteiro e fumígenos aparecem montados na torre.' },
  { icon: '⚡', title: 'Leve e otimizado', text: 'Qualidade adaptativa: o jogo ajusta resolução e efeitos ao seu aparelho para manter a fluidez.' },
];
const FAQ = [
  ['É grátis?', 'Sim. O jogo roda direto no navegador, sem download, sem cadastro e sem anúncios.'],
  ['Funciona no celular?', 'Funciona. No celular aparecem joystick e botões de toque com mira automática. Para dois jogadores no mesmo aparelho, use-o na horizontal.'],
  ['Como jogo online com um amigo?', 'Escolha o modo Online, toque em "Criar sala" e envie o link. Quando o amigo abrir o link, a partida começa automaticamente.'],
  ['Dá para jogar com controle de videogame?', 'Sim. Controles compatíveis com o navegador são reconhecidos sozinhos: o 1º controla o Jogador 1 e o 2º, o Jogador 2.'],
  ['Preciso de um computador potente?', 'Não. O jogo reduz automaticamente a resolução e os efeitos em aparelhos mais simples para manter a fluidez.'],
  ['Meu progresso fica salvo?', 'O histórico das últimas partidas e suas preferências ficam salvos no seu navegador.'],
];

function Reveal({ children, className = '', delay = 0 }: { children: React.ReactNode; className?: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null); const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    if (!('IntersectionObserver' in window)) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.12 });
    io.observe(el); return () => io.disconnect();
  }, []);
  return <div ref={ref} className={`${className} transition-all duration-700 ease-out ${on ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-8'}`} style={{ transitionDelay: `${delay}ms` }}>{children}</div>;
}

function SectionTitle({ eyebrow, title, text }: { eyebrow: string; title: string; text?: string }) {
  return (
    <Reveal className="text-center max-w-3xl mx-auto mb-10">
      <div className="text-xs tracking-[0.45em] text-lime-400 font-bold mb-3">{eyebrow}</div>
      <h2 className="text-3xl md:text-5xl text-amber-100 leading-tight" style={STENCIL}>{title}</h2>
      {text && <p className="mt-4 text-stone-300 md:text-lg">{text}</p>}
    </Reveal>
  );
}

const PlayBtn = ({ onClick, children, alt }: { onClick: () => void; children: React.ReactNode; alt?: boolean }) => (
  <button onClick={onClick} className={`group relative px-7 py-4 rounded-lg font-black tracking-widest text-sm md:text-base border-2 shadow-xl shadow-black/60 transition hover:-translate-y-0.5 ${alt ? 'bg-black/50 border-sky-300/70 text-sky-100 hover:bg-sky-900/50' : 'bg-gradient-to-b from-lime-500 to-lime-700 border-lime-200/70 text-white hover:from-lime-400 hover:to-lime-600'}`}>
    {children}
  </button>
);

export default function Landing({ onPlay }: { onPlay: (mode?: string) => void }) {
  const [intro, setIntro] = useState(false);
  const [shot, setShot] = useState<number | null>(null);
  const [tank, setTank] = useState('merkava');
  const [navSolid, setNavSolid] = useState(false);
  const tanks = Object.values(TANKS) as any[];
  const tk: any = (TANKS as any)[tank];

  useEffect(() => { const f = () => setNavSolid(scrollY > 40); addEventListener('scroll', f, { passive: true }); f(); return () => removeEventListener('scroll', f); }, []);
  useEffect(() => {
    if (shot === null) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setShot(null); if (e.key === 'ArrowRight') setShot((s) => ((s ?? 0) + 1) % SHOTS.length); if (e.key === 'ArrowLeft') setShot((s) => ((s ?? 0) + SHOTS.length - 1) % SHOTS.length); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  }, [shot]);
  const go = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="min-h-screen bg-[#0a0d07] text-stone-200 font-sans overflow-x-hidden" style={{ userSelect: 'text' }}>
      <style>{`
        @keyframes kenburns { from { transform: scale(1.06) translate(0,0) } to { transform: scale(1.16) translate(-2%, -1.5%) } }
        @keyframes floaty { 0%,100% { transform: translateY(0) } 50% { transform: translateY(-8px) } }
        .grain::after { content:''; position:absolute; inset:0; pointer-events:none; opacity:.08; background-image: repeating-linear-gradient(0deg, rgba(255,255,255,.5) 0 1px, transparent 1px 3px); mix-blend-mode: overlay; }
      `}</style>

      {/* ---------------- NAV */}
      <nav className={`fixed top-0 inset-x-0 z-40 transition ${navSolid ? 'bg-black/85 backdrop-blur border-b border-lime-900/50' : 'bg-transparent'}`}>
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <button onClick={() => scrollTo({ top: 0, behavior: 'smooth' })} className="text-amber-200 text-lg md:text-xl" style={STENCIL}>OPERAÇÃO RESGATE</button>
          <div className="hidden md:flex gap-6 text-sm text-stone-300">
            {[['gameplay', 'Gameplay'], ['modos', 'Modos'], ['tanques', 'Tanques'], ['arsenal', 'Arsenal'], ['plataformas', 'Celular & PC'], ['faq', 'FAQ']].map(([id, l]) => (
              <button key={id} onClick={() => go(id)} className="hover:text-lime-300 transition">{l}</button>
            ))}
          </div>
          <button onClick={() => onPlay()} className="px-4 py-2 rounded-md bg-lime-600 hover:bg-lime-500 text-white font-black text-sm tracking-widest border border-lime-300/60">JOGAR ▶</button>
        </div>
      </nav>

      {/* ---------------- HERO */}
      <header className="relative min-h-[100svh] flex items-center overflow-hidden grain">
        <img src={heroImg} alt="Tanque atacando um ninho de zumbis" className="absolute inset-0 w-full h-full object-cover" style={{ animation: 'kenburns 22s ease-in-out infinite alternate' }} />
        <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/55 to-black/10" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0d07] via-transparent to-black/40" />
        <div className="relative max-w-7xl mx-auto px-5 pt-24 pb-16 w-full">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] md:text-xs tracking-[0.35em] text-lime-300 font-bold bg-black/50 border border-lime-700/60 rounded-full px-4 py-1.5 mb-6">
              <span className="w-2 h-2 rounded-full bg-lime-400 animate-pulse" /> AÇÃO TÁTICA 2D · GRÁTIS NO NAVEGADOR
            </div>
            <h1 className="text-5xl sm:text-6xl md:text-8xl text-amber-100 leading-[0.9] drop-shadow-[0_4px_0_rgba(0,0,0,.7)]" style={STENCIL}>OPERAÇÃO<br /><span className="text-lime-400">RESGATE</span></h1>
            <p className="mt-6 text-base md:text-xl text-stone-200 max-w-xl">Pilote <b className="text-amber-200">10 tanques lendários</b>, destrua ninhos de zumbis e resgate seu esquadrão. Sozinho, com um amigo no mesmo aparelho ou <b className="text-sky-300">online pelo link</b>.</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <PlayBtn onClick={() => onPlay()}>▶ JOGAR AGORA</PlayBtn>
              <PlayBtn alt onClick={() => onPlay('online')}>🌐 JOGAR COM UM AMIGO</PlayBtn>
              <PlayBtn alt onClick={() => setIntro(true)}>🎬 ASSISTIR ABERTURA</PlayBtn>
            </div>
            <div className="mt-8 flex flex-wrap gap-2 text-xs">
              {['💻 PC', '📱 Celular', '🎮 Gamepad', '🌐 Online', '⚡ Sem download'].map((b) => <span key={b} className="px-3 py-1.5 rounded-md bg-black/55 border border-stone-600/70 text-stone-200">{b}</span>)}
            </div>
          </div>
        </div>
        <button onClick={() => go('gameplay')} className="absolute bottom-6 left-1/2 -translate-x-1/2 text-stone-300 text-xs tracking-[0.3em] flex flex-col items-center gap-1" style={{ animation: 'floaty 2.4s ease-in-out infinite' }}>VEJA O GAMEPLAY<span className="text-xl">⌄</span></button>
      </header>

      {/* ---------------- NÚMEROS */}
      <section className="border-y border-lime-900/40 bg-gradient-to-b from-[#11160c] to-[#0a0d07]">
        <div className="max-w-6xl mx-auto px-5 py-10 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
          {[['10', 'tanques lendários'], ['4', 'modos de jogo'], ['7', 'armas e táticos'], ['0', 'downloads']].map(([n, l], i) => (
            <Reveal key={l} delay={i * 90}>
              <div className="text-5xl md:text-6xl text-lime-400" style={STENCIL}>{n}</div>
              <div className="text-xs md:text-sm tracking-[0.25em] text-stone-400 uppercase mt-1">{l}</div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------- ABERTURA (vídeo) */}
      <section id="abertura" className="pt-20 md:pt-28 px-5">
        <SectionTitle eyebrow="ABERTURA" title="Veja o jogo em ação" text="30 segundos gravados no próprio jogo: dia, noite, deserto, tempestade e o Ninho-Mãe." />
        <div className="max-w-5xl mx-auto rounded-2xl overflow-hidden border border-stone-700/70 shadow-2xl shadow-black/70 bg-black">
          <video src={INTRO_SRC()} poster={INTRO_POSTER} controls playsInline muted preload="none" className="w-full aspect-video" />
        </div>
      </section>

      {/* ---------------- GAMEPLAY */}
      <section id="gameplay" className="py-20 md:py-28 px-5">
        <SectionTitle eyebrow="GAMEPLAY REAL" title="Combate blindado sem pausa" text="Todas as imagens abaixo são capturas do jogo rodando. Clique para ampliar." />
        <div className="max-w-7xl mx-auto grid md:grid-cols-3 gap-4">
          {SHOTS.map((s, i) => (
            <Reveal key={s.title} delay={(i % 3) * 100} className={i === 0 ? 'md:col-span-2 md:row-span-2' : ''}>
              <button onClick={() => setShot(i)} className="group relative block w-full overflow-hidden rounded-xl border border-stone-700/70 hover:border-lime-400/80 transition shadow-2xl shadow-black/60 text-left">
                <img src={s.src} alt={s.title} loading="lazy" className={`w-full object-cover transition duration-700 group-hover:scale-105 ${i === 0 ? 'aspect-[16/9] md:aspect-auto md:h-full' : 'aspect-[16/9]'}`} />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent" />
                <div className="absolute bottom-0 p-4 md:p-5">
                  <div className={`text-amber-100 ${i === 0 ? 'text-2xl md:text-3xl' : 'text-lg'}`} style={STENCIL}>{s.title}</div>
                  <div className="text-xs md:text-sm text-stone-300 mt-1 max-w-lg">{s.text}</div>
                </div>
                <span className="absolute top-3 right-3 text-xs bg-black/70 border border-stone-500/60 rounded px-2 py-1 opacity-0 group-hover:opacity-100 transition">🔍 ampliar</span>
              </button>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------- MODOS */}
      <section id="modos" className="py-20 md:py-28 px-5 bg-gradient-to-b from-[#0a0d07] via-[#10150b] to-[#0a0d07]">
        <SectionTitle eyebrow="4 MODOS DE JOGO" title="Sozinho, juntos ou um contra o outro" />
        <div className="max-w-7xl mx-auto grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {MODES.map((m, i) => (
            <Reveal key={m.id} delay={i * 90}>
              <div className="h-full flex flex-col rounded-xl overflow-hidden border-2 bg-black/60 shadow-xl shadow-black/50" style={{ borderColor: m.col + '66' }}>
                <div className="relative aspect-[16/10] overflow-hidden"><img src={m.img} alt={m.title} loading="lazy" className="w-full h-full object-cover" /><div className="absolute inset-0 bg-gradient-to-t from-black via-transparent" /><span className="absolute bottom-3 left-4 text-4xl">{m.icon}</span></div>
                <div className="p-5 flex-1 flex flex-col">
                  <h3 className="text-2xl" style={{ ...STENCIL, color: m.col }}>{m.title}</h3>
                  <p className="text-sm text-stone-300 mt-2 flex-1">{m.text}</p>
                  <button onClick={() => onPlay(m.id)} className="mt-4 w-full py-2.5 rounded-md font-black tracking-widest text-sm border-2 text-white transition hover:brightness-125" style={{ borderColor: m.col, background: m.col + '33' }}>JOGAR {m.title.toUpperCase()} ▶</button>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* ---------------- TANQUES */}
      <section id="tanques" className="py-20 md:py-28 px-5">
        <SectionTitle eyebrow="GARAGEM" title="10 lendas sobre esteiras" text="Cada tanque tem modelo 3D próprio, camuflagem, blindagem e mobilidade diferentes. Escolha o seu estilo." />
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[1fr_1.2fr] gap-6 items-stretch">
          <Reveal className="grid grid-cols-2 gap-2 content-start">
            {tanks.map((t) => (
              <button key={t.id} onClick={() => setTank(t.id)} className={`text-left rounded-lg border-2 px-3 py-2.5 transition ${tank === t.id ? 'border-amber-300 bg-stone-800/90' : 'border-stone-800 bg-black/50 hover:border-stone-500'}`}>
                <div className={`font-black text-sm tracking-wide ${tank === t.id ? 'text-amber-200' : 'text-stone-200'}`}>{FLAGS[t.origin] || '🏳️'} {t.name}</div>
                <div className="text-[10px] text-stone-500 uppercase tracking-widest">{t.origin}</div>
              </button>
            ))}
          </Reveal>
          <Reveal delay={120}>
            <div className="h-full rounded-2xl border-2 border-amber-300/60 bg-gradient-to-b from-stone-900 to-black p-5 md:p-7 shadow-[0_0_40px_rgba(252,211,77,.12)] flex flex-col">
              <div className="flex items-baseline justify-between gap-3">
                <h3 className="text-3xl md:text-4xl text-amber-100" style={STENCIL}>{tk.name}</h3>
                <span className="text-sm text-stone-400">{FLAGS[tk.origin]} {tk.origin}</span>
              </div>
              <div className="my-2 flex justify-center bg-[radial-gradient(ellipse_at_center,rgba(120,110,70,.25),transparent_70%)] rounded-xl">
                <TankPreview key={tk.id} kind={tk.id} active w={360} h={230} />
              </div>
              <p className="text-stone-300">{tk.desc}</p>
              <div className="mt-4 space-y-2">
                {Object.entries(tk.stats).map(([k, v]: any) => (
                  <div key={k} className="flex items-center gap-3 text-xs uppercase tracking-widest text-stone-400">
                    <span className="w-24">{k}</span>
                    <div className="flex-1 h-2.5 rounded-full bg-black overflow-hidden border border-stone-800"><div className="h-full bg-gradient-to-r from-amber-600 to-amber-300 transition-all duration-500" style={{ width: `${v * 100}%` }} /></div>
                  </div>
                ))}
              </div>
              <button onClick={() => { try { localStorage.setItem('tank', tk.id); const k = JSON.parse(localStorage.getItem('tanks') || '[]'); localStorage.setItem('tanks', JSON.stringify([tk.id, k[1] || 'abrams'])); } catch { /* */ } onPlay('solo'); }}
                className="mt-6 self-start px-6 py-3 rounded-lg bg-gradient-to-b from-amber-500 to-amber-700 text-black font-black tracking-widest border-2 border-amber-200/70 hover:from-amber-400">PILOTAR O {tk.name} ▶</button>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------------- ARSENAL */}
      <section id="arsenal" className="py-20 md:py-28 px-5 bg-gradient-to-b from-[#0a0d07] via-[#12170c] to-[#0a0d07]">
        <SectionTitle eyebrow="ARSENAL" title="Poder de fogo para cada situação" text="Armas principais e táticas com recarga, munição limitada e equipamento visível montado na torre." />
        <div className="max-w-6xl mx-auto grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {WEAPONS.map((w, i) => (
            <Reveal key={w.name} delay={(i % 4) * 80}>
              <div className="h-full rounded-xl border border-stone-700/70 bg-black/55 p-5 hover:border-lime-500/70 transition">
                <div className="flex items-center justify-between"><span className="text-4xl">{w.icon}</span><span className="text-[10px] font-black tracking-widest text-amber-200 bg-stone-800 border border-stone-600 rounded px-2 py-1">{w.key}</span></div>
                <h3 className="mt-3 text-lg text-amber-100" style={STENCIL}>{w.name}</h3>
                <p className="text-sm text-stone-400 mt-1">{w.text}</p>
              </div>
            </Reveal>
          ))}
          <Reveal delay={320}>
            <div className="h-full rounded-xl border-2 border-dashed border-lime-700/70 bg-lime-950/20 p-5 flex flex-col justify-center">
              <div className="text-4xl">📦</div>
              <h3 className="mt-3 text-lg text-lime-300" style={STENCIL}>Caixas de suprimento</h3>
              <p className="text-sm text-stone-400 mt-1">Espalhadas pelo mapa: recarregam a munição tática e reparam a blindagem.</p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ---------------- MUNDO */}
      <section className="py-20 md:py-28 px-5">
        <div className="max-w-7xl mx-auto grid lg:grid-cols-2 gap-10 items-center">
          <Reveal>
            <div className="relative rounded-2xl overflow-hidden border border-stone-700 shadow-2xl shadow-black/70">
              <img src={resgateImg} alt="Resgate do esquadrão com cortina de fumaça" loading="lazy" className="w-full" />
              <div className="absolute inset-0 ring-1 ring-inset ring-white/10 rounded-2xl" />
            </div>
          </Reveal>
          <div>
            <Reveal><div className="text-xs tracking-[0.45em] text-lime-400 font-bold mb-3">CAMPO DE BATALHA</div><h2 className="text-3xl md:text-5xl text-amber-100" style={STENCIL}>Um mundo que reage a cada disparo</h2></Reveal>
            <div className="mt-8 grid sm:grid-cols-2 gap-5">
              {FEATURES.map((f, i) => (
                <Reveal key={f.title} delay={i * 70}>
                  <div className="flex gap-3"><span className="text-3xl">{f.icon}</span><div><h3 className="font-black text-stone-100">{f.title}</h3><p className="text-sm text-stone-400 mt-0.5">{f.text}</p></div></div>
                </Reveal>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ---------------- PLATAFORMAS */}
      <section id="plataformas" className="py-20 md:py-28 px-5 bg-gradient-to-b from-[#0a0d07] via-[#0e1418] to-[#0a0d07]">
        <SectionTitle eyebrow="JOGUE EM QUALQUER LUGAR" title="Controles feitos para cada aparelho" />
        <div className="max-w-7xl mx-auto grid lg:grid-cols-[1.3fr_1fr] gap-10 items-center">
          <Reveal>
            <div className="mx-auto max-w-3xl rounded-[2.2rem] bg-gradient-to-b from-stone-700 to-stone-900 p-3 md:p-4 shadow-2xl shadow-black/80 border border-stone-600">
              <div className="rounded-[1.6rem] overflow-hidden border-4 border-black relative">
                <img src={mobileImg} alt="Jogo no celular com controles de toque" loading="lazy" className="w-full" />
              </div>
            </div>
          </Reveal>
          <div className="space-y-4">
            {[
              ['📱', 'Celular e tablet', 'Joystick flutuante: o tanque vai para onde você aponta. Arraste para mirar ou deixe a mira automática trabalhar. Botões grandes e vibração.'],
              ['💻', 'PC', 'Teclado e mouse com mira precisa. Dois jogadores no mesmo teclado: WASD + 1–5 e setas + 6–0.'],
              ['🎮', 'Controle de videogame', 'Conecte e jogue: analógico para dirigir, gatilhos para atirar. Até dois controles.'],
              ['⚡', 'Desempenho adaptativo', 'Resolução e efeitos se ajustam sozinhos para manter a ação fluida até em aparelhos simples.'],
            ].map(([ic, t, d], i) => (
              <Reveal key={t} delay={i * 80}>
                <div className="flex gap-4 rounded-xl border border-stone-700/70 bg-black/50 p-4"><span className="text-3xl">{ic}</span><div><h3 className="font-black text-sky-100">{t}</h3><p className="text-sm text-stone-400 mt-0.5">{d}</p></div></div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ---------------- ONLINE EM 3 PASSOS */}
      <section className="py-20 md:py-24 px-5">
        <SectionTitle eyebrow="ONLINE" title="Chame um amigo em 3 passos" text="Sem cadastro e sem instalar nada: a conexão é direta entre os navegadores." />
        <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-5">
          {[['1', 'Crie a sala', 'Escolha o modo Online, seu tanque e toque em “Criar sala”.'], ['2', 'Envie o link', 'Copie, compartilhe ou mande direto pelo WhatsApp.'], ['3', 'Partam para a missão', 'Quando o amigo abrir o link, a partida começa sozinha.']].map(([n, t, d], i) => (
            <Reveal key={n} delay={i * 110}>
              <div className="relative h-full rounded-xl border-2 border-sky-800/70 bg-sky-950/20 p-6 text-center">
                <div className="mx-auto w-14 h-14 rounded-full bg-sky-500/20 border-2 border-sky-400 flex items-center justify-center text-2xl text-sky-200" style={STENCIL}>{n}</div>
                <h3 className="mt-4 text-xl text-sky-100" style={STENCIL}>{t}</h3>
                <p className="text-sm text-stone-400 mt-2">{d}</p>
              </div>
            </Reveal>
          ))}
        </div>
        <div className="text-center mt-10"><PlayBtn alt onClick={() => onPlay('online')}>🌐 CRIAR SALA AGORA</PlayBtn></div>
      </section>

      {/* ---------------- FAQ */}
      <section id="faq" className="py-20 md:py-24 px-5 bg-gradient-to-b from-[#0a0d07] to-[#10150b]">
        <SectionTitle eyebrow="PERGUNTAS FREQUENTES" title="Tudo pronto para o combate?" />
        <div className="max-w-3xl mx-auto space-y-3">
          {FAQ.map(([q, a]) => (
            <details key={q} className="group rounded-xl border border-stone-700/70 bg-black/50 open:border-lime-600/70 transition">
              <summary className="cursor-pointer list-none flex items-center justify-between gap-4 p-5 font-black text-stone-100">{q}<span className="text-lime-400 text-xl transition group-open:rotate-45">+</span></summary>
              <p className="px-5 pb-5 -mt-1 text-stone-400">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* ---------------- CTA FINAL */}
      <section className="relative py-24 md:py-32 px-5 overflow-hidden grain">
        <img src={versusImg} alt="" className="absolute inset-0 w-full h-full object-cover opacity-40" loading="lazy" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#10150b] via-black/70 to-black" />
        <Reveal className="relative text-center max-w-3xl mx-auto">
          <h2 className="text-4xl md:text-6xl text-amber-100 leading-tight" style={STENCIL}>O esquadrão espera por você, comandante.</h2>
          <p className="mt-5 text-stone-300 md:text-lg">Grátis, direto no navegador, no PC ou no celular.</p>
          <div className="mt-8 flex flex-wrap gap-3 justify-center"><PlayBtn onClick={() => onPlay()}>▶ JOGAR AGORA</PlayBtn><PlayBtn alt onClick={() => onPlay('versus')}>⚔️ DESAFIAR UM AMIGO</PlayBtn></div>
        </Reveal>
      </section>

      <footer className="border-t border-stone-800 py-8 px-5 text-center text-xs text-stone-500">
        <div className="text-stone-300 mb-1" style={STENCIL}>OPERAÇÃO RESGATE</div>
        Ação tática 2D em HTML5 · Feito para navegador · Imagens capturadas do jogo
      </footer>

      {/* ---------------- LIGHTBOX */}
      {shot !== null && (
        <div className="fixed inset-0 z-50 bg-black/92 flex items-center justify-center p-3 md:p-8" onClick={() => setShot(null)}>
          <button className="absolute top-4 right-4 w-11 h-11 rounded-full bg-stone-800 border border-stone-500 text-white text-xl" onClick={() => setShot(null)} aria-label="Fechar">✕</button>
          <button className="absolute left-2 md:left-6 w-12 h-12 rounded-full bg-stone-800/90 border border-stone-500 text-white text-2xl" onClick={(e) => { e.stopPropagation(); setShot((shot + SHOTS.length - 1) % SHOTS.length); }} aria-label="Anterior">‹</button>
          <figure className="max-w-6xl w-full" onClick={(e) => e.stopPropagation()}>
            <img src={SHOTS[shot].src} alt={SHOTS[shot].title} className="w-full max-h-[78vh] object-contain rounded-lg border border-stone-700" />
            <figcaption className="mt-3 text-center"><div className="text-xl text-amber-100" style={STENCIL}>{SHOTS[shot].title}</div><div className="text-sm text-stone-400">{SHOTS[shot].text}</div></figcaption>
          </figure>
          <button className="absolute right-2 md:right-6 w-12 h-12 rounded-full bg-stone-800/90 border border-stone-500 text-white text-2xl" onClick={(e) => { e.stopPropagation(); setShot((shot + 1) % SHOTS.length); }} aria-label="Próxima">›</button>
        </div>
      )}
      {intro && <IntroVideo onClose={() => setIntro(false)} />}
    </div>
  );
}
