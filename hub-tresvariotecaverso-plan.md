# Plano: aba principal (hub) "Tresvariótecaverso"

## Visão geral

Reformar a página inicial do site (`index.html` + `css/hub.css`), que hoje é uma lista simples de cards de texto sob o título "Histórias", para o layout do mockup do autor:

- Título **Tresvariótecaverso** com o "T" inicial maior que o resto.
- Frase vertical "Algumas vidas, as mesmas duas." à esquerda do título.
- Subtítulo "Universo de histórias e devaneios de uma mente tresvariada".
- Fileira de **capas** (pôsteres) como links para cada obra: Error 404, Espatódea e um quadrado "Em breve".
- Fundo **sempre preto, texto branco**, independente do modo claro/escuro do sistema (decisão do autor).

O nome termina em "Tresvariótecaverso" (o "dáriorandice" do mockup fica de fora).

### Decisões já tomadas

- Hub sempre preto com texto branco (sem `prefers-color-scheme`).
- O autor sobe as duas capas (Error 404 e Espatódea).
- A Espatódea vira **link para `espatodea/`**, mesmo sem capítulos.
- O terceiro item continua sendo um quadrado "Em breve" sem link.
- Fonte do hub: **Jost** (Google Fonts), peso leve (300) no nome e na frase, peso forte (600/700) no "T" inicial. Carregada por `<link>` com `font-display: swap`, no mesmo padrão já usado em `error/index.html`.
- Nome das obras só no `alt` das capas (sem legenda visível).
- `espatodea/` fica como está, sem texto de "Em breve" nela.
- Extras de visual aprovados:
  - **Hover/foco nas capas:** as capas ficam levemente apagadas e acendem ao passar o mouse ou focar.
  - **Brilho na cor de cada obra:** no hover, um brilho suave sai da capa na cor da obra.
  - **"Em breve" discreto:** borda fina tracejada sobre o preto, com texto branco, no lugar do quadrado claro do mockup.
  - **Textura leve no fundo:** grão sutil sobre o preto, feito só com CSS (sem imagem nova), sem animação.
  - **Capas como pôsteres:** levemente inclinadas, com sombra e acabamento de papel, que se endireitam no hover.

### Fora de escopo

- Nenhuma mudança em `error/`, `espatodea/`, `js/app.js` ou `css/style.css`.
- Nenhum tema, login ou comentário no hub.
- Nenhum script adicional e nenhuma fonte além da Jost.
- Rejeitados pelo autor: entrada em cascata das capas, título com ruído cromático (o hub não deve ficar muito ligado ao Error 404), subtítulo digitado com cursor e rodapé de redes sociais.

### Ideia para depois (não implementar agora)

- **Sinopse ao hover:** ao passar sobre uma capa, mostrar uma linha curta de sinopse. No celular não há hover, então exigiria toque para abrir. Decidir depois que o hub estiver no ar.

## Estado atual (evidências)

- `index.html` (33 linhas): `<main class="hub">`, título "Histórias", lista `ul.story-list` com um `a.story-card` para `error/` e um `div.story-card--soon` para a Espatódea.
- `css/hub.css` (40 linhas): variáveis claras/escuras via `prefers-color-scheme`, fonte "Nunito" (sem import no HTML, então cai em `system-ui`), cards de texto com hover `translateY(-2px)`.
- Não existe nenhuma imagem de capa no repositório.
- `espatodea/` tem `index.html`, `story.js` (título "ESPATÓDEA", subtítulo e sinopse vazios, `idPrefix: "esp-"`) e `chapters/chapters.json` vazio. A home da obra com zero capítulos abre sem erro, mas mostra só o título e uma lista vazia.
- `404.html` usa o prefixo `/site-error/` nos links e no CSS. Isso indica que o site publicado vive numa subpasta. O hub usa caminhos relativos, e o redesenho deve continuar assim.
- Deploy: `.github/workflows/deploy.yml` publica a raiz do repositório no GitHub Pages e troca `v=BUILD` nos HTML.

## Sub-tarefas

### 1. Preparar as capas

**Intent:** ter os arquivos de imagem que o hub vai exibir, com nomes e local definidos.

**Expected Outcomes:**
- Duas imagens de capa no repositório, em pasta própria na raiz.
- Tamanho razoável para carregar rápido no celular.

**Todo List:**
1. Autor sobe a capa do Error 404 e a da Espatódea.
2. Salvar em `img/capas/` (raiz) com nomes em minúsculas, sem acento e com hífen: `error-404.jpg` e `espatodea.jpg` (ou `.png`, conforme o arquivo).
3. Conferir que as duas têm proporção parecida (pôster em pé, como no mockup) e tamanho adequado para web.

**Relevant Context:**
- Convenção de nomes do autor: minúsculas, sem acento, hífen.
- Nenhuma capa existe hoje. O manifest em `error/img/manifest.json` é só da obra Error e não deve receber as capas do hub.

**Status:** `[-] aguardando o autor subir as capas`

### 2. Reestruturar o HTML do hub

**Intent:** trocar o conteúdo de `index.html` pela estrutura do mockup, com marcação semântica.

**Expected Outcomes:**
- Título "Tresvariótecaverso" com o "T" inicial destacável por CSS.
- Frase vertical e subtítulo presentes.
- Lista de obras em que cada item é uma capa clicável (Error 404 → `error/`, Espatódea → `espatodea/`) e o quadrado "Em breve" sem link.
- `title` da página e `meta description` coerentes com o novo nome.

