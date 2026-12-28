-- Réplica do resto do esquema como ele está no banco real (migrações 001 a 003, que não estão no repositório),
-- só para rodar as migrações 007 a 010 fora dele. Roda depois de replica_local.sql, replica_dieta.sql e da 006.
-- Tirada do catálogo do banco real em 28/12/2026; banco/testes/impressao.sql dá a mesma impressão digital nos dois.

-- ---------- domínios ----------
create table public.tb_grupo_muscular (grupo_muscular_id text primary key, nome text not null unique, series_min_semana smallint not null check (series_min_semana >= 0),
  series_max_semana smallint not null, ordem smallint not null unique, check (series_max_semana >= series_min_semana));
create table public.tb_tipo_equipamento (tipo_equipamento_id text primary key, nome text not null unique, carga_por_lado boolean not null, incremento_kg numeric(4,2) not null check (incremento_kg >= 0));
create table public.tb_tipo_serie (tipo_serie_id text primary key, nome text not null unique, conta_volume boolean not null);
create table public.tb_tipo_cardio (tipo_cardio_id text primary key, nome text not null unique, baixo_impacto boolean not null);
create table public.tb_indicador (indicador_id text primary key, nome text not null, unidade text not null, casas_decimais smallint not null check (casas_decimais between 0 and 2),
  valor_minimo numeric not null, valor_maximo numeric not null, eh_registravel boolean not null, ordem smallint not null unique, check (valor_maximo > valor_minimo));
create table public.tb_tipo_fase (tipo_fase_id text primary key, nome text not null unique, sinal_peso smallint not null check (sinal_peso in (-1, 0, 1)));
create table public.tb_origem_meta (origem_meta_id text primary key, nome text not null unique);
create table public.tb_dimensao_bem_estar (dimensao_bem_estar_id text primary key, nome text not null unique, ordem smallint not null unique);
create table public.tb_regiao_corporal (regiao_corporal_id text primary key, nome text not null unique);
create table public.tb_momento_dor (momento_dor_id text primary key, nome text not null unique);
create table public.tb_categoria_orientacao (categoria_orientacao_id text primary key, nome text not null unique);
create table public.tb_sexo_biologico (sexo_biologico_id text primary key, nome text not null unique, constante_tmb smallint not null);
create table public.tb_regra_treinador (regra_treinador_id text primary key, nome text not null unique, descricao text not null);

insert into public.tb_grupo_muscular (grupo_muscular_id, nome, series_min_semana, series_max_semana, ordem) values
  ('peito', 'Peito', 10, 22, 1),
  ('costas', 'Costas', 10, 26, 2),
  ('ombros', 'Ombros', 8, 28, 3),
  ('biceps', 'Bíceps', 6, 24, 4),
  ('triceps', 'Tríceps', 6, 24, 5),
  ('quadriceps', 'Quadríceps', 8, 20, 6),
  ('posterior', 'Posterior de coxa', 6, 22, 7),
  ('gluteos', 'Glúteos', 4, 16, 8),
  ('panturrilhas', 'Panturrilhas', 4, 12, 9),
  ('abdomen', 'Abdômen', 4, 12, 10);
insert into public.tb_tipo_equipamento (tipo_equipamento_id, nome, carga_por_lado, incremento_kg) values
  ('halter', 'Halteres', true, 2),
  ('barra', 'Barra livre', false, 2.5),
  ('smith', 'Smith', false, 2.5),
  ('maquina', 'Máquina de placas', false, 5),
  ('maquina_anilha', 'Máquina com anilhas', false, 5),
  ('polia', 'Polia', false, 2.5),
  ('peso_corporal', 'Peso do corpo', false, 0);
insert into public.tb_tipo_serie (tipo_serie_id, nome, conta_volume) values
  ('trabalho', 'Trabalho', true),
  ('aquecimento', 'Aquecimento', false);
insert into public.tb_tipo_cardio (tipo_cardio_id, nome, baixo_impacto) values
  ('bike', 'Bike ergométrica', true),
  ('caminhada', 'Caminhada no plano', true),
  ('eliptico', 'Elíptico', true),
  ('natacao', 'Natação', true),
  ('escada', 'Escada', false),
  ('corrida', 'Corrida', false);
