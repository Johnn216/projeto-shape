-- Testes do trabalho em conjunto (014): quem são os colegas, o aviso de mudança e a troca de quem monta.
-- Cada teste tenta furar uma regra. Termina com um erro de propósito, que desfaz tudo; a mensagem traz uma linha por teste.
create or replace function pg_temp.sou(p uuid) returns void language sql as $$ select set_config('request.jwt.claims', case when p is null then '' else json_build_object('sub', p, 'role', 'authenticated')::text end, true), set_config('request.jwt.claim.sub', coalesce(p::text, ''), true) $$;
create or replace function pg_temp.como(p uuid, q text, papel text default 'authenticated') returns text language plpgsql as $$
declare r text; st text;
begin
  perform pg_temp.sou(p); execute format('set local role %I', papel);
  begin execute q into r; exception when others then get stacked diagnostics st = returned_sqlstate; r := 'erro:' || st; end;
  reset role; return r;
end $$;
do $t$
declare
declare
  dona uuid; ana uuid := gen_random_uuid(); bia uuid := gen_random_uuid(); tre uuid := gen_random_uuid(); nut uuid := gen_random_uuid(); con uuid := gen_random_uuid();
  res text[] := '{}'; x text; y text; z text; d1id text; q text; cod text; pid text; vt uuid; vn uuid; vc uuid; n int; ok boolean;
  nada constant text := 'erro:42501';
  t1 constant text := '{"nome":"A","treinos":[{"nome":"A","dias":[1,3,5],"ex":[{"series_alvo":4},{"series_alvo":9,"series":[{"tipo_serie_id":"aquecimento"},{"tipo_serie_id":"trabalho"},{}]}]}]}';
  t2 constant text := '{"nome":"B","treinos":[{"nome":"A","dias":[1,2,3,4,5],"ex":[{"series_alvo":4}]}]}';
  d1 constant text := '{"itens":[],"metas":{"kcal":2600,"proteina_g":150}}';
  d2 constant text := '{"itens":[],"metas":{"kcal":2200,"proteina_g":160}}';
  eq constant text := 'select e.colegas::text from public.fn_prof_equipe() e';
  mu constant text := $q$select (m->>'tipo') || ' ' || (m->>'autor_nome') || ' ' || (m->>'nova') || ' ' || coalesce(m->'agora'->>'kcal', m->'agora'->>'series', '-') || ' ' || coalesce(m->'antes'->>'kcal', m->'antes'->>'series', '-') from public.fn_prof_equipe() e, jsonb_array_elements(e.mudancas) m$q$;
