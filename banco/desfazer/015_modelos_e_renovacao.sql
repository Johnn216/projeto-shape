-- Desfaz a 015; a 010 continua. Apaga os modelos de dieta. O que já foi renovado fica: é uma prescrição comum.
-- Rode antes de desfazer a 010. Para se houver modelo guardado, a não ser com: set shape.perder_dados = 'sim';
do $$ declare n bigint; begin
  select count(*) into n from privado.tb_modelo_dieta;
  if n > 0 and coalesce(current_setting('shape.perder_dados', true), '') <> 'sim' then raise exception 'Nada foi desfeito. Modelos de dieta que se perderiam: %', n; end if;
end $$;
drop function public.fn_modelos_dieta, public.fn_modelo_dieta_salvar, public.fn_modelo_dieta_apagar, public.fn_prescricao_renovar;
drop table privado.tb_modelo_dieta;
notify pgrst, 'reload schema';
