# Roteiro das vozes do rádio (ElevenLabs)

O jogo já fala estas frases com a voz do próprio celular/computador. Quando você gerar no ElevenLabs, elas passam a tocar com a sua voz gravada — com efeito de rádio aplicado pelo jogo (não precisa colocar efeito no arquivo).

## Como gerar

1. **Plano pago** do ElevenLabs (o gratuito não permite uso comercial).
2. Use **uma única voz** para a Central: masculina, grave, tom militar, firme e rápido (como um operador de rádio). Português do Brasil.
3. Ajustes sugeridos: *Stability* ~45%, *Similarity* ~75%, *Style* ~20%. Gere cada frase separada.
4. Baixe em **MP3** e salve com o **nome do arquivo** exatamente como na tabela.
5. Coloque os arquivos na pasta `public/voz/` do projeto e escreva o nome de cada um (sem .mp3) na lista `public/voz/index.json`. Exemplo:

```json
["start_resgate", "alvo_1", "vitoria"]
```

Pode colocar aos poucos: as frases que ainda não tiverem arquivo continuam com a voz do aparelho. Ou me mande os arquivos que eu coloco.

## Frases

| Arquivo | Quando toca | Fala |
|---|---|---|
| `start_resgate.mp3` | Início da missão 01 | Bravo-1, aqui é a Central. Destrua os três ninhos e resgate o esquadrão ao norte. |
| `start_mata.mp3` | Início da missão 02 | Bravo-1, mata fechada à frente. Cinco casas infestadas escondidas no mato. Derrube todas. |
| `start_guarita.mp3` | Início da missão 03 | Central para Bravo-1. Nossos soldados estão presos na guarita, com a horda em volta da cerca. Vá até lá! |
| `start_comboio.mp3` | Início da missão 04 | Bravo-1, o comboio vai partir. Três tanques até a base. Não deixe os zumbis chegarem perto. |
| `start_noite.mp3` | Início da missão 05 | Noite sem lua, Bravo-1. Use o farol e procure o brilho verde das casas. |
| `start_tempestade.mp3` | Início da missão 06 | Tempestade forte na área. O esquadrão está ilhado. Cuidado com a lama. |
| `start_vila.mp3` | Início da missão 07 | A vila está sob ataque! Proteja o posto de rádio por três minutos. |
| `start_posto.mp3` | Início da missão 08 | Bravo-1, o posto avançado no deserto pede socorro. A horda é grande. Boa sorte. |
| `start_meianoite.mp3` | Início da missão 09 | Comboio da meia-noite em movimento. Visibilidade zero. Fique colado neles. |
| `start_ninhomae.mp3` | Início da missão 10 | É agora, Bravo-1. A Casa-Mãe está à frente. Destrua tudo e acabe com essa praga. |
| `start_trem.mp3` | Início da missão 11 | Bravo-1, o trem blindado vai partir com os equipamentos do batalhão. Leve ele inteiro até o quartel. |
| `trem_espera.mp3` | Trem parado esperando a escolta | O trem parou, Bravo-1. Fique perto dos vagões! |
| `trem_vagao.mp3` | Vagão destruído | Perdemos um vagão de equipamentos! |
| `trem_perigo.mp3` | Locomotiva muito danificada | A locomotiva está muito danificada! Tire esses zumbis de cima dela! |
| `quartel_ataque.mp3` | Horda cercando o quartel | Aqui é o quartel! A horda está chegando com tudo. Precisamos de apoio! |
| `trem_chegou.mp3` | Trem chegou ao quartel | O trem chegou! Descarregando. Segurem o ataque final! |
| `alvo_1.mp3` | Casa/ninho destruído (1ª, 4ª…) | Alvo destruído! Bom tiro, Bravo-1. |
| `alvo_2.mp3` | Casa/ninho destruído (2ª, 5ª…) | Mais uma no chão. Continue assim. |
| `alvo_3.mp3` | Casa/ninho destruído (3ª, 6ª…) | Ninho eliminado. Siga em frente. |
| `ninhos_ok.mp3` | Resgate: todos os ninhos destruídos | Ninhos destruídos. Agora resgate o esquadrão! |
| `resgatados.mp3` | Resgate: esquadrão resgatado | Esquadrão a bordo! Leve todos até a extração. |
| `casas_ok.mp3` | Guarita: casas destruídas, falta a horda | Casas destruídas. Agora limpe a horda em volta da guarita! |
| `so_a_mae.mp3` | Ninho-Mãe: só resta a Casa-Mãe | Só falta a Casa-Mãe! Mande tudo nela! |
| `blindagem.mp3` | Blindagem abaixo de 30% | Bravo-1, blindagem crítica! Procure uma caixa de suprimentos. |
| `horda.mp3` | Chega uma onda grande | Atenção, horda se aproximando! |
| `comboio_perda.mp3` | Um tanque do comboio é destruído | Perdemos um tanque do comboio! |
| `comboio_espera.mp3` | O comboio parou esperando o jogador | O comboio parou, Bravo-1. Volte para a escolta! |
| `posto_ataque.mp3` | Vila: posto de rádio abaixo de 50% | O posto de rádio está sendo atacado! |
| `um_minuto.mp3` | Vila: falta 1 minuto | Falta um minuto! Aguente firme! |
| `vitoria.mp3` | Missão cumprida | Missão cumprida, Bravo-1. Excelente trabalho! |

## Para gerar depois (sons e música)

- **Zumbis:** 3 gemidos de cada tipo (comum, corredor, brutamonte, cuspidor), 2 a 3 rosnados de ataque. Hoje são sintetizados pelo jogo.
- **Música:** uma faixa de 1 a 2 minutos por missão (que dê para repetir em loop) — ação militar de dia, suspense à noite, tensão no Ninho-Mãe.
- **Ambiente:** vento do deserto, grilos/noite, chuva.
