// Gerador (GE): monta o programa pelas respostas da pessoa, troca o que pega numa região com dor, varia os acessórios e guarda o que não é para sugerir.
// Tudo é regra fixa sobre o catálogo. GE.tela() toma a aba Plano (E.ui.ge) e GE.secoes() entra nela; o programa montado abre no editor antes de valer.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, CAT = g.CAT, PL = g.PL, U = N.U, {esc, addDias, segundaDe, diasEntre, hoje, fmtData, soma} = U;
  const app = () => g.__app, ui = () => app().E.ui, uniq = xs => Array.from(new Set(xs)), lista = xs => xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : xs[0] || '';
  const temPref = () => N.tem('tb_preferencia_programa'), pref = () => N.pref('tb_preferencia_programa');
  const gravaPref = o => N.grava('tb_preferencia_programa', Object.assign({}, N.linhas('tb_preferencia_programa')[0] || {}, o));
  const nomeEx = id => (N.por('tb_exercicio', id) || {}).nome || 'Exercício';

  // ---------- o que cada região sente ----------
  // f e i: famílias e exercícios que carregam a região. F e I: os que só saem com dor forte (7 ou mais), quando nem carga menor serve. nao: poupa sempre.
  // POUPA é o que entra no lugar, por músculo principal, na ordem de preferência; o que ainda carrega um pouco só vale abaixo de 7.
  const PEGA = {
    tendao: {f: ['panturrilha', 'potencia', 'cardio', 'treno', 'agachamento', 'hack', 'leg-press', 'afundo', 'bulgaro', 'subida-banco', 'agachamento-aberto', 'caminhada-carga'], i: /salto|explosiva|pular-corda|burpee|escalador|do-urso|passo-lateral/, F: ['terra', 'balanco'], I: /^$/, nao: /^elevacao-da-ponta-dos-pes$/},
    ombro: {f: ['desenvolvimento', 'supino-reto', 'supino-inclinado', 'supino-declinado', 'flexao', 'paralelas', 'elevacao-lateral', 'elevacao-frontal', 'remada-alta', 'pullover', 'crucifixo', 'crossover', 'triceps-composto', 'triceps-frances', 'barra-fixa', 'potencia', 'puxada', 'balanco'],
      i: /acima-da-cabeca|renegada|^pendurar|^pes-na-barra|^elevacao-de-(pernas|joelhos)-na-barra|toque-no-ombro|prancha-com-subida|roda-abdominal|^rolagem|do-urso|l-na-paralela|rosca-alta|braco-a-90|boxe-sombra|saco-de-pancada|sprawl/,
      F: ['prancha', 'posterior-ombro', 'face-pull', 'rotacao-ombro', 'braco-reto', 'aperto-peito', 'triceps-testa', 'encolhimento', 'caminhada-carga', 'remada-invertida', 'remada-curvada'], I: /escalador|cadeira-romana|^recolhimento|dragao|remo-na-maquina|rosca-inclinada|rosca-de-costas|barra-baixa|^levantamento-terra|^stiff(?!.*sem-peso)|^bom-dia-com-barra|^lenhador/},
    joelho: {f: ['agachamento', 'hack', 'leg-press', 'extensora', 'afundo', 'bulgaro', 'subida-banco', 'agachamento-aberto', 'treno', 'potencia', 'cardio', 'terra'], i: /salto|explosiva|pular-corda|burpee|nordica|ghd|escalador|do-urso|terra-romeno|copenhague/, F: ['flexora', 'stiff', 'balanco', 'caminhada-carga'], I: /ajoelhado|passo-lateral|^recolhimento/},
    lombar: {f: ['lombar', 'terra', 'stiff', 'remada-curvada', 'agachamento', 'agachamento-aberto', 'balanco', 'potencia', 'caminhada-carga'],
      i: /hack-com-barra|remada-aberta|remada-unilateral-com-barra|renegada|^(agachamento-bulgaro|afundo|passada|subida).*-com-barra$|desenvolvimento-em-pe|com-impulso|giro|abdominal-completo|abdominal-no-banco-declinado|canivete|toque-nos-pes|ghd|roda-abdominal|^rolagem|remo-na-maquina|flexao-lateral|lenhador|rotacao-de-tronco|dragao|elevacao-de-pernas|tesoura|canoinha|pes-na-barra|^encolhimento.*com-barra|panturrilha-em-pe-com-barra|burrico|extensao-de-quadril-no-banco|crucifixo-inverso-com-halteres/,
      F: ['treno', 'remada-baixa', 'remada-unilateral', 'afundo', 'hack', 'leg-press'], I: /corrida|^elevacao-pelvica(-no-smith|-com-halter)?$|ponte-de-gluteos-com-(barra|halter)$|panturrilha-(em-pe-(na-maquina|no-smith|com-halteres)|no-hack)|desenvolvimento-(com-kettlebells|unilateral)|subida-no-banco-com|bulgaro-(com|no)|^abdominal-(na-maquina|na-polia|curto-com-anilha)/, nao: /^agachamento-.*na-parede$/},
    cotovelo: {f: ['triceps-testa', 'triceps-frances', 'triceps-composto', 'paralelas', 'rosca', 'rosca-apoiada', 'antebraco', 'barra-fixa'], i: /diamante|renegada|parada-de-mao|boxe-sombra|saco-de-pancada/,
      F: ['triceps-polia', 'triceps-coice', 'rosca-martelo', 'supino-reto', 'supino-inclinado', 'supino-declinado', 'aperto-peito', 'flexao', 'desenvolvimento', 'puxada', 'remada-curvada', 'remada-apoiada', 'remada-baixa', 'remada-maquina', 'remada-unilateral', 'remada-invertida', 'remada-alta', 'caminhada-carga', 'potencia', 'balanco'], I: /^rolagem|roda-abdominal|remo-na-maquina|prancha-com-subida|do-urso|remada-aberta|^levantamento-terra|^stiff(?!.*sem-peso)/}
  };
  const COSTAS = ['remada-com-apoio-no-peito', 'remada-na-maquina', 'remada-baixa-com-triangulo', 'remada-no-banco-inclinado-com-halteres', 'remada-unilateral-com-halter', 'remada-unilateral-com-kettlebell', 'remada-sentado-com-elastico', 'remada-invertida-na-barra'];
  const PELVE = ['elevacao-pelvica-na-maquina', 'elevacao-pelvica', 'elevacao-pelvica-com-halter', 'ponte-de-gluteos-com-elastico', 'ponte-de-gluteos'], FLEXORAS = ['cadeira-flexora', 'mesa-flexora', 'flexora-deitado-com-halter', 'flexora-com-elastico'], ABD = ['abdominal-na-maquina', 'abdominal-curto-com-anilha', 'abdominal-curto', 'elevacao-de-joelhos-deitado'];
  const POUPA = {
    tendao: {panturrilhas: ['elevacao-da-ponta-dos-pes', 'cadeira-abdutora', 'ponte-de-gluteos'], quadriceps: ['cadeira-extensora', 'leg-press-pes-altos-na-plataforma', 'extensao-de-joelho-com-elastico', 'extensao-de-joelho-ajoelhado', 'ponte-de-gluteos'],
      gluteos: PELVE, posterior: FLEXORAS, abdomen: ABD, trapezio: ['encolhimento-com-halteres', 'encolhimento-na-polia', 'encolhimento-com-barra'], costas: COSTAS, ombros: ['desenvolvimento-com-halteres', 'desenvolvimento-com-kettlebells']},
    ombro: {peito: ['supino-no-chao-com-halteres', 'supino-com-pegada-neutra-e-halteres', 'supino-no-chao-com-barra', 'supino-com-aperto-de-halteres', 'supino-reto-na-maquina', 'flexao-inclinada'],
      ombros: ['crucifixo-inverso-na-maquina', 'face-pull', 'crucifixo-inverso-com-halteres', 'crucifixo-inverso-com-elastico', 'crucifixo-inverso-na-fita-de-suspensao'],
      triceps: ['triceps-corda', 'triceps-na-maquina', 'triceps-coice-com-halteres', 'triceps-com-elastico'], costas: COSTAS, quadriceps: ['leg-press-45-graus', 'agachamento-goblet-com-halter', 'agachamento-livre-sem-peso'], gluteos: PELVE, abdomen: ABD, manguito: ['rotacao-externa-na-polia', 'rotacao-externa-com-elastico', 'rotacao-externa-deitado-com-halter'], antebraco: ['rosca-punho-com-halteres', 'rosca-punho-com-barra'], biceps: ['rosca-direta-com-halteres', 'rosca-na-polia']},
    joelho: {posterior: FLEXORAS.concat(PELVE), abdomen: ABD, adutores: ['cadeira-adutora', 'aducao-na-polia', 'aducao-com-elastico'], trapezio: ['encolhimento-com-halteres'], quadriceps: PELVE, gluteos: ['elevacao-pelvica-na-maquina', 'elevacao-pelvica', 'cadeira-abdutora', 'coice-na-polia', 'abducao-com-elastico-sentado', 'ponte-de-gluteos']},
    lombar: {posterior: FLEXORAS.concat('ponte-de-gluteos'), ombros: ['desenvolvimento-na-maquina', 'desenvolvimento-com-halteres', 'crucifixo-inverso-na-maquina', 'crucifixo-inverso-no-banco-inclinado', 'elevacao-lateral-sentado'], abdomen: ['pallof-na-polia', 'pallof-com-elastico', 'inseto-morto', 'perdigueiro'], trapezio: ['encolhimento-na-maquina', 'encolhimento-com-halteres'], panturrilhas: ['panturrilha-sentado', 'panturrilha-no-leg-press', 'panturrilha-sentado-com-halteres', 'panturrilha-em-pe-sem-peso'],
      costas: ['remada-com-apoio-no-peito', 'remada-na-maquina', 'remada-no-banco-inclinado-com-halteres', 'puxada-frente', 'puxada-com-elastico', 'remada-invertida-na-barra'],
      quadriceps: ['leg-press-45-graus', 'cadeira-extensora', 'leg-press-horizontal', 'agachamento-bulgaro-sem-peso', 'extensao-de-joelho-com-elastico', 'afundo-sem-peso'], gluteos: ['cadeira-abdutora', 'elevacao-pelvica-na-maquina', 'coice-na-polia', 'abducao-com-elastico-sentado', 'ponte-de-gluteos']},
    cotovelo: {triceps: ['triceps-corda', 'triceps-na-maquina', 'triceps-com-elastico', 'triceps-coice-com-halteres'], biceps: ['rosca-martelo', 'rosca-martelo-na-polia', 'rosca-martelo-com-elastico'], costas: COSTAS.concat('puxada-com-bracos-retos-na-polia', 'pullover-na-maquina', 'puxada-com-bracos-retos-no-elastico'), ombros: ['elevacao-lateral-na-maquina', 'elevacao-lateral', 'elevacao-lateral-com-elastico'], peito: ['crucifixo-na-maquina', 'crossover-na-polia-media', 'crucifixo-reto-com-halteres', 'crucifixo-com-elastico']}
  };
  const tipoReg = r => String(r).replace(/_(direito|esquerdo)$/, '').replace('tendao_aquiles', 'tendao');
  const itemDe = ref => ref == null ? null : ref.familia ? ref : CAT.doExercicio(ref) || CAT.por(ref);
  const poupados = k => uniq([].concat.apply([], Object.values(POUPA[k] || {})));
  // true = carrega a região, false = poupa, null = o catálogo não conhece o exercício e quem chama decide pelo músculo. forte = dor de 7 para cima.
  function exige(ref, regiao, forte) {
    const it = itemDe(ref), k = tipoReg(regiao), P = PEGA[k]; if (!it || !P) return null;
    if ((P.nao && P.nao.test(it.id)) || (!forte && poupados(k).includes(it.id))) return false;
    return P.f.includes(it.familia) || P.i.test(it.id) || (!!forte && (P.F.includes(it.familia) || P.I.test(it.id)));
  }
  const ehForte = d => d.agora >= T.R.dorForte, pegaEm = (ref, dores) => dores.some(d => exige(ref, d.id, ehForte(d)));      // dores = T.doloridas(data)

  // ---------- o que a pessoa não quer ver sugerido ----------
  const chaveRec = ref => { const it = itemDe(ref); return it ? it.id : String(ref); };
  const recusado = ref => temPref() && pref().exercicios_recusados.includes(chaveRec(ref));
  function recusa(ref, sim) { const k = chaveRec(ref), xs = pref().exercicios_recusados.filter(x => x !== k); if (sim) xs.push(k); gravaPref({exercicios_recusados: xs.slice(-500)}); }
  const nomeRec = k => { const it = CAT.por(k), f = it && CAT.naConta(k); return f ? f.nome : it ? it.nome : nomeEx(k); };

  // Equipamentos que a pessoa tem: os das respostas ou, sem elas, os que o plano já usa. Peso do corpo sempre vale.
  function equipamentos(l) {
    if (l === undefined) l = g.LU && g.LU.atual(); if (l && l.equipamentos.length) return new Set(l.equipamentos.concat('peso_corporal'));      // treinando em casa ou viajando, vale o que tem lá
    const e = temPref() ? pref().equipamentos : []; if (e.length) return new Set(e.concat('peso_corporal'));
    return new Set(['peso_corporal'].concat([].concat.apply([], T.treinos().map(t => T.prescricao(t.treino_id).map(te => (N.por('tb_exercicio', te.exercicio_id) || {}).tipo_equipamento_id)))));
  }

  const cabeAqui = (it, l) => !g.LU || !g.LU.falta(l === undefined ? g.LU.atual() : l, it).length;

  // ---------- função 28: trocar o que dói ----------
  function trocasDor(tid, ajustes, dores) {
    const pres = T.prescricao(tid), eq = equipamentos(), usados = new Set(pres.map(te => (itemDe(te.exercicio_id) || {}).id));
    pres.forEach(te => { const aj = ajustes[te.treino_exercicio_id]; if (!aj) return;
      const it = itemDe(te.exercicio_id), gm = it ? it.principal : (T.musculos(te.exercicio_id).find(m => +m.fator_volume === 1) || {}).grupo_muscular_id;
      const xs = ((POUPA[tipoReg(aj.regiao)] || {})[gm] || []).map(CAT.por).filter(x => x && !usados.has(x.id) && !recusado(x.id) && !pegaEm(x, dores)), x = xs.find(y => eq.has(y.equip) && cabeAqui(y));
      if (x) { usados.add(x.id); aj.troca = {catalogo_id: x.id, nome: x.nome}; } });
  }

  // ---------- função 29: variar os acessórios ----------
  // Só os isolados giram: os compostos ficam, para a carga continuar comparável. A escolha sai da semana ou do ciclo, então é a mesma em todo aparelho.
  const SEG0 = '2024-01-01';
  function volta(data) { const v = temPref() ? pref().variedade : 'manter'; if (v === 'toda_semana') return {n: Math.floor(diasEntre(SEG0, segundaDe(data)) / 7), de: 2}; if (v === 'por_ciclo') { const c = T.ciclo(data); return c ? {n: c.n, de: 3} : null; } return null; }
  // l = onde o treino foi feito; sem ele, o lugar de agora. Um treino gravado não pode mudar de resposta porque a pessoa mudou de lugar depois.
  function variacao(te, data, l) {
    const v = volta(data), k = v ? v.n % v.de : 0, ex = N.por('tb_exercicio', te.exercicio_id) || {}; if (!k || ex.eh_composto) return null;
    const it = itemDe(te.exercicio_id), eq = equipamentos(l), dor = T.doloridas(data), noTreino = new Set(T.prescricao(te.treino_id).map(x => (itemDe(x.exercicio_id) || {}).id)); if (!it) return null;
    // A ordem vem só do catálogo: se dependesse da conta, a escolha mudaria no meio da semana.
    const perto = x => (x.familia === it.familia ? 2 : 0) + (x.equip === it.equip ? 1 : 0);
    const xs = CAT.ITENS.filter(x => x.principal === it.principal && !x.composto && x.registro === it.registro && eq.has(x.equip) && cabeAqui(x, l) && !DIFICIL.has(x.id) && !recusado(x.id) && !pegaEm(x, dor) && !noTreino.has(x.id)).sort((a, b) => perto(b) - perto(a));
    return xs.length ? xs[(k - 1) % xs.length].id : null;
  }
  // Voltou pelo rodízio da variedade, sem o músculo ter parado: um isolado do mesmo músculo foi feito há menos de 21 dias, e não foi por dor que este saiu.
  function rodizio(exId, desde, data) {
    if (!volta(data) || (N.por('tb_exercicio', exId) || {}).eh_composto) return false; const it = itemDe(exId); if (!it) return false; const limite = addDias(data, -T.R.retorno[T.R.retorno.length - 1][0]);
    if (N.linhas('tb_registro_dor').some(d => d.data_registro > desde && d.data_registro <= data && d.intensidade >= T.R.dorAlta && exige(it, d.regiao_corporal_id, d.intensidade >= T.R.dorForte))) return false;
    return N.linhas('tb_sessao').some(s => s.data_sessao > limite && s.data_sessao < data && T.exDaSessao(s.sessao_id).some(se => { const o = itemDe(se.exercicio_id); return o && o.id !== it.id && o.principal === it.principal && !o.composto && T.seriesDe(se.sessao_exercicio_id).some(T.feita); }));
  }
  // O exercício que entra hoje no lugar do da rotina: {exercicio_id, motivo}. Na dor, só repete a troca que a pessoa já aceitou; variar é escolha dela nos ajustes.
  function noLugar(te, data, ajustes) {
    const aj = ajustes[te.treino_exercicio_id];
    if (aj) { const se = N.de('tb_sessao_exercicio', 'treino_exercicio_id', te.treino_exercicio_id).map(x => ({x, s: N.por('tb_sessao', x.sessao_id)})).filter(y => y.s && y.s.data_sessao < data && y.s.data_sessao >= addDias(data, -14) && T.seriesDe(y.x.sessao_exercicio_id).some(T.feita)).sort((a, b) => a.s.data_sessao < b.s.data_sessao ? 1 : -1)[0];
      return se && se.x.exercicio_id !== te.exercicio_id && exige(se.x.exercicio_id, aj.regiao, aj.tipo === 'parar') === false ? {exercicio_id: se.x.exercicio_id, motivo: 'dor'} : null; }
    const id = variacao(te, data); return id ? {exercicio_id: CAT.idDe(id), motivo: 'variedade'} : null;      // só entra na conta quando o treino começa (RT.gravaRascunho)
  }
  // Troca do dia (dor, variedade ou lugar de treino) não é mudança de rotina. s = o treino gravado, que sabe onde foi feito.
  function trocaDoDia(te, exId, data, ajustes, s) { if (ajustes[te.treino_exercicio_id] || (s && g.LU && g.LU.trocou(te, exId, s))) return true; const id = variacao(te, data, s && g.LU ? g.LU.doTreino(s) : undefined); return !!id && CAT.idDe(id) === exId; }

  // ---------- função 24: montar o programa ----------
  const OBJ = {hipertrofia: 'Ganhar músculo', forca: 'Ganhar força', resistencia: 'Resistência', saude: 'Saúde'}, NIVEL = {iniciante: 'Iniciante', intermediario: 'Intermediário', avancado: 'Avançado'};
  const MINUTOS = [30, 45, 60, 75, 90], FOCOS = 2;
  // repetições, descanso e sobra: c = composto, i = isolado, p = o primeiro composto do treino
  const FAIXA = {hipertrofia: {c: [6, 10, 120, 2], i: [10, 15, 75, 1]}, forca: {p: [3, 6, 180, 2], c: [6, 10, 120, 2], i: [8, 12, 90, 2]}, resistencia: {c: [12, 20, 60, 2], i: [15, 20, 45, 2]}, saude: {c: [8, 12, 90, 3], i: [10, 15, 60, 2]}};
  const SEMPRE_LEVE = {iniciante: {p: [5, 8, 150, 3], c: [8, 12, 0, 3], i: [10, 15, 0, 2]}};      // iniciante: um pouco mais de repetição e de sobra (0 = o descanso do objetivo)
  const PARTE = {hipertrofia: 0.35, forca: 0.2, resistencia: 0.2, saude: 0.1}, DO_NIVEL = {iniciante: -0.15, intermediario: 0, avancado: 0.15};      // onde mirar entre o mínimo e o máximo semanal de cada grupo
  // Movimentos de cada grupo, na ordem em que entram; em cada um, o primeiro que a pessoa pode fazer.
  const MOV = {
    quadriceps: [['agachamento-com-barra', 'leg-press-45-graus', 'agachamento-hack-na-maquina', 'agachamento-no-smith', 'leg-press-horizontal', 'agachamento-goblet-com-halter', 'agachamento-goblet-com-kettlebell', 'agachamento-com-elastico', 'agachamento-na-fita-de-suspensao', 'agachamento-livre-sem-peso'],
      ['cadeira-extensora', 'agachamento-bulgaro-com-halteres', 'extensao-de-joelho-com-elastico', 'afundo-com-kettlebells', 'agachamento-bulgaro-sem-peso', 'afundo-sem-peso'], ['afundo-com-halteres', 'leg-press-45-graus', 'afundo-no-smith', 'afundo-com-barra', 'afundo-para-tras-sem-peso', 'subida-no-banco-sem-peso']],
    peito: [['supino-reto-com-barra', 'supino-reto-com-halteres', 'supino-reto-na-maquina', 'supino-reto-no-smith', 'supino-reto-articulado', 'supino-com-elastico', 'flexao-na-fita-de-suspensao', 'flexao-de-braco'], ['supino-inclinado-com-halteres', 'supino-inclinado-na-maquina', 'supino-inclinado-com-barra', 'supino-inclinado-no-smith', 'supino-inclinado-na-polia', 'flexao-declinada', 'flexao-inclinada'],
      ['crossover-na-polia-media', 'crucifixo-na-maquina', 'crucifixo-reto-com-halteres', 'crucifixo-com-elastico', 'flexao-aberta']],
    costas: [['puxada-frente', 'puxada-na-maquina', 'puxada-articulada', 'barra-fixa', 'puxada-com-elastico', 'remada-unilateral-com-halter', 'remada-unilateral-com-kettlebell', 'remada-invertida-na-barra'], ['remada-curvada-com-barra', 'remada-baixa-com-triangulo', 'remada-na-maquina', 'remada-curvada-com-halteres', 'remada-curvada-com-kettlebells', 'remada-sentado-com-elastico', 'remada-na-fita-de-suspensao', 'remada-invertida-na-barra'],
      ['remada-com-apoio-no-peito', 'remada-no-banco-inclinado-com-halteres', 'puxada-com-bracos-retos-na-polia', 'remada-articulada', 'puxada-com-bracos-retos-no-elastico', 'barra-fixa-supinada']],
    posterior: [['levantamento-terra-romeno-com-barra', 'stiff-com-halteres', 'stiff-no-smith', 'stiff-com-kettlebell', 'stiff-com-elastico', 'stiff-unilateral-sem-peso'], ['mesa-flexora', 'cadeira-flexora', 'flexora-em-pe-na-polia', 'flexora-deitado-com-halter', 'flexora-com-elastico', 'super-homem']],
    ombros: [['desenvolvimento-com-halteres', 'desenvolvimento-na-maquina', 'desenvolvimento-sentado-com-barra', 'desenvolvimento-no-smith', 'desenvolvimento-articulado', 'desenvolvimento-com-kettlebells', 'desenvolvimento-com-elastico', 'flexao-em-v'], ['elevacao-lateral', 'elevacao-lateral-na-maquina', 'elevacao-lateral-na-polia', 'elevacao-lateral-com-elastico', 'elevacao-lateral-com-kettlebell'],
      ['crucifixo-inverso-na-maquina', 'face-pull', 'crucifixo-inverso-com-halteres', 'crucifixo-inverso-com-elastico', 'crucifixo-inverso-na-fita-de-suspensao']],
    gluteos: [['elevacao-pelvica', 'elevacao-pelvica-na-maquina', 'elevacao-pelvica-no-smith', 'elevacao-pelvica-com-halter', 'elevacao-pelvica-com-elastico', 'elevacao-pelvica-unilateral', 'elevacao-pelvica-sem-peso'], ['cadeira-abdutora', 'coice-na-polia', 'abducao-com-elastico-sentado', 'coice-em-quatro-apoios']],
    biceps: [['rosca-direta-com-barra-w', 'rosca-direta-com-halteres', 'rosca-na-polia', 'rosca-na-maquina', 'rosca-com-kettlebell', 'rosca-com-elastico', 'rosca-na-fita-de-suspensao'], ['rosca-martelo', 'rosca-scott', 'rosca-martelo-na-polia', 'rosca-scott-com-barra', 'rosca-martelo-com-elastico']],
    triceps: [['triceps-corda', 'triceps-na-maquina', 'triceps-frances', 'triceps-testa', 'triceps-frances-com-kettlebell', 'triceps-com-elastico', 'mergulho-no-banco'], ['triceps-testa-com-halteres', 'triceps-na-polia-com-barra', 'triceps-coice-com-halteres', 'triceps-coice-com-elastico', 'flexao-diamante']],
    panturrilhas: [['panturrilha-em-pe-na-maquina', 'panturrilha-sentado', 'panturrilha-no-leg-press', 'panturrilha-em-pe-no-smith', 'panturrilha-em-pe-com-halteres', 'panturrilha-com-elastico', 'panturrilha-em-pe-com-barra', 'panturrilha-em-pe-sem-peso', 'panturrilha-unilateral-sem-peso']],
    abdomen: [['abdominal-na-polia-ajoelhado', 'abdominal-na-maquina', 'abdominal-curto-com-anilha', 'abdominal-curto', 'elevacao-de-pernas-deitado'], ['elevacao-de-joelhos-na-barra', 'elevacao-de-joelhos-deitado', 'abdominal-bicicleta']]
  };
  const DIFICIL = new Set(['barra-fixa', 'barra-fixa-supinada', 'agachamento-bulgaro-com-halteres', 'agachamento-bulgaro-sem-peso', 'afundo-com-barra', 'flexao-declinada', 'flexao-diamante', 'flexao-em-v', 'elevacao-de-joelhos-na-barra', 'levantamento-terra-romeno-com-barra', 'remada-curvada-com-barra', 'agachamento-com-barra']);
  const GUIADO = {maquina: 0, maquina_anilha: 0, polia: 1, smith: 1}, ORDEM = Object.keys(MOV);
  const TUDO = ORDEM, SUP = ['peito', 'costas', 'ombros', 'triceps', 'biceps'], INF = ['quadriceps', 'posterior', 'gluteos', 'panturrilhas', 'abdomen'], EMP = ['peito', 'ombros', 'triceps'], PUX = ['costas', 'biceps', 'ombros'];
  const D = (nome, foco, dia, gs, so) => ({nome, foco, dia, gs, so: so || {}});
  const SO_POST = {ombros: [2]}, FRENTE = {ombros: [0, 1]};
  const DIVISAO = {
    1: [D('Corpo todo', 'Todos os grupos', 1, TUDO)],
    2: [D('Corpo todo A', 'Todos os grupos', 1, TUDO), D('Corpo todo B', 'Todos os grupos', 4, TUDO)],
    3: [D('Corpo todo A', 'Todos os grupos', 1, TUDO), D('Corpo todo B', 'Todos os grupos', 3, TUDO), D('Corpo todo C', 'Todos os grupos', 5, TUDO)],
    4: [D('Superior A', 'Peito, costas, ombros e braços', 1, SUP), D('Inferior A', 'Pernas, glúteos e abdômen', 2, INF), D('Superior B', 'Peito, costas, ombros e braços', 4, SUP), D('Inferior B', 'Pernas, glúteos e abdômen', 5, INF)],
    5: [D('Superior', 'Peito, costas, ombros e braços', 1, SUP), D('Inferior A', 'Pernas, glúteos e abdômen', 2, INF), D('Empurrar', 'Peito, ombros e tríceps', 3, EMP, FRENTE), D('Puxar', 'Costas, posterior de ombro e bíceps', 5, PUX, SO_POST), D('Inferior B', 'Pernas, glúteos e abdômen', 6, INF)],
    6: [D('Empurrar A', 'Peito, ombros e tríceps', 1, EMP, FRENTE), D('Puxar A', 'Costas, posterior de ombro e bíceps', 2, PUX, SO_POST), D('Pernas A', 'Pernas, glúteos e abdômen', 3, INF), D('Empurrar B', 'Peito, ombros e tríceps', 4, EMP, FRENTE), D('Puxar B', 'Costas, posterior de ombro e bíceps', 5, PUX, SO_POST), D('Pernas B', 'Pernas, glúteos e abdômen', 6, INF)]
  };
  DIVISAO[7] = DIVISAO[6].concat(D('Leve', 'Abdômen e braços, sem pressa', 0, ['abdomen', 'biceps', 'triceps']));
  const DIAS_TETO = 24, DIRETAS = PL.LIM.seriesDiretas - 1;      // séries por treino, com folga para o teto da avaliação; direto em dias seguidos

  // Respostas → rascunho {nome, treinos} com catalogo_id, pronto para ED.abreRascunho. Devolve também o que ficou curto.
  // Vai somando ao grupo mais atrasado, um exercício ou uma série por vez, enquanto couber no tempo, no teto semanal e em 48 horas de descanso.
  function monta(r, data) {
    const tem = r.equipamentos && r.equipamentos.length ? new Set(r.equipamentos.concat('peso_corporal')) : null, dor = T.doloridas(data || hoje()), foco = (r.musculos_foco || []).slice(0, FOCOS), curto = r.minutos_treino <= 30;
    const pode = id => { const x = CAT.por(id); return x && (!tem || tem.has(x.equip)) && !recusado(id) && !pegaEm(x, dor) ? x : null; };
    const opcoes = {}; ORDEM.forEach(gm => { opcoes[gm] = MOV[gm].map(ids => { let xs = ids.map(pode).filter(Boolean); const com = xs.filter(x => x.equip !== 'peso_corporal');
      if (r.nivel === 'iniciante') { const facil = xs.filter(x => !DIFICIL.has(x.id)); if (facil.length) xs = facil; xs = xs.map((x, i) => [x, i]).sort((a, b) => (GUIADO[a[0].equip] == null ? 2 : GUIADO[a[0].equip]) - (GUIADO[b[0].equip] == null ? 2 : GUIADO[b[0].equip]) || a[1] - b[1]).map(x => x[0]); }
      return com.length ? xs.filter(x => x.equip !== 'peso_corporal' || x.familia === 'barra-fixa') : xs; }); });      // com carga disponível, peso do corpo só na barra fixa
    // A dor tirou tudo de um grupo: entra o que poupa a região, quando existe.
    if (dor.length) ORDEM.forEach(gm => { if (!opcoes[gm].some(xs => xs.length)) { const xs = uniq([].concat.apply([], dor.map(d => (POUPA[tipoReg(d.id)] || {})[gm] || []))).map(pode).filter(x => x && x.principal === gm && /reps|lastro/.test(x.registro)); if (xs.length) opcoes[gm] = [xs]; } });
    const gr = {}; N.linhas('tb_grupo_muscular').forEach(x => { const parte = Math.min(0.9, Math.max(0.05, PARTE[r.objetivo] + DO_NIVEL[r.nivel] + (foco.includes(x.grupo_muscular_id) ? 0.4 : 0))); gr[x.grupo_muscular_id] = {min: x.series_min_semana, max: x.series_max_semana, alvo: Math.round(x.series_min_semana + (x.series_max_semana - x.series_min_semana) * parte), v: 0}; });
    const treinos = DIVISAO[r.dias_semana].map(d => Object.assign({ex: []}, d)), usadosSem = {}, serMax = r.objetivo === 'forca' ? 5 : 4;
    const presc = (x, primeiro) => { const f = FAIXA[r.objetivo], k = x.composto ? (primeiro && f.p && x.equip !== 'peso_corporal' && x.equip !== 'elastico' ? 'p' : 'c') : 'i', a = f[k].slice(), ini = SEMPRE_LEVE[r.nivel];
      if (ini && r.objetivo !== 'resistencia') { a[0] = Math.max(a[0], ini[k][0]); a[1] = Math.max(a[1], ini[k][1]); a[2] = ini[k][2] || a[2]; } if (ini) a[3] = Math.max(a[3], ini[k][3]);
      if (x.equip === 'peso_corporal' || x.equip === 'elastico' || x.equip === 'suspensao') { a[0] = Math.max(a[0], 8); a[1] = Math.max(a[1], 20); a[2] = Math.min(a[2], 90); }
      if (curto) a[2] = Math.max(45, Math.round(a[2] * 0.6 / 15) * 15); return a; };
    const tempo = ex => Math.round(soma(ex.map(e => e.n * (e.p[2] + PL.LIM.segPorSerie))) / 60) + PL.LIM.minAquecimento, series = ex => soma(ex.map(e => e.n));
    const diretas = (t, gm) => soma(t.ex.filter(e => e.x.musculos.some(m => m[0] === gm && m[1] === 1)).map(e => e.n)), vizinhos = t => treinos.filter(o => o !== t && [1, 6].includes((o.dia - t.dia + 7) % 7));
    // Cabe mais n séries de x neste treino?
    const cabe = (t, x, n, novo) => {
      if (series(t.ex) + n > DIAS_TETO || (novo && t.ex.length >= PL.LIM.exercicios)) return false;
      const ex = novo ? t.ex.concat({x, n, p: presc(x, !t.ex.length)}) : t.ex; if (tempo(ex) + (novo ? 0 : Math.ceil(n * (t.ex.find(e => e.x === x).p[2] + PL.LIM.segPorSerie) / 60)) > r.minutos_treino) return false;
      return x.musculos.every(m => { const w = gr[m[0]]; if (w && w.v + n * m[1] > w.max) return false; return m[1] !== 1 || diretas(t, m[0]) + n <= DIRETAS || vizinhos(t).every(o => diretas(o, m[0]) <= DIRETAS); });
    };
    const conta = (x, n) => x.musculos.forEach(m => { if (gr[m[0]]) gr[m[0]].v += n * m[1]; });
    // Próximo exercício do grupo neste treino: o movimento que ainda não está nele e, na semana, o menos repetido.
    const escolhe = (t, gm) => {
      const movs = (t.so[gm] || opcoes[gm].map((_, i) => i)).filter(i => opcoes[gm][i]), aqui = t.ex.filter(e => e.gm === gm), feitos = new Set(aqui.map(e => e.mov)), vez = treinos.filter(o => o !== t && o.ex.some(e => e.gm === gm)).length;
      const ordem = movs.filter(i => !feitos.has(i)); if (!aqui.length && vez % 2 && ordem.length > 1 && opcoes[gm][ordem[1]].some(x => x.composto)) ordem.unshift(ordem.splice(1, 1)[0]);
      for (const i of ordem) { const xs = opcoes[gm][i].filter(x => !t.ex.some(e => e.x === x)); if (!xs.length) continue; const menos = Math.min.apply(null, xs.slice(0, 3).map(x => usadosSem[x.id] || 0)); return {x: xs.slice(0, 3).find(x => (usadosSem[x.id] || 0) === menos), mov: i}; }
      return null;
    };
    const poe = (t, gm) => { const q = escolhe(t, gm); if (!q || !cabe(t, q.x, 2, true)) return false; t.ex.push({x: q.x, gm, mov: q.mov, n: 2, p: presc(q.x, !t.ex.length)}); usadosSem[q.x.id] = (usadosSem[q.x.id] || 0) + 1; conta(q.x, 2); return true; };
    treinos.forEach(t => { if (t.dia === 0) poe(t, 'abdomen'); });      // o dia leve não pode ficar vazio
    for (let volta = 0; volta < 400; volta++) {
      const fila = ORDEM.map((gm, i) => ({gm, i, falta: gr[gm] ? (gr[gm].alvo - gr[gm].v) / gr[gm].alvo + (foco.includes(gm) ? 0.15 : 0) : 0})).filter(o => gr[o.gm] && gr[o.gm].v < gr[o.gm].alvo).sort((a, b) => b.falta - a.falta || a.i - b.i); let fez = false;
      for (const {gm} of fila) {
        const ts = treinos.filter(t => t.gs.includes(gm)).sort((a, b) => soma(a.ex.filter(e => e.gm === gm).map(e => e.n)) - soma(b.ex.filter(e => e.gm === gm).map(e => e.n)) || series(a.ex) - series(b.ex));
        for (const t of ts) {
          const e = t.ex.filter(y => y.gm === gm && y.n < (y.x.composto ? serMax : 3)).sort((a, b) => a.n - b.n)[0], novo = !(e && e.n < 3) && poe(t, gm);
          if (novo) { fez = true; break; }
          if (e && cabe(t, e.x, 1)) { e.n++; conta(e.x, 1); fez = true; break; }
        }
        if (fez) break;
      }
      if (!fez) break;
    }
    // Compostos primeiro, foco na frente, abdômen no fim.
    const peso = e => (e.gm === 'abdomen' ? 100 : 0) + (e.x.composto ? 0 : 20) + (foco.includes(e.gm) ? -10 : 0) + ORDEM.indexOf(e.gm);
    treinos.forEach(t => { t.ex.sort((a, b) => peso(a) - peso(b)); const a = t.ex.find(e => e.x.composto), b = FAIXA[r.objetivo].p && t.ex.find(e => e.p[2] >= 150); if (FAIXA[r.objetivo].p && a && a !== b) { const pa = a.p, pb = b && b.p; a.p = presc(a.x, true); if (b) b.p = presc(b.x, false); if (tempo(t.ex) > r.minutos_treino) { a.p = pa; if (b) b.p = pb; } } });      // o pesado do dia é o primeiro composto
    const cheios = treinos.filter(t => t.ex.length).map(t => ({nome: t.nome, foco: t.foco, dias: [t.dia], ex: t.ex.map(e => { const a = e.p; return {catalogo_id: e.x.id, series_alvo: e.n, repeticoes_min: a[0], repeticoes_max: a[1], descanso_segundos: a[2], rir_alvo: a[3], grupo_superserie: null, observacao: null, series: null}; })}));
    const baixos = ORDEM.filter(gm => gr[gm] && gr[gm].v < gr[gm].min);
    return {nome: (OBJ[r.objetivo] + ', ' + r.dias_semana + (r.dias_semana === 1 ? ' dia' : ' dias')).slice(0, 60), cardio: g.PRG ? g.PRG.PADRAO[r.objetivo === 'resistencia' ? 'condicionamento' : r.objetivo].cardio : undefined, treinos: cheios, baixos, dor: dor.map(d => d.id), forte: dor.some(ehForte)};
  }
  function avisoDe(r, m) {
    const dores = m.dor.map(id => ((N.por('tb_regiao_corporal', id) || {}).nome || id).toLowerCase());
    return 'Montado para ' + OBJ[r.objetivo].toLowerCase() + ', em até ' + r.minutos_treino + ' minutos. Confira, mude o que quiser e salve: até lá o plano de agora continua valendo.' + (dores.length ? ' Nada que pegue em ' + lista(dores) + ' entrou, por causa da dor.' + (m.forte ? ' Dor de 7 para cima pede avaliação de um médico ou fisioterapeuta.' : '') : '')
      + (r.dias_semana === 7 ? ' Sem dia de folga, o domingo ficou leve.' : '') + (m.baixos.length ? ' Com estas respostas não coube o mínimo de ' + lista(m.baixos.map(x => CAT.nomeMusculo(x).toLowerCase())) + '.' + (m.baixos.includes('biceps') && igual(r.equipamentos || [], ['peso_corporal']) ? ' Sem equipamento, o bíceps só trabalha junto com as costas: um elástico ou um halter já resolve.' : '') : '');
  }

  // ---------- telas ----------
  const VOLTA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>', LUGAR = [['Tudo', []], ['Halteres', ['halter']], ['Barra e halteres', ['barra', 'halter', 'anilha']], ['Elásticos', ['elastico']], ['Só o corpo', ['peso_corporal']]];
  const igual = (a, b) => a.length === b.length && a.every(x => b.includes(x));
  function respostas() {
    const p = pref(), nivel = p.nivel || 'iniciante', mt = Math.max(1, Math.min(7, T.meta('treinos_semana') || 3));
    return {objetivo: p.objetivo || 'hipertrofia', nivel, dias_semana: p.dias_semana || (nivel === 'iniciante' ? Math.min(3, mt) : mt), minutos_treino: p.minutos_treino || 60, equipamentos: p.equipamentos.slice(), musculos_foco: p.musculos_foco.slice()};
  }
  const chips = (campo, xs, sel, rot) => `<fieldset class="ge-c"><legend>${rot}</legend><div class="dias">${xs.map(([v, t]) => { const on = Array.isArray(sel) ? sel.includes(v) : String(sel) === String(v); return `<button type="button" class="dia${on ? ' on' : ''}" data-a="ge-r" data-k="${campo}" data-v="${esc(v)}" aria-pressed="${on}">${esc(t)}</button>`; }).join('')}</div></fieldset>`;
  function tela() {
    const r = ui().ge, eqs = N.linhas('tb_tipo_equipamento').filter(x => x.tipo_equipamento_id !== 'peso_corporal' && x.tipo_equipamento_id !== 'outro').map(x => [x.tipo_equipamento_id, x.nome]), l = LUGAR.findIndex(x => igual(x[1], r.equipamentos));
    return `<div class="col pt ge"><header class="pt-topo"><button type="button" class="pt-v" data-a="ge-fecha" aria-label="Voltar">${VOLTA}</button><h1 tabindex="-1">Montar por objetivo</h1></header><section class="card">
      ${chips('objetivo', Object.entries(OBJ), r.objetivo, 'O que você quer')}${chips('nivel', Object.entries(NIVEL), r.nivel, 'Há quanto treina')}${chips('dias_semana', [1, 2, 3, 4, 5, 6, 7].map(x => [x, String(x)]), r.dias_semana, 'Dias por semana')}${chips('minutos_treino', uniq(MINUTOS.concat(r.minutos_treino)).sort((a, b) => a - b).map(x => [x, String(x)]), r.minutos_treino, 'Minutos por treino')}
      ${chips('lugar', LUGAR.map((x, i) => [i, x[0]]), l, 'O que você tem')}<details class="dica"${l < 0 ? ' open' : ''}><summary>Escolher equipamento por equipamento</summary>${chips('equipamentos', eqs, r.equipamentos, 'Peso do corpo sempre entra. Nada marcado vale tudo.')}</details>
      ${chips('musculos_foco', ORDEM.map(x => [x, CAT.nomeMusculo(x)]), r.musculos_foco, 'Dar mais atenção a (até ' + FOCOS + ', opcional)')}
      <div class="acoes"><button type="button" class="btn pri" data-a="ge-monta">Montar o programa</button></div><p class="nota">Abre no editor para você conferir. Nada muda no seu plano antes de salvar.</p></section></div>`;
  }
  const semanasTxt = n => n + ' semanas', SEMANAS = [4, 5, 6, 8];
  function faixaCiclo(c) {
    return `<ol class="ge-sem">${Array.from({length: c.total}, (_, i) => { const s = i + 1, leve = s === c.leve; return `<li class="${s < c.semana ? 'foi' : s === c.semana ? 'at' : ''}${leve ? ' leve' : ''}"${s === c.semana ? ' aria-current="step"' : ''}><span>S${s}</span><b>${leve ? 'leve' : T.sobraDaSemana(c.linha, s)}</b></li>`; }).join('')}</ol>`;
  }
  function cartaoCiclo() {
    if (!T.temCiclo()) return ''; const h = hoje(), c = T.ciclo(h), ab = T.cicloAberto(), futuro = ab && ab.data_inicio > h ? ab : null, on = c && !c.acabou, n = ui().geSem || T.tamanhoDoProximo(ab);
    const comeca = `<div class="linha"><label class="campo" for="ge-sem"><span>Tamanho</span><select id="ge-sem" data-ge="semanas">${uniq(SEMANAS.concat(+n)).sort((a, b) => a - b).map(x => `<option value="${x}"${x === +n ? ' selected' : ''}>${semanasTxt(x)}</option>`).join('')}</select></label><button type="button" class="btn pri" data-a="ge-comeca">Começar</button></div>`;
    const dl = on && c.leve ? addDias(U.segundaDe(h), (c.leve - c.semana) * 7) : null;
    return `<section class="card" id="ge-ciclo"><div class="cab"><h2>Ciclo de semanas</h2>${on ? `<span class="nota">semana ${c.semana} de ${c.total}</span>` : ''}</div>
      ${on ? `${faixaCiclo(c)}<p>${c.deload ? 'Semana leve: metade das séries, mesma carga e ' + c.rir + ' de sobra.' : 'Nesta semana, pare cada série com ' + c.rir + (c.rir === 1 ? ' repetição' : ' repetições') + ' de sobra. A semana leve começa em ' + fmtData(dl) + '.'}</p>
        <div class="acoes">${c.linha.semanas_adiadas < T.R.adiaMax ? '<button type="button" class="btn sm" data-a="ge-adia">Adiar a semana leve</button>' : ''}${c.deload ? '<button type="button" class="btn sm" data-a="ge-pula">Pular a semana leve</button>' : ''}<button type="button" class="btn sm" data-a="ge-encerra">Encerrar o ciclo</button></div>`
      : futuro ? `<p>Começa na segunda, ${fmtData(futuro.data_inicio)}, com ${semanasTxt(futuro.semanas)}.</p><div class="acoes"><button type="button" class="btn sm" data-a="ge-encerra">Cancelar</button></div>`
      : `<p class="nota">${c ? (c.linha.semanas === T.tamanhoDoProximo(c.linha) ? 'O ciclo de ' + c.total + ' semanas fechou. ' : 'A semana leve terminou. ') : ''}A cada semana sobra menos repetição no fim da série, e a última é leve, para recuperar. O treino do dia já vem ajustado.</p>${comeca}`}</section>`;
  }
  function cartaoVariar() {
    if (!temPref()) return ''; const p = pref(), rec = p.exercicios_recusados, V = [['manter', 'Manter os mesmos'], ['por_ciclo', 'Trocar a cada ciclo'], ['toda_semana', 'Variar toda semana']];
    return `<section class="card" id="ge-variar"><h2>Variedade</h2><label class="campo" for="ge-var"><span>Exercícios isolados</span><select id="ge-var" data-ge="variedade">${V.map(v => `<option value="${v[0]}"${v[0] === p.variedade ? ' selected' : ''}>${v[1]}</option>`).join('')}</select></label>
      <p class="nota">${p.variedade === 'por_ciclo' && !T.ciclo(hoje()) ? 'Sem ciclo em andamento, nada troca. Comece um acima.' : 'Os compostos ficam sempre, para a carga continuar comparável. A troca vale só no treino do dia: a rotina não muda.'}</p>
      ${rec.length ? `<details class="dica"><summary>Não sugerir de novo: ${rec.length}</summary><ul class="ge-rec">${rec.map(k => `<li><span>${esc(nomeRec(k))}</span><button type="button" class="lkb" data-a="ge-volta" data-ref="${esc(k)}" aria-label="Voltar a sugerir ${esc(nomeRec(k))}">Voltar a sugerir</button></li>`).join('')}</ul></details>` : ''}</section>`;
  }
  // As duas entram na aba Plano como seções que abrem no toque (AJ.secao).
  function secoes() {
    const h = hoje(), c = T.temCiclo() ? T.ciclo(h) : null, ab = c || !T.temCiclo() ? null : T.cicloAberto(), v = temPref() ? pref().variedade : '';
    return [g.AJ.secao({id: 'ciclo', titulo: 'Ciclo de semanas', valor: c && !c.acabou ? 'Semana ' + c.semana + ' de ' + c.total : ab && ab.data_inicio > h ? 'Começa em ' + fmtData(ab.data_inicio) : 'Nenhum em andamento', corpo: cartaoCiclo()}),
      g.AJ.secao({id: 'variedade', titulo: 'Variedade', valor: {por_ciclo: 'Trocar a cada ciclo', toda_semana: 'Variar toda semana'}[v] || 'Manter os mesmos exercícios', corpo: cartaoVariar()})];
  }
  const botaoMontar = () => `<button type="button" class="btn" data-a="ge-abre">Montar por objetivo</button>`;
  // Página do exercício: progressão automática e "não sugerir de novo".
  function opcoesEx(f) {
    const prog = f.id && N.tem('tb_treino_serie'), ref = f.item ? f.item.id : f.id; if (!prog && !temPref()) return '';
    return `<section class="card"><h3>Treinador</h3>${prog ? `<label class="chk"><input type="checkbox" data-ge="prog" data-ex="${esc(f.id)}"${f.linha.progressao_desligada ? '' : ' checked'}> Sugerir a próxima carga</label>` : ''}${temPref() ? `<label class="chk"><input type="checkbox" data-ge="recusa" data-ref="${esc(ref)}"${recusado(ref) ? ' checked' : ''}> Não sugerir este exercício</label>` : ''}</section>`;
  }
  // Prontidão baixa: um toque segura a carga do treino de hoje; outro desfaz.
  function botaoProntidao(d, pr) {
    const t = pr.nivel === 'baixa' && N.tem('tb_treino_serie') ? T.treinoDoDia(d) : null, s = t && T.sessaoDe(t.treino_id, d); if (!t || (s && s.concluida_em)) return '';
    const on = !!(s && s.prontidao_aplicada); return `${on ? '<p class="nota">Valendo no treino de hoje.</p>' : ''}<div class="acoes"><button type="button" class="btn sm${on ? '' : ' pri'}" data-a="tr-segura" data-t="${esc(t.treino_id)}">${on ? 'Desfazer' : 'Aplicar ao treino de hoje'}</button></div>`;
  }

  // ---------- ações ----------
  // O ciclo mudou: rascunhos caem e o treino de hoje que já existe ganha ou perde a semana leve.
  function refaz() { app().E.virt = {}; const h = hoje(), leve = T.modo(h).deload; T.sessoesDoDia(h).filter(s => !s.concluida_em && !!s.eh_deload !== leve).forEach(s => g.RT.poeDeload(s.sessao_id, leve)); }
  function aplica(ac) { const h = hoje(); if (ac.tipo === 'deload') { T.deloadAgora(h); refaz(); app().toast('Semana leve valendo: metade das séries até domingo.'); } else if (ac.tipo === 'ciclo') { const c = T.comecaCiclo(h, ac.semanas); refaz(); app().toast('Ciclo novo a partir de ' + fmtData(c.data_inicio) + '.'); } }
  function acao(nome, b) {
    const a = app(), u = ui(), h = hoje(), r = u.ge, fica = t => { refaz(); if (t) a.toast(t); a.render(true); return true; };
    switch (nome) {
      case 'ge-abre': u.ge = respostas(); a.render(true); a.main.scrollTop = 0; return true;
      case 'ge-fecha': u.ge = null; a.render(true); a.main.scrollTop = 0; return true;
      case 'ge-r': { const k = b.dataset.k, v = b.dataset.v;
        if (k === 'lugar') r.equipamentos = LUGAR[+v][1].slice(); else if (Array.isArray(r[k])) { r[k] = r[k].includes(v) ? r[k].filter(x => x !== v) : r[k].concat(v); if (k === 'musculos_foco') r[k] = r[k].slice(-FOCOS); if (k === 'equipamentos' && r[k].length > 1) r[k] = r[k].filter(x => x !== 'peso_corporal'); } else r[k] = /^\d+$/.test(v) ? +v : v;
        a.render(true); const el = document.querySelector(`.ge [data-k="${k}"][data-v="${v}"]`); if (el) el.focus({preventScroll: true}); return true; }
      case 'ge-monta': { if (temPref()) gravaPref(r); const m = monta(r, h); if (!m.treinos.length) { a.toast('Com estas respostas não sobrou nenhum exercício. Marque mais equipamentos.'); return true; } u.ge = null; g.ED.abreRascunho({nome: m.nome, treinos: m.treinos}, {aviso: avisoDe(r, m)}); return true; }
      case 'ge-comeca': { const c = T.comecaCiclo(h, +(u.geSem || T.tamanhoDoProximo(T.cicloAberto()))); return fica(c.data_inicio > h ? 'O ciclo começa na segunda, ' + fmtData(c.data_inicio) + '.' : 'Ciclo valendo desde segunda.'); }
      case 'ge-adia': T.adiaDeload(h); return fica('Semana leve adiada em uma semana.');
      case 'ge-pula': T.pulaDeload(h); return fica('Semana leve pulada: um ciclo novo começou nesta semana.');
      case 'ge-encerra': T.encerraCiclo(h); return fica('Ciclo encerrado. A sobra volta a ser a da rotina.');
      case 'ge-volta': recusa(b.dataset.ref, false); a.toast(nomeRec(b.dataset.ref) + ' volta a ser sugerido.'); a.render(true); return true;
    }
    return false;
  }
  function campo(ev) {
    const el = ev.target, k = el.dataset && el.dataset.ge, a = k && app(); if (!k) return;
    if (k === 'semanas') ui().geSem = +el.value;
    else if (k === 'variedade') { gravaPref({variedade: el.value}); a.E.virt = {}; a.render(true); }
    else if (k === 'recusa') { recusa(el.dataset.ref, el.checked); a.toast(el.checked ? 'Não aparece mais nas sugestões. Para desfazer: Plano, Variedade.' : 'Volta a ser sugerido.'); a.render(true); }
    else if (k === 'prog') { const x = N.por('tb_exercicio', el.dataset.ex); if (x) N.grava('tb_exercicio', Object.assign({}, x, {progressao_desligada: !el.checked})); a.toast(el.checked ? 'O treinador volta a sugerir a carga.' : 'Sem sugestão: a carga repete a última.'); a.render(true); }
  }
  if (g.document) document.addEventListener('change', campo);

  g.GE = {OBJ, NIVEL, PEGA, POUPA, MOV, DIFICIL, exige, pegaEm, rodizio, recusado, recusa, trocasDor, variacao, noLugar, trocaDoDia, monta, avisoDe, respostas, tela, secoes, botaoMontar, opcoesEx, botaoProntidao, aplica, acao};
})(typeof window !== 'undefined' ? window : globalThis);
