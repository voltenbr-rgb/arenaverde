// PWA: registra o service worker e guarda o pedido de instalação do navegador (botão "Instalar o jogo")
let deferred: any = null;
const subs = new Set<() => void>();
const ping = () => subs.forEach((f) => f());
export const isStandalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || (navigator as any).standalone === true;
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const canInstall = () => !!deferred;
export const onInstallChange = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export async function promptInstall() { if (!deferred) return false; deferred.prompt(); const r = await deferred.userChoice.catch(() => null); deferred = null; ping(); return r?.outcome === 'accepted'; }

export function setupPwa() {
  addEventListener('beforeinstallprompt', (e: any) => { e.preventDefault(); deferred = e; ping(); });
  addEventListener('appinstalled', () => { deferred = null; ping(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
}
