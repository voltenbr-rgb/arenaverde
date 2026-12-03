import { useEffect, useMemo, useRef, useState } from 'react';
import { Game } from './game/engine';
import { loadAssets, splashUrl } from './game/assets';
import { GameStateAPI } from './game/GameStateAPI';
import { Sound } from './game/audio';
import { isTouchDevice } from './game/input';
import { roomFromUrl, lastRoom, forgetRoom, myRoomCode } from './game/net';
import Social from './components/Social';
import { api, loadProfile, type Profile, type Pub, type SocialState } from './game/social';
import HoldButton from './components/HoldButton';
import VoiceControls from './components/VoiceControls';
import { TANKS } from './game/tank';
import { MISSION_LIST, getMission, loadMission, markDone, doneMissions, isUnlocked, missionLabel, allStars, saveStars } from './game/missions';
import Garage from './components/Garage';
import ControlsHelp from './components/ControlsHelp';
import OnlineLobby, { type OnlineStart } from './components/OnlineLobby';
import TouchControls from './components/TouchControls';
import Landing from './landing/Landing';
import IntroVideo, { introSeen } from './components/IntroVideo';
import VolumePanel from './components/VolumePanel';
import EcoToggle from './components/EcoToggle';
import CamToggle from './components/CamToggle';
import LoadingScreen, { type LoadInfo } from './components/LoadingScreen';
import InstallButton from './components/InstallButton';
import CoopLobby, { type Device } from './components/CoopLobby';

type Mode = 'solo' | 'coop' | 'versus' | 'online';
type Screen = 'menu' | 'social' | 'garage' | 'lobby' | 'game';
const MODES: { id: Mode; icon: string; title: string; sub: string; col: string }[] = [
  { id: 'solo', icon: '🎯', title: 'SOLO', sub: 'Campanha · 11 missões', col: '#9be85a' },
  { id: 'coop', icon: '🤝', title: 'COOPERATIVO', sub: '2 jogadores na mesma tela · teclado e/ou controles', col: '#ffd84a' },
  { id: 'versus', icon: '⚔️', title: 'VERSUS', sub: 'Tela dividida · J1 × J2 · primeiro a 5 abates', col: '#ff7a5a' },
  { id: 'online', icon: '🌐', title: 'ONLINE', sub: 'Coop com um amigo pelo link fixo · voz · PC ou celular', col: '#6fd3ff' },
];
const btn = 'px-6 py-3 rounded-lg font-black tracking-widest border-2 shadow-lg shadow-black/60 disabled:opacity-50 transition text-white';
const green = `${btn} bg-gradient-to-b from-lime-600 to-lime-800 hover:from-lime-500 hover:to-lime-700 border-lime-300/50`;
const gray = `${btn} bg-gradient-to-b from-stone-600 to-stone-800 hover:from-stone-500 hover:to-stone-700 border-stone-300/40`;
// Tela cheia (não existe no iPhone para páginas; e no app instalado já é tela cheia)
const docEl: any = typeof document !== 'undefined' ? document.documentElement : null;
const CAN_FS = !!docEl && !!(docEl.requestFullscreen || docEl.webkitRequestFullscreen) && !(typeof matchMedia !== 'undefined' && (matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches));
const isFullscreen = () => !!(document.fullscreenElement || (document as any).webkitFullscreenElement);
async function enterFullscreen() {
  try { await (docEl.requestFullscreen ? docEl.requestFullscreen({ navigationUI: 'hide' }) : docEl.webkitRequestFullscreen()); } catch { /* */ }
  try { await (screen.orientation as any)?.lock?.('landscape'); } catch { /* alguns aparelhos não permitem travar a orientação */ }
}
function exitFullscreen() { try { (document.exitFullscreen || (document as any).webkitExitFullscreen).call(document); } catch { /* */ } }
const LS = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* */ } } };

