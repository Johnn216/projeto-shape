-- 007_treino_completo
-- O que o banco precisa aceitar para as funções novas do treino (5 a 9, 11, 12, 14 a 17, 20, 22, 24, 27, 29, 34, 50, 54, 59 e 62).
-- Só acrescenta ou afrouxa: nenhuma linha muda, e o app que está no ar continua gravando do jeito dele.
-- Coluna nova em tabela que já existe é sempre opcional: vazia = como o app funciona hoje.
-- Os nomes estão explicados em banco/CONTRATO.md. Desfazer: banco/desfazer/007_a_009.sql.

-- ---------- domínios ----------
insert into public.tb_tipo_serie (tipo_serie_id, nome, conta_volume) values
  ('falha', 'Até a falha', true),
  ('drop', 'Drop', true);

insert into public.tb_tipo_equipamento (tipo_equipamento_id, nome, carga_por_lado, incremento_kg) values
  ('kettlebell', 'Kettlebell', false, 4),
  ('elastico', 'Elástico', false, 0),
  ('anilha', 'Anilha', false, 2.5),
  ('suspensao', 'Fita de suspensão', false, 0),
  ('outro', 'Outro equipamento', false, 2.5);

insert into public.tb_indicador (indicador_id, nome, unidade, casas_decimais, valor_minimo, valor_maximo, eh_registravel, ordem) values
  ('ombros_cm', 'Ombros', 'cm', 1, 50, 250, true, 15),
  ('abdomen_cm', 'Abdômen', 'cm', 1, 30, 250, true, 16),
  ('braco_esquerdo_cm', 'Braço esquerdo', 'cm', 1, 10, 100, true, 17),
  ('braco_direito_cm', 'Braço direito', 'cm', 1, 10, 100, true, 18),
  ('antebraco_esquerdo_cm', 'Antebraço esquerdo', 'cm', 1, 10, 80, true, 19),
  ('antebraco_direito_cm', 'Antebraço direito', 'cm', 1, 10, 80, true, 20),
  ('coxa_esquerda_cm', 'Coxa esquerda', 'cm', 1, 20, 150, true, 21),
  ('coxa_direita_cm', 'Coxa direita', 'cm', 1, 20, 150, true, 22),
  ('panturrilha_esquerda_cm', 'Panturrilha esquerda', 'cm', 1, 10, 100, true, 23),
  ('panturrilha_direita_cm', 'Panturrilha direita', 'cm', 1, 10, 100, true, 24),
  ('gordura_pct', 'Gordura corporal', '%', 1, 2, 70, true, 25);

insert into public.tb_regra_treinador (regra_treinador_id, nome, descricao) values
  ('prontidao_baixa', 'Prontidão baixa', 'Num dia ruim, mantém a carga e aumenta a sobra só naquele treino, se você aceitar.'),
  ('retorno_treino', 'Volta ao treino', 'Depois de semanas sem um exercício, a carga de volta é menor, conforme o tempo parado.'),
  ('veredito_semana', 'Veredito da semana', 'Junta força, peso e adesão numa frase só. Sem dado suficiente, diz que não sabe.'),
  ('ciclo_treino', 'Ciclo de semanas', 'A sobra diminui a cada semana e o ciclo fecha numa semana de deload.'),
  ('troca_por_dor', 'Troca por dor', 'Troca o exercício por outro que poupa a região e volta ao original quando a dor baixa.'),
  ('variar_exercicio', 'Variar exercícios', 'Sugere trocar de exercício no ritmo que você escolheu, sem repetir os recusados.');

-- Como cada exercício é medido.
create table public.tb_tipo_registro (
  tipo_registro_id text primary key,
  nome text not null unique,
  usa_carga boolean not null,
  usa_repeticoes boolean not null,
  usa_tempo boolean not null,
  usa_distancia boolean not null,
  ordem smallint not null unique check (ordem between 1 and 20)
);
insert into public.tb_tipo_registro (tipo_registro_id, nome, usa_carga, usa_repeticoes, usa_tempo, usa_distancia, ordem) values
  ('carga_reps', 'Carga e repetições', true, true, false, false, 1),
  ('corpo_reps', 'Peso do corpo', false, true, false, false, 2),
  ('corpo_lastro', 'Peso do corpo com lastro', true, true, false, false, 3),
  ('corpo_ajuda', 'Peso do corpo com ajuda', true, true, false, false, 4),
  ('tempo', 'Tempo', false, false, true, false, 5),
  ('tempo_carga', 'Tempo com carga', true, false, true, false, 6),
  ('distancia_tempo', 'Distância e tempo', false, false, true, true, 7),
  ('distancia_carga', 'Distância com carga', true, false, false, true, 8);

