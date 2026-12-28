-- 008_batimentos_e_avisos
-- Batimentos do treino (função 56) e lembretes no aparelho (função 58). Só tabelas e funções novas.
-- Contrato: banco/CONTRATO.md. O agendamento fica na 009. Desfazer: banco/desfazer/007_a_009.sql.

-- ---------- batimentos: uma linha por treino, não uma por batida ----------
-- amostras: 0 = sem sinal; senão, de 30 a 240 batidas por minuto.
create table public.tb_batimento_sessao (
  sessao_id uuid primary key,
  usuario_id uuid not null default auth.uid(),
  iniciada_em timestamptz not null,
  intervalo_segundos smallint not null default 5 check (intervalo_segundos between 1 and 60),
  amostras smallint[] not null check (cardinality(amostras) between 1 and 4000 and array_ndims(amostras) = 1 and array_position(amostras, null) is null
    and 0 <= all (amostras) and 240 >= all (amostras)
    and not amostras && '{1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29}'::smallint[]),
  bpm_medio smallint check (bpm_medio between 30 and 240),
  bpm_maximo smallint check (bpm_maximo between 30 and 240),
  -- a chave dupla garante que o treino é da mesma pessoa
  foreign key (usuario_id, sessao_id) references public.tb_sessao (usuario_id, sessao_id) on delete cascade
);
create index ix_batimento_sessao on public.tb_batimento_sessao (usuario_id, sessao_id);

-- ---------- lembretes ----------
create table public.tb_tipo_aviso (
  tipo_aviso_id text primary key,
  nome text not null unique,
  ordem smallint not null unique check (ordem between 1 and 20)
);
insert into public.tb_tipo_aviso (tipo_aviso_id, nome, ordem) values
  ('treino_do_dia', 'Treino do dia', 1),
  ('pesar', 'Pesagem', 2),
  ('fechar_semana', 'Fechar a semana', 3);

create table public.tb_aviso (
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo_aviso_id text not null references public.tb_tipo_aviso (tipo_aviso_id),
  ativo boolean not null default false,
  horario time not null,
  fuso text not null check (char_length(fuso) between 1 and 60),
  primary key (usuario_id, tipo_aviso_id)
);
create index ix_aviso_tipo on public.tb_aviso (tipo_aviso_id);

create function privado.fn_valida_fuso() returns trigger language plpgsql set search_path to '' as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names z where z.name = new.fuso) then
    raise exception 'Fuso desconhecido: %', new.fuso using errcode = '23514';
  end if;
  return new;
end $$;
create trigger tg_aviso_fuso before insert or update of fuso on public.tb_aviso for each row execute function privado.fn_valida_fuso();

-- Endereço de envio de cada aparelho. A pessoa só lê os dela; gravar e apagar é pelas funções abaixo.
create table public.tb_aparelho_push (
  aparelho_push_id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users (id) on delete cascade,
  endereco text not null unique check (endereco ~ '^https://' and char_length(endereco) <= 1000),
  chave_p256dh text not null check (char_length(chave_p256dh) between 1 and 200),
  chave_auth text not null check (char_length(chave_auth) between 1 and 100),
  nome text check (char_length(nome) <= 60),
  criado_em timestamptz not null default now()
);
create index ix_aparelho_usuario on public.tb_aparelho_push (usuario_id, criado_em);

-- O que já saiu em cada dia, para não repetir.
create table privado.tb_aviso_enviado (
  usuario_id uuid not null references auth.users (id) on delete cascade,
  tipo_aviso_id text not null references public.tb_tipo_aviso (tipo_aviso_id),
  data_local date not null,
  enviado_em timestamptz not null default now(),
  primary key (usuario_id, tipo_aviso_id, data_local)
);
create index ix_aviso_enviado_tipo on privado.tb_aviso_enviado (tipo_aviso_id);
alter table privado.tb_aviso_enviado enable row level security;
revoke all on table privado.tb_aviso_enviado from public, anon, authenticated;

-- ---------- acesso ----------
do $$
declare t text;
begin
  execute 'alter table public.tb_tipo_aviso enable row level security';
  execute 'create policy dominio_leitura on public.tb_tipo_aviso for select to authenticated using (true)';
  execute 'revoke all on table public.tb_tipo_aviso from public, anon, authenticated';
  execute 'grant select on table public.tb_tipo_aviso to authenticated';
  foreach t in array array['tb_batimento_sessao', 'tb_aviso'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy dono on public.%I for all to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()))', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end $$;
alter table public.tb_aparelho_push enable row level security;
create policy dono_leitura on public.tb_aparelho_push for select to authenticated using (usuario_id = (select auth.uid()));
revoke all on table public.tb_aparelho_push from public, anon, authenticated;
grant select on table public.tb_aparelho_push to authenticated;

