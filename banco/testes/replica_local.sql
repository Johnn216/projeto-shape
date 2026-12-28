-- Réplica mínima do que o Supabase já tem (auth, papéis, gatilho de cadastro da migração 003),
-- só para rodar as migrações de convite e os testes fora do banco real.
do $$ declare r text; begin
  foreach r in array array['anon', 'authenticated', 'service_role'] loop
    if not exists (select 1 from pg_roles where rolname = r) then execute format('create role %I nologin', r); end if;
  end loop;
end $$;
create schema auth; create schema privado; create schema extensions;
create extension pgcrypto schema extensions;
grant usage on schema public, auth, extensions to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create table auth.users (id uuid primary key, instance_id uuid, aud text, role text, email text, encrypted_password text,
  email_confirmed_at timestamptz, created_at timestamptz, updated_at timestamptz, is_sso_user boolean not null default false, is_anonymous boolean not null default false);
create unique index users_email_partial_key on auth.users (email) where is_sso_user = false;
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, created_at timestamptz default now());
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claim.sub', true), ''), (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub'))::uuid $$;
grant execute on function auth.uid() to anon, authenticated, service_role;
create table privado.tb_convite (email text primary key check (email = lower(email)), criado_em timestamptz not null default now());
alter table privado.tb_convite enable row level security;
create function privado.fn_controla_cadastro() returns trigger language plpgsql security definer set search_path to '' as $function$
begin
  if not exists (select 1 from auth.users) or exists (select 1 from privado.tb_convite c where c.email = lower(new.email)) then
    new.email_confirmed_at := coalesce(new.email_confirmed_at, now());
    return new;
  end if;
  raise exception 'Cadastro fechado. Peça um convite ao dono do app.' using errcode = 'P0001';
end $function$;
create trigger tg_controla_cadastro before insert on auth.users for each row execute function privado.fn_controla_cadastro();
create table public.tb_perfil (usuario_id uuid primary key default auth.uid(), nome_exibicao text);
alter table public.tb_perfil enable row level security;
create policy dono on public.tb_perfil for all to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
grant select, insert, update, delete on public.tb_perfil to authenticated;
insert into auth.users (id, email, encrypted_password, created_at) values (gen_random_uuid(), 'dona@exemplo.invalid', extensions.crypt('senha-da-dona', extensions.gen_salt('bf', 10)), now() - interval '1 hour');
insert into public.tb_perfil (usuario_id, nome_exibicao) select id, 'Dona' from auth.users;
