# Manual de Criação de Capítulos e Personagens

Este manual contém todas as instruções e exemplos práticos para criar capítulos, formatar posts do X/Twitter, diálogos de WhatsApp, trilhas sonoras do Spotify, pontos de vista e cadastrar personagens com seus perfis e grupos.

> O site tem várias histórias, cada uma em sua pasta (`error/`, `espatodea/`). Todos os caminhos citados abaixo (`chapters/`, `personagens.json`, `instagram.json`, `img/`) são **dentro da pasta da história**. Veja o [README](README.md) para criar uma nova história.

---

## 1. Estrutura dos Capítulos (`chapters/XX.txt`)

Os arquivos de capítulo ficam na pasta `chapters/` (ex: `01.txt`, `02.txt`). Eles suportam texto corrido em Markdown simplificado e blocos especiais delimitados por `::: tipo ... :::`.

---

### 1.1. Tweets e Threads (`::: tweet` ou `::: thread`)

Permite criar posts individuais ou threads encadeadas com múltiplos tweets e respostas.

#### Exemplo de Thread com Múltiplos Tweets:
```text
::: tweet Eduarda Fragoso | @dudafragoso | 07:30 · 12 mar
:foto img/personagens/eduarda-fragoso.webp
Tô sentindo um cheirinho, quem mais?
+ 2,648 Visualizações · 2,949 Retweets

:resposta Lorena Ferette | @lorenaferette | 07:31 · 12 mar
:foto img/personagens/lorena-ferette.webp
E ela apronta de novo, menina burra mds
+ 312 Visualizações

:resposta Lorena Ferette | @lorenaferette | 07:32 · 12 mar
:foto img/personagens/lorena-ferette.webp
Depois reclama quando leva exposed
+ 325 Visualizações

:resposta Alice Fragoso | @bestfragoso | 07:35 · 12 mar
:foto img/personagens/apresentacao/alice-fragoso.webp
Cheguei pro exposed 👀
:img img/personagens/apresentacao/alice-banner.webp
+ 1,420 Visualizações · 150 Curtidas
:::
```

#### Comandos suportados dentro do bloco de tweet:
- **Cabeçalho:** `Nome de Exibição | @handle | Data e Hora`
- **`:foto caminho/imagem.png`** — Foto de perfil circular do autor.
- **`:respostas`** *(ou `:comentarios`)* — **Ativa respostas públicas de leitores!** Permite que qualquer leitor responda ao tweet diretamente no post. As respostas são salvas no Supabase e aparecem encadeadas no fio como respostas reais do Twitter/X.
- **`:resposta Nome | @handle | Data e Hora`** — Inicia um novo tweet da história encadeado na thread.
- **`:resposta Nome | @handle | Data e Hora | @alvo`** — O quarto campo é opcional e diz a quem a resposta responde. Sem ele, o "Em resposta a" aponta para o card de cima. Com ele, aponta para o `@alvo` (ex: o tweet original) e o fio vertical só liga a resposta que responde ao card anterior.
- **`:privada`** *(ou `:cadeado`)* — Mostra o cadeado de conta privada ao lado do nome do autor. Funciona no tweet principal e nas respostas.
- **`:img caminho/imagem.png`** — Anexa uma imagem/mídia ao corpo do tweet.
- **`+ X Visualizações · Y Retweets · Z Curtidas`** — Linha de métricas e estatísticas.
- **Menções e Hashtags:** `@usuario` e `#hashtag` são detectados e destacados em azul automaticamente.

#### Exemplo de Tweet Interativo Aberto para Respostas de Leitores:
```text
::: tweet Eduarda Fragoso | @dudafragoso | 07:30 · 12 mar
:foto img/personagens/eduarda-fragoso.webp
:respostas
Tô sentindo um cheirinho, quem mais?
+ 2,648 Visualizações · 2,949 Retweets
:::
```

---

### 1.2. Grupos de WhatsApp no Capítulo (`::: grupo`)

