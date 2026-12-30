-- Lista de mudanças (012) com várias transações e duas conexões ao mesmo tempo. Só roda na réplica: grava de verdade e apaga no fim.
-- Uso: psql URL -v url=URL -f testes_mudancas_replica.sql
create extension if not exists dblink schema extensions;
select extensions.dblink_connect('outra', :'url') \g /dev/null
create temp table res (n serial, linha text);
create temp table q (id text primary key, v text);
create function pg_temp.confere(certo boolean, nome text) returns void language sql as $$ insert into res (linha) values ((case when certo then 'ok    ' else 'FALHA ' end) || nome) $$;
create function pg_temp.guarda(k text, x text) returns void language sql as $$ insert into q values (k, x) on conflict (id) do update set v = excluded.v $$;
create function pg_temp.pega(k text) returns text language sql as $$ select v from q where id = k $$;
-- pergunta o que mudou desde a última marca guardada e guarda a resposta e a marca nova
create function pg_temp.pergunta() returns json language plpgsql as $$
declare j json; begin j := public.fn_mudancas(pg_temp.pega('ate')::bigint, pg_temp.pega('epoca')::uuid); perform pg_temp.guarda('ate', j ->> 'ate'), pg_temp.guarda('epoca', j ->> 'epoca'), pg_temp.guarda('j', j::text); return j; end $$;
create function pg_temp.recados() returns int language sql as $$ select coalesce(json_array_length(pg_temp.pega('j')::json -> 'chaves' -> 'tb_recado'), 0) $$;
set client_min_messages = warning;
insert into privado.tb_convite (email) values ('teste.mudanca.r@exemplo.invalid');
insert into auth.users (id, email, encrypted_password, created_at) values ('00000000-0000-4000-8000-0000000000aa', 'teste.mudanca.r@exemplo.invalid', 'x', now());
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-0000000000aa', false) \g /dev/null
select pg_temp.pergunta() \g /dev/null

insert into public.tb_recado (recado_id, texto) values ('00000000-0000-4000-8000-000000000001', 'um');
select pg_temp.pergunta() \g /dev/null
select pg_temp.confere(pg_temp.recados() = 1, '01 o que mudou depois da marca aparece') \g /dev/null
select pg_temp.pergunta() \g /dev/null
select pg_temp.confere(pg_temp.recados() = 0 and not (pg_temp.pega('j')::json ->> 'tudo')::boolean, '02 e não se repete na pergunta seguinte') \g /dev/null

-- gravação que começa antes e só termina depois de a marca ter andado
select extensions.dblink_exec('outra', $$begin; insert into public.tb_recado (recado_id, usuario_id, texto) values ('00000000-0000-4000-8000-000000000002', '00000000-0000-4000-8000-0000000000aa', 'atrasado')$$) \g /dev/null
insert into public.tb_recado (recado_id, texto) values ('00000000-0000-4000-8000-000000000003', 'depois');
select pg_temp.pergunta() \g /dev/null
select pg_temp.confere(pg_temp.pega('j') like '%0003%' and pg_temp.pega('j') not like '%0002%', '03 a gravação que ainda não terminou não aparece') \g /dev/null
select extensions.dblink_exec('outra', 'commit') \g /dev/null
select pg_temp.pergunta() \g /dev/null
select pg_temp.confere(pg_temp.pega('j') like '%0002%atrasado%', '04 terminou atrasada: vem na pergunta seguinte, mesmo com a marca já adiante') \g /dev/null
select pg_temp.pergunta() \g /dev/null
select pg_temp.confere(pg_temp.recados() = 0, '05 e depois não se repete') \g /dev/null

-- gravação desfeita não deixa rastro
select extensions.dblink_exec('outra', $$begin; delete from public.tb_recado where recado_id = '00000000-0000-4000-8000-000000000001'; rollback$$) \g /dev/null
select pg_temp.pergunta() \g /dev/null
select pg_temp.confere(pg_temp.recados() = 0 and (pg_temp.pega('j')::json -> 'contas' ->> 'tb_recado')::int = 3, '06 gravação desfeita não aparece') \g /dev/null

-- limpeza: quem tem marca de antes do que foi limpo baixa tudo; quem tem marca recente segue
select pg_temp.guarda('velha', pg_temp.pega('ate')) \g /dev/null
delete from public.tb_recado where recado_id = '00000000-0000-4000-8000-000000000003';
select pg_temp.pergunta() \g /dev/null
update privado.tb_mudanca set registrada_em = now() - interval '46 days' where usuario_id = '00000000-0000-4000-8000-0000000000aa';
select privado.fn_limpa_mudancas() \g /dev/null
select pg_temp.confere((select count(*) = 0 from privado.tb_mudanca where usuario_id = '00000000-0000-4000-8000-0000000000aa') and (public.fn_mudancas(pg_temp.pega('velha')::bigint, pg_temp.pega('epoca')::uuid) ->> 'tudo')::boolean
  and not (public.fn_mudancas(pg_temp.pega('ate')::bigint, pg_temp.pega('epoca')::uuid) ->> 'tudo')::boolean, '07 limpeza das anotações velhas') \g /dev/null

select extensions.dblink_disconnect('outra') \g /dev/null
delete from auth.users where id = '00000000-0000-4000-8000-0000000000aa'; delete from privado.tb_convite where email = 'teste.mudanca.r@exemplo.invalid';
drop extension dblink;
\pset tuples_only on
\pset format unaligned
select 'RESULTADO: ' || count(*) filter (where linha like 'ok%') || ' de ' || count(*) || ' testes passaram.' from res;
select linha from res order by n;
