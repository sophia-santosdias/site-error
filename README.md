# Site de leitura de histórias

Site estático (HTML/CSS/JS puro) para publicar no GitHub Pages. A página inicial (`index.html`, "Tresvariotecaversodáriorandice") mostra as capas das histórias; cada uma vive na sua pasta.

## Estrutura
    index.html          página inicial (capas com link para as histórias)
    img/capas/          capas exibidas na página inicial
    css/, js/app.js     código compartilhado por todas as histórias
    js/config.js        config compartilhada (autora, Supabase)
    error/              história "Error 404" (com a animação de intro 404)
    espatodea/          história "Espatódea"

Cada pasta de história contém: `index.html`, `story.js` (título, sinopse, `idPrefix`), `chapters/`, e opcionalmente `personagens.json`, `instagram.json` e `img/`. Os caminhos de imagem nos capítulos e JSONs são relativos à pasta da história (ex.: `img/personagens/x.png`).

## Adicionar uma nova história
1. Copie a pasta `espatodea/` para `minha-historia/` e edite `story.js` (use um `idPrefix` único, ex.: `"minha-"`, para separar comentários/reações/leituras no Supabase e o progresso de leitura).
2. Ajuste o `<title>` e o texto do `.brand` no `index.html` da pasta.
3. Suba a capa em `img/capas/` (ex.: `minha-historia.jpg`, proporção 3:4) e adicione um item `<li class="work work--minha">` em `index.html` (raiz), copiando o de uma obra existente: o link aponta para `minha-historia/` e o `alt` da imagem leva o nome da história. A cor do brilho no hover vem da variável `--glow` (defina em `css/hub.css`, como em `.work--error`). Para um item "Em breve", use o bloco `.work--soon`.

## Adicionar um capítulo
1. Crie `<historia>/chapters/03.txt` com o texto. Parágrafos são separados por linha em branco; `---` sozinho vira separador de cena; `*itálico*` e `**negrito**` funcionam.
2. Registre em `<historia>/chapters/chapters.json`:
   `{ "id": "3", "title": "Capítulo 3 – Título", "file": "03.txt" }`

O `id` é usado na URL e no mapeamento dos comentários, então não o altere depois de publicado.

## Conversas de WhatsApp e posts de Twitter
Dentro do capítulo, use blocos que começam com `::: tipo` e terminam com `:::` sozinho numa linha.

WhatsApp (o texto depois de `whatsapp` é o nome do contato):

    ::: whatsapp Marina
    = Hoje
    < mensagem recebida | 07:12
    > mensagem enviada | 07:13
    <Ana> mensagem recebida em grupo | 07:14
    :::

- `<` recebida, `>` enviada, `=` etiqueta de data. A hora depois de ` | ` é opcional.
- Cada mensagem ocupa uma linha. `*itálico*` e `**negrito**` funcionam.

Tweet (`Nome | @usuario | data e hora`, os dois últimos opcionais):

    ::: tweet Eduarda Fragoso | @dudafragoso | 08:42 PM · 01 jun. 26
    :foto https://exemplo.com/foto-de-perfil.jpg
    Tô sentindo um cheirinho, quem mais?
    :img https://exemplo.com/imagem-do-post.jpg
    + 2,648 Visualizações · 2,949 Retweets
    :::

- `:foto URL` — foto de perfil (opcional; sem ela usa a inicial do nome)
- `:img URL` — imagem no corpo do tweet (opcional)
- A linha que começa com `+` é a de estatísticas (opcional)
- Todos os campos do cabeçalho depois do nome são opcionais

## Testar localmente
Os capítulos são carregados via `fetch`, então é preciso um servidor (não abra o arquivo direto):

    python -m http.server 8000 --bind 127.0.0.1

Acesse http://127.0.0.1:8000 (hub), `/error/` ou `/espatodea/`.

## Publicar no GitHub Pages
1. Crie um repositório **público** e suba o conteúdo desta pasta.
2. Settings → Pages → Source: *Deploy from a branch* → `main` / `(root)`.

## Ativar comentários (Supabase, sem login para o leitor)
O leitor informa só nome e comentário. Todo comentário entra como **pendente** e só aparece no site depois que você aprova.

1. Crie uma conta gratuita em https://supabase.com e um novo projeto.
2. No projeto: **SQL Editor → New query**, cole o conteúdo de `supabase/setup.sql` e clique em **Run**.
3. Em **Project Settings → API**, copie a *Project URL* e a chave **anon / publishable**.
4. Preencha `js/config.js` (`url` e `anonKey`). Nunca use a chave `service_role` / `secret` no site. Os ids de capítulo aceitos pelo banco têm até 20 caracteres (`idPrefix` + `id`).
5. Para moderar: **Table Editor → comments**. Marque `approved` para publicar, ou apague a linha para remover.

A chave anon é pública por natureza. A segurança vem das regras do banco: o público só consegue ler comentários aprovados e enviar novos (sempre pendentes), nunca editar, apagar nem se auto-aprovar.

## Respostas da autora (login só para ela)

Os leitores continuam comentando sem login. Uma única conta, a da autora, vale para todas as histórias e permite **responder** (uma camada) e **apagar** comentários.

1. Rode de novo `supabase/setup.sql` no SQL Editor (o bloco "RESPOSTAS DA AUTORA" é seguro de repetir).
2. No Supabase: **Authentication → Users → Add user**, com o e-mail e uma senha forte e única da autora.
3. Marque a conta como autora, rodando uma vez no SQL Editor (troque o e-mail):
   ```sql
   update auth.users
     set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"author"}'::jsonb
     where email = 'email-da-autora@exemplo.com';
   ```
   Use `app_metadata`, nunca `user_metadata` (o próprio usuário consegue editar esse).
4. **Authentication → Sign In / Providers**: desligue **Allow new users to sign up**. Sem isso, qualquer pessoa poderia criar conta.
5. No site, rodapé: **entrar (autora)**. Depois de entrar, cada comentário ganha **Responder** e **Apagar**. A resposta aparece com o selo "autora" para todos os leitores.

A autora é identificada pelo papel no token, e quem impõe isso é o banco (RLS), não o navegador: o leitor (`anon`) não consegue gravar `parent_id` nem `is_author`, e só a autora consegue inserir respostas e apagar.

## Ideias de interações futuras
Reações por capítulo, favoritar trechos, busca, contagem de palavras/tempo de leitura, mapa de personagens, notas do autor no fim do capítulo.
