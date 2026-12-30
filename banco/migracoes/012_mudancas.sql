-- 012_mudancas
-- O app passa a baixar só o que mudou desde a última vez, em vez da conta inteira a cada volta à tela.
-- Cada gravação anota quais linhas mudaram (só a chave). O app manda a marca da última vez e recebe, num pedido só, as linhas mudadas e as chaves do que sumiu.
-- A marca não usa relógio: é o número da transação mais antiga ainda aberta no momento da leitura. O que ainda estava sendo gravado numa leitura
-- fica depois da marca e vem na seguinte, então gravação que termina atrasada nunca se perde.
-- Só acrescenta: nenhuma tabela, coluna ou regra existente muda, e o app de antes funciona igual. Desfazer: banco/desfazer/012.sql.
-- Tabela nova com dado da pessoa: na migração dela, chamar select privado.fn_liga_mudancas('tb_nome'). Sem isso, o app volta a baixar tudo.

create table privado.tb_mudanca (
  mudanca_id bigint generated always as identity primary key,
  usuario_id uuid not null references auth.users (id) on delete cascade,
  tx bigint not null,                                 -- transação que gravou
  tabela text not null,
  chaves text[] not null,                             -- chaves das linhas, com as colunas separadas por "|", como no nucleo.js
  registrada_em timestamptz not null default now()
);
create index ix_mudanca_usuario on privado.tb_mudanca (usuario_id, tx);
create index ix_mudanca_registrada on privado.tb_mudanca (registrada_em);

-- Tabelas ligadas. chave: conta que monta a chave em texto a partir da linha x; coluna e tipo: só quando a chave é uma coluna, para usar o índice dela.
create table privado.tb_mudanca_tabela (tabela text primary key, chave text not null, coluna text, tipo text);

-- epoca: trocar o valor manda todos os aparelhos baixarem tudo uma vez (depois de restaurar uma cópia do banco, por exemplo). piso: até que transação as anotações já foram limpas.
create table privado.tb_mudanca_estado (unico boolean primary key default true check (unico), epoca uuid not null default gen_random_uuid(), piso bigint not null default 0);
insert into privado.tb_mudanca_estado default values;

alter table privado.tb_mudanca enable row level security;
alter table privado.tb_mudanca_tabela enable row level security;
alter table privado.tb_mudanca_estado enable row level security;
revoke all on table privado.tb_mudanca, privado.tb_mudanca_tabela, privado.tb_mudanca_estado from public, anon, authenticated;

-- Uma anotação por comando, com todas as linhas dele. Vale também para o que o banco apaga ou esvazia sozinho pelos vínculos.
-- Conta que está sendo apagada não anota mais nada.
create function privado.fn_anota_mudanca() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  execute format('insert into privado.tb_mudanca (usuario_id, tx, tabela, chaves)
    select x.usuario_id, pg_catalog.pg_current_xact_id()::text::bigint, %L, array_agg(distinct %s) from %s x where exists (select 1 from auth.users u where u.id = x.usuario_id) group by x.usuario_id',
    tg_table_name, tg_argv[0], case tg_op when 'INSERT' then 'novas' when 'DELETE' then 'velhas' else '(select * from novas union all select * from velhas)' end);
  return null;
end $$;
revoke all on function privado.fn_anota_mudanca() from public, anon, authenticated;

create function privado.fn_liga_mudancas(p_tabela text) returns void
language plpgsql set search_path to '' as $$
declare v_cols text[]; v_tipos text[]; v_chave text;
begin
  select array_agg(a.attname::text order by k.n), array_agg(format_type(a.atttypid, a.atttypmod) order by k.n) into v_cols, v_tipos
    from pg_catalog.pg_index i cross join lateral unnest(i.indkey::int2[]) with ordinality k (num, n) join pg_catalog.pg_attribute a on a.attrelid = i.indrelid and a.attnum = k.num
    where i.indrelid = format('public.%I', p_tabela)::regclass and i.indisprimary;
  select string_agg(format('x.%I::text', c), ' || ''|'' || ' order by n) into v_chave from unnest(v_cols) with ordinality u (c, n);
  insert into privado.tb_mudanca_tabela (tabela, chave, coluna, tipo) values (p_tabela, v_chave, case when cardinality(v_cols) = 1 then v_cols[1] end, case when cardinality(v_cols) = 1 then v_tipos[1] end);
  execute format('create trigger tg_mudanca_i after insert on public.%I referencing new table as novas for each statement execute function privado.fn_anota_mudanca(%L)', p_tabela, v_chave);
  execute format('create trigger tg_mudanca_u after update on public.%I referencing old table as velhas new table as novas for each statement execute function privado.fn_anota_mudanca(%L)', p_tabela, v_chave);
  execute format('create trigger tg_mudanca_d after delete on public.%I referencing old table as velhas for each statement execute function privado.fn_anota_mudanca(%L)', p_tabela, v_chave);
end $$;
revoke all on function privado.fn_liga_mudancas(text) from public, anon, authenticated;

