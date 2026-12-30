-- Testes da 020: lugares de treino e cardápio da semana. Um bloco só, que termina com um erro de propósito: o erro desfaz tudo e traz o resultado.
create or replace function pg_temp.como(p uuid, q text, papel text default 'authenticated') returns text language plpgsql as $$
declare r text; st text;
begin
  perform set_config('request.jwt.claims', json_build_object('sub', p, 'role', papel)::text, true); perform set_config('request.jwt.claim.sub', coalesce(p::text, ''), true); execute format('set local role %I', papel);
  begin execute q into r; exception when others then get stacked diagnostics st = returned_sqlstate; r := 'erro:' || st; end;
  reset role; return r;
end $$;
do $t$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); l uuid := gen_random_uuid(); res text[] := '{}'; x text; n int; q text; ruins int := 0; desde bigint; ep uuid;
begin
  insert into privado.tb_convite (email) values ('teste.lugar.a@exemplo.invalid'), ('teste.lugar.b@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
  values (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teste.lugar.a@exemplo.invalid', 'x', now(), now()),
         (b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teste.lugar.b@exemplo.invalid', 'x', now(), now());

  res := res || (case when not has_table_privilege('anon', 'public.tb_lugar', 'select') and not has_table_privilege('authenticated', 'public.tb_lugar', 'truncate') and has_table_privilege('authenticated', 'public.tb_lugar', 'select, insert, update, delete')
    and (select relrowsecurity from pg_class where oid = 'public.tb_lugar'::regclass) and (select count(*) from pg_policies where tablename = 'tb_lugar' and cmd = 'ALL' and qual like '%auth.uid()%' and with_check like '%auth.uid()%') = 1
    then 'ok    ' else 'FALHA ' end || '01 visitante sem acesso, RLS ligada e uma política de dono');

  x := pg_temp.como(a, format($q$insert into public.tb_lugar (lugar_id, nome, tipo, equipamentos, halteres_kg, barra_max_kg) values (%L, 'Casa', 'casa', '{peso_corporal,halter,banco}', '{2.268,5,10}', 60) returning usuario_id$q$, l));
  res := res || (case when x = a::text then 'ok    ' else 'FALHA ' end || '02 a pessoa cria o lugar e a conta entra sozinha');
  res := res || (case when pg_temp.como(b, 'select count(*) from public.tb_lugar') = '0' and pg_temp.como(b, format('update public.tb_lugar set nome = ''x'' where lugar_id = %L returning 1', l)) is null
    and pg_temp.como(b, format('insert into public.tb_lugar (usuario_id, nome) values (%L, ''x'') returning 1', a)) = 'erro:42501' and pg_temp.como(null, 'select count(*) from public.tb_lugar', 'anon') = 'erro:42501'
    then 'ok    ' else 'FALHA ' end || '03 outra conta não vê, não muda e não cria em nome dela');

  foreach q in array array[
    $q$insert into public.tb_lugar (nome) values ('   ') returning 1$q$, $q$insert into public.tb_lugar (nome, tipo) values ('a', 'praia') returning 1$q$, $q$insert into public.tb_lugar (nome, barra_kg) values ('a', -1) returning 1$q$,
    $q$insert into public.tb_lugar (nome, barra_max_kg) values ('a', 0) returning 1$q$, $q$insert into public.tb_lugar (nome, halteres_kg) values ('a', '{5,0}') returning 1$q$, $q$insert into public.tb_lugar (nome, halteres_kg) values ('a', '{5,null}') returning 1$q$,
    $q$insert into public.tb_lugar (nome, kettlebells_kg) values ('a', '{500}') returning 1$q$, $q$insert into public.tb_lugar (nome, anilhas_kg) values ('a', '{}') returning 1$q$,
    $q$insert into public.tb_cardapio_item (tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem, dia_semana) values ('almoco', 'x', 'g', 1, 1, 7) returning 1$q$] loop
    if pg_temp.como(a, q) is distinct from 'erro:23514' then ruins := ruins + 1; end if;
  end loop;
  res := res || (case when ruins = 0 then 'ok    ' else 'FALHA ' end || '04 nove valores inválidos recusados' || case when ruins > 0 then ' (passaram: ' || ruins || ')' else '' end);

  x := pg_temp.como(a, format('insert into public.tb_sessao (nome, data_sessao, iniciada_em, lugar_id) values (''Livre'', current_date, now(), %L) returning 1', l)); q := pg_temp.como(a, 'insert into public.tb_sessao (nome, data_sessao, iniciada_em, lugar_id) values (''Livre'', current_date - 1, now(), gen_random_uuid()) returning 1');
  res := res || (case when x = '1' and q = '1' then 'ok    ' else 'FALHA ' end || '05 o treino guarda o lugar, e um lugar que ainda não chegou não impede o treino de ser salvo ' || coalesce(x, '-') || ' ' || coalesce(q, '-'));
  x := pg_temp.como(a, format('insert into public.tb_preferencia_treino (lugar_id) values (%L) returning lugar_id', l));
  res := res || (case when x = l::text then 'ok    ' else 'FALHA ' end || '06 a preferência guarda onde a pessoa treina agora');

  x := pg_temp.como(a, $q$with i as (insert into public.tb_cardapio_item (tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem, dia_semana) values ('almoco', 'arroz', 'g', 100, 1, 0), ('almoco', 'macarrao', 'g', 100, 1, 6) returning 1) select count(*) from i$q$);
  q := pg_temp.como(a, $q$insert into public.tb_cardapio_item (tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem) values ('cafe', 'pao', 'g', 50, 1) returning coalesce(dia_semana::text, 'todo dia')$q$);
  res := res || (case when x = '2' and q = 'todo dia' and pg_temp.como(a, 'insert into public.tb_preferencia_dieta (refeicoes_dia) values (4) returning gastar_pouco') = 'false' then 'ok    ' else 'FALHA ' end || '07 item com dia da semana, item de todo dia e gastar pouco desligado');

  select count(*) into n from pg_proc p join pg_namespace s on s.oid = p.pronamespace where s.nspname in ('public', 'privado') and p.prosrc like '%''dia_semana'', dia_semana)) from public.tb_cardapio_item where usuario_id = p_aluno%';
  res := res || (case when n = 1 then 'ok    ' else 'FALHA ' end || '08 quem acompanha a dieta recebe o dia de cada item');

  select count(*) into n from privado.tb_mudanca m where m.usuario_id = a and m.tabela = 'tb_lugar';
  res := res || (case when n = 1 and pg_temp.como(a, 'select (public.fn_mudancas()->''tabelas'')::jsonb ? ''tb_lugar''') = 'true' then 'ok    ' else 'FALHA ' end || '09 o lugar entra no "baixar só o que mudou"');

  delete from auth.users where id = a; select count(*) into n from public.tb_lugar where usuario_id = a;
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '10 excluir a conta leva os lugares');
  raise exception E'RESULTADO: % de % testes passaram\n%', (select count(*) from unnest(res) r where r like 'ok%'), cardinality(res), array_to_string(res, E'\n');
end $t$;
