-- Testes da 018 (atividades com esforço, perna poupada, pausa e lembretes). Um bloco só, que termina com um erro de propósito e desfaz tudo.
-- Segunda-feira 28/12/2026; São Paulo está 3 horas atrás do UTC: 07:00 de lá = 10:00 UTC.
create function pg_temp.sai(p text) returns text language plpgsql as $$
declare v text;
begin
  begin execute p; return 'ok'; exception when others then get stacked diagnostics v = returned_sqlstate; return v; end;
end $$;
do $t$
declare
  a uuid := gen_random_uuid(); b uuid := gen_random_uuid(); res text[] := '{}'; ruins text := ''; r text; c text[]; n int; m int; j json; ep uuid; c0 bigint;
  p uuid := gen_random_uuid(); t1 uuid := gen_random_uuid(); s uuid := gen_random_uuid(); pa uuid := gen_random_uuid();
begin
  insert into privado.tb_convite (email) values ('teste.pausa.a@exemplo.invalid'), ('teste.pausa.b@exemplo.invalid');
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
    select y.id, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', y.em, 'x', now(), now() from (values (a, 'teste.pausa.a@exemplo.invalid'), (b, 'teste.pausa.b@exemplo.invalid')) y (id, em);
  insert into public.tb_plano (plano_id, usuario_id, nome, vigente_desde) values (p, a, 'Plano', '2026-12-28');
  insert into public.tb_treino (treino_id, usuario_id, plano_id, nome, ordem) values (t1, a, p, 'Treino A', 1);
  insert into public.tb_plano_dia (usuario_id, plano_id, dia_semana, treino_id) values (a, p, 1, t1);
  insert into public.tb_sessao (sessao_id, usuario_id, treino_id, data_sessao) values (s, a, t1, '2026-12-28');
  select epoca into ep from privado.tb_mudanca_estado; c0 := pg_snapshot_xmin(pg_current_snapshot())::text::bigint;
  perform set_config('request.jwt.claim.sub', a::text, true), set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true);
  set local role authenticated;

  -- 01 o que o app grava, certo e errado
  foreach c slice 1 in array array[
    ['ok', 'insert into public.tb_cardio (data_cardio, tipo_cardio_id, duracao_min) values (''2026-12-28'', ''bike'', 20)'],
    ['ok', 'insert into public.tb_cardio (data_cardio, tipo_cardio_id, duracao_min, esforco) values (''2026-12-28'', ''luta_de_chao'', 60, 8), (''2026-12-28'', ''luta_em_pe'', 60, 1), (''2026-12-28'', ''futebol'', 60, 10), (''2026-12-28'', ''quadra'', 60, 5), (''2026-12-28'', ''outra'', 60, null)'],
    ['23514', 'insert into public.tb_cardio (data_cardio, tipo_cardio_id, duracao_min, esforco) values (''2026-12-28'', ''futebol'', 60, 0)'], ['23514', 'insert into public.tb_cardio (data_cardio, tipo_cardio_id, duracao_min, esforco) values (''2026-12-28'', ''futebol'', 60, 11)'],
    ['ok', format('update public.tb_sessao set perna_poupada = true where sessao_id = %L', s)],
    ['ok', format('insert into public.tb_pausa (pausa_id, motivo, data_inicio, data_volta) values (%L, ''viagem'', ''2027-01-04'', ''2027-01-11'')', pa)],
    ['23514', 'insert into public.tb_pausa (motivo, data_inicio, data_volta) values (''preguica'', ''2027-01-04'', ''2027-01-11'')'], ['23514', 'insert into public.tb_pausa (motivo, data_inicio, data_volta) values (''doenca'', ''2027-01-04'', ''2027-01-04'')'],
    ['23514', 'insert into public.tb_pausa (motivo, data_inicio, data_volta) values (''doenca'', ''2027-01-04'', ''2028-01-06'')'], ['42501', format('insert into public.tb_pausa (usuario_id, motivo, data_inicio, data_volta) values (%L, ''doenca'', ''2027-01-04'', ''2027-01-05'')', b)]
  ] loop r := pg_temp.sai(c[2]); if r <> c[1] then ruins := ruins || ' [' || r || ' em ' || left(c[2], 120) || ']'; end if; end loop;
  res := res || (case when ruins = '' then 'ok    ' else 'FALHA ' end || '01 atividade com ou sem esforço, perna poupada e pausa entram; valor errado e conta alheia não' || ruins);

  -- 02 a pausa vem na descida só do que mudou, e sai dela quando é apagada
  j := public.fn_mudancas(c0, ep);
  res := res || (case when not (j ->> 'tudo')::boolean and json_array_length(j -> 'linhas' -> 'tb_pausa') = 1 and (j -> 'contas' ->> 'tb_pausa')::int = 1 then 'ok    ' else 'FALHA ' end || '02 a pausa desce junto com o que mudou');

  -- 03 cada conta só vê a própria pausa, e visitante não vê nenhuma
  perform set_config('request.jwt.claim.sub', b::text, true), set_config('request.jwt.claims', json_build_object('sub', b, 'role', 'authenticated')::text, true);
  select count(*) into n from public.tb_pausa; update public.tb_pausa set motivo = 'outro'; get diagnostics m = row_count;
  reset role;
  res := res || (case when n = 0 and m = 0 and not has_table_privilege('anon', 'public.tb_pausa', 'select') and (select relrowsecurity from pg_class where oid = 'public.tb_pausa'::regclass) then 'ok    ' else 'FALHA ' end || '03 cada conta só vê e muda a própria pausa');

  -- 04 lembretes: param do primeiro dia da pausa até a véspera da volta
  insert into public.tb_aviso (usuario_id, tipo_aviso_id, ativo, horario, fuso) values (a, 'treino_do_dia', true, '07:00', 'America/Sao_Paulo'), (a, 'pesar', true, '07:00', 'America/Sao_Paulo'), (a, 'fechar_semana', true, '07:00', 'America/Sao_Paulo');
  insert into public.tb_aparelho_push (usuario_id, endereco, chave_p256dh, chave_auth) values (a, 'https://push.exemplo.invalid/pausa', 'k', 'a');
  select string_agg(q, ' ' order by dia) into r from (select x.dia, extract(day from x.dia) || ':' || (select count(*) from privado.fn_avisos_devidos(x.dia + time '10:05' at time zone 'UTC') d where d.usuario_id = a) as q
    from (values (date '2027-01-03'), (date '2027-01-04'), (date '2027-01-10'), (date '2027-01-11')) x (dia)) y;
  res := res || (case when r = '3:2 4:0 10:0 11:2' then 'ok    ' else 'FALHA ' end || '04 na véspera e na volta avisa, na pausa não: ' || coalesce(r, 'nada'));

  -- 05 apagar a conta leva as pausas
  delete from public.tb_sessao where usuario_id = a; delete from public.tb_plano where usuario_id = a; delete from auth.users where id = a;
  res := res || (case when not exists (select 1 from public.tb_pausa where usuario_id = a) then 'ok    ' else 'FALHA ' end || '05 apagar a conta leva as pausas junto');

  raise exception E'RESULTADO: % de % certos\n%', (select count(*) from unnest(res) x where x like 'ok%'), cardinality(res), array_to_string(res, E'\n');
end $t$;
