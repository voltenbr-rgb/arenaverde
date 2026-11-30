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
//   type ........ resgate | destruir | guarita | comboio | defesa
//   road ........ pontos da estrada [[x,y],…]  (mundo 3200×3200; o norte fica no alto da tela)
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

export const MISSION_LIST = [
  { id: 'resgate', n: 1, icon: '🚁', name: 'OPERAÇÃO RESGATE', tags: 'Dia · Resgate', desc: 'Destrua 3 ninhos, resgate o esquadrão e escolte até a extração.' },
  { id: 'mata', n: 2, icon: '🌲', name: 'OPERAÇÃO MATA FECHADA', tags: 'Mata · Destruir', desc: 'Entre no mato fechado e destrua as 5 casas dos zumbis. Elas ficam longe da trilha.' },
  { id: 'guarita', n: 3, icon: '🛖', name: 'GUARITA SITIADA', tags: 'Dia · Proteger', desc: 'Soldados presos numa guarita cercada pela horda. Destrua as 3 casas no caminho e limpe os zumbis em volta da cerca.' },
  { id: 'comboio', n: 4, icon: '🏜️', name: 'COMBOIO DO DESERTO', tags: 'Deserto · Escolta', desc: '3 tanques aliados seguem em linha reta até a base. Escolte o comboio: se os 3 caírem, a missão falha.' },
  { id: 'noite', n: 5, icon: '🌙', name: 'NOITE SEM LUA', tags: 'Noite · Destruir', desc: 'Escuridão total: só o farol do tanque ilumina. Ache e destrua as 5 casas dos zumbis.' },
  { id: 'tempestade', n: 6, icon: '🌧️', name: 'TEMPESTADE', tags: 'Chuva · Resgate', desc: 'Chuva forte e lama. Destrua 3 ninhos, resgate o esquadrão e chegue à extração.' },
  { id: 'vila', n: 7, icon: '🏘️', name: 'VILA CERCADA', tags: 'Dia · Defesa', desc: 'Defenda o posto de rádio da vila por 3 minutos. As 2 casas zumbis nas bordas mandam reforços.' },
  { id: 'posto', n: 8, icon: '🗼', name: 'POSTO AVANÇADO', tags: 'Deserto · Proteger', desc: 'Uma guarita no deserto cercada por uma horda maior. Destrua 3 casas e liberte os soldados.' },
  { id: 'meianoite', n: 9, icon: '⛈️', name: 'COMBOIO DA MEIA-NOITE', tags: 'Noite · Chuva · Escolta', desc: 'Noite e temporal: escolte 3 tanques pela estrada reta até a base.' },
  { id: 'ninhomae', n: 10, icon: '🔥', name: 'NINHO-MÃE', tags: 'Anoitecer · Chefão', desc: 'Ao anoitecer, destrua as 4 casas e a Casa-Mãe, guardada por uma horda.' },
];
export const getMission = (id) => MISSION_LIST.find((m) => m.id === id) || MISSION_LIST[0];

// Progresso da campanha (missões concluídas), guardado no aparelho
const LSK = 'missions_done';
export function doneMissions() { try { return JSON.parse(localStorage.getItem(LSK) || '[]'); } catch { return []; } }
export function markDone(id) { try { const d = doneMissions(); if (!d.includes(id)) { d.push(id); localStorage.setItem(LSK, JSON.stringify(d)); } } catch { /* */ } }
export function isUnlocked(id) {
  if (!CAMPAIGN_LOCK) return true;
  const m = getMission(id); if (m.n === 1) return true;
  const prev = MISSION_LIST.find((x) => x.n === m.n - 1); return doneMissions().includes(prev.id);
}

// Baixa o mapa da missão (uma vez); guarda no aparelho para jogar offline depois.
const MEM = new Map();
export async function loadMission(id) {
  const info = getMission(id); id = info.id;
  if (MEM.has(id)) return MEM.get(id);
  let data = null;
  try {
    const base = (import.meta.env && import.meta.env.BASE_URL) || '/';
    const r = await fetch(`${base}missions/${id}.json`, { cache: 'no-cache' });
    if (!r.ok) throw new Error('http ' + r.status);
    data = await r.json();
    try { localStorage.setItem('mission_data_' + id, JSON.stringify(data)); } catch { /* */ }
  } catch (e) {
    try { data = JSON.parse(localStorage.getItem('mission_data_' + id) || 'null'); } catch { /* */ }
    if (!data) throw e;
  }
  const M = { ...info, ...data, id };
  MEM.set(id, M); return M;
}
