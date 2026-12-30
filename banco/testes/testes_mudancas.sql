-- Testes da lista de mudanças (migração 012).
-- Mesmo esquema dos outros testes: um bloco só, que termina com um erro de propósito e desfaz tudo.
-- O que depende de várias transações (marca que anda, gravação atrasada, limpeza) está em testes_mudancas_replica.sql.
do $t$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); res text[] := '{}'; r text; n int; m int; j json; c0 bigint; ep uuid;
  e uuid := gen_random_uuid(); s uuid := gen_random_uuid(); se uuid := gen_random_uuid(); r1 uuid := gen_random_uuid(); r2 uuid := gen_random_uuid(); r3 uuid := gen_random_uuid(); i uuid := gen_random_uuid(); p uuid := gen_random_uuid(); t uuid := gen_random_uuid(); te uuid := gen_random_uuid(); eb uuid := gen_random_uuid();
begin
  -- 01 ligação
  select count(*) into n from pg_attribute x join pg_class c on c.oid = x.attrelid where c.relnamespace = 'public'::regnamespace and c.relkind = 'r' and x.attname = 'usuario_id' and c.relname <> 'tb_aparelho_push'
    and not exists (select 1 from privado.tb_mudanca_tabela mt where mt.tabela = c.relname);
  select count(*) into m from pg_trigger g where g.tgname in ('tg_mudanca_i', 'tg_mudanca_u', 'tg_mudanca_d') and not g.tgisinternal;
  res := res || (case when n = 0 and m > 0 and m = 3 * (select count(*) from privado.tb_mudanca_tabela) then 'ok    ' else 'FALHA ' end || '01 toda tabela de dados da pessoa anota o que muda (' || m || ' gatilhos)');

  -- 02 permissões
  res := res || (case when not has_function_privilege('anon', 'public.fn_mudancas(bigint, uuid)', 'execute') and has_function_privilege('authenticated', 'public.fn_mudancas(bigint, uuid)', 'execute')
    and not has_table_privilege('authenticated', 'privado.tb_mudanca', 'select') and not has_table_privilege('anon', 'privado.tb_mudanca', 'select')
    and not has_function_privilege('authenticated', 'privado.fn_liga_mudancas(text)', 'execute') and not has_function_privilege('authenticated', 'privado.fn_limpa_mudancas(interval)', 'execute') then 'ok    ' else 'FALHA ' end || '02 só quem está logado pergunta, e só pela função');

  insert into privado.tb_convite (email) values ('teste.mudanca.a@exemplo.invalid'), ('teste.mudanca.b@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
    select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.em, 'x', now(), now() from (values (a, 'teste.mudanca.a@exemplo.invalid'), (b, 'teste.mudanca.b@exemplo.invalid')) x (id, em);
  perform set_config('request.jwt.claim.sub', b::text, true), set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  insert into public.tb_exercicio (exercicio_id, nome, tipo_equipamento_id, eh_composto, ativo) values (eb, 'Da outra conta', 'halter', true, true);
  perform set_config('request.jwt.claim.sub', a::text, true), set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);

  -- 03 sem marca
  j := public.fn_mudancas(); c0 := (j ->> 'ate')::bigint; ep := (j ->> 'epoca')::uuid;
  res := res || (case when (j ->> 'tudo')::boolean and c0 > 0 and ep is not null and j -> 'linhas' is null and json_array_length(j -> 'tabelas') = m / 3 then 'ok    ' else 'FALHA ' end || '03 primeira vez: baixar tudo, com a marca de onde continuar');

  -- 04 linha nova
  insert into public.tb_exercicio (exercicio_id, nome, tipo_equipamento_id, eh_composto, ativo) values (e, 'Exercício de teste', 'halter', true, true);
  insert into public.tb_importacao (importacao_id, origem) values (i, 'strong');
  insert into public.tb_sessao (sessao_id, nome, data_sessao, importacao_id) values (s, 'Livre', '2026-12-28', i);
  insert into public.tb_sessao_exercicio (sessao_exercicio_id, sessao_id, exercicio_id, ordem) values (se, s, e, 1);
  insert into public.tb_serie (serie_id, sessao_exercicio_id, ordem, tipo_serie_id) values (r1, se, 1, 'trabalho'), (r2, se, 2, 'trabalho');
  j := public.fn_mudancas(c0, ep);
  res := res || (case when not (j ->> 'tudo')::boolean and json_array_length(j -> 'linhas' -> 'tb_serie') = 2 and json_array_length(j -> 'chaves' -> 'tb_serie') = 2 and (j -> 'contas' ->> 'tb_serie')::int = 2
    and json_array_length(j -> 'linhas' -> 'tb_exercicio') = 1 and j::text not like '%' || eb || '%' and (j ->> 'ate')::bigint >= c0
    and (j -> 'linhas' -> 'tb_exercicio' -> 0)::text = (select row_to_json(x)::text from public.tb_exercicio x where x.exercicio_id = e) then 'ok    ' else 'FALHA ' end || '04 linha nova vem inteira, e nada da outra conta');

  -- 05 corrigida e apagada
  update public.tb_serie set carga_kg = 40.5, repeticoes = 10 where serie_id = r1; update public.tb_serie set concluida_em = now() where serie_id = r1; delete from public.tb_serie where serie_id = r2;
  j := public.fn_mudancas(c0, ep);
  res := res || (case when json_array_length(j -> 'linhas' -> 'tb_serie') = 1 and (j -> 'linhas' -> 'tb_serie' -> 0 ->> 'carga_kg')::numeric = 40.5 and json_array_length(j -> 'chaves' -> 'tb_serie') = 2 and (j -> 'contas' ->> 'tb_serie')::int = 1 then 'ok    ' else 'FALHA ' end || '05 a corrigida vem uma vez só, a apagada vem só com a chave');

  -- 06 os jeitos de gravar do app: por cima (troca de ordem) e só se a chave estiver livre
  reset role; delete from privado.tb_mudanca where usuario_id = a; set local role authenticated;
  insert into public.tb_serie (serie_id, sessao_exercicio_id, ordem, tipo_serie_id) values (r1, se, 3, 'trabalho') on conflict (serie_id) do update set ordem = excluded.ordem;
  insert into public.tb_serie (serie_id, sessao_exercicio_id, ordem, tipo_serie_id) values (r1, se, 7, 'trabalho'), (r3, se, 4, 'trabalho') on conflict (serie_id) do nothing;
  reset role; select count(distinct k), count(*) into n, m from privado.tb_mudanca x, unnest(x.chaves) k where x.usuario_id = a and x.tabela = 'tb_serie'; set local role authenticated;
  j := public.fn_mudancas(c0, ep);
  res := res || (case when n = 2 and m = 2 and json_array_length(j -> 'linhas' -> 'tb_serie') = 2 and (select max((l ->> 'ordem')::int) from json_array_elements(j -> 'linhas' -> 'tb_serie') l) = 4 then 'ok    ' else 'FALHA ' end || '06 gravar por cima e gravar só o que é novo');

  -- 07 o que o banco faz sozinho: apagar em cascata e esvaziar vínculo
  insert into public.tb_plano (plano_id, nome, vigente_desde) values (p, 'Plano', '2026-12-01'); insert into public.tb_treino (treino_id, plano_id, nome, ordem) values (t, p, 'Treino A', 1);
  insert into public.tb_plano_dia (plano_id, dia_semana, treino_id) values (p, 1, t);
  insert into public.tb_treino_exercicio (treino_exercicio_id, treino_id, exercicio_id, ordem, series_alvo, repeticoes_min, repeticoes_max, descanso_segundos) values (te, t, e, 1, 3, 8, 12, 90);
  update public.tb_sessao_exercicio set treino_exercicio_id = te where sessao_exercicio_id = se; update public.tb_exercicio set importacao_id = i where exercicio_id = e;
  reset role; delete from privado.tb_mudanca where usuario_id = a; set local role authenticated;
  delete from public.tb_plano where plano_id = p;
  j := public.fn_mudancas(c0, ep); r := (select string_agg(q.key || ':' || json_array_length(q.value) || '/' || coalesce(json_array_length(j -> 'linhas' -> q.key), 0), ' ' order by q.key) from json_each(j -> 'chaves') q);
  reset role; delete from privado.tb_mudanca where usuario_id = a; set local role authenticated;
  delete from public.tb_importacao where importacao_id = i;
  j := public.fn_mudancas(c0, ep); r := r || ' | ' || (select string_agg(q.key || ':' || json_array_length(q.value) || '/' || coalesce(json_array_length(j -> 'linhas' -> q.key), 0), ' ' order by q.key) from json_each(j -> 'chaves') q);
  res := res || (case when r = 'tb_plano:1/0 tb_plano_dia:1/0 tb_sessao_exercicio:1/1 tb_treino:1/0 tb_treino_exercicio:1/0 | tb_exercicio:1/1 tb_importacao:1/0 tb_serie:2/0 tb_sessao:1/0 tb_sessao_exercicio:1/0' then 'ok    ' else 'FALHA ' end || '07 exclusão em cascata e vínculo esvaziado também são anotados (' || r || ')');

  -- 08 chave de duas e de três colunas, na ordem que o app usa
  reset role; delete from privado.tb_mudanca where usuario_id = a; set local role authenticated;
  insert into public.tb_exercicio_musculo (exercicio_id, grupo_muscular_id, fator_volume) values (e, 'peito', 1);
  insert into public.tb_alerta_dispensado (regra_treinador_id, chave_contexto) values ('plato', 'a|b "c" {d}, é');
  j := public.fn_mudancas(c0, ep);
  res := res || (case when j -> 'chaves' -> 'tb_exercicio_musculo' ->> 0 = e || '|peito' and j -> 'chaves' -> 'tb_alerta_dispensado' ->> 0 = a || '|plato|a|b "c" {d}, é' and json_array_length(j -> 'linhas' -> 'tb_alerta_dispensado') = 1 and json_array_length(j -> 'linhas' -> 'tb_exercicio_musculo') = 1 then 'ok    ' else 'FALHA ' end || '08 chaves de mais de uma coluna');

  -- 09 em dúvida, manda baixar tudo: outra época, marca do futuro, marca velha demais, mudança demais
  n := 0; if (public.fn_mudancas(c0, gen_random_uuid()) ->> 'tudo')::boolean then n := n + 1; end if; if (public.fn_mudancas(c0, null) ->> 'tudo')::boolean then n := n + 1; end if;
  if (public.fn_mudancas((j ->> 'ate')::bigint + 1000000, ep) ->> 'tudo')::boolean then n := n + 1; end if;
  reset role; update privado.tb_mudanca_estado set piso = c0; set local role authenticated; if (public.fn_mudancas(c0, ep) ->> 'tudo')::boolean then n := n + 1; end if;
  reset role; update privado.tb_mudanca_estado set piso = 0; set local role authenticated; if not (public.fn_mudancas(c0, ep) ->> 'tudo')::boolean then n := n + 1; end if;
  insert into public.tb_recado (texto) select 'recado ' || g from generate_series(1, 2100) g; if (public.fn_mudancas(c0, ep) ->> 'tudo')::boolean then n := n + 1; end if;
  res := res || (case when n = 6 then 'ok    ' else 'FALHA ' end || '09 em dúvida, manda baixar tudo (' || n || ' de 6)');

  -- 10 sem login não responde
  perform set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '{}', true);
  begin j := public.fn_mudancas(c0, ep); r := 'respondeu'; exception when others then get stacked diagnostics r = returned_sqlstate; end;
  res := res || (case when r = '42501' then 'ok    ' else 'FALHA ' end || '10 sem conta aberta não responde (' || r || ')');
  reset role;

  -- 11 apagar a conta
  begin delete from public.tb_sessao where usuario_id = a; delete from public.tb_plano where usuario_id = a; delete from auth.users where id = a; r := 'ok'; exception when others then get stacked diagnostics r = message_text; end;
  select count(*) into n from privado.tb_mudanca where usuario_id = a;
  res := res || (case when r = 'ok' and n = 0 then 'ok    ' else 'FALHA ' end || '11 apagar a conta continua funcionando e leva as anotações (' || r || ', ' || n || ')');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%', (select count(*) from unnest(res) x where x like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end
$t$;
