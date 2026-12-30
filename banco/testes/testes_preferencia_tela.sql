-- Testes do jeito de cada um (migração 019_preferencia_tela).
-- Um bloco só, que termina com um erro de propósito: o erro desfaz tudo e a mensagem traz o resultado, uma linha por teste ("ok" ou "FALHA").
do $t$
declare
  v_a uuid := gen_random_uuid();
  v_b uuid := gen_random_uuid();
  res text[] := '{}';
  v_n int;
  v_st text;
  v_sql text;
  v_quando timestamptz;
  ea constant text := 'teste.tela.a@exemplo.invalid';
  eb constant text := 'teste.tela.b@exemplo.invalid';
begin
  -- 01 permissões, RLS e política
  select count(*) into v_n from pg_policies p where p.schemaname = 'public' and p.tablename = 'tb_preferencia_tela' and p.roles = '{authenticated}' and p.cmd = 'ALL' and p.qual like '%auth.uid()%' and p.with_check like '%auth.uid()%';
  res := res || (case when v_n = 1 and (select c.relrowsecurity from pg_class c where c.oid = 'public.tb_preferencia_tela'::regclass)
      and not has_table_privilege('anon', 'public.tb_preferencia_tela', 'select') and not has_table_privilege('anon', 'public.tb_preferencia_tela', 'insert')
      and has_table_privilege('authenticated', 'public.tb_preferencia_tela', 'select, insert, update, delete') and not has_table_privilege('authenticated', 'public.tb_preferencia_tela', 'truncate')
    then 'ok    ' else 'FALHA ' end || '01 visitante sem acesso; quem está logado passa só pela política do dono');

  insert into privado.tb_convite (email) values (ea), (eb);
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
  values (v_a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', ea, 'x', now(), now()),
         (v_b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', eb, 'x', now(), now());
  perform set_config('request.jwt.claims', json_build_object('sub', v_a, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_a::text, true);
  set local role authenticated;

  -- 02 a linha nasce com os padrões do app (SEMENTE.PREFERENCIAS)
  insert into public.tb_preferencia_tela default values;
  select count(*) into v_n from public.tb_preferencia_tela p where p.usuario_id = v_a and p.objetivo is null and p.tom = 'parceiro' and not p.treino_foco and p.hoje_ordem is null and p.aparencia is null;
  res := res || (case when v_n = 1 then 'ok    ' else 'FALHA ' end || '02 a linha nasce com os mesmos padrões do app');

  -- 03 o app grava por cima, só com o que mudou
  insert into public.tb_preferencia_tela (usuario_id, hoje_ordem, aparencia) values (v_a, array['peso', 'semana', '-cardio'], '{"cor": "lima", "modo": "escuro"}')
    on conflict (usuario_id) do update set hoje_ordem = excluded.hoje_ordem, aparencia = excluded.aparencia;
  update public.tb_preferencia_tela set objetivo = 'emagrecimento', tom = 'direto', treino_foco = true;
  select count(*) into v_n from public.tb_preferencia_tela p where p.hoje_ordem = array['peso', 'semana', '-cardio'] and p.aparencia ->> 'cor' = 'lima' and p.objetivo = 'emagrecimento' and p.treino_foco;
  res := res || (case when v_n = 1 then 'ok    ' else 'FALHA ' end || '03 grava ordem, aparência, objetivo, tom e modo foco na mesma linha');

  -- 04 lista vazia e volta ao automático são aceitas
  update public.tb_preferencia_tela set hoje_ordem = '{}'; update public.tb_preferencia_tela set hoje_ordem = null, objetivo = null, aparencia = null;
  res := res || (case when (select p.hoje_ordem is null from public.tb_preferencia_tela p) then 'ok    ' else 'FALHA ' end || '04 aceita lista vazia e a volta para a ordem do app');

  -- 05 valores inválidos são recusados
  v_n := 0;
  foreach v_sql in array array[
    'set tom = ''bravo''', 'set tom = null', 'set treino_foco = null', 'set objetivo = ''''', 'set objetivo = ''<b>x</b>''', 'set objetivo = repeat(''a'', 31)',
    'set hoje_ordem = array[''Semana'']', 'set hoje_ordem = array[''peso'', null]', 'set hoje_ordem = array[''a,b c'']', 'set hoje_ordem = array[''--peso'']', 'set hoje_ordem = (select array_agg(''b'' || i) from generate_series(1, 41) i)',
    'set aparencia = ''[]''', 'set aparencia = ''"x"''', 'set aparencia = jsonb_build_object(''x'', repeat(''a'', 600))'
  ] loop
    begin
      execute 'update public.tb_preferencia_tela ' || v_sql;
      res := res || ('FALHA 05 aceitou ' || v_sql);
    exception when others then
      get stacked diagnostics v_st = returned_sqlstate; if v_st in ('23514', '23502') then v_n := v_n + 1; end if;
    end;
  end loop;
  res := res || (case when v_n = 14 then 'ok    ' else 'FALHA ' end || '05 tom, objetivo, ordem e aparência fora do formato são recusados (' || v_n || '/14)');

  -- 06 a hora da mudança anda sozinha
  reset role; update public.tb_preferencia_tela set atualizado_em = '2020-01-01' where usuario_id = v_a; set local role authenticated;
  update public.tb_preferencia_tela set tom = 'nenhum'; select p.atualizado_em into v_quando from public.tb_preferencia_tela p;
  res := res || (case when v_quando > now() - interval '1 minute' then 'ok    ' else 'FALHA ' end || '06 atualizado_em acompanha cada mudança');

  -- 07 a mudança entra na descida do que mudou (012)
  reset role; select count(*) into v_n from privado.tb_mudanca m where m.usuario_id = v_a and m.tabela = 'tb_preferencia_tela' and m.chaves @> array[v_a::text];
  res := res || (case when v_n >= 1 then 'ok    ' else 'FALHA ' end || '07 os outros aparelhos ficam sabendo da mudança');

  -- 08 e 09 a pessoa B não vê nem mexe
  perform set_config('request.jwt.claims', json_build_object('sub', v_b, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_b::text, true);
  set local role authenticated;
  select count(*) into v_n from public.tb_preferencia_tela;
  res := res || (case when v_n = 0 then 'ok    ' else 'FALHA ' end || '08 uma pessoa não enxerga as escolhas da outra');
  update public.tb_preferencia_tela set tom = 'direto'; delete from public.tb_preferencia_tela; v_n := 0;
  begin insert into public.tb_preferencia_tela (usuario_id) values (v_a); exception when insufficient_privilege or unique_violation then v_n := 1; end;
  reset role;
  res := res || (case when v_n = 1 and (select p.tom from public.tb_preferencia_tela p where p.usuario_id = v_a) = 'nenhum' then 'ok    ' else 'FALHA ' end || '09 uma pessoa não grava, não altera e não apaga o que é da outra');

  -- 10 apagar a conta leva as escolhas junto
  delete from auth.users where id = v_a; select count(*) into v_n from public.tb_preferencia_tela p where p.usuario_id = v_a;
  res := res || (case when v_n = 0 then 'ok    ' else 'FALHA ' end || '10 apagar a conta apaga as escolhas dela');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%',
    (select count(*) from unnest(res) x where x like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end
$t$;
