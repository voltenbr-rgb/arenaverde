// Distância da câmera no celular/tablet: 'longe' (padrão), 'media' ou 'perto' (como era antes).
// O jogo passa a "enxergar" a tela como se ela tivesse pelo menos N pixels de altura.
export type CamMode = 'longe' | 'media' | 'perto';
const KEY = 'cam';
const TARGET = { longe: 600, media: 500, perto: 0 };
export const getCam = (): CamMode => { try { const v = localStorage.getItem(KEY); return v === 'media' || v === 'perto' ? v : 'longe'; } catch { return 'longe'; } };
export function setCam(m: CamMode) { try { localStorage.setItem(KEY, m); } catch { /* */ } dispatchEvent(new Event('camzoom')); }
export function camZoom(touch: boolean) {
  if (!touch) return 1;
  const t = TARGET[getCam()]; if (!t) return 1;
  const short = Math.min(innerWidth, innerHeight);
  return Math.max(0.55, Math.min(1, short / t));
}
