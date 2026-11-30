# Arquitetura do motor

## Visão geral

    ┌──────────────┐  new Game(canvas, assets, kind)  ┌────────────────────────────┐
    │   App.tsx    │ ───────────────────────────────▶ │  Game  (engine.ts)         │
    │  (React UI)  │ ◀──── eventos (GameStateAPI) ─── │  update(dt) → render()     │
    └──────────────┘                                  │   ├─ RenderMethods (render.ts)
          ▲                                           │   ├─ TankRenderer (tank.ts)
          │ onMissionComplete / onPlayerDeath ...     │   ├─ Ground (ground.ts)
    ┌─────┴────────────┐   submit(payload)            │   └─ Sound (audio.ts)
    │ GameStateAPI.ts  │ ◀─────────────────────────── └────────────────────────────┘
    │ localStorage+REST│ ──▶ backend/worker (Cloudflare Workers + D1)
    └──────────────────┘

- O **React** cuida só das telas: menu, garagem, pausa, fim de jogo e os botões de som e pausa. Ele cria o `Game` dentro de um `useEffect` e o destrói ao trocar de tanque ou sair.
- O **motor** não conhece o React. Ele se comunica emitindo eventos pelo `GameStateAPI`.
- O **GameStateAPI** é o único ponto que sabe de persistência. Para trocar o backend, basta mexer nele.

## Ciclo de vida

1. `loadAssets()` (assets.ts) baixa e processa a arte. Isso inclui recortar o fundo magenta (chroma key), separar as folhas de sprites, escalar e gerar sombras e silhuetas. A tela inicial fica bloqueada até terminar.
2. `Sound.init()` é chamado no clique de "INICIAR". Os navegadores exigem um gesto do usuário para liberar o áudio.
3. `new Game(canvas, assets, kind)` registra a entrada, chama `reset()` (gera o mundo) e inicia o loop com `requestAnimationFrame`.
4. Loop: `dt = min(0.05, Δt)`. Se não estiver pausado nem terminado, chama `update(dt)`. Depois, sempre, `render()`.
5. `finish(result)` monta o `MatchPayload`, chama `GameStateAPI.submit()` e emite `onMissionComplete` ou `onPlayerDeath`.
6. `destroy()` cancela o loop e remove os listeners.

## Sistemas de coordenadas

| Espaço | Descrição |
|---|---|
| **Mundo** | Plano de 3200×3200 (`W` em engine.ts). Toda a lógica (posições, colisões, alcance) usa estas unidades. |
| **Tela (isométrica)** | `iso(x, y, z)` → `(x − y, (x + y)/2 − z)`, menos a câmera, mais o centro da tela. `unIso()` faz o inverso e é usado na mira do mouse. |
| **Modelo do tanque** | Unidades locais do casco e da torre (+x é a frente). O `TankRenderer` usa uma **câmera rígida inclinada** (`TILT`, `TSCALE`, `ZS` em tank.ts) para o tanque não deformar ao girar. `worldLenFor(ângulo, comprimento)` converte comprimentos do modelo para o mundo (ex.: ponta do canhão). `mountPoints(kind)` dá os pontos de saída dos disparos. |

Ordem de profundidade: os objetos do mundo são ordenados por `x + y` antes de desenhar (algoritmo do pintor).

## engine.ts — classe `Game`

| Método | Responsabilidade |
|---|---|
| `bind / unbind` | Teclado, mouse, botão direito e redimensionamento da janela. A resolução fica limitada a 1,5x por desempenho. |
| `reset()` | Gera a missão: tanque no sudeste, 3 ninhos, 5 aliados, extração no noroeste, árvores fora da estrada, objetos ao longo dela, coletáveis e a grade espacial das árvores. |
| `update(dt)` | Ordem: física do tanque e colisão → árvores em queda → câmera → mira da torre → canhão e metralhadora → projéteis (balas, granadas, mísseis, morteiros, minas, fumaça, cuspe) → equipamento visível → coletáveis → salva de foguetes → ondas e ninhos → aliados → zumbis → separação entre zumbis → partículas → objetivos. |
| `explode(x, y, R, dmg)` | Dano em área com queda linear, empurrão nos zumbis, ninhos, objetos destrutíveis e reação em cadeia de barris. Derruba árvores, grava a cratera no chão e toca o som. |
| `fellTree(p, ângulo)` | Inicia a queda da árvore. Ela cai (`TREE_FALL`), fica no chão (`TREE_LIE`), some aos poucos (`TREE_FADE`), sai da lista e deixa um toco no chão. |
| `treesNear(x, y, r, fn)` | Consulta na grade espacial (células de 200). Usada por tiros, explosões e esteiras. |
| `useTactical(code)` | Q/E/R/F/C. Consome carga, aplica a recarga e dispara a partir do ponto de montagem (`mountPos`). |
| `damageTank(d)` | Escudo absorve 70% → blindagem. O multiplicador `stats.armor` vem do tanque escolhido. |
| `finish(res)` | Encerra a partida e chama o GameStateAPI. |