insert into public.tb_indicador (indicador_id, nome, unidade, casas_decimais, valor_minimo, valor_maximo, eh_registravel, ordem) values
  ('peso_kg', 'Peso', 'kg', 1, 30, 300, true, 1),
  ('passos', 'Passos', 'passos', 0, 0, 100000, true, 2),
  ('sono_h', 'Sono', 'h', 1, 0, 24, true, 3),
  ('agua_l', 'Água', 'L', 1, 0, 15, true, 4),
  ('cintura_cm', 'Cintura', 'cm', 1, 30, 250, true, 5),
  ('pescoco_cm', 'Pescoço', 'cm', 1, 20, 80, true, 6),
  ('peito_cm', 'Peito', 'cm', 1, 30, 250, true, 7),
  ('braco_cm', 'Braço', 'cm', 1, 10, 100, true, 8),
  ('coxa_cm', 'Coxa', 'cm', 1, 20, 150, true, 9),
  ('quadril_cm', 'Quadril', 'cm', 1, 30, 250, true, 10),
  ('kcal', 'Calorias', 'kcal', 0, 800, 8000, false, 11),
  ('proteina_g', 'Proteína', 'g', 0, 0, 500, false, 12),
  ('cardio_min_semana', 'Cardio por semana', 'min', 0, 0, 2000, false, 13),
  ('treinos_semana', 'Treinos por semana', 'treinos', 0, 0, 14, false, 14);
insert into public.tb_tipo_fase (tipo_fase_id, nome, sinal_peso) values
  ('cutting', 'Cutting', -1),
  ('manutencao', 'Manutenção', 0),
  ('bulking', 'Ganho de massa', 1);
insert into public.tb_origem_meta (origem_meta_id, nome) values
  ('inicial', 'Plano inicial'),
  ('usuario', 'Você'),
  ('treinador', 'Treinador'),
  ('algoritmo', 'Algoritmo');
insert into public.tb_dimensao_bem_estar (dimensao_bem_estar_id, nome, ordem) values
  ('energia', 'Energia', 1),
  ('fome', 'Controle da fome', 2),
  ('sono', 'Qualidade do sono', 3),
  ('motivacao', 'Motivação', 4);
insert into public.tb_regiao_corporal (regiao_corporal_id, nome) values
  ('tendao_aquiles_esquerdo', 'Tendão de Aquiles esquerdo'),
  ('tendao_aquiles_direito', 'Tendão de Aquiles direito'),
  ('ombro_direito', 'Ombro direito'),
  ('ombro_esquerdo', 'Ombro esquerdo'),
  ('joelho_direito', 'Joelho direito'),
  ('joelho_esquerdo', 'Joelho esquerdo'),
  ('lombar', 'Lombar'),
  ('cotovelo_direito', 'Cotovelo direito'),
  ('cotovelo_esquerdo', 'Cotovelo esquerdo');
insert into public.tb_momento_dor (momento_dor_id, nome) values
  ('pos_treino', 'Depois do treino'),
  ('dia_a_dia', 'No dia a dia');
insert into public.tb_categoria_orientacao (categoria_orientacao_id, nome) values
  ('regra_treino', 'Regras de treino'),
  ('cuidado', 'Cuidados'),
  ('dieta', 'Dieta');
insert into public.tb_sexo_biologico (sexo_biologico_id, nome, constante_tmb) values
  ('masculino', 'Masculino', 5),
  ('feminino', 'Feminino', -161);
