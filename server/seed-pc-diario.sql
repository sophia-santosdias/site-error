-- Entradas de exemplo do Diario, todas com data de 2016 como titulo
-- (trocar o titulo e as paginas pelo conteudo real depois).
-- Rodar no jarvis: psql -U siteerror_app -d siteerror -h localhost -f server/seed-pc-diario.sql

insert into pc_diario_autores (nome, ordem) values
  ('Lorena', 1)
on conflict (nome) do nothing;

insert into pc_diario_entradas (autor_id, data, titulo, paginas, ordem)
select a.id, v.data, v.data, array['PLACEHOLDER - trocar pelo texto real'], v.ordem
from pc_diario_autores a
cross join (values
  ('01-05-2016', 1),
  ('03-11-2016', 2),
  ('05-08-2016', 3),
  ('07-22-2016', 4),
  ('09-30-2016', 5),
  ('11-14-2016', 6)
) as v(data, ordem)
where a.nome = 'Lorena'
on conflict do nothing;
