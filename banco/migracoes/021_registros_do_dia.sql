-- 021_registros_do_dia
-- Horários de deitar e de acordar, e três lembretes novos: água (manhã e tarde) e hora de dormir.
-- Só acrescenta linhas nas listas e uma conta de quem recebe: nenhuma tabela, coluna ou registro existente muda, e o app de antes funciona igual.
-- Depende da 008 e da 009. Se a 018 também mexer em quem recebe os lembretes, ela entra antes desta. Desfazer: banco/desfazer/021_registros_do_dia.sql.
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

-- Com a 012 no banco, lista nova só chega aos aparelhos que baixam tudo uma vez.
do $$ begin if to_regclass('privado.tb_mudanca_estado') is not null then update privado.tb_mudanca_estado set epoca = gen_random_uuid(); end if; end $$;
