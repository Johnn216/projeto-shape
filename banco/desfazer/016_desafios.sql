-- Desfaz a 016. Apaga os desafios, os recados e as pausas deles; nenhuma tabela da conta das pessoas é tocada: os treinos continuam.
-- Rode antes de desfazer a 010. Para se houver desafio criado, a não ser com: set shape.perder_dados = 'sim';
do $$ declare n bigint; f regprocedure; begin
  select count(*) from privado.tb_desafio into n;
  if n > 0 and coalesce(current_setting('shape.perder_dados', true), '') <> 'sim' then raise exception 'Nada foi desfeito. Desafios que se perderiam: %', n; end if;
  drop table privado.tb_desafio_tirado, privado.tb_desafio_recado, privado.tb_desafio_reacao, privado.tb_desafio_pausa, privado.tb_desafio_alvo, privado.tb_desafio_participante, privado.tb_desafio_equipe, privado.tb_desafio;
  for f in select p.oid::regprocedure from pg_catalog.pg_proc p where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace) and p.proname like 'fn\_desafio%' loop execute format('drop function %s', f); end loop;
end $$;
notify pgrst, 'reload schema';
