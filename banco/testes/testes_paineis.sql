-- Testes dos painéis (017): o resumo da semana e as decisões prontas. Cada teste tenta furar uma regra. Termina com um erro de propósito, que desfaz tudo; a mensagem traz uma linha por teste.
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
  dona uuid; ana uuid := gen_random_uuid(); bia uuid := gen_random_uuid(); tre uuid := gen_random_uuid(); nut uuid := gen_random_uuid(); con uuid := gen_random_uuid();
  res text[] := '{}'; x text; y text; z text; cod text; vt uuid; vn uuid; pid text; nova text; n int; ok boolean; q text; h date := (now() at time zone 'America/Sao_Paulo')::date; pl uuid; tr uuid;
  nada constant text := 'erro:42501'; decide constant text := 'select public.fn_prof_decidir(%L, %L, %L)'; ajusta constant text := 'select public.fn_prescricao_ajustar(%L, %L, %L, %L, %L, %L, %L)';
begin
  select u.id into dona from auth.users u order by u.created_at, u.id limit 1;
  insert into privado.tb_convite values ('ana@exemplo.invalid'), ('bia@exemplo.invalid'), ('treino@exemplo.invalid'), ('dieta@exemplo.invalid'), ('outra@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) select i2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', e, extensions.crypt('senha-de-teste', extensions.gen_salt('bf', 4)), now(), now()
    from (values (ana, 'ana@exemplo.invalid'), (bia, 'bia@exemplo.invalid'), (tre, 'treino@exemplo.invalid'), (nut, 'dieta@exemplo.invalid'), (con, 'outra@exemplo.invalid')) v(i2, e);
  perform pg_temp.sou(ana);
  insert into public.tb_plano (nome, vigente_desde) values ('Plano da Ana', h) returning plano_id into pl;
  insert into public.tb_treino (plano_id, nome, ordem) values (pl, 'Treino A', 1) returning treino_id into tr;
  insert into public.tb_plano_dia (plano_id, dia_semana, treino_id) values (pl, 1, tr), (pl, 4, tr);
  insert into public.tb_sessao (treino_id, data_sessao, iniciada_em, concluida_em) values (tr, h, now(), now()), (tr, h - 2, now(), now()), (tr, h - 40, now(), now()), (tr, h - 3, now(), null);
  insert into public.tb_medicao (indicador_id, data_medicao, valor) values ('peso_kg', h, 60), ('peso_kg', h - 2, 61), ('peso_kg', h - 24, 63), ('peso_kg', h - 60, 70), ('sono_h', h, 7);
  insert into public.tb_meta (origem_meta_id, indicador_id, valor, vigente_desde) values ('usuario', 'kcal', 2000, h - 30), ('usuario', 'kcal', 1800, h - 3), ('usuario', 'proteina_g', 120, h - 30), ('usuario', 'agua_l', 3, h - 30);
  insert into public.tb_refeicao (data_refeicao, descricao, kcal, proteina_g) values (h, 'SEGREDO', 500, 20), (h, 'Outra', 700, 30), (h - 1, 'Outra', 1500, 90), (h - 20, 'Antiga', 900, 10);

  -- 01 a 03: superfície
  select count(*) into n from pg_proc p where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace) and p.prosecdef and (not (p.proconfig @> array['search_path=""']) or (has_function_privilege('anon', p.oid, 'execute') and has_schema_privilege('anon', p.pronamespace, 'usage')));
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '01 toda função tem search_path vazio e visitante não executa nenhuma');
  select count(*) into n from pg_class c where c.relnamespace = 'privado'::regnamespace and c.relkind = 'r' and (not c.relrowsecurity or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') or has_table_privilege('anon', c.oid, 'select,insert,update,delete'));
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '02 nenhuma conta lê ou grava a tabela nova direto');
  ok := pg_temp.como(null, 'select count(*) from public.fn_prof_painel()') = nada and pg_temp.como(null, format(decide, ana, 'kcal', 'recusada')) = nada and pg_temp.como(null, format(ajusta, ana, 'dieta', null, '{}', null, h, 'kcal')) = nada;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '03 sessão sem identidade não vê nem grava nada');

  perform pg_temp.como(dona, $q$select public.fn_dona_profissional('treino@exemplo.invalid', 'treino', 'Pessoa do treino')$q$); perform pg_temp.como(dona, $q$select public.fn_dona_profissional('dieta@exemplo.invalid', 'dieta', 'Pessoa da dieta')$q$); perform pg_temp.como(dona, $q$select public.fn_dona_profissional('outra@exemplo.invalid', 'consultoria', 'Outra pessoa')$q$);
  cod := pg_temp.como(tre, $q$select public.fn_prof_convidar('treino')$q$); vt := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L, %L, %L, %L], %L, true)', cod, 'treino.ver', 'treino.prescrever', 'execucao.ver', 'saude.ver', 'v1'))::uuid;
  cod := pg_temp.como(nut, $q$select public.fn_prof_convidar('dieta')$q$); vn := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L, %L, %L, %L, %L], %L, true)', cod, 'dieta.ver', 'dieta.prescrever', 'refeicao.ver', 'corpo.ver', 'equipe.conversar', 'v1'))::uuid;

  -- 04 a 08: o painel
  x := pg_temp.como(tre, $q$select array_to_string(dias_plano, ',') || ' ' || cardinality(treinos) || ' ' || treinos[2] || ' ' || (comida is null and metas is null and peso is null and ultimo_recado is null) from public.fn_prof_painel()$q$);
  res := res || (case when x = '1,4 2 ' || h || ' true' then 'ok    ' else 'FALHA ' end || '04 quem cuida do treino vê dias do plano e treinos concluídos em 28 dias, e nada de comida ou peso (' || coalesce(x, '-') || ')');
  x := pg_temp.como(nut, $q$select jsonb_array_length(comida) || ' ' || (comida->1->>'kcal') || ' ' || (comida->1->>'proteina_g') || ' ' || (metas->>'kcal')::numeric::int || ' ' || (metas ? 'agua_l') || ' ' || (peso->>'agora') || ' ' || (peso->>'antes') || ' ' || (dias_plano is null and treinos is null) from public.fn_prof_painel()$q$);
  res := res || (case when x = '2 1200 50 1800 false 60.5 63.0 true' then 'ok    ' else 'FALHA ' end || '05 quem cuida da dieta vê a soma de cada dia, a meta de hoje e o peso, e nada de treino (' || coalesce(x, '-') || ')');
  x := pg_temp.como(nut, 'select to_jsonb(p)::text from public.fn_prof_painel() p');
  res := res || (case when x not like '%SEGREDO%' then 'ok    ' else 'FALHA ' end || '06 o que a pessoa escreveu na refeição não vai para o painel');
  ok := pg_temp.como(con, 'select count(*) from public.fn_prof_painel()') = '0' and pg_temp.como(ana, 'select count(*) from public.fn_prof_painel()') = '0' and pg_temp.como(dona, 'select count(*) from public.fn_prof_painel()') = '0';
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '07 profissional sem aluno, aluno e conta dona não veem ninguém');
  select count(*) into n from privado.tb_acesso_dia where vinculo_id = vt and permissao_id in ('treino.ver', 'execucao.ver') and vezes = 1; select count(*) into y from privado.tb_acesso_dia where vinculo_id = vn and permissao_id in ('dieta.ver', 'refeicao.ver', 'corpo.ver');
  res := res || (case when n = 2 and y = '3' then 'ok    ' else 'FALHA ' end || '08 abrir o painel fica anotado para o aluno, uma vez por dia');

  -- 09 a 12: responder
  q := format(decide, ana, 'dor:ombro', 'recusada'); perform pg_temp.como(tre, q); perform pg_temp.como(tre, q);
  x := pg_temp.como(tre, $q$select (decisoes->0->>'chave') || jsonb_array_length(decisoes) from public.fn_prof_painel()$q$); y := pg_temp.como(nut, $q$select jsonb_array_length(decisoes) from public.fn_prof_painel()$q$);
  res := res || (case when x = 'dor:ombro1' and y = '0' then 'ok    ' else 'FALHA ' end || '09 a resposta fica guardada uma vez, e o outro profissional não a vê');
  ok := pg_temp.como(con, q) = nada and pg_temp.como(ana, q) = nada and pg_temp.como(dona, q) = nada and pg_temp.como(tre, format(decide, bia, 'kcal', 'recusada')) = nada;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '10 sem acompanhar a pessoa, ninguém responde por ela');
  ok := pg_temp.como(tre, format(decide, ana, 'kcal', 'talvez')) = 'erro:23514'; foreach q in array array['Dor no ombro', '', 'x', repeat('a', 81), '<b>'] loop ok := ok and pg_temp.como(tre, format(decide, ana, q, 'recusada')) = 'erro:23514'; end loop;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '11 texto livre e resposta desconhecida são recusados');
  perform pg_temp.como(tre, format(decide, ana, 'kcal', 'recusada')); perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L, %L, %L], %L)', vt, 'treino.ver', 'treino.prescrever', 'execucao.ver', 'v1')); x := pg_temp.como(tre, 'select decisoes->0->>$$chave$$ || jsonb_array_length(decisoes) from public.fn_prof_painel()');
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L, %L, %L, %L], %L)', vt, 'treino.ver', 'treino.prescrever', 'execucao.ver', 'saude.ver', 'v1')); perform pg_temp.como(tre, format('select public.fn_prof_decidir(%L, %L)', ana, 'kcal'));
  res := res || (case when x = 'kcal1' then 'ok    ' else 'FALHA ' end || '23 sem a permissão de saúde, a resposta que diz onde dói sai do painel (' || coalesce(x, '-') || ')');
  select count(*) into n from privado.tb_permissao where permissao_id = 'execucao.ver' and descricao like '%pausa%';
  res := res || (case when n = 1 then 'ok    ' else 'FALHA ' end || '24 a permissão que mostra as pausas diz isso ao aluno');
  perform pg_temp.como(tre, format('select public.fn_prof_decidir(%L, %L)', ana, 'dor:ombro')); x := pg_temp.como(tre, $q$select jsonb_array_length(decisoes) from public.fn_prof_painel()$q$);
  res := res || (case when x = '0' then 'ok    ' else 'FALHA ' end || '12 desfazer traz a decisão de volta');

  -- 13 a 18: aprovar um ajuste
  pid := pg_temp.como(nut, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Dieta 1', '{"v":1}')); perform pg_temp.como(nut, format('select public.fn_prescricao_publicar(%L, null, %L)', pid, h + 9));
  q := format(ajusta, ana, 'dieta', pid, '{"v":2}', ' Menos 200 kcal ', h + 30, 'kcal'); x := pg_temp.como(nut, q);
  res := res || (case when x = 'erro:P0001' and (select count(*) from privado.tb_prescricao where aluno_id = ana) = 1 then 'ok    ' else 'FALHA ' end || '13 enquanto o aluno não aplicou a versão de agora, não ajusta por cima');
  perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada')); perform pg_temp.como(nut, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Rascunho', '{"v":9}'));
  ok := pg_temp.como(tre, q) = nada and pg_temp.como(con, q) = nada and pg_temp.como(ana, q) = nada and pg_temp.como(dona, q) = nada and pg_temp.como(nut, format(ajusta, ana, 'treino', pid, '{"v":2}', null, h + 30, 'kcal')) = nada and pg_temp.como(nut, format(ajusta, bia, 'dieta', pid, '{"v":2}', null, h + 30, 'kcal')) = nada;
  res := res || (case when ok and (select situacao from privado.tb_prescricao where prescricao_id = pid::uuid) = 'publicada' then 'ok    ' else 'FALHA ' end || '14 outro profissional, dona, o próprio aluno, aluno alheio e tipo que não é dele: mesma recusa');
  ok := pg_temp.como(nut, format(ajusta, ana, 'dieta', pid, '{"v":2}', null, h - 1, 'kcal')) = 'erro:22023' and pg_temp.como(nut, format(ajusta, ana, 'dieta', pid, '[]', null, h + 9, 'kcal')) = 'erro:23514' and pg_temp.como(nut, format(ajusta, ana, 'dieta', gen_random_uuid(), '{"v":2}', null, h + 9, 'kcal')) = 'erro:P0001'
    and pg_temp.como(nut, format(ajusta, ana, 'dieta', null, '{"v":2}', null, h + 9, 'kcal')) = 'erro:P0001' and pg_temp.como(nut, format(ajusta, ana, 'dieta', pid, '{"v":2}', null, h + 9, 'Chave ruim')) = 'erro:23514';
  res := res || (case when ok and (select count(*) from privado.tb_prescricao where aluno_id = ana) = 2 and (select situacao from privado.tb_prescricao where prescricao_id = pid::uuid) = 'publicada' then 'ok    ' else 'FALHA ' end || '15 prazo, conteúdo, base ou chave errada: nada é publicado e o de antes continua valendo');
  nova := pg_temp.como(nut, q); y := pg_temp.como(nut, q);
  select count(*) into n from privado.tb_prescricao p where p.prescricao_id = nova::uuid and p.situacao = 'publicada' and p.resposta is null and p.titulo = 'Dieta 1' and p.conteudo = '{"v":2}' and p.recado = 'Menos 200 kcal' and p.autor_nome = 'Pessoa da dieta' and p.valida_ate = h + 30;
  res := res || (case when n = 1 and y = nova and (select string_agg(situacao, ',' order by situacao) from privado.tb_prescricao where aluno_id = ana) = 'publicada,rascunho,substituida' then 'ok    ' else 'FALHA ' end || '16 publica assinado por quem aprovou, o pedido repetido vale uma vez, e o rascunho aberto continua');
  x := pg_temp.como(nut, $q$select decisoes->0->>'resposta' from public.fn_prof_painel()$q$); select count(*) into n from privado.tb_prescricao where aluno_id = ana and situacao = 'publicada' and resposta is null;
  res := res || (case when x = 'aprovada' and n = 1 then 'ok    ' else 'FALHA ' end || '17 a decisão fica como aprovada, e o aluno recebe para aplicar');
  z := pg_temp.como(nut, format(ajusta, ana, 'dieta', pid, '{"v":3}', null, h + 30, 'kcal'));
  res := res || (case when z = 'erro:P0001' then 'ok    ' else 'FALHA ' end || '18 uma sugestão feita sobre a versão antiga não passa por cima da nova');

  -- 22: a pausa, com a tabela da 018 (criada aqui se ela ainda não entrou; tudo volta atrás no fim)
  ok := to_regclass('public.tb_pausa') is not null or pg_temp.como(tre, 'select (pausas is null)::text from public.fn_prof_painel()') = 'true';
  create table if not exists public.tb_pausa (usuario_id uuid, motivo text, data_inicio date, data_volta date);
  insert into public.tb_pausa (usuario_id, motivo, data_inicio, data_volta) values (ana, 'doenca', h - 2, h + 3), (ana, 'viagem', h - 90, h - 80), (ana, 'ferias', h + 20, h + 30);
  x := pg_temp.como(tre, 'select pausas::text from public.fn_prof_painel()');
  res := res || (case when ok and x::jsonb = jsonb_build_array(jsonb_build_object('de', h - 2, 'volta', h + 3)) and pg_temp.como(nut, 'select (pausas is null)::text from public.fn_prof_painel()') = 'true' then 'ok    ' else 'FALHA ' end || '22 a pausa chega só com as datas, e só para quem vê os treinos feitos (' || coalesce(x, '-') || ')');

  -- 19 a 21: o fim
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L], %L)', vn, 'dieta.ver', 'v1')); x := pg_temp.como(nut, $q$select (comida is null and peso is null and metas is not null)::text from public.fn_prof_painel()$q$);
  res := res || (case when x = 'true' then 'ok    ' else 'FALHA ' end || '19 permissão retirada some do painel na hora');
  perform pg_temp.como(ana, format('select public.fn_vinculo_encerrar(%L)', vn));
  res := res || (case when pg_temp.como(nut, 'select count(*) from public.fn_prof_painel()') = '0' and not exists (select 1 from privado.tb_decisao where autor_id = nut) then 'ok    ' else 'FALHA ' end || '20 encerrado o acompanhamento, a pessoa some do painel e as respostas são apagadas');
  perform pg_temp.como(tre, format(decide, ana, 'plato:supino', 'recusada')); perform pg_temp.como(dona, $q$select public.fn_dona_suspender('treino@exemplo.invalid', 'treino')$q$);
  ok := pg_temp.como(tre, 'select count(*) from public.fn_prof_painel()') = '0' and pg_temp.como(tre, format(decide, ana, 'kcal', 'recusada')) = nada and exists (select 1 from privado.tb_decisao where aluno_id = ana); perform pg_temp.como(ana, $q$select public.fn_excluir_minha_conta('senha-de-teste')$q$);
  res := res || (case when ok and not exists (select 1 from privado.tb_decisao where aluno_id = ana) then 'ok    ' else 'FALHA ' end || '21 suspenso não vê nem responde, e apagar a conta do aluno leva as respostas');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%', (select count(*) from unnest(res) r where r like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end $t$;