Permite chamar qualquer grupo cadastrado pelo seu `id` (ex: `manezinhas`, `cade-a-lorena`, `benca-seu-agenor`) com o visual completo de celular / dark mode com papel de parede, avatares circulares e nomes coloridos.

O sistema **busca automaticamente** a foto e a cor temática do remetente cadastrado no `personagens.json` quando você usa `<Nome>` ou `<Apelido>`.

#### 1.2.1. Usando um Grupo Existente pelo ID:
```text
::: grupo manezinhas
= Hoje
<Mãe> Meninas, onde vocês estão? | 18:20
<Irmã> Tô saindo do trabalho agora | 18:21
> Já tô chegando no metrô | 18:22
<Mãe> Venham com cuidado! | 18:23
:::
```

#### 1.2.2. Alterando o Nome ou Foto do Grupo na Cena:
Se o grupo mudou de nome ou de foto naquele momento da história, você pode passar as alterações no cabeçalho ou em diretivas:

```text
::: grupo manezinhas | As Três Manezinhas | img/personagens/apresentacao/marilia-vaz.webp
:membros Mãe, Mili, Lorena
= Sexta-feira
<Mãe> Mudei o nome do grupo kkkk | 19:00
<Irmã> Ficou bem melhor | 19:01
> Adorei mãe | 19:02
:::
```

#### 1.2.3. Criando um Grupo Novo Direto no Capítulo:
```text
::: grupo Amigos da Faculdade
:foto img/personagens/apresentacao/eduarda-fragoso.webp
:membros Duda, Paulinho, Maggye, Você
:fundo img/personagens/apresentacao/wallpaper-fragoso.webp
<Paulinho> Bora pro barzinho hoje? | 20:00
<Maggye> Partiu! | 20:01
> Chego em 10 minutos | 20:02
:::
```

#### Comandos suportados dentro de `::: grupo`:
- **Cabeçalho:** `::: grupo <id_ou_nome> [ | Novo Nome ] [ | Nova Foto ]`
- **`:nome ...`** — Sobrescreve o nome do grupo.
- **`:foto ...`** — Sobrescreve a foto de perfil do grupo.
- **`:membros ...`** — Altera a lista de participantes do subtítulo.
- **`:fundo ...`** — Altera o wallpaper de fundo. Aceita um caminho de imagem, os atalhos `lorena` (wallpaper Ferette) e `duda` (wallpaper Fragoso), `"nuvem"` para a arte padrão ou `none` para fundo liso.
- **`= Texto`** — Adiciona chip de data centralizado (ex: `= Hoje`, `= Ontem`).
- **`> Mensagem | hora`** (ou `> Você: Mensagem | hora`) — Mensagem **enviada** (verde à direita com duplo check azul).
- **`<Nome> Mensagem | hora`** — Mensagem **recebida** (cinza-escura à esquerda, com avatar e nome colorido automático).
- **`<Nome :foto caminho.jpg :cor #b842bd> Mensagem | hora`** — Customiza foto ou cor do remetente manualmente caso necessário.
- **`<Nome> [sticker img/stickers/x.webp] | hora`** e **`> [sticker img/stickers/x.webp] | hora`** — Envia uma **figurinha** (veja abaixo).
- **`<Nome> [foto img/whatsapp/x.jpg] Legenda | hora`** e **`> [foto img/whatsapp/x.jpg] | hora`** — Envia uma **foto** (veja abaixo).

> O card tem **altura fixa** e as mensagens **rolam por dentro**. Embaixo aparece a barra de mensagem do app (só visual, não dá para digitar).

#### Nomes e apelidos nos grupos:
`<Mano>`, `<Lice>`, `<Paulinho>` etc. funcionam quando o nome está cadastrado no `personagens.json`: pode ser o nome completo, o primeiro nome, o `"apelido"` ou qualquer item da lista `"apelidos"` do personagem (ex.: `"apelidos": ["Mano"]` no Paulo e `"apelidos": ["Lice"]` na Alice). Assim a foto e a cor vêm sozinhas.

