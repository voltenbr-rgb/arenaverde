import { useEffect, useState } from 'react';
import { canInstall, isIOS, isStandalone, onInstallChange, promptInstall } from '../utils/pwa';

// "Instalar o jogo": vira um app com ícone na tela inicial (abre em tela cheia, sem a barra do navegador)
export default function InstallButton() {
  const [, force] = useState(0); const [tip, setTip] = useState(false);
  useEffect(() => onInstallChange(() => force((k) => k + 1)), []);
  if (isStandalone()) return null;
  const ios = isIOS();
  if (!canInstall() && !ios) return null;
  return (
    <div className="mt-3 max-w-3xl">
      <button onClick={() => (canInstall() ? promptInstall() : setTip((v) => !v))}
        className="w-full text-left rounded-xl border-2 border-amber-300/80 p-3 bg-amber-950/60 hover:bg-amber-900/70 flex items-center gap-3">
        <img src="/icons/icon-192.png" alt="" className="w-11 h-11 rounded-xl" />
        <span><span className="block font-black text-amber-200 tracking-wide">📲 INSTALAR O JOGO</span><span className="block text-xs text-stone-400">Ícone na tela inicial, abre em tela cheia e funciona sem internet no modo solo</span></span>
      </button>
      {tip && <div className="mt-2 text-sm text-stone-200 bg-black/80 border border-stone-600 rounded-lg p-3">No iPhone: toque em <b>Compartilhar</b> (o quadrado com a seta, embaixo no Safari) e depois em <b>Adicionar à Tela de Início</b>.</div>}
    </div>
  );
}
