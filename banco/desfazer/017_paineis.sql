-- Desfaz a 017; a 010 continua. Apaga só as respostas às decisões prontas: elas voltam a aparecer se a 017 entrar de novo. O que foi publicado por elas fica: é uma prescrição comum.
-- Rode antes de desfazer a 010.
drop function public.fn_prof_painel, public.fn_prof_decidir, public.fn_prescricao_ajustar;
drop trigger tg_esquece_decisoes on privado.tb_vinculo;
drop function privado.fn_esquece_decisoes();
drop function privado.fn_pausas(uuid, date);
drop table privado.tb_decisao;
update privado.tb_permissao set descricao = 'Treinos, cargas, cardio e as notas que você escreve neles.' where permissao_id = 'execucao.ver';
notify pgrst, 'reload schema';
