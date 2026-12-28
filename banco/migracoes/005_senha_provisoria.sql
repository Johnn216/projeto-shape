-- 005_senha_provisoria
-- Saída para "esqueci a senha" sem depender de e-mail: a conta dona define uma senha
-- provisória para outra pessoa, que entra com ela e troca em Conta.
--   fn_redefinir_senha(p_email, p_senha)
-- Só cria a função. Não altera tabelas nem políticas.

create or replace function public.fn_redefinir_senha(p_email text, p_senha text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_id uuid;
begin
  if not public.fn_sou_dono() then
    raise exception 'Só a conta dona do app pode criar uma senha nova para outra pessoa.' using errcode = '42501';
  end if;
  if p_senha is null or length(p_senha) < 6 or octet_length(p_senha) > 72 then
    raise exception 'A senha precisa ter de 6 a 72 caracteres.' using errcode = '22023';
  end if;
  select u.id into v_id from auth.users u where lower(u.email) = v_email;
  if v_id is null then
    raise exception 'Não existe conta com este e-mail.' using errcode = 'P0001';
  end if;
  if v_id = privado.fn_dono_id() then
    raise exception 'Para trocar a sua própria senha, use Trocar senha em Conta.' using errcode = 'P0001';
  end if;
  -- Mesmo formato que o Supabase Auth grava (bcrypt, custo 10).
  update auth.users u
     set encrypted_password = extensions.crypt(p_senha, extensions.gen_salt('bf', 10)),
         updated_at = now()
   where u.id = v_id;
  -- Quem estava logado com a senha antiga precisa entrar de novo.
  delete from auth.sessions s where s.user_id = v_id;
end
$$;

revoke all on function public.fn_redefinir_senha(text, text) from public, anon;
grant execute on function public.fn_redefinir_senha(text, text) to authenticated;

comment on function public.fn_redefinir_senha(text, text) is 'Define uma senha provisória para outra conta e encerra as sessões dela. Só a dona chama.';

notify pgrst, 'reload schema';
