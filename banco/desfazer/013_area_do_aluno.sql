-- Desfaz a 013; a 010 continua. Apaga as fichas, a marca de recado lido, a da dieta em uso e os cardápios de antes; nenhuma tabela dos alunos é tocada.
-- Rode antes de desfazer a 010. Para se houver ficha ou cardápio guardado, a não ser com: set shape.perder_dados = 'sim';
do $$ declare n bigint; begin
  select (select count(*) from privado.tb_ficha) + (select count(*) from privado.tb_cardapio_guardado) into n;
  if n > 0 and coalesce(current_setting('shape.perder_dados', true), '') <> 'sim' then raise exception 'Nada foi desfeito. Fichas e cardápios que se perderiam: %', n; end if;
end $$;
drop function public.fn_ficha, public.fn_ficha_salvar, public.fn_ficha_aluno, public.fn_aluno_novidades, public.fn_prof_recados_novos, public.fn_equipe_lido, public.fn_cardapio_guardar, public.fn_cardapios_guardados, public.fn_dieta_usar;
drop trigger tg_dieta_aplicada on privado.tb_prescricao;
drop function privado.fn_dieta_aplicada;
drop table privado.tb_ficha, privado.tb_recado_lido, privado.tb_cardapio_guardado, privado.tb_dieta_em_uso;
update privado.tb_permissao set descricao = 'O plano em uso: dias, exercícios, séries e descansos.' where permissao_id = 'treino.ver';
update privado.tb_permissao set descricao = 'Dor por região, sono, água, passos, fechamento da semana e batimentos.' where permissao_id = 'saude.ver';
update privado.tb_permissao set descricao = 'O cardápio em uso, o que você não come e as metas de calorias e proteína.' where permissao_id = 'dieta.ver';
notify pgrst, 'reload schema';