insert into public.tb_regra_treinador (regra_treinador_id, nome, descricao) values
  ('progressao_carga', 'Progressão de carga', 'Dupla progressão: bateu o topo da faixa em todas as séries, sobe a carga.'),
  ('plato', 'Platô', 'Sem ganho de força estimada nas últimas 4 sessões do exercício.'),
  ('queda_forca', 'Queda de força', 'Força estimada caiu mais de 5% em 3 ou mais exercícios.'),
  ('volume_baixo', 'Volume baixo', 'Séries semanais de um grupo muscular abaixo da faixa.'),
  ('volume_alto', 'Volume alto', 'Séries semanais de um grupo muscular acima da faixa.'),
  ('ritmo_rapido', 'Peso caindo rápido demais', 'Ritmo semanal acima do teto da fase.'),
  ('ritmo_lento', 'Peso parado', 'Ritmo semanal abaixo do piso da fase.'),
  ('ajuste_calorias', 'Ajuste de calorias', 'Meta recalculada pelo gasto estimado a partir do peso e da dieta.'),
  ('proteina_baixa', 'Proteína baixa', 'Média de 7 dias abaixo de 85% da meta.'),
  ('pesagens_insuficientes', 'Poucas pesagens', 'Menos de 4 pesagens nos últimos 7 dias.'),
  ('dor_alta', 'Dor elevada', 'Nota de dor 5 ou mais em região monitorada.'),
  ('deload', 'Semana de deload', 'Seis semanas seguidas de treino ou sinais de fadiga acumulada.'),
  ('sono_baixo', 'Sono curto', 'Média de 7 dias abaixo de 6,5 horas.'),
  ('aderencia_treino', 'Treinos faltando', 'Menos treinos do que a meta na semana passada.'),
  ('cardio_baixo', 'Cardio abaixo da meta', 'Menos de 60% dos minutos da meta na semana passada.'),
  ('recorde', 'Recorde pessoal', 'Nova melhor força estimada em um exercício.'),
  ('fechar_semana', 'Fechar a semana', 'O que falta de treino e cardio até domingo; se não cabe tudo, prioriza o treino mais atrasado.'),
  ('fadiga_dieta', 'Déficit pesando', 'Energia ou controle da fome em 2 ou menos por dois check-ins seguidos, com o peso caindo: sobe 150 kcal.'),
  ('pausa_dieta', 'Pausa na dieta', 'A cada 12 semanas de déficit, uma a duas semanas na manutenção.'),
  ('medidas_atrasadas', 'Medidas em atraso', 'Mais de 14 dias sem medir cintura e pescoço.'),
  ('massa_magra', 'Massa magra caindo', 'Mais de 35% do peso perdido saiu de massa magra pela estimativa de fita.'),
  ('cintura_meta', 'Cintura na faixa', 'Cintura igual ou abaixo de metade da altura.'),
  ('marco_peso', 'Marco de peso', 'A média de 7 dias cruzou um marco de 5 kg ou a meta da fase.');

-- ---------- dados de cada pessoa ----------
alter table public.tb_perfil add constraint tb_perfil_usuario_id_fkey foreign key (usuario_id) references auth.users (id) on delete cascade,
  add constraint tb_perfil_nome_exibicao_check check (char_length(nome_exibicao) <= 60),
  add column altura_cm numeric(4,1) check (altura_cm between 100 and 250), add column data_nascimento date check (data_nascimento > '1900-01-01'),
  add column sexo_biologico_id text references public.tb_sexo_biologico, add column criado_em timestamptz not null default now(), add column atualizado_em timestamptz not null default now();
create table public.tb_fase (fase_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  tipo_fase_id text not null references public.tb_tipo_fase, data_inicio date not null, data_fim date, peso_inicial_kg numeric(5,2) not null check (peso_inicial_kg between 30 and 300),
  peso_meta_kg numeric(5,2) not null check (peso_meta_kg between 30 and 300), ritmo_min_pct_semana numeric(3,2) not null check (ritmo_min_pct_semana >= 0), ritmo_max_pct_semana numeric(3,2) not null,
  criado_em timestamptz not null default now(), check (data_fim is null or data_fim >= data_inicio), check (ritmo_max_pct_semana >= ritmo_min_pct_semana));
create table public.tb_meta (meta_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  indicador_id text not null references public.tb_indicador, valor numeric(9,2) not null, vigente_desde date not null, origem_meta_id text not null references public.tb_origem_meta,
  motivo text check (char_length(motivo) <= 400), criado_em timestamptz not null default now(), unique (usuario_id, indicador_id, vigente_desde));
create table public.tb_medicao (medicao_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  indicador_id text not null references public.tb_indicador, data_medicao date not null, valor numeric(9,2) not null, registrada_em timestamptz not null default now(), unique (usuario_id, indicador_id, data_medicao));
create table public.tb_exercicio (exercicio_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 80), tipo_equipamento_id text not null references public.tb_tipo_equipamento, eh_composto boolean not null,
  dica_execucao text check (char_length(dica_execucao) <= 600), anotacao text check (char_length(anotacao) <= 300), ativo boolean not null default true, criado_em timestamptz not null default now(),
  unique (usuario_id, exercicio_id), unique (usuario_id, nome));