#### Stickers (figurinhas) nas mensagens:
Coloque a imagem na pasta `img/stickers/` (de preferência `.webp` ou `.png` com fundo transparente) e envie na mensagem com `[sticker caminho]`, sozinho na linha:

```text
::: grupo manezinhas
<Mãe> Bom dia! | 08:00
<Irmã> [sticker img/stickers/gato-feliz.webp] | 08:01
> [sticker img/stickers/joinha.webp] | 08:02
:::
```
> Funciona em `::: grupo` e em `::: whatsapp`. O sticker aparece sem balão, com o horário embaixo. Nas mensagens do `personagens.json` use `"sticker": "img/stickers/x.webp"`.

#### Fotos nas mensagens:
Coloque a imagem na pasta `img/whatsapp/` e envie com `[foto caminho]` no começo da mensagem. O texto depois do `]` vira a **legenda** (opcional):

```text
::: grupo manezinhas
<Mãe> [foto img/whatsapp/jantar.jpg] Olha o jantar! | 19:00
<Irmã> [foto img/whatsapp/gato.jpg] | 19:01
> [foto img/whatsapp/resposta.jpg] Que lindo | 19:02
:::
```
> Funciona em `::: grupo` e em `::: whatsapp`. A foto fica dentro do balão. Sem legenda, o horário aparece sobre o canto da imagem. Nas mensagens do `personagens.json` use `"foto_msg": "img/whatsapp/x.jpg"` (o `"texto"` vira a legenda).
> **Foto x sticker:** `[foto ...]` é imagem grande dentro do balão; `[sticker ...]` é figurinha pequena, sem balão.

---

#### Responder uma mensagem (citação):
Para "puxar" uma mensagem anterior e responder a ela, como no WhatsApp, comece a mensagem com `[resp ...]` contendo **o começo** da mensagem que está sendo respondida:

```text
< Eu preciso saber onde eu caibo na sua vida | 22:27
> [resp Eu preciso saber] Você é uma das pessoas mais importantes da minha vida | 22:29

<Lice> [resp Mano: Postando foto] E quando você tá? | 21:30
```

- O site procura, **para trás**, a mensagem mais recente que comece com esse trecho e copia o autor e o texto dela (cortado em 2 linhas). Maiúsculas, acentos e `*` são ignorados na busca.
- **`[resp Autor: trecho]`** restringe a busca a uma pessoa, útil quando duas mensagens começam igual. `Eu` e `Você` valem para as suas mensagens (`>`).
- A caixa usa a **cor do nome** do autor (a mesma do balão no grupo). Mensagens suas aparecem como **Eu** (lilás). Em `::: whatsapp`, a mensagem da outra pessoa aparece com o **título do chat**.
- Se não achar nenhuma mensagem com aquele começo, mostra o próprio trecho digitado como citação, sem nome, e nada quebra.
- Funciona em `::: grupo` e `::: whatsapp`, em balões de texto e de foto com legenda. Em figurinhas não aparece. O `[resp ...]` vem **antes** do `[foto ...]` se os dois forem usados.
- No `personagens.json`: `"responde_a": "começo da mensagem"` na mensagem.

#### Favoritar uma mensagem (estrelinha):
Acrescente `| fav` no final da linha, depois do horário:

```text
< É claro que significaram, significa muito | 22:28 | fav
> [resp Eu preciso saber] Você é uma das... | 22:29 | fav
```

> Aparece uma estrela cinza antes do horário. Funciona em mensagens recebidas e enviadas. No `personagens.json`: `"favorita": true`.
#### Tique de enviada, entregue ou lida:
Nas mensagens **enviadas** (`>`), o padrão é o tique duplo **azul** (lida). Para mudar, acrescente um marcador depois do horário:

```text
> Já viu? | 22:31
> Chegou, mas ainda não leu | 22:32 | entregue
> Mandei agora | 22:33 | enviada
> Entregue e favorita | 22:34 | entregue | fav
```

> `| enviada` = um tique cinza. `| entregue` = dois tiques cinza. Sem marcador (ou `| lido`) = dois tiques azuis. A ordem entre `entregue`/`enviada` e `fav` não importa. No `personagens.json`: `"status": "enviada"`, `"entregue"` ou `"lido"`.
---

