// @ts-nocheck
// Missões da campanha. Para criar uma nova, copie um bloco e ajuste:
//   road ......... pontos da estrada/trilha (o mundo tem 3200×3200; o tanque começa em start)
//   nests ........ posições das casas/ninhos de zumbi (objetivo)
//   allies ....... true = há esquadrão para resgatar e extração (missão de resgate)
//   trees ........ quantidade de árvores (mais = mata mais fechada)
//   theme ........ tint = cor por cima da grama; clearings = clareiras de terra
//   pickups ...... [x, y, 'rocket' | 'supply'] (lança-foguetes e caixas de suprimento)
//   marks ........ marcos da barra de progresso no topo [fração, rótulo]
// Todas reaproveitam as mesmas texturas, árvores e objetos: uma missão nova não pesa o jogo.
import { ROAD_WP } from './ground';

export const MISSIONS = {
  resgate: {
    id: 'resgate', n: 1, name: 'OPERAÇÃO RESGATE', icon: '🚁',
    desc: 'Destrua 3 ninhos, resgate o esquadrão e escolte até a extração.',
    road: ROAD_WP, allies: true, trees: 170, props: 46,
    start: [[2900, 2900, -Math.PI * 0.75], [2980, 2790, -Math.PI * 0.75]],
    nests: [[2200, 2340], [1500, 1300], [700, 850]], nestHp: 300,
    extract: { x: 250, y: 250 },
    theme: {},
    pickups: [[2700, 2600, 'rocket'], [2060, 2140, 'supply'], [1850, 1620, 'rocket'], [2300, 1720, 'rocket'], [1300, 1240, 'supply'], [1620, 2220, 'supply'], [960, 1080, 'rocket'], [560, 640, 'supply']],
    marks: [[1 / 6, 'N1'], [2 / 6, 'N2'], [0.5, 'N3'], [0.7, 'RESGATE'], [1, 'EXTRAÇÃO']],
  },
  mata: {
    id: 'mata', n: 2, name: 'OPERAÇÃO MATA FECHADA', icon: '🌲',
    desc: 'Entre no mato fechado e destrua as 5 casas dos zumbis. Elas ficam longe da trilha.',
    // trilha estreita e sinuosa; as casas ficam ~600 m fora dela, no meio das árvores
    road: [[3140, 3140], [2850, 2860], [2560, 2720], [2300, 2420], [2120, 2080], [1820, 1900], [1500, 1960], [1180, 1780], [1000, 1450], [1080, 1100], [1350, 820], [1700, 640], [2050, 560]],
    allies: false, trees: 330, props: 24,
    start: [[2880, 2880, -Math.PI * 0.75], [2960, 2780, -Math.PI * 0.75]],
    nests: [[2560, 1650], [1450, 2650], [620, 2050], [1750, 1250], [700, 600]], nestHp: 360,
    extract: { x: -9000, y: -9000 }, // sem extração: vence ao destruir todas as casas
    theme: { tint: 'rgba(14,34,10,.34)', clearings: 8 },
    pickups: [[2650, 2550, 'rocket'], [2100, 2150, 'supply'], [1600, 1900, 'rocket'], [1050, 1600, 'supply'], [1150, 1000, 'rocket'], [2300, 1850, 'supply'], [1300, 2350, 'supply'], [950, 800, 'rocket']],
    marks: [[0.2, 'C1'], [0.4, 'C2'], [0.6, 'C3'], [0.8, 'C4'], [1, 'C5']],
  },
};
export const MISSION_LIST = Object.values(MISSIONS);
export const getMission = (id) => MISSIONS[id] || MISSIONS.resgate;