**Física do tanque** (atributos de `TANKS[kind]`): a velocidade se aproxima do alvo com inércia (`accel`). A curva depende da velocidade (`turn`), e na ré a direção inverte. A torre gira com velocidade limitada (`traverse`). Colisão: objetos empurram o tanque; objetos frágeis (sacos de areia, barris, caixotes) são esmagados.

**Estado principal:** `tank`, `tac` (cargas e recargas), `zombies`, `allies`, `nests`, `props`, `pickups`, `bullets`, `shells`, `missiles`, `rockets`, `mortars`, `grenades`, `mines`, `smokes`, `enemyShots`, `parts` (até 900 partículas).

## render.ts — pipeline de desenho

`render()` desenha nesta ordem, com tremor de tela aplicado:

1. **Chão:** blocos de 512 px pré-renderizados (`Ground`). No máximo 4 novos blocos por quadro.
2. **Efeitos no chão:** pedras (um sprite em cache), feixe de extração, base das nuvens de fumaça, minas, marcadores de morteiro.
3. **Mundo** (ordenado por profundidade): árvores (em pé ou caindo em pseudo-3D), objetos, coletáveis, ninhos, zumbis, aliados e o tanque.
4. Projéteis → partículas (algumas com brilho aditivo) → mira.
5. Pós-processamento: vinheta em cache e pulso vermelho com pouca vida.
6. **HUD:** painel da missão, barra de progresso, barra tática (Q/E/R/F/C), minimapa, seta do objetivo e avisos.

## tank.ts — `TankRenderer`

- **Modelo:** partes extrudadas (`extrude`) com textura pintada no topo (`plate`) e laterais sombreadas por luz direcional. Elas são desenhadas camada a camada no eixo z, de baixo para cima.
- **Esteiras:** a caixa da esteira mais a face lateral **vertical** (`trackFace`), com rodas, roda motriz, roda tensora e sapatas animadas pela fase `tread`.
- **Cache:** o casco e a torre ficam em LRUs separados.
  - **Casco:** chave = 128 direções × fase de cada esteira.
  - **Torre:** chave = 128 direções × recuo × máscara de equipamentos (`EQ`).
  - Contorno de tinta e sombra também ficam no cache. Por quadro sobram só 2 desenhos de imagem, mais antenas e comandante.
- **Especificações:** Merkava e Abrams são artesanais (`buildSpec`). Os outros saem do `genericSpec(def)` a partir de `tankdefs.ts`:
  - **Torre:** cunha, caixa, domo ou Armata.
  - **Camuflagem:** OTAN, estilhaço, digital ou lisa.
  - **Extras:** blindagem reativa, tambores, snorkel e metralhadora remota.
- **Equipamentos** (`equipmentParts`): foguetes, míssil, fumaça e morteiro, com face frontal vertical (`vface`) mostrando bocas e ogivas.

## ground.ts — terreno

- `ROAD`: spline Catmull-Rom pelos pontos `ROAD_WP`, do sudeste ao noroeste. `roadDist()` serve para afastar árvores da estrada.
- `Ground.bake(i, j)`: grama, variação de tom, terra (máscara com bordas suaves), sulcos, clareiras queimadas dos ninhos e heliponto de extração.
- Marcas permanentes gravadas nos blocos (custo zero por quadro): `crater`, `blood`, `track` (rastros das esteiras) e `stump` (tocos).

## audio.ts — `Sound`

Singleton Web Audio, inicializado com `Sound.init()`. Tudo é sintetizado a partir de ruído branco e marrom com filtros e osciladores.

- Contínuos: motor (`engineUpdate(velocidade, giro)`, cerca de 10 atualizações por segundo) e vento.
- Pontuais: `cannon`, `mg`, `explosion(tamanho, volume)`, `missile`, `rocket`, `mortar`, `smoke`, `mine`, `treeCrack`, `treeThud`, `hit`, `splat`, `groan`, `pickup`, `victory`, `defeat` etc.
- `throttle(chave, ms)` evita empilhar o mesmo som. O volume cai com a distância até o tanque.

## Desempenho (resumo)