### 1.3. Conversas Individuais de WhatsApp (`::: whatsapp`)

Simula chats diretos com o **mesmo visual dos grupos**: cabeçalho com foto e nome, card de altura fixa com rolagem, balões escuros e barra de mensagem. Não mostra avatar ao lado do balão, como no app.

```text
::: whatsapp Eduarda Fragoso
:foto img/personagens/eduarda-fragoso.webp
:fundo duda
:eu lorena
= Hoje
< Ei, tá ocupada agora? | 14:32
> Depende de quem tá perguntando | 14:33
< Grossa | 14:33
< [sticker img/stickers/gatoreclamao.webp] | 14:34
> [foto img/whatsapp/lauradutra.webp] Olha isso | 14:35
:::
```

- **Nome depois de `whatsapp`:** é o nome do contato no cabeçalho (sem nome, aparece "Conversa"). Não é ligado ao `personagens.json`.
- **`:foto caminho`** — Foto do contato. Sem ela, aparece um círculo com a inicial do nome.
- **`:fundo ...`** — Wallpaper do chat: `lorena` (Ferette), `duda` (Fragoso), um caminho de imagem ou `none`. Sem a linha, usa a nuvem com chuva binária.
- **`:eu nome`** — Quem está na 1ª pessoa do chat (dona das mensagens `>`). Define a cor do balão enviado: `eduarda`/`duda` = `#485e0f`, `lorena` = `#66635e`, `emilia` = `#1c6f94`. Sem a linha, o balão fica no verde padrão. Também funciona em `::: grupo`.
- **`< texto | hora`** — Mensagem do contato. **`> texto | hora`** — Mensagem sua (verde, com duplo check). **`= Texto`** — Chip de data.
- **Parágrafos na mesma mensagem:** cada mensagem fica em uma linha só, então escreva `\n` (barra + n) onde quiser quebrar a linha. Use `\n\n` para deixar uma linha em branco entre parágrafos, como no WhatsApp. Funciona em `::: whatsapp` e `::: grupo`.

  ```text
  > Oi, bom dia!\n\nPassando pra agradecer a ajuda de ontem.\n\nUm beijo. | 09:20
  ```

- **`[sticker ...]`** e **`[foto ...]`** funcionam como nos grupos.

---

### 1.3.1. Instagram da Eduarda: post e stories

Os posts ficam no arquivo [`instagram.json`](instagram.json) e aparecem na aba **Instagram** (perfil no topo e grade de 3 colunas; clicar abre o post com curtir e comentar).

```json
{
  "perfil": { "usuario": "dudafragoso", "nome": "Eduarda Fragoso", "foto": "img/...", "bio": "linha 1\nlinha 2", "seguidores": "10,1 mil", "seguindo": "1.509" },
  "posts": [
    {
      "id": "ig01",
      "imagens": ["img/instagram/ig01.webp", "img/instagram/ig01-b.jpg"],
      "legenda": "Texto com #hashtag e @mencao",
      "data": "12 de março",
      "local": "Rio de Janeiro",
      "curtidas_base": 482
    }
  ]
}
```
- **`id`**: curto (até 17 letras, números, `-` ou `_`). É a chave dos comentários e curtidas no Supabase, então **não mude depois de publicado**.
- **`imagens`**: uma ou mais fotos (várias viram carrossel). Guarde em `img/instagram/`.
- **`curtidas_base`**: curtidas "de fachada"; as curtidas reais dos leitores são somadas a esse número.
- Os posts aparecem na ordem do arquivo (o primeiro é o mais recente).

#### Post dentro do capítulo:
```text
::: instagram ig01
:::
```
Os comentários e as curtidas são **os mesmos** da aba Instagram: o que o leitor comentar no capítulo aparece no post da aba, e vice-versa (os dois usam o `id` do post). Não precisa de nenhuma opção extra.


