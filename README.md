# 🪖 Operação Resgate — Tank Tactical 2D

Jogo de ação tática 2D com perspectiva isométrica, feito em **HTML5 Canvas** com motor próprio em JavaScript/TypeScript. A interface (menus e garagem) é feita em React com Tailwind.

O projeto foi pensado para ser hospedado de forma estática no **Cloudflare Pages** a partir de um repositório no **GitHub**. A pasta `backend/` traz uma API opcional pronta para **Cloudflare Workers + D1**, com alternativa em **Supabase**.

> Base para novos jogos: o motor, o renderizador de tanques, o áudio e a camada de dados são módulos independentes. Veja **[docs/EXTENDING.md](docs/EXTENDING.md)**.

---

## ✨ Recursos

| Área | O que tem |
|---|---|
| **Modos de jogo** | **Solo** (campanha) · **Cooperativo** local em tela dividida · **Versus** em tela dividida (primeiro a 5 abates) · **Online cooperativo** pelo link, conexão direta entre navegadores (WebRTC), sem servidor próprio |
| **Controles por aparelho** | PC: teclado + mouse; 2 jogadores no mesmo teclado (WASD/1-5 e setas/6-0) com mira automática · Celular/tablet: joystick flutuante, arrastar para mirar, botões grandes, vibração · Gamepads detectados automaticamente |
| **Otimização** | Qualidade adaptativa (resolução e partículas ajustam ao FPS do aparelho), cache de tanques, terreno em blocos, colisões por grade espacial |
| **Garagem** | 10 tanques com nomes inventados, inspirados em modelos reais: Merkan Mk.IV, M1 Abraxas, Leopax 2, Challon II, Leclair, K-2 Pantera, T-9X Prorva, T-7X Bravo, T-14 Armada e Tipo 9A Dragão |
| **Renderização do tanque** | 3D procedural em camadas, com câmera rígida (proporção constante em qualquer direção). Esteiras com rodas verticais animadas. Torre independente. Cache por direção, em que o tanque inteiro custa cerca de 0,4 ms por quadro. |
| **Armas** | Canhão com explosão em área e recarga de 2,5 s. Metralhadora com 20 s de disparo e 10 s de recarga. Fumaça [E], míssil guiado [R], mina [F], morteiro [C] e foguetes [Q] coletáveis. |
| **Equipamento visível** | Casulo de foguetes, lançador de mísseis, lançadores de fumaça e morteiro aparecem montados na torre enquanto houver munição. |
| **Mundo** | Mapa de 3200×3200 com terreno pré-renderizado em blocos. Estrada, crateras, rastros e sangue ficam gravados no chão. Árvores derrubáveis com queda em pseudo-3D, que depois somem deixando um toco. |
| **Inimigos e aliados** | 4 tipos de zumbi (comum, corredor, brutamonte e cuspidor). Ninhos que geram zumbis. 5 soldados aliados que acompanham o tanque e atiram. |
| **Missões** | 10 missões, escolhidas na garagem (veja a seção *Campanha*). |
| **Áudio** | Sons gravados em `public/sfx/` (canhão, metralhadora, morteiro, míssil, foguetes, motor, esteira e arrancada). Motor e esteira tocam em loop e acompanham a velocidade. O restante (explosões, árvores, ambiente) e qualquer arquivo que falte são sintetizados com Web Audio. Para trocar um som, substitua o MP3 com o mesmo nome. |
| **HUD** | Blindagem e escudo, metralhadora, canhão, progresso da fase, barra tática com recargas, minimapa, seta para o objetivo e avisos na tela. |
| **Dados** | `GameStateAPI` com eventos e um resumo da partida em JSON. Funciona offline (localStorage) e passa a enviar ao servidor quando `VITE_API_URL` estiver definida. |

## 🌐 Landing page

O link principal abre a **página de apresentação**. Ela tem estas seções:

