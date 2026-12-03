// @ts-nocheck
// =====================================================================================
// Campanha: 10 missões.
//  • Aqui fica só o CATÁLOGO (nome, ícone, descrição) — alguns bytes.
//  • O mapa de cada missão está em public/missions/<id>.json (1–2 KB cada) e é BAIXADO
//    só quando o jogador começa aquela missão (loadMission). Depois fica guardado no
//    aparelho e funciona offline. Para a Google Play, é o mesmo esquema: cada missão
//    nova é baixada quando o jogador chega nela.
//  • Todas reaproveitam as mesmas texturas, árvores, objetos e personagens: o clima
//    (deserto, noite, chuva, anoitecer) é desenhado por cima, sem imagens novas.
//
// Campos do JSON de uma missão:
//   type ........ resgate | destruir | guarita | comboio | defesa | trem
//   road ........ pontos da estrada [[x,y],…]  (mundo "world"×"world", padrão 3200; as missões da campanha usam 6400)
//   start ....... posição/ângulo de J1 e J2
//   nests ....... casas de zumbi [[x,y]] ou [[x,y,1]] (1 = Casa-Mãe, 4× mais forte)
//   nestStyle ... 'casa' (casa de madeira infestada) ou 'ninho' (ninho orgânico)
//   squad ....... (resgate) onde está o esquadrão;  extract … ponto de extração/base
//   outpost/siege (guarita) posição da guarita e tamanho da horda em volta da cerca
//   convoy ...... (comboio) { kinds:[3 tanques], speed, lead, gap }
//   base/hold ... (defesa) [x,y,vida] do posto de rádio e segundos para aguentar
//   guards ...... [x,y,n] horda que fica de guarda em volta de um ponto
//   houses ...... casas da vila [[x,y,modelo 0-2]];  fences … cercas [[x1,y1,x2,y2]]
//   theme ....... { ground:'sand', dry, night, rain, tint, overlay, clearings, rocks, puddles }
//   pickups / marks: coletáveis e marcos da barra de progresso
// =====================================================================================

// Liga a campanha em sequência (cada missão libera a próxima). Desligado para testar todas.
export const CAMPAIGN_LOCK = false;

// star3: a 3ª estrela de cada missão — { t: segundos } (terminar em menos tempo), 'allies' (ninguém do
// esquadrão morre), 'convoy' (os 3 tanques do comboio chegam) ou { base: % } (posto de rádio inteiro)
export const MISSION_LIST = [
  { id: 'treino', n: 0, icon: '🎓', name: 'TREINAMENTO', tags: 'Tutorial · pode pular', desc: 'Aprenda a dirigir, mirar, atirar e usar os equipamentos em 7 passos rápidos. Se já sabe jogar, pode pular.' },
  { id: 'resgate', star3: 'allies', n: 1, icon: '🚁', name: 'OPERAÇÃO RESGATE', tags: 'Dia · Resgate', desc: 'Destrua 3 ninhos, resgate o esquadrão e escolte até a extração.' },
  { id: 'mata', star3: { t: 600 }, n: 2, icon: '🌲', name: 'OPERAÇÃO MATA FECHADA', tags: 'Mata · Destruir', desc: 'Entre no mato fechado e destrua as 5 casas dos zumbis. Elas ficam longe da trilha.' },
  { id: 'guarita', star3: { t: 660 }, n: 3, icon: '🛖', name: 'GUARITA SITIADA', tags: 'Dia · Proteger', desc: 'Soldados presos numa guarita cercada pela horda. Destrua as 3 casas no caminho e limpe os zumbis em volta da cerca.' },
  { id: 'comboio', star3: 'convoy', n: 4, icon: '🏜️', name: 'COMBOIO DO DESERTO', tags: 'Deserto · Escolta', desc: '3 tanques aliados seguem em linha reta até a base. Escolte o comboio: se os 3 caírem, a missão falha.' },
  { id: 'noite', star3: { t: 660 }, n: 5, icon: '🌙', name: 'NOITE SEM LUA', tags: 'Noite · Destruir', desc: 'Escuridão total: só o farol do tanque ilumina. Ache e destrua as 5 casas dos zumbis.' },
  { id: 'tempestade', star3: 'allies', n: 6, icon: '🌧️', name: 'TEMPESTADE', tags: 'Chuva · Resgate', desc: 'Chuva forte e lama. Destrua 3 ninhos, resgate o esquadrão e chegue à extração.' },
  { id: 'vila', star3: { base: 60 }, n: 7, icon: '🏘️', name: 'VILA CERCADA', tags: 'Dia · Defesa', desc: 'Defenda o posto de rádio da vila por 4 minutos. As 2 casas zumbis nas bordas mandam reforços.' },
  { id: 'posto', star3: { t: 720 }, n: 8, icon: '🗼', name: 'POSTO AVANÇADO', tags: 'Deserto · Proteger', desc: 'Uma guarita no deserto cercada por uma horda maior. Destrua 3 casas e liberte os soldados.' },
  { id: 'meianoite', star3: 'convoy', n: 9, icon: '⛈️', name: 'COMBOIO DA MEIA-NOITE', tags: 'Noite · Chuva · Escolta', desc: 'Noite e temporal: escolte 3 tanques pela estrada reta até a base.' },
  { id: 'ninhomae', star3: { t: 840 }, n: 10, icon: '🔥', name: 'NINHO-MÃE', tags: 'Anoitecer · Chefão', desc: 'Ao anoitecer, destrua as 4 casas e a Casa-Mãe, guardada por uma horda.' },
  { id: 'trem', star3: 'train', n: 11, icon: '🚂', name: 'O TREM BLINDADO', tags: 'Dia · Escolta · Quartel', desc: 'Um trem com os equipamentos do batalhão cruza a mata até o quartel. Proteja os vagões dos zumbis e, na chegada, ajude os tanques do quartel a segurar a horda.' },
];
export const getMission = (id) => MISSION_LIST.find((m) => m.id === id) || MISSION_LIST[0];
export const missionLabel = (m) => (m.n === 0 ? 'TREINAMENTO' : 'MISSÃO ' + String(m.n).padStart(2, '0'));

