-- Desfaz a migração 021. Os horários de deitar e de acordar que as pessoas anotaram se perdem (as horas de sono ficam), então para e avisa se houver algum.
-- Para seguir mesmo assim: set shape.perder_dados = 'sim'; antes deste arquivo. As escolhas dos três lembretes novos saem junto.
-- A água de cada dia fica: o total já está em tb_medicao, como antes. Só se perde a lista dos goles.
-- Rode antes do desfazer da 012.
begin;
do $$ declare n bigint; begin
  select count(*) into n from public.tb_medicao where indicador_id in ('deitou_min', 'acordou_min');
  if n > 0 and coalesce(current_setting('shape.perder_dados', true), '') <> 'sim' then raise exception 'Nada foi desfeito. Registros que se perderiam: horários de sono: %', n; end if;
end $$;
drop trigger tg_medicao_agua on public.tb_medicao;
drop trigger tg_medicao_agua_vez on public.tb_medicao;
drop table public.tb_agua;
drop function privado.fn_vez_da_agua(), privado.fn_agua_mudou(), privado.fn_total_agua_mudou(), privado.fn_grava_total_agua(uuid, date), privado.fn_total_agua(uuid, date);
delete from privado.tb_mudanca_tabela where tabela = 'tb_agua';
delete from privado.tb_mudanca where tabela = 'tb_agua';
drop function privado.fn_avisos_devidos(timestamptz);
alter function privado.fn_avisos_de_sempre(timestamptz) rename to fn_avisos_devidos;
delete from privado.tb_aviso_enviado where tipo_aviso_id in ('agua_manha', 'agua_tarde', 'dormir');
delete from public.tb_aviso where tipo_aviso_id in ('agua_manha', 'agua_tarde', 'dormir');
delete from public.tb_tipo_aviso where tipo_aviso_id in ('agua_manha', 'agua_tarde', 'dormir');
delete from public.tb_medicao where indicador_id in ('deitou_min', 'acordou_min');
delete from public.tb_indicador where indicador_id in ('deitou_min', 'acordou_min');
do $$ begin if to_regclass('privado.tb_mudanca_estado') is not null then update privado.tb_mudanca_estado set epoca = gen_random_uuid(); end if; end $$;
notify pgrst, 'reload schema';
commit;
