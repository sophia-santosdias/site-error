-- Cole este script no Supabase: SQL Editor -> New query -> Run.
-- Se a tabela já existe, rode apenas os comandos ALTER/DROP/CREATE abaixo.

create table if not exists public.comments (
  id              bigint generated always as identity primary key,
  chapter_id      text        not null check (chapter_id ~ '^[A-Za-z0-9_-]{1,20}$'),
  paragraph_index integer     not null default -1,
  author          text        not null check (char_length(author) between 1 and 50),
  body            text        not null check (char_length(body) between 1 and 2000),
  approved        boolean     not null default true,
  created_at      timestamptz not null default now()
);

-- Se a tabela já existia, atualize o default da coluna approved:
-- alter table public.comments alter column approved set default true;

create index if not exists comments_chapter_idx on public.comments (chapter_id, paragraph_index, created_at);

alter table public.comments enable row level security;

revoke all on public.comments from anon, authenticated;
grant select on public.comments to anon;
grant insert (chapter_id, paragraph_index, author, body) on public.comments to anon;

-- Leitura: todos os comentários (sem filtro de aprovação)
drop policy if exists "ler comentarios aprovados" on public.comments;
drop policy if exists "ler todos comentarios" on public.comments;
create policy "ler todos comentarios"
  on public.comments for select to anon
  using (true);

-- Envio: qualquer comentário é aceito (approved é ignorado pelo anon)
drop policy if exists "enviar comentarios pendentes" on public.comments;
drop policy if exists "enviar comentarios" on public.comments;
create policy "enviar comentarios"
  on public.comments for insert to anon
  with check (true);

-- Para remover um comentário: apague a linha no Table Editor.

-- ============================================================
-- REAÇÕES POR CAPÍTULO
-- ============================================================
create table if not exists public.reactions (
  id         bigint generated always as identity primary key,
  chapter_id text        not null check (chapter_id ~ '^[A-Za-z0-9_-]{1,20}$'),
  emoji      text        not null check (emoji in ('💔','😭','👀','🔥','🥺','❤️')),
  created_at timestamptz not null default now()
);

-- Se a tabela já existia, libere o ❤️ (curtidas dos posts do Instagram, chapter_id = 'ig-<id>'):
-- alter table public.reactions drop constraint if exists reactions_emoji_check;
-- alter table public.reactions add constraint reactions_emoji_check
--   check (emoji in ('💔','😭','👀','🔥','🥺','❤️'));

create index if not exists reactions_chapter_idx on public.reactions (chapter_id, emoji);

alter table public.reactions enable row level security;

revoke all on public.reactions from anon, authenticated;
grant select on public.reactions to anon;
grant insert (chapter_id, emoji) on public.reactions to anon;

drop policy if exists "ler reacoes" on public.reactions;
create policy "ler reacoes"
  on public.reactions for select to anon
  using (true);

drop policy if exists "enviar reacao" on public.reactions;
create policy "enviar reacao"
  on public.reactions for insert to anon
  with check (true);

-- ============================================================
-- VISUALIZAÇÕES POR CAPÍTULO
-- ============================================================
create table if not exists public.views (
  id         bigint generated always as identity primary key,
  chapter_id text        not null check (chapter_id ~ '^[A-Za-z0-9_-]{1,20}$'),
  created_at timestamptz not null default now()
);

create index if not exists views_chapter_idx on public.views (chapter_id);

alter table public.views enable row level security;

revoke all on public.views from anon, authenticated;
grant select on public.views to anon;
grant insert (chapter_id) on public.views to anon;

drop policy if exists "ler views" on public.views;
create policy "ler views"
  on public.views for select to anon
  using (true);

drop policy if exists "registrar view" on public.views;
create policy "registrar view"
  on public.views for insert to anon
  with check (true);

-- ============================================================
-- RESPOSTAS DA AUTORA (uma única conta; vale para todas as histórias)
-- ============================================================
-- Antes de rodar: crie o usuário da autora (Authentication -> Users -> Add user) e
-- marque-o como autora com o comando comentado no fim deste bloco.
-- Depois, em Authentication -> Sign In / Providers, DESLIGUE "Allow new users to sign up".
-- Os leitores continuam comentando sem login (role anon), como antes.

alter table public.comments
  add column if not exists parent_id bigint references public.comments(id) on delete cascade,
  add column if not exists is_author boolean not null default false;

create index if not exists comments_parent_idx on public.comments (parent_id);

-- Resposta só existe se for da autora
alter table public.comments drop constraint if exists comments_reply_only_author;
alter table public.comments
  add constraint comments_reply_only_author check (parent_id is null or is_author);

-- Quem é a autora? Lido do token (app_metadata só pode ser alterado por você, no painel/SQL;
-- NÃO use user_metadata, que o próprio usuário consegue editar).
create or replace function public.is_site_author()
returns boolean
language sql stable
set search_path = ''
as $$
  select coalesce((auth.jwt() -> 'app_metadata' ->> 'role') = 'author', false);
$$;

-- Uma camada só: o pai tem que ser um comentário raiz, do mesmo capítulo e do mesmo parágrafo
create or replace function public.comments_check_reply()
returns trigger
language plpgsql
set search_path = ''
as $$
declare p public.comments;
begin
  if new.parent_id is null then return new; end if;
  select * into p from public.comments where id = new.parent_id;
  if not found
     or p.parent_id is not null
     or p.chapter_id <> new.chapter_id
     or p.paragraph_index <> new.paragraph_index then
    raise exception 'resposta invalida';
  end if;
  return new;
end;
$$;

drop trigger if exists comments_check_reply on public.comments;
create trigger comments_check_reply
  before insert on public.comments
  for each row execute function public.comments_check_reply();

-- Permissões do usuário logado (role authenticated). O leitor (anon) NÃO ganha parent_id/is_author.
grant select on public.comments to authenticated;
grant insert (chapter_id, paragraph_index, author, body, parent_id, is_author) on public.comments to authenticated;
grant delete on public.comments to authenticated;

drop policy if exists "logado le comentarios" on public.comments;
create policy "logado le comentarios"
  on public.comments for select to authenticated
  using (true);

drop policy if exists "autora responde" on public.comments;
create policy "autora responde"
  on public.comments for insert to authenticated
  with check (public.is_site_author() and is_author and parent_id is not null);

drop policy if exists "autora apaga" on public.comments;
create policy "autora apaga"
  on public.comments for delete to authenticated
  using (public.is_site_author());

-- Marcar a conta como autora (troque o e-mail e rode UMA vez, depois de criar o usuário):
-- update auth.users
--   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"author"}'::jsonb
--   where email = 'email-da-autora@exemplo.com';
-- (a autora precisa sair e entrar de novo no site para o token novo trazer o papel)
