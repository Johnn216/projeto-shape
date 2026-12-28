-- 004_convites
-- Funções que o app chama (js/app.js) para a conta dona convidar pessoas:
--   fn_sou_dono()            -> boolean
--   fn_convites()            -> lista {email, ja_entrou, criado_em}
--   fn_convidar(p_email)     -> cria o convite
--   fn_desconvidar(p_email)  -> tira um convite ainda não usado
-- Só cria funções. Não altera tabelas, políticas nem dados. Nenhum e-mail é enviado.
-- O cadastro continua sendo controlado pelo gatilho privado.fn_controla_cadastro (migração 003):
-- só cria conta quem tem o e-mail em privado.tb_convite.

-- Dona do app = a conta mais antiga. É a mesma regra do gatilho de cadastro
-- ("a primeira conta criada vira a dona").
create or replace function privado.fn_dono_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select u.id from auth.users u order by u.created_at, u.id limit 1
$$;

create or replace function public.fn_sou_dono()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select auth.uid()) = privado.fn_dono_id(), false)
$$;

create or replace function public.fn_convites()
returns table (email text, ja_entrou boolean, criado_em timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.fn_sou_dono() then
    raise exception 'Só a conta dona do app vê os convites.' using errcode = '42501';
  end if;
  return query
    select c.email,
           exists (select 1 from auth.users u where lower(u.email) = c.email),
           c.criado_em
    from privado.tb_convite c
    order by c.criado_em desc, c.email;
end
$$;

create or replace function public.fn_convidar(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.fn_sou_dono() then
    raise exception 'Só a conta dona do app pode convidar.' using errcode = '42501';
  end if;
  if length(v_email) > 254 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$' then
    raise exception 'E-mail inválido. Confira e tente de novo.' using errcode = '22023';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception 'Este e-mail já tem conta no app.' using errcode = 'P0001';
  end if;
  insert into privado.tb_convite (email) values (v_email)
  on conflict on constraint tb_convite_pkey do nothing;
end
$$;

create or replace function public.fn_desconvidar(p_email text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if not public.fn_sou_dono() then
    raise exception 'Só a conta dona do app pode tirar convites.' using errcode = '42501';
  end if;
  if exists (select 1 from auth.users u where lower(u.email) = v_email) then
    raise exception 'Essa pessoa já criou a conta, então o convite não pode mais ser tirado.' using errcode = 'P0001';
  end if;
  delete from privado.tb_convite c where c.email = v_email;
end
$$;

-- Acesso: só quem está logado chama; visitante (anon) não. A regra "só a dona" fica dentro de cada função.
revoke all on function privado.fn_dono_id() from public, anon, authenticated;
revoke all on function public.fn_sou_dono() from public, anon;
revoke all on function public.fn_convites() from public, anon;
revoke all on function public.fn_convidar(text) from public, anon;
revoke all on function public.fn_desconvidar(text) from public, anon;
grant execute on function public.fn_sou_dono() to authenticated;
grant execute on function public.fn_convites() to authenticated;
grant execute on function public.fn_convidar(text) to authenticated;
grant execute on function public.fn_desconvidar(text) to authenticated;

comment on function public.fn_sou_dono() is 'Verdadeiro se quem chama é a conta dona do app (a mais antiga).';
comment on function public.fn_convites() is 'Convites criados pela dona, com a marca de quem já criou a conta. Só a dona chama.';
comment on function public.fn_convidar(text) is 'Libera um e-mail para criar conta. Só a dona chama.';
comment on function public.fn_desconvidar(text) is 'Tira um convite ainda não usado. Só a dona chama.';

-- Avisa a API para enxergar as funções novas.
notify pgrst, 'reload schema';
