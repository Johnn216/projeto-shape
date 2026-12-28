-- Testes dos convites (migração 004_convites).
-- Roda tudo num bloco só e termina com um erro de propósito: o erro desfaz tudo
-- (nenhum convite ou conta de teste fica no banco) e a mensagem traz o resultado.
-- Leia a mensagem: cada linha começa com "ok" ou "FALHA".
do $t$
declare
  v_dono uuid;
  v_dono_email text;
  v_novo uuid := gen_random_uuid();
  res text[] := '{}';
  v_st text;
  v_msg text;
  v_n int;
  v_b boolean;
  v_ts timestamptz;
  v_ruim text;
  e1 constant text := 'teste.convite.1@exemplo.invalid';
  e2 constant text := 'teste.convite.2@exemplo.invalid';
  e3 constant text := 'sem.convite@exemplo.invalid';
begin
  select u.id, u.email into v_dono, v_dono_email from auth.users u order by u.created_at, u.id limit 1;

  -- 01 permissões de execução
  select count(*) into v_n from (values ('public.fn_sou_dono()'), ('public.fn_convites()'), ('public.fn_convidar(text)'), ('public.fn_desconvidar(text)')) f(nome)
   where has_function_privilege('anon', f.nome, 'execute') or not has_function_privilege('authenticated', f.nome, 'execute');
  res := res || (case when v_n = 0 and not has_function_privilege('authenticated', 'privado.fn_dono_id()', 'execute') and not has_schema_privilege('authenticated', 'privado', 'usage')
                 then 'ok    ' else 'FALHA ' end || '01 visitante não executa as funções; quem está logado executa; o esquema privado fica fechado');

  -- 02 funções com dono fixo e search_path vazio
  select count(*) into v_n from pg_proc p
   where p.oid in ('public.fn_sou_dono()'::regprocedure, 'public.fn_convites()'::regprocedure, 'public.fn_convidar(text)'::regprocedure, 'public.fn_desconvidar(text)'::regprocedure, 'privado.fn_dono_id()'::regprocedure)
     and p.prosecdef and p.proconfig @> array['search_path=""'];
  res := res || (case when v_n = 5 then 'ok    ' else 'FALHA ' end || '02 as 5 funções são security definer com search_path vazio (' || v_n || '/5)');

  -- 03 visitante (anon) é barrado
  begin
    set local role anon;
    perform public.fn_sou_dono();
    reset role;
    res := res || 'FALHA 03 visitante conseguiu chamar fn_sou_dono';
  exception when others then
    get stacked diagnostics v_st = returned_sqlstate;
    reset role;
    res := res || (case when v_st = '42501' then 'ok    ' else 'FALHA ' end || '03 visitante é barrado (' || v_st || ')');
  end;

  -- 04 logado sem identidade não é dono
  perform set_config('request.jwt.claims', '', true);
  perform set_config('request.jwt.claim.sub', '', true);
  set local role authenticated;
  v_b := public.fn_sou_dono();
  reset role;
  res := res || (case when v_b is false then 'ok    ' else 'FALHA ' end || '04 sem identidade, fn_sou_dono devolve falso');

  -- a partir daqui: conta dona
  perform set_config('request.jwt.claims', json_build_object('sub', v_dono, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_dono::text, true);

  -- 05 dona
  set local role authenticated;
  v_b := public.fn_sou_dono();
  reset role;
  res := res || (case when v_b then 'ok    ' else 'FALHA ' end || '05 a conta mais antiga é reconhecida como dona');

  -- 06 convidar normaliza o e-mail
  set local role authenticated;
  perform public.fn_convidar('  Teste.Convite.1@Exemplo.INVALID ');
  reset role;
  select count(*) into v_n from privado.tb_convite c where c.email = e1;
  res := res || (case when v_n = 1 then 'ok    ' else 'FALHA ' end || '06 convidar grava o e-mail sem espaços e em minúsculas');

  -- 07 convidar de novo não duplica nem dá erro
  set local role authenticated;
  perform public.fn_convidar(e1);
  reset role;
  select count(*) into v_n from privado.tb_convite c where c.email = e1;
  res := res || (case when v_n = 1 then 'ok    ' else 'FALHA ' end || '07 convidar o mesmo e-mail duas vezes não duplica');

  -- 08 e-mails inválidos
  v_n := 0;
  foreach v_ruim in array array['sem-arroba', 'a@b', 'a b@c.com', 'a@@b.com', '', null, repeat('a', 250) || '@b.com'] loop
    begin
      set local role authenticated;
      perform public.fn_convidar(v_ruim);
      reset role;
    exception when others then
      get stacked diagnostics v_st = returned_sqlstate;
      reset role;
      if v_st = '22023' then v_n := v_n + 1; end if;
    end;
  end loop;
  res := res || (case when v_n = 7 then 'ok    ' else 'FALHA ' end || '08 e-mails inválidos são recusados (' || v_n || '/7)');

  -- 09 e-mail que já tem conta
  begin
    set local role authenticated;
    perform public.fn_convidar(upper(v_dono_email));
    reset role;
    res := res || 'FALHA 09 aceitou convidar e-mail que já tem conta';
  exception when others then
    get stacked diagnostics v_st = returned_sqlstate, v_msg = message_text;
    reset role;
    res := res || (case when v_st = 'P0001' and v_msg like 'Este e-mail já tem conta%' then 'ok    ' else 'FALHA ' end || '09 e-mail que já tem conta é recusado (' || v_st || ')');
  end;

  -- 10 lista mostra aguardando
  set local role authenticated;
  select count(*), bool_or(l.ja_entrou) into v_n, v_b from public.fn_convites() l where l.email = e1;
  reset role;
  res := res || (case when v_n = 1 and v_b is false then 'ok    ' else 'FALHA ' end || '10 a lista mostra o convite como aguardando');

  -- 11 cadastro sem convite é recusado
  begin
    insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
    values (gen_random_uuid(), '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', e3, '', now(), now());
    res := res || 'FALHA 11 criou conta sem convite';
  exception when others then
    get stacked diagnostics v_msg = message_text;
    res := res || (case when v_msg like 'Cadastro fechado%' then 'ok    ' else 'FALHA ' end || '11 quem não foi convidado não cria conta (' || v_msg || ')');
  end;

  -- 12 cadastro com convite passa e já sai confirmado
  insert into auth.users (id, instance_id, aud, role, email, encrypted_password, created_at, updated_at)
  values (v_novo, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', e1, '', now(), now());
  select u.email_confirmed_at into v_ts from auth.users u where u.id = v_novo;
  res := res || (case when v_ts is not null then 'ok    ' else 'FALHA ' end || '12 quem foi convidado cria a conta, já confirmada');

  -- 13 lista mostra já entrou; dona continua a mesma
  set local role authenticated;
  select bool_or(l.ja_entrou) into v_b from public.fn_convites() l where l.email = e1;
  reset role;
  res := res || (case when v_b and privado.fn_dono_id() = v_dono then 'ok    ' else 'FALHA ' end || '13 a lista passa a mostrar "já entrou" e a dona continua a mesma');

  -- 14 convite usado não pode ser tirado
  begin
    set local role authenticated;
    perform public.fn_desconvidar(e1);
    reset role;
    res := res || 'FALHA 14 tirou convite de quem já entrou';
  exception when others then
    get stacked diagnostics v_st = returned_sqlstate;
    reset role;
    res := res || (case when v_st = 'P0001' and exists (select 1 from privado.tb_convite c where c.email = e1) then 'ok    ' else 'FALHA ' end || '14 convite de quem já entrou não pode ser tirado (' || v_st || ')');
  end;

  -- 15 tirar convite pendente
  set local role authenticated;
  perform public.fn_convidar(e2);
  perform public.fn_desconvidar('  TESTE.convite.2@Exemplo.invalid ');
  reset role;
  select count(*) into v_n from privado.tb_convite c where c.email = e2;
  res := res || (case when v_n = 0 then 'ok    ' else 'FALHA ' end || '15 tirar um convite pendente funciona');

  -- a partir daqui: conta convidada
  perform set_config('request.jwt.claims', json_build_object('sub', v_novo, 'role', 'authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', v_novo::text, true);

  -- 16 convidada não é dona
  set local role authenticated;
  v_b := public.fn_sou_dono();
  reset role;
  res := res || (case when v_b is false then 'ok    ' else 'FALHA ' end || '16 a conta convidada não é dona');

  -- 17 convidada não lista, não convida, não tira
  v_n := 0;
  begin set local role authenticated; perform * from public.fn_convites(); reset role;
  exception when others then get stacked diagnostics v_st = returned_sqlstate; reset role; if v_st = '42501' then v_n := v_n + 1; end if; end;
  begin set local role authenticated; perform public.fn_convidar(e2); reset role;
  exception when others then get stacked diagnostics v_st = returned_sqlstate; reset role; if v_st = '42501' then v_n := v_n + 1; end if; end;
  begin set local role authenticated; perform public.fn_desconvidar(e1); reset role;
  exception when others then get stacked diagnostics v_st = returned_sqlstate; reset role; if v_st = '42501' then v_n := v_n + 1; end if; end;
  res := res || (case when v_n = 3 and not exists (select 1 from privado.tb_convite c where c.email = e2) then 'ok    ' else 'FALHA ' end || '17 a conta convidada não lista, não convida e não tira convites (' || v_n || '/3)');

  -- 18 convidada não lê a tabela de convites direto
  begin
    set local role authenticated;
    execute 'select count(*) from privado.tb_convite' into v_n;
    reset role;
    res := res || 'FALHA 18 conta convidada leu privado.tb_convite';
  exception when others then
    get stacked diagnostics v_st = returned_sqlstate;
    reset role;
    res := res || (case when v_st = '42501' then 'ok    ' else 'FALHA ' end || '18 a tabela de convites não é lida direto (' || v_st || ')');
  end;

  -- 19 convidada não enxerga o perfil da dona
  set local role authenticated;
  select count(*) into v_n from public.tb_perfil;
  reset role;
  res := res || (case when v_n = 0 and exists (select 1 from public.tb_perfil p where p.usuario_id = v_dono) then 'ok    ' else 'FALHA ' end || '19 a conta convidada não enxerga o perfil da dona');

  raise exception E'RESULTADO: % de % testes passaram. Nada foi gravado.\n%',
    (select count(*) from unnest(res) x where x like 'ok%'), array_length(res, 1), array_to_string(res, E'\n');
end
$t$;