// Estrelas (melhor resultado de cada missão), guardadas no aparelho
const LSS = 'mission_stars';
export function allStars() { try { return JSON.parse(localStorage.getItem(LSS) || '{}'); } catch { return {}; } }
export function saveStars(id, n) { try { const s = allStars(); if (!(s[id] >= n)) { s[id] = n; localStorage.setItem(LSS, JSON.stringify(s)); } } catch { /* */ } }

// Progresso da campanha (missões concluídas), guardado no aparelho
const LSK = 'missions_done';
export function doneMissions() { try { return JSON.parse(localStorage.getItem(LSK) || '[]'); } catch { return []; } }
export function markDone(id) { try { const d = doneMissions(); if (!d.includes(id)) { d.push(id); localStorage.setItem(LSK, JSON.stringify(d)); } } catch { /* */ } }
export function isUnlocked(id) {
  if (!CAMPAIGN_LOCK) return true;
  const m = getMission(id); if (m.n <= 1) return true; // treino e missão 1 sempre abertas (o treino é opcional)
  const prev = MISSION_LIST.find((x) => x.n === m.n - 1); return doneMissions().includes(prev.id);
}

// Baixa o mapa da missão (uma vez); guarda no aparelho para jogar offline depois.
const MEM = new Map();
// Confere se o arquivo da missão está inteiro (não corrompido / cortado)
export function missionOk(d) {
  if (!d || typeof d !== 'object') return false;
  const pair = (p) => Array.isArray(p) && p.length >= 2 && p.every((v) => typeof v === 'number' && isFinite(v));
  if (!Array.isArray(d.road) || d.road.length < 2 || !d.road.every(pair)) return false;
  if (d.start && (!Array.isArray(d.start) || !d.start.every(pair))) return false;
  if (d.nests && (!Array.isArray(d.nests) || !d.nests.every(pair))) return false;
  if (d.type === 'trem' && !(d.train && d.quartel && pair(d.quartel.at))) return false;
  if (d.type === 'comboio' && !d.convoy) return false;
  return true;
}
// fresh = ignora as cópias guardadas e baixa de novo (usado quando a cópia está estragada)
export async function loadMission(id, fresh = false) {
  const info = getMission(id); id = info.id;
  if (!fresh && MEM.has(id) && missionOk(MEM.get(id))) return MEM.get(id);
  MEM.delete(id);
  let data = null;
  try {
    const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
    const r = await fetch(`${base}missions/${id}.json`, { cache: fresh ? 'reload' : 'no-cache' });
    if (!r.ok) throw new Error('http ' + r.status);
    data = await r.json();
    if (!missionOk(data)) throw new Error('arquivo da missão incompleto');
    try { localStorage.setItem('mission_data_' + id, JSON.stringify(data)); } catch { /* */ }
  } catch (e) {
    try { data = JSON.parse(localStorage.getItem('mission_data_' + id) || 'null'); } catch { /* */ }
    if (!missionOk(data)) { try { localStorage.removeItem('mission_data_' + id); } catch { /* */ } throw e; }
  }
  const M = { ...info, ...data, id };
  MEM.set(id, M); return M;
}