create table public.tb_exercicio_musculo (usuario_id uuid not null default auth.uid(), exercicio_id uuid not null, grupo_muscular_id text not null references public.tb_grupo_muscular,
  fator_volume numeric(2,1) not null check (fator_volume in (0.5, 1.0)), primary key (exercicio_id, grupo_muscular_id), foreign key (usuario_id, exercicio_id) references public.tb_exercicio (usuario_id, exercicio_id) on delete cascade);
create table public.tb_exercicio_substituto (usuario_id uuid not null default auth.uid(), exercicio_id uuid not null, substituto_exercicio_id uuid not null, primary key (exercicio_id, substituto_exercicio_id),
  foreign key (usuario_id, exercicio_id) references public.tb_exercicio (usuario_id, exercicio_id) on delete cascade,
  foreign key (usuario_id, substituto_exercicio_id) references public.tb_exercicio (usuario_id, exercicio_id) on delete cascade, check (exercicio_id <> substituto_exercicio_id));
create table public.tb_plano (plano_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  nome text not null check (char_length(nome) between 2 and 80), vigente_desde date not null, vigente_ate date, aquecimento text check (char_length(aquecimento) <= 400),
  orientacao_cardio text check (char_length(orientacao_cardio) <= 400), criado_em timestamptz not null default now(), unique (usuario_id, plano_id), check (vigente_ate is null or vigente_ate >= vigente_desde));
create table public.tb_plano_orientacao (plano_orientacao_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid(), plano_id uuid not null,
  categoria_orientacao_id text not null references public.tb_categoria_orientacao, ordem smallint not null, texto text not null check (char_length(texto) between 2 and 400),
  unique (plano_id, categoria_orientacao_id, ordem), foreign key (usuario_id, plano_id) references public.tb_plano (usuario_id, plano_id) on delete cascade);
create table public.tb_treino (treino_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid(), plano_id uuid not null, nome text not null check (char_length(nome) between 2 and 40),
  foco text check (char_length(foco) <= 120), ordem smallint not null check (ordem > 0), unique (plano_id, ordem), unique (plano_id, treino_id), unique (usuario_id, treino_id),
  foreign key (usuario_id, plano_id) references public.tb_plano (usuario_id, plano_id) on delete cascade);
create table public.tb_plano_dia (usuario_id uuid not null default auth.uid(), plano_id uuid not null, dia_semana smallint not null check (dia_semana between 0 and 6), treino_id uuid not null, primary key (plano_id, dia_semana),
  foreign key (plano_id, treino_id) references public.tb_treino (plano_id, treino_id) on delete cascade, foreign key (usuario_id, plano_id) references public.tb_plano (usuario_id, plano_id) on delete cascade);
create table public.tb_treino_exercicio (treino_exercicio_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid(), treino_id uuid not null, exercicio_id uuid not null,
  ordem smallint not null check (ordem > 0), series_alvo smallint not null check (series_alvo between 1 and 10), repeticoes_min smallint not null check (repeticoes_min between 1 and 50), repeticoes_max smallint not null,
  descanso_segundos smallint not null check (descanso_segundos between 15 and 600), rir_alvo smallint not null default 2 check (rir_alvo between 0 and 5), unique (treino_id, ordem), unique (usuario_id, treino_exercicio_id),
  foreign key (usuario_id, exercicio_id) references public.tb_exercicio (usuario_id, exercicio_id), foreign key (usuario_id, treino_id) references public.tb_treino (usuario_id, treino_id) on delete cascade, check (repeticoes_max >= repeticoes_min));
create table public.tb_sessao (sessao_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid(), treino_id uuid not null, data_sessao date not null, iniciada_em timestamptz, concluida_em timestamptz,
  esforco_percebido smallint check (esforco_percebido between 1 and 10), observacao text check (char_length(observacao) <= 600), criado_em timestamptz not null default now(), unique (usuario_id, sessao_id), unique (usuario_id, treino_id, data_sessao),
  foreign key (usuario_id, treino_id) references public.tb_treino (usuario_id, treino_id), check (concluida_em is null or iniciada_em is null or concluida_em >= iniciada_em));