- topo com uma cena de ação real do jogo;
- números do jogo;
- galeria de gameplay com visualização ampliada;
- os 4 modos, cada um com botão que já abre o modo escolhido;
- garagem interativa com os 10 tanques, usando o mesmo renderizador 3D do jogo;
- arsenal e mundo destrutível;
- celular e PC;
- online em 3 passos;
- perguntas frequentes e chamada final.

O botão **JOGAR** leva ao menu do jogo no mesmo endereço (`#jogar`). Links de convite (`?sala=CÓDIGO`) pulam a landing e vão direto para a sala.

As capturas em `src/assets/landing/` foram renderizadas pelo próprio motor, sem navegador (node-canvas). Para atualizá-las depois de mudar o visual, rode de novo uma cena do motor e salve em JPEG com 1280 px de largura.

## 🎮 Controles

**Online:** no menu, escolha **ONLINE** → **CRIAR SALA** e envie o link (copiar, compartilhar ou WhatsApp). Quem abre o link (`?sala=CÓDIGO`) escolhe o tanque e entra direto, no PC ou no celular.

**2 jogadores no mesmo PC:** J1 `WASD` · `Espaço` canhão · `Shift esq.` metralhadora · `Q/E` girar torre · `1–5` táticos. J2 `Setas` · `Enter` canhão · `Shift dir.` metralhadora · `, .` girar torre · `6–0` táticos. A torre mira sozinha quando não é girada.

**Celular:** joystick à esquerda (o tanque vai para onde você aponta), arraste à direita para mirar (solte = mira automática), botões 💥 canhão, 🔫 metralhadora e táticos. Em 2 jogadores no mesmo aparelho, cada um usa uma metade (joystick + 💥 + 🔫 + ★ especial).

**Solo no PC:**

| Tecla | Ação |
|---|---|
| `W A S D` / setas | Acelerar, ré e girar o casco |
| Mouse | Mirar a torre |
| Botão esquerdo (segurar) | Metralhadora pesada |
| Botão direito | Canhão principal |
| `Q` | Salva de 6 foguetes (precisa achar o lança-foguetes no mapa) |
| `E` / `R` / `F` / `C` | Fumaça / míssil / mina / morteiro |
| `P` ou `Esc` | Pausa |
| `M` | Liga e desliga o som |

## 🚀 Começando

Requisitos: Node.js 20 ou superior.

    npm install
    npm run dev        # servidor local com recarga automática
    npm run build      # gera dist/index.html (arquivo único, com a arte embutida)
    npm run preview    # serve a pasta dist/ localmente

Para conectar a API, copie `.env.example` para `.env` e defina `VITE_API_URL`. Sem essa variável o jogo funciona offline.

## ☁️ Deploy (GitHub + Cloudflare Pages)

1. Suba o repositório para o GitHub.
2. No Cloudflare, vá em **Workers & Pages → Create → Pages → Connect to Git** e escolha o repositório.
3. Configure o build:
   - **Framework preset:** None (ou Vite)
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
   - **Variável de ambiente (opcional):** `VITE_API_URL`, com a URL do seu Worker
4. Cada `git push` na branch `main` publica uma nova versão.

Detalhes, domínio próprio e o workflow alternativo pelo GitHub Actions estão em **[docs/DEPLOY.md](docs/DEPLOY.md)**. A API (Worker + D1) está documentada em **[docs/BACKEND.md](docs/BACKEND.md)**.

