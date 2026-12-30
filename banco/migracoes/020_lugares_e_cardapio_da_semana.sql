-- 020_lugares_e_cardapio_da_semana
-- Lugares de treino (academia, casa, viagem), cada um com o que tem nele, e cardápio que muda ao longo da semana.
-- Depende da 010 (o que o profissional lê) e da 012 (baixar só o que mudou). Só acrescenta: nenhuma coluna, regra ou política que já existe muda, e o app de antes funciona igual.
-- Testes: banco/testes/testes_lugares.sql. Desfazer: banco/desfazer/020_lugares_e_cardapio_da_semana.sql.

-- ---------- lugares ----------
-- equipamentos: ids de tb_tipo_equipamento e apoios (banco, barra_fixa, paralelas, suporte, esteira). Lista vazia = tem de tudo; com lista, vale só o que está nela.
-- halteres_kg e kettlebells_kg: os pesos que existem lá. Vazia = qualquer peso. As listas são lidas e gravadas inteiras pelo app, como tb_preferencia_treino.anilhas_kg.
-- ativo: lugar tirado não some, porque o treino feito nele continua dizendo com que pesos foi.
create table public.tb_lugar (
  lugar_id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(btrim(nome)) between 1 and 40),
  tipo text not null default 'outro' check (tipo in ('academia', 'casa', 'viagem', 'outro')),
  equipamentos text[] not null default '{}' check (cardinality(equipamentos) <= 30 and array_position(equipamentos, null) is null and char_length(array_to_string(equipamentos, ',')) <= 600),
  barra_kg numeric(5,2) not null default 20 check (barra_kg between 0 and 100),
  smith_kg numeric(5,2) not null default 0 check (smith_kg between 0 and 100),
  maquina_anilha_kg numeric(5,2) not null default 0 check (maquina_anilha_kg between 0 and 100),
  barra_max_kg numeric(5,2) check (barra_max_kg > 0),
  anilhas_kg numeric(5,2)[] not null default '{25,20,15,10,5,2.5,1.25}'
    check (cardinality(anilhas_kg) between 1 and 12 and array_position(anilhas_kg, null) is null and 0 < all (anilhas_kg) and 100 >= all (anilhas_kg)),
  anilhas_lb numeric(5,2)[] not null default '{45,35,25,10,5,2.5}'
    check (cardinality(anilhas_lb) between 1 and 12 and array_position(anilhas_lb, null) is null and 0 < all (anilhas_lb) and 220 >= all (anilhas_lb)),
  halteres_kg numeric(6,3)[] not null default '{}' check (cardinality(halteres_kg) <= 40 and array_position(halteres_kg, null) is null and 0 < all (halteres_kg) and 200 >= all (halteres_kg)),
  kettlebells_kg numeric(6,3)[] not null default '{}' check (cardinality(kettlebells_kg) <= 40 and array_position(kettlebells_kg, null) is null and 0 < all (kettlebells_kg) and 200 >= all (kettlebells_kg)),
  ativo boolean not null default true,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create index ix_lugar_usuario on public.tb_lugar (usuario_id);
create trigger tg_lugar_atualizado before update on public.tb_lugar for each row execute function privado.fn_toca_atualizado_em();
alter table public.tb_lugar enable row level security;
create policy dono on public.tb_lugar for all to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
revoke all on table public.tb_lugar from public, anon, authenticated;
grant select, insert, update, delete on table public.tb_lugar to authenticated;

-- Onde a pessoa treina agora e onde cada treino foi feito. SEM chave estrangeira de propósito: o treino sobe de aparelho que ficou sem internet, e um lugar que
-- atrasou ou foi recusado não pode impedir um treino de ser salvo. Id que não existe vale como "sem lugar", e a política da tb_lugar impede ler o de outra conta.
alter table public.tb_preferencia_treino add column lugar_id uuid;
alter table public.tb_sessao add column lugar_id uuid;

-- ---------- cardápio da semana ----------
-- dia_semana: 0 domingo a 6 sábado. Nulo = o item vale todos os dias, que é o cardápio de antes.
alter table public.tb_cardapio_item add column dia_semana smallint check (dia_semana between 0 and 6);
alter table public.tb_preferencia_dieta add column gastar_pouco boolean not null default false;

-- ---------- quem acompanha a dieta vê o dia de cada item ----------
do $$
declare v_f regprocedure; v_antes text; v_depois text; n int := 0;
begin
  for v_f in select p.oid::regprocedure from pg_catalog.pg_proc p join pg_catalog.pg_namespace s on s.oid = p.pronamespace
    where s.nspname in ('public', 'privado') and p.prokind = 'f' and p.prosrc like '%''ordem'', ordem)) from public.tb_cardapio_item where usuario_id = p_aluno%' loop
    v_antes := pg_catalog.pg_get_functiondef(v_f); v_depois := replace(v_antes, '''ordem'', ordem)) from public.tb_cardapio_item where', '''ordem'', ordem, ''dia_semana'', dia_semana)) from public.tb_cardapio_item where');
    execute v_depois; n := n + 1;
  end loop;
  if n <> 1 then raise exception 'Esperava uma função que lê o cardápio do aluno e achei %. Confira se a 010 está no banco.', n; end if;
end $$;

-- ---------- baixar só o que mudou ----------
-- A época nova faz cada aparelho baixar tudo uma vez e receber as colunas novas.
select privado.fn_liga_mudancas('tb_lugar');
update privado.tb_mudanca_estado set epoca = gen_random_uuid();

notify pgrst, 'reload schema';
