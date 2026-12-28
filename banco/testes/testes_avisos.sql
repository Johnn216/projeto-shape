-- Testes dos batimentos, dos lembretes e do agendador (migrações 008 e 009). Um bloco só, que termina com um erro de propósito e desfaz tudo.
-- Segunda-feira 28/12/2026; São Paulo está 3 horas atrás do UTC: 07:00 de lá = 10:00 UTC.
create function pg_temp.sai(p text) returns text language plpgsql as $$
declare v text;
begin
  begin execute p; return 'ok'; exception when others then get stacked diagnostics v = returned_sqlstate; return v; end;
end $$;
do $t$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); res text[] := '{}'; ruins text := ''; r text; c text[]; n int; m int; x record;
  p uuid := gen_random_uuid(); t1 uuid := gen_random_uuid(); s uuid := gen_random_uuid();
  seg constant timestamptz := '2026-12-28 10:05Z';
begin
  -- 01 quem pode chamar o quê
  res := res || (case when has_function_privilege('authenticated', 'public.fn_registrar_aparelho(text,text,text,text)', 'execute') and has_function_privilege('authenticated', 'public.fn_remover_aparelho(text)', 'execute')
      and not has_function_privilege('anon', 'public.fn_registrar_aparelho(text,text,text,text)', 'execute') and not has_function_privilege('anon', 'public.fn_remover_aparelho(text)', 'execute')
      and not has_function_privilege('authenticated', 'public.fn_avisos_a_enviar(timestamptz)', 'execute') and not has_function_privilege('anon', 'public.fn_avisos_a_enviar(timestamptz)', 'execute')
      and not has_function_privilege('authenticated', 'public.fn_aparelho_recusado(text)', 'execute') and not has_function_privilege('anon', 'public.fn_aparelho_recusado(text)', 'execute')
      and has_function_privilege('service_role', 'public.fn_avisos_a_enviar(timestamptz)', 'execute') and has_function_privilege('service_role', 'public.fn_aparelho_recusado(text)', 'execute')
      and not has_table_privilege('authenticated', 'public.tb_aparelho_push', 'insert, update, delete') and not has_table_privilege('anon', 'public.tb_aviso', 'select')
      and not has_table_privilege('authenticated', 'privado.tb_aviso_enviado', 'select') then 'ok    ' else 'FALHA ' end || '01 só o servidor lista e envia; a pessoa só registra e tira o próprio aparelho');

  insert into privado.tb_convite (email) values ('teste.aviso.a@exemplo.invalid'), ('teste.aviso.b@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
    select y.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', y.em, 'x', now(), now() from (values (a, 'teste.aviso.a@exemplo.invalid'), (b, 'teste.aviso.b@exemplo.invalid')) y (id, em);
  insert into public.tb_plano (plano_id, usuario_id, nome, vigente_desde) values (p, a, 'Plano', '2026-12-28');
  insert into public.tb_treino (treino_id, usuario_id, plano_id, nome, ordem) values (t1, a, p, 'Treino A', 1);
  insert into public.tb_plano_dia (usuario_id, plano_id, dia_semana, treino_id) values (a, p, 1, t1);
  insert into public.tb_sessao (sessao_id, usuario_id, treino_id, data_sessao, iniciada_em) values (s, a, t1, '2026-12-28', '2026-12-28 10:00Z');
  perform set_config('request.jwt.claim.sub', a::text, true), set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- 02 gravações do app, certas e erradas
  foreach c slice 1 in array array[
    ['ok', format('insert into public.tb_batimento_sessao (sessao_id, iniciada_em, amostras, bpm_medio, bpm_maximo) values (%L, now(), ''{0,98,120,151}'', 123, 151)', s)],
    ['23514', format('update public.tb_batimento_sessao set amostras = ''{98,12}'' where sessao_id = %L', s)], ['23514', format('update public.tb_batimento_sessao set amostras = ''{98,241}'' where sessao_id = %L', s)], ['23514', format('update public.tb_batimento_sessao set amostras = ''{}'' where sessao_id = %L', s)],
    ['ok', 'insert into public.tb_aviso (tipo_aviso_id, ativo, horario, fuso) values (''treino_do_dia'', true, ''07:00'', ''America/Sao_Paulo''), (''pesar'', true, ''07:00'', ''America/Sao_Paulo''), (''fechar_semana'', true, ''20:00'', ''America/Sao_Paulo'')'],
    ['23514', 'update public.tb_aviso set fuso = ''Marte/Base'''], ['23503', 'insert into public.tb_aviso (tipo_aviso_id, horario, fuso) values (''outro'', ''07:00'', ''UTC'')'],
    ['ok', 'select public.fn_registrar_aparelho(''https://push.exemplo.invalid/1'', ''k'', ''a'', ''Celular'')'], ['23514', 'select public.fn_registrar_aparelho(''http://push.exemplo.invalid/1'', ''k'', ''a'')'],
    ['42501', 'insert into public.tb_aparelho_push (usuario_id, endereco, chave_p256dh, chave_auth) values (auth.uid(), ''https://x.invalid'', ''k'', ''a'')'], ['42501', 'select * from public.fn_avisos_a_enviar(now())']
  ] loop r := pg_temp.sai(c[2]); if r <> c[1] then ruins := ruins || ' [' || r || ' em ' || left(c[2], 90) || ']'; end if; end loop;
  reset role;
  res := res || (case when ruins = '' then 'ok    ' else 'FALHA ' end || '02 o app grava batimentos, lembretes e aparelho; valor errado é recusado' || ruins);

  -- 03 horário e fuso
  select count(*) into n from privado.fn_avisos_devidos('2026-12-28 09:59Z') d where d.usuario_id = a;
  select count(*) into m from privado.fn_avisos_devidos('2026-12-28 10:45Z') d where d.usuario_id = a;
  res := res || (case when n = 0 and m = 0 and (select count(*) from privado.fn_avisos_devidos('2026-12-28 10:44Z') d where d.usuario_id = a) = 2 then 'ok    ' else 'FALHA ' end || '03 vence no horário da pessoa, no fuso dela, por 45 minutos');

  -- 04 envio uma vez só, com o nome do treino
  set local role service_role;
  select count(*), max(f.treino_nome) filter (where f.tipo_aviso_id = 'treino_do_dia') as nome into x from public.fn_avisos_a_enviar(seg) f where f.endereco = 'https://push.exemplo.invalid/1';
  select count(*) into n from public.fn_avisos_a_enviar(seg + interval '15 minutes') f where f.endereco = 'https://push.exemplo.invalid/1';
  reset role;
  res := res || (case when x.count = 2 and x.nome = 'Treino A' and n = 0 then 'ok    ' else 'FALHA ' end || '04 sai uma vez por dia, com o nome do treino; a volta seguinte não repete');

  -- 05 dia sem treino, treino feito e peso já registrado
  delete from privado.tb_aviso_enviado;
  select count(*) into n from privado.fn_avisos_devidos(seg + interval '1 day') d where d.usuario_id = a and d.tipo_aviso_id = 'treino_do_dia';
  update public.tb_sessao set concluida_em = '2026-12-28 10:04Z' where sessao_id = s;
  insert into public.tb_medicao (usuario_id, indicador_id, data_medicao, valor) values (a, 'peso_kg', '2026-12-28', 80);
  select count(*) into m from privado.fn_avisos_devidos(seg) d where d.usuario_id = a;
  res := res || (case when n = 0 and m = 0 then 'ok    ' else 'FALHA ' end || '05 não avisa em dia de descanso, com o treino feito ou com o peso já registrado');

  -- 06 fechar a semana: só no domingo e só se a semana está aberta
  select count(*) into n from privado.fn_avisos_devidos('2027-01-03 23:05Z') d where d.usuario_id = a and d.tipo_aviso_id = 'fechar_semana' and d.data_local = '2027-01-03';
  select count(*) into m from privado.fn_avisos_devidos('2027-01-02 23:05Z') d where d.usuario_id = a and d.tipo_aviso_id = 'fechar_semana';
  insert into public.tb_checkin_semanal (usuario_id, data_inicio_semana) values (a, '2026-12-28');
  res := res || (case when n = 1 and m = 0 and not exists (select 1 from privado.fn_avisos_devidos('2027-01-03 23:05Z') d where d.usuario_id = a and d.tipo_aviso_id = 'fechar_semana') then 'ok    ' else 'FALHA ' end || '06 fechar a semana avisa no domingo e só com a semana aberta');

  -- 07 horário perto da meia-noite vence no dia certo
  update public.tb_aviso set horario = '23:50' where usuario_id = a and tipo_aviso_id = 'pesar';
  select count(*), max(d.data_local) as dia into x from privado.fn_avisos_devidos('2026-12-30 03:10Z') d where d.usuario_id = a and d.tipo_aviso_id = 'pesar';
  res := res || (case when x.count = 1 and x.dia = '2026-12-29' then 'ok    ' else 'FALHA ' end || '07 lembrete das 23:50 que sai depois da meia-noite conta para o dia certo');

  -- 08 o celular troca de conta; aparelho recusado sai; limite de dez por pessoa
  perform set_config('request.jwt.claim.sub', b::text, true), set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  set local role authenticated;
  perform public.fn_remover_aparelho('https://push.exemplo.invalid/1');
  select count(*) into n from public.tb_aviso; select n + count(*) into n from public.tb_batimento_sessao; select n + count(*) into n from public.tb_aparelho_push;
  r := pg_temp.sai(format('insert into public.tb_batimento_sessao (sessao_id, iniciada_em, amostras) values (%L, now(), ''{90}'')', s));
  reset role;
  res := res || (case when n = 0 and r in ('23503', '23505') and exists (select 1 from public.tb_aparelho_push where usuario_id = a) then 'ok    ' else 'FALHA ' end || '08 a outra conta não vê, não grava e não tira o aparelho alheio');
  set local role authenticated;
  perform public.fn_registrar_aparelho('https://push.exemplo.invalid/1', 'k2', 'a2', 'Celular');
  reset role;
  res := res || (case when (select count(*) from public.tb_aparelho_push where endereco = 'https://push.exemplo.invalid/1' and usuario_id = b) = 1 and not exists (select 1 from privado.fn_avisos_devidos('2026-12-30 03:10Z') d where d.usuario_id = a) then 'ok    ' else 'FALHA ' end || '09 celular que troca de conta deixa de receber os lembretes da antiga');
  set local role authenticated;
  for n in 2..15 loop perform public.fn_registrar_aparelho('https://push.exemplo.invalid/' || n, 'k', 'a'); end loop;
  reset role;
  select count(*) into n from public.tb_aparelho_push where usuario_id = b;
  set local role service_role; perform public.fn_aparelho_recusado('https://push.exemplo.invalid/15'); reset role;
  res := res || (case when n = 10 and (select count(*) from public.tb_aparelho_push where usuario_id = b) = 9 and not exists (select 1 from public.tb_aparelho_push where endereco = 'https://push.exemplo.invalid/1') then 'ok    ' else 'FALHA ' end || '10 guarda os dez aparelhos mais novos e tira o que o serviço recusou');

  -- 11 agendador: calado sem segredo e sem lembrete vencido
  update public.tb_aviso set fuso = 'UTC', horario = (now() at time zone 'UTC' - interval '1 minute')::time where usuario_id = a and tipo_aviso_id = 'pesar';
  insert into public.tb_aparelho_push (usuario_id, endereco, chave_p256dh, chave_auth) values (a, 'https://push.exemplo.invalid/a', 'k', 'a');
  delete from public.tb_medicao where usuario_id = a;
  perform privado.fn_dispara_avisos(); select count(*) into n from net.pedidos;
  insert into vault.decrypted_secrets values ('avisos_url', 'https://f.exemplo.invalid'), ('avisos_segredo', 'segredo-de-teste');
  perform privado.fn_dispara_avisos(); select count(*) into m from net.pedidos q where q.url = 'https://f.exemplo.invalid' and q.headers ->> 'x-avisos-segredo' = 'segredo-de-teste';
  update public.tb_aviso set ativo = false where usuario_id = a; perform privado.fn_dispara_avisos();
  res := res || (case when n = 0 and m = 1 and (select count(*) from net.pedidos) = 1 and (select count(*) from cron.job where jobname in ('enviar-avisos', 'limpar-agendador')) = 2 then 'ok    ' else 'FALHA ' end || '11 o agendador só chama com segredo no cofre e lembrete vencido');

  -- 12 apagar treino leva os batimentos; apagar conta leva o resto
  delete from public.tb_sessao where sessao_id = s; select count(*) into n from public.tb_batimento_sessao where sessao_id = s;
  delete from auth.users where id in (a, b);
  res := res || (case when n = 0 and not exists (select 1 from public.tb_aviso where usuario_id in (a, b)) and not exists (select 1 from public.tb_aparelho_push where usuario_id in (a, b)) then 'ok    ' else 'FALHA ' end || '12 apagar o treino leva os batimentos; apagar a conta leva lembretes e aparelhos');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%', (select count(*) from unnest(res) y where y like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end
$t$;