## 🗂️ Estrutura

    .
    ├── index.html                  # página única (título e metadados)
    ├── public/_headers             # cabeçalhos de segurança e cache do Cloudflare Pages
    ├── .env.example                # VITE_API_URL
    ├── src/
    │   ├── main.tsx                # ponto de entrada React
    │   ├── App.tsx                 # telas: menu/garagem, pausa, fim de jogo, botões de som e pausa
    │   ├── index.css               # Tailwind
    │   ├── vite-env.d.ts           # tipos das variáveis VITE_*
    │   ├── landing/
    │   │   └── Landing.tsx         # página de apresentação (hero, galeria, modos, garagem 3D, arsenal, FAQ)
    │   ├── components/
    │   │   ├── TankPreview.tsx     # prévia animada ou miniatura do tanque (usa o renderizador do jogo)
    │   │   ├── Garage.tsx          # garagem (abas J1/J2 nos modos de 2 jogadores)
    │   │   ├── OnlineLobby.tsx     # criar/entrar em sala, link de convite
    │   │   ├── TouchControls.tsx   # joysticks e botões de toque (1 ou 2 jogadores)
    │   │   └── ControlsHelp.tsx    # ajuda de controles por modo e aparelho
    │   ├── assets/                 # arte 2D (terreno, árvores, objetos, zumbis, soldados, tela inicial)
    │   │   └── landing/            # capturas REAIS do jogo usadas na landing page
    │   └── game/                   # ===== MOTOR (independente do React) =====
    │       ├── engine.ts           # classe Game: jogadores, modos, loop, física, IA, armas, missão, rede
    │       ├── input.ts            # entrada unificada: teclado/mouse, 2 layouts, gamepad, toque, rede
    │       ├── net.ts              # P2P WebRTC (PeerJS): salas, link de convite, envio de mensagens
    │       ├── render.ts           # pipeline de desenho, mundo e HUD (anexado ao Game.prototype)
    │       ├── tank.ts             # TankRenderer: câmera rígida, camadas 3D, cache, esteiras, equipamentos
    │       ├── tankdefs.ts         # catálogo dos 10 tanques (atributos e parâmetros visuais)
    │       ├── ground.ts           # estrada, terreno em blocos, marcas permanentes no chão
    │       ├── assets.ts           # carregamento, recorte do fundo magenta, fatiamento e escala dos sprites
    │       ├── audio.ts            # Sound: efeitos e motor sintetizados (Web Audio)
    │       └── GameStateAPI.ts     # eventos e persistência (localStorage + REST)
    ├── backend/
    │   ├── worker/                 # Cloudflare Worker + D1 (API REST de partidas e ranking)
    │   └── supabase/schema.sql     # alternativa em PostgreSQL com segurança por linha (RLS)
    ├── docs/
    │   ├── ARCHITECTURE.md         # como o motor funciona por dentro
    │   ├── EXTENDING.md            # receitas: novo tanque, arma, inimigo, coletável, fase
    │   ├── BACKEND.md              # contrato de dados, eventos, API
    │   └── DEPLOY.md               # GitHub, Cloudflare Pages, domínio, Actions
    └── .github/workflows/deploy.yml.example   # deploy alternativo via GitHub Actions

## 🧱 Stack

- **Motor:** Canvas 2D puro, sem bibliotecas de jogo. Os arquivos em `src/game/` não importam React.
- **Interface:** React 19, Tailwind 4 e Vite 7. O plugin `vite-plugin-singlefile` gera um único `index.html`.
- **Backend opcional:** Cloudflare Workers + D1 (SQLite) ou Supabase (PostgreSQL).

## 📄 Licença e arte

O código pode ser usado como base para seus jogos. A arte em `src/assets/` foi gerada por IA para este projeto. Os tanques e efeitos são desenhados por código.


## Campanha — treinamento + 10 missões

**Treinamento (missão 00):** 7 passos guiados (andar, metralhadora, canhão, pegar e disparar foguetes, equipamentos, horda final). As dicas mudam para celular, teclado/mouse ou controle. Pode ser pulado a qualquer momento ("PULAR TREINAMENTO ⏭"); ao terminar, um botão leva direto à missão 1. O tanque não é destruído no treino.

**Estrelas:** ★ vencer · ★ terminar com blindagem acima de 50% · ★ critério da missão (tempo, esquadrão inteiro vivo, comboio completo ou posto de rádio inteiro). O melhor resultado fica salvo e aparece nos cartões da garagem.

**Música:** gerada pelo próprio jogo (sem arquivos para baixar), mais lenta e sombria nas missões noturnas; liga/desliga no menu de pausa.

**Rádio da Central:** 24 falas com legenda (início de cada missão, casa destruída, horda, blindagem crítica, comboio, vitória). Hoje usa a voz em português do próprio aparelho; arquivos gravados (ElevenLabs) entram sozinhos ao colocá-los em `public/voz/` — veja `docs/ROTEIRO_VOZES.md`. Liga/desliga na pausa.