-- ---------- importação de outro app: apagar a linha desfaz tudo que veio com ela ----------
create table public.tb_importacao (
  importacao_id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  origem text not null check (origem in ('strong', 'hevy', 'shape')),
  nome_arquivo text check (char_length(nome_arquivo) between 1 and 120),
  importada_em timestamptz not null default now(),
  unique (usuario_id, importacao_id)
);

-- ---------- plano guardado: uma cópia do rascunho do editor ----------
create table public.tb_plano_guardado (
  plano_guardado_id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 80),
  pasta text check (char_length(pasta) between 1 and 40),
  conteudo jsonb not null check (jsonb_typeof(conteudo) = 'object' and char_length(conteudo::text) <= 100000),
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (usuario_id, plano_guardado_id)
);
alter table public.tb_plano
  add column plano_guardado_id uuid,
  add constraint tb_plano_guardado_fkey foreign key (usuario_id, plano_guardado_id)
    references public.tb_plano_guardado (usuario_id, plano_guardado_id) on delete set null (plano_guardado_id);
create index ix_plano_guardado on public.tb_plano (usuario_id, plano_guardado_id);

-- ---------- exercício ----------
alter table public.tb_exercicio
  add column tipo_registro_id text references public.tb_tipo_registro (tipo_registro_id),
  add column catalogo_id text check (char_length(catalogo_id) between 1 and 60),
  add column progressao_desligada boolean,
  add column importacao_id uuid,
  add constraint tb_exercicio_importacao_fkey foreign key (usuario_id, importacao_id)
    references public.tb_importacao (usuario_id, importacao_id) on delete set null (importacao_id);
create index ix_exercicio_registro on public.tb_exercicio (tipo_registro_id);
create index ix_exercicio_importacao on public.tb_exercicio (usuario_id, importacao_id);

-- ---------- rotina ----------
-- A ordem continua única, mas só é conferida no fim do envio: trocar o 1 com o 2 deixa de ser recusado.
alter table public.tb_treino
  drop constraint tb_treino_plano_id_ordem_key,
  add constraint tb_treino_plano_id_ordem_key unique (plano_id, ordem) deferrable initially deferred;
alter table public.tb_treino_exercicio
  drop constraint tb_treino_exercicio_treino_id_ordem_key,
  add constraint tb_treino_exercicio_treino_id_ordem_key unique (treino_id, ordem) deferrable initially deferred,
  add column grupo_superserie smallint check (grupo_superserie between 1 and 20),
  add column observacao text check (char_length(observacao) <= 300);

-- Alvo por série. Sem linha aqui, vale o alvo único de tb_treino_exercicio.
create table public.tb_treino_serie (
  treino_serie_id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid(),
  treino_exercicio_id uuid not null,
  ordem smallint not null check (ordem between 1 and 50),
  tipo_serie_id text not null default 'trabalho' references public.tb_tipo_serie (tipo_serie_id),
  carga_kg numeric(6,2) check (carga_kg between 0 and 1000),
  repeticoes_min smallint check (repeticoes_min between 1 and 1000),
  repeticoes_max smallint check (repeticoes_max between 1 and 1000),
  rir_alvo smallint check (rir_alvo between 0 and 10),
  tempo_segundos integer check (tempo_segundos between 1 and 86400),
  distancia_m numeric(7,1) check (distancia_m > 0 and distancia_m <= 500000),
  constraint tb_treino_serie_treino_exercicio_id_ordem_key unique (treino_exercicio_id, ordem) deferrable initially deferred,
  constraint tb_treino_serie_faixa_check check (repeticoes_max >= repeticoes_min),
  foreign key (usuario_id, treino_exercicio_id) references public.tb_treino_exercicio (usuario_id, treino_exercicio_id) on delete cascade
);
create index ix_treinoserie_exercicio on public.tb_treino_serie (usuario_id, treino_exercicio_id);
create index ix_treinoserie_tipo on public.tb_treino_serie (tipo_serie_id);

