-- 006_dieta_por_alimento
-- Dieta sem contar calorias: a pessoa escolhe o alimento e a medida caseira, e o app faz a conta.
--   tb_tipo_refeicao      (domínio) café da manhã, lanches, almoço, jantar e ceia
--   tb_refeicao           (já existe) ganha a refeição do dia e o alimento escolhido
--   tb_cardapio_item      o cardápio do dia de cada pessoa, montado pelo app (js/dieta.js)
--   tb_preferencia_dieta  quantas refeições por dia e o que a pessoa não come
-- Só acrescenta: nenhuma coluna antiga muda e as linhas antigas de tb_refeicao continuam valendo.
-- A tabela de alimentos (TACO) fica no próprio app (js/alimentos.js); o banco guarda só o id do alimento.
-- Precisa estar no banco ANTES de a versão do app com a dieta nova ir ao ar: o app baixa as tabelas novas ao abrir.

-- ---------- domínio ----------
create table public.tb_tipo_refeicao (
  tipo_refeicao_id text primary key,
  nome text not null unique,
  ordem smallint not null unique check (ordem between 1 and 20)
);
alter table public.tb_tipo_refeicao enable row level security;
create policy dominio_leitura on public.tb_tipo_refeicao for select to authenticated using (true);
revoke all on table public.tb_tipo_refeicao from public, anon, authenticated;
grant select on table public.tb_tipo_refeicao to authenticated;

insert into public.tb_tipo_refeicao (tipo_refeicao_id, nome, ordem) values
  ('cafe', 'Café da manhã', 1),
  ('lanche_manha', 'Lanche da manhã', 2),
  ('almoco', 'Almoço', 3),
  ('lanche_tarde', 'Lanche da tarde', 4),
  ('jantar', 'Jantar', 5),
  ('ceia', 'Ceia', 6);

-- ---------- o que a pessoa comeu ----------
-- Colunas novas, todas opcionais: o registro "na mão" (nome, calorias e proteína) continua sem elas.
-- quantidade vai até 5000 porque a medida pode ser o grama.
alter table public.tb_refeicao
  add column tipo_refeicao_id text references public.tb_tipo_refeicao (tipo_refeicao_id),
  add column alimento_id text check (char_length(alimento_id) between 1 and 40),
  add column medida_id text check (char_length(medida_id) between 1 and 20),
  add column quantidade numeric(6,2) check (quantidade > 0 and quantidade <= 5000),
  add column gramas numeric(6,1) check (gramas > 0 and gramas <= 5000),
  add constraint tb_refeicao_alimento_completo_check check (
    (alimento_id is null) = (medida_id is null)
    and (alimento_id is null) = (quantidade is null)
    and (alimento_id is null) = (gramas is null));
create index ix_refeicao_tipo on public.tb_refeicao (tipo_refeicao_id);

-- ---------- cardápio do dia ----------
create table public.tb_cardapio_item (
  cardapio_item_id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo_refeicao_id text not null references public.tb_tipo_refeicao (tipo_refeicao_id),
  alimento_id text not null check (char_length(alimento_id) between 1 and 40),
  medida_id text not null check (char_length(medida_id) between 1 and 20),
  quantidade numeric(6,2) not null check (quantidade > 0 and quantidade <= 5000),
  ordem smallint not null check (ordem between 1 and 99),
  criado_em timestamptz not null default now()
);
create index ix_cardapio_item_usuario on public.tb_cardapio_item (usuario_id, tipo_refeicao_id, ordem);
create index ix_cardapio_item_tipo on public.tb_cardapio_item (tipo_refeicao_id);
alter table public.tb_cardapio_item enable row level security;
create policy dono on public.tb_cardapio_item for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
revoke all on table public.tb_cardapio_item from public, anon, authenticated;
grant select, insert, update, delete on table public.tb_cardapio_item to authenticated;

-- ---------- preferências ----------
-- alimentos_excluidos guarda ids de alimento e restrições ("#leite", "#gluten"...), nunca texto livre.
create table public.tb_preferencia_dieta (
  usuario_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  refeicoes_dia smallint not null default 4 check (refeicoes_dia between 3 and 6),
  alimentos_excluidos text[] not null default '{}' check (
    cardinality(alimentos_excluidos) <= 200
    and char_length(array_to_string(alimentos_excluidos, ',', '')) <= 8000),
  variacao smallint not null default 0 check (variacao between 0 and 999),
  atualizado_em timestamptz not null default now()
);
alter table public.tb_preferencia_dieta enable row level security;
create policy dono on public.tb_preferencia_dieta for all to authenticated
  using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
revoke all on table public.tb_preferencia_dieta from public, anon, authenticated;
grant select, insert, update, delete on table public.tb_preferencia_dieta to authenticated;