create table public.tb_sessao_exercicio (sessao_exercicio_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid(), sessao_id uuid not null, exercicio_id uuid not null, treino_exercicio_id uuid,
  ordem smallint not null check (ordem > 0), unique (sessao_id, ordem), unique (usuario_id, sessao_exercicio_id), foreign key (usuario_id, exercicio_id) references public.tb_exercicio (usuario_id, exercicio_id),
  foreign key (usuario_id, sessao_id) references public.tb_sessao (usuario_id, sessao_id) on delete cascade,
  foreign key (usuario_id, treino_exercicio_id) references public.tb_treino_exercicio (usuario_id, treino_exercicio_id) on delete set null (treino_exercicio_id));
create table public.tb_serie (serie_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid(), sessao_exercicio_id uuid not null, ordem smallint not null check (ordem between 1 and 20),
  tipo_serie_id text not null default 'trabalho' references public.tb_tipo_serie, carga_kg numeric(6,2) check (carga_kg between 0 and 1000), repeticoes smallint check (repeticoes between 0 and 200),
  rir smallint check (rir between 0 and 10), concluida_em timestamptz, unique (sessao_exercicio_id, ordem),
  foreign key (usuario_id, sessao_exercicio_id) references public.tb_sessao_exercicio (usuario_id, sessao_exercicio_id) on delete cascade, check (concluida_em is null or repeticoes is not null));
create table public.tb_cardio (cardio_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade, data_cardio date not null,
  tipo_cardio_id text not null references public.tb_tipo_cardio, duracao_min smallint not null check (duracao_min between 1 and 600), observacao text check (char_length(observacao) <= 200), registrado_em timestamptz not null default now());
create table public.tb_checkin_semanal (checkin_semanal_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  data_inicio_semana date not null check (extract(isodow from data_inicio_semana) = 1), observacao text check (char_length(observacao) <= 600), registrado_em timestamptz not null default now(),
  unique (usuario_id, checkin_semanal_id), unique (usuario_id, data_inicio_semana));
create table public.tb_checkin_resposta (usuario_id uuid not null default auth.uid(), checkin_semanal_id uuid not null, dimensao_bem_estar_id text not null references public.tb_dimensao_bem_estar,
  nota smallint not null check (nota between 1 and 5), primary key (checkin_semanal_id, dimensao_bem_estar_id),
  foreign key (usuario_id, checkin_semanal_id) references public.tb_checkin_semanal (usuario_id, checkin_semanal_id) on delete cascade);
create table public.tb_regiao_monitorada (usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade, regiao_corporal_id text not null references public.tb_regiao_corporal,
  observacao text check (char_length(observacao) <= 200), ativo boolean not null default true, primary key (usuario_id, regiao_corporal_id));
create table public.tb_registro_dor (registro_dor_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid(), regiao_corporal_id text not null, momento_dor_id text not null references public.tb_momento_dor,
  data_registro date not null, intensidade smallint not null check (intensidade between 0 and 10), unique (usuario_id, regiao_corporal_id, momento_dor_id, data_registro),
  foreign key (usuario_id, regiao_corporal_id) references public.tb_regiao_monitorada (usuario_id, regiao_corporal_id) on delete cascade);
create table public.tb_recado (recado_id uuid primary key default gen_random_uuid(), usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  texto text not null check (char_length(texto) between 1 and 1000), criado_em timestamptz not null default now(), lido_em timestamptz);
create table public.tb_alerta_dispensado (usuario_id uuid not null default auth.uid() references auth.users (id) on delete cascade, regra_treinador_id text not null references public.tb_regra_treinador,
  chave_contexto text not null check (char_length(chave_contexto) between 1 and 80), dispensado_em timestamptz not null default now(), primary key (usuario_id, regra_treinador_id, chave_contexto));

