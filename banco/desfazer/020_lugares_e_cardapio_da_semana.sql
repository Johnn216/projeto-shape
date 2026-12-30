-- Desfaz a 020. Os treinos ficam; some só em que lugar cada um foi feito. No cardápio da semana, fica o dia de menor número, valendo todos os dias.
-- Para se houver lugar ou cardápio da semana, a não ser com: set shape.perder_dados = 'sim';
do $$ declare v_l bigint; v_c bigint; begin
  select count(*) into v_l from public.tb_lugar; select count(*) into v_c from public.tb_cardapio_item where dia_semana is not null;
  if v_l + v_c > 0 and coalesce(current_setting('shape.perder_dados', true), '') <> 'sim' then raise exception 'Nada foi desfeito. Lugares de treino que se perderiam: %. Itens de cardápio da semana: %', v_l, v_c; end if;
end $$;
delete from public.tb_cardapio_item i where i.dia_semana is not null
  and i.dia_semana <> (select min(x.dia_semana) from public.tb_cardapio_item x where x.usuario_id = i.usuario_id);
do $$ declare v_f regprocedure; begin
  for v_f in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace s on s.oid = p.pronamespace where s.nspname in ('public', 'privado') and p.prokind = 'f' and p.prosrc like '%''ordem'', ordem, ''dia_semana'', dia_semana)) from public.tb_cardapio_item%' loop
    execute replace(pg_catalog.pg_get_functiondef(v_f), '''ordem'', ordem, ''dia_semana'', dia_semana)) from public.tb_cardapio_item', '''ordem'', ordem)) from public.tb_cardapio_item');
  end loop;
end $$;
alter table public.tb_cardapio_item drop column dia_semana;
alter table public.tb_preferencia_dieta drop column gastar_pouco;
alter table public.tb_preferencia_treino drop column lugar_id;
alter table public.tb_sessao drop column lugar_id;
drop table public.tb_lugar;
do $$ begin if to_regclass('privado.tb_mudanca_tabela') is not null then delete from privado.tb_mudanca_tabela where tabela = 'tb_lugar'; update privado.tb_mudanca_estado set epoca = gen_random_uuid(); end if; end $$;
notify pgrst, 'reload schema';
