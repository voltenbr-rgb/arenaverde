// Ajuda de controles adaptada ao modo e ao aparelho (PC/teclado, celular/toque, gamepad).
const K = ({ children }: { children: React.ReactNode }) => <b className="text-amber-200">{children}</b>;
const Row = ({ a, b }: { a: React.ReactNode; b: React.ReactNode }) => <><span>{a}</span><span className="text-stone-400">{b}</span></>;

export default function ControlsHelp({ mode, touch }: { mode: string; touch: boolean }) {
  const two = mode === 'coop' || mode === 'versus';
  if (touch) {
    return (
      <div className="text-xs text-stone-300 bg-black/55 border border-lime-800/60 rounded-lg p-3 space-y-1">
        <div className="text-[10px] tracking-[0.3em] text-lime-400 font-black mb-1">📱 CONTROLES DE TOQUE</div>
        {two ? (
          <>
            <p>Gire o aparelho na <K>horizontal</K>. Cada jogador usa a sua metade da tela:</p>
            <p><K>Joystick</K> move o tanque · <K>💥 Canhão</K> · <K>🔫 Metralhadora</K> (segure) · <K>★ Especial</K> usa o melhor tático.</p>
            <p>A torre <K>mira sozinha</K> no alvo mais próximo.</p>
          </>
        ) : (
          <>
            <p><K>Joystick esquerdo</K>: o tanque vai para onde você apontar.</p>
            <p><K>Arraste no lado direito</K> para mirar · solte e a torre <K>mira sozinha</K>.</p>
            <p><K>💥 Canhão</K> · <K>🔫 Metralhadora</K> (segure) · <K>🚀💨🎯✴️🧨</K> táticos.</p>
          </>
        )}
      </div>
    );
  }
  const pad = (
    <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
      <div className="col-span-2 font-black text-[11px] text-sky-300">🎮 CONTROLE (PS4)</div>
      <Row a={<K>Analógico esq.</K>} b="mover" /><Row a={<K>Analógico dir.</K>} b="mirar (solto = mira sozinha)" />
      <Row a={<K>R1</K>} b="metralhadora" /><Row a={<K>R2</K>} b="canhão" />
      <Row a={<K>□</K>} b="foguetes" /><Row a={<K>△</K>} b="míssil" />
      <Row a={<K>○ / L2</K>} b="fumaça" /><Row a={<K>✕ / ↓</K>} b="mina" />
      <Row a={<K>L1</K>} b="morteiro" /><Row a={<K>OPTIONS</K>} b="pausa" />
    </div>
  );
  if (mode === 'coop' || mode === 'versus') {
    return (
      <div className="text-xs text-stone-300 bg-black/55 border border-lime-800/60 rounded-lg p-3">
        <div className="text-[10px] tracking-[0.3em] text-lime-400 font-black mb-2">{mode === 'coop' ? '🤝 COOPERATIVO · MESMA TELA' : '⚔️ VERSUS · TELA DIVIDIDA'}</div>
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 content-start">
            <div className="col-span-2 font-black text-[11px] text-amber-200">⌨️ TECLADO E MOUSE</div>
            <Row a={<K>WASD</K>} b="mover" /><Row a={<K>Mouse</K>} b="mirar" />
            <Row a={<K>Clique esq.</K>} b="metralhadora" /><Row a={<K>Clique dir.</K>} b="canhão" />
            <Row a={<K>Q E R F C</K>} b="táticos" /><Row a={<K>P / Esc</K>} b="pausa" />
          </div>
          {pad}
        </div>
        <p className="mt-2 text-stone-400">A torre só gira com o mouse ou o analógico direito; os <b className="text-red-300">cantos vermelhos</b> marcam o alvo travado dos teleguiados. Cada jogador usa o aparelho com que entrou.{mode === 'coop' ? ' Fiquem perto: a câmera mostra os dois.' : ' Cada um tem a sua metade da tela.'}</p>
      </div>
    );
  }
  return (
    <div className="text-xs text-stone-300 bg-black/55 border border-lime-800/60 rounded-lg p-3">
      <div className="text-[10px] tracking-[0.3em] text-lime-400 font-black mb-2">⌨️ CONTROLES {two ? '· 2 JOGADORES NO MESMO TECLADO' : '· PC'}</div>
      {two ? (
        <div className="grid sm:grid-cols-2 gap-3">
          <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
            <div className="col-span-2 font-black text-[11px]" style={{ color: '#ffd84a' }}>JOGADOR 1</div>
            <Row a={<K>W A S D</K>} b="mover" /><Row a={<K>Espaço</K>} b="canhão" /><Row a={<K>Shift esq.</K>} b="metralhadora" />
            <Row a={<K>Q / E</K>} b="girar torre" /><Row a={<K>1 2 3 4 5</K>} b="táticos" />
          </div>
          <div className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5">
            <div className="col-span-2 font-black text-[11px]" style={{ color: '#6fd3ff' }}>JOGADOR 2</div>
            <Row a={<K>Setas</K>} b="mover" /><Row a={<K>Enter</K>} b="canhão" /><Row a={<K>Shift dir.</K>} b="metralhadora" />
            <Row a={<K>, / .</K>} b="girar torre" /><Row a={<K>6 7 8 9 0</K>} b="táticos" />
          </div>
          <p className="sm:col-span-2 text-stone-400">A torre <K>mira sozinha</K> quando você não a gira. 🎮 Controles de videogame funcionam automaticamente (1º = J1, 2º = J2).</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
          <span><K>WASD / Setas</K> — mover</span><span><K>Mouse</K> — mirar torre</span>
          <span><K>Clique esq.</K> — metralhadora</span><span><K>Clique dir.</K> — canhão</span>
          <span><K>Q</K> foguetes · <K>E</K> fumaça</span><span><K>R</K> míssil · <K>F</K> mina · <K>C</K> morteiro</span>
          <span><K>P/Esc</K> pausa · <K>M</K> som</span><span>🎮 Controle também funciona</span>
          <span className="col-span-2 text-stone-400">A torre só gira quando você mexe o mouse. Os <b className="text-red-300">cantos vermelhos</b> marcam o alvo travado: <K>míssil</K>, <K>foguetes</K> e <K>morteiro</K> vão nele.</span>
        </div>
      )}
      {!two && <div className="mt-3 pt-2 border-t border-stone-700/70">{pad}</div>}
    </div>
  );
}
