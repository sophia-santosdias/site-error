-- Conteudo inicial do computador da Lorena (pastas/arquivos raiz).
-- Rodar no jarvis: psql -U siteerror_app -d siteerror -h localhost -f server/seed-pc-arquivos.sql
-- Seguro rodar de novo (on conflict não duplica).

insert into pc_arquivos (pasta_pai, nome, tipo, ordem) values
  (null, 'imagens', 'pasta', 1),
  (null, 'diario', 'pasta', 2),
  (null, 'vscode', 'pasta', 3)
on conflict (pasta_pai, nome) do nothing;
