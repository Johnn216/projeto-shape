-- Desfaz as migrações 007, 008 e 009 e deixa o banco como estava depois da 006.
-- Antes disto, volte o app para a versão anterior. Quase sempre basta isso: o app antigo funciona com o pacote aplicado.
-- 1) Para sem mexer em nada se houver treino, série ou medida que o banco antigo não aceita: histórico ninguém apaga por aqui.
-- 2) Para também se houver dado que só existe nas tabelas e colunas novas. Para seguir mesmo assim, rode junto, antes: set shape.perder_dados = 'sim';
-- Depois, se a função de borda "enviar-avisos" foi publicada, apague a função, os segredos dela e os dois do cofre (avisos_url e avisos_segredo).
begin;

do $$
declare v text := ''; n bigint; c record;
begin
  for c in select * from (values
    ('treinos sem rotina', 'select count(*) from public.tb_sessao where treino_id is null'),
    ('treinos repetidos da mesma rotina no mesmo dia', 'select count(*) from (select 1 from public.tb_sessao where treino_id is not null group by usuario_id, treino_id, data_sessao having count(*) > 1) x'),
    ('séries de tempo ou distância, com mais de 200 repetições ou acima da 20ª', 'select count(*) from public.tb_serie where (concluida_em is not null and repeticoes is null) or repeticoes > 200 or ordem > 20'),
    ('medidas e metas dos indicadores novos', 'select (select count(*) from public.tb_medicao m join public.tb_indicador i using (indicador_id) where i.ordem between 15 and 25) + (select count(*) from public.tb_meta m join public.tb_indicador i using (indicador_id) where i.ordem between 15 and 25)')
  ) x (nome, consulta) loop
    execute c.consulta into n;
    if n > 0 then v := v || E'\n- ' || c.nome || ': ' || n; end if;
  end loop;
  if v <> '' then raise exception 'Não desfiz nada. O banco antigo não aceita:%', v; end if;

  if coalesce(current_setting('shape.perder_dados', true), '') = 'sim' then return; end if;
  for c in select * from (values
    ('importações', 'select count(*) from public.tb_importacao'), ('planos guardados', 'select count(*) from public.tb_plano_guardado'),
    ('alvos por série', 'select count(*) from public.tb_treino_serie'), ('ciclos', 'select count(*) from public.tb_ciclo'),
    ('preferências', 'select (select count(*) from public.tb_preferencia_treino) + (select count(*) from public.tb_preferencia_programa)'),
    ('batimentos', 'select count(*) from public.tb_batimento_sessao'), ('lembretes', 'select count(*) from public.tb_aviso'),
    ('exercícios com dado novo', $q$select count(*) from public.tb_exercicio where tipo_registro_id is not null or catalogo_id is not null or progressao_desligada or tipo_equipamento_id in ('kettlebell', 'elastico', 'anilha', 'suspensao', 'outro')$q$),
    ('superséries e observações de exercício', 'select (select count(*) from public.tb_treino_exercicio where grupo_superserie is not null or observacao is not null) + (select count(*) from public.tb_sessao_exercicio where grupo_superserie is not null or observacao is not null)'),
    ('treinos com nome, pausa, deload ou prontidão', 'select count(*) from public.tb_sessao where nome is not null or pausa_segundos is not null or pausada_em is not null or eh_deload is not null or prontidao_aplicada is not null'),
    ('séries até a falha, drop, com tempo ou distância', $q$select count(*) from public.tb_serie where tipo_serie_id in ('falha', 'drop') or tempo_segundos is not null or distancia_m is not null$q$)
  ) x (nome, consulta) loop
    execute c.consulta into n;
    if n > 0 then v := v || E'\n- ' || c.nome || ': ' || n; end if;
  end loop;
  if v <> '' then raise exception E'Não desfiz nada. Isto se perderia:%\nPara seguir mesmo assim, rode antes: set shape.perder_dados = ''sim'';', v; end if;
end $$;

-- ---------- 009 ----------
select cron.unschedule('enviar-avisos');
select cron.unschedule('limpar-agendador');
drop function privado.fn_dispara_avisos();
drop extension if exists pg_net;
drop extension if exists pg_cron;

-- ---------- 008 ----------
drop function public.fn_registrar_aparelho(text, text, text, text), public.fn_remover_aparelho(text), public.fn_avisos_a_enviar(timestamptz), public.fn_aparelho_recusado(text), privado.fn_avisos_devidos(timestamptz);
drop table privado.tb_aviso_enviado, public.tb_aparelho_push, public.tb_aviso, public.tb_tipo_aviso, public.tb_batimento_sessao;
drop function privado.fn_valida_fuso();

-- ---------- 007 ----------
-- as duas visões voltam como eram (a segunda lê da primeira)
create temp table visao_guardada on commit drop as select pg_get_viewdef('public.vw_volume_semana_grupo'::regclass) as texto;
drop view public.vw_volume_semana_grupo, public.vw_serie_detalhe;

