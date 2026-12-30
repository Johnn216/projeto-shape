// Treinador: regras determinísticas sobre os dados registrados. Nenhuma IA: só contas, faixas e limites explícitos.
(function (g) {
  'use strict';
  const N = g.N, U = N.U, {addDias, diasEntre, segundaDe, media, soma, arred, num, kg, fmtData} = U;
  // ---------- parâmetros das regras (um lugar só) ----------
  const R = {
    kcalPorKg: 7700, janelaPeso: 14, janelaGasto: 56, pesoFormula: 270, folgaBalanca: 1.5, folgaDieta: 0.05, chegada: {pesagens: 3, dias: 21}, minPesagensRitmo: 6, minDiasDieta: 10, diasPreliminar: 21, diasEntreAjustes: 14, passoKcal: 200, diasPasso: 2, voltaAoMinimoPct: 1, minAjuste: 150, minDesfaz: 300, diasDesfaz: 28, folgaManter: 1, gastoMax: 2, gastoMaxPerda: 1.75, pesoEstranho: 0.12, saiuManter: 3, perdaManter: 3, perdaClara: 5, perdaMinPct: 0.1, metadePerda: 21, passoVolta: 100, deficitMaxPct: 20,
    quedaForcaPct: 5, quedaJuntosPct: 6, quedaSozinhoPct: 8, quedaForcaExercicios: 3, sobeFolgaPct: 1, semanasParaDeload: 6, dorAlta: 5, dorForte: 7, sonoBaixo: 6.5, proteinaMinPct: 85, cardioMinPct: 60,
    ritmoFase: {cutting: [0.5, 1.0], manutencao: [0, 0.25], bulking: [0.25, 0.5]}, protCutting: 2.0, protBase: 1.8,
    bemEstarBaixo: 2, cinturaAltura: 0.5, diasComparaMedida: 21, diasEntreMedidas: 14, fracaoMagraMax: 0.35, perdaMinComposicao: 3, diasPausaDieta: 84, kcalFadiga: 150,
    // dias sem fazer o exercício → % de carga a menos na volta. A força perdida cresce com o tempo parado e volta rápido (Bosquet 2013; Halonen 2024); os cortes são do Shape.
    retorno: [[180, 40], [84, 30], [42, 20], [21, 10]], diasSumiu: 7, sobraDeload: 3, adiaMax: 4, sobraCiclo: 1, sobraCicloMax: 4, sobraAberta: 4,
    // depois da pausa: até tantos % por treino, sem passar da metade do que falta, por no máximo tantos dias
    retomada: {pct: 10, dias: 56}, passoLastro: 2.5, saltoGrande: 10, repsTeto: 30, imcMinimo: 18.5,
    // Atividade fora da musculação. forte = esforço 7 ou mais por 30 min, ou minutos x esforço de 360 para cima (60 min no 6); só as que cansam a perna mexem no treino de perna. sequencia: minutos para a semana contar.
    ativ: {perna: ['corrida', 'luta_em_pe', 'luta_de_chao', 'futebol', 'quadra', 'escada', 'bike', 'eliptico'], esforco: 7, min: 30, pontos: 360, sequencia: 20, semanas: 4, minSemanas: 3, acima: 1.3, abaixo: 0.7}, musculosPerna: ['quadriceps', 'posterior', 'gluteos', 'panturrilhas'],
    curtos: {min: 3, dias: 28},      // treinos seguidos sem a série mais pesada, e em quantos dias, para virar o normal
    causa: {dias: 28, treinoPct: 75, sonoH: 7, minSono: 8, pesoPct: 0.25}, proximaFolga: 1,
    aquecimento: [[0.5, 8], [0.7, 4], [0.85, 2]], pesosAderencia: {treinos: 35, proteina: 20, calorias: 20, cardio: 15, pesagens: 10},
    afeta: {tendao_aquiles_esquerdo: {pular: ['panturrilhas'], reduzir: ['quadriceps']}, tendao_aquiles_direito: {pular: ['panturrilhas'], reduzir: ['quadriceps']},
      ombro_direito: {pular: [], reduzir: ['ombros', 'peito']}, ombro_esquerdo: {pular: [], reduzir: ['ombros', 'peito']}, joelho_direito: {pular: [], reduzir: ['quadriceps']}, joelho_esquerdo: {pular: [], reduzir: ['quadriceps']},
      lombar: {pular: [], reduzir: ['posterior']}, cotovelo_direito: {pular: [], reduzir: ['triceps', 'biceps']}, cotovelo_esquerdo: {pular: [], reduzir: ['triceps', 'biceps']}}
  };
  // Cargas levantadas na unidade da pessoa. O peso do corpo segue em quilos no app todo.
  const unidade = () => g.CALC ? g.CALC.normaliza(N.pref('tb_preferencia_treino')).unidade : 'kg', cargaUn = c => g.CALC ? g.CALC.txtUn(c, unidade()) : kg(c) + ' kg', volumeUn = v => g.CALC ? g.CALC.txtVolume(v, unidade()) : num(v, 0) + ' kg';
  const cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0, min1 = s => s.charAt(0).toLowerCase() + s.slice(1);

  // ---------- seletores ----------
  const fase = () => N.linhas('tb_fase').find(f => !f.data_fim) || null;
  const perfil = () => N.linhas('tb_perfil')[0] || null;
  const metaLinha = (ind, data) => N.de('tb_meta', 'indicador_id', ind).filter(m => m.vigente_desde <= data).sort(cmp('vigente_desde')).pop() || null;
  // A meta que vale no dia. A de calorias pode estar segurada na manutenção (semPerder), sem que a linha gravada mude.
  const meta = (ind, data) => { const d = data || U.hoje(), m = metaLinha(ind, d), s = m && ind === 'kcal' ? semPerder(d) : null; return s && s.kcal ? s.kcal : m ? +m.valor : null; };
  // Contas de peso e dieta feitas uma vez só, até alguma dessas tabelas mudar (N.linhas devolve outra lista a cada mudança).
  const DEPENDE = ['tb_medicao', 'tb_agua', 'tb_refeicao', 'tb_meta', 'tb_fase', 'tb_perfil'], conta = {refs: [], m: new Map()};
  function uma(chave, f) {
    if (DEPENDE.some((t, i) => N.linhas(t) !== conta.refs[i])) { conta.refs = DEPENDE.map(t => N.linhas(t)); conta.m = new Map(); }
    if (!conta.m.has(chave)) conta.m.set(chave, f()); return conta.m.get(chave);
  }
  // Água: cada toque é uma linha de tb_agua (021), e o dia é a soma delas. Assim dois aparelhos somam em vez de um apagar o total do outro.
  // Linha "eh_total" é o total escrito à mão: vale no lugar do que veio antes, e os toques seguintes somam nele. O banco faz a mesma conta e a guarda em tb_medicao, de onde leem os lembretes, os painéis e o app antigo.
  // Sem conta, ou com o banco ainda sem a tabela, vale o total em tb_medicao. Quem liga a soma neste aparelho é o registros.js (acertaAgua), quando as linhas da conta já desceram; a resposta vale também sem internet.
  const kAgua = () => 'ps2:agua:' + N.uid;
  function temAgua() { if (N.modo !== 'nuvem' || N.emprestado || !N.tem('tb_agua')) return false; try { return localStorage.getItem(kAgua()) === '1'; } catch (e) { return false; } }
  function ligaAgua(sim) { try { if (sim) localStorage.setItem(kAgua(), '1'); else localStorage.removeItem(kAgua()); } catch (e) { /* sem espaço: segue pelo total */ } }
  const emDaAgua = r => Date.parse(r.registrado_em), TETO_AGUA = 15000;
  // As linhas de um dia viram {ml, contam, ate}: contam são as que entram na soma, da última "eh_total" em diante.
  function somaAgua(linhas) {
    const xs = linhas.slice().sort((a, b) => emDaAgua(a) - emDaAgua(b) || (a.agua_id < b.agua_id ? -1 : 1)), contam = xs.slice(Math.max(0, xs.map(r => !!r.eh_total).lastIndexOf(true)));
    return {ml: Math.min(TETO_AGUA, U.soma(contam.map(r => +r.ml))), contam, ate: xs.length ? emDaAgua(xs[xs.length - 1]) : 0};
  }
  const diasDeAgua = () => uma('agua', () => { const por = new Map(); N.linhas('tb_agua').forEach(r => { if (!por.has(r.data_agua)) por.set(r.data_agua, []); por.get(r.data_agua).push(r); }); por.forEach((xs, dia) => por.set(dia, somaAgua(xs))); return por; });
  const agua = dia => diasDeAgua().get(dia) || {ml: 0, contam: [], ate: 0};
  // Põe um gole, ou o total do dia, e devolve o código da linha. O total fica depois de tudo que este aparelho conhece, e o gole depois do último total, mesmo com o relógio de um deles errado.
  function poeAgua(dia, ml, total) {
    const x = agua(dia), t = x.contam[0] && x.contam[0].eh_total ? emDaAgua(x.contam[0]) : 0, id = U.uuid();
    N.grava('tb_agua', {agua_id: id, data_agua: dia, ml: Math.round(ml), eh_total: !!total, registrado_em: new Date(Math.max(Date.now(), (total ? x.ate : t) + 1)).toISOString()}); return id;
  }
  // Planilha importada entra pelo total, em tb_medicao; vale daqui até as linhas dela descerem do banco.
  const aguaPorDia = () => { const por = diasDeAgua(), xs = N.de('tb_medicao', 'indicador_id', 'agua_l').filter(m => m.importacao_id && !por.has(m.data_medicao)); por.forEach((x, dia) => xs.push({medicao_id: null, indicador_id: 'agua_l', data_medicao: dia, valor: Math.round(x.ml / 10) / 100, registrada_em: new Date(x.ate).toISOString()})); return xs; };
  const emOrdem = ind => { const soma = ind === 'agua_l' && temAgua(); return uma('m:' + ind + (soma ? ':soma' : ''), () => (soma ? aguaPorDia() : N.de('tb_medicao', 'indicador_id', ind).slice()).sort(cmp('data_medicao'))); }, medicoes = ind => emOrdem(ind).slice();
  // Quantas medições há até o dia, numa lista em ordem de data.
  const ate = (ms, data) => { let a = 0, b = ms.length; while (a < b) { const m = (a + b) >> 1; if (ms[m].data_medicao <= data) a = m + 1; else b = m; } return a; };
  // As pesagens que entram na conta. Um número mais de 12% longe do valor do meio das outras de 10 dias antes e depois é erro de digitação: continua na lista da pessoa, mas não muda média, gasto nem aviso.
  const pesosAte = data => uma('p:' + data, () => {
    const todas = emOrdem('peso_kg'), ms = todas.slice(0, ate(todas, data)); let a = 0, b = 0;
    return ms.filter((m, i) => { const de = addDias(m.data_medicao, -10), fim = addDias(m.data_medicao, 10); while (ms[a].data_medicao < de) a++; while (b < ms.length && ms[b].data_medicao <= fim) b++;
      if (b - a < 4) return true; const meio = mediana(ms.slice(a, b).filter((x, j) => a + j !== i).map(x => +x.valor)); return Math.abs(+m.valor / meio - 1) <= R.pesoEstranho; });
  });
  // A pesagem do dia ficou fora da conta por parecer erro de digitação?
  const pesoEstranho = data => !!medicao('peso_kg', data) && !pesosAte(data).some(m => m.data_medicao === data);
  const medicao = (ind, data) => (ind === 'agua_l' ? emOrdem(ind) : N.de('tb_medicao', 'indicador_id', ind)).find(m => m.data_medicao === data) || null;
  const plano = () => N.linhas('tb_plano').find(p => !p.vigente_ate) || null;
  const treinos = () => { const p = plano(); return p ? N.de('tb_treino', 'plano_id', p.plano_id).slice().sort(cmp('ordem')) : []; };
  const treinoDoDia = data => { const p = plano(); if (!p) return null; const d = N.por('tb_plano_dia', p.plano_id, U.diaSemana(data)); return d ? N.por('tb_treino', d.treino_id) : null; };
  const prescricao = tid => N.de('tb_treino_exercicio', 'treino_id', tid).slice().sort(cmp('ordem'));
  // Se houver dois do mesmo dia, vale o que tem série feita.
  const sessaoDe = (tid, data) => { const xs = N.de('tb_sessao', 'data_sessao', data).filter(s => s.treino_id === tid); return (xs.length > 1 && xs.find(s => seriesDaSessao(s.sessao_id).some(feita))) || xs[0] || null; };
  const sessoesDoDia = data => N.de('tb_sessao', 'data_sessao', data);
  const exDaSessao = sid => N.de('tb_sessao_exercicio', 'sessao_id', sid).slice().sort(cmp('ordem'));
  const seriesDe = seid => N.de('tb_serie', 'sessao_exercicio_id', seid).slice().sort(cmp('ordem'));
  const feita = x => !!x.concluida_em && (x.repeticoes > 0 || x.tempo_segundos > 0 || x.distancia_m > 0);
  const deTrabalho = x => x.tipo_serie_id !== 'aquecimento';
  // Quantas séries foram feitas, no treino e por músculo: a série e os drops dela valem 1. A carga total continua somando os drops.
  const contaSeries = xs => xs.filter(x => feita(x) && deTrabalho(x) && x.tipo_serie_id !== 'drop').length;
  const seriesDaSessao = sid => [].concat.apply([], exDaSessao(sid).map(e => seriesDe(e.sessao_exercicio_id)));
  const feitasDaSessao = sid => seriesDaSessao(sid).filter(x => feita(x) && deTrabalho(x));
  const e1rm = x => (+x.carga_kg || 0) * (1 + (x.repeticoes || 0) / 30);
  const melhor = ss => ss.reduce((a, x) => e1rm(x) > e1rm(a) ? x : a);
  const mediana = xs => { const o = xs.slice().sort((a, b) => a - b); return o[Math.floor(o.length / 2)]; };
  const refeicoes = data => N.de('tb_refeicao', 'data_refeicao', data);
  const nutricao = data => { const r = refeicoes(data); return {n: r.length, kcal: soma(r.map(x => +x.kcal || 0)), prot: soma(r.map(x => +x.proteina_g || 0)), carb: soma(r.map(x => +x.carboidrato_g || 0)), gord: soma(r.map(x => +x.gordura_g || 0))}; };
  // Minutos de fôlego dentro dos treinos de um dia: [{tipos, min}]. Vale o tempo das séries feitas; na corrida com pausas andando, a caminhada entre os trotes também é exercício.
  // tipos = os de tb_cardio que podem ser a mesma atividade anotada à mão; null = qualquer um ("use o que tiver").
  const TIPOS_CARDIO = [[/^corrida-com-pausas/, ['corrida', 'caminhada']], [/^(corrida|tiros-de-corrida|tiros-na-subida)/, ['corrida']], [/^caminhada/, ['caminhada']], [/^bicicleta/, ['bike']], [/^eliptico/, ['eliptico']], [/^escada/, ['escada']], [/^(boxe-sombra|saco-de-pancada)/, ['luta_em_pe']], [/^rounds-de-luta/, ['luta_em_pe', 'luta_de_chao']], [/^(cardio-leve|tiros-no-cardio)$/, null]];
  function cardioDoTreino(data) {
    if (!g.CAT) return []; const out = [];
    sessoesDoDia(data).forEach(s => exDaSessao(s.sessao_id).forEach(se => { if (!g.CAT.folego(se.exercicio_id)) return; const xs = seriesDe(se.sessao_exercicio_id).filter(x => feita(x) && x.tempo_segundos > 0); if (!xs.length) return;
      const id = (g.CAT.doExercicio(se.exercicio_id) || {}).id || '', te = se.treino_exercicio_id && N.por('tb_treino_exercicio', se.treino_exercicio_id), t = TIPOS_CARDIO.find(x => x[0].test(id));
      out.push({tipos: t ? t[1] : [], min: (soma(xs.map(x => +x.tempo_segundos)) + (/^corrida-com-pausas/.test(id) && te ? (xs.length - 1) * (te.descanso_segundos || 0) : 0)) / 60}); }));
    return out.sort((a, b) => !a.tipos - !b.tipos);      // o que serve com qualquer tipo fica por último
  }
  // Minutos de cardio: o anotado à mão mais o feito nos treinos. A mesma atividade nos dois lugares, no mesmo dia, conta uma vez: vale a maior.
  function cardioMin(de, ate) {
    const dias = {}, dia = d => dias[d] = dias[d] || []; atividades(de, ate).forEach(c => dia(c.data_cardio).push({tipo: c.tipo_cardio_id, min: c.duracao_min, sobra: c.duracao_min}));
    N.linhas('tb_sessao').forEach(s => { if (s.data_sessao >= de && s.data_sessao <= ate) dia(s.data_sessao); });
    return soma(Object.keys(dias).map(d => { const mao = dias[d], doTreino = cardioDoTreino(d); return soma(mao.map(c => c.min)) + (doTreino.length ? Math.round(soma(casa(mao, doTreino))) : 0); }));
  }
  // Junta o anotado à mão (cada um com quanto ainda "sobra") com o feito no treino: devolve o que sobrou de cada parte do treino.
  const casa = (mao, doTreino) => doTreino.map(b => { let m = b.min; mao.forEach(c => { if (b.tipos && !b.tipos.includes(c.tipo)) return; const x = Math.min(m, c.sobra); m -= x; c.sobra -= x; }); return m; });
  // ---------- semana única: musculação, luta, corrida e esporte na mesma conta ----------
  // Cada atividade vale minutos x esforço de 1 a 10 (sRPE). É uma medida simples: boa em luta e corrida, fraca na musculação. Por isso ela só compara a pessoa com ela mesma e nunca muda carga sozinha.
  const atividades = (de, ate) => N.linhas('tb_cardio').filter(c => c.data_cardio >= de && c.data_cardio <= ate).sort((a, b) => cmp('data_cardio')(a, b) || cmp('registrado_em')(a, b));
  // O banco já conhece luta, esporte e esforço? (migração 018)
  const temAtividades = () => !!N.por('tb_tipo_cardio', 'luta_em_pe'), nomeAtividade = id => (N.por('tb_tipo_cardio', id) || {}).nome || 'Atividade';
  // Dias com 20 minutos ou mais de alguma atividade: contam para a sequência de semanas e para saber se a pessoa sumiu.
  const diasAtivos = (de, ate) => { const m = {}; atividades(de, ate).forEach(c => { m[c.data_cardio] = (m[c.data_cardio] || 0) + c.duracao_min; }); return new Set(Object.keys(m).filter(d => m[d] >= R.ativ.sequencia)); };
  const minutosDaSessao = s => { const m = s.iniciada_em && s.concluida_em ? Math.round(((new Date(s.concluida_em) - new Date(s.iniciada_em)) / 1000 - (s.pausa_segundos || 0)) / 60) : null; return m != null && m > 0 && m < 300 ? m : null; };
  // Tudo o que foi feito num dia: [{tipo: 'treino' ou 'atividade', nome, min, esforco, pontos}]. pontos null = falta o tempo ou o esforço. Esteira anotada à mão e feita no treino conta uma vez.
  function feitoNoDia(d) {
    const ts = sessoesDoDia(d).filter(s => feitasDaSessao(s.sessao_id).length).map(s => { const min = minutosDaSessao(s), e = s.esforco_percebido || null; return {tipo: 'treino', nome: (N.por('tb_treino', s.treino_id) || {}).nome || s.nome || 'Treino livre', min, esforco: e, pontos: min && e ? min * e : null}; });
    const xs = atividades(d, d), mao = xs.map(c => ({tipo: c.tipo_cardio_id, sobra: c.duracao_min})); if (xs.length && ts.length && ts.every(t => t.pontos != null)) casa(mao, cardioDoTreino(d));
    return ts.concat(xs.map((c, i) => ({tipo: 'atividade', id: c.tipo_cardio_id, linha: c, nome: nomeAtividade(c.tipo_cardio_id), min: c.duracao_min, esforco: c.esforco || null, pontos: c.esforco ? Math.round(mao[i].sobra * c.esforco) : null})));
  }
  const pontosDe = (de, ate) => { let t = 0; for (let d = de; d <= ate; d = addDias(d, 1)) t += soma(feitoNoDia(d).map(x => x.pontos || 0)); return t; };
  // A semana até o dia: os sete dias, a soma e como ela está perto do normal da pessoa, no mesmo trecho das 4 semanas anteriores. normal null = ainda sem base (menos de 3 semanas anotadas, ou começo da semana).
  function semanaUnica(data) {
    const A = R.ativ, seg = segundaDe(data), dias = Array.from({length: 7}, (_, i) => { const d = addDias(seg, i); return {data: d, itens: d <= data ? feitoNoDia(d) : []}; }), itens = [].concat.apply([], dias.map(x => x.itens)), pontos = soma(itens.map(x => x.pontos || 0));
    // Enquanto o dia não tem nada anotado, a comparação vai até ontem: de manhã, o treino da noite ainda não falta.
    const ate = feitoNoDia(data).length ? data : addDias(data, -1);
    const antes = diasEntre(seg, data) < 3 ? [] : Array.from({length: A.semanas}, (_, i) => -7 * (i + 1)).filter(k => !diasDePausa(addDias(seg, k), addDias(ate, k))).map(k => pontosDe(addDias(seg, k), addDias(ate, k))).filter(x => x > 0);
    const normal = antes.length >= A.minSemanas ? media(antes) : null, r = normal ? pontos / normal : null;
    return {seg, dias, pontos, semEsforco: itens.filter(x => x.pontos == null).length, normal, nivel: r == null ? null : r > A.acima ? 'acima' : r < A.abaixo ? 'abaixo' : 'normal'};
  }
  const ehPerna = exId => musculos(exId).some(m => +m.fator_volume === 1 && R.musculosPerna.includes(m.grupo_muscular_id));
  // O dia forte que ainda pesa nas pernas, de hoje ou de ontem: {data, nome, min, esforco}. null = nenhum. Corrida feita pelo plano também vale, com o esforço dado no fim do treino.
  function diaForte(data) {
    const A = R.ativ, forte = (min, e) => (e >= A.esforco && min >= A.min) || (e >= 5 && min * e >= A.pontos), xs = [];
    [data, addDias(data, -1)].forEach(d => {
      atividades(d, d).forEach(c => { if (A.perna.includes(c.tipo_cardio_id) && forte(c.duracao_min, c.esforco || 0)) xs.push({data: d, id: c.tipo_cardio_id, nome: nomeAtividade(c.tipo_cardio_id), min: c.duracao_min, esforco: c.esforco}); });
      const min = Math.round(soma(cardioDoTreino(d).filter(b => b.tipos && b.tipos.some(t => A.perna.includes(t))).map(b => b.min))), s = min >= A.min && sessoesDoDia(d).find(x => x.concluida_em && x.esforco_percebido && exDaSessao(x.sessao_id).some(se => g.CAT.folego(se.exercicio_id)));
      if (s && forte(min, s.esforco_percebido)) xs.push({data: d, nome: (N.por('tb_treino', s.treino_id) || {}).nome || s.nome || 'Corrida', min, esforco: s.esforco_percebido}); });
    return xs.sort((a, b) => b.min * b.esforco - a.min * a.esforco)[0] || null;
  }
  // ---------- pausa: doença, lesão, viagem ou férias ----------
  const pausas = () => N.linhas('tb_pausa'), pausa = data => pausas().filter(p => p.data_inicio <= data && data < p.data_volta).sort(cmp('data_volta')).pop() || null;
  const diasDePausa = (de, ate) => { if (!pausas().length) return 0; let n = 0; for (let d = de; d <= ate; d = addDias(d, 1)) if (pausa(d)) n++; return n; };
  const diasTreinados = (de, ate) => { const s = new Set(); N.linhas('tb_sessao').forEach(x => { if (x.data_sessao >= de && x.data_sessao <= ate && feitasDaSessao(x.sessao_id).length) s.add(x.data_sessao); }); return s; };
  const regioes = () => N.linhas('tb_regiao_monitorada').filter(r => r.ativo).map(r => Object.assign({nome: (N.por('tb_regiao_corporal', r.regiao_corporal_id) || {}).nome || r.regiao_corporal_id}, r));
  const musculos = exId => N.de('tb_exercicio_musculo', 'exercicio_id', exId);

  // ---------- histórico e força ----------
  function historico(exId, antes) {
    return N.de('tb_sessao_exercicio', 'exercicio_id', exId).map(se => {
      const s = N.por('tb_sessao', se.sessao_id); if (!s || (antes && s.data_sessao >= antes)) return null;
      const f = seriesDe(se.sessao_exercicio_id).filter(x => feita(x) && deTrabalho(x));
      return f.length ? {data: s.data_sessao, sessao_id: s.sessao_id, te: se.treino_exercicio_id || null, lugar: s.lugar_id || null, deload: !!s.eh_deload, segura: !!s.prontidao_aplicada || (!!s.perna_poupada && ehPerna(exId)), series: f} : null;
    }).filter(Boolean).sort(cmp('data'));
  }
  // Só as séries contadas em repetições (as de tempo e distância não têm força estimada). Sem os drops, que saem com menos carga de propósito.
  const comReps = (exId, antes, semDrop) => historico(exId, antes).map(h => Object.assign({}, h, {series: h.series.filter(x => x.repeticoes > 0 && !(semDrop && x.tipo_serie_id === 'drop'))})).filter(h => h.series.length);
  const contaAjuda = ex => registroDe(ex) === 'corpo_ajuda';   // a carga é o peso da ajuda: menos é melhor
  // Barra fixa e paralela: o que se levanta é o corpo mais o lastro. Mesmo peso de referência para todo o histórico, para emagrecer não virar queda.
  const registroDe = ex => ex.tipo_registro_id || ((g.CAT && g.CAT.doExercicio(ex.exercicio_id)) || {}).registro, ehCorpo = ex => g.CL ? g.CL.tipoDe(ex.exercicio_id) === 'corpo' : /^corpo_(reps|lastro)$/.test(registroDe(ex)) || ex.tipo_equipamento_id === 'peso_corporal';
  // Sem a pesagem que parece erro de digitação. A classificação da força usa esta mesma conta.
  const pesoRef = () => { const u = emOrdem('peso_kg').slice(-1)[0], m = u && pesosAte(u.data_medicao).slice(-1)[0], f = fase(); return m ? +m.valor : f && +f.peso_inicial_kg || 70; };
  // Alvo de cada série quando a rotina tem um por série (12, 10 e 8). Vazio = o alvo único do exercício vale para todas.
  const alvosDaRotina = te => te && te.treino_exercicio_id && !te.semAlvos ? N.de('tb_treino_serie', 'treino_exercicio_id', te.treino_exercicio_id).slice().sort(cmp('ordem')).filter(x => deTrabalho(x) && x.tipo_serie_id !== 'drop' && x.repeticoes_max != null) : [];
  const listaE = xs => xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : String(xs[0]);
  // Quanto tirar da carga na volta de uma pausa: conta a última vez que este exercício foi feito, até em semana leve.
  // fora = treinos que não contam (feitos num lugar com pouco peso): aí os dias são sem a carga, não sem o exercício.
  function retorno(exId, data, fora) {
    const hs = historico(exId, data), u = (fora && fora.size ? hs.filter(x => !fora.has(x.sessao_id)) : hs).pop(); if (!u) return null;
    const dias = diasEntre(u.data, data), c = R.retorno.find(x => dias >= x[0]); return !c ? null : g.GE && g.GE.rodizio(exId, u.data, data) ? {dias, pct: 0, rodizio: true} : {dias, pct: c[1]};
  }
  // Quem voltou de uma pausa há pouco e ainda está abaixo da carga de antes dela: devolve essa carga. Senão, null.
  function antesDaPausa(todas, ref, data) {
    for (let i = todas.length - 1; i > 0 && diasEntre(todas[i].data, data) <= R.retomada.dias; i--) if (diasEntre(todas[i - 1].data, todas[i].data) >= R.retorno[R.retorno.length - 1][0]) {
      const a = todas.slice(0, i).filter(x => !x.deload).pop() || todas[i - 1], c = mediana(a.series.map(x => +x.carga_kg || 0)); return c > ref ? c : null; }
    return null;
  }
  // Treino que acabou antes, com carga diferente em cada série (40, 50 e 60 kg): a série que não deu tempo vale a da última vez em que foi feita,
  // baixada na mesma proporção em que as feitas baixaram: quem volta mais leve de uma pausa não recebe a carga de antes dela. A carga levantada de verdade fica em feita_kg, para a tela.
  // Sem isso a última carga feita, menor, tomava o lugar da mais pesada. Devolve só as que faltaram; com a mesma carga em todas não há o que completar.
  // alvo = quantas séries o treino tinha. Se aquela vez também acabou antes, ela é completada do mesmo jeito.
  function faltaram(antes, feitas, corpo, alvo) {
    let i = antes.length - 1; while (i >= 0 && (antes[i].deload || antes[i].series.length <= feitas.length)) i--; if (i < 0) return [];
    const ps = antes[i].series, todas = (ps.length < alvo ? ps.concat(faltaram(antes.slice(0, i), ps, corpo, alvo)) : ps).slice(0, alvo), n = feitas.length, extra = corpo || 0, kgs = xs => xs.map(x => +x.carga_kg || 0), cs = kgs(todas); if (!cs.some(c => c !== cs[0])) return [];
    const de = soma(cs.slice(0, n)) + extra * n, f = de > 0 ? Math.min(1, (soma(kgs(feitas)) + extra * n) / de) : 1; if (f === 1) return todas.slice(n);
    return todas.slice(n).map((x, k) => Object.assign({}, x, {carga_kg: Math.max(0, (cs[n + k] + extra) * f - extra), feita_kg: x.feita_kg == null ? cs[n + k] : x.feita_kg}));
  }
  // Treinos com menos peso porque o lugar não tinha mais (js/lugares.js). aqui = o lugar do treino de hoje.
  const presos = (hs, ex, aqui) => g.LU ? g.LU.presos(hs, ex.tipo_equipamento_id, aqui) : new Set();
  // Dupla progressão com autorregulação: o que fazer hoje neste exercício. "dia" é o modo do treino (T.modo): semana leve, carga segurada e sobra da semana.
  function proxima(te, data, exId, dia) {
    exId = exId || te.exercicio_id; dia = doExercicio(dia || {}, exId);
    const ex = (g.CAT ? g.CAT.linha(exId) : N.por('tb_exercicio', exId)) || {}, eq = N.por('tb_tipo_equipamento', ex.tipo_equipamento_id) || {incremento_kg: 2.5}, as = alvosDaRotina(te), sobra = sobraDe(te, dia);
    const alvo = k => { const a = as.length && as[Math.min(k, as.length - 1)]; return a ? {mn: a.repeticoes_min == null ? a.repeticoes_max : a.repeticoes_min, mx: a.repeticoes_max} : {mn: te.repeticoes_min, mx: te.repeticoes_max}; };
    const baixa = x => x.series.some((s, k) => s.repeticoes < alvo(k).mn), tudo = comReps(exId, data, true), onde = 'lugar' in dia ? dia.lugar : g.LU ? g.LU.atual() : null, fora = presos(tudo, ex, onde), todas = fora.size ? tudo.filter(x => !fora.has(x.sessao_id)) : tudo, pesadas = todas.filter(x => !x.deload);
    // Semana leve não serve de referência. Dia de carga segurada só serve se foi bem: abaixo da faixa num dia ruim não conta contra a pessoa.
    let h = pesadas.filter(x => !(x.segura && baixa(x))); if (!h.length) h = pesadas.length ? pesadas : todas;
    const lastro = registroDe(ex) === 'corpo_lastro' || (ehCorpo(ex) && h.length > 0 && h[h.length - 1].series.some(x => +x.carga_kg > 0)), inc = +eq.incremento_kg || (lastro ? R.passoLastro : 0), mn = te.repeticoes_min, mx = te.repeticoes_max, base = {faixa: [mn, mx], porLado: !!eq.carga_por_lado, ultima: h[h.length - 1] || null, sessoes: todas.length, sobra};
    if (!h.length) return Object.assign(base, ex.progressao_desligada ? {tipo: 'manual', carga: null, titulo: 'Sem sugestão', texto: 'A progressão automática está desligada neste exercício: a carga é sua.'}
      : {tipo: 'primeira', carga: null, titulo: 'Primeira vez', texto: 'Ache a carga que permite ' + (as.length ? alvo(0).mx : mx) + ' repetições com ' + sobra + ' de sobra. A partir da próxima sessão a carga vem calculada.'});
    const real = base.ultima, nAlvo = as.length || te.series_alvo, pr = g.CALC ? g.CALC.normaliza(N.pref('tb_preferencia_treino')) : null, grau = inc || R.passoLastro;
    const existe = x => { if (x.feita_kg == null) return x; const c = Math.min(x.feita_kg, Math.max(lastro || !(x.carga_kg > 0) ? 0 : grau, arred(x.carga_kg, grau))); return Object.assign({}, x, {carga_kg: g.CALC ? g.CALC.sugerida(c, {incremento_kg: grau}, pr, x.feita_kg) : c}); };      // a proporção cai num peso que se monta
    const resto = real.series.length < nAlvo ? faltaram(h.slice(0, -1), real.series, lastro ? pesoRef() : 0, nAlvo).map(x => Object.assign({}, existe(x), {por_fazer: true})) : [];
    const u = base.ultima = resto.length ? Object.assign({}, real, {series: real.series.concat(resto)}) : real, cargas = u.series.map(x => +x.carga_kg || 0), ref = mediana(cargas), reps = u.series.map(x => x.repeticoes);
    const topo = u.series.length >= nAlvo && reps.every((r, k) => r >= alvo(k).mx), abaixo = baixa(real), rir = media(real.series.filter(x => x.rir != null).map(x => x.rir));
    // O degrau é o da unidade da pessoa: em libras, somar em quilos e converter depois pulava um peso.
    const degrauDele = c => inc > 0 && g.CALC && g.CALC.degrau ? g.CALC.degrau(c, {incremento_kg: inc}, pr) : arred(c + Math.max(inc, arred(c * 0.025, inc)), inc);
    // Lugar com os pesos marcados (js/lugares.js): o degrau é o próximo peso que existe lá, não o do aparelho. No maior deles não há próximo, e LU.limita troca carga por repetição.
    const pesosDaqui = g.LU ? g.LU.limite(onde, ex.tipo_equipamento_id) : null, proximoDaqui = c => pesosDaqui && (pesosDaqui.xs ? pesosDaqui.xs.find(x => x > c + 0.05) || null : degrauDele(c) <= pesosDaqui.max + 0.05 ? degrauDele(c) : null), maisUm = c => proximoDaqui(c) || degrauDele(c), noMaior = !!pesosDaqui && !proximoDaqui(ref), saltoDaqui = !!pesosDaqui && cargas.some(c => maisUm(c) > degrauDele(c) + 0.05);
    const pedida = sobraDe(te, modo(u.data, N.por('tb_sessao', u.sessao_id)));      // a sobra que aquele treino pedia: numa semana de 3 de sobra, 3 é o combinado
    // Reduzir nunca sobe: sem degrau abaixo no aparelho, fica a mesma carga. No lastro, o corte é sobre o corpo mais o lastro.
    const corta = (c, pct) => { if (!(inc > 0) || !(c > 0)) return c; if (lastro) { const n = Math.max(0, Math.min(arred(c - inc, inc), arred((pesoRef() + c) * (1 - pct / 100) - pesoRef(), inc))); return g.CALC ? g.CALC.sugerida(n, {incremento_kg: inc}, pr, c) : n; } const n = Math.max(inc, arred(c * (1 - pct / 100), inc)); return n < c ? n : c > inc ? arred(c - inc, inc) : c; };
    // O próximo peso é um salto grande (5 → 10 kg)? Só sobe quem, pela última série, aguenta o mínimo da faixa com ele e ainda sobra 1 (a sobra do dia, se o salto passa de 20%). Senão ganha repetições antes, em vez de subir, falhar e descer.
    const corpoL = lastro ? pesoRef() : 0, aguenta = k => { const c = cargas[k] + corpoL, n = maisUm(cargas[k]) + corpoL, x = u.series[k], salto = (n / c - 1) * 100; return !(c > 0) || salto <= R.saltoGrande + 0.01 || 30 * (c * (1 + (x.repeticoes + (x.rir != null ? +x.rir : pedida)) / 30) / n - 1) + 1e-6 >= alvo(k).mn + (salto > 2 * R.saltoGrande ? Math.max(1, sobra) : 1); };
    const cTxt = c => lastro && !(c > 0) ? 'só o peso do corpo' : kg(c) + ' kg';
    // Com carga diferente em cada série, cada uma anda a partir da própria carga, com ou sem alvo por série.
    const escada = cargas.length > 1 && cargas.some(c => c !== cargas[0]), iguais = !as.length || as.every((a, k) => alvo(k).mx === alvo(0).mx && alvo(k).mn === alvo(0).mn), alvosTxt = listaE(as.map(a => a.repeticoes_max));
    const fim = (o, f) => { if (escada) o.cargas = cargas.map(f || (c => c)); o.aquecimento = ex.eh_composto && te.ordem === 1 && o.carga > 0 && inc > 0 ? R.aquecimento.map(a => [Math.max(inc, arred(o.carga * a[0], inc)), a[1]]) : []; return Object.assign(base, o); };
    if (ex.progressao_desligada) return fim({tipo: 'manual', carga: ref, titulo: 'Última carga', texto: 'A progressão automática está desligada neste exercício. Os números são os da última vez.'});
    const pausa = retorno(exId, data, fora), semIsto = pausa && fora.size && fora.has(tudo[tudo.length - 1].sessao_id) ? ' dias sem esta carga, treinando com menos peso. ' : ' dias sem este exercício. ';
    if (pausa && pausa.rodizio) return fim({tipo: 'manter', volta: pausa, folga: 1, carga: ref, titulo: 'De volta no rodízio', texto: 'Você seguiu treinando este músculo com outro exercício. ' + (escada ? 'Use as mesmas cargas' : ref > 0 ? 'Fique em ' + cTxt(ref) : 'Repita a última vez') + ' e pare com 1 repetição a mais de sobra.'});
    if (pausa && !(ref > 0 && inc > 0)) return fim({tipo: 'manter', volta: pausa, folga: 2, carga: ref, titulo: 'De volta', texto: pausa.dias + semIsto + 'Hoje pare com 1 ou 2 repetições a mais de sobra em cada série.'});
    if (pausa) { const nova = corta(ref, pausa.pct), menos = nova < ref; return fim({tipo: menos ? 'reduzir' : 'manter', volta: pausa, folga: menos ? 0 : 2, carga: nova, titulo: menos ? 'Volte com menos carga' : 'De volta', texto: pausa.dias + semIsto + (!menos ? 'Não há peso menor aqui: fique em ' + cTxt(ref) + ' e pare com 1 ou 2 repetições a mais de sobra.' : escada ? 'Hoje: ' + pausa.pct + '% a menos em cada série. A força volta rápido, e a carga sobe até ' + R.retomada.pct + '% por treino até chegar aonde estava.' : 'Hoje: ' + cTxt(nova) + ', no lugar de ' + kg(ref) + ' kg. A força volta rápido, e a carga sobe até ' + R.retomada.pct + '% por treino até chegar aonde estava.')}, c => corta(c, pausa.pct)); }
    if (dia.deload) return fim({tipo: 'manter', leve: true, folga: Math.max(1, sobra - pedida), carga: ref, titulo: 'Semana leve', texto: (escada ? 'Mesmas cargas, com ' : ref > 0 ? 'Mesma carga, ' + kg(ref) + ' kg, com ' : 'Com ') + 'metade das séries e ' + sobra + ' repetições de sobra. É para sair descansado.'});
    // Compara só o que foi feito nos dois treinos: com a carga subindo a cada série, a mediana já completada com as que faltaram fica sempre acima, e a carga nunca baixava (13M1).
    const p = h[h.length - 2], pRuim = abaixo && inc > 0 && ref > 0 && p && baixa(p) && mediana(p.series.map(x => +x.carga_kg || 0)) >= mediana(real.series.map(x => +x.carga_kg || 0));
    if (dia.segura && !pRuim) return fim({tipo: 'manter', folga: 1, carga: ref, titulo: 'Segure a carga hoje', texto: (escada ? 'Repita as cargas da última vez e deixe ' : ref > 0 ? 'Fique em ' + kg(ref) + ' kg e deixe ' : 'Deixe ') + sobra + ' repetições de sobra em cada série. A progressão volta no próximo treino.'});
    const antes = inc > 0 && ref > 0 && !abaixo && u.series.length >= nAlvo && (topo || (rir != null && rir >= pedida)) ? antesDaPausa(todas, ref, data) : null;
    if (antes && (!saltoDaqui || (maisUm(ref) <= antes + 0.05 && cargas.every((_, k) => aguenta(k))))) { const nova = Math.max(Math.min(antes, maisUm(ref)), Math.min(antes, arred(ref + Math.min((antes - ref) / 2, ref * R.retomada.pct / 100), inc))), f = nova / ref;
      // Nenhuma série sobe mais que um degrau ou os 10% da retomada: o salto da série do meio, num aparelho de degrau grande, levava a mais pesada além da carga de antes (13M2).
      return fim({tipo: 'subir', retomada: antes, carga: nova, titulo: 'Retomando a carga', texto: 'Antes da pausa eram ' + kg(antes) + ' kg. ' + (!escada && nova >= antes ? 'Hoje você volta a essa carga.' : 'Hoje: ' + (escada ? 'um pouco mais em cada série' : kg(nova) + ' kg') + ', e assim por diante até chegar lá.')}, c => c > 0 ? Math.min(Math.max(maisUm(c), arred(c * (1 + R.retomada.pct / 100), inc)), Math.max(arred(c * f, inc), maisUm(c) <= c * f ? maisUm(c) : c)) : c); }
    // Dentro do ciclo a sobra cai 1 e as repetições sobem 1: é o mesmo esforço, sem pedir força nova. Por isso o ciclo seguinte recomeça 1 repetição acima do anterior, a não ser que a pessoa tenha anotado menos sobra do que o combinado.
    const recomeca = folga => reps.map((r, k) => Math.max(Math.min(r, alvo(k).mn), Math.min(Math.max(r, alvo(k).mx), r - folga + (rir == null || rir >= pedida ? 1 : 0))));
    const sobrou = !abaixo && rir != null && inc > 0 && pedida < 4 && rir >= Math.max(3.5, pedida + R.proximaFolga), calma = dia.rir != null && sobra > pedida, mais = rir >= 3.5 ? 3 : Math.max(1, Math.min(3, Math.round((rir || 0) - sobra)));      // sobrou mais do que o pedido: a diferença vira repetição
    // 30 repetições e ainda sobram "4 ou mais": a conta não enxerga o limite, então vale tentar o peso seguinte, a não ser que ele já tenha falhado há pouco.
    // Num lugar de poucos pesos, quem não anota a sobra também tenta, depois de dois treinos seguidos em 30.
    const cheio = x => Math.min.apply(null, x.series.map(s => s.repeticoes)) >= R.repsTeto, tenta = topo && !(pesosDaqui && calma) && (rir >= 3.5 || (!!pesosDaqui && rir == null && !!p && cheio(p))) && cheio(u) && !todas.some(x => diasEntre(x.data, data) <= R.retomada.dias && baixa(x) && mediana(x.series.map(y => +y.carga_kg || 0)) >= maisUm(ref));
    if ((topo || sobrou) && inc > 0 && ref > 0 && !tenta && !cargas.every((_, k) => aguenta(k))) return fim(calma ? {tipo: 'manter', folga: sobra - pedida, reps: recomeca(sobra - pedida), carga: ref, titulo: 'Mesma carga, com folga', texto: 'Fique em ' + cTxt(ref) + ' e pare com ' + sobra + ' repetições de sobra. As repetições sobem nas próximas semanas do ciclo.'}
      : Math.min.apply(null, reps) >= R.repsTeto ? {tipo: 'manter', carga: ref, titulo: 'Mesma carga', texto: (noMaior ? 'Este é o maior peso em “' + onde.nome + '”' : 'O próximo peso ainda é um salto grande') + ', e mais de ' + R.repsTeto + ' repetições já não compensa. Fique em ' + cTxt(ref) + ', descendo mais devagar, ou troque ' + (noMaior ? 'o exercício.' : 'por um exercício com degraus menores.')}
      : {tipo: 'subir', mais, carga: ref, titulo: 'Mais repetições', texto: (noMaior ? 'Este é o maior peso em “' + onde.nome + '”. ' : escada ? 'O próximo peso ainda é um salto grande. ' : 'O próximo peso, ' + kg(maisUm(ref)) + ' kg, ainda é um salto grande. ') + (escada ? 'Fique com as mesmas cargas' : 'Fique em ' + cTxt(ref)) + ' e faça ' + (mais === 1 ? '1 repetição' : mais + ' repetições') + ' a mais por série' + (noMaior ? '.' : ': a carga sobe quando você aguentar.')});
    // Salto maior que o do aparelho: as repetições saem da força da última vez (Epley), com a sobra do dia, sem passar do alvo.
    const nasDaqui = saltoDaqui ? {reps: u.series.map((x, k) => Math.max(1, Math.min(alvo(k).mx, Math.floor(30 * (cargas[k] * (1 + (x.repeticoes + (x.rir != null ? +x.rir : pedida)) / 30) / maisUm(cargas[k]) - 1)) - sobra)))} : null;
    if (tenta && pesosDaqui && !noMaior && !escada && !cargas.every((_, k) => aguenta(k))) return fim(Object.assign({tipo: 'subir', carga: maisUm(ref), titulo: 'Experimente o próximo peso', texto: 'Você já faz ' + R.repsTeto + ' repetições com ' + cTxt(ref) + '. Experimente ' + kg(maisUm(ref)) + ' kg hoje, mesmo que saiam poucas repetições, e pare antes de falhar.'}, nasDaqui));
    if (topo && inc > 0) return fim(Object.assign({tipo: 'subir', carga: maisUm(ref), titulo: 'Suba a carga', texto: escada ? 'Você ' + (resto.length ? 'chegou ' + (iguais ? 'a ' + alvo(0).mx : 'ao alvo') + ' nas séries que fez' : 'fechou ' + (iguais ? 'todas as séries' : alvosTxt)) + '. Hoje: um degrau a mais em cada série.'
      : 'Você fechou ' + (iguais ? u.series.length + '×' + alvo(0).mx : alvosTxt) + ' com ' + cTxt(ref) + '. Hoje: ' + kg(maisUm(ref)) + ' kg' + (iguais ? ', de ' + alvo(0).mn + ' a ' + alvo(0).mx + ' repetições.' : ', com os mesmos alvos.')}, nasDaqui), maisUm);
    if (topo) return fim({tipo: 'subir', carga: ref, titulo: 'Mais repetições', texto: 'Topo da faixa batido e não há carga para subir: busque 1 a 2 repetições a mais por série.'});
    if (sobrou) return fim({tipo: 'subir', carga: maisUm(ref), titulo: 'Sobrou demais', texto: 'Média de ' + num(rir, 0) + ' repetições de sobra na última sessão. Hoje: ' + (escada ? 'um degrau a mais em cada série.' : kg(maisUm(ref)) + ' kg.')}, maisUm);
    const piso = iguais ? 'de ' + alvo(0).mn : 'do alvo';
    if (pRuim) { const nova = corta(ref, 10), ante = mediana(p.series.map(x => +x.carga_kg || 0)), base2 = 'Duas sessões seguidas abaixo ' + piso + (iguais ? ' repetições' : '') + (escada ? '' : ante !== ref ? ', a última com ' + kg(ref) + ' kg' : ' com ' + kg(ref) + ' kg') + '. ';
      if (!(nova < ref)) return fim({tipo: 'manter', carga: ref, titulo: 'Mesma carga', texto: base2 + 'Não há peso menor neste aparelho: mantenha ' + kg(ref) + ' kg e descanse mais entre as séries, ou troque o exercício.'});
      return fim({tipo: 'reduzir', carga: nova, titulo: 'Reduza a carga', texto: base2 + 'Hoje: ' + (escada ? '10% a menos em cada série' : cTxt(nova)) + ' para voltar à faixa.'}, c => corta(c, 10)); }
    const mantem = escada ? 'Mantenha as cargas e ' : 'Mantenha ' + kg(ref) + ' kg e ';      // o "Mantenha 0 kg e" do peso do corpo é retirado na tela (RT.dica)
    const folga = dia.rir != null ? sobra - pedida : 0;      // começo de ciclo: pede mais sobra do que o último treino, então não é hora de buscar repetição
    if (folga > 0 && !abaixo) return fim({tipo: 'manter', folga, reps: recomeca(folga), carga: ref, titulo: 'Mesma carga, com folga', texto: mantem + 'pare com ' + sobra + ' repetições de sobra. As repetições sobem nas próximas semanas do ciclo.'});
    if (abaixo) return fim({tipo: 'manter', carga: ref, titulo: 'Mesma carga', texto: 'Alguma série ficou abaixo ' + piso + '. ' + mantem + 'feche ' + (iguais ? 'pelo menos ' + alvo(0).mn + ' em todas.' : 'o alvo de cada uma.')});
    if (!iguais) return fim({tipo: 'manter', carga: ref, titulo: 'Mesma carga, mais repetições', texto: mantem + 'chegue a ' + alvosTxt + ' nas séries.'});
    return fim({tipo: 'manter', carga: ref, titulo: 'Mesma carga, mais repetições', texto: mantem + 'busque ' + Math.min(alvo(0).mx, Math.min.apply(null, reps) + 1) + ' ou mais em todas as séries.'});
  }

  // ---------- ciclo de semanas: a sobra diminui até a semana leve (deload), que fecha o ciclo ----------
  const temCiclo = () => N.tem('tb_ciclo'), ciclos = () => temCiclo() ? N.linhas('tb_ciclo').slice().sort(cmp('data_inicio')) : [], cicloAberto = () => ciclos().find(c => !c.data_fim) || null;
  function sobraDaSemana(c, semana) { const pes = c.semanas - 1, k = Math.min(semana, pes); return pes < 2 ? c.rir_inicial : Math.round(c.rir_inicial + (c.rir_final - c.rir_inicial) * (k - 1) / (pes - 1)); }
  // O ciclo que vale num dia: {linha, semana, total, leve (número da semana de deload), deload, acabou, rir}. null = nenhum.
  function ciclo(data) {
    const c = ciclos().filter(x => x.data_inicio <= data && (!x.data_fim || x.data_fim >= data)).pop(); if (!c) return null;
    const semana = Math.floor(diasEntre(c.data_inicio, data) / 7) + 1 - semanasParadas(c.data_inicio, data), total = c.semanas + (c.semanas_adiadas || 0), leve = c.deload_pulado ? null : total, deload = semana === leve, acabou = semana > total;
    return {linha: c, semana, total, leve, deload, acabou, rir: acabou ? null : deload ? R.sobraDeload : sobraDaSemana(c, semana), n: ciclos().indexOf(c)};
  }
  // Semana já passada com 4 dias ou mais de pausa não conta no ciclo: ele espera a pessoa voltar.
  function semanasParadas(ini, data) { if (!pausas().length) return 0; let n = 0; for (let s = ini; addDias(s, 7) <= data; s = addDias(s, 7)) if (diasDePausa(s, addDias(s, 6)) >= 4) n++; return n; }
  // Como o treino daquele dia é feito. Treino gravado guarda o próprio modo; sem ele, vale a semana do ciclo.
  function modo(data, s) { const c = ciclo(data), deload = s ? !!s.eh_deload : !!(c && c.deload); return {deload, segura: !!(s && s.prontidao_aplicada), perna: !!(s && s.perna_poupada), rir: deload ? R.sobraDeload : c && !c.acabou ? c.deload ? c.linha.rir_final : c.rir : null, ciclo: c && !c.acabou ? c : null, lugar: !g.LU ? null : s ? g.LU.doTreino(s) : g.LU.atual()}; }
  // Pernas poupadas por causa de um dia forte: nos exercícios de perna, o dia vale como carga segurada.
  const doExercicio = (m, exId) => m.perna && !m.segura && ehPerna(exId) ? Object.assign({}, m, {segura: true}) : m;
  const sobraDe = (te, m) => Math.min(5, (m.rir != null ? m.rir : te.rir_alvo) + (doExercicio(m, te.exercicio_id).segura && !m.deload ? 1 : 0));
  const fecha = (c, ate, extra) => { if (c.data_inicio > ate) N.apaga('tb_ciclo', c); else N.grava('tb_ciclo', Object.assign({}, c, {data_fim: ate}, extra)); };
  // De segunda a quarta o ciclo começa nesta semana; depois disso, na próxima segunda.
  const inicioCiclo = data => { const seg = segundaDe(data); return diasEntre(seg, data) <= 2 ? seg : addDias(seg, 7); };
  function abreCiclo(ini, semanas, extra) {
    const c = cicloAberto(); if (c) fecha(c, addDias(ini, -1), extra); const pes = semanas - 1;
    return N.grava('tb_ciclo', {ciclo_id: U.uuid(), data_inicio: ini, semanas, rir_inicial: Math.min(R.sobraCicloMax, R.sobraCiclo + Math.max(1, pes - 1)), rir_final: R.sobraCiclo, semanas_adiadas: 0, deload_pulado: false, data_fim: null});
  }
  // Tamanho do ciclo depois de c. O menor que a pessoa escolhe tem 4 semanas: menos que isso é a semana leve avulsa ou antecipada, e repetir esse tamanho dava semana leve a cada duas.
  const tamanhoDoProximo = c => c && c.semanas >= 4 ? c.semanas : 5;
  const comecaCiclo = (data, semanas) => abreCiclo(inicioCiclo(data), Math.max(2, Math.min(12, semanas)));
  function adiaDeload(data) { const c = ciclo(data); if (!c || c.acabou || c.linha.semanas_adiadas >= R.adiaMax) return false; N.grava('tb_ciclo', Object.assign({}, c.linha, {semanas_adiadas: (c.linha.semanas_adiadas || 0) + 1})); return true; }
  // Pular: esta semana deixa de ser a leve e vira a primeira de um ciclo novo.
  function pulaDeload(data) { const c = ciclo(data); if (!c || !c.deload) return false; abreCiclo(segundaDe(data), tamanhoDoProximo(c.linha), {deload_pulado: true}); return true; }
  // Deload nesta semana: encurta o ciclo em curso ou, sem ciclo, abre um que já está na semana leve.
  function deloadAgora(data) {
    const seg = segundaDe(data), c = ciclo(data);
    if (c && !c.acabou && c.semana >= 2) { const n = Math.min(12, c.semana); N.grava('tb_ciclo', Object.assign({}, c.linha, {semanas: n, semanas_adiadas: c.semana - n, deload_pulado: false})); }
    else { abreCiclo(addDias(seg, -7), 2); }
  }
  const encerraCiclo = data => { const c = cicloAberto(); if (c) fecha(c, addDias(data, -1)); };

  // ---------- CONTA ÚNICA DE FORÇA ----------
  // Todo lugar do app que diz que a força caiu (alerta, classe da Evolução, veredito da semana, treino contra o anterior) sai daqui: capacidades, entreTreinos, variacao e quedas. Um teste barra conta nova.
  // capacidades: uma linha por treino, com a melhor série e a sobra somada (a anotada ou, sem ela, a que a semana pedia). c é a força num número só: com o corpo na barra fixa, sem a ajuda na assistida, segundos ou metros quando não há repetições.
  function capacidades(exId, data, desde) {
    const ex = N.por('tb_exercicio', exId) || {exercicio_id: exId}, tipo = g.CL ? g.CL.tipoDe(exId) : ehCorpo(ex) ? 'corpo' : contaAjuda(ex) ? 'assistido' : 'carga', limite = data ? addDias(data, 1) : null;
    const ref = tipo === 'corpo' || tipo === 'assistido' ? pesoRef() : 0, h = tipo === 'tempo' || tipo === 'distancia' ? historico(exId, limite) : comReps(exId, limite), curtos = tipo === 'carga' || tipo === 'corpo' ? semAPesada(h, exId, ref) : null, fora = tipo === 'carga' ? presos(h, ex, null) : new Set();
    return h.filter(x => !desde || x.data > desde).map(x => { const c = tipo === 'tempo' || tipo === 'distancia' ? semReps(x, tipo) : capacidade(x, ex, tipo === 'assistido' ? k => Math.max(1, ref - k) : k => ref + k); return c && c.c > 0 ? Object.assign({data: x.data, sessao_id: x.sessao_id, leve: x.deload || fora.has(x.sessao_id) || !!curtos && curtos(x)}, c) : null; })
      .filter((x, i, xs) => x && !xs.some((y, j) => y && y.sessao_id === x.sessao_id && (y.c > x.c || (y.c === x.c && j < i))));      // o exercício duas vezes no mesmo treino vale um ponto só
  }
  // Ficou série por fazer e a que faltou era a mais pesada: o melhor do dia não mede a força. Conta como semana leve: não prova queda.
  // Se há 4 semanas ninguém faz a mais pesada, o treino mais curto virou o normal: a força passa a ser medida nele, e o que veio antes não se compara.
  function semAPesada(h, exId, corpo) {
    const topo = xs => Math.max.apply(null, xs.map(y => +y.carga_kg || 0)), porFazer = x => soma(N.de('tb_sessao_exercicio', 'sessao_id', x.sessao_id).filter(se => se.exercicio_id === exId).map(se => seriesDe(se.sessao_exercicio_id).filter(y => deTrabalho(y) && y.tipo_serie_id !== 'drop' && !feita(y)).length));
    const curto = (i, ini) => { const x = h[i], falta = x.deload ? 0 : porFazer(x); if (!falta) return false; const f = faltaram(h.slice(ini, i), x.series, corpo, x.series.length + falta); return f.length > 0 && topo(f) > topo(x.series) + 0.01; };
    let ini = 0; for (;;) { let i = h.length - 1, n = 0, ult = null; for (; i >= ini && (h[i].deload || curto(i, ini)); i--) if (!h[i].deload) { n++; ult = ult || h[i].data; }
      if (i < ini || n < R.curtos.min || diasEntre(h[i].data, ult) < R.curtos.dias) break; ini = i + 1; }
    return x => { const i = h.indexOf(x); return i < ini || curto(i, ini); };
  }
  // Tempo e distância não têm sobra: vale o que foi feito.
  function semReps(h, tipo) {
    const ss = h.series.map(x => { const carga = +x.carga_kg || 0, feito = tipo === 'tempo' ? +x.tempo_segundos || x.repeticoes || 0 : (+x.distancia_m || 0) * (carga || 1); return {serie: x, carga: tipo === 'tempo' ? carga : 0, total: feito, reps: feito, anotada: true, naFaixa: true, aberta: false, c: feito, feito}; });
    return ss.length ? ss.reduce((a, x) => x.c > a.c ? x : a) : null;
  }
  function capacidade(h, ex, peso) {
    const xs = h.series.filter(x => x.tipo_serie_id !== 'drop'); if (!xs.length) return null; const m = modo(h.data, N.por('tb_sessao', h.sessao_id));
    const se = N.de('tb_sessao_exercicio', 'sessao_id', h.sessao_id).find(x => x.exercicio_id === ex.exercicio_id), te = se && se.treino_exercicio_id && N.por('tb_treino_exercicio', se.treino_exercicio_id), pedida = sobraDe(te || {rir_alvo: 2}, m);
    const ss = xs.map(x => { const sobra = x.rir != null ? +x.rir : pedida, carga = peso(+x.carga_kg || 0), total = x.repeticoes + sobra; return {serie: x, carga, total, reps: x.repeticoes, anotada: x.rir != null, naFaixa: !te || !(x.repeticoes < te.repeticoes_min), c: carga * (1 + total / 30), feito: carga * (1 + x.repeticoes / 30), aberta: sobra >= R.sobraAberta}; });
    return ss.reduce((a, x) => x.c > a.c ? x : a);
  }
  // De um treino para outro, em %. Sem a sobra anotada nos dois, a queda tem de aparecer também no que foi feito: parar no número que o app pediu não é fraqueza.
  const entreTreinos = (a, x) => { const q = x.c / a.c; return (q >= 1 || (x.anotada && a.anotada) ? q : Math.min(1, Math.max(q, x.feito / a.feito))) * 100 - 100; };
  // Variação em %. Subir basta aparecer. Cair precisa de prova: duas sessões recentes perto do limite (sem a sobra anotada basta uma, se a outra não foi com folga), a última sem folga, abaixo de uma série antiga que tinha carga igual ou maior e repetições iguais ou maiores.
  // firme: a última também precisa estar perto do limite. Sem a sobra anotada, a queda tem de aparecer também nas repetições feitas (entreTreinos). Assim nem a sobra que o ciclo pede, nem a semana leve, nem a carga que o próprio app tirou passam por queda.
  function variacao(caps, data, firme) {
    const pes = caps.filter(x => !x.leve && x.data <= data && x.data > addDias(data, -49)), leves = caps.filter(x => x.leve && x.data <= data).map(x => x.data);      // semana leve não é queda
    const corte = addDias(data, -14), larga = leves.some(d => d > corte) ? addDias(data, -21) : corte, novas = pes.filter(x => x.data > corte), rec = pes.filter(x => x.data > larga), ant = pes.filter(x => x.data <= larga && x.data > addDias(larga, -28));
    if (!novas.length || !ant.length) return null; const topo = xs => Math.max.apply(null, xs.map(x => x.c)), mr = topo(rec), ma = topo(ant); if (mr >= ma) return (mr - ma) / ma * 100;
    // Dentro da faixa, "4 ou mais" e a carga menor sem sobra anotada dizem só "pelo menos isto": a pessoa parou no combinado, não no limite.
    const pesada = Math.max.apply(null, ant.map(x => x.carga)), sobrou = x => x.naFaixa && x.aberta, prova = x => !sobrou(x) && !(x.naFaixa && !x.anotada && x.carga < pesada - 0.01);
    if (rec.length < 2 || rec.filter(prova).length < (rec.every(x => x.anotada) || rec.some(sobrou) ? 2 : 1) || (firme ? !prova(rec[rec.length - 1]) : sobrou(rec[rec.length - 1]))) return null;
    // Contra cada sessão antiga vale a melhor das recentes. Um dia fora da curva não decide sozinho: com três ou mais antigas, a queda tem de aparecer contra duas; com três quedas ou mais, vale a segunda maior.
    const quedas = ant.map(a => rec.some(x => x.carga > a.carga + 0.01 || x.total > a.total) ? null : Math.max.apply(null, rec.map(x => entreTreinos(a, x)))).filter(v => v != null && v < 0).sort((a, b) => a - b);
    return quedas.length && !(quedas.length === 1 && ant.length > 2) ? quedas[quedas.length > 2 ? 1 : 0] : null;
  }
  // Quais exercícios caíram, e quanto: {id: variação}. Três ou mais juntos, vistos em 3 dias de treino: 5% cada um e pelo menos um com 6%. Um ou dois sozinhos, ou todos dos mesmos dois dias, podem ser só dias ruins: aí são 8%, com prova firme. Tempo e distância oscilam mais: o triplo.
  // Fôlego contado em tempo não entra: aquecimento fixo, dia leve e semana mais curta são do programa, não fraqueza.
  const semForca = exId => !!(g.CAT && g.CL && g.CL.tipoDe(exId) === 'tempo' && g.CAT.folego(exId));
  function quedas(data) {
    const v = N.linhas('tb_exercicio').filter(ex => !semForca(ex.exercicio_id)).map(ex => { const caps = capacidades(ex.exercicio_id, data, addDias(data, -49)), t = g.CL ? g.CL.tipoDe(ex.exercicio_id) : '', f = t === 'tempo' || t === 'distancia' ? 3 : 1, x = variacao(caps, data);
      return {id: ex.exercicio_id, v: x, grau: -x / f, firme: x != null && variacao(caps, data, true) != null, dias: caps.filter(c => !c.leve && c.data > addDias(data, -14)).map(c => c.data)}; }).filter(x => x.v != null && x.grau >= R.quedaForcaPct && !(g.CL && g.CL.voltando(x.id, data) >= R.retorno[R.retorno.length - 1][0]));      // depois da pausa em que o app já corta a carga, estar abaixo é esperado; falta mais curta não explica uma queda provada
    const juntos = v.length >= R.quedaForcaExercicios && v.some(x => x.grau >= R.quedaJuntosPct) && new Set([].concat.apply([], v.map(x => x.dias))).size >= 3, out = {};
    v.filter(x => juntos || (x.firme && x.grau >= R.quedaSozinhoPct)).forEach(x => { out[x.id] = x.v; }); return out;
  }
  // O conjunto está mesmo subindo? A melhor força das 2 últimas semanas contra as 4 anteriores, com a sobra somada, no exercício do meio da lista. Num ciclo a pessoa chega mais perto do limite toda semana: as repetições sobem sem a força subir, e até com ela caindo.
  function subindo(ids, data) {
    const corte = addDias(data, -14), topo = xs => Math.max.apply(null, xs.map(x => x.c));
    const vs = ids.map(id => { const caps = capacidades(id, data, addDias(data, -42)).filter(x => !x.leve), rec = caps.filter(x => x.data > corte), ant = caps.filter(x => x.data <= corte); return rec.length && ant.length ? (topo(rec) / topo(ant) - 1) * 100 : null; }).filter(v => v != null);
    return !vs.length || mediana(vs) >= -R.sobeFolgaPct;
  }
  // Força por exercício, com a variação dos últimos 14 dias contra os 28 anteriores e o recorde da semana. O platô é do CL.classe.
  function forca(data) {
    const out = [];
    N.linhas('tb_exercicio').forEach(ex => {
      const h = contaAjuda(ex) ? [] : comReps(ex.exercicio_id, addDias(data, 1)); if (!h.length) return;
      const b = h.map(x => ({data: x.data, e: e1rm(melhor(x.series)), s: melhor(x.series), deload: x.deload}));
      const ult = b[b.length - 1], antes = b.slice(0, -1), recorde = antes.length > 0 && ult.data > addDias(data, -7) && ult.e > Math.max.apply(null, antes.map(x => x.e)) + 0.01;
      out.push({id: ex.exercicio_id, nome: ex.nome, sessoes: b.length, atual: ult.e, melhorSerie: ult.s, ultimaData: ult.data, variacaoPct: variacao(capacidades(ex.exercicio_id, data, addDias(data, -49)), data), recorde, pontos: b});
    });
    return out.sort((a, b) => b.sessoes - a.sessoes);
  }
  // ---------- dor: o que ajustar no treino de hoje ----------
  function dor(data) {
    return regioes().map(r => {
      const reg = N.linhas('tb_registro_dor').filter(d => d.regiao_corporal_id === r.regiao_corporal_id && d.data_registro <= data && d.data_registro > addDias(data, -14));
      const s7 = reg.filter(d => d.data_registro > addDias(data, -7)), dia = s7.map(d => d.data_registro).sort().pop();
      return {id: r.regiao_corporal_id, nome: r.nome, pico7: s7.length ? Math.max.apply(null, s7.map(d => d.intensidade)) : null, agora: dia ? Math.max.apply(null, s7.filter(d => d.data_registro === dia).map(d => d.intensidade)) : null, altas14: reg.filter(d => d.intensidade >= R.dorAlta).length, ultima: reg.sort(cmp('data_registro')).pop() || null};
    });
  }
  // Vale a nota do último dia registrado: quando a dor baixa de 5, o treino volta ao original sozinho.
  // Nota 7 ou mais é dor forte: o app manda não fazer o que carrega a região.
  const doloridas = data => dor(data).filter(d => d.agora != null && d.agora >= R.dorAlta);
  function ajustesDor(tid, data) {
    const altas = doloridas(data).sort((a, b) => b.agora - a.agora), out = {}; if (!altas.length) return out;
    prescricao(tid).forEach(te => {
      const ex = N.por('tb_exercicio', te.exercicio_id) || {}, prim = musculos(te.exercicio_id).filter(m => +m.fator_volume === 1).map(m => m.grupo_muscular_id);
      altas.forEach(d => { if (out[te.treino_exercicio_id]) return; const forte = d.agora >= R.dorForte, a = R.afeta[d.id] || {pular: [], reduzir: []}, sabe = g.GE ? g.GE.exige(te.exercicio_id, d.id, forte) : null;      // o catálogo sabe o que carrega a região; sem ele, vale o grupo muscular
        const pula = prim.some(m => a.pular.includes(m)), pega = sabe != null ? sabe : pula || ((forte || ex.eh_composto) && prim.some(m => a.reduzir.includes(m))); if (!pega) return;
        const com = min1(d.nome) + ' com dor ' + d.agora + ' de 10.';
        out[te.treino_exercicio_id] = forte ? {tipo: 'parar', regiao: d.id, texto: 'Não faça hoje: ' + com} : pula ? {tipo: 'pular', regiao: d.id, texto: 'Pule hoje: ' + com} : {tipo: 'reduzir', regiao: d.id, texto: 'Faça 1 série a menos e sem forçar a amplitude: ' + com}; });
    });
    if (g.GE) g.GE.trocasDor(tid, out, altas);      // acrescenta o exercício que poupa a região
    Object.values(out).forEach(x => { if (x.tipo === 'parar') x.texto += x.troca ? ' Troque ou pule.' : ' Pule este exercício.'; });
    return out;
  }
  // ---------- volume semanal por grupo muscular ----------
  function volume(seg) {
    const fimS = addDias(seg, 6), feito = {}, plan = {}, p = plano();
    N.linhas('tb_sessao').filter(s => s.data_sessao >= seg && s.data_sessao <= fimS).forEach(s => exDaSessao(s.sessao_id).forEach(se => {
      const n = contaSeries(seriesDe(se.sessao_exercicio_id)); if (!n) return;
      musculos(se.exercicio_id).forEach(m => { feito[m.grupo_muscular_id] = (feito[m.grupo_muscular_id] || 0) + n * m.fator_volume; }); }));
    if (p) N.de('tb_plano_dia', 'plano_id', p.plano_id).forEach(d => prescricao(d.treino_id).forEach(te => musculos(te.exercicio_id).forEach(m => { plan[m.grupo_muscular_id] = (plan[m.grupo_muscular_id] || 0) + te.series_alvo * m.fator_volume; })));
    return N.linhas('tb_grupo_muscular').slice().sort(cmp('ordem')).map(gm => { const f = feito[gm.grupo_muscular_id] || 0;
      return {id: gm.grupo_muscular_id, nome: gm.nome, feito: f, planejado: plan[gm.grupo_muscular_id] || 0, min: gm.series_min_semana, max: gm.series_max_semana, status: f < gm.series_min_semana ? 'abaixo' : f > gm.series_max_semana ? 'acima' : 'na_faixa'}; });
  }
  // ---------- peso: média móvel, ritmo por regressão, previsão ----------
  // Reta pelas pesagens: b = kg por dia; ep = quanto essa inclinação ainda pode estar errada só pela oscilação da balança.
  function reta(pts) {
    const n = pts.length, mx = media(pts.map(p => p[0])), my = media(pts.map(p => p[1])), den = soma(pts.map(p => (p[0] - mx) * (p[0] - mx))); if (!den) return {b: 0, ep: 0};
    const b = soma(pts.map(p => (p[0] - mx) * (p[1] - my))) / den; return {b, ep: n > 2 ? Math.sqrt(soma(pts.map(p => { const r = p[1] - my - b * (p[0] - mx); return r * r; })) / (n - 2) / den) : 0};
  }
  const sinalDe = f => f ? (N.por('tb_tipo_fase', f.tipo_fase_id) || {sinal_peso: -1}).sinal_peso : 0;
  // Menor peso com IMC 18,5, o limite de baixo da faixa saudável para adultos (OMS). Sem argumento vale a altura do perfil; sem altura, null.
  function pesoMinimo(altura) { const a = altura === undefined ? +(perfil() || {}).altura_cm : +altura; return a > 0 ? Math.ceil(R.imcMinimo * a * a / 1000 - 1e-6) / 10 : null; }
  const abaixoDoMinimo = (alvo, altura) => { const m = pesoMinimo(altura); return m != null && +alvo < m; };
  // A meta salva fica abaixo do peso saudável: o app nunca pede para comer menos por causa dela. Quem está abaixo e quer ganhar segue com superávit.
  const metaBaixa = f => !!f && abaixoDoMinimo(f.peso_meta_kg);
  // A direção que a dieta segue de fato: emagrecer até uma meta baixa vira manter.
  const rumo = f => { const s = sinalDe(f); return s < 0 && metaBaixa(f) ? 0 : s; };
  const semDeficit = () => { const f = fase(); return metaBaixa(f) && !rumo(f); };
  // O dia em que a meta de peso da fase foi atingida, ou null. Vale a média de vários dias (e o valor do meio, para um número digitado errado não decidir), e continua valendo se o peso oscilar depois.
  const chegada = data => (caminho(data) || {}).dia || null;
  // {dia, longe}. longe = depois da meta batida, a média voltou mais de 3% para trás (ou, no ganho, passou mais de 3% dela); deixa de valer quando fica a menos de 1% da meta.
  const caminho = data => uma('c:' + data, () => {
    const f = fase(), sinal = sinalDe(f); if (!sinal) return null; const alvo = +f.peso_meta_kg, ms = pesosAte(data).filter(m => m.data_medicao >= f.data_inicio), passou = v => sinal < 0 ? v <= alvo : v >= alvo; let o = null;
    for (let i = R.chegada.pesagens - 1; i < ms.length; i++) {
      const v = variosDias(ms, i); if (!v) continue; if (!o) { if (passou(v.media) && passou(v.mediana)) o = {dia: ms[i].data_medicao, longe: false}; continue; }
      const volta = m => (sinal > 0 ? Math.abs(m - alvo) : m - alvo) / alvo * 100; if (!o.longe && volta(v.media) > R.saiuManter && volta(v.mediana) > R.saiuManter) o.longe = true; else if (o.longe && volta(v.media) < R.folgaManter) o.longe = false;
    }
    return o;
  });
  // Média e valor do meio da semana que termina na pesagem i, com 3 pesagens ou mais. null = pesagens espalhadas demais.
  function variosDias(ms, i) {
    const d = ms[i].data_medicao; let j = i; while (j > 0 && ms[j - 1].data_medicao > addDias(d, -7)) j--; j = Math.min(j, i - R.chegada.pesagens + 1);
    if (j < 0 || ms[j].data_medicao <= addDias(d, -R.chegada.dias)) return null; const vs = ms.slice(j, i + 1).map(m => +m.valor); return {media: media(vs), mediana: mediana(vs)};
  }
  // Desde quando o peso está abaixo do saudável para a altura, ou null. Entra pela média de vários dias e só sai 1% acima do limite, para a oscilação da balança não ligar e desligar.
  const abaixoDesde = data => { const v = vezAbaixo(data); return v && !v.fim ? v.ini : null; };
  // A última vez abaixo do saudável, {ini, fim}; fim null = ainda está.
  const vezAbaixo = data => uma('a:' + data, () => {
    const min = pesoMinimo(), ms = min == null ? [] : pesosAte(data); if (!ms.some(m => +m.valor < min)) return null; let o = null;
    for (let i = R.chegada.pesagens - 1; i < ms.length; i++) { const v = variosDias(ms, i); if (!v) continue; if ((!o || o.fim) && v.media < min && v.mediana < min) o = {ini: ms[i].data_medicao, fim: null}; else if (o && !o.fim && v.media >= min * (1 + R.voltaAoMinimoPct / 100)) o.fim = ms[i].data_medicao; }
    return o;
  });
  // Meta de perda batida ou peso abaixo do saudável: não há mais déficit a pedir. A tela mostra manutenção sem gravar nada nem encerrar a fase; isso continua só no toque.
  // Devolve {desde, kcal, alvo, cai}: kcal anda até 200 a cada 2 dias na direção do alvo, para cima ou para baixo, e nunca fica abaixo da linha gravada; o alvo é refeito de 7 em 7 dias. kcal null = a meta gravada já não tem déficit, ou é a que a pessoa digitou depois disso. cai = mesmo assim o peso segue caindo.
  // Quem voltou ao peso saudável continua na manutenção até escolher: a linha gravada antes disso ainda pediria déficit.
  const semPerder = data => uma('s:' + data, () => {
    const f = fase(), ml = metaLinha('kcal', data), s = sinalDe(f); if (!f || !ml || s > 0 || f.data_inicio > data) return null;
    const vez = vezAbaixo(data), magra = vez && (!vez.fim || (vez.fim > ml.vigente_desde && vez.fim > f.data_inicio)) ? vez.ini : null;
    const desde = [s < 0 ? chegada(data) : null, magra].filter(Boolean).sort()[0]; if (!desde) return null;
    const o = {desde, kcal: null, alvo: null, cai: false, pediu: null}; if (ml.origem_meta_id === 'usuario' && ml.vigente_desde >= desde) return o;
    const ini = ml.vigente_desde > desde ? ml.vigente_desde : desde, n = diasEntre(ini, data), piso = +ml.valor, vs = [], pediu = o.pediu = d => { const v = vs[diasEntre(ini, d)]; return v == null ? null : v; }; let v = piso, alvo = null;
    for (let i = 0; i <= n; i++) {
      if (i % 7 === 0) { const t = gastoSeguro(gastoCru(addDias(ini, i)), addDias(ini, i), pediu); if (t) alvo = Math.max(piso, arred(t, 50)); }
      if (alvo != null && i % R.diasPasso === 0 && (i || ml.vigente_desde < ini)) v += Math.max(-R.passoKcal, Math.min(R.passoKcal, alvo - v)); vs.push(v);
    }
    if (v <= piso) return o; o.alvo = alvo; o.kcal = v; o.cai = caindo(data, desde); return o;
  });
  // O gasto para não perder peso. Se a balança cai mais do que a anotação explica, falta comida no prato ou no registro: vale o que o app pediu nos mesmos dias, somado ao que o corpo perdeu. Assim quem anota só parte não recebe cada vez menos.
  // teto = o maior gasto aceito por esse caminho, em vezes o basal: quem come menos do que a meta e anota certo dá o mesmo sinal, e não pode receber cada vez mais.
  // Limite conhecido: depois da meta de perda, essa pessoa, anotando ou não, vê calorias acima do que gasta: até 795 se come 80% do pedido, 1.100 com 70% e 1.520 com 60%. Se passar a comer tudo, o app se corrige em cerca de 30 a 50 dias.
  function gastoSeguro(gt, data, dado, teto) {
    const t = gastoFirme(gt), x = gt.base === 'formula' && gt.balanca || (gt.base === 'adaptativo' && !gt.preliminar ? gt : null); if (!t || !x || x.kgDia == null) return t;
    const pediu = media(Array.from({length: x.janela}, (_, i) => { const d = addDias(data, -1 - i), v = dado && dado(d); if (v != null) return v; const m = metaLinha('kcal', d); return m ? +m.valor : null; }).filter(x => x != null)); if (pediu == null) return t;
    return Math.max(t, Math.min(pediu - x.kgDia * R.kcalPorKg, gt.formula ? gt.formula / 1.5 * (teto || R.gastoMax) : t));
  }
  // Queda que a oscilação da balança não explica, em até 28 dias e só depois que o déficit acabou.
  function caindo(data, desde) {
    const J = Math.max(R.janelaPeso, Math.min(28, diasEntre(desde, data))), ms = pesosAte(data).filter(m => m.data_medicao > addDias(data, -J)); if (ms.length < R.minPesagensRitmo) return false;
    const r = reta(ms.map(m => [diasEntre(ms[0].data_medicao, m.data_medicao), +m.valor])); return -(r.b + R.folgaBalanca * r.ep) * 700 / +ms[ms.length - 1].valor > 0.1;
  }
  // Quanto a balança andou por dia nos últimos 28 dias, em kg (b), e o erro dessa conta (ep). null = poucas pesagens para saber.
  function andou28(data) {
    const ms = pesosAte(data).filter(m => m.data_medicao > addDias(data, -28)); if (ms.length < R.minPesagensRitmo) return null;
    return reta(ms.map(m => [diasEntre(ms[0].data_medicao, m.data_medicao), +m.valor]));
  }
  function pesoBase(data) {
    const f = fase(), ms = pesosAte(data).map(m => ({data: m.data_medicao, peso: +m.valor}));
    if (!ms.length) return null;
    const m7 = (d, i) => { const de = addDias(d, -7), xs = []; for (; i >= 0 && ms[i].data > de; i--) xs.unshift(ms[i].peso); return media(xs); }, hoje7 = m7(data, ms.length - 1);      // i = última pesagem até o dia d
    return {ms, m7, atual: hoje7 != null ? hoje7 : ms[ms.length - 1].peso, diaFase: f ? diasEntre(f.data_inicio, data) + 1 : null, fase: f};
  }
  // O que a dieta combinada deve render em % por semana, na direção da fase, e se a pessoa está comendo o combinado.
  function esperado(data, b, sinal) {
    const gt = gastoCru(data), ks = Array.from({length: R.janelaPeso}, (_, i) => metaLinha('kcal', addDias(data, -1 - i))).filter(Boolean).map(m => +m.valor), kcal = media(ks); if (!gt.tdee || kcal == null) return {pct: null, segue: false, gt, kcal};
    // O que a pessoa comeu é comparado com a meta dos mesmos 14 dias: a janela do gasto é mais longa e pegaria a meta antiga.
    const kc = Array.from({length: R.janelaPeso}, (_, i) => nutricao(addDias(data, -1 - i))).filter(n => n.n).map(n => n.kcal), comeu = media(kc), registrou = kc.length >= R.minDiasDieta;
    return {pct: sinal * (kcal - gt.tdee) * 7 / R.kcalPorKg / b.atual * 100, segue: registrou && sinal * (comeu / kcal - 1) >= -R.folgaDieta, gt, kcal, comeu, registrou};
  }
  const peso = data => { const o = uma('w:' + data, () => contaPeso(data)); return o && Object.assign({}, o); };
  function contaPeso(data) {
    const b = pesoBase(data); if (!b) return null; const {ms, m7, atual, fase: f} = b, serie = ms.map((m, i) => ({data: m.data, peso: m.peso, media: m7(m.data, i)}));
    const jan = ms.filter(m => m.data > addDias(data, -R.janelaPeso)); let ritmoKg = null, ep = 0;
    if (jan.length >= R.minPesagensRitmo && diasEntre(jan[0].data, jan[jan.length - 1].data) >= 8) { const r = reta(jan.map(m => [diasEntre(jan[0].data, m.data), m.peso])); ritmoKg = -r.b * 7; ep = r.ep * 7; }
    const o = {serie, atual, ritmoKg, ritmoPct: ritmoKg != null ? ritmoKg / atual * 100 : null, status: 'sem_dados', previsao: null, pesagens7: ms.filter(m => m.data > addDias(data, -7)).length, diaFase: b.diaFase, fase: f, bateu: chegada(data), longe: !!(caminho(data) || {}).longe, baixa: metaBaixa(f), abaixo: abaixoDesde(data)}, sinal = rumo(f), indo = sinalDe(f);
    if (f && ritmoKg != null) {
      const pct = -sinal * o.ritmoPct, folga = R.folgaBalanca * ep / atual * 100;   // positivo = andando na direção da fase
      // "Rápido demais" pede prova: a conta de 14 dias só fica livre da água da primeira semana aos 21 dias, e a janela mais longa (até 28 dias, uma volta do ciclo menstrual) tem de concordar.
      const longa = ms.filter(m => m.data > addDias(data, -Math.min(28, Math.max(R.janelaPeso, o.diaFase - 7)))), sobe7 = longa.length >= R.minPesagensRitmo ? reta(longa.map(m => [diasEntre(longa[0].data, m.data), m.peso])).b * 700 / atual : 0;
      const firme = s => o.diaFase >= R.diasPreliminar && s * sobe7 > f.ritmo_max_pct_semana;
      if (!sinal || o.bateu) o.status = indo < 0 && !o.bateu && firme(-1) && o.ritmoPct - folga > f.ritmo_max_pct_semana ? 'rapido' : 'ok';
      else {      // com o déficit no limite, a dieta rende menos que o piso da fase: não se cobra mais do que ela pede, e a oscilação da balança não conta contra
        const e = esperado(data, b, sinal); o.segue = e.segue; o.dieta = e; o.piso = e.pct > 0 ? Math.min(f.ritmo_min_pct_semana, e.pct) : +f.ritmo_min_pct_semana;
        o.status = pct + folga < o.piso ? (o.diaFase > 14 ? 'lento' : 'comeco') : (pct - folga > f.ritmo_max_pct_semana && firme(sinal) && !o.baixa && !(sinal > 0 && o.abaixo)) ? 'rapido' : 'ok';      // quem está abaixo do peso saudável precisa ganhar: subir depressa não é erro
      }
      const falta = (atual - f.peso_meta_kg) * -sinal;
      if (sinal !== 0 && !o.bateu && falta > 0 && ritmoKg * -sinal > 0.05) o.previsao = addDias(data, Math.round(falta / Math.abs(ritmoKg) * 7));
    }
    if (f) { o.progresso = !indo || (o.bateu && !o.longe) ? 1 : Math.max(0, Math.min(1, (f.peso_inicial_kg - atual) / ((f.peso_inicial_kg - f.peso_meta_kg) || 1))); o.falta = Math.abs(atual - f.peso_meta_kg); }
    return o;
  }
  // ---------- gasto energético: adaptativo (dieta + peso) ou fórmula ----------
  const basal = (pesoKg, data) => { const pf = perfil(), sx = pf && N.por('tb_sexo_biologico', pf.sexo_biologico_id); return pf && pf.altura_cm && pf.data_nascimento && sx ? basalDe(pesoKg, +pf.altura_cm, Math.floor(diasEntre(pf.data_nascimento, data) / 365.25), sx.constante_tmb) : null; };
  const basalDe = (pesoKg, altura, idade, constante) => 10 * pesoKg + 6.25 * altura - 5 * idade + constante;      // Mifflin-St Jeor
  // A meta possível, de 50 em 50. Emagrecendo: abaixo do gasto, com no máximo 20% de déficit e nunca abaixo do basal; se isso não couber, manutenção.
  function metaPossivel(kcal, tdee, tmb, sinal) {
    if (!tdee) return {kcal: Math.max(arred(kcal, 50), tmb ? Math.ceil(tmb / 50) * 50 : 0)};
    if (sinal > 0) return {kcal: Math.max(arred(kcal, 50), tmb ? Math.ceil(tmb / 50) * 50 : 0)};
    if (!sinal) return {kcal: arred(kcal, 50)};
    const piso = Math.ceil(Math.max(tdee * (1 - R.deficitMaxPct / 100), tmb || 0) / 50) * 50, teto = Math.ceil(tdee / 50) * 50 - 50;
    if (piso > teto) return {kcal: Math.floor(tdee / 50) * 50, limite: 'manutencao'};
    const v = arred(kcal, 50); return v < piso ? {kcal: piso, limite: tmb > tdee * (1 - R.deficitMaxPct / 100) ? 'basal' : 'deficit'} : v > teto ? {kcal: teto, limite: 'gasto'} : {kcal: v};
  }
  const LIMITE = {manutencao: 'Não cabe déficit sem ficar abaixo do que o corpo gasta em repouso: fique na manutenção.', basal: 'Não desce mais porque é o que o corpo gasta em repouso.', deficit: 'Não desce mais porque o déficit para em 20% do gasto.', gasto: 'Não sobe mais para continuar abaixo do gasto.'};
  // Janela de 14 dias, que cresce até 56 com a fase (sem a primeira semana, que é água): quanto mais longa, menos a balança engana. Duas voltas de 28 dias quase anulam a água do ciclo menstrual.
  // gastoCru acredita na anotação. gasto, o que o app usa e mostra, também olha a balança (gastoSeguro); `anotado` guarda o número da anotação quando a balança pede mais.
  const gastoCru = data => uma('g:' + data, () => contaGasto(data));
  const gasto = data => Object.assign({}, uma('G:' + data, () => {
    const gt = gastoCru(data), sp = semPerder(data);
    if (gt.base === 'formula' && gt.balanca && (sp || !rumo(fase()) && (perdaFirme(data) || acimaDaFormula(gt, data)))) return Object.assign({}, gt, gt.balanca, {base: 'balanca', confianca: 'média', preliminar: false, tdee: arred(gastoSeguro(gt, data, sp && sp.pediu), 10)});
    if (gt.base !== 'adaptativo' || gt.preliminar) return gt; const t = arred(gastoSeguro(gt, data, sp && sp.pediu, !sp && rumo(fase()) < 0 ? R.gastoMaxPerda : R.gastoMax), 10); return t > gt.tdee ? Object.assign({}, gt, {tdee: t, anotado: gt.tdee}) : gt;
  }));
  // Quem se pesa e quase não anota a comida: a balança de 28 a 56 dias diz se o pedido basta. Só serve para subir acima da fórmula e para desfazer essa subida. Abaixo da fórmula não baixa: sem anotação não dá para separar quem gasta pouco de quem come além do pedido. Na queda, desconta metade do erro da conta, para a oscilação não virar comida.
  function soBalanca(data, J) {
    if (J < 28) return null; const ms = pesosAte(data).filter(m => m.data_medicao > addDias(data, -1 - J)); if (ms.length < R.minPesagensRitmo) return null;
    const ps = ms.map(m => [diasEntre(ms[0].data_medicao, m.data_medicao), +m.valor]); if (ps[ps.length - 1][0] < 21) return null;
    const r = reta(ps); return {janela: J, kgDia: r.b < 0 ? Math.min(0, r.b + r.ep / 2) : r.b, erro: r.ep * R.kcalPorKg};
  }
  // Na manutenção, a balança só pede mais comida quando a perda se sustenta. Água do ciclo, gripe e balança nova mexem no número sem mudar o corpo: a perda precisa aparecer na média de 14 dias, longe do peso a manter, e nas duas metades da janela.
  function perdaFirme(data) {
    const f = fase(); if (!f) return false; const alvo = +f.peso_meta_kg, ms = pesosAte(data).filter(m => m.data_medicao >= f.data_inicio), de = n => ms.filter(m => m.data_medicao > addDias(data, -n)), q = de(14).map(m => +m.valor); if (q.length < 2) return false;
    const m14 = media(q), pc = (alvo - m14) / alvo * 100;
    if (pc < R.perdaManter) return false; if (pc >= R.perdaClara || m14 < pesoMinimo()) return true;
    const cai = xs => xs.length >= 3 && reta(xs.map(m => [diasEntre(xs[0].data_medicao, m.data_medicao), +m.valor])).b < -R.perdaMinPct * alvo / 700;
    return cai(de(R.metadePerda)) && cai(de(2 * R.metadePerda).filter(m => m.data_medicao <= addDias(data, -R.metadePerda)));
  }
  // Até onde uma subida pode ser desfeita: a fórmula no peso que a pessoa quer manter.
  const pisoManter = (gt, data) => { const b = basal(+fase().peso_meta_kg, data); return arred(b ? b * 1.5 : gt.formula, 50); };
  const acimaDaFormula = (gt, data) => { const m = fase() && metaLinha('kcal', data); return !!m && +m.valor > pisoManter(gt, data); };
  function contaGasto(data) {
    const p = pesoBase(data), fimJ = addDias(data, -1), longa = p && p.diaFase != null ? Math.max(R.janelaPeso, Math.min(R.janelaGasto, p.diaFase - 7)) : R.janelaPeso;
    const le = J => { const ini = addDias(fimJ, 1 - J), kc = []; for (let i = 0; i < J; i++) { const n = nutricao(addDias(ini, i)); if (n.n) kc.push(n.kcal); }
      return {J, kc, ps: pesosAte(data).filter(m => m.data_medicao >= ini).map(m => [diasEntre(ini, m.data_medicao), +m.valor])}; };
    const serve = x => x.kc.length >= R.minDiasDieta * x.J / R.janelaPeso && x.ps.length >= 8 * x.J / R.janelaPeso && x.ps[x.ps.length - 1][0] - x.ps[0][0] >= x.J - 4;
    let w = le(longa); [28, R.janelaPeso].forEach(J => { if (w.J > J && !serve(w)) w = le(J); });
    const {kc, ps, J} = w, o = {diasDieta: kc.length, pesagens: ps.length, ingestao: media(kc), janela: J, registrou: kc.length >= R.minDiasDieta * J / R.janelaPeso}, tmb = p && basal(p.atual, data);
    if (serve(w)) {
      const r = reta(ps), tdee = Math.max(tmb || 1200, Math.min(6000, o.ingestao - r.b * R.kcalPorKg));
      return Object.assign(o, {tdee: arred(tdee, 10), base: 'adaptativo', confianca: kc.length >= 12 * J / R.janelaPeso && ps.length >= 11 * J / R.janelaPeso ? 'alta' : 'média', erro: r.ep * R.kcalPorKg, kgDia: r.b, formula: tmb ? arred(tmb * 1.5, 10) : null, preliminar: !!(p && p.diaFase != null && p.diaFase < R.diasPreliminar)});
    }
    if (tmb) return Object.assign(o, {tdee: arred(tmb * 1.5, 10), base: 'formula', formula: arred(tmb * 1.5, 10), confianca: 'baixa', preliminar: true, balanca: soBalanca(data, longa)});
    return Object.assign(o, {tdee: null, base: 'sem_dados', confianca: null, preliminar: true});
  }
  // Com menos de 3 semanas de fase, água e balança ainda enganam: vale a fórmula.
  const gastoFirme = gt => gt.base === 'adaptativo' && gt.preliminar && gt.formula ? gt.formula : gt.tdee;
  // Meta de manutenção: o gasto. Para baixo anda no máximo um passo por vez, como todo ajuste.
  const kcalManter = (gt, atual) => { const t = gastoFirme(gt); return t ? Math.max(arred(t, 50), atual ? atual - R.passoKcal : 0) : null; };
  // Para mexer na dieta, janela curta pesa menos: com 14 dias a fórmula ainda vale mais da metade; com 28, um quarto; com 56, quase nada.
  function gastoAjuste(gt) { const w = gt.janela * gt.janela / (gt.janela * gt.janela + R.pesoFormula); return gt.formula ? arred(gt.tdee * w + gt.formula * (1 - w), 10) : gt.tdee; }
  // O mínimo de calorias que o cardápio do dia pode somar. Emagrecendo: o basal ou 20% abaixo do gasto, o que for maior. Com a dieta segurada na manutenção (meta batida, meta ou peso abaixo do saudável), a própria meta: ali não há déficit nenhum a aceitar.
  function pisoKcal(data) {
    const m = meta('kcal', data), p = peso(data), b = p && basal(p.atual, data); if (semDeficit() || (semPerder(data) || {}).kcal || (p && pesoMinimo() && p.atual < pesoMinimo())) return Math.max(m || 0, b || 0);
    const gt = gasto(data), t = rumo(fase()) < 0 && (gt.base === 'adaptativo' ? gastoAjuste(gt) : gt.tdee); return Math.max(b || 0, t ? t * (1 - R.deficitMaxPct / 100) : 0);
  }
  const meioRitmo = f => (+f.ritmo_min_pct_semana + +f.ritmo_max_pct_semana) / 200;
  // Abaixo do peso saudável o app nunca manda comer menos, em nenhuma fase.
  function ajusteCalorias(data) { const a = contaAjuste(data); return a && a.sugerida < a.atual && peso(data).abaixo ? null : a; }
  function contaAjuste(data) {
    const f = fase(), p = peso(data), ml = metaLinha('kcal', data); if (!f || !p || !ml) return null;
    if (p.bateu || (semPerder(data) || {}).kcal) return null;      // meta batida ou peso baixo demais: a dieta já está segurada na manutenção e espera a escolha da pessoa
    const atual = +ml.valor, sinal = rumo(f), gt = gasto(data), volta = gt.base === 'balanca' && !sinal && !p.baixa, tmb = basal(p.atual, data), recente = diasEntre(ml.vigente_desde, data) < R.diasEntreAjustes, ruido = Math.max(R.minAjuste, Math.min(R.passoKcal, 2 * (gt.erro || 0)));      // diferença menor que o erro da conta não é motivo para mexer na dieta
    // Meta abaixo do peso saudável: as calorias ficam na manutenção. Sobem se faltar comida e só descem se o peso passou do que era e segue subindo, sempre de 200 em 200 e nunca abaixo do gasto.
    if (p.baixa && !sinal) {
      const t = gastoFirme(gt), k = t && arred(t, 50), ref = Math.max(+f.peso_inicial_kg, pesoMinimo()), dias = diasEntre(ml.vigente_desde, data); if (!k) return null;
      if (!recente && !gt.preliminar && gt.kgDia > (gt.erro || 0) / R.kcalPorKg && p.atual > ref * (1 + R.folgaManter / 100) && atual - k >= ruido) return {atual, sugerida: Math.max(k, atual - R.passoKcal), motivo: 'O peso subiu de ' + num(+f.peso_inicial_kg) + ' para ' + num(p.atual) + ' kg, e o gasto estimado é de ' + num(k, 0) + ' kcal. A dieta continua na manutenção, sem déficit.', base: gt.base};
      return k - atual >= (recente ? R.minDesfaz : ruido) && (dias >= R.diasPasso || N.de('tb_meta', 'indicador_id', 'kcal').length === 1) ? {atual, sugerida: Math.min(k, atual + R.passoKcal), motivo: 'A meta de ' + kg(+f.peso_meta_kg) + ' kg fica abaixo do peso saudável para a sua altura, a partir de ' + kg(pesoMinimo()) + ' kg. Por isso a dieta fica na manutenção, sem déficit.', base: gt.base} : null;
    }
    // O peso voltou e passou do que a pessoa quer manter: a subida que a balança pediu é desfeita, sem esperar a diferença grande dos outros ajustes e nunca abaixo da fórmula.
    const m28 = volta && media(pesosAte(data).filter(m => m.data_medicao > addDias(data, -28)).map(m => +m.valor)), teto = f.peso_meta_kg * (1 + R.folgaManter / 100);
    if (volta && !recente && acimaDaFormula(gt, data) && gt.kgDia >= 0 && m28 >= teto && p.atual >= teto) {
      const k = Math.max(pisoManter(gt, data), Math.min(arred(gt.tdee, 50), atual - R.passoVolta), atual - R.passoKcal);
      return k < atual ? {atual, sugerida: k, motivo: 'O peso voltou e passou dos ' + kg(+f.peso_meta_kg) + ' kg que você quer manter. Com isso, a dieta volta para perto do gasto estimado.', base: gt.base} : null;
    }
    // Parado abaixo do peso saudável, com uma meta saudável: a balança já não cai, mas falta comida para voltar.
    if (volta && m28 && m28 < pesoMinimo() && p.atual < pesoMinimo() && diasEntre(ml.vigente_desde, data) >= R.diasDesfaz && gt.kgDia <= (gt.erro || 0) / R.kcalPorKg && atual + R.minAjuste <= gt.formula / 1.5 * R.gastoMax) return {atual, sugerida: arred(atual + R.minAjuste, 50), motivo: 'O peso está em ' + num(p.atual) + ' kg e não volta sozinho. Para a sua altura, o saudável começa em ' + kg(pesoMinimo()) + ' kg.', base: gt.base};
    const passo = v => Math.max(atual - R.passoKcal, Math.min(atual + R.passoKcal, v));
    const tdee = gt.base === 'adaptativo' ? gastoAjuste(gt) : gt.tdee, monta = (ideal, motivo) => { const x = metaPossivel(ideal, tdee, tmb, sinal), k = passo(x.kcal); return {atual, sugerida: k, motivo: motivo + (x.limite && k === x.kcal ? ' ' + LIMITE[x.limite] : ''), base: gt.base}; };
    // Meta de partida igual ou acima do gasto não emagrece: corrige sem esperar as semanas de ritmo, também de 200 em 200.
    const gf = gastoFirme(gt); if (sinal < 0 && gf && atual >= gf && N.de('tb_meta', 'indicador_id', 'kcal').length === 1 && !['ok', 'rapido'].includes(p.status)) return {atual, sugerida: passo(metaPossivel(gf - p.atual * meioRitmo(f) * R.kcalPorKg / 7, gf, tmb, sinal).kcal), motivo: 'A meta de ' + num(atual, 0) + ' kcal não fica abaixo do gasto estimado, ' + num(gf, 0) + ' kcal.', base: gt.base};
    if (recente || p.diaFase < R.diasPreliminar) return null;
    let sug = null, motivo = ''; const indo = Math.abs(p.ritmoPct || 0) < 0.005 ? 'Peso parado, ' : (p.ritmoPct > 0 ? 'Peso caindo ' : 'Peso subindo ') + num(Math.abs(p.ritmoPct || 0), 2) + '% por semana, ', contra = p.ritmoPct != null && sinal && -sinal * p.ritmoPct < 0;
    if (gt.base === 'adaptativo') {
      const alvoKg = p.atual * meioRitmo(f); sug = tdee + sinal * alvoKg * R.kcalPorKg / 7;
      motivo = 'Gasto estimado de ' + num(tdee, 0) + ' kcal (ingestão média de ' + num(gt.ingestao, 0) + ' kcal e variação do peso em ' + gt.janela + ' dias' + (gt.anotado && gt.tdee - gt.anotado >= R.minAjuste ? '; a balança indica que você come mais do que anota ou menos do que a meta' : '') + (gt.formula && gt.janela < 42 ? ', junto com a fórmula' : '') + ').' + (sinal ? ' A meta mira ' + num(alvoKg, 2) + ' kg por semana.' : '');
    } else if (gt.base === 'balanca' && !sinal) {
      sug = tdee; motivo = 'Gasto estimado de ' + num(tdee, 0) + ' kcal, pelas calorias da meta e pela variação do peso em ' + gt.janela + ' dias. Com a comida anotada, a conta fica mais certa.';
    } else if (p.status === 'rapido') { sug = atual - sinal * 150; motivo = indo + 'acima do teto de ' + num(f.ritmo_max_pct_semana, 2) + '%.'; }
    else if (p.status === 'lento') { sug = atual + sinal * 150; motivo = indo + (contra ? 'ao contrário da fase.' : 'abaixo do piso de ' + num(f.ritmo_min_pct_semana, 2) + '%.'); }
    if (sug == null) return null;
    const o = monta(passo(sug), motivo), dif = o.sugerida - atual, fora = p.atual - f.peso_meta_kg; if (p.baixa && dif < 0 || volta && dif > 0 && !perdaFirme(data)) return null;
    // A sugestão nunca vai contra a balança: só desce se o peso anda acima do que a fase quer, e só sobe se anda abaixo. Exceção: subir de uma meta abaixo do basal ou de um déficit que a própria balança mostra acima de 20%.
    if (sinal && gt.kgDia != null && !(dif > 0 && sinal < 0 && (atual < (tmb || 0) || -gt.kgDia * R.kcalPorKg > tdee * R.deficitMaxPct / 100)) && dif * (sinal * p.atual * meioRitmo(f) / 7 - gt.kgDia) <= 0) return null;
    // Quem anota mais do que come parece gastar mais do que gasta. No ganho e na manutenção, a dieta só sobe se a balança dos últimos 28 dias também mostra menos do que a fase quer.
    const a28 = dif > 0 && sinal >= 0 && andou28(data); if (a28 && a28.b + sinal * a28.ep > sinal * p.atual * meioRitmo(f) / 7) return null;
    // Desfazer o último ajuste pede uma diferença bem maior: senão a meta sobe e desce a cada duas semanas atrás da oscilação da balança.
    const penult = N.de('tb_meta', 'indicador_id', 'kcal').filter(m => m.vigente_desde < ml.vigente_desde).sort(cmp('vigente_desde')).pop(), vaiEVem = penult && ml.origem_meta_id === 'algoritmo' && (atual - penult.valor) * dif < 0 && (diasEntre(ml.vigente_desde, data) < R.diasDesfaz || Math.abs(metaPossivel(sug, tdee, tmb, sinal).kcal - atual) < R.minDesfaz);
    if (!sinal && (Math.abs(fora) < p.atual * R.folgaManter / 100 || fora * dif > 0)) return null;      // na manutenção manda o peso: perto da meta, ou já voltando para ela, fica como está
    return Math.abs(dif) >= ruido && !vaiEVem || (sinal < 0 && tdee && atual >= tdee && o.sugerida < atual) ? o : null;
  }
  // ---------- aderência (últimos 7 dias) e prontidão do dia ----------
  function aderencia(fim) {
    const ini = addDias(fim, -6), vale = 7 - diasDePausa(ini, fim), parte = v => vale === 7 ? v : Math.max(1, Math.round(v * vale / 7)); if (!vale) return {nota: null, partes: []};      // dia de pausa não é cobrado
    const w = R.pesosAderencia, mk = meta('kcal', fim), mp = meta('proteina_g', fim), dias = Array.from({length: 7}, (_, i) => addDias(ini, i)).filter(d => vale === 7 || !pausa(d)).map(nutricao);
    const partes = [
      {id: 'treinos', nome: 'Treinos', valor: diasTreinados(ini, fim).size, alvo: parte(meta('treinos_semana', fim) || 6)},
      {id: 'proteina', nome: 'Dias com proteína na meta', valor: mp ? dias.filter(d => d.n && d.prot >= mp * 0.9).length : 0, alvo: vale},
      {id: 'calorias', nome: 'Dias com calorias na meta', valor: mk ? dias.filter(d => d.n && Math.abs(d.kcal - mk) <= mk * 0.1).length : 0, alvo: vale},
      {id: 'cardio', nome: 'Minutos de cardio', valor: cardioMin(ini, fim), alvo: parte(meta('cardio_min_semana', fim) || 150)},
      {id: 'pesagens', nome: 'Pesagens', valor: medicoes('peso_kg').filter(m => m.data_medicao >= ini && m.data_medicao <= fim).length, alvo: parte(5)}
    ];
    partes.forEach(p => { p.pct = Math.min(1, p.alvo ? p.valor / p.alvo : 0); p.peso = w[p.id]; });
    return {nota: Math.round(soma(partes.map(p => p.pct * p.peso))), partes};
  }
  function prontidao(data) {
    let pts = 0; const motivos = [], sono = medicao('sono_h', data);
    if (sono && sono.valor < 6) { pts -= 2; motivos.push('dormiu ' + num(sono.valor) + ' h'); } else if (sono && sono.valor < 7) { pts -= 1; motivos.push('sono de ' + num(sono.valor) + ' h'); }
    dor(data).forEach(d => { if (d.ultima && d.ultima.data_registro >= addDias(data, -1) && d.ultima.intensidade >= R.dorAlta) { pts -= 2; motivos.push(min1(d.nome) + ' com dor ' + d.ultima.intensidade); } });
    if (diasTreinados(addDias(data, -7), addDias(data, -1)).size >= 7) { pts -= 1; motivos.push('7 dias seguidos de treino'); }
    const us = N.linhas('tb_sessao').filter(s => s.concluida_em && s.data_sessao < data && s.data_sessao >= addDias(data, -2)).sort(cmp('data_sessao')).pop();
    if (us && us.esforco_percebido >= 9) { pts -= 1; motivos.push('último treino com esforço ' + us.esforco_percebido); }
    const nivel = pts <= -3 ? 'baixa' : pts < 0 ? 'moderada' : 'boa';
    return {nivel, pontos: pts, motivos, conselho: nivel === 'baixa' ? 'Mantenha as cargas de hoje e deixe 1 repetição a mais de sobra em cada série.' : nivel === 'moderada' ? 'Treino normal, sem ir à falha.' : 'Dia para buscar a progressão indicada em cada exercício.'};
  }
  const semanaLeve = seg => N.linhas('tb_sessao').some(s => s.eh_deload && s.data_sessao >= seg && s.data_sessao <= addDias(seg, 6) && feitasDaSessao(s.sessao_id).length);
  // Semana cheia: 4 dias, ou 3 para quem treina 3 vezes ou menos.
  function semanasSeguidas(data) { const cheia = Math.max(3, Math.min(4, meta('treinos_semana', data) || 4)); let n = 0, seg = addDias(segundaDe(data), -7); while (n < 30 && diasTreinados(seg, addDias(seg, 6)).size >= cheia && !semanaLeve(seg)) { n++; seg = addDias(seg, -7); } return n; }

  // ---------- ponto zero: fase, calorias, proteína e água de partida para qualquer pessoa ----------
  function pontoZero(p, data) {
    const peso = +p.peso_kg, alvo = +p.peso_meta_kg, tipo = tipoPara(peso, alvo, +p.altura_cm || 0), ritmo = R.ritmoFase[tipo];
    const sx = N.por('tb_sexo_biologico', p.sexo_biologico_id), idade = p.data_nascimento ? Math.floor(diasEntre(p.data_nascimento, data || U.hoje()) / 365.25) : 30;
    const tmb = basalDe(peso, +p.altura_cm || 170, idade, sx ? sx.constante_tmb : 5), tdee = tmb * 1.5, sinal = tipo === 'cutting' ? -1 : tipo === 'bulking' ? 1 : 0;
    const kcal = metaPossivel(tdee + sinal * peso * (ritmo[0] + ritmo[1]) / 200 * R.kcalPorKg / 7, tdee, tmb, sinal).kcal;
    return {gasto: arred(tdee, 10), fase: {tipo_fase_id: tipo, ritmo_min_pct_semana: ritmo[0], ritmo_max_pct_semana: ritmo[1]},
      metas: {kcal, proteina_g: arred(tipo === 'cutting' ? R.protCutting * alvo : R.protBase * peso, 5), agua_l: Math.max(2, Math.min(4.5, arred(peso * 0.035, 0.5)))}};
  }
  // ---------- trocar de fase: só com o toque da pessoa, na meta atingida ou numa meta nova ----------
  // Emagrecer até abaixo do peso saudável não vira déficit: a meta fica salva, e a dieta, na manutenção.
  const tipoPara = (atual, alvo, altura) => Math.abs(alvo - atual) < 1 || (alvo < atual && abaixoDoMinimo(alvo, altura)) ? 'manutencao' : alvo < atual ? 'cutting' : 'bulking';
  function gravaMeta(ind, valor, data, origem, motivo) {
    const m = N.de('tb_meta', 'indicador_id', ind).find(x => x.vigente_desde === data);
    N.grava('tb_meta', {meta_id: m ? m.meta_id : U.uuid(), indicador_id: ind, valor, vigente_desde: data, origem_meta_id: origem, motivo: motivo || null, criado_em: m ? m.criado_em : U.agora()});
  }
  function trocaFase(nova, data) {      // fecha a atual na véspera; se ela começou hoje, muda a própria linha
    const f = fase(), hojeMesmo = f && f.data_inicio >= data; if (f && !hojeMesmo) N.grava('tb_fase', Object.assign({}, f, {data_fim: addDias(data, -1)}));
    const r = R.ritmoFase[nova.tipo_fase_id]; return N.grava('tb_fase', Object.assign({fase_id: U.uuid(), data_inicio: data, data_fim: null, ritmo_min_pct_semana: r[0], ritmo_max_pct_semana: r[1]}, nova, hojeMesmo ? {fase_id: f.fase_id, data_inicio: f.data_inicio} : null));
  }
  // Nada aqui grava sozinho: um aparelho com dados antigos desfaria a meta que a pessoa criou em outro.
  // O id sai do da fase que terminou: dois aparelhos que passam para manutenção criam a mesma linha.
  const idManter = f => U.uuidDe('manter:' + f.fase_id);
  // Meta batida e ainda sem escolha: o que a manutenção traria, {alvo, atual, kcal}. null = não há o que trocar.
  function virada(data) {
    const f = fase(); if (!f || f.data_inicio >= data || N.por('tb_fase', idManter(f)) || !chegada(data)) return null;
    const ml = metaLinha('kcal', data), sp = semPerder(data), manter = sp && sp.alvo || kcalManter(gasto(data), ml && +ml.valor); return {fase: f, longe: caminho(data).longe, alvo: caminho(data).longe ? arred(pesoBase(data).atual, 0.5) : +f.peso_meta_kg, atual: ml ? +ml.valor : null, kcal: manter && ml && metaBaixa(f) ? Math.max(manter, +ml.valor) : manter};
  }
  // Chamar só no toque da pessoa, depois de confereFase().
  function viraFase(data) {
    const v = virada(data); if (!v) return false;
    trocaFase({fase_id: idManter(v.fase), tipo_fase_id: 'manutencao', peso_inicial_kg: arred(pesoBase(data).atual, 0.1), peso_meta_kg: v.alvo}, data);
    if (v.kcal && v.kcal !== v.atual) gravaMeta('kcal', v.kcal, data, 'algoritmo', (v.longe ? 'Manter ' + kg(v.alvo) + ' kg' : 'Meta de ' + kg(v.alvo) + ' kg atingida') + ': a dieta passou para manutenção.'); return true;
  }
  // Antes de passar para manutenção, lê a conta de novo e vê se a fase ainda é a que estava na tela: 'igual', 'mudou', 'sem_rede' (não deu para conferir) ou 'outra_conta' (trocaram de conta na espera).
  // Só grave com 'igual': o que a pessoa de uma conta tocou nunca vale para a conta de outra.
  async function confereFase() {
    const dono = N.uid, marca = () => { const f = fase(); return f ? [f.fase_id, f.tipo_fase_id, +f.peso_meta_kg].join('|') : ''; }, era = marca();
    if (N.modo === 'nuvem') { const ok = await N.baixarNova(); if (N.uid !== dono) return 'outra_conta'; if (!ok) return 'sem_rede'; } return marca() === era ? 'igual' : 'mudou';
  }
  // O que uma meta nova traria: {tipo, baixo, nome, kcal, proteina_g, ritmo}. baixo = abaixo do peso saudável para a altura. null = falta peso ou o valor não serve.
  function previaMeta(alvo, data) {
    const p = pesoBase(data); if (!p || !(alvo >= 30 && alvo <= 300)) return null; const tipo = tipoPara(p.atual, alvo), tt = N.por('tb_tipo_fase', tipo), ritmo = R.ritmoFase[tipo], sinal = tt.sinal_peso, gt = gasto(data), t = gastoFirme(gt);
    const x = t ? metaPossivel(t + sinal * p.atual * (ritmo[0] + ritmo[1]) / 200 * R.kcalPorKg / 7, t, basal(p.atual, data), sinal) : null;
    return {tipo, baixo: abaixoDoMinimo(alvo), nome: tt.nome, atual: p.atual, ritmo, kcal: x ? x.kcal : null, limite: x && x.limite === 'manutencao' ? LIMITE.manutencao : null, proteina_g: arred(tipo === 'cutting' ? R.protCutting * alvo : R.protBase * p.atual, 5)};
  }
  function novaMeta(alvo, data) {
    const v = previaMeta(alvo, data); if (!v) return null; trocaFase({tipo_fase_id: v.tipo, peso_inicial_kg: arred(v.atual, 0.1), peso_meta_kg: alvo}, data);
    if (v.kcal) gravaMeta('kcal', v.kcal, data, 'algoritmo', 'Nova meta de peso: ' + kg(alvo) + ' kg.');
    const pr = metaLinha('proteina_g', data); if (!pr || pr.origem_meta_id !== 'usuario') gravaMeta('proteina_g', v.proteina_g, data, 'algoritmo', 'Nova meta de peso: ' + kg(alvo) + ' kg.');      // a que a pessoa digitou fica
    return v;
  }
  // ---------- bem-estar: as notas do check-in entram nas regras ----------
  function bemEstar(data) {
    const cks = N.linhas('tb_checkin_semanal').filter(c => c.data_inicio_semana <= data).sort(cmp('data_inicio_semana')).slice(-2), o = {semanas: cks.length, dims: {}};
    N.linhas('tb_dimensao_bem_estar').forEach(d => { const ns = cks.map(c => N.por('tb_checkin_resposta', c.checkin_semanal_id, d.dimensao_bem_estar_id)).filter(Boolean).map(r => r.nota);
      if (ns.length) o.dims[d.dimensao_bem_estar_id] = {nome: d.nome, media: media(ns), notas: ns}; });
    o.baixas = Object.keys(o.dims).filter(k => o.dims[k].notas.length === 2 && o.dims[k].notas.every(n => n <= R.bemEstarBaixo));
    o.recente = cks.length ? diasEntre(cks[cks.length - 1].data_inicio_semana, data) <= 13 : false;
    return o;
  }
  // ---------- composição corporal por fita: gordura (método da Marinha dos EUA), massa magra, FFMI, cintura/altura ----------
  const ultimaAte = (ind, data) => medicoes(ind).filter(m => m.data_medicao <= data).pop() || null;
  function gorduraPct(sexo, altura, cintura, pescoco, quadril) {
    if (!(altura > 0 && cintura > 0 && pescoco > 0)) return null; let v;
    if (sexo === 'feminino') { if (!(quadril > 0) || cintura + quadril - pescoco <= 0) return null; v = 495 / (1.29579 - 0.35004 * Math.log10(cintura + quadril - pescoco) + 0.22100 * Math.log10(altura)) - 450; }
    else { if (cintura - pescoco <= 0) return null; v = 495 / (1.0324 - 0.19077 * Math.log10(cintura - pescoco) + 0.15456 * Math.log10(altura)) - 450; }
    return v > 3 && v < 60 ? v : null;
  }
  function composicaoEm(data) {
    const pf = perfil(), ci = ultimaAte('cintura_cm', data); if (!pf || !pf.altura_cm || !ci) return null;
    const pe = ultimaAte('pescoco_cm', data), qu = ultimaAte('quadril_cm', data), pk = peso(ci.data_medicao), h = pf.altura_cm / 100;
    const o = {data: ci.data_medicao, cintura: +ci.valor, cinturaAltura: +ci.valor / pf.altura_cm, cinturaAlvo: arred(pf.altura_cm * R.cinturaAltura, 0.5), gorduraPct: null, peso: pk ? pk.atual : null};
    const g = pe ? gorduraPct(pf.sexo_biologico_id, +pf.altura_cm, +ci.valor, +pe.valor, qu ? +qu.valor : null) : null;
    if (g != null && pk) { o.gorduraPct = g; o.gorduraKg = pk.atual * g / 100; o.magraKg = pk.atual - o.gorduraKg; o.ffmi = o.magraKg / (h * h) + 6.1 * (1.8 - h); }
    return o;
  }
  function composicao(data) {
    const atual = composicaoEm(data), o = {atual, base: null, diasSemMedir: atual ? diasEntre(atual.data, data) : null, faltaPescoco: !!atual && atual.gorduraPct == null && !ultimaAte('pescoco_cm', data)};
    if (!atual) return o;
    const antiga = medicoes('cintura_cm').filter(m => m.data_medicao <= addDias(atual.data, -R.diasComparaMedida))[0], base = antiga ? composicaoEm(antiga.data_medicao) : null;
    if (base) { o.base = base; o.dias = diasEntre(base.data, atual.data); o.deltaCintura = atual.cintura - base.cintura;
      if (atual.peso != null && base.peso != null) o.deltaPeso = atual.peso - base.peso;
      if (atual.gorduraPct != null && base.gorduraPct != null) { o.deltaGordura = atual.gorduraKg - base.gorduraKg; o.deltaMagra = atual.magraKg - base.magraKg; o.fracaoMagra = o.deltaPeso < 0 && o.deltaMagra < 0 ? o.deltaMagra / o.deltaPeso : 0; } }
    return o;
  }
  // ---------- marcos de peso: de 5 em 5 kg entre o início e a meta ----------
  function marcos(data) {
    const p = peso(data), f = fase(), chegou = !!p && !!p.bateu && (!p.longe || sinalDe(f) * (p.atual - f.peso_meta_kg) >= 0); if (!p || !f || !rumo(f)) return [];      // na manutenção não há caminho a marcar
    const ini = +f.peso_inicial_kg, alvo = +f.peso_meta_kg, desce = alvo < ini, out = [];
    for (let m = desce ? Math.ceil(ini / 5) * 5 - 5 : Math.floor(ini / 5) * 5 + 5; desce ? m >= alvo : m <= alvo; m += desce ? -5 : 5) {
      if (m === ini) continue; const atingido = m === alvo ? chegou : desce ? p.atual <= m : p.atual >= m, falta = Math.abs(p.atual - m);
      out.push({kg: m, atingido, falta: atingido ? 0 : falta, previsao: !atingido && p.ritmoKg != null && (desce ? p.ritmoKg : -p.ritmoKg) > 0.05 ? addDias(data, Math.round(falta / Math.abs(p.ritmoKg) * 7)) : null, final: m === alvo});
    }
    if (!out.length || !out[out.length - 1].final) { const atingido = chegou; out.push({kg: alvo, atingido, falta: atingido ? 0 : Math.abs(p.atual - alvo), previsao: atingido ? null : p.previsao, final: true}); }
    return out;
  }
  // ---------- recordes: melhor força estimada e maior carga de cada exercício ----------
  function recordes(data) {
    return N.linhas('tb_exercicio').map(ex => { const h = contaAjuda(ex) ? [] : comReps(ex.exercicio_id, addDias(data, 1)), ss = [].concat.apply([], h.map(x => x.series.map(s => ({s, data: x.data})))).filter(x => +x.s.carga_kg > 0); if (!ss.length) return null;
      const b = ss.reduce((a, x) => e1rm(x.s) > e1rm(a.s) ? x : a), c = ss.reduce((a, x) => +x.s.carga_kg > +a.s.carga_kg || (+x.s.carga_kg === +a.s.carga_kg && x.s.repeticoes > a.s.repeticoes) ? x : a);
      return {id: ex.exercicio_id, nome: ex.nome, sessoes: h.length, forca: e1rm(b.s), serie: b.s, data: b.data, maiorCarga: c.s, dataCarga: c.data}; }).filter(Boolean).sort((a, b) => b.sessoes - a.sessoes || b.forca - a.forca);
  }
  // Dias desde o último treino, sem contar o de hoje. null para quem nunca treinou. Depois de uma semana inteira sem treino, o app chama de volta em vez de cobrar.
  function parado(data) { const u = Array.from(diasTreinados(addDias(data, -400), addDias(data, -1))).sort().pop(); return u ? diasEntre(u, data) : null; }
  // Quem está em pausa, ou lutou, correu ou jogou na semana, não sumiu.
  const sumiu = data => parado(data) > R.diasSumiu && !diasTreinados(data, data).size && !pausa(data) && !diasAtivos(addDias(data, -R.diasSumiu), data).size;
  // ---------- fechar a semana: o que falta de treino e cardio, e o que priorizar quando não cabe ----------
  function fecharSemana(data) {
    const seg = segundaDe(data), dom = addDias(seg, 6), fora = diasDePausa(seg, dom), parte = (v, passo) => fora ? Math.max(passo, Math.round(v * (7 - fora) / 7 / passo) * passo) : v, restam = diasEntre(data, dom) + 1 - diasDePausa(data, dom), mt = parte(meta('treinos_semana', data) || 6, 1), feitos = diasTreinados(seg, data), livres = Math.max(0, restam - (feitos.has(data) ? 1 : 0)), parou = pausa(data);
    const faltam = Math.max(0, mt - feitos.size), p = plano(), feitoPor = {}, pend = [];
    N.linhas('tb_sessao').filter(s => s.data_sessao >= seg && s.data_sessao <= data && feitasDaSessao(s.sessao_id).length).forEach(s => { feitoPor[s.treino_id] = (feitoPor[s.treino_id] || 0) + 1; });
    if (p) treinos().forEach(t => { const plan = N.de('tb_plano_dia', 'plano_id', p.plano_id).filter(d => d.treino_id === t.treino_id).length, f = feitoPor[t.treino_id] || 0; if (plan > f) pend.push({id: t.treino_id, nome: t.nome, feitos: f, pendentes: plan - f, ordem: t.ordem}); });
    pend.sort((a, b) => a.feitos - b.feitos || a.ordem - b.ordem);
    const cabem = faltam <= livres, prioridade = cabem ? [] : pend.slice(0, Math.max(0, livres)).map(x => x.nome);
    const mc = parte(meta('cardio_min_semana', data) || 150, 5), cm = cardioMin(seg, data), fezHoje = cardioMin(data, data) > 0, faltaC = Math.max(0, mc - cm), diasC = Math.max(1, restam - (fezHoje ? 1 : 0));
    const cardioHoje = faltaC && !fezHoje && !parou ? Math.min(60, Math.ceil(faltaC / diasC / 5) * 5) : 0, frases = [];
    if (parou) frases.push('Em pausa: nada a cumprir até ' + fmtData(addDias(parou.data_volta, -1)) + '.', cm ? 'Atividades da semana: ' + cm + ' min.' : 'Sem meta de cardio durante a pausa.');
    else frases.push(faltam && !feitos.size && sumiu(data) ? 'Comece por um treino curto. O resto da semana vem depois.' : !faltam ? 'Treinos da semana fechados: ' + feitos.size + ' de ' + mt + '.' : cabem ? (faltam === 1 ? 'Falta ' : 'Faltam ') + faltam + (faltam === 1 ? ' treino' : ' treinos') + ' em ' + livres + (livres === 1 ? ' dia' : ' dias') + '.'
      : livres > 0 ? 'Não cabem mais os ' + faltam + ' treinos que faltam em ' + livres + (livres === 1 ? ' dia' : ' dias') + '. Priorize ' + (prioridade.length > 1 ? prioridade.slice(0, -1).join(', ') + ' e ' + prioridade[prioridade.length - 1] : prioridade[0]) + ', que ' + (prioridade.length === 1 ? 'está mais atrasado' : 'estão mais atrasados') + ' na semana.' : 'A semana fechou com ' + feitos.size + ' de ' + mt + ' treinos.');
    if (!parou) frases.push(!faltaC ? 'Cardio da semana fechado: ' + cm + ' de ' + mc + ' min.' : cardioHoje ? 'Cardio: faltam ' + faltaC + ' min. ' + cardioHoje + ' min hoje ' + (cardioHoje >= faltaC ? 'fecham a meta.' : restam > 1 ? 'mantêm o ritmo para fechar no domingo.' : 'já ajudam. Na segunda a conta recomeça.') : 'Cardio: faltam ' + faltaC + ' min' + (restam > 1 ? ' em ' + (restam - 1) + (restam - 1 === 1 ? ' dia.' : ' dias.') : '.'));
    return {restam, livres, treinos: {feitos: feitos.size, meta: mt, faltam, cabem, prioridade, pendentes: pend}, cardio: {feito: cm, meta: mc, falta: faltaC, hoje: cardioHoje}, frases};
  }

  // ---------- por que parou: o que está mais longe do que devia nas últimas 4 semanas ----------
  function causaPlato(exId, data) {
    const C = R.causa, de = addDias(data, 1 - C.dias), F = [], semDado = [], p = plano();
    const naSemana = p ? soma(N.de('tb_plano_dia', 'plano_id', p.plano_id).map(d => prescricao(d.treino_id).filter(te => te.exercicio_id === exId).length)) : 0;
    const feitos = historico(exId, addDias(data, 1)).filter(h => h.data >= de).length, vale = C.dias - diasDePausa(de, data), vezes = naSemana * vale / 7, tDias = diasTreinados(de, data).size, tMeta = (meta('treinos_semana', data) || 0) * vale / 7;
    const fez = vezes ? feitos : tDias, devia = vezes || tMeta;
    if (devia && fez / devia * 100 < C.treinoPct) F.push({fator: 'treino', grau: 1 - fez / devia, texto: 'treino faltando, ' + fez + ' de ' + Math.round(devia) + (vezes ? ' vezes deste exercício' : ' treinos')});
    const so = medicoes('sono_h').filter(m => m.data_medicao >= de && m.data_medicao <= data).map(m => +m.valor);
    if (so.length < C.minSono) semDado.push('sono'); else if (media(so) < C.sonoH) F.push({fator: 'sono', grau: (C.sonoH - media(so)) / 2, texto: 'sono curto, média de ' + num(media(so)) + ' h'});
    const pe = peso(data), f = fase();
    if (!pe || pe.ritmoPct == null) semDado.push('peso'); else if (pe.ritmoPct >= C.pesoPct) F.push({fator: 'deficit', grau: pe.ritmoPct / ((f && +f.ritmo_max_pct_semana) || 1) / 2, texto: 'déficit de calorias, com o peso caindo ' + num(pe.ritmoPct, 1) + '% por semana'});
    const gm = (musculos(exId).find(m => +m.fator_volume === 1) || {}).grupo_muscular_id;
    if (gm) { const seg = segundaDe(data), vs = [1, 2, 3, 4].map(i => volume(addDias(seg, -7 * i)).find(x => x.id === gm)).filter(Boolean), m = vs.length ? media(vs.map(x => x.feito)) : null, v = vs[0];
      if (v && m < v.min && !(v.planejado >= v.min)) F.push({fator: 'volume', grau: (v.min - m) / v.min, texto: 'pouco volume, ' + num(m, 0) + ' séries de ' + v.nome.toLowerCase() + ' por semana para um mínimo de ' + v.min});
      else if (v && m > v.max) F.push({fator: 'volume', grau: (m - v.max) / v.max, texto: 'volume demais, ' + num(m, 0) + ' séries de ' + v.nome.toLowerCase() + ' por semana para um teto de ' + v.max}); }
    F.sort((a, b) => b.grau - a.grau); const top = F[0] || null, falta = semDado.length ? 'Sem registro de ' + listaE(semDado) + ', ' : '';
    return {fator: top && top.fator, fatores: F, semDado, texto: top ? 'O que mais pesa: ' + top.texto + '.' + (semDado.length ? ' ' + falta + 'essa parte fica sem resposta.' : '')
      : semDado.length ? 'Treino e volume estão em ordem. ' + falta + 'não sei dizer a causa.' : 'Treino, sono, peso e volume estão em ordem: troque o exercício por 4 semanas ou baixe 10% e reconstrua.'};
  }
  // ---------- veredito de uma semana fechada (seg = a segunda dela): uma frase com treinos, força e peso ----------
  // A parte do peso no resumo da semana: {n: 1, 0, -1 ou null, texto}. Perder abaixo do peso saudável nunca conta como ritmo certo.
  function pesoDaSemana(p, f) {
    if (p && f && p.abaixo && sinalDe(f) <= 0) return {n: p.ritmoPct > 0.1 ? -1 : 0, texto: 'peso abaixo do saudável para a sua altura'};
    if (!p || !f || p.ritmoPct == null || (p.baixa && !rumo(f) && p.status !== 'rapido')) return {n: null, texto: null};
    if (p.longe) return {n: 0, texto: 'peso ' + num(p.falta) + ' kg ' + (p.atual > f.peso_meta_kg ? 'acima' : 'abaixo') + ' da meta que você já tinha atingido'};
    if (p.bateu) return {n: 1, texto: 'meta de peso atingida'};
    return p.status === 'ok' ? {n: 1, texto: 'peso no ritmo da fase'} : p.status === 'rapido' ? {n: -1, texto: 'peso mudando rápido demais'} : p.status === 'comeco' ? {n: 0, texto: 'peso ainda no começo da fase'} : p.segue ? {n: 0, texto: 'peso andando devagar, com a dieta em dia'} : {n: -1, texto: 'peso mais devagar que o plano'};
  }
  function veredito(seg, data) {
    const fimS = addDias(seg, 6), f = fase(), algum = N.linhas('tb_sessao').some(s => s.data_sessao <= fimS && feitasDaSessao(s.sessao_id).length); if (!algum || (data && fimS >= data)) return null;
    const mt = meta('treinos_semana', fimS) || meta('treinos_semana', data) || 0, tr = diasTreinados(seg, fimS).size, cs = g.CL ? g.CL.classes(fimS).filter(c => ['avancando', 'estavel', 'parado', 'caindo'].includes(c.classe) && !semForca(c.id)) : [], n = k => cs.filter(c => c.classe === k).length;
    const sobe = n('avancando'), cai = n('caindo'), forcaN = !cs.length ? null : cai > sobe && cai >= Math.min(R.quedaForcaExercicios, cs.length) ? -1 : sobe > cai && sobe * 3 >= cs.length && subindo(cs.map(c => c.id), fimS) ? 1 : 0, p = peso(fimS), sabeP = !!(p && f && p.ritmoPct != null), pesoS = pesoDaSemana(p, f), pesoN = pesoS.n;
    const partes = [mt ? tr + ' de ' + mt + ' treinos' : tr + (tr === 1 ? ' treino' : ' treinos'), forcaN == null ? null : forcaN > 0 ? 'força subindo em ' + sobe + ' de ' + cs.length + ' exercícios' : forcaN < 0 ? 'força caindo em ' + cai + ' de ' + cs.length + ' exercícios' : 'força estável',
      pesoS.texto].filter(Boolean), falta = [forcaN == null ? 'da força (poucos treinos registrados)' : null, !sabeP ? 'do peso (poucas pesagens)' : null].filter(Boolean), frase = listaE(partes);
    const treinoN = !mt ? 0 : tr >= mt ? 1 : tr >= mt - 1 ? 0 : -1, nota = treinoN + (forcaN || 0) + (pesoN || 0), cego = forcaN == null && pesoN == null, leve = semanaLeve(seg);
    const nivel = !tr ? 'sem_treino' : cego ? 'sem_dados' : nota >= 2 ? 'boa' : nota >= 0 ? 'ok' : 'corrigir';
    return {nivel, treinos: treinoN, forca: forcaN, peso: pesoN, titulo: 'Semana passada: ' + {sem_treino: 'sem treino', sem_dados: 'cedo para dizer', boa: 'foi boa', ok: 'no caminho', corrigir: 'pede correção'}[nivel], texto: frase.charAt(0).toUpperCase() + frase.slice(1) + '.' + (falta.length ? ' Ainda não sei ' + falta.join(' nem ') + '.' : '') + (leve ? ' Foi a semana leve.' : ''),
      feitos: tr, meta: mt, subindo: sobe, caindo: cai, exercicios: cs.length, pesoTexto: pesoS.texto, falta};      // as peças da frase, para a Evolução responder com os mesmos números
  }

  // ---------- alertas: a fila do treinador ----------
  const DA_SEMANA = ['veredito_semana', 'volume_baixo', 'volume_alto', 'aderencia_treino', 'cardio_baixo'], COBRANCA = DA_SEMANA.concat(['ajuste_calorias', 'ritmo_lento', 'queda_forca', 'ciclo_treino', 'deload', 'retorno_treino', 'plato', 'proteina_baixa', 'pesagens_insuficientes', 'sono_baixo', 'fadiga_dieta', 'pausa_dieta', 'medidas_atrasadas']);
  function alertas(data) {
    const A = [], seg = segundaDe(data), ant = addDias(seg, -7), f = fase(), p = peso(data), sinal = rumo(f), dispensado = (r, c) => !!N.por('tb_alerta_dispensado', N.uid, r, c);
    // Em pausa, nada cobra treino, dieta ou registro. A semana passada com algum dia de pausa também não é cobrada depois. Dor, peso fora do saudável e meta batida continuam avisando.
    const parou = pausa(data), calado = regra => (parou && COBRANCA.includes(regra)) || (DA_SEMANA.includes(regra) && diasDePausa(ant, addDias(ant, 6)) > 0) || (regra === 'pesagens_insuficientes' && diasDePausa(addDias(data, -6), data) > 0);
    const add = (regra, chave, grav, titulo, texto, acao) => { if (!calado(regra) && !dispensado(regra, chave)) A.push({regra, chave, grav, titulo, texto, acao: acao || null}); };
    const semanaCheia = f && f.data_inicio <= ant;
    dor(data).forEach(d => { if (d.pico7 != null && d.pico7 >= R.dorAlta) add('dor_alta', d.id + ':' + seg, 'atencao', d.nome + ': dor ' + d.pico7 + ' de 10', (d.agora >= R.dorForte ? 'Não faça os exercícios que carregam essa região: no treino eles vêm com uma troca pronta ou marcados para pular. Dor assim pede avaliação de um médico ou fisioterapeuta.' : d.agora >= R.dorAlta ? 'No treino, os exercícios que carregam essa região vêm marcados, com uma troca quando existe, até a dor baixar de 5.' : 'A última nota baixou para ' + d.agora + ', e o treino voltou ao original.') + (d.altas14 >= 2 && !(d.agora >= R.dorForte) ? ' É a segunda nota alta em 14 dias: vale marcar o fisioterapeuta.' : '')); });
    const aj = ajusteCalorias(data);
    if (aj) add('ajuste_calorias', seg, 'atencao', 'Ajustar calorias para ' + num(aj.sugerida, 0) + ' kcal', aj.motivo, {tipo: 'meta', indicador: 'kcal', valor: aj.sugerida, motivo: aj.motivo});
    if (p && p.status === 'rapido' && (!aj || (sinal < 0 && aj.sugerida > aj.atual && p.diaFase >= 28))) add('ritmo_rapido', seg, 'atencao', sinal > 0 ? 'Peso subindo rápido demais' : 'Peso caindo rápido demais', 'Ritmo de ' + num(Math.abs(p.ritmoPct), 2) + '% por semana. Acima de ' + num(f.ritmo_max_pct_semana, 2) + '% ' + (sinal > 0 ? 'o que vem a mais é gordura.' : 'o risco é perder músculo.'));
    else if (!aj && p && p.status === 'lento' && p.diaFase > 14 && !p.segue) {      // quem come o combinado não é cobrado: se o peso não anda, quem muda é a meta de calorias
      const d = p.dieta, contra = -sinal * p.ritmoPct < -0.05, fugiu = d.registrou && d.kcal != null;
      add('ritmo_lento', seg, 'info', contra ? (sinal > 0 ? 'Peso caindo no ganho de massa' : 'Peso subindo no emagrecimento') : 'Peso quase parado', 'Ritmo de ' + num(Math.abs(p.ritmoPct), 2) + '% por semana' + (contra ? ', ao contrário da fase. ' : ', e a sua meta de calorias pede perto de ' + num(p.piso, 2) + '%. ')
        + (fugiu ? 'Você comeu em média ' + num(d.comeu, 0) + ' kcal, ' + (sinal > 0 ? 'abaixo' : 'acima') + ' da meta de ' + num(d.kcal, 0) + '.' : sinal > 0 ? 'Confira se você está comendo tudo o que o plano pede.' : 'Confira se todas as refeições estão entrando no registro.'));
    }
    const cairam = quedas(data), fo = forca(data), queda = fo.filter(x => cairam[x.id] != null);
    if (queda.length >= R.quedaForcaExercicios) add('queda_forca', seg, 'atencao', 'Força caindo em ' + queda.length + ' exercícios', queda.slice(0, 3).map(x => x.nome + ' ' + num(x.variacaoPct, 0) + '%').join(' · ') + '. ' + (sinal < 0 ? 'No emagrecimento isso pede mais sono ou um déficit menor.' : 'Confira o sono, a comida e se os treinos estão completos.'));
    const sem = semanasSeguidas(data), ci = ciclo(data), emCiclo = !!ci && !ci.acabou, caiu = queda.length >= R.quedaForcaExercicios + 1 && ![seg, ant, addDias(ant, -7)].some(semanaLeve);      // acabou de sair de uma: outra não resolve
    if (emCiclo && ci.deload) add('ciclo_treino', 'leve:' + ci.linha.ciclo_id + ':' + ci.leve, 'info', 'Semana leve do ciclo', 'Mesmas cargas, metade das séries e ' + R.sobraDeload + ' repetições de sobra. Se não for a hora, adie ou pule na tela de treino.');
    else if ((!emCiclo && sem >= R.semanasParaDeload) || caiu) add('deload', seg, 'info', 'Hora de uma semana de deload', (sem >= R.semanasParaDeload ? sem + ' semanas seguidas de treino. ' : 'A força caiu em ' + queda.length + ' exercícios. ') + 'Nesta semana: mesmas cargas, metade das séries, ' + R.sobraDeload + ' repetições de sobra.', temCiclo() ? {tipo: 'deload'} : null);
    if (ci && ci.acabou && !ci.linha.data_fim) { const n = tamanhoDoProximo(ci.linha), igual = n === ci.linha.semanas;
      add('ciclo_treino', 'fim:' + ci.linha.ciclo_id, 'info', igual ? 'Ciclo de ' + ci.total + ' semanas fechado' : 'Semana leve feita', igual ? 'Outro igual começa com mais sobra e aperta a cada semana.' : 'Um ciclo de ' + n + ' semanas começa com mais sobra, aperta a cada semana e fecha em outra semana leve.', Object.assign({tipo: 'ciclo', semanas: n}, igual ? null : {rotulo: 'Começar o ciclo'})); }
    // Para quem está voltando, a semana vazia já passou: nem no dia em que o app chama de volta, nem depois que a pessoa veio.
    const vazia = !diasTreinados(ant, addDias(ant, 6)).size && !diasAtivos(ant, addDias(ant, 6)).size && diasTreinados(seg, data).size > 0;
    const ve = veredito(ant, data); if (ve && !(ve.nivel === 'sem_treino' && (sumiu(data) || vazia))) add('veredito_semana', ant, 'info', ve.titulo, ve.texto);
    const fora = parado(data) || 0, voltando = sumiu(data);
    if (fora >= R.retorno[R.retorno.length - 1][0] && !diasTreinados(data, data).size) add('retorno_treino', addDias(data, -fora), 'info', 'De volta depois de ' + fora + ' dias', (g.IN && !g.IN.comCarga() ? 'Vá mais leve no próximo treino.' : 'As cargas do próximo treino já vêm ' + R.retorno.find(x => fora >= x[0])[1] + '% menores.') + ' Em poucos treinos você recupera o que tinha.');
    if (g.CL) g.CL.platos(data).filter(x => !(N.por('tb_exercicio', x.id) || {}).progressao_desligada).slice(0, 2).forEach(x => add('plato', x.id + ':' + seg, 'info', 'Platô: ' + x.nome, x.texto + ' ' + causaPlato(x.id, data).texto));
    fo.filter(x => x.recorde).slice(0, 3).forEach(x => add('recorde', x.id + ':' + x.ultimaData, 'vitoria', 'Recorde: ' + x.nome, cargaUn(x.melhorSerie.carga_kg) + ' × ' + x.melhorSerie.repeticoes + ' em ' + fmtData(x.ultimaData) + ', sua melhor força estimada até aqui.'));
    if (semanaCheia && !voltando && !vazia) {
      const v = semanaLeve(ant) ? [] : volume(ant), baixo = v.filter(x => x.planejado > 0 && Math.round(x.feito) < Math.min(x.min, Math.round(x.planejado))), alto = v.filter(x => x.status === 'acima');
      if (baixo.length) add('volume_baixo', ant, 'info', 'Volume baixo na semana passada', baixo.map(x => x.nome + ' ' + num(x.feito, 0) + ' de ' + x.min).join(' · ') + ' séries.');
      if (alto.length) add('volume_alto', ant, 'info', 'Volume alto na semana passada', alto.map(x => x.nome + ' ' + num(x.feito, 0) + ' (teto ' + x.max + ')').join(' · ') + '. ' + (sinal < 0 ? 'No emagrecimento, mais série não é mais músculo.' : 'Acima do teto, mais série cansa mais do que constrói.'));
      const tr = diasTreinados(ant, addDias(ant, 6)).size, mt = meta('treinos_semana', data) || 6;
      if (tr < mt - 1) add('aderencia_treino', ant, 'info', tr + ' de ' + mt + ' treinos na semana passada', 'A consistência pesa mais do que qualquer ajuste de carga.');
      const cm = cardioMin(ant, addDias(ant, 6)), mc = meta('cardio_min_semana', data) || 150;
      if (cm < mc * R.cardioMinPct / 100) add('cardio_baixo', ant, 'info', 'Cardio: ' + cm + ' de ' + mc + ' min na semana passada', sinal < 0 ? 'O cardio segura o déficit sem cortar mais comida.' : 'O cardio cuida do fôlego e da recuperação entre as séries.');
    }
    const d7 = Array.from({length: 7}, (_, i) => nutricao(addDias(data, -i))).filter(d => d.n), mp = meta('proteina_g', data);
    if (d7.length >= 4 && mp && media(d7.map(d => d.prot)) < mp * R.proteinaMinPct / 100) add('proteina_baixa', seg, 'atencao', 'Proteína abaixo da meta', 'Média de ' + num(media(d7.map(d => d.prot)), 0) + ' g em ' + d7.length + ' dias, contra ' + num(mp, 0) + ' g. É ela que ' + (sinal < 0 ? 'segura o músculo no déficit.' : 'constrói o músculo que o treino pede.'));
    if (!voltando && p && p.diaFase > 7 && p.pesagens7 < 4) add('pesagens_insuficientes', seg, 'info', 'Poucas pesagens: ' + p.pesagens7 + ' em 7 dias', 'Sem 4 ou mais pesagens por semana eu não consigo calcular seu ritmo nem seu gasto.');
    const so = medicoes('sono_h').filter(m => m.data_medicao > addDias(data, -7) && m.data_medicao <= data);
    if (so.length >= 4 && media(so.map(m => +m.valor)) < R.sonoBaixo) add('sono_baixo', seg, 'info', 'Sono curto: média de ' + num(media(so.map(m => +m.valor))) + ' h', 'Abaixo de ' + num(R.sonoBaixo) + ' h a recuperação e a fome pioram. É o ajuste mais barato do plano.');
    // check-in: energia ou fome no chão por duas semanas, com o peso andando, pede um déficit menor
    const be = bemEstar(data), mlk = metaLinha('kcal', data), cutting = sinal === -1;
    if (!aj && cutting && !(p && p.bateu) && be.recente && (be.baixas.includes('energia') || be.baixas.includes('fome')) && p && p.status !== 'lento' && mlk && diasEntre(mlk.vigente_desde, data) >= 7) {
      const quais = be.baixas.filter(k => k === 'energia' || k === 'fome').map(k => min1(be.dims[k].nome)).join(' e '), mot = 'Check-in com ' + quais + ' em 2 ou menos por duas semanas seguidas, com o peso ainda caindo.';
      const sobe = metaPossivel(+mlk.valor + R.kcalFadiga, gasto(data).tdee, null, sinal).kcal - mlk.valor;
      if (sobe >= 50) add('fadiga_dieta', seg, 'atencao', 'Déficit pesando: subir ' + num(sobe, 0) + ' kcal', mot + ' Um déficit um pouco menor segura o treino e a adesão.', {tipo: 'meta', indicador: 'kcal', valor: +mlk.valor + sobe, motivo: mot});
    }
    if (cutting && p && !p.bateu && p.diaFase >= R.diasPausaDieta) { const gt = gasto(data);
      add('pausa_dieta', 'bloco' + Math.floor(p.diaFase / R.diasPausaDieta), 'info', Math.floor(p.diaFase / 7) + ' semanas de déficit: hora de uma pausa', 'Uma a duas semanas comendo na manutenção' + (gt.tdee ? ' (perto de ' + num(gt.tdee, 0) + ' kcal)' : '') + ' recuperam treino, sono e fome. Depois o déficit volta de onde parou.'); }
    // composição por fita
    const co = composicao(data);
    // Medidas com fita são opcionais: só lembra quem já mede. Quem acompanha só pelo peso não recebe cobrança.
    if (f && p && co.atual && co.diasSemMedir >= R.diasEntreMedidas) add('medidas_atrasadas', seg, 'info', 'Medidas: ' + co.diasSemMedir + ' dias sem medir', 'Cintura e pescoço, de manhã, a cada duas semanas. Com as duas eu estimo gordura e massa magra e vejo se o peso que sai é gordura.');
    else if (co.faltaPescoco) add('medidas_atrasadas', 'pescoco:' + seg, 'info', 'Falta a medida do pescoço', 'Com cintura e pescoço eu estimo gordura e massa magra. Sem o pescoço fico só com a cintura.');
    if (co.deltaPeso != null && co.deltaPeso <= -R.perdaMinComposicao && co.deltaMagra != null && co.fracaoMagra > R.fracaoMagraMax)
      add('massa_magra', co.atual.data, 'atencao', 'Massa magra caindo junto com o peso', 'Dos ' + num(Math.abs(co.deltaPeso)) + ' kg perdidos em ' + co.dias + ' dias, perto de ' + num(Math.abs(co.deltaMagra)) + ' kg saíram de massa magra pela estimativa de fita. ' + (sinal < 0 ? 'Segure o déficit, feche' : 'Feche') + ' a proteína todo dia e mantenha as cargas.');
    if (co.atual && co.atual.cinturaAltura <= R.cinturaAltura) add('cintura_meta', 'metade', 'vitoria', 'Cintura abaixo de metade da altura', num(co.atual.cintura) + ' cm para ' + num(perfil().altura_cm, 0) + ' cm de altura. É o corte que mais pesa para a saúde.');
    const mcs = marcos(data).filter(m => m.atingido), um = mcs[mcs.length - 1], antes = f && !sinal && N.linhas('tb_fase').find(x => x.data_fim && idManter(x) === f.fase_id), kcalJa = meta('kcal', data), baixa = metaBaixa(f), desceu = baixa && sinalDe(antes || f) < 0;      // chegar a um peso abaixo do saudável não é vitória
    const vira = antes || desceu ? null : virada(data);
    const sp = semPerder(data), magro = p && p.abaixo && sinalDe(f) <= 0 ? 'Sua média está em ' + num(p.atual) + ' kg, e para a sua altura o peso saudável começa em ' + kg(pesoMinimo()) + ' kg. ' : '', segura = !sp ? '' : sp.kcal && sp.cai ? 'A dieta está em ' + num(sp.kcal, 0) + ' kcal por dia, sem déficit, mas o seu peso continua caindo: coma mais do que vem comendo e confira se tudo entra no registro. ' : sp.kcal ? 'Por isso as calorias ' + (sp.kcal < sp.alvo ? 'estão subindo até a manutenção, ' : 'ficam na manutenção, ') + num(sp.alvo, 0) + ' kcal por dia, sem déficit. ' : '';
    // No ganho de massa a dieta já pede mais, mas quem está abaixo do saudável também precisa saber; subindo é um recado só, parado ou caindo volta toda semana.
    const min = pesoMinimo(), alvoBaixo = vira && sinalDe(f) > 0 && min != null && vira.alvo < min ? 'Para a sua altura, o peso saudável começa em ' + kg(min) + ' kg: vale seguir com uma meta maior. ' : '';
    if (p && p.abaixo && sinalDe(f) > 0) { const sobe = p.ritmoPct != null && p.ritmoPct < -0.1; add('marco_peso', 'magro:' + p.abaixo + (sobe ? '' : ':' + seg), sobe ? 'info' : 'atencao', 'Peso abaixo do saudável para a sua altura', 'Sua média está em ' + num(p.atual) + ' kg, e para a sua altura o peso saudável começa em ' + kg(min) + ' kg. ' + (sobe ? 'O peso está subindo: siga assim. ' : p.ritmoPct == null ? '' : 'O peso ainda não está subindo: confira se você come tudo o que a dieta pede e se tudo entra no registro. ') + 'Vale conversar com um médico ou nutricionista.', {tipo: 'nova_meta', rotulo: 'Definir nova meta'}); }
    if (vira && vira.longe && !magro) add('marco_peso', 'volta:' + f.fase_id + ':' + seg, 'info', 'Peso ' + num(p.falta) + ' kg ' + (p.atual > f.peso_meta_kg ? 'acima' : 'abaixo') + ' da meta que você atingiu', 'Você chegou a ' + kg(+f.peso_meta_kg) + ' kg, e a média dos últimos 7 dias está em ' + num(p.atual) + ' kg. Defina a meta de novo para voltar a ela, ou fique na manutenção para seguir com ' + kg(vira.alvo) + ' kg' + (vira.kcal ? ', com ' + num(vira.kcal, 0) + ' kcal por dia' : '') + '. ' + alvoBaixo, {tipo: 'nova_meta', rotulo: 'Definir a meta', outra: {tipo: 'manter', rotulo: 'Manter ' + kg(vira.alvo) + ' kg'}});
    else if (vira) add('marco_peso', 'meta:' + f.fase_id + ':' + seg, magro ? 'atencao' : 'vitoria', magro ? 'Peso abaixo do saudável para a sua altura' : 'Meta de peso atingida: ' + kg(vira.alvo) + ' kg', (magro ? 'Você passou da meta de ' + kg(+f.peso_meta_kg) + ' kg. ' + magro : 'A média dos últimos dias chegou lá. ') + segura + (magro ? 'Vale conversar com um médico ou nutricionista. ' : '') + alvoBaixo + 'Você escolhe: manter esse peso' + (vira.kcal && !segura ? ', com ' + num(vira.kcal, 0) + ' kcal por dia,' : '') + ' ou definir uma nova meta.', {tipo: 'manter', rotulo: 'Passar para manutenção', outra: {tipo: 'nova_meta', rotulo: 'Definir nova meta'}});
    else if (magro) add('marco_peso', 'magro:' + p.abaixo + (segura || p.ritmoPct > 0.1 ? ':' + seg : ''), 'atencao', 'Peso abaixo do saudável para a sua altura', magro + segura + 'Vale conversar com um médico ou nutricionista.', {tipo: 'nova_meta', rotulo: 'Definir nova meta'});
    else if (antes && !desceu && +f.peso_meta_kg === +antes.peso_meta_kg && p && p.falta <= p.atual * R.saiuManter / 100) add('marco_peso', 'meta:' + antes.fase_id, 'vitoria', 'Meta de peso atingida: ' + kg(+f.peso_meta_kg) + ' kg', 'A média dos últimos dias chegou lá. ' + (baixa ? 'Para a sua altura, o peso saudável começa em ' + kg(pesoMinimo()) + ' kg, então as calorias não descem' : 'A dieta passou para manutenção' + (kcalJa ? ', com ' + num(kcalJa, 0) + ' kcal por dia' : '') + ', e fica assim') + ' mesmo que o peso oscile.' + (baixa ? '' : ' Confira as porções em Dieta.') + ' Quando quiser, defina uma nova meta de peso.', {tipo: 'nova_meta', rotulo: 'Definir nova meta'});
    else if (um) add('marco_peso', String(um.kg), 'vitoria', (+f.peso_meta_kg < +f.peso_inicial_kg ? 'Marco: média abaixo de ' : 'Marco: média acima de ') + num(um.kg, 0) + ' kg', 'Faltam ' + num(p.falta) + ' kg para a meta da fase.');
    // Quem se pesa uma ou duas vezes por semana também é avisado: valem as 3 últimas pesagens, com a média e a do meio concordando.
    const pms = f && p ? pesosAte(data).filter(m => m.data_medicao >= f.data_inicio) : [], v3 = p && p.pesagens7 < 3 && pms.length && pms[pms.length - 1].data_medicao > addDias(data, -7) ? variosDias(pms, pms.length - 1) : null, visto = p && p.pesagens7 >= 3 ? {media: p.atual, mediana: p.atual} : v3;
    const daMedia = 'A média ' + (v3 ? 'das últimas pesagens' : 'dos últimos 7 dias') + ' está em ', longeDe = (alvo, lado) => !!visto && [visto.media, visto.mediana].every(m => (lado ? m - alvo : Math.abs(m - alvo)) > alvo * R.saiuManter / 100);
    if (f && !sinal && p && !magro && longeDe(+f.peso_meta_kg) && !(baixa && visto.media > f.peso_meta_kg)) add('marco_peso', 'fora:' + f.fase_id + ':' + seg, 'info', 'Peso ' + num(Math.abs(visto.media - f.peso_meta_kg)) + ' kg ' + (visto.media > f.peso_meta_kg ? 'acima' : 'abaixo') + ' do que você quer manter', daMedia + num(visto.media) + ' kg. A dieta continua na manutenção; se quiser voltar, defina uma nova meta.', {tipo: 'nova_meta', rotulo: 'Definir nova meta'});
    // Meta abaixo do saudável: a distância que conta é a do peso em que ela começou.
    const ref = p && baixa && !sinal ? Math.max(+f.peso_inicial_kg, pesoMinimo()) : null;
    if (ref && !magro && longeDe(ref, true)) add('marco_peso', 'subiu:' + f.fase_id + ':' + seg, 'info', 'Peso ' + num(visto.media - f.peso_inicial_kg) + ' kg acima de quando a meta começou', daMedia + num(visto.media) + ' kg. A dieta segue na manutenção, sem déficit, porque a meta fica abaixo do peso saudável. Confira as porções em Dieta ou defina outra meta, a partir de ' + kg(pesoMinimo()) + ' kg.', {tipo: 'nova_meta', rotulo: 'Definir nova meta'});
    const ord = {atencao: 0, info: 1, vitoria: 2}, vez = a => a.acao && [a.acao, a.acao.outra].some(x => x && x.tipo === 'manter') ? -1 : ord[a.grav];      // a escolha que a dieta espera vem primeiro: a tela Hoje só mostra três avisos
    return A.sort((a, b) => vez(a) - vez(b));
  }
  // ---------- resumo de sessão e relatório ----------
  // Quilos levantados: sem tempo, sem distância e sem o peso da ajuda.
  const volumeDaSessao = sid => soma(exDaSessao(sid).map(se => contaAjuda(N.por('tb_exercicio', se.exercicio_id) || {}) ? 0 : soma(seriesDe(se.sessao_exercicio_id).filter(x => feita(x) && deTrabalho(x)).map(x => (+x.carga_kg || 0) * (x.repeticoes || 0)))));
  function resumoSessao(s) {
    const exs = exDaSessao(s.sessao_id), vol = volumeDaSessao(s.sessao_id);
    const antS = !s.treino_id ? null : N.de('tb_sessao', 'treino_id', s.treino_id).filter(x => x.data_sessao < s.data_sessao && !x.eh_deload && (x.lugar_id || null) === (s.lugar_id || null) && feitasDaSessao(x.sessao_id).length).sort(cmp('data_sessao')).pop();
    const volAnt = antS && !s.eh_deload ? volumeDaSessao(antS.sessao_id) : null, pres = s.treino_id ? prescricao(s.treino_id) : [];
    const alvo = soma(pres.map(t => g.RT ? g.RT.quantas(t, s.data_sessao, s.eh_deload) : s.eh_deload ? Math.ceil(t.series_alvo / 2) : t.series_alvo)), naFaixa = soma(exs.map(se => { const te = se.treino_exercicio_id && N.por('tb_treino_exercicio', se.treino_exercicio_id); return contaSeries(seriesDe(se.sessao_exercicio_id).filter(x => !te || !(x.repeticoes > 0) || x.repeticoes >= te.repeticoes_min)); }));
    const recordes = exs.map(se => { const f = seriesDe(se.sessao_exercicio_id).filter(x => feita(x) && deTrabalho(x) && x.carga_kg > 0 && x.repeticoes > 0); if (!f.length) return null; const b = melhor(f), ant = [].concat.apply([], historico(se.exercicio_id, s.data_sessao).map(h => h.series)).filter(x => x.carga_kg > 0);
      return ant.length && e1rm(b) > Math.max.apply(null, ant.map(e1rm)) + 0.01 ? {nome: (N.por('tb_exercicio', se.exercicio_id) || {}).nome, serie: b} : null; }).filter(Boolean);
    return {series: contaSeries(seriesDaSessao(s.sessao_id)), alvo, volume: vol, variacaoVolumePct: volAnt ? (vol - volAnt) / volAnt * 100 : null, cumprimento: alvo ? Math.min(100, Math.round(naFaixa / alvo * 100)) : null, minutos: minutosDaSessao(s), recordes};
  }
  const MOTIVOS = {doenca: 'Doença', lesao: 'Lesão', viagem: 'Viagem', ferias: 'Férias', outro: 'Outro motivo'};
  function relatorio(dias) {
    const h = U.hoje(), de = addDias(h, -(dias - 1)), un = unidade(), cg = c => g.CALC ? g.CALC.txt(+c || 0, un) : kg(c), L = [], p = peso(h), gt = gasto(h), ad = aderencia(h);
    L.push('PROJETO SHAPE · ' + fmtData(de) + ' a ' + fmtData(h));
    L.push('Metas: ' + meta('kcal', h) + ' kcal · ' + meta('proteina_g', h) + ' g de proteína');
    if (p) L.push('Peso: média 7 dias ' + num(p.atual) + ' kg' + (p.ritmoKg != null ? ' · ' + (p.ritmoKg < 0 ? 'subindo ' : 'caindo ') + num(Math.abs(p.ritmoKg), 2) + ' kg/semana (' + num(Math.abs(p.ritmoPct), 2) + '%)' : '') + (p.fase ? ' · meta ' + num(p.fase.peso_meta_kg) + ' kg' : ''));
    if (gt.tdee) L.push('Gasto estimado: ' + gt.tdee + ' kcal (' + gt.base + ', confiança ' + gt.confianca + ')');
    pausas().filter(x => x.data_volta > de && x.data_inicio <= h).sort(cmp('data_inicio')).forEach(x => L.push('Pausa (' + (MOTIVOS[x.motivo] || MOTIVOS.outro).toLowerCase() + '): ' + fmtData(x.data_inicio) + ' a ' + fmtData(addDias(x.data_volta, -1))));
    if (ad.nota != null) L.push('Aderência 7 dias: ' + ad.nota + '/100 · ' + ad.partes.map(x => x.nome.toLowerCase() + ' ' + x.valor + '/' + x.alvo).join(' · '));
    const al = alertas(h); if (al.length) { L.push('', 'ALERTAS'); al.forEach(a => L.push('- ' + a.titulo + ': ' + a.texto)); }
    L.push('', 'DIAS');
    for (let i = 0; i < dias; i++) { const d = addDias(de, i), n = nutricao(d), x = [], pe = medicao('peso_kg', d), so = medicao('sono_h', d), pa = medicao('passos', d), cm = cardioMin(d, d);
      if (pe) x.push('peso ' + pe.valor); if (n.n) x.push(Math.round(n.kcal) + ' kcal, ' + Math.round(n.prot) + ' g prot'); if (cm) x.push('cardio ' + cm + ' min'); atividades(d, d).filter(c => c.esforco).forEach(c => x.push(nomeAtividade(c.tipo_cardio_id).toLowerCase() + ' ' + c.duracao_min + ' min, esforço ' + c.esforco + '/10')); if (pa) x.push(pa.valor + ' passos'); if (so) x.push('sono ' + so.valor + ' h');
      if (x.length) L.push(fmtData(d) + ' (' + U.DIAS3[U.diaSemana(d)] + '): ' + x.join(' · ')); }
    L.push('', 'TREINOS' + (un === 'lb' ? ' (cargas em lb)' : ''));
    N.linhas('tb_sessao').filter(s => s.data_sessao >= de).sort(cmp('data_sessao')).forEach(s => { const r = resumoSessao(s), t = N.por('tb_treino', s.treino_id) || {};
      L.push(fmtData(s.data_sessao) + ' ' + (s.nome || t.nome || 'Treino livre') + (s.concluida_em ? '' : ' (em aberto)') + ': ' + r.series + ' séries, volume ' + volumeUn(r.volume) + (s.esforco_percebido ? ', esforço ' + s.esforco_percebido + '/10' : ''));
      exDaSessao(s.sessao_id).forEach(se => { const f = seriesDe(se.sessao_exercicio_id).filter(feita); if (f.length) L.push('  ' + (N.por('tb_exercicio', se.exercicio_id) || {}).nome + ': ' + f.map(x => (x.repeticoes > 0 ? cg(x.carga_kg) + '×' + x.repeticoes : [x.distancia_m > 0 ? kg(x.distancia_m) + ' m' : null, x.tempo_segundos > 0 ? U.seg2(x.tempo_segundos) + ' min' : null, x.carga_kg > 0 ? cargaUn(x.carga_kg) : null].filter(Boolean).join(' · ')) + (deTrabalho(x) ? '' : ' (aquecimento)') + (x.rir != null ? ' (sobra ' + x.rir + ')' : '')).join(', ')); });
      if (s.observacao) L.push('  nota: ' + s.observacao); });
    const ds = N.linhas('tb_registro_dor').filter(x => x.data_registro >= de).sort(cmp('data_registro'));
    if (ds.length) { L.push('', 'DOR'); ds.forEach(x => L.push(fmtData(x.data_registro) + ' ' + ((N.por('tb_regiao_corporal', x.regiao_corporal_id) || {}).nome || '') + ': ' + x.intensidade + '/10 (' + x.momento_dor_id + ')')); }
    return L.join('\n');
  }
  g.T = {R, fase, perfil, meta, metaLinha, medicoes, medicao, temAgua, ligaAgua, agua, somaAgua, poeAgua, plano, treinos, treinoDoDia, prescricao, sessaoDe, sessoesDoDia, exDaSessao, seriesDe, seriesDaSessao, feitasDaSessao, feita, deTrabalho, contaSeries, e1rm, melhor,
    refeicoes, nutricao, cardioMin, diasTreinados, regioes, musculos, historico, proxima, retorno, alvosDaRotina, temCiclo, ciclo, cicloAberto, inicioCiclo, comecaCiclo, tamanhoDoProximo, adiaDeload, pulaDeload, deloadAgora, encerraCiclo, sobraDaSemana, modo, sobraDe, doloridas, causaPlato, veredito, semForca, capacidades, entreTreinos, variacao, quedas, forca, dor, ajustesDor, volume, peso, gasto, ajusteCalorias, aderencia, prontidao, semanasSeguidas, alertas, resumoSessao, relatorio, pontoZero, chegada, virada, viraFase, confereFase, semPerder, pesoEstranho, pesoRef, previaMeta, novaMeta, pesoMinimo, semDeficit, bemEstar, gorduraPct, composicao, marcos, recordes, fecharSemana, parado, sumiu,
    atividades, temAtividades, nomeAtividade, diasAtivos, feitoNoDia, semanaUnica, ehPerna, diaForte, doExercicio, pausas, pausa, diasDePausa, MOTIVOS};
  g.T.pisoKcal = pisoKcal;
})(typeof window !== 'undefined' ? window : globalThis);
