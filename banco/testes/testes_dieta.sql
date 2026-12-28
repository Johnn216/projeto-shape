-- Testes da dieta por alimento (migração 006_dieta_por_alimento).
-- Mesmo esquema dos outros testes: um bloco só, que termina com um erro de propósito.
-- O erro desfaz tudo e a mensagem traz o resultado, uma linha por teste ("ok" ou "FALHA").
do $t$
declare
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  res text[] := '{}';
  v_n int;
  v_m int;
  v_st text;
  v_caso text[];
  ea constant text := 'teste.dieta.a@exemplo.invalid';
  eb constant text := 'teste.dieta.b@exemplo.invalid';
begin
  -- 01 permissões: visitante não toca em nada; quem está logado só lê o domínio e mexe nas próprias tabelas
  select count(*) into v_n from unnest(array['tb_tipo_refeicao', 'tb_cardapio_item', 'tb_preferencia_dieta']) t
   where has_table_privilege('anon', 'public.' || t, 'select') or has_table_privilege('anon', 'public.' || t, 'insert')
      or has_table_privilege('authenticated', 'public.' || t, 'truncate');
  res := res || (case when v_n = 0
      and has_table_privilege('authenticated', 'public.tb_tipo_refeicao', 'select')
      and not has_table_privilege('authenticated', 'public.tb_tipo_refeicao', 'insert')
      and not has_table_privilege('authenticated', 'public.tb_tipo_refeicao', 'update')
      and not has_table_privilege('authenticated', 'public.tb_tipo_refeicao', 'delete')
      and has_table_privilege('authenticated', 'public.tb_cardapio_item', 'select, insert, update, delete')
      and has_table_privilege('authenticated', 'public.tb_preferencia_dieta', 'select, insert, update, delete')
    then 'ok    ' else 'FALHA ' end || '01 visitante sem acesso; logado só lê o domínio e mexe nas tabelas da dieta');

  -- 02 RLS ligada e uma política por tabela
  select count(*) into v_n from pg_class c where c.oid in ('public.tb_tipo_refeicao'::regclass, 'public.tb_cardapio_item'::regclass, 'public.tb_preferencia_dieta'::regclass) and c.relrowsecurity;
  select count(*) into v_m from pg_policies p where p.schemaname = 'public' and p.roles = '{authenticated}'
     and ((p.tablename = 'tb_tipo_refeicao' and p.cmd = 'SELECT') or (p.tablename in ('tb_cardapio_item', 'tb_preferencia_dieta') and p.cmd = 'ALL' and p.qual like '%auth.uid()%' and p.with_check like '%auth.uid()%'));
  res := res || (case when v_n = 3 and v_m = 3 then 'ok    ' else 'FALHA ' end || '02 RLS ligada nas três tabelas, com política só para quem está logado');

  -- preparo: duas contas convidadas
  insert into privado.tb_convite (email) values (ea), (eb);
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
  values (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', ea, 'x', now(), now()),
         (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', eb, 'x', now(), now());

  -- a partir daqui: pessoa A
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_a::text, true);
  set local role authenticated;

  -- 03 as seis refeições do dia, na ordem
  select count(*) into v_n from public.tb_tipo_refeicao;
  res := res || (case when v_n = 6 and (select string_agg(t.tipo_refeicao_id, ',' order by t.ordem) from public.tb_tipo_refeicao t) = 'cafe,lanche_manha,almoco,lanche_tarde,jantar,ceia'
                 then 'ok    ' else 'FALHA ' end || '03 seis tipos de refeição, do café à ceia');

  -- 04 a pessoa grava o cardápio, as preferências e o que comeu; a conta entra sozinha (auth.uid())
  insert into public.tb_preferencia_dieta (refeicoes_dia, alimentos_excluidos, variacao) values (4, array['#whey', 'figado'], 3);
  insert into public.tb_cardapio_item (tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem)
  values ('almoco', 'arroz_branco', 'colher_sopa', 6, 1), ('almoco', 'feijao_carioca', 'concha', 0.5, 2), ('jantar', 'frango_peito', 'g', 150, 1);
  insert into public.tb_refeicao (data_refeicao, descricao, kcal, proteina_g, carboidrato_g, gordura_g, tipo_refeicao_id, alimento_id, medida_id, quantidade, gramas)
  values (current_date, 'Arroz branco cozido · 6 colheres de sopa', 192, 3.8, 42.2, 0.3, 'almoco', 'arroz_branco', 'colher_sopa', 6, 150);
  insert into public.tb_refeicao (data_refeicao, descricao, kcal, proteina_g) values (current_date, 'Marmita da vó', 700, 40);
  select count(*) into v_n from public.tb_cardapio_item where usuario_id = v_a;
  select count(*) into v_m from public.tb_refeicao where usuario_id = v_a and ((alimento_id is not null and gramas = 150) or (alimento_id is null and tipo_refeicao_id is null));
  res := res || (case when v_n = 3 and v_m = 2 and (select p.alimentos_excluidos from public.tb_preferencia_dieta p where p.usuario_id = v_a) = array['#whey', 'figado']
                 then 'ok    ' else 'FALHA ' end || '04 grava cardápio, preferências, refeição por alimento e refeição escrita à mão');

  -- 05 uma linha de preferência por pessoa: repetir falha, e o "gravar por cima" do app funciona
  v_n := 0;
  begin
    insert into public.tb_preferencia_dieta (refeicoes_dia) values (5);
  exception when unique_violation then v_n := 1;
  end;
  insert into public.tb_preferencia_dieta (usuario_id, refeicoes_dia) values (v_a, 5) on conflict (usuario_id) do update set refeicoes_dia = excluded.refeicoes_dia;
  res := res || (case when v_n = 1 and (select p.refeicoes_dia from public.tb_preferencia_dieta p) = 5 then 'ok    ' else 'FALHA ' end || '05 uma preferência por pessoa, e gravar de novo atualiza a mesma linha');

  -- 06 valores inválidos são recusados
  v_n := 0;
  foreach v_caso slice 1 in array array[
    ['23514', $$insert into public.tb_cardapio_item (tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem) values ('almoco', 'x', 'cs', 0, 1)$$],
    ['23514', $$insert into public.tb_cardapio_item (tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem) values ('almoco', 'x', 'g', 5001, 1)$$],
    ['23514', $$insert into public.tb_cardapio_item (tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem) values ('almoco', 'x', 'cs', 1, 100)$$],
    ['23514', $$insert into public.tb_cardapio_item (tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem) values ('almoco', '', 'cs', 1, 1)$$],
    ['23503', $$insert into public.tb_cardapio_item (tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem) values ('brunch', 'x', 'cs', 1, 1)$$],
    ['23514', $$update public.tb_preferencia_dieta set refeicoes_dia = 7$$],
    ['23514', $$update public.tb_preferencia_dieta set refeicoes_dia = 2$$],
    ['23514', $$update public.tb_preferencia_dieta set variacao = 1000$$],
    ['23514', $$update public.tb_preferencia_dieta set alimentos_excluidos = (select array_agg('a' || i) from generate_series(1, 201) i)$$],
    ['23514', $$insert into public.tb_refeicao (data_refeicao, descricao, kcal, proteina_g, alimento_id) values (current_date, 'Sem medida', 100, 5, 'arroz_branco')$$],
    ['23514', $$insert into public.tb_refeicao (data_refeicao, descricao, kcal, proteina_g, alimento_id, medida_id, quantidade, gramas) values (current_date, 'Demais', 100, 5, 'x', 'g', 5001, 5000)$$],
    ['23503', $$insert into public.tb_refeicao (data_refeicao, descricao, kcal, proteina_g, tipo_refeicao_id) values (current_date, 'Tipo errado', 100, 5, 'brunch')$$],
    ['42501', $$insert into public.tb_tipo_refeicao (tipo_refeicao_id, nome, ordem) values ('brunch', 'Brunch', 7)$$],
    ['42501', $$delete from public.tb_tipo_refeicao$$]
  ] loop
    begin
      execute v_caso[2];
    exception when others then
      get stacked diagnostics v_st = returned_sqlstate;
      if v_st = v_caso[1] then v_n := v_n + 1; end if;
    end;
  end loop;
  res := res || (case when v_n = 14 then 'ok    ' else 'FALHA ' end || '06 quantidade, ordem, tipo, preferências e alimento pela metade são recusados (' || v_n || '/14)');

  -- a partir daqui: pessoa B
  reset role;
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_b::text, true);
  set local role authenticated;

  -- 07 B não enxerga nada de A
  select (select count(*) from public.tb_cardapio_item) + (select count(*) from public.tb_preferencia_dieta) + (select count(*) from public.tb_refeicao) into v_n;
  res := res || (case when v_n = 0 then 'ok    ' else 'FALHA ' end || '07 uma pessoa não enxerga o cardápio, as preferências nem as refeições da outra');

  -- 08 B não grava, não altera e não apaga nada de A
  v_n := 0;
  foreach v_caso slice 1 in array array[
    ['42501', format($$insert into public.tb_cardapio_item (usuario_id, tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem) values (%L, 'almoco', 'x', 'cs', 1, 9)$$, v_a)],
    ['42501', format($$insert into public.tb_preferencia_dieta (usuario_id) values (%L)$$, v_a)]
  ] loop
    begin
      execute v_caso[2];
    exception when others then
      get stacked diagnostics v_st = returned_sqlstate;
      if v_st = v_caso[1] then v_n := v_n + 1; end if;
    end;
  end loop;
  update public.tb_cardapio_item set quantidade = 99;
  update public.tb_preferencia_dieta set refeicoes_dia = 3;
  delete from public.tb_cardapio_item;
  delete from public.tb_preferencia_dieta;
  reset role;
  res := res || (case when v_n = 2
      and (select count(*) from public.tb_cardapio_item c where c.usuario_id = v_a and c.quantidade <> 99) = 3
      and (select p.refeicoes_dia from public.tb_preferencia_dieta p where p.usuario_id = v_a) = 5
    then 'ok    ' else 'FALHA ' end || '08 uma pessoa não grava, não altera e não apaga o que é da outra');

  -- 09 apagar a conta leva junto o cardápio e as preferências
  delete from auth.users where id = v_a;
  select (select count(*) from public.tb_cardapio_item c where c.usuario_id = v_a) + (select count(*) from public.tb_preferencia_dieta p where p.usuario_id = v_a)
       + (select count(*) from public.tb_refeicao r where r.usuario_id = v_a) into v_n;
  res := res || (case when v_n = 0 then 'ok    ' else 'FALHA ' end || '09 apagar a conta apaga o cardápio, as preferências e as refeições dela');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%',
    (select count(*) from unnest(res) x where x like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end
$t$;
