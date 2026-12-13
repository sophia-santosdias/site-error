-- Conteudo de exemplo do Diario (trocar pelas entradas reais depois).
-- Rodar no jarvis: psql -U siteerror_app -d siteerror -h localhost -f server/seed-pc-diario.sql

insert into pc_diario_autores (nome, ordem) values
  ('PLACEHOLDER-autora', 1)
on conflict (nome) do nothing;

insert into pc_diario_entradas (autor_id, data, titulo, paginas, ordem)
select id, 'PLACEHOLDER-data', 'PLACEHOLDER-titulo',
  array['PLACEHOLDER - trocar pelo texto real da pagina 1', 'PLACEHOLDER - pagina 2'],
  1
from pc_diario_autores where nome = 'PLACEHOLDER-autora';