-- ---------- treino feito ----------
-- Sem rotina o treino precisa de nome. Mais de um treino por dia passa a caber, inclusive da mesma rotina.
alter table public.tb_sessao
  alter column treino_id drop not null,
  drop constraint tb_sessao_usuario_id_treino_id_data_sessao_key,
  add column nome text check (char_length(nome) between 1 and 60),
  add column pausa_segundos integer check (pausa_segundos between 0 and 86400),
  add column pausada_em timestamptz,
  add column eh_deload boolean,
  add column prontidao_aplicada boolean,
  add column importacao_id uuid,
  add constraint tb_sessao_rotina_ou_nome_check check (treino_id is not null or nome is not null),
  add constraint tb_sessao_pausa_check check (concluida_em is null or pausada_em is null),
  add constraint tb_sessao_importacao_fkey foreign key (usuario_id, importacao_id)
    references public.tb_importacao (usuario_id, importacao_id) on delete cascade;
create index ix_sessao_treino on public.tb_sessao (usuario_id, treino_id, data_sessao);
create index ix_sessao_importacao on public.tb_sessao (usuario_id, importacao_id);

alter table public.tb_sessao_exercicio
  drop constraint tb_sessao_exercicio_sessao_id_ordem_key,
  add constraint tb_sessao_exercicio_sessao_id_ordem_key unique (sessao_id, ordem) deferrable initially deferred,
  add column grupo_superserie smallint check (grupo_superserie between 1 and 20),
  add column observacao text check (char_length(observacao) <= 300);

alter table public.tb_serie
  drop constraint tb_serie_sessao_exercicio_id_ordem_key,
  add constraint tb_serie_sessao_exercicio_id_ordem_key unique (sessao_exercicio_id, ordem) deferrable initially deferred,
  drop constraint tb_serie_ordem_check,
  add constraint tb_serie_ordem_check check (ordem between 1 and 50),
  drop constraint tb_serie_repeticoes_check,
  add constraint tb_serie_repeticoes_check check (repeticoes between 0 and 1000),
  add column tempo_segundos integer check (tempo_segundos between 1 and 86400),
  add column distancia_m numeric(7,1) check (distancia_m > 0 and distancia_m <= 500000),
  drop constraint tb_serie_check,
  add constraint tb_serie_check check (concluida_em is null or repeticoes is not null or tempo_segundos is not null or distancia_m is not null);

-- O treino sem rotina também aparece na visão. As colunas antigas ficam iguais e na mesma ordem.
create or replace view public.vw_serie_detalhe with (security_invoker = true) as
  select s.usuario_id, se.data_sessao, coalesce(t.nome, se.nome) as treino, e.exercicio_id, e.nome as exercicio, r.ordem, r.tipo_serie_id, r.carga_kg, r.repeticoes, r.rir, r.concluida_em,
    round(r.carga_kg * (1::numeric + r.repeticoes::numeric / 30.0), 1) as forca_estimada_kg, r.carga_kg * r.repeticoes::numeric as volume_kg, r.tempo_segundos, r.distancia_m
  from public.tb_serie r
    join public.tb_sessao_exercicio s on s.sessao_exercicio_id = r.sessao_exercicio_id
    join public.tb_sessao se on se.sessao_id = s.sessao_id
    left join public.tb_treino t on t.treino_id = se.treino_id
    join public.tb_exercicio e on e.exercicio_id = s.exercicio_id
  where r.concluida_em is not null;

-- ---------- ciclo de semanas que termina em deload ----------
create table public.tb_ciclo (
  ciclo_id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data_inicio date not null check (extract(isodow from data_inicio) = 1),
  semanas smallint not null check (semanas between 2 and 12),
  rir_inicial smallint not null check (rir_inicial between 0 and 5),
  rir_final smallint not null check (rir_final between 0 and 5),
  semanas_adiadas smallint not null default 0 check (semanas_adiadas between 0 and 4),
  deload_pulado boolean not null default false,
  data_fim date,
  criado_em timestamptz not null default now(),
  check (data_fim is null or data_fim >= data_inicio)
);
create unique index uq_ciclo_aberto on public.tb_ciclo (usuario_id) where data_fim is null;
create index ix_ciclo_usuario on public.tb_ciclo (usuario_id, data_inicio);

-- ---------- medidas ----------
alter table public.tb_medicao
  add column importacao_id uuid,
  add constraint tb_medicao_importacao_fkey foreign key (usuario_id, importacao_id)
    references public.tb_importacao (usuario_id, importacao_id) on delete cascade;
