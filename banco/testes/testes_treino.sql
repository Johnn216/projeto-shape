-- Testes do treino completo (migração 007).
-- Mesmo esquema dos outros testes: um bloco só, que termina com um erro de propósito e desfaz tudo.
-- pg_temp.sai: roda um comando, confere as regras adiadas e devolve 'ok' ou o código do erro. Some no fim da conexão.
create function pg_temp.sai(p text) returns text language plpgsql as $$
declare v text;
begin
  begin execute p; set constraints all immediate; set constraints all deferred; return 'ok';
  exception when others then get stacked diagnostics v = returned_sqlstate; return v; end;
end $$;
do $t$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); res text[] := '{}'; ruins text := ''; r text; c text[]; n int; m int;
  novas constant text[] := array['tb_importacao', 'tb_plano_guardado', 'tb_treino_serie', 'tb_ciclo', 'tb_preferencia_treino', 'tb_preferencia_programa'];
  p uuid := gen_random_uuid(); t1 uuid := gen_random_uuid(); t2 uuid := gen_random_uuid(); e uuid := gen_random_uuid(); te1 uuid := gen_random_uuid(); te2 uuid := gen_random_uuid();
  s uuid := gen_random_uuid(); s2 uuid := gen_random_uuid(); se uuid := gen_random_uuid(); se2 uuid := gen_random_uuid(); r1 uuid := gen_random_uuid(); r2 uuid := gen_random_uuid(); i uuid := gen_random_uuid(); g uuid := gen_random_uuid();