**Zumbis animados:** 8 quadros de caminhada por tipo (gerados a partir do desenho original), bote no ataque, queda ao morrer e surgindo da terra perto das casas. Gemidos e rosnados diferentes para cada tipo; grilos/coruja à noite e vento no deserto.

**Abertura em vídeo:** `public/video/abertura.mp4` (HD) e `abertura_480.mp4` (celular), gravados com o próprio jogo. Toca na primeira vez que a pessoa entra (com PULAR), fica na página inicial e no menu.

**Cooperativo na mesma tela:** cada jogador entra com o seu aparelho — J1 aperta ENTER (teclado e mouse) ou ✕ no controle, escolhe o tanque e confirma; depois o J2 aperta ✕ em outro controle (ou ENTER, se o J1 estiver no controle). Os dois jogam na tela inteira, com a câmera entre eles; um tanque não consegue sair da tela do outro. A tela dividida ficou só para o versus.

**Controle (PS4):** R1 metralhadora · R2 canhão · □ foguetes · △ míssil · ○/L2 fumaça · ✕/↓ mina · L1 morteiro · OPTIONS pausa · analógico esquerdo anda · analógico direito mira.

**Volume:** o botão 🔊 abre o painel com volumes separados de efeitos, música e vozes do rádio (também na pausa); fica salvo no aparelho.

**Pausa automática:** ao sair do app/aba, bloquear a tela ou receber ligação, o jogo pausa sozinho (no online só o som para).

| Nº | Missão | Clima / terreno | Objetivo |
|---|---|---|---|
| 01 | 🚁 Operação Resgate | Dia · campo | Destruir 3 ninhos → resgatar o esquadrão → escoltar até a extração |
| 02 | 🌲 Mata Fechada | Mata densa | Destruir 5 casas de zumbi escondidas longe da trilha |
| 03 | 🛖 Guarita Sitiada | Dia · campo | Soldados presos numa guarita cercada; a horda rodeia a cerca sem alcançá-los. Destruir 3 casas e limpar a horda |
| 04 | 🏜️ Comboio do Deserto | Deserto | Escoltar 3 tanques aliados pela estrada reta até a base (falha se os 3 caírem) |
| 05 | 🌙 Noite Sem Lua | Noite | Só o farol ilumina; destruir 5 casas de zumbi |
| 06 | 🌧️ Tempestade | Chuva, lama e relâmpagos | Resgate: 3 ninhos → esquadrão → extração |
| 07 | 🏘️ Vila Cercada | Dia · vila com casas e cerca | Defender o posto de rádio por 3 minutos |
| 08 | 🗼 Posto Avançado | Deserto | Guarita no deserto com horda maior; destruir 3 casas e libertar os soldados |
| 09 | ⛈️ Comboio da Meia-Noite | Noite + chuva | Escoltar 3 tanques até a base |
| 10 | 🔥 Ninho-Mãe | Anoitecer | Destruir 4 casas e a Casa-Mãe (4× mais forte), guardada por uma horda |

**Download por missão.** O mapa de cada missão fica em `public/missions/<id>.json` (1–2 KB) e só é baixado quando o jogador começa aquela missão; depois fica salvo no aparelho e funciona offline. Todas reaproveitam as mesmas texturas, árvores, objetos e personagens: deserto, noite, chuva e anoitecer são desenhados por cima, e as casas, cercas e guaritas são desenhadas em vetor (nenhuma imagem nova).

**Campanha em sequência.** Em `src/game/missions.ts`, `CAMPAIGN_LOCK = true` faz cada missão liberar a próxima (hoje está `false` para testar todas). Missões concluídas ganham ✓ na garagem.

**Criar uma missão nova:** copie um JSON de `public/missions/`, ajuste e adicione uma linha em `MISSION_LIST` (`src/game/missions.ts`). Os campos estão explicados no topo desse arquivo.