create index ix_medicao_importacao on public.tb_medicao (usuario_id, importacao_id);

-- ---------- preferências: uma linha por conta, tudo com padrão ----------
create table public.tb_preferencia_treino (
  usuario_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  unidade text not null default 'kg' check (unidade in ('kg', 'lb')),
  barra_kg numeric(5,2) not null default 20 check (barra_kg between 0 and 100),
  smith_kg numeric(5,2) not null default 0 check (smith_kg between 0 and 100),
  maquina_anilha_kg numeric(5,2) not null default 0 check (maquina_anilha_kg between 0 and 100),
  anilhas_kg numeric(5,2)[] not null default '{25,20,15,10,5,2.5,1.25}'
    check (cardinality(anilhas_kg) between 1 and 12 and array_position(anilhas_kg, null) is null and 0 < all (anilhas_kg) and 100 >= all (anilhas_kg)),
  anilhas_lb numeric(5,2)[] not null default '{45,35,25,10,5,2.5}'
    check (cardinality(anilhas_lb) between 1 and 12 and array_position(anilhas_lb, null) is null and 0 < all (anilhas_lb) and 220 >= all (anilhas_lb)),
  aquecimento jsonb not null default '[{"pct":50,"reps":8},{"pct":70,"reps":4},{"pct":85,"reps":2}]'
    check (case when jsonb_typeof(aquecimento) = 'array' then jsonb_array_length(aquecimento) <= 6
      and jsonb_array_length(aquecimento) = jsonb_array_length(jsonb_path_query_array(aquecimento,
        '$[*] ? (@.type() == "object" && @.pct >= 0 && @.pct <= 95 && @.reps >= 1 && @.reps <= 30)')) else false end),
  descanso_padrao_segundos smallint not null default 90 check (descanso_padrao_segundos between 15 and 600),
  som boolean not null default true,
  vibracao boolean not null default true,
  tela_acesa boolean not null default true,
  ultima_vez text not null default 'qualquer' check (ultima_vez in ('rotina', 'qualquer')),
  atualizado_em timestamptz not null default now()
);

create table public.tb_preferencia_programa (
  usuario_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  objetivo text check (objetivo in ('hipertrofia', 'forca', 'resistencia', 'saude')),
  nivel text check (nivel in ('iniciante', 'intermediario', 'avancado')),
  dias_semana smallint check (dias_semana between 1 and 7),
  minutos_treino smallint check (minutos_treino between 15 and 180),
  equipamentos text[] not null default '{}' check (cardinality(equipamentos) <= 40 and char_length(array_to_string(equipamentos, ',', '')) <= 1000),
  musculos_foco text[] not null default '{}' check (cardinality(musculos_foco) <= 20 and char_length(array_to_string(musculos_foco, ',', '')) <= 500),
  variedade text not null default 'manter' check (variedade in ('manter', 'por_ciclo', 'toda_semana')),
  exercicios_recusados text[] not null default '{}' check (cardinality(exercicios_recusados) <= 500 and char_length(array_to_string(exercicios_recusados, ',', '')) <= 31000),
  atualizado_em timestamptz not null default now()
);

create trigger tg_plano_guardado_atualizado before update on public.tb_plano_guardado for each row execute function privado.fn_toca_atualizado_em();
create trigger tg_pref_treino_atualizado before update on public.tb_preferencia_treino for each row execute function privado.fn_toca_atualizado_em();
create trigger tg_pref_programa_atualizado before update on public.tb_preferencia_programa for each row execute function privado.fn_toca_atualizado_em();

-- ---------- acesso: domínio só leitura; o resto, cada pessoa só o que é dela; visitante, nada ----------
alter table public.tb_tipo_registro enable row level security;
create policy dominio_leitura on public.tb_tipo_registro for select to authenticated using (true);
revoke all on table public.tb_tipo_registro from public, anon, authenticated;
grant select on table public.tb_tipo_registro to authenticated;

do $$
declare t text;
begin
  foreach t in array array['tb_importacao', 'tb_plano_guardado', 'tb_treino_serie', 'tb_ciclo', 'tb_preferencia_treino', 'tb_preferencia_programa'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy dono on public.%I for all to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()))', t);
    execute format('revoke all on table public.%I from public, anon, authenticated', t);
    execute format('grant select, insert, update, delete on table public.%I to authenticated', t);
  end loop;
end $$;
