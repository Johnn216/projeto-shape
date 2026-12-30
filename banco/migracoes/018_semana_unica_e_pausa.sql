-- 018_semana_unica_e_pausa
-- Semana única: luta e esporte entram em tb_cardio, com o esforço de 1 a 10. O treino feito guarda se as pernas foram poupadas por causa de um dia forte.
-- Pausa: períodos de doença, viagem ou férias. Durante a pausa nenhum lembrete de treino, peso ou fechamento da semana sai.
-- Só acrescenta: nenhuma linha muda, coluna nova é opcional e o app de antes funciona igual. Depende da 008 e da 012. Desfazer: banco/desfazer/018_semana_unica_e_pausa.sql.

-- ---------- atividades fora da musculação ----------
insert into public.tb_tipo_cardio (tipo_cardio_id, nome, baixo_impacto) values
  ('luta_em_pe', 'Boxe, muay thai ou outra luta em pé', false),
  ('luta_de_chao', 'Jiu-jítsu, judô ou outra luta de chão', false),
  ('futebol', 'Futebol', false),
  ('quadra', 'Vôlei, basquete ou tênis', false),
  ('outra', 'Outra atividade', true)
on conflict (tipo_cardio_id) do nothing;

-- Vazio = a pessoa não disse o esforço: os minutos contam, o esforço da semana não.
alter table public.tb_cardio add column esforco smallint check (esforco between 1 and 10);
alter table public.tb_sessao add column perna_poupada boolean;

insert into public.tb_regra_treinador (regra_treinador_id, nome, descricao) values
  ('dia_forte', 'Dia forte de luta ou corrida', 'Luta, corrida ou esporte forte hoje ou ontem: com um toque, os exercícios de perna ficam na mesma carga, com mais sobra.'),
  ('pausa', 'Pausa', 'Doença, lesão, viagem ou férias: sem cobrança e sem lembrete, e a sequência de semanas continua.')
on conflict (regra_treinador_id) do nothing;

-- ---------- pausa ----------
-- data_volta é o dia em que a pessoa volta a treinar: a pausa vai do dia do início até a véspera dele. Pode ser marcada antes (viagem) ou depois (esteve doente).
create table public.tb_pausa (
  pausa_id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  motivo text not null check (motivo in ('doenca', 'lesao', 'viagem', 'ferias', 'outro')),
  data_inicio date not null,
  data_volta date not null,
  criado_em timestamptz not null default now(),
  constraint tb_pausa_periodo_check check (data_volta > data_inicio and data_volta <= data_inicio + 366)
);
create index ix_pausa_usuario on public.tb_pausa (usuario_id, data_inicio);
alter table public.tb_pausa enable row level security;
create policy dono on public.tb_pausa for all to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
revoke all on table public.tb_pausa from public, anon, authenticated;
grant select, insert, update, delete on table public.tb_pausa to authenticated;

-- ---------- lembretes: igual à 008, menos nos dias de pausa ----------
create or replace function privado.fn_avisos_devidos(p_agora timestamptz) returns table (usuario_id uuid, tipo_aviso_id text, data_local date, treino_nome text)
language sql stable security definer set search_path to '' as $$
  select a.usuario_id, a.tipo_aviso_id, d.dia, tr.nome
  from public.tb_aviso a
  cross join lateral (select (p_agora at time zone a.fuso)::date - k as dia from generate_series(0, 1) k) d
  left join lateral (
    select t.nome from public.tb_plano p
      join public.tb_plano_dia pd on pd.plano_id = p.plano_id and pd.dia_semana = extract(dow from d.dia)
      join public.tb_treino t on t.treino_id = pd.treino_id
     where p.usuario_id = a.usuario_id and p.vigente_ate is null and a.tipo_aviso_id = 'treino_do_dia') tr on true
  where a.ativo
    and p_agora >= (d.dia + a.horario) at time zone a.fuso
    and p_agora < (d.dia + a.horario) at time zone a.fuso + interval '45 minutes'
    and exists (select 1 from public.tb_aparelho_push ap where ap.usuario_id = a.usuario_id)
    and not exists (select 1 from privado.tb_aviso_enviado e where e.usuario_id = a.usuario_id and e.tipo_aviso_id = a.tipo_aviso_id and e.data_local = d.dia)
    and not exists (select 1 from public.tb_pausa pa where pa.usuario_id = a.usuario_id and d.dia >= pa.data_inicio and d.dia < pa.data_volta)
    and case a.tipo_aviso_id
      when 'treino_do_dia' then tr.nome is not null
        and not exists (select 1 from public.tb_sessao s where s.usuario_id = a.usuario_id and s.data_sessao = d.dia and s.concluida_em is not null)
      when 'pesar' then not exists (select 1 from public.tb_medicao m where m.usuario_id = a.usuario_id and m.indicador_id = 'peso_kg' and m.data_medicao = d.dia)
      when 'fechar_semana' then extract(dow from d.dia) = 0
        and not exists (select 1 from public.tb_checkin_semanal c where c.usuario_id = a.usuario_id and c.data_inicio_semana = d.dia - 6)
      else false end
$$;

-- ---------- baixar só o que mudou (012) ----------
select privado.fn_liga_mudancas('tb_pausa');
update privado.tb_mudanca_estado set epoca = gen_random_uuid();
notify pgrst, 'reload schema';