select privado.fn_liga_mudancas(t) from unnest(array['tb_perfil', 'tb_preferencia_treino', 'tb_preferencia_programa', 'tb_fase', 'tb_meta', 'tb_importacao', 'tb_medicao',
  'tb_exercicio', 'tb_exercicio_musculo', 'tb_exercicio_substituto', 'tb_plano_guardado', 'tb_plano', 'tb_plano_orientacao', 'tb_treino', 'tb_plano_dia', 'tb_treino_exercicio',
  'tb_treino_serie', 'tb_ciclo', 'tb_sessao', 'tb_sessao_exercicio', 'tb_serie', 'tb_batimento_sessao', 'tb_refeicao', 'tb_cardapio_item', 'tb_preferencia_dieta', 'tb_cardio',
  'tb_checkin_semanal', 'tb_checkin_resposta', 'tb_regiao_monitorada', 'tb_registro_dor', 'tb_recado', 'tb_alerta_dispensado', 'tb_aviso']) t;

-- O que mudou na conta aberta desde a marca. Tudo sai do mesmo retrato do banco (função "stable"): linhas, chaves, contagens e a marca nova combinam entre si.
--   tudo: true = não dá para responder só com o que mudou; o app baixa a conta inteira e continua de "ate".
--   chaves: o que mudou em cada tabela. linhas: como essas linhas estão agora; chave sem linha = apagada.
--   contas: quantas linhas a conta tem em cada tabela, para o app conferir se não falta nem sobra nada nele.
create function public.fn_mudancas(p_desde bigint default null, p_epoca uuid default null) returns json
language plpgsql stable security definer set search_path to '' as $$
declare
  v_uid uuid := auth.uid(); v_ate bigint := pg_catalog.pg_snapshot_xmin(pg_catalog.pg_current_snapshot())::text::bigint;
  v_epoca uuid; v_piso bigint; v_n bigint; v_tabelas json; v_partes text[] := '{}'; v_chaves text[] := '{}'; v_contas text[] := '{}'; v_json json; v_tudo boolean; r record;
begin
  if v_uid is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  select e.epoca, e.piso into v_epoca, v_piso from privado.tb_mudanca_estado e;
  select json_agg(t.tabela order by t.tabela) into v_tabelas from privado.tb_mudanca_tabela t;
  v_tudo := p_desde is null or p_epoca is distinct from v_epoca or p_desde <= v_piso or p_desde > v_ate;
  if not v_tudo then
    select coalesce(sum(cardinality(m.chaves)), 0) into v_n from privado.tb_mudanca m where m.usuario_id = v_uid and m.tx >= p_desde;
    v_tudo := v_n > 2000;
  end if;
  if v_tudo then return json_build_object('epoca', v_epoca, 'ate', v_ate, 'tudo', true, 'tabelas', v_tabelas); end if;
  for r in select t.tabela, t.chave, t.coluna, t.tipo, m.mudou from privado.tb_mudanca_tabela t
    left join (select n.tabela, array_agg(distinct k) as mudou from privado.tb_mudanca n cross join lateral unnest(n.chaves) k where n.usuario_id = v_uid and n.tx >= p_desde group by n.tabela) m on m.tabela = t.tabela
    order by t.tabela
  loop
    execute format('select count(*) from public.%I x where x.usuario_id = $1', r.tabela) into v_n using v_uid;
    v_contas := v_contas || (to_json(r.tabela)::text || ':' || v_n);
    if r.mudou is null then continue; end if;
    v_chaves := v_chaves || (to_json(r.tabela)::text || ':' || to_json(r.mudou)::text);
    execute format('select json_agg(row_to_json(x)) from public.%I x where x.usuario_id = $1 and %s', r.tabela,
      case when r.coluna is null then format('(%s) = any ($2)', r.chave) else format('x.%I = any ($2::%s[])', r.coluna, r.tipo) end) into v_json using v_uid, r.mudou;
    if v_json is not null then v_partes := v_partes || (to_json(r.tabela)::text || ':' || v_json::text); end if;
  end loop;
  return ('{"epoca":' || to_json(v_epoca)::text || ',"ate":' || v_ate || ',"tudo":false,"tabelas":' || v_tabelas::text || ',"chaves":{' || array_to_string(v_chaves, ',') || '},"linhas":{' || array_to_string(v_partes, ',')
    || '},"contas":{' || array_to_string(v_contas, ',') || '}}')::json;
end $$;
revoke all on function public.fn_mudancas(bigint, uuid) from public, anon;
grant execute on function public.fn_mudancas(bigint, uuid) to authenticated;

-- As anotações só servem para quem ficou pouco tempo longe. Aparelho parado há mais de 45 dias baixa tudo uma vez.
create function privado.fn_limpa_mudancas(p_idade interval default interval '45 days') returns void
language sql security definer set search_path to '' as $$
  with velhas as (delete from privado.tb_mudanca m where m.registrada_em < now() - p_idade returning m.tx)
  update privado.tb_mudanca_estado e set piso = greatest(e.piso, coalesce((select max(v.tx) from velhas v), 0));
$$;
revoke all on function privado.fn_limpa_mudancas(interval) from public, anon, authenticated;
select cron.schedule('limpar-mudancas', '40 4 * * *', 'select privado.fn_limpa_mudancas()');

notify pgrst, 'reload schema';
