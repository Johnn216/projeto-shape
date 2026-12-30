-- Impressão digital do esquema que as migrações 007 a 009 encontram: colunas, regras, índices, políticas, gatilhos, visões, permissões e listas.
-- Só lê o catálogo. Rode no banco real e na réplica, antes do pacote: linhas iguais = os testes valem para o banco real.
with t as (select c.oid, c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind = 'r')
select 'colunas' as parte, count(*) as itens, md5(string_agg(t.relname || '.' || a.attname || ' ' || format_type(a.atttypid, a.atttypmod) || ' ' || a.attnotnull || ' ' || coalesce(pg_get_expr(d.adbin, d.adrelid), ''), E'\n' order by t.relname collate "C", a.attname collate "C")) as impressao
  from t join pg_attribute a on a.attrelid = t.oid and a.attnum > 0 and not a.attisdropped left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
union all
select 'regras', count(*), md5(string_agg(t.relname || ' ' || c.conname || ' ' || pg_get_constraintdef(c.oid), E'\n' order by t.relname collate "C", c.conname collate "C")) from t join pg_constraint c on c.conrelid = t.oid and c.contype <> 'n'
union all
select 'indices', count(*), md5(string_agg(i.indexdef, E'\n' order by i.indexname collate "C")) from pg_indexes i where i.schemaname = 'public'
union all
select 'politicas', count(*), md5(string_agg(p.tablename || ' ' || p.policyname || ' ' || p.cmd || ' ' || p.roles::text || ' ' || coalesce(p.qual, '') || ' ' || coalesce(p.with_check, ''), E'\n' order by p.tablename collate "C", p.policyname collate "C")) from pg_policies p where p.schemaname = 'public'
union all
select 'gatilhos', count(*), md5(string_agg(pg_get_triggerdef(g.oid), E'\n' order by g.tgname collate "C", t.relname collate "C")) from t join pg_trigger g on g.tgrelid = t.oid and not g.tgisinternal
union all
select 'visoes', count(*), md5(string_agg(v.viewname || ' ' || v.definition, E'\n' order by v.viewname collate "C")) from pg_views v where v.schemaname = 'public'
union all
select 'permissoes', count(*), md5(string_agg(g.table_name || ' ' || g.grantee || ' ' || g.privilege_type, E'\n' order by g.table_name collate "C", g.grantee collate "C", g.privilege_type collate "C")) from information_schema.role_table_grants g where g.table_schema = 'public' and g.grantee in ('anon', 'authenticated')
union all
select 'listas', count(*), md5(string_agg(l.lista || ' ' || l.id, E'\n' order by l.lista collate "C", l.id collate "C")) from (
  select 'serie' as lista, tipo_serie_id as id from public.tb_tipo_serie union all select 'equipamento', tipo_equipamento_id from public.tb_tipo_equipamento
  union all select 'indicador', indicador_id from public.tb_indicador union all select 'regra', regra_treinador_id from public.tb_regra_treinador) l;
