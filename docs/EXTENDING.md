# Guia de extensão — criando um novo jogo a partir desta base

Receitas para os casos mais comuns. Cada uma indica os arquivos e os pontos exatos a alterar.

---

## 1. Adicionar um tanque (sem desenhar código)

Edite **`src/game/tankdefs.ts`** e acrescente um item em `TANK_LIST`. Ele aparece sozinho na garagem, nas miniaturas, no jogo e no resumo da partida.

    {
      id: 'm60', name: 'M60 PATTON', origin: 'EUA',
      // ---- atributos de jogo ----
      speed: 160,        // velocidade máxima à frente (unidades/s)
      reverse: 70,       // velocidade máxima em ré
      accel: 1.6,        // resposta do acelerador (1,75 é a referência)
      turn: 0.95,        // multiplicador de curva do casco
      traverse: 1.1,     // giro da torre (rad/s)
      armor: 1.05,       // multiplicador do dano recebido (menor = mais resistente)
      desc: 'Texto da garagem.',
      stats: { blindagem: .7, velocidade: .55, agilidade: .55, torre: .5 }, // barras de 0 a 1
      // ---- visual (construtor paramétrico) ----
      gen: {
        pal: { light: '#6f7552', mid: '#575d3e', shade: '#3a3f29', base: [100,106,72], dark: [82,88,60],
               camoType: 'solid' /* 'nato' | 'splinter' | 'digital' | 'solid' */, camo: [],
               mark: 'A-31', markCol: 'rgba(240,240,225,.85)', cross: false },
        hull:   { L: 64, F: 66, W: 24, glacis: 18, taper: 8, z: [6, 22], era: false },
        track:  { y: 28, wheels: 6, skirt: 'rubber' /* ou 'panels' */ },
        turret: { type: 'round' /* 'wedge' | 'box' | 'round' | 'armata' */, off: -4, z: [22, 36],
                  F: 32, R: 28, W: 23, s1: 0.78, era: null /* 'front' | 'bricks' | 'brow' */,
                  bustle: { len: 16, top: 33 }, point: 0.15, chamfer: 0.7 },
        barrel: { x0: 34, len: 62, r: 3.3, evac: [0.5, 8, 4.2], rings: [0.3], col: [92,98,66], muzzle: 'plain' },
        ex: { cupola: [-10, -11], hatch2: [-8, 11], sights: [[4,-16,12,-10,6]], smoke: 'block' /* ou 'tubes' */,
              mg: true, drums: false, snorkel: false, rws: null },
      },
    },

Dicas:

- A **ponta do canhão** (`muzzle`) é calculada sozinha a partir de `turret.off + barrel.x0 + barrel.len`.
- Para conferir o visual, abra a garagem: a prévia usa exatamente o mesmo renderizador do jogo.
- Para um tanque **artesanal** (desenho próprio, como o Merkava e o Abrams), crie as funções de pintura e um bloco em `buildSpec()` dentro de `tank.ts`. Siga o modelo do Abrams (`paintHullA`, `paintTurretA` e o objeto `S`).

---

## 2. Adicionar ou alterar uma arma tática

Exemplo: tecla **[G] Ataque aéreo**.

1. **Estado** — em `engine.ts → reset()`, inclua no objeto `this.tac`:
   `KeyG: { name: 'AÉREO', n: 2, cd: 0, max: 20 }`
2. **Tecla** — em `bind()`, acrescente `'KeyG'` à lista de `useTactical`.
3. **Efeito** — em `useTactical(code)`, adicione `if (code === 'KeyG') { ... }`. Use `this.explode(x, y, raio, dano)` para o impacto e `this.mountPos(lx, ly)` para a origem.
4. **HUD** — em `render.ts`, acrescente a tecla em `INIT` (cargas máximas), na lista `keys` da barra tática e um desenho em `icon()`.
5. **Som** — crie um método em `audio.ts` com `burst()` e `tone()` e chame-o no passo 3.
6. **Visual no tanque (opcional)** — em `tank.ts`, crie `minhaArmaParts(T, S)`, registre um bit novo em `EQ` (ex.: 16), chame-o em `equipmentParts()` e acenda o bit em `t.eq` no `update()`.

Valores atuais das armas:

| Arma | Onde | Valores |
|---|---|---|
| Canhão | `update()` | recarga de 2,5 s, explosão com raio 120 e dano 120 |
| Metralhadora | `update()` | 20 s de disparo, 10 s de recarga, 1 tiro a cada 0,09 s, dano 9 |
| Fumaça / míssil / mina / morteiro / foguetes | `this.tac` + `useTactical()` | cargas e recargas no objeto `tac` |

---

## 3. Adicionar um inimigo

Em `engine.ts → spawnZombie()`:

- Inclua o tipo na sorteio e na tabela `st` (`[vida, velocidade, raio]`).
- O índice do sprite (`v`) aponta para `A.zombies[v]`. Para arte nova, acrescente uma imagem na folha de sprites (fundo magenta, figuras numa linha) e ajuste a quantidade em `slice(keyOut(zi), N)` e as alturas em `assets.ts`.
- O comportamento fica no laço `// zumbis` do `update()`: alcance, ataque e projéteis (veja o `spitter`, que usa `enemyShots`).
- A pontuação por abate fica no mesmo laço: `{ walker: 50, runner: 70, brute: 200, spitter: 90 }`.

---

## 4. Adicionar um coletável

1. Em `reset()`, inclua `[x, y, 'meuTipo']` na lista de coletáveis.
2. No bloco `// coletáveis` do `update()`, trate `pk.type === 'meuTipo'` (efeito e `this.toast`).
3. Em `render.ts → drawPickup()`, defina a cor, o ícone e o rótulo. No minimapa, a cor do losango.

---

## 5. Criar uma nova fase ou missão

A fase atual está definida em três lugares:

| O quê | Onde |
|---|---|
| Traçado da estrada | `ground.ts → ROAD_WP` (pontos do mundo; a estrada é uma spline) |
| Posições de início, ninhos, aliados, extração e coletáveis | `engine.ts → reset()` |
| Regras de objetivo e vitória | final do `update()` (`nestsLeft`, `freed`, extração) |

Caminho recomendado para várias fases: crie `src/game/levels.ts` exportando objetos do tipo:

    { id: 'fase2', name: 'Operação Tempestade', road: [[...]], start: {x,y,a},
      nests: [[x,y],...], allies: {x,y,n}, extract: {x,y}, pickups: [[x,y,'rocket'],...],
      waves: { first: 9, every: 20, base: 4 }, objectives: ['nests','rescue','extract'] }

Depois passe a fase para `new Game(canvas, assets, kind, level)` e leia os dados em `reset()` e no `Ground.setup()`. Hoje `ROAD` é uma constante do módulo; torne-a um parâmetro do `Ground` para trocar a estrada por fase. No `GameStateAPI.buildPayload`, envie `mission: level.name`.

---

## 6. Trocar ou acrescentar arte

- As folhas de sprites ficam em `src/assets/*.jpg`: **fundo magenta puro (#FF00FF)** e figuras numa única linha, bem espaçadas. `keyOut()` remove o fundo e `slice(c, N)` separa as N figuras.
- As alturas de exibição estão em `loadAssets()`, por exemplo `sprite(c, 56)`. Os sprites são guardados com resolução 2x para ficarem nítidos.
- Terreno: `ground_grass.jpg` e `ground_dirt.jpg` precisam ser texturas que se repetem sem emenda.

---

## 7. Ajustar a dificuldade e o ritmo

| Parâmetro | Onde |
|---|---|
| Intervalo e tamanho das ondas | `update()`: `waveT = max(10, 20 − onda × 0,45)`, quantidade `min(14, 4 + onda)` |
| Geração dos ninhos | `update()`: um zumbi a cada 3,8 s quando o tanque está a menos de 950 |
| Limite de zumbis | 90 (ninhos) |
| Regeneração do escudo | `update()`: 3 por segundo |
| Árvores | `ground.ts`: `TREE_FALL`, `TREE_LIE`, `TREE_FADE`; resistência a tiros em `reset()` (`thp`) |

---

## 8. Ideias de evolução já preparadas

- **Ranking na tela de fim de jogo:** `await GameStateAPI.fetchLeaderboard({ mission })`.
- **Nome do jogador:** `GameStateAPI.setPlayerName(nome)`, por exemplo com um campo na tela inicial.
- **Desbloqueio de tanques por vitória:** use `GameStateAPI.localHistory()` ou estatísticas do servidor (`/api/players/:id/stats`).
- **Controles de toque:** mapeie os botões para `game.keys[...]` e `game.mouse`. O motor já lê esses objetos a cada quadro.