begin
  select u.id into dona from auth.users u order by u.created_at, u.id limit 1;
  insert into privado.tb_convite values ('ana@exemplo.invalid'), ('bia@exemplo.invalid'), ('treino@exemplo.invalid'), ('dieta@exemplo.invalid'), ('consultoria@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) select i2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', e, 'x', now(), now()
    from (values (ana, 'ana@exemplo.invalid'), (bia, 'bia@exemplo.invalid'), (tre, 'treino@exemplo.invalid'), (nut, 'dieta@exemplo.invalid'), (con, 'consultoria@exemplo.invalid')) v(i2, e);
  perform pg_temp.como(dona, $q$select public.fn_dona_profissional('treino@exemplo.invalid', 'treino', 'Tito')$q$); perform pg_temp.como(dona, $q$select public.fn_dona_profissional('dieta@exemplo.invalid', 'dieta', 'Dora')$q$); perform pg_temp.como(dona, $q$select public.fn_dona_profissional('consultoria@exemplo.invalid', 'consultoria', 'Caio')$q$);

  -- 01 a 03: superfície
  select count(*) into n from pg_proc p where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace) and p.prosecdef and (not (p.proconfig @> array['search_path=""']) or (has_function_privilege('anon', p.oid, 'execute') and has_schema_privilege('anon', p.pronamespace, 'usage')));
  res := res || (case when n = 0 and not has_function_privilege('authenticated', 'privado.fn_numeros(text, jsonb)', 'execute') then 'ok    ' else 'FALHA ' end || '01 toda função tem search_path vazio e visitante não executa nenhuma');
  select count(*) into n from pg_class c where c.relnamespace = 'privado'::regnamespace and c.relkind = 'r' and (not c.relrowsecurity or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') or has_table_privilege('anon', c.oid, 'select,insert,update,delete'));
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '02 nenhuma conta lê ou grava as tabelas direto');
  ok := pg_temp.como(null, eq) = nada and pg_temp.como(null, format('select public.fn_equipe_vista(now(), %L)', ana)) = nada and pg_temp.como(null, $q$select public.fn_convite_aceitar_passando('ABCDEFGH23', array['treino.ver'], 'v1', true)$q$) = nada;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '03 sessão sem identidade não vê nem grava nada');

  -- 04 a 06: quem são os colegas
  cod := pg_temp.como(tre, $q$select public.fn_prof_convidar('treino')$q$); vt := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, %L, %L, true)', cod, '{treino.ver,treino.prescrever,equipe.conversar}', 'v1'))::uuid;
  cod := pg_temp.como(nut, $q$select public.fn_prof_convidar('dieta')$q$); vn := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, %L, %L, true)', cod, '{dieta.ver,dieta.prescrever}', 'v1'))::uuid;
  x := pg_temp.como(tre, eq); y := pg_temp.como(nut, eq);
  res := res || (case when x is null and y is null then 'ok    ' else 'FALHA ' end || '04 quem o aluno não deixou conversar não aparece para o colega nem fica sabendo dele');
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, %L, %L)', vn, '{dieta.ver,dieta.prescrever,equipe.conversar}', 'v1'));
  x := pg_temp.como(tre, $q$select string_agg((c->>'nome') || (c->>'papel') || (c->>'monta'), ';') from public.fn_prof_equipe() e, jsonb_array_elements(e.colegas) c$q$); y := pg_temp.como(nut, $q$select string_agg((c->>'nome') || (c->>'papel') || (c->>'monta'), ';') from public.fn_prof_equipe() e, jsonb_array_elements(e.colegas) c$q$);
  res := res || (case when x = 'Doradieta["dieta"]' and y = 'Titotreino["treino"]' then 'ok    ' else 'FALHA ' end || '05 com a conversa ligada nos dois, um sabe do outro e do que ele monta (' || coalesce(x, '-') || ' / ' || coalesce(y, '-') || ')');
  x := pg_temp.como(con, eq); y := pg_temp.como(ana, eq); z := pg_temp.como(dona, eq);
  res := res || (case when x is null and y is null and z is null and pg_temp.como(tre, 'select count(*) from public.fn_prof_equipe() where aluno_id <> ' || quote_literal(ana)) = '0' then 'ok    ' else 'FALHA ' end || '06 quem não atende o aluno não recebe nada, nem a conta dona');

  -- 07 a 12: aviso de mudança
  pid := pg_temp.como(nut, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Dieta 1', d1)); x := pg_temp.como(tre, mu);
  update privado.tb_vinculo set iniciado_em = now() - interval '9 days'; perform pg_temp.como(nut, format('select public.fn_prescricao_publicar(%L)', pid)); ok := x is null and pg_temp.como(tre, mu) is null; perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'recusada')); ok := ok and pg_temp.como(tre, mu) is null;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '07 rascunho, prescrição sem resposta e recusada não chegam ao colega');
  perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada')); y := pg_temp.como(tre, mu); z := pg_temp.como(nut, mu);
  res := res || (case when y = 'dieta Dora true - -' and z is null then 'ok    ' else 'FALHA ' end || '23 aplicada avisa o colega sem os números que ele não pode ver, e não avisa quem escreveu (' || coalesce(y, '-') || ')');
  ok := not exists (select 1 from privado.tb_acesso_dia where vinculo_id = vt and permissao_id = 'dieta.ver'); perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, %L, %L)', vt, '{treino.ver,treino.prescrever,equipe.conversar,dieta.ver}', 'v1')); x := pg_temp.como(tre, mu);
  res := res || (case when ok and x = 'dieta Dora true 2600 -' and exists (select 1 from privado.tb_acesso_dia where vinculo_id = vt and permissao_id = 'dieta.ver') then 'ok    ' else 'FALHA ' end || '08 com dieta.ver os números vão junto, e o acesso fica anotado (' || coalesce(x, '-') || ')');
  -- as horas são acertadas à mão: dentro do teste tudo acontece no mesmo instante, e publicada não muda (o gatilho sai só aqui, e o teste desfaz tudo)
  alter table privado.tb_prescricao disable trigger tg_prescricao_fixa;
  update privado.tb_prescricao set publicada_em = now() - interval '5 days', respondida_em = now() - interval '5 days' where prescricao_id = pid::uuid; update privado.tb_dieta_em_uso set desde = now() - interval '5 days' where aluno_id = ana; d1id := pid;
  pid := pg_temp.como(nut, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Dieta 2', d2)); perform pg_temp.como(nut, format('select public.fn_prescricao_publicar(%L)', pid)); update privado.tb_prescricao set publicada_em = now() - interval '4 days' where prescricao_id = pid::uuid; x := pg_temp.como(tre, mu);
  res := res || (case when x = 'dieta Dora true 2600 -' then 'ok    ' else 'FALHA ' end || '24 enquanto o aluno não aplica a nova, o colega continua com a que está em uso (' || coalesce(x, '-') || ')');
  perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada')); update privado.tb_prescricao set respondida_em = now() - interval '2 days' where prescricao_id = pid::uuid; update privado.tb_dieta_em_uso set desde = now() - interval '2 days' where aluno_id = ana; x := pg_temp.como(tre, mu);
  res := res || (case when x = 'dieta Dora true 2200 2600' then 'ok    ' else 'FALHA ' end || '09 a comparação é com a última que o aluno aplicou (' || coalesce(x, '-') || ')');
  perform pg_temp.como(tre, format('select public.fn_equipe_vista(%L, %L)', now() - interval '3 days', ana)); x := pg_temp.como(tre, mu); perform pg_temp.como(tre, format('select public.fn_equipe_vista(%L, %L)', now() - interval '2 days', ana)); y := pg_temp.como(tre, mu); perform pg_temp.como(tre, format('select public.fn_equipe_vista(%L, %L)', now() - interval '4 days', ana)); z := pg_temp.como(tre, mu);
  res := res || (case when x like '% true %' and y like '% false %' and z like '% false %' then 'ok    ' else 'FALHA ' end || '10 a novidade conta de quando o aluno aplicou; visto vale até a hora do que apareceu na tela, e não volta atrás');
  perform pg_temp.como(tre, format('select public.fn_equipe_vista(%L, %L)', now() + interval '9 days', ana)); x := (select (visto_em <= now())::text from privado.tb_equipe_visto where usuario_id = tre); y := pg_temp.como(con, format('select public.fn_equipe_vista(now(), %L)', ana)); z := pg_temp.como(ana, format('select public.fn_equipe_vista(now(), %L)', ana)); q := pg_temp.como(tre, format('select public.fn_equipe_vista(now(), %L)', bia));
  res := res || (case when x = 'true' and y = nada and z = nada and q = nada then 'ok    ' else 'FALHA ' end || '11 hora no futuro não esconde o que ainda vai sair, e quem não atende o aluno não marca nada');
  pid := pg_temp.como(nut, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Dieta 2 renovada', d2)); perform pg_temp.como(nut, format('select public.fn_prescricao_publicar(%L)', pid)); perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada')); delete from privado.tb_equipe_visto; x := pg_temp.como(tre, mu);
  res := res || (case when x = 'dieta Dora false 2200 2200' then 'ok    ' else 'FALHA ' end || '12 renovar a mesma dieta não é novidade (' || coalesce(x, '-') || ')');

  -- 25 a 28: só o que está em uso, e só o que é do tempo de quem olha
  update privado.tb_prescricao set respondida_em = now() - interval '1 day' where prescricao_id = pid::uuid; perform pg_temp.como(ana, 'select public.fn_dieta_usar()'); x := pg_temp.como(tre, mu); perform pg_temp.como(ana, format('select public.fn_dieta_usar(%L)', d1id)); y := pg_temp.como(tre, mu);
  res := res || (case when x is null and y = 'dieta Dora true 2600 2200' then 'ok    ' else 'FALHA ' end || '25 quem voltou ao próprio cardápio sai do aviso, e quem volta a uma dieta anterior mostra a que está em uso agora (' || coalesce(x, '-') || ' / ' || coalesce(y, '-') || ')');
  update privado.tb_vinculo set iniciado_em = now() - interval '12 hours' where vinculo_id = vt; x := pg_temp.como(tre, mu); update privado.tb_vinculo set iniciado_em = now() - interval '9 days' where vinculo_id = vt;
  res := res || (case when x = 'dieta Dora true 2600 -' then 'ok    ' else 'FALHA ' end || '26 a comparação não traz número de antes do acompanhamento (' || coalesce(x, '-') || ')');
  q := pg_temp.como(tre, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'treino', 'Do Tito', '{"nome":"Plano do Tito","treinos":[{"dias":[1,3],"ex":[{"series_alvo":4}]}]}')); perform pg_temp.como(tre, format('select public.fn_prescricao_publicar(%L)', q)); perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', q, 'aplicada')); perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, %L, %L)', vn, '{dieta.ver,dieta.prescrever,equipe.conversar,treino.ver}', 'v1'));
  insert into public.tb_plano (usuario_id, nome, vigente_desde) values (ana, 'Plano do Tito', current_date); x := pg_temp.como(nut, mu); update public.tb_plano set nome = 'Outro plano' where usuario_id = ana; y := pg_temp.como(nut, mu); delete from public.tb_plano where usuario_id = ana;
  res := res || (case when x = 'treino Tito true 8 -' and y is null then 'ok    ' else 'FALHA ' end || '27 aluno que trocou de plano sai do aviso do treino (' || coalesce(x, '-') || ' / ' || coalesce(y, '-') || ')');
  update privado.tb_prescricao set publicada_em = now() - interval '10 days', respondida_em = now() - interval '10 days' where prescricao_id = q::uuid;

  -- 13 e 14: os números, e conteúdo estranho
  x := privado.fn_numeros('treino', t1::jsonb)::text; y := privado.fn_numeros('treino', t2::jsonb)::text; z := privado.fn_numeros('treino', '{"treinos":[{"ex":[{"series_alvo":3}]},{"dias":[],"ex":[{"series_alvo":2}]}]}')::text;
  res := res || (case when x = '{"dias": 3, "series": 18}' and y = '{"dias": 5, "series": 20}' and z = '{"dias": 0, "series": 5}' then 'ok    ' else 'FALHA ' end || '13 séries da semana sem aquecimento, vezes os dias de cada treino (' || x || ' ' || y || ' ' || z || ')');
  ok := true; foreach q in array array['{}', '{"treinos":1}', '{"treinos":[1]}', '{"treinos":[{"ex":"x"}]}', '{"treinos":[{"ex":[{"series_alvo":"muitas"}]}]}', '{"metas":7}', '{"metas":{"kcal":"x"}}', '{"metas":{"kcal":{}}}'] loop ok := ok and privado.fn_numeros('treino', q::jsonb) is null and privado.fn_numeros('dieta', q::jsonb) is null; end loop;
  pid := pg_temp.como(tre, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'treino', 'Estranho', '{"treinos":[{"ex":"x"}]}')); perform pg_temp.como(tre, format('select public.fn_prescricao_publicar(%L)', pid)); perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada')); perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, %L, %L)', vn, '{dieta.ver,dieta.prescrever,equipe.conversar,treino.ver}', 'v1')); x := pg_temp.como(nut, mu);
  res := res || (case when ok and x = 'treino Tito true - -' then 'ok    ' else 'FALHA ' end || '14 conteúdo estranho de um não derruba a tela do outro (' || coalesce(x, '-') || ')');

  -- 15 a 19: passar de uma pessoa para a outra
  cod := pg_temp.como(con, $q$select public.fn_prof_convidar('consultoria')$q$); x := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, %L, %L, true)', cod, '{dieta.ver,dieta.prescrever,equipe.conversar}', 'v1'));
  y := pg_temp.como(ana, format('select public.fn_convite_aceitar_passando(%L, %L, %L, false)', cod, '{dieta.ver,dieta.prescrever,equipe.conversar}', 'v1')); z := pg_temp.como(ana, format('select public.fn_convite_aceitar_passando(%L, %L, null, true)', cod, '{dieta.prescrever}'));
  res := res || (case when x = 'erro:P0001' and y = 'erro:P0001' and z = 'erro:22023' and exists (select 1 from privado.tb_vinculo_permissao where vinculo_id = vn and permissao_id = 'dieta.prescrever') then 'ok    ' else 'FALHA ' end || '15 aceite recusado (idade, termo) não tira nada de quem já montava');
  x := pg_temp.como(ana, format('select public.fn_convite_aceitar_passando(%L, %L, %L, true)', cod, '{dieta.ver,dieta.prescrever,equipe.conversar,treino.prescrever,apagar.tudo}', 'v1'));
  res := res || (case when x = nada and exists (select 1 from privado.tb_vinculo_permissao where vinculo_id = vt and permissao_id = 'treino.prescrever') then 'ok    ' else 'FALHA ' end || '16 permissão inventada desfaz tudo');
  vc := pg_temp.como(ana, format('select public.fn_convite_aceitar_passando(%L, %L, %L, true)', cod, '{dieta.ver,dieta.prescrever,equipe.conversar}', 'v2'))::uuid;
  select string_agg(permissao_id, ',' order by permissao_id) into x from privado.tb_vinculo_permissao where vinculo_id = vn; select string_agg(permissao_id, ',' order by permissao_id) into y from privado.tb_vinculo_permissao where vinculo_id = vc; select string_agg(permissao_id, ',' order by permissao_id) into z from privado.tb_vinculo_permissao where vinculo_id = vt;
  res := res || (case when vc is not null and x = 'dieta.ver,equipe.conversar,treino.ver' and y = 'dieta.prescrever,dieta.ver,equipe.conversar' and z = 'dieta.ver,equipe.conversar,treino.prescrever,treino.ver' then 'ok    ' else 'FALHA ' end || '17 passa só o que a pessoa nova vai montar; o resto de cada um fica como estava');
  res := res || (case when exists (select 1 from privado.tb_consentimento where vinculo_id = vn and acao = 'mudou' and termo_versao = 'v2' and not 'dieta.prescrever' = any (permissoes)) and exists (select 1 from privado.tb_consentimento where vinculo_id = vc and acao = 'aceitou') then 'ok    ' else 'FALHA ' end || '18 a troca fica na prova do consentimento dos dois vínculos');
  x := pg_temp.como(nut, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Tarde demais', d1)); y := pg_temp.como(con, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Dieta do Caio', d1)); z := pg_temp.como(ana, format('select public.fn_convite_aceitar_passando(%L, %L, %L, true)', cod, '{dieta.prescrever}', 'v1')); q := pg_temp.como(bia, format('select public.fn_convite_aceitar_passando(%L, %L, %L, true)', 'ZZZZZ99999', '{dieta.prescrever}', 'v1'));
  res := res || (case when x = nada and y not like 'erro%' and z is null and q is null then 'ok    ' else 'FALHA ' end || '19 quem passou não publica mais, quem recebeu publica, e código usado ou inventado devolve vazio');

  -- 20 a 22: fim
  perform pg_temp.como(dona, $q$select public.fn_dona_suspender('dieta@exemplo.invalid', 'dieta')$q$); x := pg_temp.como(nut, eq); y := pg_temp.como(tre, $q$select string_agg(c->>'nome', ',') from public.fn_prof_equipe() e, jsonb_array_elements(e.colegas) c$q$); perform pg_temp.como(dona, $q$select public.fn_dona_suspender('dieta@exemplo.invalid', 'dieta', false)$q$);
  res := res || (case when x is null and y = 'Caio' then 'ok    ' else 'FALHA ' end || '20 suspenso não vê a equipe nem aparece nela (' || coalesce(y, '-') || ')');
  perform pg_temp.como(ana, format('select public.fn_vinculo_encerrar(%L)', vc)); perform pg_temp.como(ana, format('select public.fn_vinculo_encerrar(%L)', vn)); x := pg_temp.como(tre, eq); y := pg_temp.como(nut, eq); z := pg_temp.como(nut, format('select public.fn_equipe_vista(now(), %L)', ana));
  res := res || (case when x is null and y is null and z = nada then 'ok    ' else 'FALHA ' end || '21 encerrado o vínculo, um some para o outro na hora');
  perform pg_temp.como(tre, format('select public.fn_equipe_vista(now(), %L)', ana)); delete from auth.users where id = ana;
  res := res || (case when not exists (select 1 from privado.tb_equipe_visto where aluno_id = ana) then 'ok    ' else 'FALHA ' end || '22 apagar a conta do aluno leva a marca de visto');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%', (select count(*) from unnest(res) r where r like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end $t$;
