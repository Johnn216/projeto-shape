-- Desfaz a migração 018. As pausas e o esforço anotado se perdem, e o que foi anotado como luta ou esporte sai junto: por isso para antes, se houver algum.
-- Para seguir mesmo assim, na mesma ligação e antes: set shape.perder_dados = 'sim';
-- Rode antes do desfazer da 012. Se a 021 (lembretes de água e de dormir) estiver no banco, desfaça a 021 primeiro.
begin;
do $$ declare n int; m int; k int; begin
  select count(*) into n from public.tb_pausa;
  select count(*) into m from public.tb_cardio where esforco is not null or tipo_cardio_id in ('luta_em_pe', 'luta_de_chao', 'futebol', 'quadra', 'outra');
  select count(*) into k from public.tb_sessao where perna_poupada;
  if n + m + k > 0 and coalesce(current_setting('shape.perder_dados', true), '') <> 'sim' then
    raise exception 'Nada foi desfeito. Pausas: %; atividades com esforço, luta ou esporte: %; treinos com perna poupada: %.', n, m, k;
  end if;
end $$;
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
    and case a.tipo_aviso_id
      when 'treino_do_dia' then tr.nome is not null
        and not exists (select 1 from public.tb_sessao s where s.usuario_id = a.usuario_id and s.data_sessao = d.dia and s.concluida_em is not null)
      when 'pesar' then not exists (select 1 from public.tb_medicao m where m.usuario_id = a.usuario_id and m.indicador_id = 'peso_kg' and m.data_medicao = d.dia)
      when 'fechar_semana' then extract(dow from d.dia) = 0
        and not exists (select 1 from public.tb_checkin_semanal c where c.usuario_id = a.usuario_id and c.data_inicio_semana = d.dia - 6)
      else false end
$$;
drop table public.tb_pausa;
delete from privado.tb_mudanca_tabela where tabela = 'tb_pausa';
delete from privado.tb_mudanca where tabela = 'tb_pausa';
delete from public.tb_cardio where tipo_cardio_id in ('luta_em_pe', 'luta_de_chao', 'futebol', 'quadra', 'outra');
delete from public.tb_tipo_cardio where tipo_cardio_id in ('luta_em_pe', 'luta_de_chao', 'futebol', 'quadra', 'outra');
delete from public.tb_alerta_dispensado where regra_treinador_id in ('dia_forte', 'pausa');
delete from public.tb_regra_treinador where regra_treinador_id in ('dia_forte', 'pausa');
alter table public.tb_cardio drop column esforco;
alter table public.tb_sessao drop column perna_poupada;
update privado.tb_mudanca_estado set epoca = gen_random_uuid();
notify pgrst, 'reload schema';
commit;
