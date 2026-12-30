-- Testes da migração 021 (horários do sono, lembretes de água e de dormir, água gole a gole). Um bloco só, que termina com um erro de propósito e desfaz tudo.
-- Segunda-feira 28/12/2026; São Paulo está 3 horas atrás do UTC.
create function pg_temp.sai(p text) returns text language plpgsql as $$
declare v text; begin begin execute p; return 'ok'; exception when others then get stacked diagnostics v = returned_sqlstate; return v; end; end $$;
create function pg_temp.agua(p uuid, d date) returns numeric language sql as $$ select valor from public.tb_medicao where usuario_id = p and indicador_id = 'agua_l' and data_medicao = d $$;
create function pg_temp.vem(p uuid, q text, t timestamptz) returns bigint language sql as $$ select count(*) from privado.fn_avisos_devidos(t) d where d.usuario_id = p and d.tipo_aviso_id = q $$;
do $t$
declare a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); g1 uuid := gen_random_uuid(); g2 uuid := gen_random_uuid(); j json; v numeric; w numeric; x numeric; z numeric; res text[] := '{}'; r text; n bigint; m bigint; o bigint; c text[]; ruins text := '';
begin
  insert into privado.tb_convite (email) values ('teste.dia.a@exemplo.invalid'), ('teste.dia.b@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) values (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teste.dia.a@exemplo.invalid', 'x', now(), now()), (b, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teste.dia.b@exemplo.invalid', 'x', now(), now());
  perform set_config('request.jwt.claim.sub', a::text, true), set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;
  foreach c slice 1 in array array[
    ['ok', 'insert into public.tb_medicao (indicador_id, data_medicao, valor) values (''deitou_min'', ''2026-12-28'', 660), (''acordou_min'', ''2026-12-28'', 1110)'],
    ['ruim', 'insert into public.tb_medicao (indicador_id, data_medicao, valor) values (''acordou_min'', ''2026-12-27'', 2161)'], ['ruim', 'insert into public.tb_medicao (indicador_id, data_medicao, valor) values (''deitou_min'', ''2026-12-27'', -1)'],
    ['ok', 'insert into public.tb_aviso (tipo_aviso_id, ativo, horario, fuso) values (''agua_manha'', true, ''10:30'', ''America/Sao_Paulo''), (''agua_tarde'', true, ''15:30'', ''America/Sao_Paulo''), (''dormir'', true, ''23:50'', ''America/Sao_Paulo''), (''pesar'', true, ''10:30'', ''America/Sao_Paulo'')'],
    ['ok', 'select public.fn_registrar_aparelho(''https://push.exemplo.invalid/dia'', ''k'', ''a'', ''Celular'')'], ['42501', 'select * from privado.fn_avisos_de_sempre(now())'], ['42501', 'select * from privado.fn_avisos_devidos(now())']
  ] loop r := pg_temp.sai(c[2]); if (c[1] = 'ruim' and r = 'ok') or (c[1] <> 'ruim' and r <> c[1]) then ruins := ruins || ' [' || r || ' em ' || left(c[2], 90) || ']'; end if; end loop;
  reset role;
  res := res || (case when ruins = '' then 'ok    ' else 'FALHA ' end || '01 horários do sono e lembretes gravam; fora da faixa e chamada direta são recusados' || ruins);

  n := pg_temp.vem(a, 'agua_manha', '2026-12-28 13:29Z'); m := pg_temp.vem(a, 'agua_manha', '2026-12-28 13:30Z'); o := pg_temp.vem(a, 'agua_manha', '2026-12-28 14:15Z');
  res := res || (case when n = 0 and m = 1 and o = 0 and pg_temp.vem(a, 'pesar', '2026-12-28 13:30Z') = 1 then 'ok    ' else 'FALHA ' end || '02 a água vence no horário e no fuso da pessoa, por 45 minutos; os lembretes de antes seguem iguais');

  -- 10:30 = um quarto do dia: com a meta padrão de 3 L, 0,75 L; às 15:30, 1,82 L
  insert into public.tb_medicao (usuario_id, indicador_id, data_medicao, valor) values (a, 'agua_l', '2026-12-28', 0.7); n := pg_temp.vem(a, 'agua_manha', '2026-12-28 13:35Z');
  update public.tb_medicao set valor = 0.8 where usuario_id = a and indicador_id = 'agua_l'; m := pg_temp.vem(a, 'agua_manha', '2026-12-28 13:35Z'); o := pg_temp.vem(a, 'agua_tarde', '2026-12-28 18:35Z');
  res := res || (case when n = 1 and m = 0 and o = 1 then 'ok    ' else 'FALHA ' end || '03 quem está no ritmo não recebe; quem ficou para trás à tarde recebe');
  insert into public.tb_meta (usuario_id, indicador_id, valor, vigente_desde, origem_meta_id) select a, 'agua_l', 1, '2026-12-01', origem_meta_id from public.tb_origem_meta limit 1; n := pg_temp.vem(a, 'agua_tarde', '2026-12-28 18:35Z');
  insert into public.tb_meta (usuario_id, indicador_id, valor, vigente_desde, origem_meta_id) select a, 'agua_l', 5, '2027-01-10', origem_meta_id from public.tb_origem_meta limit 1; m := pg_temp.vem(a, 'agua_tarde', '2026-12-28 18:35Z');
  res := res || (case when n = 0 and m = 0 then 'ok    ' else 'FALHA ' end || '04 vale a meta da pessoa naquele dia, e não a que ainda vai começar');

  n := pg_temp.vem(a, 'dormir', '2026-12-29 02:49Z'); m := pg_temp.vem(a, 'dormir', '2026-12-29 03:10Z'); select count(*) into o from privado.fn_avisos_devidos('2026-12-29 03:10Z') d where d.usuario_id = a and d.tipo_aviso_id = 'dormir' and d.data_local = '2026-12-28';
  res := res || (case when n = 0 and m = 1 and o = 1 then 'ok    ' else 'FALHA ' end || '05 hora de dormir perto da meia-noite conta para o dia certo');

  set local role service_role;
  select count(*) into n from public.fn_avisos_a_enviar('2026-12-29 13:30Z') f where f.endereco = 'https://push.exemplo.invalid/dia'; select count(*) into m from public.fn_avisos_a_enviar('2026-12-29 13:45Z') f where f.endereco = 'https://push.exemplo.invalid/dia';
  reset role;
  res := res || (case when n = 2 and m = 0 then 'ok    ' else 'FALHA ' end || '06 cada lembrete sai uma vez por dia, junto com os outros');
  update public.tb_aviso set ativo = false where usuario_id = a and tipo_aviso_id = 'dormir'; n := pg_temp.vem(a, 'dormir', '2026-12-30 03:10Z'); update public.tb_aviso set ativo = true where usuario_id = a; delete from public.tb_aparelho_push where usuario_id = a; m := pg_temp.vem(a, 'dormir', '2026-12-30 03:10Z');
  res := res || (case when n = 0 and m = 0 then 'ok    ' else 'FALHA ' end || '07 lembrete desligado ou sem aparelho não sai');

  -- Água gole a gole: dia 30/12, na conta da pessoa.
  set local role authenticated;
  insert into public.tb_agua (agua_id, data_agua, ml, registrado_em) values (g1, '2026-12-30', 500, '2026-12-30 10:00Z'), (gen_random_uuid(), '2026-12-30', 500, '2026-12-30 11:00Z'); v := pg_temp.agua(a, '2026-12-30');
  insert into public.tb_agua (agua_id, data_agua, ml, registrado_em) values (g2, '2026-12-30', 200, '2026-12-30 09:00Z'); w := pg_temp.agua(a, '2026-12-30');
  insert into public.tb_agua (agua_id, data_agua, ml, registrado_em) values (g2, '2026-12-30', 200, '2026-12-30 09:00Z') on conflict (agua_id) do nothing; x := pg_temp.agua(a, '2026-12-30');
  delete from public.tb_agua where agua_id = g1; z := pg_temp.agua(a, '2026-12-30');
  res := res || (case when v = 1 and w = 1.2 and x = 1.2 and z = 0.7 then 'ok    ' else 'FALHA ' end || '08 goles de dois aparelhos somam, o reenvio não conta de novo e desfazer tira só o dele ' || concat_ws(' ', v, w, x, z));
  insert into public.tb_agua (data_agua, ml, eh_total, registrado_em) values ('2026-12-30', 2000, true, '2026-12-30 12:00Z'); v := pg_temp.agua(a, '2026-12-30');
  insert into public.tb_agua (data_agua, ml, registrado_em) values ('2026-12-30', 125, '2026-12-30 13:00Z'); w := pg_temp.agua(a, '2026-12-30');
  insert into public.tb_agua (data_agua, ml, registrado_em) values ('2026-12-30', 14000, '2026-12-30 13:01Z'); x := pg_temp.agua(a, '2026-12-30');
  delete from public.tb_agua where data_agua = '2026-12-30'; z := pg_temp.agua(a, '2026-12-30');
  res := res || (case when v = 2 and w = 2.13 and x = 15 and z is null then 'ok    ' else 'FALHA ' end || '09 o total escrito vale no lugar do que veio antes, o teto é 15 L, e sem linha o dia fica vazio ' || concat_ws(' ', v, w, x, z));
  -- o app de antes: grava, corrige e apaga o total em tb_medicao
  insert into public.tb_medicao (indicador_id, data_medicao, valor) values ('agua_l', '2026-12-31', 0.5); insert into public.tb_agua (data_agua, ml, registrado_em) values ('2026-12-31', 200, now() + interval '1 minute'); v := pg_temp.agua(a, '2026-12-31');
  update public.tb_medicao set valor = 1.5 where indicador_id = 'agua_l' and data_medicao = '2026-12-31'; w := pg_temp.agua(a, '2026-12-31'); insert into public.tb_agua (data_agua, ml, registrado_em) values ('2026-12-31', 300, now() + interval '2 minutes'); x := pg_temp.agua(a, '2026-12-31');
  update public.tb_medicao set valor = valor where indicador_id = 'agua_l' and data_medicao = '2026-12-31'; select count(*) into n from public.tb_agua where data_agua = '2026-12-31';
  delete from public.tb_medicao where indicador_id = 'agua_l' and data_medicao = '2026-12-31'; select count(*) into m from public.tb_agua where data_agua = '2026-12-31';
  res := res || (case when v = 0.7 and w = 1.5 and x = 1.8 and n = 4 and m = 0 then 'ok    ' else 'FALHA ' end || '10 o total do app de antes entra na conta, gole novo soma nele, e apagar o total limpa o dia ' || concat_ws(' ', v, w, x, n, m));
  ruins := ''; insert into public.tb_agua (data_agua, ml) values ('2026-12-30', 400);
  foreach c slice 1 in array array[['23514', 'insert into public.tb_agua (data_agua, ml) values (''2026-12-30'', 0)'], ['23514', 'insert into public.tb_agua (data_agua, ml) values (''2026-12-30'', -200)'], ['23514', 'insert into public.tb_agua (data_agua, ml, eh_total) values (''2026-12-30'', 15001, true)'],
    ['42501', format('insert into public.tb_agua (usuario_id, data_agua, ml) values (%L, ''2026-12-30'', 200)', b)], ['42501', format('select privado.fn_total_agua(%L, ''2026-12-30'')', a)], ['42501', format('select privado.fn_grava_total_agua(%L, ''2026-12-30'')', a)]
  ] loop r := pg_temp.sai(c[2]); if r <> c[1] then ruins := ruins || ' [' || r || ' em ' || left(c[2], 90) || ']'; end if; end loop;
  perform set_config('request.jwt.claim.sub', b::text, true), set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.tb_agua; update public.tb_agua set ml = 1; get diagnostics m = row_count; delete from public.tb_agua; get diagnostics o = row_count; insert into public.tb_agua (data_agua, ml) values ('2026-12-30', 900);
  reset role;
  res := res || (case when ruins = '' and n = 0 and m = 0 and o = 0 and pg_temp.agua(a, '2026-12-30') = 0.4 and pg_temp.agua(b, '2026-12-30') = 0.9 and not has_table_privilege('anon', 'public.tb_agua', 'select') then 'ok    ' else 'FALHA ' end || '11 cada conta só vê e muda a própria água; valor sem sentido é recusado' || ruins);
  perform set_config('request.jwt.claim.sub', a::text, true), set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  select public.fn_mudancas((select e.piso + 1 from privado.tb_mudanca_estado e), (select e.epoca from privado.tb_mudanca_estado e)) into j; select count(*) into n from privado.tb_mudanca t where t.usuario_id = a and t.tabela = 'tb_agua';
  res := res || (case when n > 0 and (j -> 'tabelas')::jsonb @> '"tb_agua"' then 'ok    ' else 'FALHA ' end || '12 a água desce junto com o que mudou');
  -- planilha importada: desfazer tira só o que veio dela; a conta com planilha e gole também se apaga
  insert into public.tb_importacao (importacao_id, usuario_id, origem) values (g1, a, 'shape'), (g2, b, 'shape'); insert into public.tb_medicao (usuario_id, indicador_id, data_medicao, valor, importacao_id) values (a, 'agua_l', '2026-12-29', 1.5, g1), (b, 'agua_l', '2026-12-29', 1.5, g2);
  insert into public.tb_agua (usuario_id, data_agua, ml, registrado_em) values (a, '2026-12-29', 300, now() + interval '1 minute'), (a, '2026-12-29', 300, now() + interval '2 minutes'), (b, '2026-12-29', 300, now() + interval '1 minute'); v := pg_temp.agua(a, '2026-12-29');
  delete from public.tb_importacao where importacao_id = g1; w := pg_temp.agua(a, '2026-12-29');
  insert into public.tb_importacao (importacao_id, usuario_id, origem) values (g1, a, 'shape'); insert into public.tb_medicao (usuario_id, indicador_id, data_medicao, valor, importacao_id) values (a, 'agua_l', '2026-12-26', 1, g1); insert into public.tb_agua (usuario_id, data_agua, ml, registrado_em) values (a, '2026-12-26', 300, now() + interval '1 minute');
  delete from public.tb_medicao where usuario_id = a and indicador_id = 'agua_l' and data_medicao = '2026-12-26'; x := pg_temp.agua(a, '2026-12-26');
  res := res || (case when v = 2.1 and w = 0.6 and x is null then 'ok    ' else 'FALHA ' end || '14 desfazer a planilha tira só a água dela; apagar o total do dia limpa o dia ' || concat_ws(' ', v, w, x));
  delete from auth.users where id = b; select count(*) into n from public.tb_agua where usuario_id = b; select count(*) into m from public.tb_medicao where usuario_id = b;
  res := res || (case when n = 0 and m = 0 and pg_temp.agua(a, '2026-12-30') = 0.4 then 'ok    ' else 'FALHA ' end || '13 apagar a conta leva a água junto, e só a dela');
  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%', (select count(*) from unnest(res) y where y like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end
$t$;