#### Prévia do perfil dentro do capítulo (`::: perfil`):
```text
::: perfil ig01 ig03 ig02
:::
```
Mostra o cabeçalho do perfil (foto, números, bio e botões Seguir/Mensagem) com a grade de 3 colunas. Os ids depois de `perfil` são os posts exibidos, **na ordem em que você escrever**; sem ids, mostra todos os posts do `instagram.json`. Clicar numa foto abre o post expandido, com curtir e comentários (compartilhados com a aba Instagram). Os botões são só visuais.

> A ordem no `instagram.json` define a grade da aba Instagram: o primeiro post é o mais recente. Para um post **mais antigo**, coloque-o no **fim** do array. Não mude o `id` de posts já publicados.



#### Stories (só aparecem no capítulo, não na aba):
```text
::: story dudafragoso
:imagem img/instagram/stories/s1.jpg
:texto Chegando na festa
:hora 2h
:slide
:imagem img/instagram/stories/s2.jpg
:hora 1h
:::
```
- `:slide` separa os slides; o leitor toca nos lados para voltar ou avançar.
- `:foto caminho` troca o avatar (por padrão usa a foto do perfil, se o usuário for o mesmo do `instagram.json`).

> As curtidas (❤️) do Instagram usam a tabela `reactions` do Supabase, que precisa aceitar o ❤️ (o `alter` está comentado em [`supabase/setup.sql`](supabase/setup.sql)). O mesmo ❤️ é a primeira reação dos capítulos.

---

### 1.4. Trilha Sonora do Spotify (`::: spotify`)

Incorpora um player do Spotify para tocar a música da cena.

#### Exemplo:
```text
::: spotify https://open.spotify.com/track/4cOdK2wGLETKBW3PvgPWqT
Trilha sonora: girl in red — we fell in love in october
:::
```
> Aceita links de faixas (`track`), álbuns (`album`) ou playlists (`playlist`). O texto abaixo do link vira a legenda da música.

---

### 1.4.1. Imagem no Corpo do Texto (`::: imagem`)

Coloca uma imagem solta entre os parágrafos, centralizada, com cantos arredondados. A legenda é opcional.

#### Exemplo:
```text
::: imagem img/cenas/praia.jpg
Praia do Flamengo, às seis da manhã.
:::
```
> O caminho vem logo depois de `::: imagem` e é relativo à pasta da história (ou uma URL `https://`). A legenda é a linha de baixo e aceita `*itálico*` e `**negrito**`. Sem legenda, basta deixar o bloco só com a primeira e a última linha. Também funciona como `::: img`. Esse bloco **não tem botão de comentário**, então não muda a numeração dos comentários dos parágrafos.

---
### 1.5. Notas da Autora (`::: nota`)

Caixa destacada para avisos, recados ou notas de rodapé da autora.

#### Exemplo:
```text
::: nota
Notas da autora sobre este capítulo: não esqueçam de deixar seus comentários no parágrafo!
:::
```

---

### 1.6. Marcador de Ponto de Vista (POV)

Destaca a troca de narrador com estilo cyber-glitch.

#### Exemplo:
```text
== Ponto de Vista: Eduarda ==
```

---

### 1.7. Divisores e Formatação de Texto

- **Divisor de cena:** Linha com `---`
- **Negrito:** `**texto em negrito**`
- **Itálico:** `*texto em itálico*`
- **Diálogos:** Aspas `"fala"` ou travessão `— fala`.

---

## 2. Cadastro de Personagens e Grupos (`personagens.json`)

O arquivo `personagens.json` contém os núcleos, os personagens e os grupos de WhatsApp que aparecem no final de cada núcleo.

### Estrutura Completa de Exemplo:

