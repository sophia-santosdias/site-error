# Jogo (aba "Jogo" do site)

Puzzle de plataforma em pixel art, feito pra rodar no navegador do celular e do computador. Fica dentro do site, em `error/#/jogo`. São três partes, em ordem: um **Tutorial** (que pode ser pulado), a **Fase 1** e a **Fase 2**, mais longa. A personagem é ruiva; há caixas que dá pra empurrar, pular em cima e carregar, botões que abrem portas e água que reinicia a fase.

## Como jogar

| Ação | Teclado | Toque |
|---|---|---|
| Andar | setas ou A / D | botões de seta |
| Pular | espaço, seta pra cima ou W | PULAR |
| Pegar e soltar caixa | E | PEGAR |
| Reiniciar a fase | R | REINICIAR (canto de cima) |
| Pular o tutorial | Enter ou Esc | PULAR TUTORIAL (embaixo do nome da fase) |

O tutorial mostra uma dica de cada vez, conforme a personagem anda, e termina numa saída como as outras fases. Depois de cada saída o jogo vai sozinho pra próxima fase; no fim da Fase 2 aparece "FIM DO JOGO".

Dá pra segurar uma seta e apertar PULAR ao mesmo tempo (cada dedo é seguido separadamente). Em aparelho de toque os botões ficam desenhados **em cima do jogo**, na faixa de chão embaixo (setas à esquerda, PEGAR e PULAR à direita), e a área de toque é bem maior que o desenho: dá pra tocar em qualquer ponto da parte de baixo da tela. O botão SAIR fica pequeno no canto de cima à esquerda. No celular a página vira tela cheia, igual ao Computador da Lorena: o jogo trava na horizontal e, se o aparelho estiver em pé, mostra o aviso para virar a tela.

## Como rodar

O jogo é só HTML, CSS e JavaScript puro, como o resto do site: **não tem build nem instalação**. Precisa apenas de um servidor de arquivos, porque o navegador não deixa módulos JavaScript abrirem direto de `file://`.

No terminal, na pasta do site:

```bash
python3 -m http.server 8000
```

Depois abra `http://localhost:8000/error/#/jogo`. (O servidor do próprio site, `server/`, também serve.)

## Estrutura das pastas

```
error/jogo/
  README.md      este arquivo
  CREDITS.md     origem e licença de tudo que foi usado
  palette.json   a paleta única: 29 cores, cada uma com uma letra
  sprites/       os PNGs (gerados, ver abaixo) + fonte.json + manifest.json
  fases.js       a ordem das fases (tutorial, fase 1, fase 2)
  tutorial.js    o mapa do tutorial e as dicas de cada trecho
  fase1.js       o mapa da fase 1, escrito como texto (a legenda das letras está aqui)
  fase2.js       o mapa da fase 2
  mundo.js       as regras do jogo (física, caixas, botão, porta, água). Não mexe na tela
  desenho.js     tudo que é desenhado: fundo, chão, caixas, personagem, botões, textos
  assets.js      carrega os PNGs e a fonte
  input.js       teclado e toque (o toque vale na tela toda; os botões são só o desenho)
  main.js        junta tudo e roda o jogo (60 passos por segundo)
  jogo.css       estilo da aba (só impede suavização e rolagem da página)

tools/jogo/
  make-sprites.mjs     lê os desenhos e grava os PNGs em error/jogo/sprites/
  prancha.mjs          gera uma imagem ampliada dos sprites pra conferir à vista
  teste-fase1.mjs      joga a fase 1 sozinho, só com as regras, e confere se dá pra vencer
  teste-fases.mjs      o mesmo para o tutorial e a fase 2
  sprites/*.mjs        os desenhos (personagem, cenário, fundo, interface, fonte)
```

## Como os sprites são feitos

Cada sprite é desenhado **pixel a pixel como texto** em `tools/jogo/sprites/`: cada letra é uma cor da paleta (`palette.json`) e `.` é transparente. O script transforma isso em PNG. Nenhum arquivo de imagem foi baixado ou gerado por IA, e nenhuma cor fora da paleta é aceita (o script recusa).

```bash
node tools/jogo/make-sprites.mjs            # valida e grava os PNGs
node tools/jogo/make-sprites.mjs --so-validar
node tools/jogo/prancha.mjs prancha.png --x6   # imagem ampliada pra olhar
node tools/jogo/teste-fase1.mjs             # teste das regras da fase 1
node tools/jogo/teste-fases.mjs             # tutorial e fase 2
```

Precisa só do Node (sem `npm install`). Os PNGs já estão no repositório, então o script só é necessário se você mudar um desenho.

## Como o pixel fica nítido

- O jogo desenha em um canvas de 180 px de altura e 320 de largura; cada tile tem 16 px. No celular deitado a largura cresce (até 480) para o jogo preencher a tela toda, sempre sem esticar pixel.
- O tamanho na tela é sempre um **múltiplo inteiro**, contado em pixels do aparelho (leva em conta o `devicePixelRatio`). Em tela pequena a escala cai pra 1x ou 2x em vez de quebrar o pixel.
- O CSS usa `image-rendering: pixelated` e o canvas desliga `imageSmoothingEnabled`.
- Os textos usam uma fonte de bitmap própria (`sprites/fonte.png`), então não têm suavização.

Limitação: em celular em pé a escala inteira deixa o jogo pequeno; deitar o aparelho melhora.

## Publicar no GitHub Pages

O jogo é arquivo estático, então não muda nada no processo. No repositório do site: **Settings > Pages > Build and deployment > Deploy from a branch**, escolher a branch (por exemplo `main`) e a pasta `/ (root)`. O jogo fica em `https://<usuario>.github.io/<repositorio>/error/#/jogo`. Todos os caminhos dentro de `error/jogo/` são relativos, então funcionam em subpasta.

## Documentação consultada

Abri as páginas abaixo (todas responderam, e a de `image-rendering` lista o valor `pixelated`), mas **li só a parte necessária**; não conferi tudo linha a linha nem testei em todos os navegadores:

- MDN, `image-rendering`: https://developer.mozilla.org/en-US/docs/Web/CSS/image-rendering
- MDN, `imageSmoothingEnabled`: https://developer.mozilla.org/en-US/docs/Web/API/CanvasRenderingContext2D/imageSmoothingEnabled
- MDN, Pointer Events e multitoque: https://developer.mozilla.org/en-US/docs/Web/API/Pointer_events/Multi-touch_interaction
- MDN, `touch-action`: https://developer.mozilla.org/en-US/docs/Web/CSS/touch-action
- MDN, `setPointerCapture`: https://developer.mozilla.org/en-US/docs/Web/API/Element/setPointerCapture
- GitHub Docs, fonte de publicação do Pages: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## O que foi testado e o que não foi

- Testado: as regras (pulo, muro, caixa de degrau, botão, porta, água, pegar e soltar) por `teste-fase1.mjs`, e a possibilidade de vencer o tutorial e a fase 2 por `teste-fases.mjs`; o jogo carrega e desenha no Firefox (headless) sem erro na página, com pixels nítidos, e os botões de toque aparecem.
- **Não testado:** Chrome (do computador e do celular), toque real e multitoque em aparelho de verdade, tela deitada. O código usa Pointer Events padrão, mas isso precisa de conferência num celular.
- Sem som. O progresso não é salvo: ao abrir a aba, o jogo começa de novo no tutorial.
