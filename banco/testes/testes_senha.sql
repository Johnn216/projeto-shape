-- Testes da senha provisória (migração 005_senha_provisoria).
-- Mesmo esquema dos testes de convite: um bloco só, que termina com um erro de propósito.
-- O erro desfaz tudo e a mensagem traz o resultado, uma linha por teste ("ok" ou "FALHA").
do $t$
declare
  v_dono uuid;
  v_dono_email text;
  v_hash_dono text;
  v_sess_dono int;
  v_novo uuid := gen_random_uuid();
  res text[] := '{}';
  v_st text;
  v_n int;
  v_hash text;
  v_ruim text;
  e1 constant text := 'teste.senha.1@exemplo.invalid';
begin
  select u.id, u.email, u.encrypted_password into v_dono, v_dono_email, v_hash_dono from auth.users u order by u.created_at, u.id limit 1;
  select count(*) into v_sess_dono from auth.sessions s where s.user_id = v_dono;

  -- 01 permissões e forma da função
  select count(*) into v_n from pg_proc p where p.oid = 'public.fn_redefinir_senha(text,text)'::regprocedure and p.prosecdef and p.proconfig @> array['search_path=""'];
  res := res || (case when v_n = 1 and not has_function_privilege('anon', 'public.fn_redefinir_senha(text,text)', 'execute') and has_function_privilege('authenticated', 'public.fn_redefinir_senha(text,text)', 'execute')
                 then 'ok    ' else 'FALHA ' end || '01 visitante não executa; quem está logado executa; função com search_path vazio');

  -- preparo: uma conta convidada, com senha antiga e uma sessão aberta
  perform set_config('request.jwt.claims', json_build_object('sub', v_dono, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_dono::text, true);
  perform public.fn_convidar(e1);
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
  values (v_novo, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', e1, extensions.crypt('senha-antiga', extensions.gen_salt('bf', 10)), now(), now());
  insert into auth.sessions (id, user_id) values (gen_random_uuid(), v_novo);

  -- 02 conta convidada não redefine senha de ninguém
  perform set_config('request.jwt.claims', json_build_object('sub', v_novo, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_novo::text, true);
  v_n := 0;
  foreach v_ruim in array array[v_dono_email, e1] loop
    begin
      set local role authenticated;
      perform public.fn_redefinir_senha(v_ruim, 'senha-invasora');
      reset role;
    exception when others then
      get stacked diagnostics v_st = returned_sqlstate;
      reset role;
      if v_st = '42501' then v_n := v_n + 1; end if;
    end;
  end loop;
  res := res || (case when v_n = 2 then 'ok    ' else 'FALHA ' end || '02 a conta convidada não redefine senha de ninguém (' || v_n || '/2)');

  -- a partir daqui: conta dona
  perform set_config('request.jwt.claims', json_build_object('sub', v_dono, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_dono::text, true);

  -- 03 senhas inválidas
  v_n := 0;
  foreach v_ruim in array array['12345', null, repeat('a', 73), repeat('ã', 40)] loop
    begin
      set local role authenticated;
      perform public.fn_redefinir_senha(e1, v_ruim);
      reset role;
    exception when others then
      get stacked diagnostics v_st = returned_sqlstate;
      reset role;
      if v_st = '22023' then v_n := v_n + 1; end if;
    end;
  end loop;
  res := res || (case when v_n = 4 then 'ok    ' else 'FALHA ' end || '03 senha curta, vazia ou longa demais é recusada (' || v_n || '/4)');

  -- 04 e-mail sem conta
  begin
    set local role authenticated;
    perform public.fn_redefinir_senha('ninguem@exemplo.invalid', 'senha-nova-1');
    reset role;
    res := res || 'FALHA 04 aceitou e-mail sem conta';
  exception when others then
    get stacked diagnostics v_st = returned_sqlstate;
    reset role;
    res := res || (case when v_st = 'P0001' then 'ok    ' else 'FALHA ' end || '04 e-mail sem conta é recusado (' || v_st || ')');
  end;

  -- 05 a dona não usa esta função na própria conta
  begin
    set local role authenticated;
    perform public.fn_redefinir_senha(upper(v_dono_email), 'senha-nova-1');
    reset role;
    res := res || 'FALHA 05 redefiniu a senha da própria dona';
  exception when others then
    get stacked diagnostics v_st = returned_sqlstate;
    reset role;
    res := res || (case when v_st = 'P0001' then 'ok    ' else 'FALHA ' end || '05 a função não mexe na senha da conta dona (' || v_st || ')');
  end;

  -- 06 redefinir a senha da convidada
  set local role authenticated;
  perform public.fn_redefinir_senha('  Teste.Senha.1@Exemplo.INVALID ', 'senha-nova-1');
  reset role;
  select u.encrypted_password into v_hash from auth.users u where u.id = v_novo;
  res := res || (case when v_hash = extensions.crypt('senha-nova-1', v_hash) and v_hash <> extensions.crypt('senha-antiga', v_hash) and v_hash like '$2a$10$%' and length(v_hash) = 60
                 then 'ok    ' else 'FALHA ' end || '06 a senha nova vale, a antiga deixa de valer e o formato é o do Supabase Auth');

  -- 07 sessões
  select count(*) into v_n from auth.sessions s where s.user_id = v_novo;
  res := res || (case when v_n = 0 and (select count(*) from auth.sessions s where s.user_id = v_dono) = v_sess_dono
                 then 'ok    ' else 'FALHA ' end || '07 as sessões da pessoa são encerradas e as da dona ficam como estavam');

  -- 08 a senha da dona não muda
  res := res || (case when (select u.encrypted_password from auth.users u where u.id = v_dono) is not distinct from v_hash_dono
                 then 'ok    ' else 'FALHA ' end || '08 a senha da conta dona continua a mesma');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%',
    (select count(*) from unnest(res) x where x like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end
$t$;
