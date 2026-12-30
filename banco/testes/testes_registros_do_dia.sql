-- Testes da migração 021 (horários do sono, lembretes de água e de dormir). Um bloco só, que termina com um erro de propósito e desfaz tudo.
-- Segunda-feira 28/12/2026; São Paulo está 3 horas atrás do UTC.
create function pg_temp.sai(p text) returns text language plpgsql as $$
declare v text; begin begin execute p; return 'ok'; exception when others then get stacked diagnostics v = returned_sqlstate; return v; end; end $$;
create function pg_temp.vem(p uuid, q text, t timestamptz) returns bigint language sql as $$ select count(*) from privado.fn_avisos_devidos(t) d where d.usuario_id = p and d.tipo_aviso_id = q $$;
do $t$
declare a uuid := gen_random_uuid(); res text[] := '{}'; r text; n bigint; m bigint; o bigint; c text[]; ruins text := '';
begin
  insert into privado.tb_convite (email) values ('teste.dia.a@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at) values (a, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'teste.dia.a@exemplo.invalid', 'x', now(), now());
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
  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%', (select count(*) from unnest(res) y where y like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end
$t$;
