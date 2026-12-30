-- 021_registros_do_dia
-- Horários de deitar e de acordar, três lembretes novos (água de manhã e à tarde, e hora de dormir) e a água guardada gole a gole.
-- Acrescenta linhas nas listas, uma tabela (tb_agua) e uma conta de quem recebe. Nenhum registro existente muda, e o app de antes funciona igual: ele continua lendo e gravando o total do dia em tb_medicao.
-- Depende da 008, da 009 e da 012. Se a 018 também mexer em quem recebe os lembretes, ela entra antes desta. Desfazer: banco/desfazer/021_registros_do_dia.sql.
-- Uma transação só: rode com psql -1 (ou como uma migração do Supabase).

-- Minutos contados do meio-dia da véspera: 23:00 = 660, 6:30 = 1110. Assim, deitar antes ou depois da meia-noite fica em ordem, e média e variação saem direto.
-- São indicadores comuns, com uma linha por dia em tb_medicao, como o peso e o sono.
insert into public.tb_indicador (indicador_id, nome, unidade, casas_decimais, valor_minimo, valor_maximo, eh_registravel, ordem) values
  ('deitou_min', 'Hora de deitar', 'min desde 12h', 0, 0, 2160, true, 26),
  ('acordou_min', 'Hora de acordar', 'min desde 12h', 0, 0, 2160, true, 27)
on conflict (indicador_id) do nothing;

insert into public.tb_tipo_aviso (tipo_aviso_id, nome, ordem)
select v.id, v.nome, (select coalesce(max(t.ordem), 0) from public.tb_tipo_aviso t) + v.n
from (values
  ('agua_manha', 'Água, de manhã', 1),
  ('agua_tarde', 'Água, à tarde', 2),
  ('dormir', 'Hora de dormir', 3)) v (id, nome, n)
on conflict (tipo_aviso_id) do nothing;

-- A conta que já existe continua inteira, com outro nome; a nova soma os três lembretes ao que ela devolve. Quem chama (fn_avisos_a_enviar e o agendador) não muda.
alter function privado.fn_avisos_devidos(timestamptz) rename to fn_avisos_de_sempre;
create function privado.fn_avisos_devidos(p_agora timestamptz) returns table (usuario_id uuid, tipo_aviso_id text, data_local date, treino_nome text)
language sql stable security definer set search_path to '' as $$
  select s.usuario_id, s.tipo_aviso_id, s.data_local, s.treino_nome from privado.fn_avisos_de_sempre(p_agora) s
  union all
  select a.usuario_id, a.tipo_aviso_id, d.dia, null::text
  from public.tb_aviso a
  cross join lateral (select (p_agora at time zone a.fuso)::date - k as dia from generate_series(0, 1) k) d
  where a.ativo
    and a.tipo_aviso_id in ('agua_manha', 'agua_tarde', 'dormir')
    and p_agora >= (d.dia + a.horario) at time zone a.fuso
    and p_agora < (d.dia + a.horario) at time zone a.fuso + interval '45 minutes'
    and exists (select 1 from public.tb_aparelho_push ap where ap.usuario_id = a.usuario_id)
    and not exists (select 1 from privado.tb_aviso_enviado e where e.usuario_id = a.usuario_id and e.tipo_aviso_id = a.tipo_aviso_id and e.data_local = d.dia)
    -- Água só para quem está atrás: a meta espalhada das 7h às 21h, e nunca menos de um décimo dela.
    and (a.tipo_aviso_id = 'dormir' or
      coalesce((select m.valor from public.tb_medicao m where m.usuario_id = a.usuario_id and m.indicador_id = 'agua_l' and m.data_medicao = d.dia), 0)
      < coalesce((select me.valor from public.tb_meta me where me.usuario_id = a.usuario_id and me.indicador_id = 'agua_l' and me.vigente_desde <= d.dia order by me.vigente_desde desc limit 1), 3)
        * least(1, greatest(0.1, (extract(epoch from a.horario) / 3600 - 7) / 14)))