```json
[
  {
    "nucleo": "Núcleo Ferette",
    "personagens": [
      {
        "nome": "Lorena Ferette",
        "foto": "img/personagens/apresentacao/lorena-ferette.webp",
        "twitter": {
          "handle": "@prostradinha",
          "privada": true,
          "bio": "Vou usar meu nome, ninguém nunca vai ver mesmo",
          "banner": "img/personagens/apresentacao/lorena-banner.webp",
          "banner_position": "center 40%",
          "avatar": "img/personagens/apresentacao/lorena-avatar.webp",
          "seguindo": "0",
          "seguidores": "0"
        },
        "descricao": [
          "Programadora, quase nerd, Lorena tem 27 anos e é completamente fechada em seu mundo.",
          "Filha caçula, lésbica e concisa nas demonstrações de afeto."
        ]
      }
    ],
    "grupos": [
      {
        "id": "manezinhas",
        "nome": "Manezinhas",
        "membros": "Irmã, Mãe, Você",
        "foto": "img/personagens/apresentacao/marilia-vaz.webp",
        "fundo": "img/personagens/apresentacao/wallpaper-ferette.webp",
        "mensagens": [
          {
            "tipo": "out",
            "texto": "Lorena",
            "hora": "18:09",
            "status": "lido"
          },
          {
            "tipo": "in",
            "autor": "Mãe",
            "autor_cor": "#b842bd",
            "foto": "img/personagens/apresentacao/marilia-vaz.webp",
            "texto": "Marília",
            "hora": "18:10"
          },
          {
            "tipo": "in",
            "autor": "Irmã",
            "autor_cor": "#8fa31e",
            "foto": "img/personagens/apresentacao/emilia-ferette.webp",
            "texto": "Emília",
            "hora": "18:10"
          }
        ]
      }
    ]
  }
]
```

### Configurações do Grupo de WhatsApp:
- **`id`**: Identificador único em minúsculas (ex: `"manezinhas"`, `"cade-a-lorena"`, `"benca-seu-agenor"`), usado para chamá-lo nos capítulos com `::: grupo <id>`.
- **`nome`**: Nome do grupo (ex: `"Manezinhas"`).
- **`membros`**: Subtítulo com os integrantes (ex: `"Irmã, Mãe, Você"`).
- **`foto`**: Foto de perfil circular do grupo.
- **`fundo`** *(opcional)*:
  - Caminho de uma imagem (ex: `"img/wallpaper.jpeg"`) ou os atalhos `"lorena"` e `"duda"`.
  - `"nuvem"` ou omitido: exibe a **nuvem cinza com chuva binária** padrão.
  - `"none"`: fundo escuro liso.
- **`mensagens`**: Lista de mensagens:
  - **Mensagem enviada:** `"tipo": "out"`, `"texto": "..."`, `"hora": "18:09"`, `"status": "lido"`.
  - **Mensagem recebida:** `"tipo": "in"`, `"autor": "Mãe"`, `"autor_cor": "#b842bd"`, `"foto": "caminho.jpg"`, `"texto": "..."`, `"hora": "18:10"`.
  - **Figurinha:** acrescente `"sticker": "img/stickers/x.webp"`. **Foto:** acrescente `"foto_msg": "img/whatsapp/x.jpg"` (o `"texto"` vira a legenda).

### Apelidos dos personagens:
Cada personagem pode ter `"apelido"` (texto) e/ou `"apelidos"` (lista). Todos viram nomes válidos para `<Apelido>` nas mensagens dos grupos e das conversas:

```json
{ "nome": "Paulo Fragoso", "apelido": "Paulinho", "apelidos": ["Mano"], "foto": "img/personagens/apresentacao/paulo-fragoso.webp" }
```

---

## 3. Configurações (`js/config.js` e `<historia>/story.js`)

`js/config.js` guarda o que é **compartilhado** (autora e Supabase). Os dados de cada história ficam em `<historia>/story.js`; a lista de capítulos fica em `<historia>/chapters/chapters.json`:

```javascript
window.SITE_CONFIG = Object.assign(window.SITE_CONFIG || {}, {
  title: "ESPATÓDEA",
  subtitle: "",              // opcional; ~trecho~ vira texto riscado na digitação
  sinopse: ["Parágrafo 1", "Parágrafo 2"],
  idPrefix: "esp-"           // separa comentários/reações/leituras e progresso entre histórias
});
```
