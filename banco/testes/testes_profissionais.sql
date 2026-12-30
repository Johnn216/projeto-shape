-- Testes dos vínculos entre aluno e profissional (010) e da exclusão de conta (011).
-- Cada teste tenta furar uma regra. Termina com um erro de propósito, que desfaz tudo; a mensagem traz uma linha por teste.
create or replace function pg_temp.sou(p uuid) returns void language sql as $$ select set_config('request.jwt.claims', case when p is null then '' else json_build_object('sub', p, 'role', 'authenticated')::text end, true), set_config('request.jwt.claim.sub', coalesce(p::text, ''), true) $$;
-- Roda como a pessoa p, com o papel da API. Devolve o valor, ou 'erro:CÓDIGO'.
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
  res text[] := '{}'; x text; y text; z text; cod text; vt uuid; vn uuid; pid uuid; pid2 uuid; n int; ok boolean; q text; perm text; tb text; antes text; ex uuid; pl uuid; tr uuid; se uuid; sx uuid;
  nada constant text := 'erro:42501';
  todas constant text[] := array['treino.ver', 'execucao.ver', 'corpo.ver', 'saude.ver', 'dieta.ver', 'refeicao.ver'];
begin
  select u.id into dona from auth.users u order by u.created_at, u.id limit 1;
  insert into privado.tb_convite values ('ana@exemplo.invalid'), ('bia@exemplo.invalid'), ('treino@exemplo.invalid'), ('dieta@exemplo.invalid'), ('consultoria@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) select i, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', e, extensions.crypt('senha-de-teste', extensions.gen_salt('bf', 4)), now(), now()
    from (values (ana, 'ana@exemplo.invalid'), (bia, 'bia@exemplo.invalid'), (tre, 'treino@exemplo.invalid'), (nut, 'dieta@exemplo.invalid'), (con, 'consultoria@exemplo.invalid')) v(i, e);

  -- dados da Ana em todas as áreas
  perform pg_temp.sou(ana);
  insert into public.tb_perfil (usuario_id, nome_exibicao, altura_cm, data_nascimento) values (ana, 'Ana', 165, '1995-01-01') on conflict (usuario_id) do update set nome_exibicao = 'Ana';
  insert into public.tb_exercicio (nome, tipo_equipamento_id, eh_composto, anotacao) values ('Supino', 'barra', true, 'SEGREDO') returning exercicio_id into ex;
  insert into public.tb_plano (nome, vigente_desde) values ('Plano da Ana', current_date) returning plano_id into pl;
  insert into public.tb_treino (plano_id, nome, ordem) values (pl, 'Treino A', 1) returning treino_id into tr;
  insert into public.tb_treino_exercicio (treino_id, exercicio_id, ordem, series_alvo, repeticoes_min, repeticoes_max, descanso_segundos) values (tr, ex, 1, 3, 8, 12, 90);
  insert into public.tb_sessao (treino_id, data_sessao, iniciada_em, concluida_em) values (tr, current_date, now(), now()) returning sessao_id into se;
  insert into public.tb_sessao_exercicio (sessao_id, exercicio_id, ordem) values (se, ex, 1) returning sessao_exercicio_id into sx;
  insert into public.tb_serie (sessao_exercicio_id, ordem, carga_kg, repeticoes, concluida_em) values (sx, 1, 40, 10, now());
  insert into public.tb_medicao (indicador_id, data_medicao, valor) values ('peso_kg', current_date, 60), ('sono_h', current_date, 7);
  insert into public.tb_regiao_monitorada (regiao_corporal_id) values ('lombar');
  insert into public.tb_registro_dor (regiao_corporal_id, momento_dor_id, data_registro, intensidade) values ('lombar', 'pos_treino', current_date, 3);
  insert into public.tb_cardapio_item (tipo_refeicao_id, alimento_id, medida_id, quantidade, ordem) values ('almoco', 'arroz', 'colher', 4, 1);
  insert into public.tb_refeicao (data_refeicao, descricao, kcal, proteina_g) values (current_date, 'Arroz', 130, 2);

  -- 01 a 04: superfície
  select count(*) into n from pg_proc p where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace) and p.prosecdef and not (p.proconfig @> array['search_path=""']);
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '01 toda função com poder de dono tem search_path vazio');
  select count(*) into n from pg_proc p where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace) and has_function_privilege('anon', p.oid, 'execute') and has_schema_privilege('anon', p.pronamespace, 'usage') and p.prosecdef;
  x := pg_temp.como(null, 'select count(*) from public.fn_meus_profissionais()', 'anon');
  res := res || (case when n = 0 and x = nada then 'ok    ' else 'FALHA ' end || '02 visitante sem login não executa nada (' || x || ')');
  select count(*) into n from pg_class c where c.relnamespace = 'privado'::regnamespace and c.relkind = 'r' and (not c.relrowsecurity or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') or has_table_privilege('anon', c.oid, 'select,insert,update,delete'));
  res := res || (case when n = 0 and not has_schema_privilege('authenticated', 'privado', 'usage') then 'ok    ' else 'FALHA ' end || '03 nenhuma conta lê ou grava as tabelas de vínculo direto');
  ok := true;
  foreach q in array array['fn_meus_papeis()', 'fn_prof_convites()', 'fn_meus_profissionais()', 'fn_meus_acessos()'] loop ok := ok and pg_temp.como(null, 'select count(*) from public.' || q) = '0'; end loop;
  ok := ok and pg_temp.como(null, 'select count(*) from public.fn_prof_alunos()') = nada and pg_temp.como(null, 'select count(*) from public.fn_prescricoes()') = nada;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '04 sessão sem identidade não vê nada');

  x := pg_temp.como(bia, format('select public.fn_equipe_escrever(%L, %L)', 'oi', ana)); y := pg_temp.como(bia, format('select count(*) from public.fn_equipe_recados(%L)', ana));
  res := res || (case when x = nada and y = nada and not exists (select 1 from privado.tb_recado_equipe where aluno_id = ana) then 'ok    ' else 'FALHA ' end || '52 antes do primeiro acompanhamento do app, ninguém escreve nem lê recado de outra pessoa');

  -- 05 a 07: ninguém se promove
  x := pg_temp.como(ana, $q$select public.fn_dona_profissional('ana@exemplo.invalid', 'treino', 'Ana')$q$); y := pg_temp.como(ana, 'select count(*) from public.fn_dona_profissionais()'); z := pg_temp.como(ana, $q$select public.fn_prof_convidar('treino')$q$);
  res := res || (case when x = nada and y = nada and z = nada then 'ok    ' else 'FALHA ' end || '05 aluno não vira profissional sozinho, não lista profissionais e não convida');
  perform pg_temp.como(dona, $q$select public.fn_dona_profissional('treino@exemplo.invalid', 'treino', 'Pessoa do treino', 'Personal', 2)$q$);
  perform pg_temp.como(dona, $q$select public.fn_dona_profissional('dieta@exemplo.invalid', 'dieta', 'Pessoa da dieta')$q$);
  perform pg_temp.como(dona, $q$select public.fn_dona_profissional('consultoria@exemplo.invalid', 'consultoria', 'Pessoa da consultoria')$q$);
  x := pg_temp.como(dona, 'select count(*) from public.fn_dona_profissionais()'); y := pg_temp.como(tre, $q$select public.fn_prof_convidar('dieta')$q$); z := pg_temp.como(tre, $q$select public.fn_dona_profissional('treino@exemplo.invalid', 'dieta', 'Eu')$q$);
  res := res || (case when x = '3' and y = nada and z = nada then 'ok    ' else 'FALHA ' end || '06 a dona libera; quem tem o papel de treino não usa nem ganha o de dieta sozinho');
  x := pg_temp.como(dona, $q$select public.fn_dona_profissional('ninguem@exemplo.invalid', 'treino', 'X Y')$q$); y := pg_temp.como(dona, $q$select public.fn_dona_profissional('ana@exemplo.invalid', 'dono', 'X Y')$q$);
  res := res || (case when x = 'erro:P0001' and y = 'erro:22023' then 'ok    ' else 'FALHA ' end || '07 conta que não existe e papel inventado são recusados');

  -- 08: sem vínculo, nada (nem a dona)
  ok := true;
  foreach perm in array todas loop foreach vt in array array[tre, nut, con, dona, bia] loop ok := ok and pg_temp.como(vt, format('select public.fn_aluno_dados(%L, %L)', ana, perm)) = nada; end loop; end loop;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '08 sem vínculo ninguém lê nada, nem a conta dona');
  x := pg_temp.como(tre, format('select public.fn_aluno_dados(%L, %L)', gen_random_uuid(), 'corpo.ver'));
  res := res || (case when x = nada then 'ok    ' else 'FALHA ' end || '09 a recusa é igual para aluno que não existe');

  -- 10 a 14: convite
  cod := pg_temp.como(tre, $q$select public.fn_prof_convidar('treino', 'Ana da manhã')$q$);
  x := pg_temp.como(ana, format('select public.fn_convite_ver(%L)->>%L', lower(left(cod, 5)) || '-' || right(cod, 5), 'nome')); y := pg_temp.como(tre, format('select public.fn_convite_ver(%L)', cod));
  res := res || (case when cod ~ '^[A-Z2-9]{10}$' and x = 'Pessoa do treino' and y is null then 'ok    ' else 'FALHA ' end || '10 o aluno vê quem convida; o profissional não aceita o próprio convite');
  x := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L], %L, true)', cod, 'dieta.prescrever', 'v1')); y := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L], %L, false)', cod, 'treino.ver', 'v1')); z := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L], null, true)', cod, 'treino.ver'));
  res := res || (case when x = nada and y = 'erro:P0001' and z = 'erro:22023' then 'ok    ' else 'FALHA ' end || '11 papel de treino não recebe permissão de montar dieta; sem maioridade ou sem termo não há vínculo');
  vt := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L, %L, %L, %L], %L, true)', cod, 'treino.ver', 'treino.prescrever', 'execucao.ver', 'equipe.conversar', 'v1'))::uuid;
  x := pg_temp.como(bia, format('select public.fn_convite_aceitar(%L, array[%L], %L, true)', cod, 'treino.ver', 'v1'));
  res := res || (case when vt is not null and x is null then 'ok    ' else 'FALHA ' end || '12 o código vale uma vez só');
  cod := pg_temp.como(tre, $q$select public.fn_prof_convidar('treino', null, 'novo@exemplo.invalid')$q$); update privado.tb_convite_vinculo set expira_em = now() - interval '1 second' where codigo = cod;
  ok := exists (select 1 from privado.tb_convite where email = 'novo@exemplo.invalid'); x := pg_temp.como(bia, format('select public.fn_convite_ver(%L)', cod)); perform privado.fn_limpa_convites();
  res := res || (case when ok and x is null and not exists (select 1 from privado.tb_convite where email = 'novo@exemplo.invalid') then 'ok    ' else 'FALHA ' end || '13 convite vencido não abre, e a liberação de cadastro que ele criou some');
  -- 47: dois convites com o mesmo e-mail, um de cada pessoa
  cod := pg_temp.como(con, $q$select public.fn_prof_convidar('consultoria', null, 'par@exemplo.invalid')$q$); x := pg_temp.como(tre, $q$select public.fn_prof_convidar('treino', null, 'Par@exemplo.invalid')$q$);
  perform pg_temp.como(con, format('select public.fn_prof_cancelar_convite(%L)', (select convite_vinculo_id from privado.tb_convite_vinculo where codigo = cod))); ok := exists (select 1 from privado.tb_convite where email = 'par@exemplo.invalid');
  perform pg_temp.como(tre, format('select public.fn_prof_cancelar_convite(%L)', (select convite_vinculo_id from privado.tb_convite_vinculo where codigo = x)));
  res := res || (case when ok and not exists (select 1 from privado.tb_convite where email = 'par@exemplo.invalid') then 'ok    ' else 'FALHA ' end || '47 cancelar um convite não fecha o cadastro de quem tem outro aberto; sem nenhum, fecha');
  delete from privado.tb_codigo_errado;
  for n in 1..10 loop x := pg_temp.como(bia, $q$select public.fn_convite_ver('AAAAAAAAAA')$q$); end loop;
  y := pg_temp.como(bia, $q$select public.fn_convite_ver('AAAAAAAAAA')$q$);
  res := res || (case when x is null and y = 'erro:P0001' then 'ok    ' else 'FALHA ' end || '14 depois de dez códigos errados a conta espera uma hora');
  delete from privado.tb_codigo_errado;

  -- 15 e 16: limite de alunos (2) e e-mail com conta não é revelado
  x := pg_temp.como(tre, $q$select public.fn_prof_convidar('treino', null, 'bia@exemplo.invalid')$q$); y := pg_temp.como(tre, $q$select public.fn_prof_convidar('treino')$q$);
  res := res || (case when x ~ '^[A-Z2-9]{10}$' and y = 'erro:P0001' then 'ok    ' else 'FALHA ' end || '15 convites em aberto contam no limite de alunos');
  res := res || (case when not (select abriu_cadastro from privado.tb_convite_vinculo where codigo = x) and x ~ '^[A-Z2-9]{10}$' then 'ok    ' else 'FALHA ' end || '16 convidar e-mail que já tem conta responde igual, sem revelar');

  -- 17 a 21: só o que foi liberado
  ok := pg_temp.como(tre, format('select jsonb_array_length(public.fn_aluno_dados(%L, %L)->%L)', ana, 'treino.ver', 'tb_treino')) = '1' and pg_temp.como(tre, format('select jsonb_array_length(public.fn_aluno_dados(%L, %L)->%L)', ana, 'execucao.ver', 'tb_serie')) = '1';
  foreach perm in array array['corpo.ver', 'saude.ver', 'dieta.ver', 'refeicao.ver', 'dieta.prescrever', 'qualquer', ''] loop ok := ok and pg_temp.como(tre, format('select public.fn_aluno_dados(%L, %L)', ana, perm)) = nada; end loop;
  ok := ok and pg_temp.como(tre, format('select public.fn_aluno_dados(%L, null)', ana)) = nada;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '17 o profissional lê só as áreas que o aluno liberou');
  x := pg_temp.como(tre, format('select public.fn_aluno_dados(%L, %L)::text || public.fn_aluno_dados(%L, %L)::text', ana, 'treino.ver', ana, 'execucao.ver'));
  res := res || (case when x not like '%SEGREDO%' and x not like '%usuario_id%' then 'ok    ' else 'FALHA ' end || '18 a anotação pessoal do exercício não sai');
  ok := true;
  for tb in select tablename from pg_policies where schemaname = 'public' and policyname like 'dono%' loop ok := ok and pg_temp.como(tre, format('select count(*) from public.%I where usuario_id = %L', tb, ana)) = '0'; end loop;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '19 mesmo com vínculo, nenhuma tabela do aluno aparece na leitura direta');
  ok := true;
  foreach q in array array[format('insert into public.tb_plano (usuario_id, nome, vigente_desde) values (%L, %L, current_date) returning 1', ana, 'Invasor'), format('insert into public.tb_medicao (usuario_id, indicador_id, data_medicao, valor) values (%L, %L, current_date - 1, 50) returning 1', ana, 'peso_kg')] loop ok := ok and pg_temp.como(tre, q) = nada; end loop;
  foreach q in array array[format('with u as (update public.tb_plano set nome = %L where usuario_id = %L returning 1) select count(*) from u', 'Invasor', ana), format('with d as (delete from public.tb_sessao where usuario_id = %L returning 1) select count(*) from d', ana)] loop ok := ok and pg_temp.como(tre, q) = '0'; end loop;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '20 mesmo com vínculo, o profissional não grava nem apaga nada na conta do aluno');
  x := pg_temp.como(tre, 'select nome || coalesce(peso_kg::text, $$ sem peso$$) || treinos_7d from public.fn_prof_alunos()'); y := pg_temp.como(nut, 'select count(*) from public.fn_prof_alunos()');
  res := res || (case when x = 'Ana da manhã sem peso1' and y = '0' then 'ok    ' else 'FALHA ' end || '21 a lista de alunos mostra só o liberado, e só os próprios (' || coalesce(x, '-') || ')');

  -- 22 a 24: aluno manda nas permissões
  x := pg_temp.como(tre, format('select public.fn_vinculo_permissoes(%L, array[%L], %L)', vt, 'corpo.ver', 'v1')); y := pg_temp.como(bia, format('select public.fn_vinculo_permissoes(%L, array[%L], %L)', vt, 'corpo.ver', 'v1'));
  res := res || (case when x = nada and y = nada then 'ok    ' else 'FALHA ' end || '22 nem o profissional nem outro aluno mudam as permissões');
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L, %L, %L], %L)', vt, 'corpo.ver', 'treino.prescrever', 'equipe.conversar', 'v1'));
  x := pg_temp.como(tre, format('select public.fn_aluno_dados(%L, %L)->%L->0->>%L', ana, 'corpo.ver', 'tb_medicao', 'valor')); y := pg_temp.como(tre, format('select public.fn_aluno_dados(%L, %L)', ana, 'execucao.ver')); z := pg_temp.como(tre, format('select public.fn_aluno_dados(%L, %L)::text', ana, 'corpo.ver'));
  res := res || (case when x like '60%' and y = nada and z not like '%sono_h%' then 'ok    ' else 'FALHA ' end || '23 ligar e desligar vale na hora, e peso não traz sono junto');
  x := pg_temp.como(ana, 'select count(*) from public.fn_meus_acessos()'); y := pg_temp.como(tre, 'select count(*) from public.fn_meus_acessos()'); select count(*) into n from privado.tb_consentimento where vinculo_id = vt;
  begin update privado.tb_consentimento set permissoes = '{}' where vinculo_id = vt; z := 'mudou'; exception when others then z := 'fixo'; end;
  res := res || (case when x::int >= 3 and y = '0' and n = 2 and z = 'fixo' then 'ok    ' else 'FALHA ' end || '24 o aluno vê quem acessou o quê, e o consentimento fica guardado sem poder mudar');

  -- 25 a 31: prescrição
  x := pg_temp.como(tre, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Dieta', '{}')); y := pg_temp.como(nut, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Dieta', '{}')); z := pg_temp.como(bia, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', bia, 'treino', 'Eu mesma', '{}'));
  res := res || (case when x = nada and y = nada and z = nada then 'ok    ' else 'FALHA ' end || '25 papel de treino não prescreve dieta, e ninguém prescreve sem vínculo');
  pid := pg_temp.como(tre, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'treino', 'Treino 1', '{"v":1}'))::uuid;
  x := pg_temp.como(ana, 'select count(*) from public.fn_prescricoes()'); y := pg_temp.como(nut, format('select public.fn_prescricao_publicar(%L)', pid)); z := pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada'));
  res := res || (case when x = '0' and y = nada and z = nada then 'ok    ' else 'FALHA ' end || '26 rascunho é só de quem escreve: aluno não vê, outro não publica');
  perform pg_temp.como(tre, format('select public.fn_prescricao_publicar(%L, %L)', pid, 'Bora!'));
  x := pg_temp.como(ana, 'select autor_nome || (valida_ate - (now() at time zone $$America/Sao_Paulo$$)::date) from public.fn_prescricoes()'); y := pg_temp.como(tre, format('select public.fn_prescricao_salvar(%L, %L, %L, %L, %L)', ana, 'treino', 'Mudei', '{}', pid)); z := pg_temp.como(tre, format('select public.fn_prescricao_descartar(%L)', pid));
  begin update privado.tb_prescricao set conteudo = '{}' where prescricao_id = pid; q := 'mudou'; exception when others then q := 'fixa'; end;
  res := res || (case when x = 'Pessoa do treino30' and y = nada and z = nada and q = 'fixa' then 'ok    ' else 'FALHA ' end || '27 publicada leva o nome do autor, vale 30 dias e não muda mais');
  x := pg_temp.como(bia, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada')); y := pg_temp.como(tre, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada')); perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada'));
  res := res || (case when x = nada and y = nada and (select resposta from privado.tb_prescricao where prescricao_id = pid) = 'aplicada' and exists (select 1 from public.tb_plano where plano_id = pl and nome = 'Plano da Ana') then 'ok    ' else 'FALHA ' end || '28 só o aluno aceita, e publicar não mexe no plano que está na conta dele');
  pid2 := pg_temp.como(tre, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'treino', 'Treino 2', '{"v":2}'))::uuid; perform pg_temp.como(tre, format('select public.fn_prescricao_publicar(%L, %L)', pid2, 'Cuide do sono.'));
  select count(*) into n from privado.tb_prescricao where aluno_id = ana and situacao = 'publicada';
  res := res || (case when n = 1 and (select situacao from privado.tb_prescricao where prescricao_id = pid) = 'substituida' then 'ok    ' else 'FALHA ' end || '29 a nova substitui a anterior, que continua no histórico');

  -- 30 a 33: dois profissionais no mesmo aluno
  cod := pg_temp.como(nut, $q$select public.fn_prof_convidar('dieta')$q$);
  vn := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L, %L, %L], %L, true)', cod, 'dieta.ver', 'dieta.prescrever', 'equipe.conversar', 'v1'))::uuid;
  x := pg_temp.como(nut, format('select count(*) from public.fn_prescricoes(%L)', ana)); perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L, %L, %L, %L], %L)', vn, 'dieta.ver', 'dieta.prescrever', 'equipe.conversar', 'treino.ver', 'v1')); y := pg_temp.como(nut, format('select string_agg(titulo, %L) from public.fn_prescricoes(%L)', ',', ana));
  q := format('select count(*) || coalesce(max(titulo), $$-$$) || coalesce(max(recado), $$ sem recado$$) from public.fn_prescricoes(%L)', ana); ok := y is null; perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid2, 'recusada')); ok := ok and pg_temp.como(nut, q) = '0- sem recado';
  perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid2, 'aplicada')); y := pg_temp.como(nut, q); z := pg_temp.como(nut, format('select public.fn_aluno_dados(%L, %L)->$$tb_plano$$->0->>$$nome$$', ana, 'treino.ver'));
  res := res || (case when x = '0' and z = 'Plano da Ana' then 'ok    ' else 'FALHA ' end || '30 quem cuida da dieta só vê o treino em uso se o aluno liberar (' || coalesce(z, '-') || ')');
  res := res || (case when ok and y = '0- sem recado' then 'ok    ' else 'FALHA ' end || '48 o documento de uma prescrição é só de quem escreveu e do aluno: o colega lê o plano em uso (' || coalesce(y, '-') || ')');
  x := pg_temp.como(ana, 'select string_agg(recado, $$/$$ order by recado) from public.fn_prescricoes()'); y := pg_temp.como(tre, format('select string_agg(recado, $$/$$ order by recado) from public.fn_prescricoes(%L)', ana));
  res := res || (case when x = 'Bora!/Cuide do sono.' and y = x then 'ok    ' else 'FALHA ' end || '49 aluno e autor continuam lendo o recado da prescrição');
  perform pg_temp.como(tre, format('select public.fn_equipe_escrever(%L, %L)', 'Subi o volume de pernas.', ana)); x := pg_temp.como(nut, format('select texto from public.fn_equipe_recados(%L)', ana)); y := pg_temp.como(ana, 'select texto from public.fn_equipe_recados()'); z := pg_temp.como(con, format('select count(*) from public.fn_equipe_recados(%L)', ana));
  res := res || (case when x = y and x like 'Subi%' and z = nada then 'ok    ' else 'FALHA ' end || '31 os recados chegam aos dois profissionais e ao aluno, e a mais ninguém');
  select coalesce(sum(vezes), 0) into n from privado.tb_acesso_dia where vinculo_id = vn and permissao_id = 'equipe.conversar'; perform pg_temp.como(nut, format('select public.fn_equipe_escrever(%L, %L)', 'Certo.', ana)); perform pg_temp.como(nut, format('select count(*) from public.fn_equipe_recados(%L)', ana));
  res := res || (case when (select vezes from privado.tb_acesso_dia where vinculo_id = vn and permissao_id = 'equipe.conversar') = n + 2 then 'ok    ' else 'FALHA ' end || '53 cada visita conta uma vez no registro de acesso, com quantos vínculos houver'); delete from privado.tb_recado_equipe where texto = 'Certo.';
  insert into privado.tb_recado_equipe (aluno_id, autor_id, autor_nome, texto, criado_em) values (ana, ana, 'Ana', 'De antes', now() - interval '3 days'); q := format('select string_agg(texto, $$/$$ order by criado_em) from public.fn_equipe_recados(%L)', ana);
  x := pg_temp.como(nut, q); update privado.tb_vinculo set iniciado_em = now() - interval '5 days' where vinculo_id = vt; y := pg_temp.como(tre, q); z := pg_temp.como(ana, q); update privado.tb_vinculo set iniciado_em = now() where vinculo_id = vt;
  res := res || (case when x like 'Subi%' and y like 'De antes/Subi%' and z = y then 'ok    ' else 'FALHA ' end || '47 cada profissional lê os recados a partir do próprio acompanhamento, e o aluno lê todos (' || coalesce(x, '-') || ')');
  cod := pg_temp.como(con, $q$select public.fn_prof_convidar('consultoria')$q$); x := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L], %L, true)', cod, 'treino.prescrever', 'v1'));
  y := pg_temp.como(bia, format('select public.fn_convite_aceitar(%L, array[%L, %L], %L, true)', cod, 'treino.prescrever', 'dieta.prescrever', 'v1'));
  res := res || (case when x = 'erro:P0001' and y like '%-%' then 'ok    ' else 'FALHA ' end || '32 só uma pessoa monta o treino de cada aluno; a consultoria monta treino e dieta com um vínculo só');
  x := pg_temp.como(con, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', bia, 'dieta', 'Cardápio', '{}')); y := pg_temp.como(con, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Cardápio', '{}'));
  res := res || (case when x like '%-%' and y = nada then 'ok    ' else 'FALHA ' end || '33 a consultoria atende só quem aceitou');

  x := pg_temp.como(con, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', bia, 'dieta', 'Cardápio 2', '{"v":2}')); y := pg_temp.como(con, format('select string_agg(titulo, %L) from public.fn_prescricoes(%L)', ',', bia));
  perform pg_temp.como(con, format('select public.fn_prescricao_publicar(%L)', x)); z := pg_temp.como(con, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', bia, 'treino', 'Treino', '{}')); perform pg_temp.como(con, format('select public.fn_prescricao_publicar(%L)', z));
  perform pg_temp.como(con, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', bia, 'treino', 'Próximo', '{}'));
  res := res || (case when y = 'Cardápio 2' then 'ok    ' else 'FALHA ' end || '44 salvar de novo sem o número do rascunho muda o que já existe, não cria outro');
  x := pg_temp.como(con, $q$select count(*) || coalesce(max(treino->>'rascunho'), '-') || coalesce(max(dieta->>'rascunho'), '-') || bool_and((treino->>'valida_ate') is not null and (dieta->>'valida_ate') is not null) from public.fn_prof_alunos()$q$);
  res := res || (case when x = '1truefalsetrue' then 'ok    ' else 'FALHA ' end || '45 treino e dieta publicados pela mesma pessoa são uma linha só na lista (' || coalesce(x, '-') || ')');

  -- 34 a 36: rascunho não escapa por outra porta
  pid := pg_temp.como(tre, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'treino', 'Parado', '{}'))::uuid;
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L], %L)', vt, 'treino.ver', 'v1')); x := pg_temp.como(tre, format('select public.fn_prescricao_publicar(%L)', pid));
  res := res || (case when x = nada then 'ok    ' else 'FALHA ' end || '34 sem a permissão de montar, rascunho antigo não é publicado');
  cod := pg_temp.como(con, $q$select public.fn_prof_convidar('consultoria')$q$); y := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L, %L], %L, true)', cod, 'treino.ver', 'treino.prescrever', 'v1')); x := pg_temp.como(con, format('select public.fn_prescricao_publicar(%L)', pid)); z := pg_temp.como(con, format('select string_agg(titulo, %L) from public.fn_prescricoes(%L)', ',', ana));
  res := res || (case when y like '%-%' and x = nada and z is null then 'ok    ' else 'FALHA ' end || '35 quem monta o treino agora não vê nem publica o rascunho do anterior');
  perform pg_temp.como(ana, format('select public.fn_vinculo_encerrar(%L)', y)); insert into privado.tb_vinculo_permissao values (y::uuid, 'treino.ver'); x := pg_temp.como(con, format('select public.fn_aluno_dados(%L, %L)', ana, 'treino.ver')); delete from privado.tb_vinculo_permissao where vinculo_id = y::uuid;
  res := res || (case when x = nada then 'ok    ' else 'FALHA ' end || '36 vínculo encerrado barra mesmo que uma permissão tenha sobrado');
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L, %L, %L], %L)', vt, 'corpo.ver', 'treino.prescrever', 'equipe.conversar', 'v1'));

  x := pg_temp.como(tre, $q$select coalesce(dor->>'regiao', 'sem dor') || coalesce(dor->>'intensidade', '') || coalesce(dias_plano::text, ' sem plano') from public.fn_prof_alunos()$q$);
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L, %L], %L)', vt, 'saude.ver', 'treino.ver', 'v1')); y := pg_temp.como(tre, $q$select coalesce(dor->>'regiao', 'sem dor') || coalesce(dor->>'intensidade', '') || coalesce(dias_plano::text, ' sem plano') from public.fn_prof_alunos()$q$);
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L, %L, %L], %L)', vt, 'corpo.ver', 'treino.prescrever', 'equipe.conversar', 'v1'));
  res := res || (case when x = 'sem dor sem plano' and y = 'Lombar30' and exists (select 1 from privado.tb_acesso_dia where vinculo_id = vt and permissao_id = 'saude.ver') then 'ok    ' else 'FALHA ' end || '46 dor e plano só aparecem na lista se o aluno liberar, e o acesso fica anotado (' || coalesce(y, '-') || ')');

  -- 55: a resposta chega a quem ainda pode ver ou montar aquela parte
  q := format('select coalesce(max(p.resposta), $$nada$$) || $$ $$ || coalesce((select max(a.treino->>$$resposta$$) from public.fn_prof_alunos() a where a.aluno_id = %L), $$nada$$) from public.fn_prescricoes(%L) p where p.prescricao_id = %L', ana, ana, pid2); x := pg_temp.como(tre, q);
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L], %L)', vt, 'corpo.ver', 'v1')); perm := pg_temp.como(tre, q); update privado.tb_prescricao set resposta = 'recusada', respondida_em = now() + interval '1 hour' where prescricao_id = pid2; y := pg_temp.como(tre, q);
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L, %L, %L], %L)', vt, 'corpo.ver', 'treino.prescrever', 'equipe.conversar', 'v1')); z := pg_temp.como(tre, q); update privado.tb_prescricao set resposta = 'aplicada', respondida_em = now() where prescricao_id = pid2;
  res := res || (case when x = 'aplicada aplicada' and perm = x and y = 'nada nada' and z = 'recusada recusada' then 'ok    ' else 'FALHA ' end || '55 a resposta do aluno chega a quem ainda vê ou monta aquela parte (' || coalesce(y, '-') || ')');

  -- 37 a 40: fim
  perform pg_temp.como(dona, $q$select public.fn_dona_suspender('dieta@exemplo.invalid', 'dieta')$q$); x := pg_temp.como(nut, format('select public.fn_aluno_dados(%L, %L)', ana, 'dieta.ver')); y := pg_temp.como(nut, 'select count(*) from public.fn_prof_alunos()'); perform pg_temp.como(dona, $q$select public.fn_dona_suspender('dieta@exemplo.invalid', 'dieta', false)$q$); z := pg_temp.como(nut, format('select public.fn_aluno_dados(%L, %L)', ana, 'dieta.ver'));
  res := res || (case when x = nada and y = '0' and z like '{%' then 'ok    ' else 'FALHA ' end || '37 profissional suspenso perde tudo na hora');
  pid := pg_temp.como(tre, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'treino', 'Rascunho', '{}'))::uuid; x := pg_temp.como(bia, format('select public.fn_vinculo_encerrar(%L)', vt)); perform pg_temp.como(ana, format('select public.fn_vinculo_encerrar(%L)', vt)); ok := x = nada;
  foreach perm in array todas loop ok := ok and pg_temp.como(tre, format('select public.fn_aluno_dados(%L, %L)', ana, perm)) = nada; end loop;
  foreach q in array array[format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'treino', 'Volta', '{}'), format('select public.fn_prescricao_publicar(%L)', pid), format('select count(*) from public.fn_equipe_recados(%L)', ana), format('select public.fn_equipe_escrever(%L, %L)', 'oi', ana), format('select public.fn_vinculo_permissoes(%L, array[%L], %L)', vt, 'corpo.ver', 'v1')] loop ok := ok and pg_temp.como(tre, q) = nada; end loop;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '38 encerrado o vínculo, nenhuma porta continua aberta, e estranho não encerra o dos outros');
  x := pg_temp.como(ana, $q$select string_agg(titulo, ',' order by titulo) from public.fn_prescricoes()$q$); y := pg_temp.como(tre, format($q$select string_agg(titulo, ',' order by titulo) from public.fn_prescricoes(%L)$q$, ana));
  res := res || (case when x = 'Treino 1,Treino 2' and y = x then 'ok    ' else 'FALHA ' end || '39 o aluno fica com os treinos que recebeu, quem escreveu fica com cópia, e o rascunho some');
  q := format('select coalesce(max(resposta), $$nada$$) from public.fn_prescricoes(%L) where prescricao_id = %L', ana, pid2); x := pg_temp.como(tre, q);
  update privado.tb_prescricao set resposta = 'recusada', respondida_em = now() + interval '1 hour' where prescricao_id = pid2; y := pg_temp.como(tre, q); z := pg_temp.como(ana, q);
  res := res || (case when x = 'aplicada' and y = 'nada' and z = 'recusada' then 'ok    ' else 'FALHA ' end || '50 quem saiu não fica sabendo da resposta que o aluno deu depois do fim (' || coalesce(y, '-') || ')');
  x := pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L], %L)', vt, 'treino.ver', 'v1'));
  res := res || (case when x = nada then 'ok    ' else 'FALHA ' end || '40 vínculo encerrado não volta sem convite novo');

  -- 41 a 43: apagar a conta
  x := pg_temp.como(ana, $q$select public.fn_excluir_minha_conta('errada')$q$); y := pg_temp.como(dona, $q$select public.fn_excluir_minha_conta('senha-da-dona')$q$);
  res := res || (case when x = 'erro:28P01' and y in ('erro:P0001', 'erro:28P01') and exists (select 1 from auth.users where id = dona) then 'ok    ' else 'FALHA ' end || '41 apagar a conta pede a senha certa, e a conta dona não se apaga');
  perform pg_temp.como(con, $q$select public.fn_prof_convidar('consultoria', null, 'novo@exemplo.invalid')$q$); perform pg_temp.como(dona, $q$select public.fn_convidar('amiga@exemplo.invalid')$q$);
  -- o mesmo e-mail que a dona já tinha convidado: cancelar o do profissional, ou apagar a conta dele, não mexe no convite dela
  perform pg_temp.como(con, $q$select public.fn_prof_convidar('consultoria', null, 'amiga@exemplo.invalid')$q$); perform pg_temp.como(con, $q$select public.fn_prof_cancelar_convite(convite_id) from public.fn_prof_convites() order by expira_em desc limit 1$q$);
  perform pg_temp.como(con, $q$select count(public.fn_prof_cancelar_convite(convite_id)) from public.fn_prof_convites()$q$); z := (select count(*) from privado.tb_convite where email in ('amiga@exemplo.invalid', 'novo@exemplo.invalid'))::text;
  res := res || (case when z = '1' and exists (select 1 from privado.tb_convite where email = 'amiga@exemplo.invalid') then 'ok    ' else 'FALHA ' end || '54 cancelar o convite do profissional fecha só o cadastro que ele abriu; o que a dona já tinha liberado fica');
  perform pg_temp.como(con, $q$select public.fn_prof_convidar('consultoria', null, 'novo@exemplo.invalid')$q$); perform pg_temp.como(con, $q$select public.fn_prof_convidar('consultoria', null, 'amiga@exemplo.invalid')$q$); ok := exists (select 1 from privado.tb_convite where email = 'novo@exemplo.invalid');
  perform pg_temp.como(con, $q$select public.fn_excluir_minha_conta('senha-de-teste')$q$); x := pg_temp.como(bia, 'select nome || (encerrado_em is not null) from public.fn_meus_profissionais()');
  res := res || (case when x = 'Pessoa da consultoriatrue' and not exists (select 1 from auth.users where id = con) then 'ok    ' else 'FALHA ' end || '42 profissional que apaga a conta sai do vínculo, e o aluno continua sabendo quem foi');
  res := res || (case when ok and not exists (select 1 from privado.tb_convite where email = 'novo@exemplo.invalid') and exists (select 1 from privado.tb_convite where email = 'amiga@exemplo.invalid') then 'ok    ' else 'FALHA ' end || '51 profissional que apaga a conta leva os convites em aberto, e os da dona ficam');
  x := pg_temp.como(ana, $q$select public.fn_excluir_minha_conta('senha-de-teste')$q$);
  ok := not exists (select 1 from auth.users where id = ana) and not exists (select 1 from privado.tb_prescricao where aluno_id = ana) and not exists (select 1 from privado.tb_vinculo where aluno_id = ana) and not exists (select 1 from privado.tb_convite where email = 'ana@exemplo.invalid');
  for tb in select tablename from pg_policies where schemaname = 'public' and policyname like 'dono%' loop execute format('select not exists (select 1 from public.%I where usuario_id = %L)', tb, ana) into q; ok := ok and q::boolean; end loop;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '43 aluno com plano, treino e prescrição apaga a conta e não sobra nada (' || coalesce(x, 'sem erro') || ')');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%', (select count(*) from unnest(res) r where r like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end $t$;