**Todo List:**
1. Atualizar `<title>` para "Tresvariótecaverso".
2. Adicionar no `<head>` os `<link>` de `preconnect` e da fonte Jost (pesos 300, 600 e 700), com `display=swap`.
3. Substituir o cabeçalho por título (com o "T" inicial em um `<span>`), frase vertical e subtítulo.
4. Trocar os cards de texto por itens de lista com `<img>` (com `alt` descritivo, `width`/`height` definidos para evitar salto de layout e `loading` adequado) dentro de `<a>`.
5. Manter o item "Em breve" como bloco sem link, sem `href`.
6. Manter caminhos relativos (`img/capas/...`, `error/`, `espatodea/`).

**Relevant Context:**
- `index.html` atual (linhas 11-30).
- A frase vertical é decorativa em parte (a leitura de tela deve ler o texto na ordem certa).

**Status:** `[x] done`

### 3. Redesenhar o CSS do hub

**Intent:** reproduzir o visual do mockup em `css/hub.css`, sem herdar nada do tema do Error.

**Expected Outcomes:**
- Fundo preto fixo e texto branco, sem `prefers-color-scheme`, com textura de grão leve.
- "T" inicial grande e restante do nome em tamanho menor, alinhados pela linha de base.
- Frase em orientação vertical em telas largas.
- Capas lado a lado com espaçamento uniforme, com aparência de pôsteres: leve inclinação alternada, sombra, e endireitam no hover.
- Capas apagadas por padrão, acesas no hover/foco, com brilho na cor de cada obra.
- Item "Em breve" com borda tracejada fina, do tamanho aproximado das capas.
- Hover/foco visíveis nas capas, respeitando `prefers-reduced-motion` (sem inclinação nem transição para quem pediu menos movimento).

**Todo List:**
1. Remover as variáveis claras/escuras e fixar a paleta preta/branca.
2. Criar a textura de grão só com CSS (por exemplo, camada sobreposta com baixa opacidade), sem animação e sem arquivo novo.
3. Estilizar o título com `clamp()` para o nome caber sem quebrar no meio da palavra.
4. Estilizar a frase vertical com `writing-mode` e a rotação do mockup.
5. Estilizar a lista de capas como linha flexível com quebra.
6. Estilizar os pôsteres: inclinação alternada leve, sombra, borda ou margem de papel, e transição para reto no hover/foco.
7. Definir uma variável de cor por obra (por exemplo, uma custom property no item) e usá-la no brilho do hover.
8. Estilizar o item "Em breve" (borda tracejada fina, texto branco, centralizado).
9. Manter `:focus-visible` com contorno claro o bastante sobre o fundo preto.

**Relevant Context:**
- `css/hub.css` atual (40 linhas).
- Mockup enviado pelo autor.

**Status:** `[x] done`

### 4. Responsividade e acessibilidade

**Intent:** garantir que o layout funcione no celular e para quem usa leitor de tela.

**Expected Outcomes:**
- Em telas estreitas (por exemplo 360px), o nome "Tresvariótecaverso" cabe sem rolagem horizontal.
- A frase deixa de ser vertical no celular e passa para horizontal acima do título.
- As capas quebram em linhas (ou ficam em grade de duas colunas) sem distorcer, com inclinação reduzida ou removida em telas estreitas.
- O grão de fundo não prejudica a leitura nem o desempenho no celular.
- Contraste adequado, `alt` nas imagens, e o item "Em breve" identificado como indisponível.

**Todo List:**
1. Adicionar `@media` para telas estreitas.
2. Conferir manualmente em larguras de 360px, 768px e desktop.
3. Conferir navegação por teclado (Tab passa pelas capas e mostra o foco).
4. Conferir a ordem de leitura (título, frase, subtítulo, obras).

**Relevant Context:**
- A fonte atual usa `font-size: 17px` no `body` do hub.
- `404.html` e as páginas das obras não são afetadas.

**Status:** `[x] done`

### 5. Espatódea como link: página de destino

**Intent:** como a Espatódea vira link mesmo sem capítulos, confirmar que a página de destino abre sem erro.

**Decisão do autor:** deixar `espatodea/` como está (título e lista vazia), sem texto de "Em breve" na obra. Nenhuma alteração em `espatodea/`.

**Expected Outcomes:**
- O link do hub para `espatodea/` abre a página sem erro.

**Todo List:**
1. Abrir `espatodea/` com `chapters.json` vazio e confirmar que abre sem erro no console.

**Relevant Context:**
- `espatodea/story.js` (`sinopse: []`, `subtitle: ""`).
- `js/app.js`, função `home()` (aprox. linhas 2319-2448), renderiza sinopse e lista de capítulos.

**Status:** `[x] done`

### 6. Documentação e validação final

**Intent:** deixar o processo de adicionar novas obras ao hub documentado e conferir tudo.

**Expected Outcomes:**
- README/MANUAL refletem como adicionar uma obra (item de capa no `index.html`).
- Hub conferido localmente e depois no GitHub Pages.

**Todo List:**
1. Atualizar a instrução de "adicionar card" no `README.md` para falar de capa em `img/capas/` e do item no hub.
2. Rodar o site localmente (`serve.js`) e conferir os links `error/` e `espatodea/`.
3. Conferir depois do push que as imagens carregam com o prefixo do GitHub Pages (caminhos relativos).

**Relevant Context:**
- `README.md` (a instrução de copiar `espatodea/` como template e adicionar card no `index.html`).
- `serve.js` (servidor local) e `.github/workflows/deploy.yml`.

**Status:** `[-] README feito; falta conferir com as capas e no GitHub Pages`

## Perguntas em aberto

1. ~~Fonte do título e do texto~~ — resolvida: Jost, Google Fonts.
2. ~~Página da Espatódea sem capítulos~~ — resolvida: deixar como está.
3. ~~Legenda sob as capas~~ — resolvida: só imagem, com o nome da obra no `alt`.
