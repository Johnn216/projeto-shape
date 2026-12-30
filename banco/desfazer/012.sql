-- Desfaz a migração 012. Nenhum registro da pessoa se perde: saem só as anotações do que mudou, e o app volta a baixar a conta inteira.
begin;
do $$ declare t text; begin
  for t in select tabela from privado.tb_mudanca_tabela loop
    execute format('drop trigger if exists tg_mudanca_i on public.%1$I; drop trigger if exists tg_mudanca_u on public.%1$I; drop trigger if exists tg_mudanca_d on public.%1$I', t);
  end loop;
end $$;
select cron.unschedule('limpar-mudancas');
drop function public.fn_mudancas(bigint, uuid);
drop function privado.fn_limpa_mudancas(interval);
drop function privado.fn_liga_mudancas(text);
drop function privado.fn_anota_mudanca();
drop table privado.tb_mudanca, privado.tb_mudanca_tabela, privado.tb_mudanca_estado;
notify pgrst, 'reload schema';
commit;