-- ---------- funções que o app chama ----------
-- O mesmo celular pode trocar de conta: o endereço passa para quem está logado agora, e a conta antiga para de receber nele.
create function public.fn_registrar_aparelho(p_endereco text, p_p256dh text, p_auth text, p_nome text default null) returns void
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  insert into public.tb_aparelho_push (usuario_id, endereco, chave_p256dh, chave_auth, nome, criado_em)
  values (v_uid, p_endereco, p_p256dh, p_auth, nullif(left(btrim(p_nome), 60), ''), clock_timestamp())
  on conflict (endereco) do update set usuario_id = excluded.usuario_id, chave_p256dh = excluded.chave_p256dh, chave_auth = excluded.chave_auth, nome = excluded.nome, criado_em = excluded.criado_em;
  delete from public.tb_aparelho_push a where a.usuario_id = v_uid and a.endereco <> p_endereco
    and a.aparelho_push_id not in (select b.aparelho_push_id from public.tb_aparelho_push b where b.usuario_id = v_uid and b.endereco <> p_endereco order by b.criado_em desc, b.aparelho_push_id limit 9);
end $$;

create function public.fn_remover_aparelho(p_endereco text) returns void
language plpgsql security definer set search_path to '' as $$
declare v_uid uuid := (select auth.uid());
begin
  if v_uid is null then raise exception 'Entre na sua conta.' using errcode = '42501'; end if;
  delete from public.tb_aparelho_push a where a.usuario_id = v_uid and a.endereco = p_endereco;
end $$;

-- ---------- quem recebe agora ----------
-- Vence no horário escolhido, no fuso da pessoa, e vale por 45 minutos: três voltas do agendador. O dia anterior entra por causa de horário perto da meia-noite.
create function privado.fn_avisos_devidos(p_agora timestamptz) returns table (usuario_id uuid, tipo_aviso_id text, data_local date, treino_nome text)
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
    and case a.tipo_aviso_id
      when 'treino_do_dia' then tr.nome is not null
        and not exists (select 1 from public.tb_sessao s where s.usuario_id = a.usuario_id and s.data_sessao = d.dia and s.concluida_em is not null)
      when 'pesar' then not exists (select 1 from public.tb_medicao m where m.usuario_id = a.usuario_id and m.indicador_id = 'peso_kg' and m.data_medicao = d.dia)
      when 'fechar_semana' then extract(dow from d.dia) = 0
        and not exists (select 1 from public.tb_checkin_semanal c where c.usuario_id = a.usuario_id and c.data_inicio_semana = d.dia - 6)
      else false end
$$;

-- Só a função de borda chama estas duas, com a chave de serviço.
create function public.fn_avisos_a_enviar(p_agora timestamptz default now())
  returns table (tipo_aviso_id text, treino_nome text, endereco text, chave_p256dh text, chave_auth text)
language plpgsql security definer set search_path to '' as $$
#variable_conflict use_column
begin
  delete from privado.tb_aviso_enviado e where e.data_local < (p_agora at time zone 'UTC')::date - 30;
  return query
    with devidos as (select * from privado.fn_avisos_devidos(p_agora)),
    marcados as (
      insert into privado.tb_aviso_enviado (usuario_id, tipo_aviso_id, data_local)
      select d.usuario_id, d.tipo_aviso_id, d.data_local from devidos d
      on conflict do nothing
      returning usuario_id, tipo_aviso_id, data_local)
    select d.tipo_aviso_id, d.treino_nome, ap.endereco, ap.chave_p256dh, ap.chave_auth
    from marcados m
      join devidos d on d.usuario_id = m.usuario_id and d.tipo_aviso_id = m.tipo_aviso_id and d.data_local = m.data_local
      join public.tb_aparelho_push ap on ap.usuario_id = m.usuario_id;
end $$;

create function public.fn_aparelho_recusado(p_endereco text) returns void
language sql security definer set search_path to '' as $$
  delete from public.tb_aparelho_push where endereco = p_endereco
$$;

revoke all on function public.fn_registrar_aparelho(text, text, text, text), public.fn_remover_aparelho(text),
  public.fn_avisos_a_enviar(timestamptz), public.fn_aparelho_recusado(text), privado.fn_avisos_devidos(timestamptz), privado.fn_valida_fuso() from public, anon, authenticated;
grant execute on function public.fn_registrar_aparelho(text, text, text, text), public.fn_remover_aparelho(text) to authenticated;
grant execute on function public.fn_avisos_a_enviar(timestamptz), public.fn_aparelho_recusado(text) to service_role;
