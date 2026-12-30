// Dados de domínio e plano padrão. Fonte única: o SQL dos domínios é gerado a partir daqui (ferramentas/gera_sql.js).
(function (g) {
  const DOMINIOS = {
    tb_grupo_muscular: [
      ['peito', 'Peito', 10, 22, 1], ['costas', 'Costas', 10, 26, 2], ['ombros', 'Ombros', 8, 28, 3], ['biceps', 'Bíceps', 6, 24, 4], ['triceps', 'Tríceps', 6, 24, 5],
      ['quadriceps', 'Quadríceps', 8, 20, 6], ['posterior', 'Posterior de coxa', 6, 22, 7], ['gluteos', 'Glúteos', 4, 16, 8], ['panturrilhas', 'Panturrilhas', 4, 12, 9], ['abdomen', 'Abdômen', 4, 12, 10]
    ].map(r => ({grupo_muscular_id: r[0], nome: r[1], series_min_semana: r[2], series_max_semana: r[3], ordem: r[4]})),
    tb_tipo_equipamento: [
      ['halter', 'Halteres', true, 2], ['barra', 'Barra livre', false, 2.5], ['smith', 'Smith', false, 2.5], ['maquina', 'Máquina de placas', false, 5],
      ['maquina_anilha', 'Máquina com anilhas', false, 5], ['polia', 'Polia', false, 2.5], ['peso_corporal', 'Peso do corpo', false, 0],
      ['kettlebell', 'Kettlebell', false, 4], ['elastico', 'Elástico', false, 0], ['anilha', 'Anilha', false, 2.5], ['suspensao', 'Fita de suspensão', false, 0], ['outro', 'Outro equipamento', false, 2.5]
    ].map(r => ({tipo_equipamento_id: r[0], nome: r[1], carga_por_lado: r[2], incremento_kg: r[3]})),
    tb_tipo_serie: [{tipo_serie_id: 'trabalho', nome: 'Trabalho', conta_volume: true}, {tipo_serie_id: 'aquecimento', nome: 'Aquecimento', conta_volume: false},
      {tipo_serie_id: 'falha', nome: 'Até a falha', conta_volume: true}, {tipo_serie_id: 'drop', nome: 'Drop', conta_volume: true}],
    // como cada exercício é medido: carga, repetições, tempo, distância
    tb_tipo_registro: [['carga_reps', 'Carga e repetições', 1, 1, 0, 0], ['corpo_reps', 'Peso do corpo', 0, 1, 0, 0], ['corpo_lastro', 'Peso do corpo com lastro', 1, 1, 0, 0], ['corpo_ajuda', 'Peso do corpo com ajuda', 1, 1, 0, 0],
      ['tempo', 'Tempo', 0, 0, 1, 0], ['tempo_carga', 'Tempo com carga', 1, 0, 1, 0], ['distancia_tempo', 'Distância e tempo', 0, 0, 1, 1], ['distancia_carga', 'Distância com carga', 1, 0, 0, 1]
    ].map((r, i) => ({tipo_registro_id: r[0], nome: r[1], usa_carga: !!r[2], usa_repeticoes: !!r[3], usa_tempo: !!r[4], usa_distancia: !!r[5], ordem: i + 1})),
    tb_tipo_aviso: [['treino_do_dia', 'Treino do dia'], ['pesar', 'Pesagem'], ['fechar_semana', 'Fechar a semana'], ['agua_manha', 'Água, de manhã'], ['agua_tarde', 'Água, à tarde'], ['dormir', 'Hora de dormir']].map((r, i) => ({tipo_aviso_id: r[0], nome: r[1], ordem: i + 1})),
    tb_tipo_cardio: [['bike', 'Bike ergométrica', true], ['caminhada', 'Caminhada no plano', true], ['eliptico', 'Elíptico', true], ['natacao', 'Natação', true], ['escada', 'Escada', false], ['corrida', 'Corrida', false],
      ['luta_em_pe', 'Boxe, muay thai ou outra luta em pé', false], ['luta_de_chao', 'Jiu-jítsu, judô ou outra luta de chão', false], ['futebol', 'Futebol', false], ['quadra', 'Vôlei, basquete ou tênis', false], ['outra', 'Outra atividade', true]]
      .map(r => ({tipo_cardio_id: r[0], nome: r[1], baixo_impacto: r[2]})),
    tb_indicador: [
      ['peso_kg', 'Peso', 'kg', 1, 30, 300, true, 1], ['passos', 'Passos', 'passos', 0, 0, 100000, true, 2], ['sono_h', 'Sono', 'h', 1, 0, 24, true, 3], ['agua_l', 'Água', 'L', 1, 0, 15, true, 4], ['cintura_cm', 'Cintura', 'cm', 1, 30, 250, true, 5], ['pescoco_cm', 'Pescoço', 'cm', 1, 20, 80, true, 6], ['peito_cm', 'Peito', 'cm', 1, 30, 250, true, 7], ['braco_cm', 'Braço', 'cm', 1, 10, 100, true, 8], ['coxa_cm', 'Coxa', 'cm', 1, 20, 150, true, 9], ['quadril_cm', 'Quadril', 'cm', 1, 30, 250, true, 10], ['kcal', 'Calorias', 'kcal', 0, 800, 8000, false, 11], ['proteina_g', 'Proteína', 'g', 0, 0, 500, false, 12], ['cardio_min_semana', 'Cardio por semana', 'min', 0, 0, 2000, false, 13], ['treinos_semana', 'Treinos por semana', 'treinos', 0, 0, 14, false, 14],
      ['ombros_cm', 'Ombros', 'cm', 1, 50, 250, true, 15], ['abdomen_cm', 'Abdômen', 'cm', 1, 30, 250, true, 16], ['braco_esquerdo_cm', 'Braço esquerdo', 'cm', 1, 10, 100, true, 17], ['braco_direito_cm', 'Braço direito', 'cm', 1, 10, 100, true, 18],
      ['antebraco_esquerdo_cm', 'Antebraço esquerdo', 'cm', 1, 10, 80, true, 19], ['antebraco_direito_cm', 'Antebraço direito', 'cm', 1, 10, 80, true, 20], ['coxa_esquerda_cm', 'Coxa esquerda', 'cm', 1, 20, 150, true, 21], ['coxa_direita_cm', 'Coxa direita', 'cm', 1, 20, 150, true, 22],
      ['panturrilha_esquerda_cm', 'Panturrilha esquerda', 'cm', 1, 10, 100, true, 23], ['panturrilha_direita_cm', 'Panturrilha direita', 'cm', 1, 10, 100, true, 24], ['gordura_pct', 'Gordura corporal', '%', 1, 2, 70, true, 25],
      ['deitou_min', 'Hora de deitar', 'min desde 12h', 0, 0, 2160, true, 26], ['acordou_min', 'Hora de acordar', 'min desde 12h', 0, 0, 2160, true, 27]
    ].map(r => ({indicador_id: r[0], nome: r[1], unidade: r[2], casas_decimais: r[3], valor_minimo: r[4], valor_maximo: r[5], eh_registravel: r[6], ordem: r[7]})),
    tb_tipo_fase: [{tipo_fase_id: 'cutting', nome: 'Cutting', sinal_peso: -1}, {tipo_fase_id: 'manutencao', nome: 'Manutenção', sinal_peso: 0}, {tipo_fase_id: 'bulking', nome: 'Ganho de massa', sinal_peso: 1}],
    tb_origem_meta: [['inicial', 'Plano inicial'], ['usuario', 'Você'], ['treinador', 'Treinador'], ['algoritmo', 'Algoritmo']].map(r => ({origem_meta_id: r[0], nome: r[1]})),
    tb_dimensao_bem_estar: [['energia', 'Energia', 1], ['fome', 'Controle da fome', 2], ['sono', 'Qualidade do sono', 3], ['motivacao', 'Motivação', 4]].map(r => ({dimensao_bem_estar_id: r[0], nome: r[1], ordem: r[2]})),
    tb_regiao_corporal: [['tendao_aquiles_esquerdo', 'Tendão de Aquiles esquerdo'], ['tendao_aquiles_direito', 'Tendão de Aquiles direito'], ['ombro_direito', 'Ombro direito'], ['ombro_esquerdo', 'Ombro esquerdo'],
      ['joelho_direito', 'Joelho direito'], ['joelho_esquerdo', 'Joelho esquerdo'], ['lombar', 'Lombar'], ['cotovelo_direito', 'Cotovelo direito'], ['cotovelo_esquerdo', 'Cotovelo esquerdo']].map(r => ({regiao_corporal_id: r[0], nome: r[1]})),
    tb_momento_dor: [{momento_dor_id: 'pos_treino', nome: 'Depois do treino'}, {momento_dor_id: 'dia_a_dia', nome: 'No dia a dia'}],
    tb_categoria_orientacao: [['regra_treino', 'Regras de treino'], ['cuidado', 'Cuidados'], ['dieta', 'Dieta']].map(r => ({categoria_orientacao_id: r[0], nome: r[1]})),
    tb_sexo_biologico: [{sexo_biologico_id: 'masculino', nome: 'Masculino', constante_tmb: 5}, {sexo_biologico_id: 'feminino', nome: 'Feminino', constante_tmb: -161}],
    tb_regra_treinador: [
      ['progressao_carga', 'Progressão de carga', 'Dupla progressão: bateu o topo da faixa em todas as séries, sobe a carga.'],
      ['plato', 'Platô', 'Sem melhora de verdade em 4 semanas, olhando 8 semanas do exercício.'],
      ['queda_forca', 'Queda de força', 'Força estimada caiu mais de 5% em 3 ou mais exercícios.'],
      ['volume_baixo', 'Volume baixo', 'Séries semanais de um grupo muscular abaixo da faixa.'],
      ['volume_alto', 'Volume alto', 'Séries semanais de um grupo muscular acima da faixa.'],
      ['ritmo_rapido', 'Peso caindo rápido demais', 'Ritmo semanal acima do teto da fase.'],
      ['ritmo_lento', 'Peso parado', 'Ritmo semanal abaixo do piso da fase.'],
      ['ajuste_calorias', 'Ajuste de calorias', 'Meta recalculada pelo gasto estimado a partir do peso e da dieta.'],
      ['proteina_baixa', 'Proteína baixa', 'Média de 7 dias abaixo de 85% da meta.'],
      ['pesagens_insuficientes', 'Poucas pesagens', 'Menos de 4 pesagens nos últimos 7 dias.'],
      ['dor_alta', 'Dor elevada', 'Nota de dor 5 ou mais em região monitorada.'],
      ['deload', 'Semana de deload', 'Seis semanas seguidas de treino ou sinais de fadiga acumulada.'],
      ['sono_baixo', 'Sono curto', 'Média de 7 dias abaixo de 6,5 horas.'],
      ['aderencia_treino', 'Treinos faltando', 'Menos treinos do que a meta na semana passada.'],
      ['cardio_baixo', 'Cardio abaixo da meta', 'Menos de 60% dos minutos da meta na semana passada.'],
      ['recorde', 'Recorde pessoal', 'Nova melhor força estimada em um exercício.'],
      ['fechar_semana', 'Fechar a semana', 'O que falta de treino e cardio até domingo; se não cabe tudo, prioriza o treino mais atrasado.'],
      ['fadiga_dieta', 'Déficit pesando', 'Energia ou controle da fome em 2 ou menos por dois check-ins seguidos, com o peso caindo: sobe 150 kcal.'],
      ['pausa_dieta', 'Pausa na dieta', 'A cada 12 semanas de déficit, uma a duas semanas na manutenção.'],
      ['medidas_atrasadas', 'Medidas em atraso', 'Mais de 14 dias sem medir cintura e pescoço.'],
      ['massa_magra', 'Massa magra caindo', 'Mais de 35% do peso perdido saiu de massa magra pela estimativa de fita.'],
      ['cintura_meta', 'Cintura na faixa', 'Cintura igual ou abaixo de metade da altura.'],
      ['marco_peso', 'Marco de peso', 'A média de 7 dias cruzou um marco de 5 kg ou a meta da fase.'],
      ['prontidao_baixa', 'Prontidão baixa', 'Num dia ruim, mantém a carga e aumenta a sobra só naquele treino, se você aceitar.'],
      ['retorno_treino', 'Volta ao treino', 'Depois de semanas sem um exercício, a carga de volta é menor, conforme o tempo parado.'],
      ['veredito_semana', 'Veredito da semana', 'Junta força, peso e adesão numa frase só. Sem dado suficiente, diz que não sabe.'],
      ['ciclo_treino', 'Ciclo de semanas', 'A sobra diminui a cada semana e o ciclo fecha numa semana de deload.'],
      ['troca_por_dor', 'Troca por dor', 'Troca o exercício por outro que poupa a região e volta ao original quando a dor baixa.'],
      ['variar_exercicio', 'Variar exercícios', 'Sugere trocar de exercício no ritmo que você escolheu, sem repetir os recusados.'],
      ['dia_forte', 'Dia forte de luta ou corrida', 'Luta, corrida ou esporte forte hoje ou ontem: com um toque, os exercícios de perna ficam na mesma carga, com mais sobra.'],
      ['pausa', 'Pausa', 'Doença, lesão, viagem ou férias: sem cobrança e sem lembrete, e a sequência de semanas continua.']
    ].map(r => ({regra_treinador_id: r[0], nome: r[1], descricao: r[2]}))
  };

  // nome, equipamento, composto, músculos [[grupo, fator]], dica
  const X = (n, eq, c, m, d) => ({nome: n, tipo_equipamento_id: eq, eh_composto: c, musculos: m, dica_execucao: d || null});
  const EXERCICIOS = [
    X('Supino inclinado com halteres', 'halter', true, [['peito', 1], ['ombros', .5], ['triceps', .5]], 'Banco a 30 graus. Cotovelos a uns 45 graus do tronco e descida controlada até a linha do peito. Se o ombro incomodar, gire para a pegada neutra.'),
    X('Supino reto na máquina', 'maquina', true, [['peito', 1], ['triceps', .5], ['ombros', .5]], 'Ajuste o banco para as pegas ficarem na linha do meio do peito. Não trave os cotovelos com tranco no fim.'),
    X('Desenvolvimento com halteres, pegada neutra', 'halter', true, [['ombros', 1], ['triceps', .5]], 'Sentado, com as costas apoiadas. A pegada neutra poupa os ombros. Pare antes de sentir pinçar.'),
    X('Elevação lateral', 'halter', false, [['ombros', 1]], 'Suba até a linha do ombro, cotovelo levemente dobrado, sem balançar o tronco.'),
    X('Tríceps corda', 'polia', false, [['triceps', 1]], 'Cotovelos colados ao tronco. Abra a corda no fim e segure um instante.'),
    X('Tríceps francês', 'halter', false, [['triceps', 1]], 'Cotovelos apontando para cima. Se o ombro reclamar na posição alta, troque pelo tríceps na polia com barra.'),
    X('Puxada frente', 'polia', true, [['costas', 1], ['biceps', .5]], 'Puxe a barra até a parte alta do peito, levando os cotovelos para baixo. Nunca atrás da nuca.'),
    X('Remada com apoio no peito', 'maquina', true, [['costas', 1], ['biceps', .5]], 'O peito apoiado tira a lombar da jogada. Puxe com os cotovelos e segure um instante atrás.'),
    X('Remada baixa com triângulo', 'polia', true, [['costas', 1], ['biceps', .5]], 'Tronco firme, sem embalo. Puxe até o abdômen e volte alongando as costas.'),
    X('Face pull', 'polia', false, [['ombros', 1], ['costas', .5]], 'Polia na altura do rosto, puxe abrindo os cotovelos. É o exercício que protege os ombros: não pule.'),
    X('Rosca direta', 'barra', false, [['biceps', 1]], 'Cotovelos fixos ao lado do corpo, sem jogar o tronco para trás.'),
    X('Rosca martelo', 'halter', false, [['biceps', 1]], 'Pegada neutra e subida controlada. Pode alternar os braços.'),
    X('Abdominal na máquina', 'maquina', false, [['abdomen', 1]], 'Enrole o tronco em vez de puxar com os braços. Solte o ar na contração.'),
    X('Leg press, pés altos na plataforma', 'maquina_anilha', true, [['quadriceps', 1], ['gluteos', .5], ['posterior', .5]], 'Pés altos e na largura dos ombros: isso diminui a dobra do tornozelo. Calcanhares sempre apoiados.'),
    X('Cadeira extensora', 'maquina', false, [['quadriceps', 1]], 'Suba, segure um segundo em cima e desça devagar. O tornozelo fica livre aqui.'),
    X('Mesa flexora', 'maquina', false, [['posterior', 1]], 'Quadril colado no banco. Não force a ponta do pé para baixo durante a puxada.'),
    X('Stiff', 'barra', true, [['posterior', 1], ['gluteos', .5]], 'Joelhos levemente dobrados, quadril para trás, coluna reta e o peso no meio do pé.'),
    X('Elevação pélvica', 'barra', true, [['gluteos', 1], ['posterior', .5]], 'Pés inteiros no chão e canela na vertical no topo. Suba contraindo o glúteo.'),
    X('Panturrilha sentado', 'maquina_anilha', false, [['panturrilhas', 1]], 'Carga leve e 3 segundos para descer. Vá só até onde não dói.'),
    // substitutos
    X('Supino inclinado na máquina', 'maquina', true, [['peito', 1], ['ombros', .5], ['triceps', .5]]), X('Supino inclinado no smith', 'smith', true, [['peito', 1], ['ombros', .5], ['triceps', .5]]),
    X('Supino reto com halteres', 'halter', true, [['peito', 1], ['triceps', .5], ['ombros', .5]]), X('Crucifixo na máquina', 'maquina', false, [['peito', 1]]),
    X('Desenvolvimento na máquina', 'maquina', true, [['ombros', 1], ['triceps', .5]]), X('Elevação lateral na polia', 'polia', false, [['ombros', 1]]), X('Elevação lateral na máquina', 'maquina', false, [['ombros', 1]]),
    X('Tríceps na polia com barra', 'polia', false, [['triceps', 1]]), X('Tríceps testa', 'barra', false, [['triceps', 1]]),
    X('Puxada com pegada neutra', 'polia', true, [['costas', 1], ['biceps', .5]]), X('Barra fixa assistida', 'maquina', true, [['costas', 1], ['biceps', .5]]),
    X('Remada na máquina', 'maquina', true, [['costas', 1], ['biceps', .5]]), X('Remada cavalinho com apoio', 'maquina_anilha', true, [['costas', 1], ['biceps', .5]]), X('Remada unilateral com halter', 'halter', true, [['costas', 1], ['biceps', .5]]),
    X('Crucifixo inverso na máquina', 'maquina', false, [['ombros', 1], ['costas', .5]]), X('Rosca na polia', 'polia', false, [['biceps', 1]]), X('Rosca Scott', 'maquina', false, [['biceps', 1]]), X('Rosca martelo na polia', 'polia', false, [['biceps', 1]]),
    X('Prancha', 'peso_corporal', false, [['abdomen', 1]], 'Conte segundos no lugar das repetições.'),
    X('Leg press horizontal', 'maquina', true, [['quadriceps', 1], ['gluteos', .5], ['posterior', .5]]), X('Cadeira flexora', 'maquina', false, [['posterior', 1]]),
    X('Extensão de lombar no banco romano', 'peso_corporal', true, [['posterior', 1], ['gluteos', .5]]), X('Elevação pélvica na máquina', 'maquina', true, [['gluteos', 1], ['posterior', .5]]), X('Cadeira abdutora', 'maquina', false, [['gluteos', 1]])
  ];
  const SUBSTITUTOS = {
    'Supino inclinado com halteres': ['Supino inclinado na máquina', 'Supino inclinado no smith'], 'Supino reto na máquina': ['Supino reto com halteres', 'Crucifixo na máquina'],
    'Desenvolvimento com halteres, pegada neutra': ['Desenvolvimento na máquina'], 'Elevação lateral': ['Elevação lateral na polia', 'Elevação lateral na máquina'],
    'Tríceps corda': ['Tríceps na polia com barra'], 'Tríceps francês': ['Tríceps na polia com barra', 'Tríceps testa'],
    'Puxada frente': ['Puxada com pegada neutra', 'Barra fixa assistida'], 'Remada com apoio no peito': ['Remada na máquina', 'Remada cavalinho com apoio'], 'Remada baixa com triângulo': ['Remada unilateral com halter'],
    'Face pull': ['Crucifixo inverso na máquina'], 'Rosca direta': ['Rosca na polia', 'Rosca Scott'], 'Rosca martelo': ['Rosca martelo na polia'], 'Abdominal na máquina': ['Prancha'],
    'Leg press, pés altos na plataforma': ['Leg press horizontal'], 'Mesa flexora': ['Cadeira flexora'], 'Stiff': ['Extensão de lombar no banco romano'], 'Elevação pélvica': ['Elevação pélvica na máquina', 'Cadeira abdutora']
  };
  // exercício, séries, reps mín, reps máx, descanso (s), RIR alvo
  const TREINOS = [
    {nome: 'Push', foco: 'Peito, ombro e tríceps', dias: [1, 4], ex: [['Supino inclinado com halteres', 4, 6, 10, 150, 2], ['Supino reto na máquina', 3, 8, 12, 150, 2], ['Desenvolvimento com halteres, pegada neutra', 3, 8, 12, 120, 2], ['Elevação lateral', 4, 12, 15, 75, 1], ['Tríceps corda', 3, 10, 15, 75, 1], ['Tríceps francês', 3, 10, 12, 75, 1]]},
    {nome: 'Pull', foco: 'Costas, bíceps e abdômen', dias: [2, 5], ex: [['Puxada frente', 4, 8, 12, 150, 2], ['Remada com apoio no peito', 4, 8, 12, 150, 2], ['Remada baixa com triângulo', 3, 10, 12, 120, 2], ['Face pull', 3, 12, 15, 75, 1], ['Rosca direta', 3, 8, 12, 90, 1], ['Rosca martelo', 3, 10, 12, 75, 1], ['Abdominal na máquina', 3, 12, 15, 60, 1]]},
    {nome: 'Pernas', foco: 'Quadríceps, posterior e glúteo', dias: [3, 6], ex: [['Leg press, pés altos na plataforma', 4, 8, 12, 180, 2], ['Cadeira extensora', 3, 12, 15, 90, 1], ['Mesa flexora', 4, 10, 12, 90, 1], ['Stiff', 3, 8, 12, 150, 2], ['Elevação pélvica', 3, 8, 12, 150, 2], ['Panturrilha sentado', 3, 12, 15, 75, 2]]}
  ];
  const PLANO = {
    nome: 'Push, Pull, Pernas', aquecimento: '5 minutos de cardio leve e as séries de aquecimento do primeiro exercício antes de começar a contar.',
    orientacao_cardio: '30 a 40 minutos de cardio em ritmo moderado, 3 a 5 vezes por semana, depois do treino ou em outro horário.',
    orientacoes: {
      regra_treino: ['Pare 1 a 2 repetições antes da falha e registre quantas sobraram.', 'Bateu o topo da faixa de repetições em todas as séries: o app sobe a carga na próxima vez.', 'No cutting, a meta é manter a força. O app avisa se ela cair.', 'Descanse o tempo do cronômetro: 2 a 3 minutos nos compostos, 1 a 1,5 nos isolados.'],
      cuidado: ['Dor aguda não é esforço: pare o exercício e registre a nota de dor ao concluir o treino.', 'Aparelho ocupado ou incômodo numa articulação: troque pelo substituto indicado no próprio exercício.', 'Com dor 5 ou mais numa região que você acompanha, o treinador ajusta o treino seguinte.'],
      dieta: ['Divida a proteína do dia em 3 a 5 refeições.', 'Monte o prato com metade de vegetais, um quarto de proteína magra e um quarto de carboidrato.', 'Beba água ao longo do dia até fechar a meta.', 'Uma refeição livre por semana cabe no plano, desde que entre no registro.']
    }
  };
  const PLANO_GERAL = PLANO;
  const PADRAO = {
    metas: {kcal: 2000, proteina_g: 120, passos: 8000, cardio_min_semana: 150, treinos_semana: 6, sono_h: 7.5, agua_l: 2.5},
    fase: {tipo_fase_id: 'cutting', ritmo_min_pct_semana: 0.5, ritmo_max_pct_semana: 1.0},
    regioes: []
  };
  // Padrões das preferências, iguais aos do banco (banco/migracoes/007 e 019): N.pref(tabela) junta com o que a pessoa mudou.
  const PREFERENCIAS = {
    tb_preferencia_treino: {unidade: 'kg', barra_kg: 20, smith_kg: 0, maquina_anilha_kg: 0, anilhas_kg: [25, 20, 15, 10, 5, 2.5, 1.25], anilhas_lb: [45, 35, 25, 10, 5, 2.5],
      aquecimento: [{pct: 50, reps: 8}, {pct: 70, reps: 4}, {pct: 85, reps: 2}], descanso_padrao_segundos: 90, som: true, vibracao: true, tela_acesa: true, ultima_vez: 'qualquer'},
    tb_preferencia_programa: {objetivo: null, nivel: null, dias_semana: null, minutos_treino: null, equipamentos: [], musculos_foco: [], variedade: 'manter', exercicios_recusados: []},
    tb_preferencia_tela: {objetivo: null, tom: 'parceiro', treino_foco: false, hoje_ordem: null, aparencia: null}
  };
  const PROTEINAS = [['Peito de frango grelhado', '100 g', 31], ['Patinho moído cozido', '100 g', 26], ['Tilápia grelhada', '100 g', 26], ['Atum em lata drenado', '1 lata', 26], ['Whey', '1 dose de 30 g', 24], ['Ovo inteiro', '1 unidade', 6]];
  // Modelos de plano para o editor. Exercício: [nome, séries, repetições mín., máx., descanso em segundos, sobra alvo].
  const MODELOS = [
    {id: 'ppl6', nome: 'Push, Pull e Pernas', dias: 6, descricao: 'Cada grupo duas vezes por semana. O plano padrão.', treinos: TREINOS},
    {id: 'supinf4', nome: 'Superior e Inferior', dias: 4, descricao: 'Dois treinos, cada um duas vezes por semana.', treinos: [
      {nome: 'Superior', foco: 'Peito, costas, ombro e braços', dias: [1, 4], ex: [['Supino inclinado com halteres', 4, 6, 10, 150, 2], ['Puxada frente', 4, 8, 12, 120, 2], ['Supino reto na máquina', 3, 8, 12, 120, 2], ['Remada com apoio no peito', 3, 8, 12, 120, 2], ['Elevação lateral', 3, 12, 15, 75, 1], ['Tríceps corda', 3, 10, 15, 75, 1], ['Rosca direta', 3, 10, 15, 75, 1]]},
      {nome: 'Inferior', foco: 'Pernas, glúteo e abdômen', dias: [2, 5], ex: [['Leg press, pés altos na plataforma', 4, 8, 12, 150, 2], ['Mesa flexora', 4, 10, 15, 90, 2], ['Cadeira extensora', 3, 12, 15, 90, 1], ['Elevação pélvica na máquina', 3, 8, 12, 120, 2], ['Panturrilha sentado', 3, 12, 15, 60, 1], ['Abdominal na máquina', 3, 10, 15, 60, 1]]}]},
    {id: 'corpo3', nome: 'Corpo todo', dias: 3, descricao: 'Um treino completo em três dias alternados.', treinos: [
      {nome: 'Corpo todo', foco: 'Todos os grupos', dias: [1, 3, 5], ex: [['Leg press, pés altos na plataforma', 3, 8, 12, 150, 2], ['Supino inclinado com halteres', 4, 6, 10, 150, 2], ['Puxada frente', 3, 8, 12, 120, 2], ['Mesa flexora', 3, 10, 15, 90, 2], ['Desenvolvimento na máquina', 2, 8, 12, 120, 2], ['Remada com apoio no peito', 3, 8, 12, 120, 2], ['Tríceps corda', 2, 10, 15, 75, 1], ['Rosca direta', 2, 10, 15, 75, 1], ['Panturrilha sentado', 2, 12, 15, 60, 1], ['Abdominal na máquina', 2, 10, 15, 60, 1]]}]},
    {id: 'abcde5', nome: 'Um grupo por dia', dias: 5, descricao: 'Peito, costas, pernas, ombros e braços, de segunda a sexta.', treinos: [
      {nome: 'Peito', foco: 'Peito', dias: [1], ex: [['Supino inclinado com halteres', 4, 6, 10, 150, 2], ['Supino reto na máquina', 4, 8, 12, 120, 2], ['Supino inclinado na máquina', 3, 8, 12, 120, 2], ['Crucifixo na máquina', 3, 12, 15, 75, 1]]},
      {nome: 'Costas', foco: 'Costas', dias: [2], ex: [['Puxada frente', 4, 8, 12, 120, 2], ['Remada com apoio no peito', 4, 8, 12, 120, 2], ['Puxada com pegada neutra', 3, 10, 12, 120, 2], ['Remada baixa com triângulo', 3, 10, 12, 120, 2], ['Face pull', 3, 12, 15, 60, 1]]},
      {nome: 'Pernas', foco: 'Quadríceps, posterior e glúteo', dias: [3], ex: [['Leg press, pés altos na plataforma', 4, 8, 12, 150, 2], ['Cadeira extensora', 4, 12, 15, 90, 1], ['Mesa flexora', 4, 10, 15, 90, 2], ['Elevação pélvica na máquina', 3, 8, 12, 120, 2], ['Cadeira abdutora', 3, 12, 20, 60, 1], ['Panturrilha sentado', 4, 12, 15, 60, 1]]},
      {nome: 'Ombros', foco: 'Ombros e abdômen', dias: [4], ex: [['Desenvolvimento com halteres, pegada neutra', 4, 8, 12, 120, 2], ['Elevação lateral', 4, 12, 15, 75, 1], ['Elevação lateral na polia', 3, 12, 15, 60, 1], ['Crucifixo inverso na máquina', 3, 12, 15, 60, 1], ['Abdominal na máquina', 4, 10, 15, 60, 1]]},
      {nome: 'Braços', foco: 'Bíceps e tríceps', dias: [5], ex: [['Rosca direta', 4, 8, 12, 90, 2], ['Tríceps corda', 4, 10, 15, 75, 1], ['Rosca martelo', 3, 10, 12, 75, 1], ['Tríceps francês', 3, 10, 15, 75, 1], ['Rosca Scott', 3, 10, 15, 75, 1], ['Tríceps na polia com barra', 3, 10, 15, 75, 1]]}]}
  ];
  g.SEMENTE = {DOMINIOS, EXERCICIOS, SUBSTITUTOS, TREINOS, PLANO, PLANO_GERAL, PADRAO, PREFERENCIAS, PROTEINAS, MODELOS};
})(typeof window !== 'undefined' ? window : globalThis);