begin
  -- 01 permissões
  select count(*) into n from unnest(novas || array['tb_tipo_registro']) t where has_table_privilege('anon', 'public.' || t, 'select, insert, update, delete') or has_table_privilege('authenticated', 'public.' || t, 'truncate');
  select count(*) into m from unnest(novas) t where has_table_privilege('authenticated', 'public.' || t, 'select') and has_table_privilege('authenticated', 'public.' || t, 'delete');
  res := res || (case when n = 0 and m = 6 and has_table_privilege('authenticated', 'public.tb_tipo_registro', 'select') and not has_table_privilege('authenticated', 'public.tb_tipo_registro', 'insert, update, delete') then 'ok    ' else 'FALHA ' end || '01 visitante sem acesso; logado só lê a lista de tipos e mexe nas tabelas novas');

  -- 02 RLS e políticas
  select count(*) into n from pg_class k where k.relnamespace = 'public'::regnamespace and k.relkind = 'r' and not k.relrowsecurity;
  select count(*) into m from pg_policies q where q.schemaname = 'public' and q.tablename = any (novas) and q.cmd = 'ALL' and q.roles = '{authenticated}' and q.qual like '%auth.uid()%' and q.with_check like '%auth.uid()%';
  res := res || (case when n = 0 and m = 6 then 'ok    ' else 'FALHA ' end || '02 RLS ligada em todas as tabelas, política de dono nas seis novas');

  insert into privado.tb_convite (email) values ('teste.treino.a@exemplo.invalid'), ('teste.treino.b@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
    select x.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', x.em, 'x', now(), now() from (values (a, 'teste.treino.a@exemplo.invalid'), (b, 'teste.treino.b@exemplo.invalid')) x (id, em);
  perform set_config('request.jwt.claim.sub', a::text, true), set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- 03 o app que está no ar grava como sempre, sem citar nenhuma coluna nova
  insert into public.tb_exercicio (exercicio_id, usuario_id, nome, tipo_equipamento_id, eh_composto, ativo) values (e, a, 'Exercício de teste', 'halter', true, true);
  insert into public.tb_exercicio_musculo (usuario_id, exercicio_id, grupo_muscular_id, fator_volume) select a, e, grupo_muscular_id, 1 from public.tb_grupo_muscular order by ordem limit 1;
  insert into public.tb_plano (plano_id, usuario_id, nome, vigente_desde) values (p, a, 'Plano de teste', '2026-12-28');
  insert into public.tb_treino (treino_id, usuario_id, plano_id, nome, ordem) values (t1, a, p, 'Treino A', 1), (t2, a, p, 'Treino B', 2);
  insert into public.tb_treino_exercicio (treino_exercicio_id, usuario_id, treino_id, exercicio_id, ordem, series_alvo, repeticoes_min, repeticoes_max, descanso_segundos, rir_alvo) values (te1, a, t1, e, 1, 3, 8, 12, 90, 2), (te2, a, t1, e, 2, 3, 8, 12, 90, 2);
  insert into public.tb_sessao (sessao_id, usuario_id, treino_id, data_sessao, iniciada_em) values (s, a, t1, '2026-12-28', '2026-12-28T10:00Z');
  insert into public.tb_sessao_exercicio (sessao_exercicio_id, usuario_id, sessao_id, exercicio_id, treino_exercicio_id, ordem) values (se, a, s, e, te1, 1);
  insert into public.tb_serie (serie_id, usuario_id, sessao_exercicio_id, ordem, tipo_serie_id, carga_kg, repeticoes, rir, concluida_em) values (r1, a, se, 1, 'trabalho', 20, 10, 2, now()), (r2, a, se, 2, 'trabalho', 22, 8, 1, now());
  insert into public.tb_serie (serie_id, usuario_id, sessao_exercicio_id, ordem, tipo_serie_id, carga_kg, repeticoes, rir, concluida_em) values (r1, a, se, 1, 'trabalho', 21, 10, 2, now())
    on conflict (serie_id) do update set carga_kg = excluded.carga_kg;
  select count(*) into n from public.vw_serie_detalhe d where d.treino = 'Treino A' and d.volume_kg > 0;
  select count(*) into m from public.vw_volume_semana_grupo v where v.series_ponderadas = 2;
  res := res || (case when n = 2 and m = 1 then 'ok    ' else 'FALHA ' end || '03 o app que está no ar continua gravando e as visões continuam contando');

  -- 04 troca de ordem num envio só, do jeito que a fila manda
  r := pg_temp.sai(format('insert into public.tb_treino_exercicio (treino_exercicio_id, usuario_id, treino_id, exercicio_id, ordem, series_alvo, repeticoes_min, repeticoes_max, descanso_segundos, rir_alvo) values (%L,%L,%L,%L,2,3,8,12,90,2),(%L,%L,%L,%L,1,3,8,12,90,2) on conflict (treino_exercicio_id) do update set ordem = excluded.ordem', te1, a, t1, e, te2, a, t1, e))
    || pg_temp.sai(format('insert into public.tb_serie (serie_id, usuario_id, sessao_exercicio_id, ordem) values (%L,%L,%L,2),(%L,%L,%L,1) on conflict (serie_id) do update set ordem = excluded.ordem', r1, a, se, r2, a, se))
    || pg_temp.sai(format('insert into public.tb_treino (treino_id, usuario_id, plano_id, nome, ordem) values (%L,%L,%L,''Treino A'',2),(%L,%L,%L,''Treino B'',1) on conflict (treino_id) do update set ordem = excluded.ordem', t1, a, p, t2, a, p));
  res := res || (case when r = 'okokok' and (select ordem from public.tb_serie where serie_id = r1) = 2 and pg_temp.sai(format('update public.tb_serie set ordem = 1 where serie_id = %L', r1)) = '23505' then 'ok    ' else 'FALHA ' end || '04 trocar a ordem num envio passa; ordem repetida continua barrada');

  -- 05 o que as funções novas gravam
  foreach c slice 1 in array array[
    ['treino vazio com nome', format('insert into public.tb_sessao (sessao_id, nome, data_sessao) values (%L, ''Treino livre'', ''2026-12-28'')', s2)],
    ['mesma rotina duas vezes no dia', format('insert into public.tb_sessao (treino_id, data_sessao, eh_deload, prontidao_aplicada, pausa_segundos) values (%L, ''2026-12-28'', true, true, 120)', t1)],
    ['mesmo exercício duas vezes', format('insert into public.tb_sessao_exercicio (sessao_exercicio_id, sessao_id, exercicio_id, ordem, grupo_superserie, observacao) values (%L, %L, %L, 2, 1, ''banco no 3'')', se2, s, e)],
    ['série de tempo', format('insert into public.tb_serie (sessao_exercicio_id, ordem, tempo_segundos, concluida_em) values (%L, 1, 60, now())', se2)],
    ['série de distância', format('insert into public.tb_serie (sessao_exercicio_id, ordem, distancia_m, carga_kg, concluida_em) values (%L, 2, 40, 30, now())', se2)],
    ['falha e drop', format('insert into public.tb_serie (sessao_exercicio_id, ordem, tipo_serie_id, repeticoes, concluida_em) values (%L, 3, ''falha'', 12, now()), (%L, 50, ''drop'', 1000, now())', se2, se2)],
    ['alvo por série', format('insert into public.tb_treino_serie (treino_exercicio_id, ordem, carga_kg, repeticoes_min, repeticoes_max, rir_alvo) values (%L, 1, 60, 5, 5, 2), (%L, 2, 62.5, 3, null, null)', te1, te1)],
    ['superserie na rotina', format('update public.tb_treino_exercicio set grupo_superserie = 1, observacao = ''juntos'' where treino_id = %L', t1)],
    ['exercício do catálogo', format('insert into public.tb_exercicio (nome, tipo_equipamento_id, eh_composto, ativo, tipo_registro_id, catalogo_id, progressao_desligada) values (''Prancha'', ''peso_corporal'', false, true, ''tempo'', ''prancha'', true)')],
    ['ciclo', 'insert into public.tb_ciclo (data_inicio, semanas, rir_inicial, rir_final) values (''2026-12-28'', 6, 3, 0)'],
    ['plano guardado', format('insert into public.tb_plano_guardado (plano_guardado_id, nome, pasta, conteudo) values (%L, ''Férias'', ''Hotel'', ''{"treinos":[]}'')', g)],
    ['plano ligado ao guardado', format('update public.tb_plano set plano_guardado_id = %L where plano_id = %L', g, p)],
    ['preferências', 'insert into public.tb_preferencia_treino (unidade, barra_kg, anilhas_kg, aquecimento) values (''lb'', 15, ''{20,10,5,0.5}'', ''[]'')'],
    ['programa', 'insert into public.tb_preferencia_programa (objetivo, nivel, dias_semana, equipamentos) values (''forca'', ''iniciante'', 3, ''{halter,barra}'')'],
    ['medida nova', 'insert into public.tb_medicao (indicador_id, data_medicao, valor) values (''braco_direito_cm'', ''2026-12-28'', 38)']
  ] loop r := pg_temp.sai(c[2]); if r <> 'ok' then ruins := ruins || ' [' || c[1] || ' ' || r || ']'; end if; end loop;
  res := res || (case when ruins = '' then 'ok    ' else 'FALHA ' end || '05 tudo que as funções novas gravam é aceito' || ruins);
  res := res || (case when (select count(*) from public.vw_serie_detalhe) = 6 and (select descanso_padrao_segundos from public.tb_preferencia_treino) = 90 then 'ok    ' else 'FALHA ' end || '06 série de tempo aparece na visão e a preferência não citada vem com o padrão');

  -- 07 valores errados
  ruins := '';
  foreach c slice 1 in array array[
    ['23514', 'insert into public.tb_sessao (data_sessao) values (''2026-12-28'')'],
    ['23514', format('insert into public.tb_serie (sessao_exercicio_id, ordem, concluida_em) values (%L, 9, now())', se2)],
    ['23514', format('insert into public.tb_serie (sessao_exercicio_id, ordem, repeticoes) values (%L, 51, 5)', se2)],
    ['23514', format('insert into public.tb_serie (sessao_exercicio_id, ordem, repeticoes) values (%L, 9, 1001)', se2)],
    ['23514', format('update public.tb_sessao set pausada_em = now(), concluida_em = now() where sessao_id = %L', s2)],
    ['23514', 'insert into public.tb_ciclo (data_inicio, semanas, rir_inicial, rir_final, data_fim) values (''2026-12-29'', 6, 3, 0, ''2027-01-30'')'],
    ['23505', 'insert into public.tb_ciclo (data_inicio, semanas, rir_inicial, rir_final) values (''2027-01-04'', 6, 3, 0)'],
    ['23514', 'insert into public.tb_plano_guardado (nome, conteudo) values (''Lista'', ''[]'')'],
    ['23514', 'update public.tb_preferencia_treino set anilhas_kg = ''{}'''],
    ['23514', 'update public.tb_preferencia_treino set anilhas_kg = ''{10,0}'''],
    ['23514', 'update public.tb_preferencia_treino set aquecimento = ''{"pct":50}'''],
    ['23514', 'update public.tb_preferencia_treino set aquecimento = ''[{"pct":50}]'''],
    ['23514', 'update public.tb_preferencia_treino set aquecimento = ''[{"pct":"50","reps":5}]'''],
    ['23514', 'update public.tb_preferencia_programa set dias_semana = 8'],
    ['23514', 'insert into public.tb_importacao (origem) values (''outro'')'],
    ['23514', format('insert into public.tb_treino_serie (treino_exercicio_id, ordem, repeticoes_min, repeticoes_max) values (%L, 5, 10, 5)', te1)],
    ['23503', 'insert into public.tb_exercicio (nome, tipo_equipamento_id, eh_composto, ativo, tipo_registro_id) values (''X errado'', ''halter'', false, true, ''nada'')']
  ] loop r := pg_temp.sai(c[2]); if r <> c[1] then ruins := ruins || ' [' || r || ' em ' || left(c[2], 90) || ']'; end if; end loop;
  res := res || (case when ruins = '' then 'ok    ' else 'FALHA ' end || '07 valores errados são recusados' || ruins);

  -- 08 desfazer a importação leva os treinos e as medidas dela e mantém o que a pessoa fez
  insert into public.tb_importacao (importacao_id, origem, nome_arquivo) values (i, 'hevy', 'workouts.csv');
  insert into public.tb_sessao (nome, data_sessao, importacao_id) select 'Antigo ' || k, date '2025-01-01' + k, i from generate_series(1, 30) k;
  insert into public.tb_medicao (indicador_id, data_medicao, valor, importacao_id) select 'peso_kg', date '2025-01-01' + k, 80, i from generate_series(1, 30) k;
  insert into public.tb_exercicio (nome, tipo_equipamento_id, eh_composto, ativo, importacao_id) values ('Veio de fora', 'outro', false, true, i);
  select count(*) into n from public.tb_sessao;
  delete from public.tb_importacao where importacao_id = i;
  res := res || (case when n = 33 and (select count(*) from public.tb_sessao) = 3 and (select count(*) from public.tb_medicao) = 1 and (select importacao_id is null from public.tb_exercicio where nome = 'Veio de fora') then 'ok    ' else 'FALHA ' end || '08 desfazer a importação leva os treinos e medidas dela, mantém o resto e os exercícios');

  -- 09 apagar plano guardado não apaga o plano; apagar treino feito leva as séries
  delete from public.tb_plano_guardado where plano_guardado_id = g; delete from public.tb_sessao where sessao_id = s;
  res := res || (case when (select plano_guardado_id is null from public.tb_plano where plano_id = p) and not exists (select 1 from public.tb_serie) then 'ok    ' else 'FALHA ' end || '09 apagar plano guardado mantém o plano; apagar treino leva as séries');

  -- 10 e 11 a outra conta
  insert into public.tb_plano_guardado (plano_guardado_id, nome, conteudo) values (g, 'Da conta A', '{}'); insert into public.tb_importacao (importacao_id, origem) values (i, 'strong');
  reset role; perform set_config('request.jwt.claim.sub', b::text, true), set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true); set local role authenticated;
  n := 0; foreach r in array novas loop execute format('select count(*) from public.%I', r) into m; n := n + m; end loop;
  select n + count(*) into n from public.vw_serie_detalhe;
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '10 a outra conta não vê nada das tabelas novas');
  ruins := '';
  foreach c slice 1 in array array[
    ['42501', format('insert into public.tb_ciclo (usuario_id, data_inicio, semanas, rir_inicial, rir_final) values (%L, ''2026-12-28'', 6, 3, 0)', a)],
    ['42501', format('insert into public.tb_preferencia_treino (usuario_id) values (%L)', a)],
    ['23503', format('insert into public.tb_treino_serie (treino_exercicio_id, ordem) values (%L, 9)', te1)],
    ['23503', format('insert into public.tb_sessao (nome, data_sessao, importacao_id) values (''Invasão'', ''2026-12-28'', %L)', i)],
    ['23503', format('insert into public.tb_plano (nome, vigente_desde, plano_guardado_id) values (''Invasão'', ''2026-12-28'', %L)', g)]
  ] loop r := pg_temp.sai(c[2]); if r <> c[1] then ruins := ruins || ' [' || r || ' em ' || left(c[2], 90) || ']'; end if; end loop;
  update public.tb_plano_guardado set nome = 'Roubado'; delete from public.tb_importacao;
  reset role;
  res := res || (case when ruins = '' and exists (select 1 from public.tb_plano_guardado where nome = 'Da conta A') and exists (select 1 from public.tb_importacao where importacao_id = i) then 'ok    ' else 'FALHA ' end || '11 a outra conta não grava, não altera, não apaga e não se liga ao que é alheio' || ruins);

  -- 12 apagar a conta (plano e treinos antes: o vínculo antigo entre exercício e treino, anterior a este pacote, barra a exclusão direta)
  delete from public.tb_sessao where usuario_id = a; delete from public.tb_plano where usuario_id = a;
  delete from auth.users where id = a;
  n := 0; foreach r in array novas || array['tb_sessao', 'tb_exercicio', 'tb_plano'] loop execute format('select count(*) from public.%I where usuario_id = %L', r, a) into m; n := n + m; end loop;
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '12 apagar a conta leva tudo das tabelas novas');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%', (select count(*) from unnest(res) x where x like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end
$t$;
