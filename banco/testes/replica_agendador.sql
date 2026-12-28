-- Imitação do agendador, das chamadas para fora e do cofre do Supabase, que não existem num Postgres comum.
-- O rodar_local.sh tira as linhas "extension" da 009 e do desfazer; o resto roda igual.
create schema cron; create schema net; create schema vault;
create table cron.job (jobid bigserial primary key, jobname text unique, schedule text, command text);
create table cron.job_run_details (runid bigserial primary key, end_time timestamptz);
create function cron.schedule(job_name text, schedule text, command text) returns bigint language sql as $$
  insert into cron.job (jobname, schedule, command) values ($1, $2, $3) on conflict (jobname) do update set schedule = excluded.schedule, command = excluded.command returning jobid $$;
create function cron.unschedule(job_name text) returns boolean language plpgsql as $$
begin delete from cron.job where jobname = job_name; if not found then raise exception 'could not find valid entry for job ''%''', job_name; end if; return true; end $$;
create table net.pedidos (id bigserial primary key, url text, body jsonb, headers jsonb, timeout_milliseconds int);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 2000) returns bigint language sql as $$
  insert into net.pedidos (url, body, headers, timeout_milliseconds) values ($1, $2, $4, $5) returning id $$;
create table vault.decrypted_secrets (name text, decrypted_secret text);
