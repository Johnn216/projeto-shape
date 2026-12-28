-- Réplica de public.tb_refeicao como ela está no banco real (migração 001), só para rodar a migração 006 fora dele.
-- Roda depois de replica_local.sql, que cria auth.users, auth.uid() e os papéis.
create table public.tb_refeicao (
  refeicao_id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data_refeicao date not null,
  descricao text not null check (char_length(descricao) between 1 and 80),
  kcal numeric(6,1) not null check (kcal >= 0 and kcal <= 9999),
  proteina_g numeric(5,1) not null check (proteina_g >= 0 and proteina_g <= 999),
  carboidrato_g numeric(5,1) check (carboidrato_g >= 0 and carboidrato_g <= 999),
  gordura_g numeric(5,1) check (gordura_g >= 0 and gordura_g <= 999),
  registrada_em timestamptz not null default now()
);
create index ix_refeicao_dia on public.tb_refeicao (usuario_id, data_refeicao);
alter table public.tb_refeicao enable row level security;
create policy dono on public.tb_refeicao for all to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
grant select, insert, update, delete on public.tb_refeicao to authenticated;
-- No Supabase, toda tabela nova em public nasce liberada para anon e authenticated; a migração precisa fechar isso.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
-- Uma refeição antiga, do jeito que o app gravava antes da migração.
insert into public.tb_refeicao (usuario_id, data_refeicao, descricao, kcal, proteina_g)
  select id, current_date, 'Almoço antigo', 650, 45 from auth.users order by created_at limit 1;
