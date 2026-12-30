-- Desfaz 011 e 010. Apaga vínculos, prescrições, recados e consentimentos; nenhuma tabela dos alunos é tocada.
-- Para se houver vínculo ou prescrição, a não ser com: set shape.perder_dados = 'sim';
do $$ declare n bigint; begin
  select (select count(*) from privado.tb_vinculo) + (select count(*) from privado.tb_prescricao) into n;
  if n > 0 and coalesce(current_setting('shape.perder_dados', true), '') <> 'sim' then raise exception 'Nada foi desfeito. Vínculos e prescrições que se perderiam: %', n; end if;
end $$;
drop function public.fn_excluir_minha_conta, public.fn_dona_profissional, public.fn_dona_suspender, public.fn_dona_profissionais, public.fn_meus_papeis, public.fn_prof_convidar, public.fn_prof_convites, public.fn_prof_cancelar_convite, public.fn_prof_alunos, public.fn_aluno_dados, public.fn_convite_ver, public.fn_convite_aceitar, public.fn_meus_profissionais, public.fn_vinculo_permissoes, public.fn_vinculo_encerrar, public.fn_meus_acessos, public.fn_prescricao_salvar, public.fn_prescricao_publicar, public.fn_prescricao_descartar, public.fn_prescricoes, public.fn_prescricao_responder, public.fn_equipe_recados, public.fn_equipe_escrever;
drop table privado.tb_papel, privado.tb_permissao, privado.tb_papel_permissao, privado.tb_profissional, privado.tb_profissional_papel, privado.tb_convite_vinculo, privado.tb_codigo_errado, privado.tb_vinculo, privado.tb_vinculo_permissao, privado.tb_consentimento, privado.tb_acesso_dia, privado.tb_prescricao, privado.tb_recado_equipe cascade;
drop function privado.fn_so_acrescenta, privado.fn_prescricao_fixa, privado.fn_eu, privado.fn_vinculo_com, privado.fn_anota_acesso, privado.fn_exige, privado.fn_exige_dona, privado.fn_grava_permissoes, privado.fn_limpa_convites, privado.fn_exercicios, privado.fn_acha_convite, privado.fn_resumo_prescricao, privado.fn_resposta_ate;
notify pgrst, 'reload schema';