$$;
revoke all on function privado.fn_avisos_devidos(timestamptz), privado.fn_avisos_de_sempre(timestamptz) from public, anon, authenticated;

-- ---------- água gole a gole ----------
-- O app gravava o total do dia em tb_medicao, e o total de um aparelho apagava o do outro. Agora cada toque é uma linha, com código criado no aparelho: reenviar não repete, desfazer apaga só a linha dela.
-- eh_total: a pessoa escreveu o total do dia. Vale no lugar do que veio antes, e os goles seguintes somam nele.
-- Ninguém grava medida até o fim desta transação: água que entrasse entre a cópia, mais abaixo, e os gatilhos ficaria fora da soma. Quem estava gravando termina antes; quem chega espera uns instantes, e ler continua livre.
lock table public.tb_medicao in share row exclusive mode;
create table public.tb_agua (
  agua_id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data_agua date not null,
  ml integer not null,
  eh_total boolean not null default false,
  registrado_em timestamptz not null default now(),
  constraint tb_agua_ml_check check (ml <= 15000 and (ml > 0 or (eh_total and ml = 0)))
);
create index ix_agua_dia on public.tb_agua (usuario_id, data_agua);
alter table public.tb_agua enable row level security;
create policy dono on public.tb_agua for all to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
revoke all on table public.tb_agua from public, anon, authenticated;
grant select, insert, update, delete on table public.tb_agua to authenticated;

-- O que já foi anotado vira o total daquele dia. O que veio de planilha leva o código da medida, para desfazer a importação tirar só ele.
insert into public.tb_agua (agua_id, usuario_id, data_agua, ml, eh_total, registrado_em)
select case when m.importacao_id is null then gen_random_uuid() else m.medicao_id end, m.usuario_id, m.data_medicao, round(m.valor * 1000), true, date_trunc('milliseconds', m.registrada_em) from public.tb_medicao m where m.indicador_id = 'agua_l';

-- A água do dia, em litros: do último total em diante. Nulo se não há linha. É a mesma conta de T.somaAgua no app.
create function privado.fn_total_agua(p_usuario uuid, p_dia date) returns numeric language sql stable set search_path to '' as $$
  select round(least(15000, sum(a.ml)) / 1000.0, 2) from public.tb_agua a
   where a.usuario_id = p_usuario and a.data_agua = p_dia
     and not exists (select 1 from public.tb_agua t where t.usuario_id = p_usuario and t.data_agua = p_dia and t.eh_total and (t.registrado_em, t.agua_id) > (a.registrado_em, a.agua_id))
  having count(*) > 0;
$$;

-- tb_medicao continua com o total do dia: dela leem os lembretes, os painéis do profissional, as planilhas e o app de antes.
-- A trava faz dois envios ao mesmo tempo esperarem a vez, para o segundo já ver a linha do primeiro.
create function privado.fn_grava_total_agua(p_usuario uuid, p_dia date) returns void language plpgsql security definer set search_path to '' as $$
declare v numeric;
begin
  perform 1 from public.tb_medicao m where m.usuario_id = p_usuario and m.indicador_id = 'agua_l' and m.data_medicao = p_dia for update;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_usuario::text || p_dia::text, 21));
  v := privado.fn_total_agua(p_usuario, p_dia);
  if v is not null and not exists (select 1 from auth.users u where u.id = p_usuario) then return; end if;      -- conta sendo apagada: não cria mais nada
  if v is null then delete from public.tb_medicao m where m.usuario_id = p_usuario and m.indicador_id = 'agua_l' and m.data_medicao = p_dia;
  else
    insert into public.tb_medicao as m (usuario_id, indicador_id, data_medicao, valor, registrada_em) values (p_usuario, 'agua_l', p_dia, v, now())
    on conflict (usuario_id, indicador_id, data_medicao) do update set valor = excluded.valor, registrada_em = excluded.registrada_em where m.valor is distinct from excluded.valor;
  end if;
end $$;

