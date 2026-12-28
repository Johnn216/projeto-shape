// Treinador: regras determinísticas sobre os dados registrados. Nenhuma IA: só contas, faixas e limites explícitos.
(function (g) {
  'use strict';
  const N = g.N, U = N.U, {addDias, diasEntre, segundaDe, media, soma, arred, num, kg, fmtData} = U;
  // ---------- parâmetros das regras (um lugar só) ----------
  const R = {
    kcalPorKg: 7700, janelaPeso: 14, minPesagensRitmo: 6, minDiasDieta: 10, diasPreliminar: 21, diasEntreAjustes: 14, passoKcal: 200, pisoKcal: 1800,
    quedaForcaPct: 5, quedaForcaExercicios: 3, semanasParaDeload: 6, dorAlta: 5, sonoBaixo: 6.5, proteinaMinPct: 85, cardioMinPct: 60,
    ritmoFase: {cutting: [0.5, 1.0], manutencao: [0, 0.25], bulking: [0.25, 0.5]}, protCutting: 2.0, protBase: 1.8,
    bemEstarBaixo: 2, cinturaAltura: 0.5, diasComparaMedida: 21, diasEntreMedidas: 14, fracaoMagraMax: 0.35, perdaMinComposicao: 3, diasPausaDieta: 84, kcalFadiga: 150,
    aquecimento: [[0.5, 8], [0.7, 4], [0.85, 2]], pesosAderencia: {treinos: 35, proteina: 20, calorias: 20, cardio: 15, pesagens: 10},
    afeta: {tendao_aquiles_esquerdo: {pular: ['panturrilhas'], reduzir: ['quadriceps']}, tendao_aquiles_direito: {pular: ['panturrilhas'], reduzir: ['quadriceps']},
      ombro_direito: {pular: [], reduzir: ['ombros', 'peito']}, ombro_esquerdo: {pular: [], reduzir: ['ombros', 'peito']}, joelho_direito: {pular: [], reduzir: ['quadriceps']}, joelho_esquerdo: {pular: [], reduzir: ['quadriceps']},
      lombar: {pular: [], reduzir: ['posterior']}, cotovelo_direito: {pular: [], reduzir: ['triceps', 'biceps']}, cotovelo_esquerdo: {pular: [], reduzir: ['triceps', 'biceps']}}
  };
  const cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0, min1 = s => s.charAt(0).toLowerCase() + s.slice(1);

  // ---------- seletores ----------
  const fase = () => N.linhas('tb_fase').find(f => !f.data_fim) || null;
  const perfil = () => N.linhas('tb_perfil')[0] || null;
  const metaLinha = (ind, data) => N.de('tb_meta', 'indicador_id', ind).filter(m => m.vigente_desde <= data).sort(cmp('vigente_desde')).pop() || null;
  const meta = (ind, data) => { const m = metaLinha(ind, data || U.hoje()); return m ? +m.valor : null; };
  const medicoes = ind => N.de('tb_medicao', 'indicador_id', ind).slice().sort(cmp('data_medicao'));
  const medicao = (ind, data) => N.de('tb_medicao', 'indicador_id', ind).find(m => m.data_medicao === data) || null;
  const plano = () => N.linhas('tb_plano').find(p => !p.vigente_ate) || null;
  const treinos = () => { const p = plano(); return p ? N.de('tb_treino', 'plano_id', p.plano_id).slice().sort(cmp('ordem')) : []; };
  const treinoDoDia = data => { const p = plano(); if (!p) return null; const d = N.por('tb_plano_dia', p.plano_id, U.diaSemana(data)); return d ? N.por('tb_treino', d.treino_id) : null; };
  const prescricao = tid => N.de('tb_treino_exercicio', 'treino_id', tid).slice().sort(cmp('ordem'));
  const sessaoDe = (tid, data) => N.de('tb_sessao', 'data_sessao', data).find(s => s.treino_id === tid) || null;
  const sessoesDoDia = data => N.de('tb_sessao', 'data_sessao', data);
  const exDaSessao = sid => N.de('tb_sessao_exercicio', 'sessao_id', sid).slice().sort(cmp('ordem'));
  const seriesDe = seid => N.de('tb_serie', 'sessao_exercicio_id', seid).slice().sort(cmp('ordem'));
  const feita = x => !!x.concluida_em && (x.repeticoes > 0 || x.tempo_segundos > 0 || x.distancia_m > 0);
  const deTrabalho = x => x.tipo_serie_id !== 'aquecimento';
  const seriesDaSessao = sid => [].concat.apply([], exDaSessao(sid).map(e => seriesDe(e.sessao_exercicio_id)));
  const feitasDaSessao = sid => seriesDaSessao(sid).filter(x => feita(x) && deTrabalho(x));
  const e1rm = x => (+x.carga_kg || 0) * (1 + (x.repeticoes || 0) / 30);
  const melhor = ss => ss.reduce((a, x) => e1rm(x) > e1rm(a) ? x : a);
  const mediana = xs => { const o = xs.slice().sort((a, b) => a - b); return o[Math.floor(o.length / 2)]; };
  const refeicoes = data => N.de('tb_refeicao', 'data_refeicao', data);
  const nutricao = data => { const r = refeicoes(data); return {n: r.length, kcal: soma(r.map(x => +x.kcal || 0)), prot: soma(r.map(x => +x.proteina_g || 0)), carb: soma(r.map(x => +x.carboidrato_g || 0)), gord: soma(r.map(x => +x.gordura_g || 0))}; };
  const cardioMin = (de, ate) => soma(N.linhas('tb_cardio').filter(c => c.data_cardio >= de && c.data_cardio <= ate).map(c => c.duracao_min));
  const diasTreinados = (de, ate) => { const s = new Set(); N.linhas('tb_sessao').forEach(x => { if (x.data_sessao >= de && x.data_sessao <= ate && feitasDaSessao(x.sessao_id).length) s.add(x.data_sessao); }); return s; };
  const regioes = () => N.linhas('tb_regiao_monitorada').filter(r => r.ativo).map(r => Object.assign({nome: (N.por('tb_regiao_corporal', r.regiao_corporal_id) || {}).nome || r.regiao_corporal_id}, r));
  const musculos = exId => N.de('tb_exercicio_musculo', 'exercicio_id', exId);

  // ---------- histórico e força ----------
  function historico(exId, antes) {
    return N.de('tb_sessao_exercicio', 'exercicio_id', exId).map(se => {
      const s = N.por('tb_sessao', se.sessao_id); if (!s || (antes && s.data_sessao >= antes)) return null;
      const f = seriesDe(se.sessao_exercicio_id).filter(x => feita(x) && deTrabalho(x));
      return f.length ? {data: s.data_sessao, series: f} : null;
    }).filter(Boolean).sort(cmp('data'));
  }
  // Só as séries contadas em repetições (as de tempo e distância não têm força estimada). Sem os drops, que saem com menos carga de propósito.
  const comReps = (exId, antes, semDrop) => historico(exId, antes).map(h => ({data: h.data, series: h.series.filter(x => x.repeticoes > 0 && !(semDrop && x.tipo_serie_id === 'drop'))})).filter(h => h.series.length);
  const contaAjuda = ex => (ex.tipo_registro_id || ((g.CAT && g.CAT.doExercicio(ex.exercicio_id)) || {}).registro) === 'corpo_ajuda';   // a carga é o peso da ajuda: menos é melhor
  // Dupla progressão com autorregulação: o que fazer hoje neste exercício.
  function proxima(te, data, exId) {
    exId = exId || te.exercicio_id;
    const ex = N.por('tb_exercicio', exId) || {}, eq = N.por('tb_tipo_equipamento', ex.tipo_equipamento_id) || {incremento_kg: 2.5};
    const inc = +eq.incremento_kg, h = comReps(exId, data, true), mn = te.repeticoes_min, mx = te.repeticoes_max, base = {faixa: [mn, mx], porLado: !!eq.carga_por_lado, ultima: h[h.length - 1] || null, sessoes: h.length};
    if (!h.length) return Object.assign(base, {tipo: 'primeira', carga: null, titulo: 'Primeira vez', texto: 'Ache a carga que permite ' + mx + ' repetições com ' + te.rir_alvo + ' de sobra. A partir da próxima sessão a carga vem calculada.'});
    const u = base.ultima, ref = mediana(u.series.map(x => +x.carga_kg || 0)), reps = u.series.map(x => x.repeticoes);
    const topo = u.series.length >= te.series_alvo && reps.every(r => r >= mx), abaixo = reps.some(r => r < mn), rir = media(u.series.filter(x => x.rir != null).map(x => x.rir));
    const sobe = c => arred(c + Math.max(inc, arred(c * 0.025, inc)), inc);
    const fim = o => { o.aquecimento = ex.eh_composto && te.ordem === 1 && o.carga > 0 && inc > 0 ? R.aquecimento.map(a => [Math.max(inc, arred(o.carga * a[0], inc)), a[1]]) : []; return Object.assign(base, o); };
    if (topo && inc > 0) return fim({tipo: 'subir', carga: sobe(ref), titulo: 'Suba a carga', texto: 'Você fechou ' + u.series.length + '×' + mx + ' com ' + kg(ref) + ' kg. Hoje: ' + kg(sobe(ref)) + ' kg, de ' + mn + ' a ' + mx + ' repetições.'});
    if (topo) return fim({tipo: 'subir', carga: ref, titulo: 'Mais repetições', texto: 'Topo da faixa batido e não há carga para subir: busque 1 a 2 repetições a mais por série.'});
    if (!abaixo && rir != null && rir >= 3.5 && inc > 0) return fim({tipo: 'subir', carga: sobe(ref), titulo: 'Sobrou demais', texto: 'Média de ' + num(rir, 0) + ' repetições de sobra na última sessão. Hoje: ' + kg(sobe(ref)) + ' kg.'});
    if (abaixo) {
      const p = h[h.length - 2], pRuim = p && p.series.some(x => x.repeticoes < mn) && mediana(p.series.map(x => +x.carga_kg || 0)) >= ref;
      if (pRuim && inc > 0) { const nova = Math.max(inc, arred(ref * 0.9, inc)); return fim({tipo: 'reduzir', carga: nova, titulo: 'Reduza a carga', texto: 'Duas sessões seguidas abaixo de ' + mn + ' repetições com ' + kg(ref) + ' kg. Hoje: ' + kg(nova) + ' kg para voltar à faixa.'}); }
      return fim({tipo: 'manter', carga: ref, titulo: 'Mesma carga', texto: 'Alguma série ficou abaixo de ' + mn + '. Mantenha ' + kg(ref) + ' kg e feche pelo menos ' + mn + ' em todas.'});
    }
    return fim({tipo: 'manter', carga: ref, titulo: 'Mesma carga, mais repetições', texto: 'Mantenha ' + kg(ref) + ' kg e busque ' + Math.min(mx, Math.min.apply(null, reps) + 1) + ' ou mais em todas as séries.'});
  }
  // Tendência de força por exercício: melhor força estimada dos últimos 14 dias contra os 28 anteriores; platô; recordes da semana.
  function forca(data) {
    const out = [];
    N.linhas('tb_exercicio').forEach(ex => {
      const h = contaAjuda(ex) ? [] : comReps(ex.exercicio_id, addDias(data, 1)); if (!h.length) return;
      const b = h.map(x => ({data: x.data, e: e1rm(melhor(x.series)), s: melhor(x.series)}));
      const rec = b.filter(x => x.data > addDias(data, -14)), ant = b.filter(x => x.data <= addDias(data, -14) && x.data > addDias(data, -42));
      const mr = rec.length ? Math.max.apply(null, rec.map(x => x.e)) : null, ma = ant.length ? Math.max.apply(null, ant.map(x => x.e)) : null;
      const u4 = b.filter(x => x.data > addDias(data, -42)).slice(-4);
      const plato = u4.length === 4 && Math.max(u4[2].e, u4[3].e) <= Math.max(u4[0].e, u4[1].e) * 1.005 && u4[3].e > 0;
      const ult = b[b.length - 1], antes = b.slice(0, -1), recorde = antes.length > 0 && ult.data > addDias(data, -7) && ult.e > Math.max.apply(null, antes.map(x => x.e)) + 0.01;
      out.push({id: ex.exercicio_id, nome: ex.nome, sessoes: b.length, atual: ult.e, melhorSerie: ult.s, ultimaData: ult.data, variacaoPct: mr != null && ma ? (mr - ma) / ma * 100 : null, plato, recorde, pontos: b});
    });
    return out.sort((a, b) => b.sessoes - a.sessoes);
  }
  // ---------- dor: o que ajustar no treino de hoje ----------
  function dor(data) {
    return regioes().map(r => {
      const reg = N.linhas('tb_registro_dor').filter(d => d.regiao_corporal_id === r.regiao_corporal_id && d.data_registro <= data && d.data_registro > addDias(data, -14));
      const s7 = reg.filter(d => d.data_registro > addDias(data, -7));
      return {id: r.regiao_corporal_id, nome: r.nome, pico7: s7.length ? Math.max.apply(null, s7.map(d => d.intensidade)) : null, altas14: reg.filter(d => d.intensidade >= R.dorAlta).length, ultima: reg.sort(cmp('data_registro')).pop() || null};
    });
  }
  function ajustesDor(tid, data) {
    const altas = dor(data).filter(d => d.pico7 != null && d.pico7 >= R.dorAlta), out = {};
    if (!altas.length) return out;
    prescricao(tid).forEach(te => {
      const ex = N.por('tb_exercicio', te.exercicio_id) || {}, prim = musculos(te.exercicio_id).filter(m => +m.fator_volume === 1).map(m => m.grupo_muscular_id);
      altas.forEach(d => { const a = R.afeta[d.id]; if (!a || out[te.treino_exercicio_id]) return;
        if (prim.some(m => a.pular.includes(m))) out[te.treino_exercicio_id] = {tipo: 'pular', texto: 'Pule hoje: ' + min1(d.nome) + ' com dor ' + d.pico7 + ' de 10 nesta semana.'};
        else if (ex.eh_composto && prim.some(m => a.reduzir.includes(m))) out[te.treino_exercicio_id] = {tipo: 'reduzir', texto: 'Faça 1 série a menos e sem forçar a amplitude: ' + min1(d.nome) + ' com dor ' + d.pico7 + ' de 10 nesta semana.'}; });
    });
    return out;
  }
  // ---------- volume semanal por grupo muscular ----------
  function volume(seg) {
    const fimS = addDias(seg, 6), feito = {}, plan = {}, p = plano();
    N.linhas('tb_sessao').filter(s => s.data_sessao >= seg && s.data_sessao <= fimS).forEach(s => exDaSessao(s.sessao_id).forEach(se => {
      const n = seriesDe(se.sessao_exercicio_id).filter(x => feita(x) && deTrabalho(x)).length; if (!n) return;
      musculos(se.exercicio_id).forEach(m => { feito[m.grupo_muscular_id] = (feito[m.grupo_muscular_id] || 0) + n * m.fator_volume; }); }));
    if (p) N.de('tb_plano_dia', 'plano_id', p.plano_id).forEach(d => prescricao(d.treino_id).forEach(te => musculos(te.exercicio_id).forEach(m => { plan[m.grupo_muscular_id] = (plan[m.grupo_muscular_id] || 0) + te.series_alvo * m.fator_volume; })));
    return N.linhas('tb_grupo_muscular').slice().sort(cmp('ordem')).map(gm => { const f = feito[gm.grupo_muscular_id] || 0;
      return {id: gm.grupo_muscular_id, nome: gm.nome, feito: f, planejado: plan[gm.grupo_muscular_id] || 0, min: gm.series_min_semana, max: gm.series_max_semana, status: f < gm.series_min_semana ? 'abaixo' : f > gm.series_max_semana ? 'acima' : 'na_faixa'}; });
  }
  // ---------- peso: média móvel, ritmo por regressão, previsão ----------
  const inclinacao = pts => { const n = pts.length, mx = media(pts.map(p => p[0])), my = media(pts.map(p => p[1])); const den = soma(pts.map(p => (p[0] - mx) * (p[0] - mx))); return den ? soma(pts.map(p => (p[0] - mx) * (p[1] - my))) / den : 0; };
  function peso(data) {
    const f = fase(), ms = medicoes('peso_kg').filter(m => m.data_medicao <= data).map(m => ({data: m.data_medicao, peso: +m.valor}));
    if (!ms.length) return null;
    const m7 = d => media(ms.filter(m => m.data > addDias(d, -7) && m.data <= d).map(m => m.peso));
    const serie = ms.map(m => ({data: m.data, peso: m.peso, media: m7(m.data)})), atual = m7(data) != null ? m7(data) : ms[ms.length - 1].peso;
    const jan = ms.filter(m => m.data > addDias(data, -R.janelaPeso)); let ritmoKg = null;
    if (jan.length >= R.minPesagensRitmo && diasEntre(jan[0].data, jan[jan.length - 1].data) >= 8) ritmoKg = -inclinacao(jan.map(m => [diasEntre(jan[0].data, m.data), m.peso])) * 7;
    const o = {serie, atual, ritmoKg, ritmoPct: ritmoKg != null ? ritmoKg / atual * 100 : null, status: 'sem_dados', previsao: null, pesagens7: ms.filter(m => m.data > addDias(data, -7)).length, diaFase: f ? diasEntre(f.data_inicio, data) + 1 : null, fase: f};
    if (f && ritmoKg != null) {
      const sinal = (N.por('tb_tipo_fase', f.tipo_fase_id) || {sinal_peso: -1}).sinal_peso, pct = -sinal * o.ritmoPct;   // positivo = andando na direção da fase
      o.status = sinal === 0 ? 'ok' : pct < f.ritmo_min_pct_semana ? 'lento' : (pct > f.ritmo_max_pct_semana && o.diaFase > 14) ? 'rapido' : 'ok';
      const falta = (atual - f.peso_meta_kg) * -sinal;
      if (sinal !== 0 && falta > 0 && ritmoKg * -sinal > 0.05) o.previsao = addDias(data, Math.round(falta / Math.abs(ritmoKg) * 7));
    }
    if (f) { o.progresso = Math.max(0, Math.min(1, (f.peso_inicial_kg - atual) / ((f.peso_inicial_kg - f.peso_meta_kg) || 1))); o.falta = Math.abs(atual - f.peso_meta_kg); }
    return o;
  }
  // ---------- gasto energético: adaptativo (dieta + peso) ou fórmula ----------
  function gasto(data) {
    const p = peso(data), fimJ = addDias(data, -1), ini = addDias(fimJ, R.janelaPeso - 1 > 0 ? -(R.janelaPeso - 1) : 0), kc = [];
    for (let i = 0; i < R.janelaPeso; i++) { const n = nutricao(addDias(ini, i)); if (n.n) kc.push(n.kcal); }
    const ps = medicoes('peso_kg').filter(m => m.data_medicao >= ini && m.data_medicao <= data).map(m => [diasEntre(ini, m.data_medicao), +m.valor]);
    if (kc.length >= R.minDiasDieta && ps.length >= 8 && ps[ps.length - 1][0] - ps[0][0] >= 10) {
      const tdee = Math.max(1500, Math.min(6000, media(kc) - inclinacao(ps) * R.kcalPorKg));
      return {tdee: arred(tdee, 10), base: 'adaptativo', confianca: kc.length >= 12 && ps.length >= 11 ? 'alta' : 'média', diasDieta: kc.length, pesagens: ps.length, ingestao: media(kc), preliminar: !!(p && p.diaFase != null && p.diaFase < R.diasPreliminar)};
    }
    const pf = perfil(), sx = pf && N.por('tb_sexo_biologico', pf.sexo_biologico_id);
    if (p && pf && pf.altura_cm && pf.data_nascimento && sx) {
      const idade = Math.floor(diasEntre(pf.data_nascimento, data) / 365.25), tmb = 10 * p.atual + 6.25 * pf.altura_cm - 5 * idade + sx.constante_tmb;
      return {tdee: arred(tmb * 1.5, 10), base: 'formula', confianca: 'baixa', diasDieta: kc.length, pesagens: ps.length, ingestao: media(kc), preliminar: true};
    }
    return {tdee: null, base: 'sem_dados', confianca: null, diasDieta: kc.length, pesagens: ps.length, ingestao: media(kc), preliminar: true};
  }
  function ajusteCalorias(data) {
    const f = fase(), p = peso(data), ml = metaLinha('kcal', data); if (!f || !p || !ml) return null;
    if (diasEntre(ml.vigente_desde, data) < R.diasEntreAjustes || p.diaFase < R.diasPreliminar) return null;
    const atual = +ml.valor, sinal = (N.por('tb_tipo_fase', f.tipo_fase_id) || {sinal_peso: -1}).sinal_peso, gt = gasto(data); let sug = null, motivo = '';
    if (gt.base === 'adaptativo') {
      const alvoKg = p.atual * ((+f.ritmo_min_pct_semana + +f.ritmo_max_pct_semana) / 2) / 100, delta = alvoKg * R.kcalPorKg / 7;
      sug = arred(gt.tdee + sinal * delta, 50);
      motivo = 'Gasto estimado de ' + num(gt.tdee, 0) + ' kcal (ingestão média de ' + num(gt.ingestao, 0) + ' kcal e variação do peso em 14 dias). Para ' + num(alvoKg, 2) + ' kg por semana, a meta é ' + num(sug, 0) + ' kcal.';
    } else if (p.status === 'rapido') { sug = atual + 150; motivo = 'Peso caindo ' + num(p.ritmoPct, 2) + '% por semana, acima do teto de ' + num(f.ritmo_max_pct_semana, 1) + '%.'; }
    else if (p.status === 'lento') { sug = atual - 150; motivo = 'Peso andando ' + num(Math.abs(p.ritmoPct), 2) + '% por semana, abaixo do piso de ' + num(f.ritmo_min_pct_semana, 1) + '%.'; }
    if (sug == null) return null;
    sug = Math.max(atual - R.passoKcal, Math.min(atual + R.passoKcal, sug));
    sug = Math.max(sug, R.pisoKcal, gt.tdee ? arred(gt.tdee * 0.7, 50) : 0);
    return Math.abs(sug - atual) >= 100 ? {atual, sugerida: sug, motivo, base: gt.base} : null;
  }
  // ---------- aderência (últimos 7 dias) e prontidão do dia ----------
  function aderencia(fim) {
    const ini = addDias(fim, -6), w = R.pesosAderencia, mk = meta('kcal', fim), mp = meta('proteina_g', fim), dias = Array.from({length: 7}, (_, i) => nutricao(addDias(ini, i)));
    const partes = [
      {id: 'treinos', nome: 'Treinos', valor: diasTreinados(ini, fim).size, alvo: meta('treinos_semana', fim) || 6},
      {id: 'proteina', nome: 'Dias com proteína na meta', valor: mp ? dias.filter(d => d.n && d.prot >= mp * 0.9).length : 0, alvo: 7},
      {id: 'calorias', nome: 'Dias com calorias na meta', valor: mk ? dias.filter(d => d.n && Math.abs(d.kcal - mk) <= mk * 0.1).length : 0, alvo: 7},
      {id: 'cardio', nome: 'Minutos de cardio', valor: cardioMin(ini, fim), alvo: meta('cardio_min_semana', fim) || 150},
      {id: 'pesagens', nome: 'Pesagens', valor: medicoes('peso_kg').filter(m => m.data_medicao >= ini && m.data_medicao <= fim).length, alvo: 5}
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
  function semanasSeguidas(data) { let n = 0, seg = addDias(segundaDe(data), -7); while (n < 30 && diasTreinados(seg, addDias(seg, 6)).size >= 4) { n++; seg = addDias(seg, -7); } return n; }

  // ---------- ponto zero: fase, calorias, proteína e água de partida para qualquer pessoa ----------
  function pontoZero(p, data) {
    const peso = +p.peso_kg, alvo = +p.peso_meta_kg, tipo = Math.abs(alvo - peso) < 1 ? 'manutencao' : alvo < peso ? 'cutting' : 'bulking', ritmo = R.ritmoFase[tipo];
    const sx = N.por('tb_sexo_biologico', p.sexo_biologico_id), idade = p.data_nascimento ? Math.floor(diasEntre(p.data_nascimento, data || U.hoje()) / 365.25) : 30;
    const tdee = (10 * peso + 6.25 * (+p.altura_cm || 170) - 5 * idade + (sx ? sx.constante_tmb : 5)) * 1.5, sinal = tipo === 'cutting' ? -1 : tipo === 'bulking' ? 1 : 0;
    const kcal = Math.max(arred(tdee + sinal * peso * (ritmo[0] + ritmo[1]) / 2 / 100 * R.kcalPorKg / 7, 50), R.pisoKcal, arred(tdee * 0.7, 50));
    return {gasto: arred(tdee, 10), fase: {tipo_fase_id: tipo, ritmo_min_pct_semana: ritmo[0], ritmo_max_pct_semana: ritmo[1]},
      metas: {kcal, proteina_g: arred(tipo === 'cutting' ? R.protCutting * alvo : R.protBase * peso, 5), agua_l: Math.max(2, Math.min(4.5, arred(peso * 0.035, 0.5)))}};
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
    const p = peso(data), f = fase(); if (!p || !f) return [];
    const ini = +f.peso_inicial_kg, alvo = +f.peso_meta_kg, desce = alvo < ini, out = [];
    for (let m = desce ? Math.ceil(ini / 5) * 5 - 5 : Math.floor(ini / 5) * 5 + 5; desce ? m >= alvo : m <= alvo; m += desce ? -5 : 5) {
      if (m === ini) continue; const atingido = desce ? p.atual <= m : p.atual >= m, falta = Math.abs(p.atual - m);
      out.push({kg: m, atingido, falta: atingido ? 0 : falta, previsao: !atingido && p.ritmoKg != null && (desce ? p.ritmoKg : -p.ritmoKg) > 0.05 ? addDias(data, Math.round(falta / Math.abs(p.ritmoKg) * 7)) : null, final: m === alvo});
    }
    if (!out.length || !out[out.length - 1].final) { const atingido = desce ? p.atual <= alvo : p.atual >= alvo; out.push({kg: alvo, atingido, falta: atingido ? 0 : Math.abs(p.atual - alvo), previsao: atingido ? null : p.previsao, final: true}); }
    return out;
  }
  // ---------- recordes: melhor força estimada e maior carga de cada exercício ----------
  function recordes(data) {
    return N.linhas('tb_exercicio').map(ex => { const h = contaAjuda(ex) ? [] : comReps(ex.exercicio_id, addDias(data, 1)), ss = [].concat.apply([], h.map(x => x.series.map(s => ({s, data: x.data})))).filter(x => +x.s.carga_kg > 0); if (!ss.length) return null;
      const b = ss.reduce((a, x) => e1rm(x.s) > e1rm(a.s) ? x : a), c = ss.reduce((a, x) => +x.s.carga_kg > +a.s.carga_kg || (+x.s.carga_kg === +a.s.carga_kg && x.s.repeticoes > a.s.repeticoes) ? x : a);
      return {id: ex.exercicio_id, nome: ex.nome, sessoes: h.length, forca: e1rm(b.s), serie: b.s, data: b.data, maiorCarga: c.s, dataCarga: c.data}; }).filter(Boolean).sort((a, b) => b.sessoes - a.sessoes || b.forca - a.forca);
  }
  // ---------- fechar a semana: o que falta de treino e cardio, e o que priorizar quando não cabe ----------
  function fecharSemana(data) {
    const seg = segundaDe(data), restam = diasEntre(data, addDias(seg, 6)) + 1, mt = meta('treinos_semana', data) || 6, feitos = diasTreinados(seg, data), livres = restam - (feitos.has(data) ? 1 : 0);
    const faltam = Math.max(0, mt - feitos.size), p = plano(), feitoPor = {}, pend = [];
    N.linhas('tb_sessao').filter(s => s.data_sessao >= seg && s.data_sessao <= data && feitasDaSessao(s.sessao_id).length).forEach(s => { feitoPor[s.treino_id] = (feitoPor[s.treino_id] || 0) + 1; });
    if (p) treinos().forEach(t => { const plan = N.de('tb_plano_dia', 'plano_id', p.plano_id).filter(d => d.treino_id === t.treino_id).length, f = feitoPor[t.treino_id] || 0; if (plan > f) pend.push({id: t.treino_id, nome: t.nome, feitos: f, pendentes: plan - f, ordem: t.ordem}); });
    pend.sort((a, b) => a.feitos - b.feitos || a.ordem - b.ordem);
    const cabem = faltam <= livres, prioridade = cabem ? [] : pend.slice(0, Math.max(0, livres)).map(x => x.nome);
    const mc = meta('cardio_min_semana', data) || 150, cm = cardioMin(seg, data), fezHoje = cardioMin(data, data) > 0, faltaC = Math.max(0, mc - cm), diasC = Math.max(1, restam - (fezHoje ? 1 : 0));
    const cardioHoje = faltaC && !fezHoje ? Math.min(60, Math.ceil(faltaC / diasC / 5) * 5) : 0, frases = [];
    frases.push(!faltam ? 'Treinos da semana fechados: ' + feitos.size + ' de ' + mt + '.' : cabem ? 'Faltam ' + faltam + (faltam === 1 ? ' treino' : ' treinos') + ' em ' + livres + (livres === 1 ? ' dia' : ' dias') + '.'
      : livres > 0 ? 'Não cabem mais os ' + faltam + ' treinos que faltam em ' + livres + (livres === 1 ? ' dia' : ' dias') + '. Priorize ' + (prioridade.length > 1 ? prioridade.slice(0, -1).join(', ') + ' e ' + prioridade[prioridade.length - 1] : prioridade[0]) + ', que ' + (prioridade.length === 1 ? 'está mais atrasado' : 'estão mais atrasados') + ' na semana.' : 'A semana fechou com ' + feitos.size + ' de ' + mt + ' treinos.');
    frases.push(!faltaC ? 'Cardio da semana fechado: ' + cm + ' de ' + mc + ' min.' : cardioHoje ? 'Cardio: faltam ' + faltaC + ' min. ' + cardioHoje + ' min hoje ' + (cardioHoje >= faltaC ? 'fecham a meta.' : 'mantêm o ritmo para fechar no domingo.') : 'Cardio: faltam ' + faltaC + ' min' + (restam > 1 ? ' em ' + (restam - 1) + (restam - 1 === 1 ? ' dia.' : ' dias.') : '.'));
    return {restam, livres, treinos: {feitos: feitos.size, meta: mt, faltam, cabem, prioridade, pendentes: pend}, cardio: {feito: cm, meta: mc, falta: faltaC, hoje: cardioHoje}, frases};
  }

  // ---------- alertas: a fila do treinador ----------
  function alertas(data) {
    const A = [], seg = segundaDe(data), ant = addDias(seg, -7), f = fase(), p = peso(data), dispensado = (r, c) => !!N.por('tb_alerta_dispensado', N.uid, r, c);
    const add = (regra, chave, grav, titulo, texto, acao) => { if (!dispensado(regra, chave)) A.push({regra, chave, grav, titulo, texto, acao: acao || null}); };
    const semanaCheia = f && f.data_inicio <= ant;
    dor(data).forEach(d => { if (d.pico7 != null && d.pico7 >= R.dorAlta) add('dor_alta', d.id + ':' + seg, 'atencao', d.nome + ': dor ' + d.pico7 + ' de 10', d.altas14 >= 2 ? 'Segunda nota alta em 14 dias. O treino já vem ajustado, e vale marcar o fisioterapeuta.' : 'O treino que envolve essa região vem ajustado até a dor baixar de 5.'); });
    const aj = ajusteCalorias(data);
    if (aj) add('ajuste_calorias', seg, 'atencao', 'Ajustar calorias para ' + num(aj.sugerida, 0) + ' kcal', aj.motivo, {tipo: 'meta', indicador: 'kcal', valor: aj.sugerida, motivo: aj.motivo});
    else if (p && p.status === 'rapido') add('ritmo_rapido', seg, 'atencao', 'Peso caindo rápido demais', 'Ritmo de ' + num(p.ritmoPct, 2) + '% por semana. Acima de ' + num(f.ritmo_max_pct_semana, 1) + '% o risco é perder músculo.');
    else if (p && p.status === 'lento' && p.diaFase > 14) add('ritmo_lento', seg, 'info', 'Peso quase parado', 'Ritmo de ' + num(Math.abs(p.ritmoPct), 2) + '% por semana, abaixo do piso de ' + num(f.ritmo_min_pct_semana, 1) + '%. Confira se todas as refeições estão entrando no registro.');
    const fo = forca(data), quedas = fo.filter(x => x.variacaoPct != null && x.variacaoPct <= -R.quedaForcaPct);
    if (quedas.length >= R.quedaForcaExercicios) add('queda_forca', seg, 'atencao', 'Força caindo em ' + quedas.length + ' exercícios', quedas.slice(0, 3).map(x => x.nome + ' ' + num(x.variacaoPct, 0) + '%').join(' · ') + '. No cutting isso pede mais sono ou um déficit menor.');
    const sem = semanasSeguidas(data);
    if (sem >= R.semanasParaDeload || quedas.length >= R.quedaForcaExercicios + 1) add('deload', seg, 'info', 'Hora de uma semana de deload', (sem >= R.semanasParaDeload ? sem + ' semanas seguidas de treino. ' : '') + 'Nesta semana: mesmas cargas, metade das séries, 3 repetições de sobra.');
    fo.filter(x => x.plato).slice(0, 2).forEach(x => { const subs = N.de('tb_exercicio_substituto', 'exercicio_id', x.id).map(s => (N.por('tb_exercicio', s.substituto_exercicio_id) || {}).nome).filter(Boolean);
      add('plato', x.id + ':' + seg, 'info', 'Platô: ' + x.nome, 'Quatro sessões sem ganho de força estimada.' + (subs.length ? ' Troque por ' + subs[0] + ' por 4 semanas ou baixe 10% e reconstrua.' : ' Baixe 10% da carga e reconstrua.')); });
    fo.filter(x => x.recorde).slice(0, 3).forEach(x => add('recorde', x.id + ':' + x.ultimaData, 'vitoria', 'Recorde: ' + x.nome, kg(x.melhorSerie.carga_kg) + ' kg × ' + x.melhorSerie.repeticoes + ' em ' + fmtData(x.ultimaData) + ', sua melhor força estimada até aqui.'));
    if (semanaCheia) {
      const v = volume(ant), baixo = v.filter(x => x.planejado > 0 && x.status === 'abaixo'), alto = v.filter(x => x.status === 'acima');
      if (baixo.length) add('volume_baixo', ant, 'info', 'Volume baixo na semana passada', baixo.map(x => x.nome + ' ' + num(x.feito, 0) + ' de ' + x.min).join(' · ') + ' séries.');
      if (alto.length) add('volume_alto', ant, 'info', 'Volume alto na semana passada', alto.map(x => x.nome + ' ' + num(x.feito, 0) + ' (teto ' + x.max + ')').join(' · ') + '. No cutting, mais série não é mais músculo.');
      const tr = diasTreinados(ant, addDias(ant, 6)).size, mt = meta('treinos_semana', data) || 6;
      if (tr < mt - 1) add('aderencia_treino', ant, 'info', tr + ' de ' + mt + ' treinos na semana passada', 'A consistência pesa mais do que qualquer ajuste de carga.');
      const cm = cardioMin(ant, addDias(ant, 6)), mc = meta('cardio_min_semana', data) || 150;
      if (cm < mc * R.cardioMinPct / 100) add('cardio_baixo', ant, 'info', 'Cardio: ' + cm + ' de ' + mc + ' min na semana passada', 'O cardio segura o déficit sem cortar mais comida.');
    }
    const d7 = Array.from({length: 7}, (_, i) => nutricao(addDias(data, -i))).filter(d => d.n), mp = meta('proteina_g', data);
    if (d7.length >= 4 && mp && media(d7.map(d => d.prot)) < mp * R.proteinaMinPct / 100) add('proteina_baixa', seg, 'atencao', 'Proteína abaixo da meta', 'Média de ' + num(media(d7.map(d => d.prot)), 0) + ' g em ' + d7.length + ' dias, contra ' + num(mp, 0) + ' g. É ela que segura o músculo no déficit.');
    if (p && p.diaFase > 7 && p.pesagens7 < 4) add('pesagens_insuficientes', seg, 'info', 'Poucas pesagens: ' + p.pesagens7 + ' em 7 dias', 'Sem 4 ou mais pesagens por semana eu não consigo calcular seu ritmo nem seu gasto.');
    const so = medicoes('sono_h').filter(m => m.data_medicao > addDias(data, -7) && m.data_medicao <= data);
    if (so.length >= 4 && media(so.map(m => +m.valor)) < R.sonoBaixo) add('sono_baixo', seg, 'info', 'Sono curto: média de ' + num(media(so.map(m => +m.valor))) + ' h', 'Abaixo de ' + num(R.sonoBaixo) + ' h a recuperação e a fome pioram. É o ajuste mais barato do plano.');
    // check-in: energia ou fome no chão por duas semanas, com o peso andando, pede um déficit menor
    const be = bemEstar(data), mlk = metaLinha('kcal', data), cutting = f && (N.por('tb_tipo_fase', f.tipo_fase_id) || {}).sinal_peso === -1;
    if (!aj && cutting && be.recente && (be.baixas.includes('energia') || be.baixas.includes('fome')) && p && p.status !== 'lento' && mlk && diasEntre(mlk.vigente_desde, data) >= 7) {
      const quais = be.baixas.filter(k => k === 'energia' || k === 'fome').map(k => min1(be.dims[k].nome)).join(' e '), mot = 'Check-in com ' + quais + ' em 2 ou menos por duas semanas seguidas, com o peso ainda caindo.';
      add('fadiga_dieta', seg, 'atencao', 'Déficit pesando: subir ' + R.kcalFadiga + ' kcal', mot + ' Um déficit um pouco menor segura o treino e a adesão.', {tipo: 'meta', indicador: 'kcal', valor: +mlk.valor + R.kcalFadiga, motivo: mot});
    }
    if (cutting && p && p.diaFase >= R.diasPausaDieta) { const gt = gasto(data);
      add('pausa_dieta', 'bloco' + Math.floor(p.diaFase / R.diasPausaDieta), 'info', Math.floor(p.diaFase / 7) + ' semanas de déficit: hora de uma pausa', 'Uma a duas semanas comendo na manutenção' + (gt.tdee ? ' (perto de ' + num(gt.tdee, 0) + ' kcal)' : '') + ' recuperam treino, sono e fome. Depois o déficit volta de onde parou.'); }
    // composição por fita
    const co = composicao(data);
    // Medidas com fita são opcionais: só lembra quem já mede. Quem acompanha só pelo peso não recebe cobrança.
    if (f && p && co.atual && co.diasSemMedir >= R.diasEntreMedidas) add('medidas_atrasadas', seg, 'info', 'Medidas: ' + co.diasSemMedir + ' dias sem medir', 'Cintura e pescoço, de manhã, a cada duas semanas. Com as duas eu estimo gordura e massa magra e vejo se o peso que sai é gordura.');
    else if (co.faltaPescoco) add('medidas_atrasadas', 'pescoco:' + seg, 'info', 'Falta a medida do pescoço', 'Com cintura e pescoço eu estimo gordura e massa magra. Sem o pescoço fico só com a cintura.');
    if (co.deltaPeso != null && co.deltaPeso <= -R.perdaMinComposicao && co.deltaMagra != null && co.fracaoMagra > R.fracaoMagraMax)
      add('massa_magra', co.atual.data, 'atencao', 'Massa magra caindo junto com o peso', 'Dos ' + num(Math.abs(co.deltaPeso)) + ' kg perdidos em ' + co.dias + ' dias, perto de ' + num(Math.abs(co.deltaMagra)) + ' kg saíram de massa magra pela estimativa de fita. Segure o déficit, feche a proteína todo dia e mantenha as cargas.');
    if (co.atual && co.atual.cinturaAltura <= R.cinturaAltura) add('cintura_meta', 'metade', 'vitoria', 'Cintura abaixo de metade da altura', num(co.atual.cintura) + ' cm para ' + num(perfil().altura_cm, 0) + ' cm de altura. É o corte que mais pesa para a saúde.');
    const mcs = marcos(data).filter(m => m.atingido), um = mcs[mcs.length - 1];
    if (um) add('marco_peso', String(um.kg), 'vitoria', um.final ? 'Meta de peso atingida: ' + num(um.kg, 0) + ' kg' : 'Marco: média abaixo de ' + num(um.kg, 0) + ' kg', um.final ? 'A média de 7 dias chegou na meta da fase.' : 'Faltam ' + num(p.falta) + ' kg para a meta da fase.');
    const ord = {atencao: 0, info: 1, vitoria: 2};
    return A.sort((a, b) => ord[a.grav] - ord[b.grav]);
  }
  // ---------- resumo de sessão e relatório ----------
  // Quilos levantados: sem tempo, sem distância e sem o peso da ajuda.
  const volumeDaSessao = sid => soma(exDaSessao(sid).map(se => contaAjuda(N.por('tb_exercicio', se.exercicio_id) || {}) ? 0 : soma(seriesDe(se.sessao_exercicio_id).filter(x => feita(x) && deTrabalho(x)).map(x => (+x.carga_kg || 0) * (x.repeticoes || 0)))));
  function resumoSessao(s) {
    const exs = exDaSessao(s.sessao_id), fs = feitasDaSessao(s.sessao_id), vol = volumeDaSessao(s.sessao_id);
    const antS = !s.treino_id ? null : N.de('tb_sessao', 'treino_id', s.treino_id).filter(x => x.data_sessao < s.data_sessao && feitasDaSessao(x.sessao_id).length).sort(cmp('data_sessao')).pop();
    const volAnt = antS ? volumeDaSessao(antS.sessao_id) : null, pres = s.treino_id ? prescricao(s.treino_id) : [];
    const alvo = soma(pres.map(t => t.series_alvo)), naFaixa = soma(exs.map(se => { const te = se.treino_exercicio_id && N.por('tb_treino_exercicio', se.treino_exercicio_id); return seriesDe(se.sessao_exercicio_id).filter(x => feita(x) && deTrabalho(x) && (!te || !(x.repeticoes > 0) || x.repeticoes >= te.repeticoes_min)).length; }));
    const recordes = exs.map(se => { const f = seriesDe(se.sessao_exercicio_id).filter(x => feita(x) && deTrabalho(x) && x.carga_kg > 0 && x.repeticoes > 0); if (!f.length) return null; const b = melhor(f), ant = [].concat.apply([], historico(se.exercicio_id, s.data_sessao).map(h => h.series)).filter(x => x.carga_kg > 0);
      return ant.length && e1rm(b) > Math.max.apply(null, ant.map(e1rm)) + 0.01 ? {nome: (N.por('tb_exercicio', se.exercicio_id) || {}).nome, serie: b} : null; }).filter(Boolean);
    const min = s.iniciada_em && s.concluida_em ? Math.round(((new Date(s.concluida_em) - new Date(s.iniciada_em)) / 1000 - (s.pausa_segundos || 0)) / 60) : null;
    return {series: fs.length, alvo, volume: vol, variacaoVolumePct: volAnt ? (vol - volAnt) / volAnt * 100 : null, cumprimento: alvo ? Math.min(100, Math.round(naFaixa / alvo * 100)) : null, minutos: min != null && min > 0 && min < 300 ? min : null, recordes};
  }
  function relatorio(dias) {
    const h = U.hoje(), de = addDias(h, -(dias - 1)), L = [], p = peso(h), gt = gasto(h), ad = aderencia(h);
    L.push('PROJETO SHAPE · ' + fmtData(de) + ' a ' + fmtData(h));
    L.push('Metas: ' + meta('kcal', h) + ' kcal · ' + meta('proteina_g', h) + ' g de proteína');
    if (p) L.push('Peso: média 7 dias ' + num(p.atual) + ' kg' + (p.ritmoKg != null ? ' · ritmo ' + num(p.ritmoKg, 2) + ' kg/semana (' + num(p.ritmoPct, 2) + '%)' : '') + (p.fase ? ' · meta ' + num(p.fase.peso_meta_kg) + ' kg' : ''));
    if (gt.tdee) L.push('Gasto estimado: ' + gt.tdee + ' kcal (' + gt.base + ', confiança ' + gt.confianca + ')');
    L.push('Aderência 7 dias: ' + ad.nota + '/100 · ' + ad.partes.map(x => x.nome.toLowerCase() + ' ' + x.valor + '/' + x.alvo).join(' · '));
    const al = alertas(h); if (al.length) { L.push('', 'ALERTAS'); al.forEach(a => L.push('- ' + a.titulo + ': ' + a.texto)); }
    L.push('', 'DIAS');
    for (let i = 0; i < dias; i++) { const d = addDias(de, i), n = nutricao(d), x = [], pe = medicao('peso_kg', d), so = medicao('sono_h', d), pa = medicao('passos', d), cm = cardioMin(d, d);
      if (pe) x.push('peso ' + pe.valor); if (n.n) x.push(Math.round(n.kcal) + ' kcal, ' + Math.round(n.prot) + ' g prot'); if (cm) x.push('cardio ' + cm + ' min'); if (pa) x.push(pa.valor + ' passos'); if (so) x.push('sono ' + so.valor + ' h');
      if (x.length) L.push(fmtData(d) + ' (' + U.DIAS3[U.diaSemana(d)] + '): ' + x.join(' · ')); }
    L.push('', 'TREINOS');
    N.linhas('tb_sessao').filter(s => s.data_sessao >= de).sort(cmp('data_sessao')).forEach(s => { const r = resumoSessao(s), t = N.por('tb_treino', s.treino_id) || {};
      L.push(fmtData(s.data_sessao) + ' ' + (s.nome || t.nome || 'Treino livre') + (s.concluida_em ? '' : ' (em aberto)') + ': ' + r.series + ' séries, volume ' + Math.round(r.volume) + ' kg' + (s.esforco_percebido ? ', esforço ' + s.esforco_percebido + '/10' : ''));
      exDaSessao(s.sessao_id).forEach(se => { const f = seriesDe(se.sessao_exercicio_id).filter(feita); if (f.length) L.push('  ' + (N.por('tb_exercicio', se.exercicio_id) || {}).nome + ': ' + f.map(x => (x.repeticoes > 0 ? kg(x.carga_kg) + '×' + x.repeticoes : [x.distancia_m > 0 ? kg(x.distancia_m) + ' m' : null, x.tempo_segundos > 0 ? U.seg2(x.tempo_segundos) + ' min' : null, x.carga_kg > 0 ? kg(x.carga_kg) + ' kg' : null].filter(Boolean).join(' · ')) + (deTrabalho(x) ? '' : ' (aquecimento)') + (x.rir != null ? ' (sobra ' + x.rir + ')' : '')).join(', ')); });
      if (s.observacao) L.push('  nota: ' + s.observacao); });
    const ds = N.linhas('tb_registro_dor').filter(x => x.data_registro >= de).sort(cmp('data_registro'));
    if (ds.length) { L.push('', 'DOR'); ds.forEach(x => L.push(fmtData(x.data_registro) + ' ' + ((N.por('tb_regiao_corporal', x.regiao_corporal_id) || {}).nome || '') + ': ' + x.intensidade + '/10 (' + x.momento_dor_id + ')')); }
    return L.join('\n');
  }
  g.T = {R, fase, perfil, meta, metaLinha, medicoes, medicao, plano, treinos, treinoDoDia, prescricao, sessaoDe, sessoesDoDia, exDaSessao, seriesDe, seriesDaSessao, feitasDaSessao, feita, deTrabalho, e1rm, melhor,
    refeicoes, nutricao, cardioMin, diasTreinados, regioes, musculos, historico, proxima, forca, dor, ajustesDor, volume, peso, gasto, ajusteCalorias, aderencia, prontidao, semanasSeguidas, alertas, resumoSessao, relatorio, pontoZero, bemEstar, gorduraPct, composicao, marcos, recordes, fecharSemana};
})(typeof window !== 'undefined' ? window : globalThis);
