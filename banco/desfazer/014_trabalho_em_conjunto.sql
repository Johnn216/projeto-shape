-- Desfaz a 014; a 010 e a 013 continuam. Só se perde a marca de "já vi" das mudanças dos colegas: nada do aluno é tocado.
-- Rode antes de desfazer a 013 ou a 010.
drop function public.fn_prof_equipe, public.fn_equipe_vista, public.fn_convite_aceitar_passando, privado.fn_numeros;
drop table privado.tb_equipe_visto;
update privado.tb_permissao set descricao = 'Trocar recados com você e com o outro profissional. Você lê todos.' where permissao_id = 'equipe.conversar';
notify pgrst, 'reload schema';