create function privado.fn_agua_mudou() returns trigger language plpgsql security definer set search_path to '' as $$
declare r record;
begin
  if tg_op <> 'INSERT' then for r in select distinct x.usuario_id, x.data_agua from antigas x order by 1, 2 loop perform privado.fn_grava_total_agua(r.usuario_id, r.data_agua); end loop; end if;
  if tg_op <> 'DELETE' then for r in select distinct x.usuario_id, x.data_agua from novas x order by 1, 2 loop perform privado.fn_grava_total_agua(r.usuario_id, r.data_agua); end loop; end if;
  return null;
end $$;
create trigger tg_agua_entrou after insert on public.tb_agua referencing new table as novas for each statement execute function privado.fn_agua_mudou();
create trigger tg_agua_mudou after update on public.tb_agua referencing old table as antigas new table as novas for each statement execute function privado.fn_agua_mudou();
create trigger tg_agua_saiu after delete on public.tb_agua referencing old table as antigas for each statement execute function privado.fn_agua_mudou();

-- O caminho de volta: total gravado direto em tb_medicao (app de antes, planilha importada) vira uma linha eh_total; total apagado leva as linhas do dia, menos quando é a importação sendo desfeita: aí sai só a linha dela, e os goles ficam.
create function privado.fn_total_agua_mudou() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if tg_op <> 'INSERT' and old.indicador_id = 'agua_l' and (tg_op = 'DELETE' or (old.usuario_id, old.indicador_id, old.data_medicao) is distinct from (new.usuario_id, new.indicador_id, new.data_medicao)) then
    delete from public.tb_agua a where a.usuario_id = old.usuario_id and a.data_agua = old.data_medicao
      and (a.agua_id = old.medicao_id or old.importacao_id is null or exists (select 1 from public.tb_importacao i where i.usuario_id = old.usuario_id and i.importacao_id = old.importacao_id));
    perform privado.fn_grava_total_agua(old.usuario_id, old.data_medicao);
  end if;
  if tg_op <> 'DELETE' and new.indicador_id = 'agua_l' then
    perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.usuario_id::text || new.data_medicao::text, 21));
    if new.valor is distinct from privado.fn_total_agua(new.usuario_id, new.data_medicao) then
      insert into public.tb_agua (agua_id, usuario_id, data_agua, ml, eh_total, registrado_em) values (case when tg_op = 'INSERT' and new.importacao_id is not null then new.medicao_id else gen_random_uuid() end, new.usuario_id, new.data_medicao, round(new.valor * 1000), true,
        greatest(date_trunc('milliseconds', clock_timestamp()), (select max(a.registrado_em) + interval '1 millisecond' from public.tb_agua a where a.usuario_id = new.usuario_id and a.data_agua = new.data_medicao)));
    end if;
  end if;
  return null;
end $$;
create trigger tg_medicao_agua after insert or update or delete on public.tb_medicao for each row execute function privado.fn_total_agua_mudou();
-- O primeiro total do dia pega a vez antes de ocupar o lugar dele em tb_medicao: sem isto, ele e um gole do outro aparelho no mesmo instante esperariam um pelo outro.
create function privado.fn_vez_da_agua() returns trigger language plpgsql security definer set search_path to '' as $$
begin perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.usuario_id::text || new.data_medicao::text, 21)); return new; end $$;
create trigger tg_medicao_agua_vez before insert on public.tb_medicao for each row when (new.indicador_id = 'agua_l') execute function privado.fn_vez_da_agua();
revoke all on function privado.fn_vez_da_agua(), privado.fn_total_agua(uuid, date), privado.fn_grava_total_agua(uuid, date), privado.fn_agua_mudou(), privado.fn_total_agua_mudou() from public, anon, authenticated;

select privado.fn_liga_mudancas('tb_agua');

-- Com a 012 no banco, lista nova só chega aos aparelhos que baixam tudo uma vez.
do $$ begin if to_regclass('privado.tb_mudanca_estado') is not null then update privado.tb_mudanca_estado set epoca = gen_random_uuid(); end if; end $$;
notify pgrst, 'reload schema';