-- ---------- índices ----------
create index ix_alerta_regra on public.tb_alerta_dispensado (regra_treinador_id);
create index ix_cardio_dia on public.tb_cardio (usuario_id, data_cardio);
create index ix_cardio_tipo on public.tb_cardio (tipo_cardio_id);
create index ix_dor_dia on public.tb_registro_dor (usuario_id, data_registro);
create index ix_dor_momento on public.tb_registro_dor (momento_dor_id);
create index ix_exercicio_equip on public.tb_exercicio (tipo_equipamento_id);
create index ix_exmusc_grupo on public.tb_exercicio_musculo (grupo_muscular_id);
create index ix_exmusc_usuario on public.tb_exercicio_musculo (usuario_id, exercicio_id);
create index ix_exsub_subst on public.tb_exercicio_substituto (usuario_id, substituto_exercicio_id);
create index ix_exsub_usuario on public.tb_exercicio_substituto (usuario_id, exercicio_id);
create index ix_fase_tipo on public.tb_fase (tipo_fase_id);
create index ix_medicao_dia on public.tb_medicao (usuario_id, data_medicao);
create index ix_medicao_indicador on public.tb_medicao (indicador_id);
create index ix_meta_indicador on public.tb_meta (indicador_id);
create index ix_meta_origem on public.tb_meta (origem_meta_id);
create index ix_meta_usuario on public.tb_meta (usuario_id, indicador_id, vigente_desde desc);
create index ix_orientacao_categoria on public.tb_plano_orientacao (categoria_orientacao_id);
create index ix_orientacao_plano on public.tb_plano_orientacao (usuario_id, plano_id);
create index ix_perfil_sexo on public.tb_perfil (sexo_biologico_id);
create index ix_planodia_plano on public.tb_plano_dia (usuario_id, plano_id);
create index ix_planodia_treino on public.tb_plano_dia (plano_id, treino_id);
create index ix_recado_usuario on public.tb_recado (usuario_id, criado_em desc);
create index ix_regiao_mon_regiao on public.tb_regiao_monitorada (regiao_corporal_id);
create index ix_resposta_checkin on public.tb_checkin_resposta (usuario_id, checkin_semanal_id);
create index ix_resposta_dimensao on public.tb_checkin_resposta (dimensao_bem_estar_id);
create index ix_serie_sessaoex on public.tb_serie (usuario_id, sessao_exercicio_id);
create index ix_serie_tipo on public.tb_serie (tipo_serie_id);
create index ix_sessao_dia on public.tb_sessao (usuario_id, data_sessao);
create index ix_sessaoex_exercicio on public.tb_sessao_exercicio (usuario_id, exercicio_id);
create index ix_sessaoex_prescricao on public.tb_sessao_exercicio (usuario_id, treino_exercicio_id);
create index ix_sessaoex_sessao on public.tb_sessao_exercicio (usuario_id, sessao_id);
create index ix_treino_plano on public.tb_treino (usuario_id, plano_id);
create index ix_treinoex_exercicio on public.tb_treino_exercicio (usuario_id, exercicio_id);
create index ix_treinoex_treino on public.tb_treino_exercicio (usuario_id, treino_id);
create unique index uq_fase_aberta on public.tb_fase (usuario_id) where data_fim is null;
create unique index uq_plano_vigente on public.tb_plano (usuario_id) where vigente_ate is null;

