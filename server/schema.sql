-- Schema do Postgres proprio no jarvis (substitui o supabase/setup.sql).
-- Sem RLS/policies: quem decide quem pode escrever o que agora e o codigo
-- em server/editor-api.js, nao mais o banco.
-- Rodar uma vez: psql -U siteerror_app -d siteerror -h localhost -f server/schema.sql

create table if not exists comments (
  id              bigserial primary key,
  chapter_id      text        not null check (chapter_id ~ '^[A-Za-z0-9_-]{1,20}$'),
  paragraph_index integer     not null default -1,
  author          text        not null check (char_length(author) between 1 and 50),
  body            text        not null check (char_length(body) between 1 and 2000),
  approved        boolean     not null default true,
  parent_id       bigint      references comments(id) on delete cascade,
  is_author       boolean     not null default false,
  created_at      timestamptz not null default now(),
  constraint comments_reply_only_author check (parent_id is null or is_author)
);

create index if not exists comments_chapter_idx on comments (chapter_id, paragraph_index, created_at);
create index if not exists comments_parent_idx on comments (parent_id);

-- Uma camada so: o pai tem que ser um comentario raiz, do mesmo capitulo e do mesmo paragrafo
create or replace function comments_check_reply()
returns trigger
language plpgsql
as $$
declare p comments;
begin
  if new.parent_id is null then return new; end if;
  select * into p from comments where id = new.parent_id;
  if not found
     or p.parent_id is not null
     or p.chapter_id <> new.chapter_id
     or p.paragraph_index <> new.paragraph_index then
    raise exception 'resposta invalida';
  end if;
  return new;
end;
$$;

drop trigger if exists comments_check_reply on comments;
create trigger comments_check_reply
  before insert on comments
  for each row execute function comments_check_reply();

create table if not exists reactions (
  id         bigserial primary key,
  chapter_id text        not null check (chapter_id ~ '^[A-Za-z0-9_-]{1,20}$'),
  emoji      text        not null check (emoji in ('💔','😭','👀','🔥','🥺','❤️')),
  created_at timestamptz not null default now()
);

create index if not exists reactions_chapter_idx on reactions (chapter_id, emoji);

-- Contas com acesso de autora (login proprio, sem Supabase).
create table if not exists users (
  id            bigserial primary key,
  email         text        not null unique check (char_length(email) between 3 and 100),
  password_hash text       not null,
  name          text        not null default 'Autora',
  created_at    timestamptz not null default now()
);

create table if not exists sessions (
  token      text        primary key,
  user_id    bigint      not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index if not exists sessions_user_idx on sessions (user_id);

create table if not exists views (
  id         bigserial primary key,
  chapter_id text        not null check (chapter_id ~ '^[A-Za-z0-9_-]{1,20}$'),
  created_at timestamptz not null default now()
);

create index if not exists views_chapter_idx on views (chapter_id);

-- ============================================================
-- Computador da Lorena: sistema de arquivos simulado (terminal,
-- gerenciador de arquivos e VS Code leem tudo daqui).
-- ============================================================
create table if not exists pc_arquivos (
  id             bigserial primary key,
  pasta_pai      bigint references pc_arquivos(id) on delete cascade,
  nome           text    not null check (char_length(nome) between 1 and 80),
  tipo           text    not null check (tipo in ('pasta', 'texto', 'imagem')),
  conteudo       text,          -- usado quando tipo = 'texto'
  caminho_imagem text,          -- usado quando tipo = 'imagem' (ex.: img/computador/fotos/x.jpg)
  ordem          integer not null default 0,
  created_at     timestamptz not null default now(),
  constraint pc_arquivos_nome_unico_na_pasta unique (pasta_pai, nome)
);

create index if not exists pc_arquivos_pasta_idx on pc_arquivos (pasta_pai, ordem);

-- Diario: abas por pessoa, cada uma com uma lista de entradas, cada entrada com paginas
create table if not exists pc_diario_autores (
  id    bigserial primary key,
  nome  text    not null unique check (char_length(nome) between 1 and 40),
  ordem integer not null default 0
);

create table if not exists pc_diario_entradas (
  id       bigserial primary key,
  autor_id bigint  not null references pc_diario_autores(id) on delete cascade,
  data     text,                       -- ex.: "02-16-1996"
  titulo   text    not null default '',
  paginas  text[]  not null default '{}',
  ordem    integer not null default 0
);

create index if not exists pc_diario_entradas_autor_idx on pc_diario_entradas (autor_id, ordem);
