-- Testes da área do aluno (013): ficha, novidades, recados lidos e cardápio de antes.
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
  dona uuid; ana uuid := gen_random_uuid(); bia uuid := gen_random_uuid(); tre uuid := gen_random_uuid(); nut uuid := gen_random_uuid();
  res text[] := '{}'; x text; y text; z text; cod text; vt uuid; vn uuid; pid text; n int; ok boolean; q text; i int;
  nada constant text := 'erro:42501';
  ficha constant text := '{"geral":{"objetivo":"forca"},"treino":{"nivel":"iniciante"},"saude":{"sinais":["peito"]},"comida":{"alergias":"camarao"}}';
begin
  select u.id into dona from auth.users u order by u.created_at, u.id limit 1;
  insert into privado.tb_convite values ('ana@exemplo.invalid'), ('bia@exemplo.invalid'), ('treino@exemplo.invalid'), ('dieta@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) select i2, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', e, extensions.crypt('senha-de-teste', extensions.gen_salt('bf', 4)), now(), now()
    from (values (ana, 'ana@exemplo.invalid'), (bia, 'bia@exemplo.invalid'), (tre, 'treino@exemplo.invalid'), (nut, 'dieta@exemplo.invalid')) v(i2, e);

  -- 01 a 03: superfície
  select count(*) into n from pg_proc p where p.pronamespace in ('public'::regnamespace, 'privado'::regnamespace) and p.prosecdef and (not (p.proconfig @> array['search_path=""']) or (has_function_privilege('anon', p.oid, 'execute') and has_schema_privilege('anon', p.pronamespace, 'usage')));
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '01 toda função tem search_path vazio e visitante não executa nenhuma');
  select count(*) into n from pg_class c where c.relnamespace = 'privado'::regnamespace and c.relkind = 'r' and (not c.relrowsecurity or has_table_privilege('authenticated', c.oid, 'select,insert,update,delete') or has_table_privilege('anon', c.oid, 'select,insert,update,delete'));
  res := res || (case when n = 0 then 'ok    ' else 'FALHA ' end || '02 nenhuma conta lê ou grava as tabelas novas direto');
  ok := pg_temp.como(null, 'select public.fn_ficha()') is null and pg_temp.como(null, 'select public.fn_aluno_novidades()') is null and pg_temp.como(null, 'select count(*) from public.fn_cardapios_guardados()') = '0' and pg_temp.como(null, 'select count(*) from public.fn_prof_recados_novos()') = '0'
    and pg_temp.como(null, $q$select public.fn_ficha_salvar('{}')$q$) = nada and pg_temp.como(null, 'select public.fn_equipe_lido(now())') = nada and pg_temp.como(null, format('select public.fn_ficha_aluno(%L)', ana)) = nada and pg_temp.como(null, $q$select public.fn_cardapio_guardar(gen_random_uuid(), '{"itens":[]}')$q$) = nada;
  res := res || (case when ok then 'ok    ' else 'FALHA ' end || '03 sessão sem identidade não vê nem grava nada');

  -- 04: sem profissional, nada de dado de saúde guardado
  x := pg_temp.como(ana, format('select public.fn_ficha_salvar(%L)', ficha));
  res := res || (case when x = 'erro:P0001' and not exists (select 1 from privado.tb_ficha) then 'ok    ' else 'FALHA ' end || '04 sem profissional a ficha não é guardada');

  perform pg_temp.como(dona, $q$select public.fn_dona_profissional('treino@exemplo.invalid', 'treino', 'Pessoa do treino')$q$); perform pg_temp.como(dona, $q$select public.fn_dona_profissional('dieta@exemplo.invalid', 'dieta', 'Pessoa da dieta')$q$);
  cod := pg_temp.como(tre, $q$select public.fn_prof_convidar('treino')$q$); vt := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L, %L, %L], %L, true)', cod, 'treino.ver', 'treino.prescrever', 'equipe.conversar', 'v1'))::uuid;
  cod := pg_temp.como(nut, $q$select public.fn_prof_convidar('dieta')$q$); vn := pg_temp.como(ana, format('select public.fn_convite_aceitar(%L, array[%L, %L], %L, true)', cod, 'dieta.ver', 'dieta.prescrever', 'v1'))::uuid;

  -- 05 a 09: ficha
  x := pg_temp.como(tre, format('select public.fn_ficha_aluno(%L)', ana));
  perform pg_temp.como(ana, format('select public.fn_ficha_salvar(%L)', ficha)); y := pg_temp.como(ana, $q$select public.fn_ficha()->'respostas'->'saude'->'sinais'->>0$q$);
  res := res || (case when x is null and y = 'peito' then 'ok    ' else 'FALHA ' end || '05 o aluno grava e relê a própria ficha; antes disso o profissional recebe vazio');
  x := pg_temp.como(tre, format($q$select (select string_agg(k, ',' order by k) from jsonb_object_keys(public.fn_ficha_aluno(%L)->'respostas') k)$q$, ana)); y := pg_temp.como(nut, format($q$select (select string_agg(k, ',' order by k) from jsonb_object_keys(public.fn_ficha_aluno(%L)->'respostas') k)$q$, ana));
  res := res || (case when x = 'geral,treino' and y = 'comida,geral' then 'ok    ' else 'FALHA ' end || '06 cada profissional lê só a parte liberada, e a saúde não vai junto (' || coalesce(x, '-') || ' / ' || coalesce(y, '-') || ')');
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L], %L)', vt, 'saude.ver', 'v1')); x := pg_temp.como(tre, format('select public.fn_ficha_aluno(%L)->%L->%L', ana, 'respostas', 'saude')); y := pg_temp.como(tre, format('select public.fn_ficha_aluno(%L)->%L->%L', ana, 'respostas', 'treino'));
  res := res || (case when x like '%peito%' and y is null and exists (select 1 from privado.tb_acesso_dia where vinculo_id = vt and permissao_id = 'saude.ver') then 'ok    ' else 'FALHA ' end || '07 mudou a permissão, muda a parte da ficha na hora, e o acesso fica anotado');
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L], %L)', vt, 'equipe.conversar', 'v1'));
  x := pg_temp.como(tre, format('select public.fn_ficha_aluno(%L)', ana)); y := pg_temp.como(bia, format('select public.fn_ficha_aluno(%L)', ana)); z := pg_temp.como(dona, format('select public.fn_ficha_aluno(%L)', ana)); q := pg_temp.como(tre, format('select public.fn_ficha_aluno(%L)', gen_random_uuid()));
  res := res || (case when x = nada and y = nada and z = nada and q = nada then 'ok    ' else 'FALHA ' end || '08 sem a permissão, estranho e conta dona recebem a mesma recusa');
  ok := true; foreach q in array array['[]', '"x"', '{"outra":{}}', '{"saude":"texto"}', '{"geral":{"conte":"' || repeat('x', 9000) || '"}}'] loop ok := ok and pg_temp.como(ana, format('select public.fn_ficha_salvar(%L)', q)) in ('erro:22023', 'erro:23514'); end loop;
  res := res || (case when ok and pg_temp.como(ana, $q$select public.fn_ficha()->'respostas'->'geral'->>'objetivo'$q$) = 'forca' then 'ok    ' else 'FALHA ' end || '09 ficha em formato estranho ou grande demais é recusada, e a que valia fica');

  -- 10 a 12: recados
  perform pg_temp.como(ana, $q$select public.fn_equipe_escrever('Doeu o ombro.')$q$); perform pg_temp.como(ana, $q$select public.fn_equipe_escrever('Melhorou.')$q$); update privado.tb_recado_equipe set criado_em = clock_timestamp() + interval '1 second' where texto = 'Melhorou.'; update privado.tb_recado_equipe set criado_em = clock_timestamp() where texto = 'Doeu o ombro.';
  x := pg_temp.como(tre, 'select novos from public.fn_prof_recados_novos()'); y := pg_temp.como(nut, 'select count(*) from public.fn_prof_recados_novos()'); z := pg_temp.como(ana, $q$select public.fn_aluno_novidades()->>'recados'$q$);
  res := res || (case when x = '2' and y = '0' and z = '0' then 'ok    ' else 'FALHA ' end || '10 recado do aluno é novo só para quem ele deixou conversar, e não para ele mesmo');
  update privado.tb_recado_equipe set criado_em = now() - interval '1 hour' where texto = 'Doeu o ombro.'; update privado.tb_recado_equipe set criado_em = now() - interval '1 minute' where texto = 'Melhorou.'; update privado.tb_vinculo set iniciado_em = now() - interval '1 day' where vinculo_id = vt;
  perform pg_temp.como(tre, format('select public.fn_equipe_lido(%L, %L)', now() - interval '30 minutes', ana)); x := pg_temp.como(tre, 'select novos from public.fn_prof_recados_novos()');
  perform pg_temp.como(tre, format('select public.fn_equipe_lido(%L, %L)', now() - interval '2 hours', ana)); y := pg_temp.como(tre, 'select novos from public.fn_prof_recados_novos()'); perform pg_temp.como(tre, format('select public.fn_equipe_lido(%L, %L)', now() + interval '9 days', ana)); z := pg_temp.como(tre, 'select count(*) from public.fn_prof_recados_novos()');
  res := res || (case when x = '1' and y = '1' and z = '0' and (select lido_em from privado.tb_recado_lido where usuario_id = tre) <= now() then 'ok    ' else 'FALHA ' end || '11 marcar como lido não volta atrás nem alcança recado que ainda não chegou');
  x := pg_temp.como(nut, format('select public.fn_equipe_lido(now(), %L)', ana)); y := pg_temp.como(bia, format('select public.fn_equipe_lido(now(), %L)', ana));
  perform pg_temp.como(tre, format('select public.fn_equipe_escrever(%L, %L)', 'Segura o supino.', ana)); update privado.tb_recado_equipe set criado_em = now() - interval '1 second' where texto = 'Segura o supino.'; z := pg_temp.como(ana, $q$select public.fn_aluno_novidades()->>'recados'$q$); perform pg_temp.como(ana, 'select public.fn_equipe_lido(now())');
  res := res || (case when x = nada and y = nada and z = '1' and pg_temp.como(ana, $q$select public.fn_aluno_novidades()->>'recados'$q$) = '0' then 'ok    ' else 'FALHA ' end || '12 quem não conversa não marca leitura, e o aluno vê o recado novo até abrir');

  -- 13 e 14: prescrição que espera resposta
  pid := pg_temp.como(nut, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Dieta 1', '{"v":1}')); x := pg_temp.como(ana, $q$select jsonb_array_length(public.fn_aluno_novidades()->'pendentes')$q$); perform pg_temp.como(nut, format('select public.fn_prescricao_publicar(%L)', pid));
  y := pg_temp.como(ana, $q$select public.fn_aluno_novidades()->'pendentes'->0->>'titulo'$q$); z := pg_temp.como(bia, $q$select jsonb_array_length(public.fn_aluno_novidades()->'pendentes')$q$); q := pg_temp.como(ana, $q$select public.fn_aluno_novidades()::text like '%conteudo%'$q$);
  res := res || (case when x = '0' and y = 'Dieta 1' and z = '0' and q = 'false' then 'ok    ' else 'FALHA ' end || '13 só a publicada aparece como pendente, só para o próprio aluno, e sem o conteúdo');
  perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'recusada')); x := pg_temp.como(ana, $q$select jsonb_array_length(public.fn_aluno_novidades()->'pendentes')$q$);
  res := res || (case when x = '0' then 'ok    ' else 'FALHA ' end || '14 respondida deixa de ser pendente');

  -- 20 e 21: vencimento
  pid := pg_temp.como(nut, format('select public.fn_prescricao_salvar(%L, %L, %L, %L)', ana, 'dieta', 'Dieta 2', '{"v":2}')); perform pg_temp.como(nut, format('select public.fn_prescricao_publicar(%L, null, %L)', pid, current_date + 3)); q := $q$select jsonb_array_length(public.fn_aluno_novidades()->'vencem')$q$; x := pg_temp.como(ana, q); perform pg_temp.como(ana, format('select public.fn_prescricao_responder(%L, %L)', pid, 'aplicada')); y := pg_temp.como(ana, q); z := pg_temp.como(bia, q);
  res := res || (case when x = '0' and y = '1' and z = '0' then 'ok    ' else 'FALHA ' end || '20 o aviso de vencimento vale só para o que está em uso, e só para o próprio aluno');
  update privado.tb_vinculo_permissao set permissao_id = 'saude.ver' where vinculo_id = vn and permissao_id = 'dieta.prescrever'; x := pg_temp.como(ana, q); update privado.tb_vinculo_permissao set permissao_id = 'dieta.prescrever' where vinculo_id = vn and permissao_id = 'saude.ver';
  res := res || (case when x = '0' then 'ok    ' else 'FALHA ' end || '21 quem não monta mais a dieta não gera aviso de vencimento');

  -- 22: de quem é a dieta em uso (o app não mexe nas calorias dela)
  q := $q$select public.fn_aluno_novidades()->>'dieta_de'$q$; perform pg_temp.como(ana, format('select public.fn_dieta_usar(%L)', pid)); x := pg_temp.como(ana, q); update privado.tb_vinculo_permissao set permissao_id = 'saude.ver' where vinculo_id = vn and permissao_id = 'dieta.prescrever'; y := coalesce(pg_temp.como(ana, q), 'nada'); update privado.tb_vinculo_permissao set permissao_id = 'dieta.prescrever' where vinculo_id = vn and permissao_id = 'saude.ver'; z := coalesce(pg_temp.como(bia, q), 'nada');
  res := res || (case when x = vn::text and y = 'nada' and z = 'nada' then 'ok    ' else 'FALHA ' end || '22 a dieta em uso aponta quem a escreveu só enquanto essa pessoa pode montar a dieta');

  -- 23: o aluno diz qual dieta está em uso
  perform pg_temp.como(ana, 'select public.fn_dieta_usar()'); x := coalesce(pg_temp.como(ana, q), 'nada'); y := pg_temp.como(bia, format('select public.fn_dieta_usar(%L)', pid)); z := coalesce(pg_temp.como(bia, q), 'nada'); perform pg_temp.como(ana, format('select public.fn_dieta_usar(%L)', pid));
  res := res || (case when x = 'nada' and y = nada and z = 'nada' and pg_temp.como(ana, q) = vn::text and pg_temp.como(ana, $q$select public.fn_aluno_novidades()->>'dieta_id'$q$) = pid then 'ok    ' else 'FALHA ' end || '23 voltar ao cardápio próprio tira a marca, usar de novo devolve, e a dieta alheia é recusada');

  -- 15 e 16: cardápio de antes
  for i in 1..7 loop q := gen_random_uuid()::text; perform pg_temp.como(ana, format('select public.fn_cardapio_guardar(%L, %L)', q, format('{"itens":[],"n":%s}', i))); perform pg_temp.como(ana, format('select public.fn_cardapio_guardar(%L, %L)', q, '{"itens":[],"n":99}')); update privado.tb_cardapio_guardado set guardado_em = now() - make_interval(mins => 10 - i) where cardapio_guardado_id = q::uuid; end loop;
  x := pg_temp.como(ana, $q$select string_agg(conteudo->>'n', ',') from public.fn_cardapios_guardados()$q$); y := pg_temp.como(bia, 'select count(*) from public.fn_cardapios_guardados()'); z := pg_temp.como(tre, 'select count(*) from public.fn_cardapios_guardados()');
  res := res || (case when x = '7,6,5,4,3' and y = '0' and z = '0' then 'ok    ' else 'FALHA ' end || '15 ficam os cinco últimos, repetir o pedido não muda nada, e só o dono vê (' || coalesce(x, '-') || ')');
  perform pg_temp.como(bia, format('select public.fn_cardapio_guardar(%L, %L)', q, '{"itens":[],"n":1}'));
  res := res || (case when pg_temp.como(ana, 'select count(*) from public.fn_cardapios_guardados()') = '5' and pg_temp.como(bia, 'select count(*) from public.fn_cardapios_guardados()') = '0' and pg_temp.como(ana, $q$select public.fn_cardapio_guardar(gen_random_uuid(), '{"itens":1}')$q$) = 'erro:23514' then 'ok    ' else 'FALHA ' end || '16 id de outra conta não sobrescreve, e formato estranho é recusado');

  -- 17 a 19: fim
  perform pg_temp.como(ana, format('select public.fn_vinculo_permissoes(%L, array[%L, %L], %L)', vt, 'treino.ver', 'equipe.conversar', 'v1')); perform pg_temp.como(dona, $q$select public.fn_dona_suspender('treino@exemplo.invalid', 'treino')$q$); x := pg_temp.como(tre, format('select public.fn_ficha_aluno(%L)', ana)); y := pg_temp.como(tre, 'select count(*) from public.fn_prof_recados_novos()'); perform pg_temp.como(dona, $q$select public.fn_dona_suspender('treino@exemplo.invalid', 'treino', false)$q$);
  res := res || (case when x = nada and y = '0' then 'ok    ' else 'FALHA ' end || '17 profissional suspenso perde a ficha e o aviso de recado');
  perform pg_temp.como(ana, format('select public.fn_vinculo_encerrar(%L)', vt)); perform pg_temp.como(ana, $q$select public.fn_ficha_salvar(null)$q$); x := pg_temp.como(tre, format('select public.fn_ficha_aluno(%L)', ana)); y := pg_temp.como(tre, format('select public.fn_equipe_lido(now(), %L)', ana)); z := pg_temp.como(tre, 'select count(*) from public.fn_prof_recados_novos()');
  res := res || (case when x = nada and y = nada and z = '0' and pg_temp.como(ana, 'select public.fn_ficha()') is null then 'ok    ' else 'FALHA ' end || '18 encerrado o vínculo nada mais responde, e o aluno apaga a ficha quando quiser');
  perform pg_temp.como(ana, format('select public.fn_ficha_salvar(%L)', ficha)); perform pg_temp.como(ana, $q$select public.fn_excluir_minha_conta('senha-de-teste')$q$);
  res := res || (case when not exists (select 1 from auth.users where id = ana) and not exists (select 1 from privado.tb_ficha where aluno_id = ana) and not exists (select 1 from privado.tb_recado_lido where aluno_id = ana) and not exists (select 1 from privado.tb_cardapio_guardado where usuario_id = ana) then 'ok    ' else 'FALHA ' end || '19 apagar a conta leva ficha, leituras e cardápios');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%', (select count(*) from unnest(res) r where r like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end $t$;
