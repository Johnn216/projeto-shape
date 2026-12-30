-- 019_preferencia_tela
-- O jeito de cada um: objetivo escolhido, como o app fala, modo foco do treino, a ordem do Hoje e a aparência. Uma linha por conta, para valer em todo aparelho.
-- Só acrescenta uma tabela. Sem ela, o app guarda as mesmas escolhas no aparelho e as leva para a conta quando a tabela aparecer. Desfazer: banco/desfazer/019_preferencia_tela.sql.
-- objetivo e hoje_ordem não têm lista fixa no banco: quem conhece os ids é o app (programas.js e jeito.js), e id desconhecido é ignorado por ele. Assim, objetivo ou bloco novo não pede migração.

create table public.tb_preferencia_tela (
  usuario_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  objetivo text check (objetivo ~ '^[a-z0-9_-]{1,30}$'),
  tom text not null default 'parceiro' check (tom in ('parceiro', 'direto', 'nenhum')),
  treino_foco boolean not null default false,
  hoje_ordem text[] check (cardinality(hoje_ordem) <= 40 and array_position(hoje_ordem, null) is null and array_to_string(hoje_ordem, ',') ~ '^(-?[a-z0-9_]{1,30}(,-?[a-z0-9_]{1,30})*)?$'),
  aparencia jsonb check (jsonb_typeof(aparencia) = 'object' and char_length(aparencia::text) <= 600),
  atualizado_em timestamptz not null default now()
);
comment on table public.tb_preferencia_tela is 'Como cada pessoa quer usar o app. Uma linha por conta.';
comment on column public.tb_preferencia_tela.hoje_ordem is 'Blocos do Hoje na ordem escolhida; com "-" na frente, fora da tela. Nulo: a ordem do app.';

create trigger tg_pref_tela_atualizado before update on public.tb_preferencia_tela for each row execute function privado.fn_toca_atualizado_em();

alter table public.tb_preferencia_tela enable row level security;
create policy dono on public.tb_preferencia_tela for all to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
revoke all on table public.tb_preferencia_tela from public, anon, authenticated;
grant select, insert, update, delete on table public.tb_preferencia_tela to authenticated;

-- Entra na descida só do que mudou (012).
select privado.fn_liga_mudancas('tb_preferencia_tela');

notify pgrst, 'reload schema';
