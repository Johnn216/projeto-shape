-- Testes dos modelos de dieta e da renovação (015). Cada teste tenta furar uma regra. Termina com um erro de propósito, que desfaz tudo; a mensagem traz uma linha por teste.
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
  res text[] := '{}'; x text; y text; z text; w text; cod text; vt uuid; vn uuid; pid text; m uuid := gen_random_uuid(); n int; ok boolean; q text; i int; h date := (now() at time zone 'America/Sao_Paulo')::date;
  nada constant text := 'erro:42501'; dieta constant text := '{"itens":[{"alimento_id":"ovo_cozido"}],"metas":{"kcal":1800}}';
begin
  select u.id into dona from auth.users u order by u.created_at, u.id limit 1;
  insert into privado.tb_convite values ('ana@exemplo.invalid'), ('bia@exemplo.invalid'), ('treino@exemplo.invalid'), ('dieta@exemplo.invalid'), ('outra@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) select i2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', e, extensions.crypt('senha-de-teste', extensions.gen_salt('bf', 4)), now(), now()
    from (values (ana, 'ana@exemplo.invalid'), (bia, 'bia@exemplo.invalid'), (tre, 'treino@exemplo.invalid'), (nut, 'dieta@exemplo.invalid'), (con, 'outra@exemplo.invalid')) v(i2, e);

  -- 01 a 03: superfície
  select count(*) into n from pg_proc p where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace) and p.prosecdef and (not (p.proconfig @> array['search_path=""']) or (has_function_privilege('anon', p.oid, 'execute') and has_schema_privilege('anon', p.pronamespace, 'usage')));
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '01 toda função tem search_path vazio e visitante não executa nenhuma');
  select count(*) into n from pg_class c where c.relnamespace = 'privado'::regnamespace and c.relkind = 'r' and (not c.relrowsecurity or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') or has_table_privilege('anon', c.oid, 'select,insert,update,delete'));
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '02 nenhuma conta lê ou grava a tabela nova direto');
  ok := pg_temp.como(null, 'select count(*) from public.fn_modelos_dieta()') = '0' and pg_temp.como(null, format('select public.fn_modelo_dieta_salvar(%L, %L, %L)', m, 'Base', dieta)) = nada and pg_temp.como(null, format('select public.fn_modelo_dieta_apagar(%L)', m)) = nada and pg_temp.como(null, format('select public.fn_prescricao_renovar(%L, %L, %L)', ana, 'treino', h + 30)) = nada;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '03 sessão sem identidade não vê nem grava nada');

  perform pg_temp.como(dona, $q$select public.fn_dona_profissional('treino@exemplo.invalid', 'treino', 'Pessoa do treino')$q$); perform pg_temp.como(dona, $q$select public.fn_dona_profissional('dieta@exemplo.invalid', 'dieta', 'Pessoa da dieta')$q$); perform pg_temp.como(dona, $q$select public.fn_dona_profissional('outra@exemplo.invalid', 'consultoria', 'Outra pessoa')$q$);
  cod := pg_temp.como(tre, $q$select public.fn_prof_convidar('treino')$q$); vt := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L, %L], %L, true)', cod, 'treino.ver', 'treino.prescrever', 'v1'))::uuid;
  cod := pg_temp.como(nut, $q$select public.fn_prof_convidar('dieta')$q$); vn := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L, %L], %L, true)', cod, 'dieta.ver', 'dieta.prescrever', 'v1'))::uuid;

  -- 04 a 09: modelos
  q := format('select public.fn_modelo_dieta_salvar(%L, %L, %L)', m, '  Base 1800 ', dieta);
  x := pg_temp.como(ana, q); y := pg_temp.como(tre, q); perform pg_temp.como(nut, q); perform pg_temp.como(nut, q); z := pg_temp.como(nut, $q$select string_agg(nome || (conteudo->'metas'->>'kcal'), ',') from public.fn_modelos_dieta()$q$);
  res := res || (case when x = nada and y = nada and z = 'Base 18001800' then 'ok    ' else 'FALHA ' end || '04 só guarda quem monta dieta, e repetir o pedido não cria outro (' || coalesce(z, '-') || ')');
  x := pg_temp.como(con, 'select count(*) from public.fn_modelos_dieta()'); y := pg_temp.como(con, format('select public.fn_modelo_dieta_salvar(%L, %L, %L)', m, 'Tomado', dieta)); perform pg_temp.como(con, format('select public.fn_modelo_dieta_apagar(%L)', m)); z := pg_temp.como(nut, 'select nome from public.fn_modelos_dieta()'); w := pg_temp.como(dona, 'select count(*) from public.fn_modelos_dieta()');
  res := res || (case when x = '0' and y = nada and z = 'Base 1800' and w = '0' then 'ok    ' else 'FALHA ' end || '05 outro profissional e a conta dona não veem, não trocam nem apagam o modelo');
  perform pg_temp.como(nut, format('select public.fn_modelo_dieta_salvar(%L, %L, %L)', m, 'Base leve', dieta)); x := pg_temp.como(nut, 'select nome from public.fn_modelos_dieta()');
  res := res || (case when x = 'Base leve' then 'ok    ' else 'FALHA ' end || '06 o dono troca o nome');
  ok := true; foreach q in array array['[]', '"x"', '{}', '{"itens":1,"metas":{}}', '{"itens":[]}', '{"itens":[],"metas":{},"x":"' || repeat('x', 31000) || '"}'] loop ok := ok and pg_temp.como(nut, format('select public.fn_modelo_dieta_salvar(gen_random_uuid(), %L, %L)', 'Ruim', q)) = 'erro:23514'; end loop;
  ok := ok and pg_temp.como(nut, format('select public.fn_modelo_dieta_salvar(gen_random_uuid(), %L, %L)', ' x ', dieta)) = 'erro:23514' and pg_temp.como(nut, format('select public.fn_modelo_dieta_salvar(null, %L, %L)', 'Sem id', dieta)) = 'erro:23502';
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '07 formato estranho, grande demais ou sem nome é recusado');
  for i in 1..99 loop perform pg_temp.como(nut, format('select public.fn_modelo_dieta_salvar(gen_random_uuid(), %L, %L)', 'Modelo ' || i, dieta)); end loop; x := pg_temp.como(nut, format('select public.fn_modelo_dieta_salvar(gen_random_uuid(), %L, %L)', 'Mais um', dieta)); y := pg_temp.como(nut, format('select public.fn_modelo_dieta_salvar(%L, %L, %L)', m, 'Base', dieta));
  res := res || (case when x = 'erro:P0001' and coalesce(y, '') = '' and (select count(*) from privado.tb_modelo_dieta where autor_id = nut) = 100 then 'ok    ' else 'FALHA ' end || '08 até 100 modelos, e no limite ainda dá para mudar os que existem');
  perform pg_temp.como(dona, $q$select public.fn_dona_suspender('dieta@exemplo.invalid', 'dieta')$q$); x := pg_temp.como(nut, format('select public.fn_modelo_dieta_salvar(%L, %L, %L)', m, 'Suspensa', dieta)); perform pg_temp.como(dona, $q$select public.fn_dona_suspender('dieta@exemplo.invalid', 'dieta', false)$q$); perform pg_temp.como(nut, format('select public.fn_modelo_dieta_apagar(%L)', m)); perform pg_temp.como(nut, format('select public.fn_modelo_dieta_apagar(%L)', m));
  res := res || (case when x = nada and not exists (select 1 from privado.tb_modelo_dieta where modelo_dieta_id = m) then 'ok    ' else 'FALHA ' end || '09 suspenso não guarda, e apagar duas vezes não dá erro');

  -- 10 a 17: renovação
  q := format('select public.fn_prescricao_renovar(%L, %L, %L)', ana, 'treino', h + 30);
  x := pg_temp.como(tre, q); pid := pg_temp.como(tre, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'treino', 'Treino 1', '{"v":1}')); y := pg_temp.como(tre, q); perform pg_temp.como(tre, format('select public.fn_prescricao_publicar(%L, %L, %L)', pid, 'Recado antigo', h + 2)); z := pg_temp.como(tre, q);
  perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'recusada')); w := pg_temp.como(tre, q);
  res := res || (case when x = 'erro:P0001' and y = 'erro:P0001' and z = 'erro:P0001' and w = 'erro:P0001' and (select count(*) from privado.tb_prescricao where aluno_id = ana) = 1 then 'ok    ' else 'FALHA ' end || '10 sem nada, em rascunho, sem resposta ou recusado: não renova');
  perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada')); x := pg_temp.como(ana, $q$select jsonb_array_length(public.fn_aluno_novidades()->'vencem')$q$);
  ok := pg_temp.como(nut, q) = nada and pg_temp.como(con, q) = nada and pg_temp.como(dona, q) = nada and pg_temp.como(ana, q) = nada and pg_temp.como(tre, format('select public.fn_prescricao_renovar(%L, %L, %L)', bia, 'treino', h + 30)) = nada and pg_temp.como(tre, format('select public.fn_prescricao_renovar(%L, %L, %L)', ana, 'dieta', h + 30)) = nada and pg_temp.como(tre, format('select public.fn_prescricao_renovar(%L, null, %L)', ana, h + 30)) = nada;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '11 outro profissional, dona, o próprio aluno, aluno alheio e tipo que não é dele: mesma recusa');
  ok := pg_temp.como(tre, format('select public.fn_prescricao_renovar(%L, %L, %L)', ana, 'treino', h - 1)) = 'erro:22023' and pg_temp.como(tre, format('select public.fn_prescricao_renovar(%L, %L, %L)', ana, 'treino', h + 366)) = 'erro:22023' and pg_temp.como(tre, format('select public.fn_prescricao_renovar(%L, %L, null)', ana, 'treino')) = 'erro:22023';
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '12 validade no passado, longe demais ou vazia é recusada');
  perform pg_temp.como(tre, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'treino', 'Rascunho', '{"v":2}'));
  y := pg_temp.como(tre, q); z := pg_temp.como(tre, q); perform pg_temp.como(tre, format('select public.fn_prescricao_renovar(%L, %L, %L)', ana, 'treino', h + 10));
  select count(*) into n from privado.tb_prescricao p where p.aluno_id = ana and p.situacao = 'publicada' and p.titulo = 'Treino 1' and p.conteudo = '{"v":1}' and p.resposta = 'aplicada' and p.respondida_em is not null and p.valida_ate = h + 30 and p.recado = 'Renovado sem mudanças.' and p.autor_nome = 'Pessoa do treino';
  res := res || (case when y = (h + 30)::text and z = y and n = 1 and (select string_agg(situacao, ',' order by situacao) from privado.tb_prescricao where aluno_id = ana) = 'publicada,rascunho,substituida' then 'ok    ' else 'FALHA ' end || '13 renova com o mesmo conteúdo, repetir não cria outro nem encurta, e o rascunho fica');
  res := res || (case when (select valida_ate = h + 2 and recado = 'Recado antigo' from privado.tb_prescricao where prescricao_id = pid::uuid) then 'ok    ' else 'FALHA ' end || '14 o documento anterior continua como foi publicado');
  y := pg_temp.como(ana, $q$select jsonb_array_length(public.fn_aluno_novidades()->'vencem') || ',' || jsonb_array_length(public.fn_aluno_novidades()->'pendentes')$q$);
  res := res || (case when x = '1' and y = '0,0' then 'ok    ' else 'FALHA ' end || '15 para o aluno o aviso de vencimento some e não há nada para aplicar de novo');
  pid := pg_temp.como(nut, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Dieta 1', '{"v":1}')); perform pg_temp.como(nut, format('select public.fn_prescricao_publicar(%L, null, %L)', pid, h + 1)); perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada')); perform pg_temp.como(nut, format('select public.fn_prescricao_renovar(%L, %L, %L)', ana, 'dieta', h + 30)); x := pg_temp.como(ana, $q$select public.fn_aluno_novidades()->>'dieta_de'$q$);
  res := res || (case when x = vn::text then 'ok    ' else 'FALHA ' end || '16 a dieta renovada continua sendo de quem escreveu');
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L], %L)', vt, 'treino.ver', 'v1')); x := pg_temp.como(tre, format('select public.fn_prescricao_renovar(%L, %L, %L)', ana, 'treino', h + 60)); perform pg_temp.como(ana, format('select public.fn_vinculo_encerrar(%L)', vn)); y := pg_temp.como(nut, format('select public.fn_prescricao_renovar(%L, %L, %L)', ana, 'dieta', h + 60));
  res := res || (case when x = nada and y = nada then 'ok    ' else 'FALHA ' end || '17 sem a permissão ou com o vínculo encerrado, não renova');
  perform pg_temp.como(nut, $q$select public.fn_excluir_minha_conta('senha-de-teste')$q$);
  res := res || (case when not exists (select 1 from auth.users where id = nut) and not exists (select 1 from privado.tb_modelo_dieta where autor_id = nut) then 'ok    ' else 'FALHA ' end || '18 apagar a conta leva os modelos');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%', (select count(*) from unnest(res) r where r like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end $t$;