| Técnica | Onde | Ganho medido* |
|---|---|---|
| **Chão em camada com margem**: só é reprojetado quando a câmera sai da margem ou o terreno recebe marcas novas (no máximo cerca de 4 vezes por segundo); nos outros quadros é uma cópia simples da camada | render.ts `drawGround` / `paintGround` | 58 → 1,8 ms |
| **Sprites prontos na escala da tela**: árvore e objeto com sombra embutida viram uma única cópia de pixels; zumbis e soldados usam imagens pré-escaladas | render.ts `bakeSprite` / `scaledSprite` | mundo 106 → 13 ms |
| **Grade espacial**: o desenho só percorre as células de 256 unidades visíveis na tela | engine.ts `sgrid`, `visibleCells` | 190 de 695 objetos por quadro |
| **HUD em cache**: o painel e a barra tática só são redesenhados quando um valor exibido muda; painéis e fundo do minimapa ficam guardados como imagem | render.ts `hudCache`, `panel` | 12,5 → 2,3 ms |
| **Menos árvores**: 170 no mapa e cerca de 430 decorativas fora dele (antes 330 e 1.900) | engine.ts `reset` | — |
| **Arquivos menores**: texturas de 768 px e folhas de sprites pela metade da resolução | src/assets | 3,5 MB → 0,9 MB |
| Cache de casco e torre por direção, árvores derrubadas removidas, partículas limitadas por nível de qualidade e qualidade adaptativa | tank.ts / engine.ts | — |
| Prévias 3D da landing e da garagem pausam quando estão fora da tela | TankPreview.tsx | — |

\* Medido sem navegador, com renderização na CPU (node-canvas), num quadro de combate a 1280×720. No total, o desenho ficou cerca de 4,4 vezes mais rápido (200 → 45 ms). No navegador, com GPU, os tempos absolutos são bem menores, mas as proporções se mantêm.

## Multijogador

### Jogadores e modos
`Game` recebe `{ mode, kinds, role, net, seed, touch }`. Cada item de `players[]` tem tanque (`t`), táticos (`tac`), câmera (`cam`), ponto de mira (`aimW`), controle (`ctrl`) e gamepad (`pad`). Antes de atualizar ou desenhar cada jogador, `setCur(p)` aponta os atalhos `this.tank`, `this.tac`, `this.stats` etc. para ele. Assim, o código das armas e do HUD continua o mesmo.

| Modo | Jogadores locais | Telas | Regras |
|---|---|---|---|
| `solo` | 1 (`kbm` ou `touch`) | 1 | derrota se o tanque cair |
| `coop` | 2 (`kb1`/`kb2` ou `touchL`/`touchR`) | divididas | se um tanque cair, volta em 8 s ao lado do parceiro; derrota se os dois caírem juntos |
| `versus` | 2 | divididas | os projéteis têm dono (`o`) e ferem só o rival; volta em 3 s; vence quem fizer 5 abates |
| `online` | 1 por máquina | 1 | cooperativo; o anfitrião é quem simula |

### Entrada (`input.ts`)
`Input.cmd(ctrl, pad, remote)` devolve sempre o mesmo formato de comando, qualquer que seja o aparelho. `Game.applyCmd()` converte esse comando em acelerador, curva e ponto de mira:

- **Modo direção** (analógico ou joystick): o tanque vira e anda para onde o stick aponta na tela.
- **Mira:**
  - `screen`: mouse.
  - `dir`: analógico.
  - `rot`: teclas que giram a torre.
  - `auto`: alvo mais próximo, seja zumbi, ninho ou tanque rival.

### Rede (`net.ts`)
- **Conexão:** PeerJS usa o servidor público gratuito só para o "aperto de mão". Depois, a conexão WebRTC é direta entre os navegadores.
- **Anfitrião:** simula o jogo e, 15 vezes por segundo, envia `{ type: 's', s: snapshot(), e: eventos }`, com cerca de 0,5 KB por envio.
- **Convidado:** envia `{ type: 'in', c: comando }` cerca de 30 vezes por segundo, com o ponto de mira já em coordenadas do mundo.
- **`applySnap`:** substitui o estado no convidado. Tanques, zumbis e aliados são interpolados para não "pular".
- **Eventos (`applyEv`):** reproduzem no convidado os efeitos que o estado sozinho não mostra:
  - explosões, tiros e impactos no tanque;
  - queda de árvores e objetos destruídos;
  - morte de zumbis e coleta de itens;
  - avisos na tela e fim de partida.
- **Mundo igual nas duas máquinas:** os dois usam a mesma `seed` (gerador `mulberry32`). Objetos e árvores têm `id` estável.
- **Para trocar por servidor próprio** (ex.: Cloudflare Durable Objects): mantenha a interface `send / on('message' | 'open' | 'close') / close`.

### Qualidade adaptativa
`perf()` mede a média do tempo de quadro. Acima de cerca de 23 ms, baixa um nível: resolução 1,5 → 1,15 → 0,85x e partículas 900 → 550 → 300. Abaixo de 14 ms, sobe de novo. Toque e tela dividida começam no nível médio.
