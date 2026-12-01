// Modo economia: 30 quadros por segundo, resolução menor e menos efeitos (esquenta menos, gasta menos bateria)
//  'auto' = liga sozinho quando a bateria está abaixo de 35% e fora da tomada (onde o navegador informa a bateria)
export type EcoMode = 'auto' | 'on' | 'off';
const KEY = 'eco';
let battLow = false;
export const getEco = (): EcoMode => { try { const v = localStorage.getItem(KEY); return v === 'on' || v === 'off' ? v : 'auto'; } catch { return 'auto'; } };
export const ecoActive = () => { const m = getEco(); return m === 'on' || (m === 'auto' && battLow); };
export const ecoBattLow = () => battLow;
export function setEco(m: EcoMode) { try { localStorage.setItem(KEY, m); } catch { /* */ } dispatchEvent(new Event('eco')); }
// acompanha a bateria (Chrome/Android; no iPhone o navegador não informa e o automático fica desligado)
try {
  (navigator as any).getBattery?.().then((b: any) => {
    const f = () => { const low = !b.charging && b.level < 0.35; if (low !== battLow) { battLow = low; dispatchEvent(new Event('eco')); } };
    f(); b.addEventListener('levelchange', f); b.addEventListener('chargingchange', f);
  }).catch(() => {});
} catch { /* */ }