-- ---------- RLS e permissões, iguais em todas ----------
do $$ declare t text; begin
  foreach t in array array['tb_grupo_muscular', 'tb_tipo_equipamento', 'tb_tipo_serie', 'tb_tipo_cardio', 'tb_indicador', 'tb_tipo_fase', 'tb_origem_meta', 'tb_dimensao_bem_estar', 'tb_regiao_corporal',
    'tb_momento_dor', 'tb_categoria_orientacao', 'tb_sexo_biologico', 'tb_regra_treinador'] loop
    execute format('alter table public.%1$I enable row level security; create policy dominio_leitura on public.%1$I for select to authenticated using (true);
      revoke all on table public.%1$I from public, anon, authenticated; grant select on table public.%1$I to authenticated', t);
  end loop;
  foreach t in array array['tb_fase', 'tb_meta', 'tb_medicao', 'tb_exercicio', 'tb_exercicio_musculo', 'tb_exercicio_substituto', 'tb_plano', 'tb_plano_orientacao', 'tb_treino', 'tb_plano_dia', 'tb_treino_exercicio',
    'tb_sessao', 'tb_sessao_exercicio', 'tb_serie', 'tb_cardio', 'tb_checkin_semanal', 'tb_checkin_resposta', 'tb_regiao_monitorada', 'tb_registro_dor', 'tb_recado', 'tb_alerta_dispensado'] loop
    execute format('alter table public.%1$I enable row level security; create policy dono on public.%1$I for all to authenticated using (usuario_id = (select auth.uid())) with check (usuario_id = (select auth.uid()));
      revoke all on table public.%1$I from public, anon, authenticated; grant select, insert, update, delete on table public.%1$I to authenticated', t);
  end loop;
end $$;

-- ---------- gatilhos ----------
create function privado.fn_toca_atualizado_em() returns trigger language plpgsql set search_path to '' as $function$
begin new.atualizado_em := now(); return new; end $function$;
create function privado.fn_valida_indicador() returns trigger language plpgsql set search_path to '' as $function$
declare i public.tb_indicador%rowtype;
begin
  select * into i from public.tb_indicador where indicador_id = new.indicador_id;
  if tg_table_name = 'tb_medicao' and not i.eh_registravel then
    raise exception 'O indicador % é calculado e não aceita registro direto', new.indicador_id using errcode = '23514';
  end if;
  if new.valor < i.valor_minimo or new.valor > i.valor_maximo then
    raise exception 'Valor % fora da faixa de % (% a %)', new.valor, i.nome, i.valor_minimo, i.valor_maximo using errcode = '23514';
  end if;
  return new;
end $function$;
create trigger tg_medicao_valida before insert or update on public.tb_medicao for each row execute function privado.fn_valida_indicador();
create trigger tg_meta_valida before insert or update on public.tb_meta for each row execute function privado.fn_valida_indicador();
create trigger tg_perfil_atualizado before update on public.tb_perfil for each row execute function privado.fn_toca_atualizado_em();

-- ---------- visões ----------
-- como no Supabase: tabela e visão novas nascem abertas a todos os papéis, e cada migração fecha as suas
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
create view public.vw_medicao with (security_invoker = true) as
  select m.usuario_id, m.data_medicao, m.indicador_id, i.nome as indicador, m.valor, i.unidade from public.tb_medicao m join public.tb_indicador i on i.indicador_id = m.indicador_id;
create view public.vw_nutricao_dia with (security_invoker = true) as
  select usuario_id, data_refeicao, count(*) as refeicoes, sum(kcal) as kcal, sum(proteina_g) as proteina_g, sum(carboidrato_g) as carboidrato_g, sum(gordura_g) as gordura_g from public.tb_refeicao group by usuario_id, data_refeicao;
create view public.vw_serie_detalhe with (security_invoker = true) as
  select s.usuario_id, se.data_sessao, t.nome as treino, e.exercicio_id, e.nome as exercicio, r.ordem, r.tipo_serie_id, r.carga_kg, r.repeticoes, r.rir, r.concluida_em,
    round(r.carga_kg * (1::numeric + r.repeticoes::numeric / 30.0), 1) as forca_estimada_kg, r.carga_kg * r.repeticoes::numeric as volume_kg
  from public.tb_serie r join public.tb_sessao_exercicio s on s.sessao_exercicio_id = r.sessao_exercicio_id join public.tb_sessao se on se.sessao_id = s.sessao_id
    join public.tb_treino t on t.treino_id = se.treino_id join public.tb_exercicio e on e.exercicio_id = s.exercicio_id
  where r.concluida_em is not null;
create view public.vw_volume_semana_grupo with (security_invoker = true) as
  select d.usuario_id, date_trunc('week', d.data_sessao::timestamptz)::date as data_inicio_semana, g.grupo_muscular_id, g.nome as grupo, sum(m.fator_volume) as series_ponderadas, g.series_min_semana, g.series_max_semana
  from public.vw_serie_detalhe d join public.tb_tipo_serie ts on ts.tipo_serie_id = d.tipo_serie_id and ts.conta_volume join public.tb_exercicio_musculo m on m.exercicio_id = d.exercicio_id
    join public.tb_grupo_muscular g on g.grupo_muscular_id = m.grupo_muscular_id
  group by d.usuario_id, date_trunc('week', d.data_sessao::timestamptz), g.grupo_muscular_id, g.nome, g.series_min_semana, g.series_max_semana;
revoke all on public.vw_medicao, public.vw_nutricao_dia, public.vw_serie_detalhe, public.vw_volume_semana_grupo from public, anon;