drop table public.tb_preferencia_treino, public.tb_preferencia_programa, public.tb_ciclo, public.tb_treino_serie;

update public.tb_serie set tipo_serie_id = 'trabalho' where tipo_serie_id in ('falha', 'drop');
alter table public.tb_serie
  drop constraint tb_serie_check, drop constraint tb_serie_ordem_check, drop constraint tb_serie_repeticoes_check, drop constraint tb_serie_sessao_exercicio_id_ordem_key,
  drop column tempo_segundos, drop column distancia_m,
  add constraint tb_serie_check check (concluida_em is null or repeticoes is not null),
  add constraint tb_serie_ordem_check check (ordem between 1 and 20),
  add constraint tb_serie_repeticoes_check check (repeticoes between 0 and 200),
  add constraint tb_serie_sessao_exercicio_id_ordem_key unique (sessao_exercicio_id, ordem);
alter table public.tb_sessao_exercicio
  drop constraint tb_sessao_exercicio_sessao_id_ordem_key, drop column grupo_superserie, drop column observacao,
  add constraint tb_sessao_exercicio_sessao_id_ordem_key unique (sessao_id, ordem);
alter table public.tb_sessao
  drop constraint tb_sessao_rotina_ou_nome_check, drop constraint tb_sessao_pausa_check, drop constraint tb_sessao_importacao_fkey,
  drop column nome, drop column pausa_segundos, drop column pausada_em, drop column eh_deload, drop column prontidao_aplicada, drop column importacao_id,
  alter column treino_id set not null,
  add constraint tb_sessao_usuario_id_treino_id_data_sessao_key unique (usuario_id, treino_id, data_sessao);
drop index public.ix_sessao_treino;
alter table public.tb_treino_exercicio
  drop constraint tb_treino_exercicio_treino_id_ordem_key, drop column grupo_superserie, drop column observacao,
  add constraint tb_treino_exercicio_treino_id_ordem_key unique (treino_id, ordem);
alter table public.tb_treino
  drop constraint tb_treino_plano_id_ordem_key,
  add constraint tb_treino_plano_id_ordem_key unique (plano_id, ordem);
alter table public.tb_medicao drop constraint tb_medicao_importacao_fkey, drop column importacao_id;
alter table public.tb_plano drop constraint tb_plano_guardado_fkey, drop column plano_guardado_id;
update public.tb_exercicio set tipo_equipamento_id = case tipo_equipamento_id when 'kettlebell' then 'halter' when 'suspensao' then 'peso_corporal' when 'anilha' then 'barra' else 'maquina' end
  where tipo_equipamento_id in ('kettlebell', 'elastico', 'anilha', 'suspensao', 'outro');
alter table public.tb_exercicio drop constraint tb_exercicio_importacao_fkey,
  drop column importacao_id, drop column tipo_registro_id, drop column catalogo_id, drop column progressao_desligada;
drop table public.tb_importacao, public.tb_plano_guardado, public.tb_tipo_registro;

delete from public.tb_tipo_serie where tipo_serie_id in ('falha', 'drop');
delete from public.tb_tipo_equipamento where tipo_equipamento_id in ('kettlebell', 'elastico', 'anilha', 'suspensao', 'outro');
delete from public.tb_indicador where ordem between 15 and 25;
delete from public.tb_alerta_dispensado where regra_treinador_id in ('prontidao_baixa', 'retorno_treino', 'veredito_semana', 'ciclo_treino', 'troca_por_dor', 'variar_exercicio');
delete from public.tb_regra_treinador where regra_treinador_id in ('prontidao_baixa', 'retorno_treino', 'veredito_semana', 'ciclo_treino', 'troca_por_dor', 'variar_exercicio');

create view public.vw_serie_detalhe with (security_invoker = true) as
  select s.usuario_id, se.data_sessao, t.nome as treino, e.exercicio_id, e.nome as exercicio, r.ordem, r.tipo_serie_id, r.carga_kg, r.repeticoes, r.rir, r.concluida_em,
    round(r.carga_kg * (1::numeric + r.repeticoes::numeric / 30.0), 1) as forca_estimada_kg, r.carga_kg * r.repeticoes::numeric as volume_kg
  from public.tb_serie r join public.tb_sessao_exercicio s on s.sessao_exercicio_id = r.sessao_exercicio_id join public.tb_sessao se on se.sessao_id = s.sessao_id
    join public.tb_treino t on t.treino_id = se.treino_id join public.tb_exercicio e on e.exercicio_id = s.exercicio_id
  where r.concluida_em is not null;
do $$ begin execute 'create view public.vw_volume_semana_grupo with (security_invoker = true) as ' || (select texto from visao_guardada); end $$;
revoke all on public.vw_serie_detalhe, public.vw_volume_semana_grupo from public, anon;

commit;