export default function App() {
  const ref = useRef<HTMLCanvasElement>(null);
  const game = useRef<any>(null);
  const [assets, setAssets] = useState<any>(null);
  const [error, setError] = useState(false);
  const urlRoom = useMemo(() => roomFromUrl(), []);
  // voltando pelo link da própria sala (anfitrião recarregou) ou pelo link de uma sala em que já estava
  const boot = useMemo(() => { const own = !!urlRoom && LS.get('room_mine') === urlRoom, r = lastRoom(); return { own, back: !!urlRoom && !own && !!r && r.code === urlRoom && r.role === 'guest' }; }, [urlRoom]);
  const [savedRoom, setSavedRoom] = useState(() => lastRoom());
  const [autoHost, setAutoHost] = useState(boot.own);
  const roomRef = useRef<any>(null); const cfgRef = useRef<any>(null);
  const [partner, setPartner] = useState(false); const [pickM, setPickM] = useState(false);
  const [screen, setScreen] = useState<Screen>(boot.own || boot.back ? 'lobby' : urlRoom ? 'garage' : 'menu');
  const [mode, setMode] = useState<Mode>(urlRoom ? 'online' : 'solo');
  const [kinds, setKinds] = useState<string[]>(() => { try { const k = JSON.parse(LS.get('tanks') || '[]'); if (k.length === 2) return k; } catch { /* */ } return [LS.get('tank') || 'merkava', 'abrams']; });
  const [active, setActive] = useState(0);
  // camuflagem escolhida para cada tanque (fica salva no aparelho)
  const [camos, setCamos] = useState<Record<string, string>>(() => { try { return JSON.parse(LS.get('camos') || '{}'); } catch { return {}; } });
  const setCamo = (tank: string, camo: string) => setCamos((c) => { const n = { ...c, [tank]: camo }; LS.set('camos', JSON.stringify(n)); return n; });
  const [mission, setMissionState] = useState<string>(() => getMission(LS.get('mission')).id);
  const setMission = (id: string) => { setMissionState(id); LS.set('mission', id); };
  const [cfg, setCfg] = useState<any>(null);
  const [loadingM, setLoadingM] = useState(false);
  const [load, setLoad] = useState<LoadInfo | null>(null); const loadRef = useRef<LoadInfo | null>(null); loadRef.current = load;
  const retryRef = useRef<() => void>(() => {});
  const [done, setDone] = useState<string[]>(() => doneMissions());
  const [stars, setStars] = useState<Record<string, number>>(() => allStars());
  const [gameKey, setGameKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [end, setEnd] = useState<any>(null);
  const [muted, setMuted] = useState(() => LS.get('muted') === '1');
  const [invite, setInvite] = useState<string | null>(boot.own ? null : urlRoom);
  const [view, setView] = useState<'landing' | 'game'>(() => (urlRoom || location.hash === '#jogar' ? 'game' : 'landing'));
  const touch = useMemo(() => isTouchDevice(), []);
  const [portrait, setPortrait] = useState(() => innerHeight > innerWidth);
  const [short, setShort] = useState(() => innerHeight < 560);
  const [intro, setIntro] = useState(false);
  const [volOpen, setVolOpen] = useState(false);
  const [fs, setFs] = useState(false);
  useEffect(() => { const f = () => setFs(isFullscreen()); document.addEventListener('fullscreenchange', f); document.addEventListener('webkitfullscreenchange', f); return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f); }; }, []);
  // abertura em vídeo: toca sozinha na primeira vez que a pessoa entra no jogo
  useEffect(() => { if (view === 'game' && screen !== 'game' && !urlRoom && !introSeen()) setIntro(true); }, [view]);
  const toggleFs = () => (isFullscreen() ? exitFullscreen() : enterFullscreen()); // celular deitado: telas baixas pedem quadros compactos

  useEffect(() => { loadAssets().then(setAssets).catch(() => setError(true)); }, []);
  useEffect(() => { const f = () => { setPortrait(innerHeight > innerWidth); setShort(innerHeight < 560); }; addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  // Botão "voltar" do navegador: sai do menu do jogo e retorna à landing (nunca no meio de uma partida)
  useEffect(() => {
    const f = () => { if (location.hash !== '#jogar' && screen !== 'game') setView('landing'); else if (location.hash === '#jogar') setView('game'); };
    addEventListener('popstate', f); return () => removeEventListener('popstate', f);
  }, [screen]);

  useEffect(() => {
    if (screen !== 'game' || !cfg || !ref.current || !assets) return;
    const g = new (Game as any)(ref.current, assets, { ...cfg, touch, hold: !!loadRef.current }); game.current = g;
    const offs = [
      GameStateAPI.on('onPause', setPaused),
      GameStateAPI.on('onMissionComplete', (e: any) => {
        setEnd(e);
        if (e?.missionId && e.mode !== 'versus') { markDone(e.missionId); setDone(doneMissions()); if (e.stars) { saveStars(e.missionId, e.stars); setStars(allStars()); } }
      }),
      GameStateAPI.on('onPlayerDeath', setEnd),
      GameStateAPI.on('onMute', setMuted),
    ];
    return () => { offs.forEach((o) => o()); g.destroy(); game.current = null; };
  }, [screen, cfg, gameKey, assets, touch]);

  // Celular em pé durante a partida: pausa e mostra o aviso para girar
  useEffect(() => {
    if (!(screen === 'game' && touch && portrait)) return;
    const g = game.current; if (g && !g.paused && !g.over && g.mode !== 'online') g.togglePause();
  }, [screen, touch, portrait, gameKey]);
  const kindsRef = useRef(kinds); kindsRef.current = kinds; cfgRef.current = cfg;
  const screenRef = useRef(screen); screenRef.current = screen; const partnerRef = useRef(partner); partnerRef.current = partner;
  // sair da página com a sala aberta pede confirmação (o parceiro ficaria sozinho)
  useEffect(() => { const f = (e: BeforeUnloadEvent) => { if (roomRef.current && screen === 'game') { e.preventDefault(); e.returnValue = ''; } }; addEventListener('beforeunload', f); return () => removeEventListener('beforeunload', f); }, [screen]);
  const setKind = (i: number, id: string) => setKinds((k) => { const n = [...k]; n[i] = id; LS.set('tanks', JSON.stringify(n)); LS.set('tank', n[0]); return n; });
  const pickMode = (m: Mode) => { setMode(m); setActive(0); setScreen(m === 'online' ? 'social' : 'garage'); };
  // ---------------- jogadores online: perfil, lista, amigos e convites
  const [profile, setProfile] = useState<Profile | null>(() => loadProfile());
  const [social, setSocial] = useState<SocialState | null>(null); const [socialErr, setSocialErr] = useState('');
  const [lobbyNote, setLobbyNote] = useState(''); const [toast, setToast] = useState(''); const [lobbyKey, setLobbyKey] = useState(0);
  const seenInv = useRef<Set<number>>(new Set()); const seenRep = useRef<Set<number>>(new Set());
  const pollRef = useRef<() => void>(() => {});
  const poll = async () => {
    const p = loadProfile(); if (!p) return;
    const busy = !!roomRef.current && screenRef.current === 'game' && partnerRef.current;
    try {
      const d: SocialState = await api('/state', { token: p.token, status: busy ? 'jogando' : 'livre', tank: kindsRef.current[0] });
      setSocial(d); setSocialErr('');
      for (const r of d.replies) if (!seenRep.current.has(r.id)) { seenRep.current.add(r.id); if (r.state === 'rejected') { setToast(`${r.nick} recusou o convite.`); setTimeout(() => setToast(''), 5000); } }
    } catch (e: any) { if (e.status === 401) { setProfile(null); setSocial(null); } else setSocialErr(e.message); }
  };
  pollRef.current = poll;
  useEffect(() => {
    if (!profile || view !== 'game') return;
    pollRef.current();
    // mais rápido na lista de jogadores e na sala; mais devagar no resto (economiza)
    const ms = screen === 'social' || screen === 'lobby' ? 6000 : 15000;
    const id = setInterval(() => { if (!document.hidden) pollRef.current(); }, ms);
    return () => clearInterval(id);
  }, [profile, view, screen]);
  const inviteFriend = async (f: Pub) => {
    if (!profile) return;
    try { await api('/invite', { token: profile.token, to: f.id, room: myRoomCode(), mission }); }
    catch (e: any) { setSocialErr(e.message); return; }
    setMode('online'); setInvite(null); setAutoHost(true); setLobbyNote(`Convite enviado para ${f.nick}. Assim que ele aceitar, a missão começa.`); setLobbyKey((k) => k + 1); setScreen('lobby');
  };
  const pendingInv = social?.invites.find((i) => !seenInv.current.has(i.id)) || null;
  const answerInvite = async (accept: boolean) => {
    const i = pendingInv; if (!i || !profile) return; seenInv.current.add(i.id); setSocial((s) => (s ? { ...s } : s));
    try {
      const r = await api('/invite/answer', { token: profile.token, id: i.id, accept });
      if (!accept) return;
      Sound.init(); setView('game'); setMode('online'); setAutoHost(false); setInvite(r.room); setLobbyNote(`Entrando na partida de ${i.from.nick}…`); setLobbyKey((k) => k + 1); setScreen('lobby');
    } catch (e: any) { setToast(e.message); setTimeout(() => setToast(''), 5000); }
  };
  // Cada missão é baixada só quando vai ser jogada (public/missions/<id>.json); depois fica no aparelho
  const fetchMission = async (id: string) => { setLoadingM(true); try { return await loadMission(id); } finally { setLoadingM(false); } };
  // Abre a tela de carregamento e baixa/confere a missão (se a cópia guardada estiver estragada, baixa de novo)
  const beginLoad = async (id: string, online = false) => {
    const info: any = getMission(id);
    const L: LoadInfo = { name: info.name, icon: info.icon, desc: info.desc, label: missionLabel(info), online, mission: 'run', t0: performance.now() };
    loadRef.current = L; setLoad(L);
    let md = null;
    try { md = await fetchMission(id); } catch { try { md = await loadMission(id, true); } catch { md = null; } }
    if (!md) { const F = { ...L, mission: 'fail' as const, err: 'Não foi possível baixar a missão. Verifique a internet.' }; loadRef.current = F; setLoad(F); return null; }
    const O = { ...L, mission: 'ok' as const }; loadRef.current = O; setLoad(O); return md;
  };
  const loadReady = () => { const g = game.current; if (g) { g.hold = false; g.last = performance.now(); } loadRef.current = null; setLoad(null); };
  const startLocal = async (id?: string, devices?: Device[]) => {
    Sound.init(); if (touch && CAN_FS && !isFullscreen()) enterFullscreen(); // no celular, a partida já abre em tela cheia
    const mid = typeof id === 'string' ? id : mission; if (typeof id === 'string') setMission(id);
    retryRef.current = () => startLocal(id, devices);
    const md = await beginLoad(mode === 'versus' ? 'resgate' : mid); if (!md) return;
    setEnd(null); setPaused(false); setCfg({ mode, kinds: mode === 'solo' ? [kinds[0]] : kinds, camos: kinds.map((k) => camos[k] || 'original'), role: 'local', mission: mid, missionData: md, devices: mode === 'coop' || mode === 'versus' ? devices || cfg?.devices : undefined }); setGameKey((k) => k + 1); setScreen('game');
  };
  const startOnline = async (s: OnlineStart) => {
    Sound.init(); if (touch && CAN_FS && !isFullscreen()) enterFullscreen();
    wireRoom(s);
    retryRef.current = () => startOnline(s);
    const md = await beginLoad(s.mission || 'resgate', true); if (!md) return;
    if (s.role === 'host' && s.mission) setMission(s.mission);
    setEnd(null); setPaused(false); setPickM(false); setInvite(null); setCfg({ mode: 'online', role: s.role, net: s.net, seed: s.seed, kinds: s.kinds, mission: s.mission, missionData: md, resume: s.resume }); setGameKey((k) => k + 1); setScreen('game');
  };
  // A sala continua viva entre as partidas: o anfitrião escolhe a próxima missão e o parceiro vai junto.
  // Se o parceiro cair e voltar (mesmo link), entra de novo na missão em andamento.
  const wireRoom = (s: OnlineStart) => {
    const net: any = s.net; if (roomRef.current?.net === net) { if (s.partnerKind) roomRef.current.partnerKind = s.partnerKind; return; }
    const R = roomRef.current = { net, role: s.role, partnerKind: s.partnerKind || s.kinds?.[1] || 'abrams' };
    setPartner(true); setSavedRoom(lastRoom());
    net.on('open', () => { setPartner(true); if (R.role === 'client') net.send({ type: 'hello', kind: kindsRef.current[0] }); });
    net.on('close', () => setPartner(false));
    net.on('message', (m: any) => {
      if (!m) return;
      if (R.role === 'host' && m.type === 'hello') {
        if ((TANKS as any)[m.kind]) R.partnerKind = m.kind;
        const g = game.current, c = cfgRef.current;
        if (g && !g.over && c?.mode === 'online') { net.send({ type: 'start', seed: c.seed, kinds: c.kinds, mission: c.mission, resume: g.resumeState() }); g.guestBack(); }
        else net.send({ type: 'wait' });
      }
      if (R.role === 'client' && m.type === 'wait' && game.current && !game.current.over) { game.current.over = true; setEnd({ mode: 'online', waitOnly: true }); }
      if (R.role === 'client' && m.type === 'start') startOnline({ role: 'client', net, seed: m.seed, kinds: m.kinds, mission: m.mission, resume: m.resume });
    });
  };
  const hostStart = (id: string) => {
    const R = roomRef.current; if (!R || R.role !== 'host') return;
    const seed = (Math.random() * 1e9) | 0, ks = [kindsRef.current[0], R.partnerKind || 'abrams'];
    R.net.send({ type: 'start', seed, kinds: ks, mission: id });
    startOnline({ role: 'host', net: R.net, seed, kinds: ks, mission: id });
  };
  const leaveRoom = () => { roomRef.current = null; forgetRoom(); setSavedRoom(null); setAutoHost(false); toMenu(); };
  const backToRoom = () => { const r = lastRoom(); if (!r) return; setMode('online'); if (r.role === 'host') { setInvite(null); setAutoHost(true); } else { setAutoHost(false); setInvite(r.code); } setScreen('lobby'); };
  const clearUrl = () => { try { const u = new URL(location.href); if (u.searchParams.has('sala')) { u.searchParams.delete('sala'); history.replaceState(null, '', u.toString()); } } catch { /* */ } };
  const toMenu = () => { cfg?.net?.close(); setCfg(null); setEnd(null); setPaused(false); Sound.setPaused(false); Sound.setEngineActive(false); setInvite(null); clearUrl(); setScreen('menu'); };
  const toGarage = () => { cfg?.net?.close(); setCfg(null); setEnd(null); setPaused(false); Sound.setEngineActive(false); setScreen('garage'); };
  // Landing → jogo (com modo opcional já selecionado)
  const playFromLanding = (m?: string) => {
    if (location.hash !== '#jogar') history.pushState(null, '', '#jogar');
    setView('game'); scrollTo(0, 0);
    if (m === 'solo') { try { const t = LS.get('tank'); if (t) setKinds((k) => [t, k[1]]); } catch { /* */ } }
    if (m) { setMode(m as Mode); setActive(0); setScreen('garage'); } else setScreen('menu');
  };
  const toLanding = () => { toMenu(); history.pushState(null, '', location.pathname + location.search); setView('landing'); };
  const restart = () => { Sound.init(); setEnd(null); setPaused(false); setGameKey((k) => k + 1); };
  const toggleMute = () => setMuted(Sound.toggle());
  // Pular o treinamento: conta como visto e já deixa a missão 1 selecionada
  const skipTutorial = () => { markDone('treino'); setDone(doneMissions()); setMission('resgate'); toGarage(); };
  const tutorial = !!cfg?.missionData && cfg.missionData.type === 'tutorial';
  // fim de missão: próxima missão (vitória) ou tentar de novo (derrota)
  const curM = end && !end.versus && cfg?.mission ? getMission(cfg.mission) : null;
  const nextM = curM ? MISSION_LIST.find((m) => m.n === curM.n + 1) : null;
  const hostOnline = !!end && end.mode === 'online' && cfg?.role === 'host';
  const primary = hostOnline ? (end.result === 'victory' && nextM ? { label: `PRÓXIMA MISSÃO ▶ ${nextM.name.replace('OPERAÇÃO ', '')}`, go: () => hostStart(nextM.id) } : { label: end.result === 'victory' ? 'JOGAR DE NOVO ▶' : 'TENTAR DE NOVO ▶', go: () => hostStart(cfg.mission) })
    : !end || end.mode === 'versus' || end.disconnected || end.mode === 'online' ? null
    : end.result === 'victory' ? (nextM ? { label: `PRÓXIMA MISSÃO ▶ ${nextM.name.replace('OPERAÇÃO ', '')}`, go: () => startLocal(nextM.id) } : null)
    : { label: 'TENTAR DE NOVO ▶', go: restart };
  const primaryRef = useRef<any>(null); primaryRef.current = primary;
  useEffect(() => {
    if (!end) return;
    const k = (e: KeyboardEvent) => { if ((e.code === 'Enter' || e.code === 'NumpadEnter') && primaryRef.current) { e.preventDefault(); primaryRef.current.go(); } };
    let raf = 0, armed = false; const t0 = performance.now();
    const pad = () => { // ✕ ou OPTIONS no controle (espera soltar os botões da partida antes)
      const gp = Array.from((navigator.getGamepads && navigator.getGamepads()) || []).filter(Boolean) as Gamepad[];
      const down = gp.some((p) => p.buttons[0]?.pressed || p.buttons[9]?.pressed);
      if (!down && performance.now() - t0 > 600) armed = true; else if (down && armed && primaryRef.current) { primaryRef.current.go(); return; }
      raf = requestAnimationFrame(pad);
    };
    addEventListener('keydown', k); raf = requestAnimationFrame(pad);
    return () => { removeEventListener('keydown', k); cancelAnimationFrame(raf); };
  }, [end]);
  const two = mode === 'coop' || mode === 'versus';
  const modeInfo = MODES.find((m) => m.id === mode)!;
  const inGame = screen === 'game' && !!cfg;
  const split = inGame && (cfg.mode === 'coop' || cfg.mode === 'versus');

  if (view === 'landing') return <Landing onPlay={playFromLanding} />;

  const bg = { backgroundImage: `linear-gradient(90deg, rgba(5,8,3,.95) 0%, rgba(5,8,3,.75) 55%, rgba(5,8,3,.45) 100%), url(${splashUrl})`, backgroundSize: 'cover', backgroundPosition: 'center' };

  return (
    <div className="fixed inset-0 overflow-hidden bg-black select-none font-sans touch-none" onPointerDown={() => { if (inGame) Sound.init(); }}>
      <canvas ref={ref} className={`block ${inGame && !touch && cfg.mode !== 'versus' ? 'cursor-none' : ''}`} />

      {/* ------------------------------------------------ MENU */}
      {screen === 'menu' && (
        <div className="absolute inset-0 overflow-y-auto touch-auto" style={bg}>
          <div className="min-h-full flex items-center p-5 md:p-12">
            <div className="w-full max-w-5xl text-stone-200">
              <button onClick={toLanding} className="text-xs text-stone-400 underline mb-3">← conheça o jogo</button>
              <div className="text-lime-400 text-xs md:text-sm tracking-[0.5em] font-bold">TANK TACTICAL</div>
              <h1 className="text-4xl md:text-6xl text-amber-200 leading-none my-3 drop-shadow-[0_3px_0_rgba(0,0,0,.8)]" style={{ fontFamily: "'Black Ops One', Impact, sans-serif" }}>OPERAÇÃO<br />RESGATE</h1>
              <p className="text-sm md:text-base text-stone-300 mb-6 max-w-xl">10 tanques lendários, hordas de zumbis e um esquadrão para resgatar. Jogue sozinho, com um amigo no mesmo aparelho, em duelo de tela dividida ou online pelo link.</p>
              <div className="grid sm:grid-cols-2 gap-3 max-w-3xl">
                {MODES.map((m) => (
                  <button key={m.id} disabled={!assets} onClick={() => pickMode(m.id)}
                    className="group text-left rounded-xl border-2 p-4 bg-black/65 hover:bg-stone-900/90 transition disabled:opacity-50 flex items-center gap-4"
                    style={{ borderColor: m.col + '99' }}>
                    <span className="text-4xl">{m.icon}</span>
                    <span>
                      <span className="block font-black text-xl tracking-wide" style={{ color: m.col }}>{m.title}</span>
                      <span className="block text-xs text-stone-400">{m.sub}</span>
                    </span>
                  </button>
                ))}
              </div>
              <InstallButton />
              <div className="mt-4 max-w-3xl"><EcoToggle /></div>
              {savedRoom && (
                <button disabled={!assets} onClick={backToRoom} className="mt-3 w-full max-w-3xl text-left rounded-xl border-2 border-sky-400/80 p-3 bg-sky-950/70 hover:bg-sky-900/80 flex items-center gap-3 disabled:opacity-50">
                  <span className="text-3xl">🔁</span>
                  <span><span className="block font-black text-sky-200 tracking-wide">VOLTAR PARA A SALA {savedRoom.code}</span><span className="block text-xs text-stone-400">{savedRoom.role === 'host' ? 'Sua sala online — o mesmo link de sempre' : 'Entrar de novo na sala do seu parceiro'}</span></span>
                </button>
              )}
              <div className="mt-5 text-xs text-stone-400 flex flex-wrap gap-x-4 gap-y-1">
                <span>{touch ? '📱 Controles de toque ativados' : '⌨️ Teclado e mouse'}</span>
                <span>🎮 Controles de videogame funcionam automaticamente</span>
                <button onClick={() => setIntro(true)} className="underline text-amber-200">🎬 ver abertura</button>
                {CAN_FS && <button onClick={toggleFs} className="underline text-amber-200">{fs ? '🗗 sair da tela cheia' : '⛶ jogar em tela cheia'}</button>}
                {error && <span className="text-red-300">Erro ao carregar a arte</span>}
                {!assets && !error && <span className="animate-pulse">Carregando arte…</span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------ GARAGEM */}
      {screen === 'garage' && (
        <div className="absolute inset-0 overflow-y-auto touch-auto" style={bg}>
          <div className="min-h-full flex items-center p-4 md:p-10">
            <div className="w-full max-w-6xl mx-auto text-stone-200 grid lg:grid-cols-[1fr_1.25fr] gap-6 items-start">
              <div className="space-y-4">
                <button onClick={toMenu} className="text-sm text-stone-400 underline">← menu</button>
                <div>
                  <div className="text-xs tracking-[0.4em] font-black" style={{ color: modeInfo.col }}>{modeInfo.icon} MODO {modeInfo.title}</div>
                  <h2 className="text-3xl md:text-4xl font-black text-amber-200 mt-1">{invite ? 'CONVITE PARA JOGAR' : two ? 'ESCOLHAM SEUS TANQUES' : 'ESCOLHA SEU TANQUE'}</h2>
                  <p className="text-sm text-stone-300 mt-2">
                    {invite ? <>Você foi convidado para a sala <b className="text-amber-200 tracking-widest">{invite}</b>. Escolha seu tanque e entre na missão.</>
                      : mode === 'versus' ? 'Duelo em tela dividida: destrua o tanque rival 5 vezes. Zumbis atrapalham os dois!'
                      : mode === 'coop' ? 'Os dois tanques na mesma tela, com a câmera entre eles — fiquem perto um do outro. Se um cair, volta em 8 s.'
                      : mode === 'online' ? 'Escolha seu tanque e crie uma sala (ou entre com um código).'
                      : <><b className="text-amber-200">{getMission(mission).icon} {getMission(mission).name}</b> — {getMission(mission).desc}</>}
                  </p>
                </div>
                {/* Cooperativo no PC: cada jogador entra com o seu aparelho (teclado ou controle) */}
                {(mode === 'coop' || mode === 'versus') && !touch && <CoopLobby kinds={kinds} setKind={setKind} setActive={setActive} mission={mission} setMission={setMission} onStart={(d, id) => startLocal(id, d)} versus={mode === 'versus'} camos={camos} setCamo={setCamo} />}
                {/* Escolha da missão (no online, quem cria a sala escolhe; quem entra pelo convite recebe a do anfitrião) */}
                {mode !== 'versus' && !invite && !(mode === 'coop' && !touch) && (
                  <div>
                    <div className="text-xs tracking-[0.3em] font-black text-stone-400 mb-2">MISSÃO</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {MISSION_LIST.map((m: any) => {
                        const lock = !isUnlocked(m.id), ok = done.includes(m.id);
                        return (
                          <button key={m.id} disabled={lock} onClick={() => setMission(m.id)}
                            className={`relative text-left rounded-xl border-2 px-2.5 py-2 transition disabled:opacity-40 ${mission === m.id ? 'border-amber-300 bg-amber-300/10' : 'border-stone-600/60 bg-black/40 hover:border-stone-400'}`}>
                            <div className="text-[10px] font-black tracking-widest text-stone-400 flex justify-between gap-1"><span>{missionLabel(m)}{lock && ' 🔒'}</span>{m.n > 0 ? <span className="tracking-normal">{[1, 2, 3].map((k) => <span key={k} className={(stars[m.id] || 0) >= k ? 'text-amber-300' : 'text-stone-600'}>★</span>)}</span> : ok && <span className="text-lime-400">✓</span>}</div>
                            <div className="font-black text-amber-100 text-sm leading-tight">{m.icon} {m.name.replace('OPERAÇÃO ', '')}</div>
                            <div className="text-[10px] text-stone-400 mt-0.5">{m.tags}</div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
                {!((mode === 'coop' || mode === 'versus') && !touch) && <ControlsHelp mode={mode} touch={touch} />}
                <div className={`flex flex-wrap gap-3 ${(mode === 'coop' || mode === 'versus') && !touch ? 'hidden' : ''}`}>
                  {mode === 'online'
                    ? (invite ? <button className={green} disabled={!assets} onClick={() => { setLobbyNote(''); setScreen('lobby'); }}>ENTRAR NA SALA ▶</button>
                      : <><button className={green} disabled={!assets} onClick={() => setScreen('social')}>👥 JOGADORES E AMIGOS ▶</button><button className={gray} disabled={!assets} onClick={() => { setLobbyNote(''); setScreen('lobby'); }}>🔗 SALA POR LINK</button></>)
                    : <button className={green} disabled={!assets || loadingM} onClick={() => startLocal()}>{!assets ? 'CARREGANDO…' : loadingM ? 'BAIXANDO MISSÃO…' : 'INICIAR ▶'}</button>}
                </div>
                {touch && two && portrait && <p className="text-xs text-amber-300">↻ Gire o aparelho na horizontal para jogarem lado a lado.</p>}
              </div>
              <Garage kinds={kinds} setKind={setKind} players={two ? 2 : 1} active={two ? active : 0} setActive={setActive} camos={camos} setCamo={setCamo} />
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------ JOGADORES ONLINE */}
      {screen === 'social' && (
        <div className="absolute inset-0 overflow-y-auto touch-auto" style={bg}>
          <div className="min-h-full flex items-center p-3 md:p-8">
            <div className="w-full max-w-5xl mx-auto text-stone-200">
              <Social profile={profile} data={social} error={socialErr} refresh={() => pollRef.current()} onProfile={(p) => { setProfile(p); setSocial(null); }}
                onInvite={inviteFriend} onGarage={() => setScreen('garage')} onCode={() => { setLobbyNote(''); setInvite(null); setAutoHost(false); setLobbyKey((k) => k + 1); setScreen('lobby'); }} onBack={toMenu} />
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------ LOBBY ONLINE */}
      {screen === 'lobby' && (
        <div className="absolute inset-0 overflow-y-auto touch-auto" style={bg}>
          <div className="min-h-full flex items-center p-4 md:p-10">
            <div className="w-full max-w-xl mx-auto text-stone-200 bg-black/50 rounded-2xl border border-sky-800/60 p-5">
              <div className="mb-3 text-xs text-stone-400">Seu tanque: <b className="text-amber-200">{(TANKS as any)[kinds[0]]?.name}</b></div>
              {lobbyNote && <div className="mb-3 text-sm font-black text-sky-200 bg-sky-950/60 border border-sky-700 rounded-lg p-2">{lobbyNote}</div>}
              <OnlineLobby key={lobbyKey} kind={kinds[0]} mission={mission} initialCode={invite} autoHost={autoHost} onStart={startOnline} onBack={() => { setInvite(null); setAutoHost(false); setLobbyNote(''); clearUrl(); setScreen(profile ? 'social' : 'garage'); }} />
            </div>
          </div>
        </div>
      )}

      {/* ------------------------------------------------ EM JOGO */}
      {inGame && !end && (
        <div className="absolute top-2 right-2 flex gap-2 z-20">
          {cfg.mode === 'online' && !touch && <VoiceControls compact net={cfg.net} />}
          {CAN_FS && <button onClick={toggleFs} title="Tela cheia" className="w-12 h-12 rounded-lg bg-gradient-to-b from-stone-700 to-stone-900 border-2 border-stone-400/60 text-white text-xl font-black shadow-lg">{fs ? '🗗' : '⛶'}</button>}
          <button onClick={() => setVolOpen((o) => !o)} title="Volume" className="w-12 h-12 rounded-lg bg-gradient-to-b from-stone-700 to-stone-900 border-2 border-stone-400/60 text-white text-xl shadow-lg">{muted ? '🔇' : '🔊'}</button>
          <button onClick={() => game.current?.togglePause()} title="Pausa [P]" className="w-12 h-12 rounded-lg bg-gradient-to-b from-stone-700 to-stone-900 border-2 border-stone-400/60 text-white text-lg font-black shadow-lg">{paused ? '▶' : 'II'}</button>
        </div>
      )}
      {inGame && !end && !paused && volOpen && (
        <div className="absolute top-16 right-2 z-40 w-72 p-3 rounded-xl bg-black/90 border-2 border-stone-500/70 shadow-2xl touch-auto">
          <div className="flex justify-between items-center mb-1"><span className="text-xs font-black tracking-widest text-amber-200">🔊 VOLUME</span><button onClick={() => setVolOpen(false)} className="text-stone-400 text-lg px-2">✕</button></div>
          <VolumePanel compact onMute={setMuted} />
        </div>
      )}
      {inGame && tutorial && !end && !paused && cfg.mode !== 'online' && (
        <button onClick={skipTutorial} className="absolute left-3 z-20 px-3 py-2 rounded-lg bg-black/70 border-2 border-amber-300/70 text-amber-200 text-xs font-black tracking-wider shadow-lg" style={{ top: touch ? 146 : 204 }}>PULAR TREINAMENTO ⏭</button>
      )}
      {/* celular: voz fica à esquerda, abaixo do painel (o canto direito é dos botões do jogo) */}
      {inGame && touch && !end && !paused && cfg.mode === 'online' && <div className="absolute left-2 z-20 flex gap-2" style={{ top: 134 }}><VoiceControls compact side="left" net={cfg.net} /></div>}
      {inGame && touch && !end && !paused && <TouchControls layout={split ? 'split' : 'full'} extraBtn={CAN_FS} getGame={() => game.current} />}
      {inGame && touch && portrait && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#070a05] text-center p-6 touch-auto" style={{ backgroundImage: 'radial-gradient(circle at 50% 40%, rgba(120,160,60,.18), transparent 60%)' }}>
          <div className="max-w-xs">
            <div className="mx-auto mb-6 w-16 h-28 rounded-2xl border-4 border-amber-200 relative" style={{ animation: 'girar 2.2s ease-in-out infinite' }}>
              <div className="absolute left-1/2 -translate-x-1/2 top-1.5 w-5 h-1 rounded bg-amber-200/70" />
              <div className="absolute inset-2 top-4 rounded-md bg-gradient-to-b from-lime-700/60 to-lime-900/60" />
            </div>
            <div className="text-2xl font-black text-amber-200 tracking-wide">GIRE O CELULAR</div>
            <div className="text-sm text-stone-300 mt-2">{split ? 'No modo 2 jogadores, cada um usa uma metade da tela deitada.' : 'O jogo foi feito para a tela deitada. A partida está pausada e continua quando você girar.'}</div>
            {CAN_FS && !fs && <button className={`${green} mt-5 text-sm`} onClick={enterFullscreen}>⛶ TELA CHEIA</button>}
          </div>
          <style>{'@keyframes girar{0%,25%{transform:rotate(0)}55%,80%{transform:rotate(-90deg)}100%{transform:rotate(0)}}'}</style>
        </div>
      )}
      {inGame && paused && !end && (
        <div className="absolute inset-0 z-30 overflow-y-auto touch-auto bg-black/40 p-3 md:p-4 flex">
          <div className="m-auto text-center p-4 md:p-7 bg-black/85 border-2 border-stone-500 rounded-xl max-w-3xl w-full">
            <h2 className="text-3xl text-amber-200 font-black mb-2">PAUSADO</h2>
            {cfg.mode === 'online' && <p className="text-xs text-sky-300 mb-3">No modo online a partida continua rodando para o parceiro.</p>}
            <div className="mb-4 grid md:grid-cols-2 gap-4 text-left">
              <ControlsHelp mode={cfg.mode} touch={touch} />
              <div className="space-y-3"><div className="rounded-xl border border-stone-700 bg-black/40 p-3"><div className="text-xs font-black tracking-widest text-amber-200 mb-1">🔊 VOLUME</div><VolumePanel compact onMute={setMuted} /></div>{touch && <CamToggle />}<EcoToggle /></div>
            </div>
            <div className="flex flex-wrap gap-3 justify-center">
              <button className={green} onClick={() => game.current?.togglePause()}>CONTINUAR</button>
              {CAN_FS && <button className={gray} onClick={toggleFs}>{fs ? '🗗 SAIR DA TELA CHEIA' : '⛶ TELA CHEIA'}</button>}
              {tutorial && cfg.mode !== 'online' && <button className={gray} onClick={skipTutorial}>PULAR TREINAMENTO</button>}
              {cfg.mode !== 'online' && <button className={gray} onClick={restart}>REINICIAR</button>}
              {cfg.mode !== 'online' && <button className={gray} onClick={toMenu}>MENU</button>}
            </div>
            {cfg.mode === 'online' && <div className="mt-4 grid md:grid-cols-[1fr_auto] gap-3 items-center"><VoiceControls net={cfg.net} /><HoldButton label="SEGURE PARA SAIR DA SALA" onDone={leaveRoom} /></div>}
          </div>
        </div>
      )}
      {inGame && end && (
        <div className="absolute inset-0 z-30 overflow-y-auto touch-auto bg-black/65 p-3 md:p-4 flex"><div className="m-auto">
          {end.mode === 'versus' ? (
            <div className="text-center p-8 bg-black/90 border-2 rounded-xl min-w-[300px]" style={{ borderColor: ['#ffd84a', '#6fd3ff'][end.winner] || '#aaa' }}>
              <div className="text-xs tracking-[0.4em] text-stone-400 font-black">⚔️ VERSUS</div>
              <h2 className="text-4xl font-black my-3" style={{ color: ['#ffd84a', '#6fd3ff'][end.winner] }}>{end.names?.[end.winner] || 'J?'} VENCEU!</h2>
              <div className="text-5xl font-black text-white mb-6">{end.frags?.[0]} <span className="text-stone-500">×</span> {end.frags?.[1]}</div>
              <div className="flex gap-3 justify-center"><button className={green} onClick={restart}>REVANCHE</button><button className={gray} onClick={toGarage}>TROCAR TANQUES</button><button className={gray} onClick={toMenu}>MENU</button></div>
            </div>
          ) : end.disconnected ? (
            <div className="text-center p-8 bg-black/90 border-2 border-red-600 rounded-xl">
              <h2 className="text-3xl font-black text-red-400 mb-3">CONEXÃO PERDIDA</h2>
              <p className="text-stone-300 mb-6">O anfitrião saiu da partida ou a rede caiu.</p>
              <button className={green} onClick={toMenu}>MENU</button>
            </div>
          ) : (
            <div className={`text-center ${short ? 'px-5 py-3' : 'p-8'} bg-black/90 border-2 rounded-xl min-w-[300px] ${end.result === 'victory' ? 'border-lime-500' : 'border-red-600'}`}>
              <div className="text-xs tracking-[0.4em] text-stone-400 font-black">{MODES.find((m) => m.id === end.mode)?.icon} {MODES.find((m) => m.id === end.mode)?.title}</div>
              <h2 className={`${short ? 'text-2xl my-1' : 'text-4xl my-3'} font-black ${end.result === 'victory' ? 'text-lime-400' : 'text-red-500'}`}>{end.waitOnly ? 'SALA ONLINE' : end.tutorial ? (end.result === 'victory' ? 'TREINAMENTO CONCLUÍDO' : 'TREINAMENTO') : end.result === 'victory' ? 'MISSÃO CUMPRIDA' : 'MISSÃO FALHOU'}</h2>
              {end.starCrit && (
                <div className={short ? 'mb-2 flex items-center justify-center gap-4' : 'mb-4'}>
                  <div className={`${short ? 'text-3xl' : 'text-5xl'} tracking-widest leading-none`}>{[1, 2, 3].map((k) => <span key={k} className={end.stars >= k ? 'text-amber-300 drop-shadow-[0_0_8px_rgba(255,200,60,.7)]' : 'text-stone-700'}>★</span>)}</div>
                  <div className={`text-xs text-left inline-block space-y-0.5 ${short ? '' : 'mt-2'}`}>{end.starCrit.map((c: any, i: number) => <div key={i} className={c.ok ? 'text-lime-300' : 'text-stone-500'}>{c.ok ? '★' : '☆'} {c.label}</div>)}</div>
                </div>
              )}
              {end.tutorial && end.result === 'victory' && <p className={`text-stone-300 max-w-xs mx-auto ${short ? 'mb-2 text-sm' : 'mb-4'}`}>Você já sabe o básico. Agora é para valer!</p>}
              <div className={`text-stone-200 text-left grid gap-x-6 ${end.waitOnly ? 'hidden' : ''} ${short ? 'text-sm grid-cols-2 gap-y-0.5 mb-3' : 'grid-cols-1 gap-y-1 mb-6'}`}>
                <div>Tanque: <b className="text-amber-200">{end.tank}</b></div>
                <div>Pontuação: <b className="text-amber-300">{end.score}</b></div>
                <div>Tempo: {Math.floor(end.timeSeconds / 60)}m {end.timeSeconds % 60}s</div>
                <div>Inimigos abatidos: {end.kills}</div>
                {end.rescuedOf ? <div>{end.rescuedLabel}: {end.rescued}/{end.rescuedOf}</div> : null}
              </div>
              <div className="flex flex-wrap gap-3 justify-center">
                {/* botão principal (ENTER / ✕): próxima missão na vitória, tentar de novo na derrota */}
                {primary && <button className={`${green} w-full sm:w-auto text-lg`} onClick={primary.go} autoFocus>{primary.label} <span className="text-xs opacity-70 ml-1">[ENTER]</span></button>}
                {end.result === 'victory' && !nextM && !end.tutorial && <div className="w-full text-amber-200 font-black">🏆 CAMPANHA CONCLUÍDA!</div>}
                {end.mode === 'online' && cfg.role !== 'host' && <div className="w-full text-sky-200 font-black animate-pulse">Aguardando o anfitrião escolher a próxima missão…</div>}
              </div>
              {end.mode === 'online' && (
                <div className="mt-3 space-y-3">
                  <div className={`text-xs ${partner ? 'text-lime-300' : 'text-amber-300'}`}>{partner ? '● Parceiro na sala' : '○ Parceiro fora da sala — ele volta pelo mesmo link'}</div>
                  {hostOnline && <button className={`${gray} text-sm px-4 py-2`} onClick={() => setPickM((v) => !v)}>🗺️ ESCOLHER OUTRA MISSÃO</button>}
                  {hostOnline && pickM && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-left max-w-xl">
                      {MISSION_LIST.filter((m: any) => m.n > 0).map((m: any) => (
                        <button key={m.id} onClick={() => hostStart(m.id)} className="rounded-lg border-2 border-stone-600 bg-black/60 hover:border-amber-300 px-2 py-1.5">
                          <div className="text-[10px] font-black tracking-widest text-stone-400">{missionLabel(m)}</div>
                          <div className="font-black text-amber-100 text-xs leading-tight">{m.icon} {m.name.replace('OPERAÇÃO ', '')}</div>
                        </button>
                      ))}
                    </div>
                  )}
                  <VoiceControls net={cfg.net} />
                </div>
              )}
              <div className="flex flex-wrap gap-2 justify-center mt-3">
                {end.mode !== 'online' && end.result === 'victory' && <button className={`${gray} text-sm px-4 py-2`} onClick={restart}>{end.tutorial ? 'REPETIR TREINO' : 'JOGAR NOVAMENTE'}</button>}
                {end.mode !== 'online' && <button className={`${gray} text-sm px-4 py-2`} onClick={toGarage}>TROCAR TANQUE</button>}
                {end.mode !== 'online' ? <button className={`${gray} text-sm px-4 py-2`} onClick={toMenu}>MENU</button> : <HoldButton label="SEGURE PARA SAIR DA SALA" onDone={leaveRoom} />}
              </div>
            </div>
          )}
        </div></div>
      )}
      {/* convite de um amigo: aparece em qualquer tela (menos no meio de uma partida online) */}
      {pendingInv && !(screen === 'game' && cfg?.mode === 'online') && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 z-[60] w-[min(92vw,420px)] rounded-xl border-2 border-sky-400 bg-black/95 p-3 shadow-2xl touch-auto text-center">
          <div className="text-sm text-stone-300">🎮 <b className="text-amber-200">{pendingInv.from.nick}</b> te chamou para jogar</div>
          {pendingInv.mission && <div className="text-xs text-sky-300 mt-0.5">{getMission(pendingInv.mission).icon} {getMission(pendingInv.mission).name}</div>}
          <div className="flex gap-2 justify-center mt-2">
            <button className={`${green} py-2 text-sm`} onClick={() => answerInvite(true)}>ACEITAR ▶</button>
            <button className={`${gray} py-2 text-sm`} onClick={() => answerInvite(false)}>RECUSAR</button>
          </div>
        </div>
      )}
      {load && <LoadingScreen load={load} assetsOk={!!assets} getGame={() => game.current} onReady={loadReady} onRetry={() => retryRef.current()} onBack={() => { loadRef.current = null; setLoad(null); if (screen !== 'game') return; toMenu(); }} />}
      {toast && <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-[60] px-4 py-2 rounded-lg bg-black/90 border border-amber-600 text-amber-200 text-sm font-black">{toast}</div>}
      {intro && <IntroVideo onClose={() => setIntro(false)} />}
    </div>
  );
}
