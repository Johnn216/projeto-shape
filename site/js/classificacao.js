// Classificação: recordes, classe de cada exercício (avança, segura, para), treino contra o anterior e nível de força.
// Só contas sobre os registros, sempre refeitas a partir deles: corrigir um treino antigo corrige tudo aqui. Nada é gravado.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, {addDias, diasEntre, media, soma, num, kg, esc, fmtData, seg2} = U;
  // ---------- parâmetros das regras (um lugar só) ----------
  const R = {
    janela: 56, janelaLonga: 84, recente: 28, minTendencia: 4, minDiasTendencia: 14, minParado: 6, minRecente: 3, minAntes: 2,
    sobePct: 2, paradoPct: 1, margemPct: 2.5,   // variação em 4 semanas; a margem é uma repetição a mais, que é oscilação normal
    platoSemanas: 5, platoSemanasDesce: 3, platoDescePct: 0.2,   // quanto o exercício fica parado antes de virar aviso
    folgaTempo: 3,                                         // exercício por tempo ou distância oscila mais: os mesmos limites, três vezes maiores
    pausaDias: 14, pausaVezes: 2.5, voltaDias: 28, voltaPct: 97, semTreinar: 21,
    comparaPct: 1, comparaVolumePct: 5,
    nivelReps: 10, nivelDias: 90
  };
  const EPS = 0.005;
  const semAcento = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  const mediana = xs => { const o = xs.slice().sort((a, b) => a - b), m = o.length >> 1; return !o.length ? null : o.length % 2 ? o[m] : (o[m - 1] + o[m]) / 2; };
  const maxDe = xs => xs.reduce((a, b) => b > a ? b : a, -Infinity);

  // ---------- unidade de carga: a conta é sempre em quilos, só o texto muda. AJ e CALC carregam depois deste arquivo ----------
  const LB = 0.45359237, un = () => g.AJ && g.AJ.treino && g.AJ.treino.ler().unidade === 'lb' ? 'lb' : 'kg';
  const cargaTxt = v => un() === 'kg' ? kg(v) + ' kg' : g.CALC ? g.CALC.txtUn(v, 'lb') : kg(v / LB) + ' lb';
  const naUn = v => un() === 'lb' ? v / LB : v, inteiroTxt = v => num(naUn(v), 0) + ' ' + un();   // força estimada e volume, sem casas

  // ---------- memória: vale até alguma tabela de treino mudar (N.linhas devolve outra lista a cada mudança) ----------
  const DEPENDE = ['tb_serie', 'tb_sessao', 'tb_sessao_exercicio', 'tb_exercicio', 'tb_medicao', 'tb_fase', 'tb_perfil', 'tb_treino_exercicio', 'tb_pausa'].concat(N.tem && N.tem('tb_ciclo') ? ['tb_ciclo'] : []);
  let refs = [], memo = new Map();
  function guarda(chave, f) {
    const agora = DEPENDE.map(t => N.linhas(t));
    if (agora.some((l, i) => l !== refs[i])) { refs = agora; memo = new Map(); }
    if (!memo.has(chave)) memo.set(chave, f());
    return memo.get(chave);
  }

  // ---------- leitura ----------
  // carga: kg × repetições. corpo: peso do corpo, com ou sem carga extra. assistido: a carga é a ajuda, menos é melhor. tempo: segundos. distancia: metros.
  const REGISTRO = {carga_reps: 'carga', corpo_reps: 'corpo', corpo_lastro: 'corpo', corpo_ajuda: 'assistido', tempo: 'tempo', tempo_carga: 'tempo', distancia_tempo: 'distancia', distancia_carga: 'distancia'};
  const doCatalogo = exId => g.CAT && g.CAT.doExercicio ? g.CAT.doExercicio(exId) : null;
  // Vale o tipo gravado no exercício, depois o do catálogo; sem os dois, o nome e o equipamento.
  function tipoDe(exId) {
    const ex = N.por('tb_exercicio', exId) || {}, n = semAcento(ex.nome), reg = ex.tipo_registro_id || (doCatalogo(exId) || {}).registro;
    if (REGISTRO[reg]) return REGISTRO[reg];
    if (/^prancha\b/.test(n)) return 'tempo';
    if (/\bassistid[oa]\b/.test(n)) return 'assistido';
    return ex.tipo_equipamento_id === 'peso_corporal' ? 'corpo' : 'carga';
  }
  const ehDeload = s => !!(s && s.eh_deload);
  const segundos = x => +x.tempo_segundos || x.repeticoes || 0, metros = x => +x.distancia_m || 0;   // sem o campo de tempo, os segundos vêm no lugar das repetições
  const valeSerie = (x, tipo) => !!x.concluida_em && T.deTrabalho(x) && (tipo === 'tempo' ? segundos(x) > 0 : tipo === 'distancia' ? metros(x) > 0 : x.repeticoes > 0);
  const quando = s => s.data_sessao + '|' + (s.iniciada_em || s.concluida_em || '') + '|' + s.sessao_id;
  // Treinos em que o exercício teve série feita, do mais antigo ao mais novo.
  const sessoes = exId => guarda('s:' + exId, () => {
    const tipo = tipoDe(exId), por = new Map();
    N.de('tb_sessao_exercicio', 'exercicio_id', exId).forEach(se => {
      const s = N.por('tb_sessao', se.sessao_id); if (!s) return;
      const f = T.seriesDe(se.sessao_exercicio_id).filter(x => valeSerie(x, tipo)); if (!f.length) return;
      const a = por.get(s.sessao_id); if (a) a.series = a.series.concat(f); else por.set(s.sessao_id, {data: s.data_sessao, sessao_id: s.sessao_id, ordem: quando(s), deload: ehDeload(s), series: f});
    });
    return Array.from(por.values()).sort((a, b) => a.ordem < b.ordem ? -1 : a.ordem > b.ordem ? 1 : 0);
  });
  // Peso do corpo de referência, um só para todo o histórico: emagrecer não pode parecer ganho nem perda na barra fixa.
  const pesoRef = () => guarda('peso', () => T.pesoRef());
  // Força da série num número só, comparável entre treinos do mesmo exercício.
  function forcaDe(x, tipo) {
    const c = +x.carga_kg || 0;
    if (tipo === 'tempo') return segundos(x);
    if (tipo === 'distancia') return metros(x) * (c || 1);
    if (tipo === 'carga') return T.e1rm(x);
    return Math.max(1, tipo === 'corpo' ? pesoRef() + c : pesoRef() - c) * (1 + x.repeticoes / 30);
  }

  // ---------- recordes ----------
  const NOMES = {carga: 'Maior carga', forca: 'Força estimada', tempo: 'Maior tempo', distancia: 'Maior distância', reps: 'Mais repetições', volume_serie: 'Volume da série', volume_treino: 'Volume no treino', carga_por_reps: 'Carga para as repetições'};
  const ORDEM = ['carga', 'forca', 'tempo', 'distancia', 'reps', 'volume_serie', 'volume_treino'];   // do mais ao menos importante
  // O que vira aviso em cada tipo. Mais repetições com carga leve não é recorde de quem treina com peso: fica só na tabela.
  const AVISA = {carga: ['carga', 'forca', 'volume_serie', 'volume_treino'], corpo: ['carga', 'forca', 'reps', 'volume_treino'], assistido: ['carga', 'forca'], tempo: ['carga', 'tempo', 'volume_treino'], distancia: ['carga', 'distancia', 'volume_treino']};
  const nomeRecorde = (t, tipo) => t === 'carga' && tipo === 'assistido' ? 'Menor ajuda' : t === 'volume_treino' && tipo === 'corpo' ? 'Repetições no treino' : t === 'volume_treino' && tipo === 'tempo' ? 'Tempo no treino' : t === 'volume_treino' && tipo === 'distancia' ? 'Distância no treino' : NOMES[t];
  const tempoTxt = s => s < 60 ? num(s, 0) + ' s' : seg2(s) + ' min';
  const distTxt = m => m < 1000 ? kg(m) + ' m' : kg(m / 1000) + ' km';
  function serieTxt(x, tipo) {
    const c = +x.carga_kg || 0;
    if (tipo === 'distancia') return distTxt(metros(x)) + (c ? ' com ' + cargaTxt(c) : x.tempo_segundos ? ' em ' + tempoTxt(+x.tempo_segundos) : '');
    if (tipo === 'tempo') return tempoTxt(segundos(x)) + (c ? ' com ' + cargaTxt(c) : '');
    if (tipo === 'corpo') return c ? '+' + cargaTxt(c) + ' × ' + x.repeticoes : x.repeticoes + (x.repeticoes === 1 ? ' repetição' : ' repetições');
    if (tipo === 'assistido') return x.repeticoes + ' × com ' + cargaTxt(c) + ' de ajuda';
    return cargaTxt(c) + ' × ' + x.repeticoes;
  }
  const volumeDe = (x, tipo) => tipo === 'tempo' ? segundos(x) : tipo === 'distancia' ? metros(x) : tipo === 'carga' ? (+x.carga_kg || 0) * x.repeticoes : x.repeticoes;
  function textoDe(t, r, tipo) {
    if (t === 'volume_treino') return tipo === 'tempo' ? tempoTxt(r.v) + ' no treino' : tipo === 'distancia' ? distTxt(r.v) + ' no treino' : tipo === 'carga' ? inteiroTxt(r.v) + ' no treino' : num(r.v, 0) + ' repetições no treino';
    return serieTxt(r.serie, tipo) + (t === 'volume_serie' ? ' (' + inteiroTxt(r.v) + ')' : '');
  }
  // As marcas de um conjunto de séries. Em "v", maior é sempre melhor (na ajuda, o sinal é trocado).
  function marcas(series, tipo) {
    const o = {}, poe = (t, v, serie) => { if (!o[t] || v > o[t].v + EPS || (Math.abs(v - o[t].v) <= EPS && serie && forcaDe(serie, tipo) > forcaDe(o[t].serie, tipo))) o[t] = {v, serie}; };
    series.forEach(x => {
      const c = +x.carga_kg || 0;
      if (tipo === 'assistido') poe('carga', -c, x); else if (c > 0) poe('carga', c, x);
      if (tipo === 'tempo') return poe('tempo', segundos(x), x);
      if (tipo === 'distancia') return poe('distancia', metros(x), x);
      if (tipo !== 'corpo' || c > 0) { if (tipo !== 'carga' || c > 0) poe('forca', forcaDe(x, tipo), x); }
      poe('reps', x.repeticoes, x);
      if (tipo === 'carga' && c > 0) poe('volume_serie', c * x.repeticoes, x);
    });
    const vt = soma(series.map(x => volumeDe(x, tipo)));
    if (vt > 0) o.volume_treino = {v: vt, serie: null};
    return o;
  }
  const supera = (a, b) => !!a && !!b && a.v > b.v + EPS;
  const junta = (base, m, extra) => { Object.keys(m).forEach(t => { if (!base[t] || m[t].v > base[t].v + EPS || (t === 'reps' && m[t].v === base[t].v && +m[t].serie.carga_kg > +base[t].serie.carga_kg)) base[t] = Object.assign({}, m[t], extra); }); return base; };
  // Maior carga já feita com pelo menos n repetições: 100 kg × 8 vale também para 5.
  const FAIXAS = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20];
  function cargaPorReps(ss) {
    const xs = [].concat.apply([], ss.map(s => s.series.filter(x => +x.carga_kg > 0).map(x => ({reps: x.repeticoes, carga: +x.carga_kg, data: s.data, sessao_id: s.sessao_id}))));
    return FAIXAS.map(n => { const m = xs.filter(x => x.reps >= n).reduce((a, x) => !a || x.carga > a.carga ? x : a, null); return m && {reps: n, carga: m.carga, feitas: m.reps, data: m.data, sessao_id: m.sessao_id}; }).filter(Boolean);
  }
  // Todos os recordes de um exercício até uma data. Sem histórico, null.
  function recordes(exId, data) {
    const tipo = tipoDe(exId), ss = sessoes(exId).filter(s => !data || s.data <= data); if (!ss.length) return null;
    const b = {}; ss.forEach(s => junta(b, marcas(s.series, tipo), {data: s.data, sessao_id: s.sessao_id}));
    const itens = ORDEM.filter(t => b[t]).map(t => ({tipo: t, nome: nomeRecorde(t, tipo), valor: Math.abs(b[t].v), serie: b[t].serie, texto: t === 'forca' && tipo === 'carga' ? inteiroTxt(b[t].v) + ' (' + serieTxt(b[t].serie, tipo) + ')' : textoDe(t, b[t], tipo), data: b[t].data, sessao_id: b[t].sessao_id}));
    return {id: exId, nome: (N.por('tb_exercicio', exId) || {}).nome, tipo, sessoes: ss.length, itens, porReps: tipo === 'carga' || tipo === 'corpo' ? cargaPorReps(ss) : []};
  }
  // Quais recordes esta série acabou de bater, do mais ao menos importante. Chamar depois de gravar a série como feita.
  function recordesDaSerie(serieId) {
    const x = N.por('tb_serie', serieId), se = x && N.por('tb_sessao_exercicio', x.sessao_exercicio_id); if (!se) return [];
    const tipo = tipoDe(se.exercicio_id); if (!valeSerie(x, tipo)) return [];
    const todas = sessoes(se.exercicio_id), i = todas.findIndex(s => s.sessao_id === se.sessao_id), antes = todas.slice(0, i); if (!antes.length) return [];
    const outras = todas[i].series.filter(y => y !== x && y.serie_id !== x.serie_id && (y.concluida_em < x.concluida_em || (y.concluida_em === x.concluida_em && y.ordem < x.ordem)));
    const base = {}; antes.forEach(s => junta(base, marcas(s.series, tipo)));
    const vt = base.volume_treino, m = marcas([x], tipo), jaFeito = marcas(outras, tipo), total = marcas(outras.concat([x]), tipo);
    delete jaFeito.volume_treino; junta(base, jaFeito);
    const out = AVISA[tipo].filter(t => t === 'volume_treino' ? supera(total[t], vt) && !(soma(outras.map(y => volumeDe(y, tipo))) > vt.v + EPS) : supera(m[t], base[t]))
      .map(t => ({tipo: t, nome: nomeRecorde(t, tipo), texto: textoDe(t, t === 'volume_treino' ? total[t] : m[t], tipo), anterior: textoDe(t, t === 'volume_treino' ? vt : base[t], tipo)}));
    if (!out.length && tipo === 'carga' && +x.carga_kg > 0) {
      const ant = maxDe([].concat.apply(outras, antes.map(s => s.series)).filter(y => y.repeticoes >= x.repeticoes && +y.carga_kg > 0).map(y => +y.carga_kg));
      if (isFinite(ant) && +x.carga_kg > ant + EPS) out.push({tipo: 'carga_por_reps', nome: 'Carga para ' + x.repeticoes + (x.repeticoes === 1 ? ' repetição' : ' repetições'), texto: serieTxt(x, tipo), anterior: cargaTxt(ant)});
    }
    return out;
  }
  // Um item por exercício em cada treino que bateu recorde: o mais importante. Uma passada por todo o histórico.
  const recordesBatidos = () => guarda('batidos:' + un(), () => {
    const out = [];
    N.linhas('tb_exercicio').forEach(ex => {
      const tipo = tipoDe(ex.exercicio_id), base = {};
      sessoes(ex.exercicio_id).forEach((s, i) => {
        const m = marcas(s.series, tipo), t = i ? AVISA[tipo].find(k => supera(m[k], base[k])) : null;
        if (t) out.push({data: s.data, sessao_id: s.sessao_id, exercicio_id: ex.exercicio_id, tipo: t, nome: nomeRecorde(t, tipo), texto: textoDe(t, m[t], tipo)});
        junta(base, m);
      });
    });
    const ordem = new Map(N.linhas('tb_sessao').map(s => [s.sessao_id, quando(s)]));
    return out.sort((a, b) => { const x = ordem.get(a.sessao_id), y = ordem.get(b.sessao_id); return x < y ? -1 : x > y ? 1 : 0; });
  });
  // Os recordes de um treino, para o resumo ao concluir: os mesmos que o Histórico conta.
  const recordesDoTreino = sid => recordesBatidos().filter(r => r.sessao_id === sid);

  // ---------- classe do exercício ----------
  const CLASSES = {
    avancando: {nome: 'Avançando', tom: 'good'}, estavel: {nome: 'Estável', tom: ''}, parado: {nome: 'Parado', tom: 'warn'}, caindo: {nome: 'Caindo', tom: 'bad'},
    voltando: {nome: 'Voltando', tom: ''}, sem_dados: {nome: 'Poucos dados', tom: ''}
  };
  // Inclinação pela mediana das inclinações entre pares (Theil-Sen): um dia ruim ou um dia ótimo não muda a tendência.
  function inclinacao(p) {
    const q = [];
    for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) { const d = diasEntre(p[i].data, p[j].data); if (d > 0) q.push((p[j].v - p[i].v) / d); }
    return mediana(q) || 0;
  }
  // A última parada longa: 14 dias ou mais, e bem acima do intervalo de costume deste exercício.
  function ultimaPausa(ss) {
    const iv = ss.slice(1).map((s, i) => diasEntre(ss[i].data, s.data));
    for (let i = iv.length - 1; i >= 0; i--) { if (!(iv[i] >= R.pausaDias)) continue; const m = mediana(iv.filter((_, j) => j !== i)); if (m == null || iv[i] > m * R.pausaVezes) return {i: i + 1, dias: iv[i], voltouEm: ss[i + 1].data}; }
    return null;
  }
  // O que um período mostra: o ritmo, quanto mudou e se parou. "recente" são os dias do fim comparados com o que veio antes deles.
  function mede(ps, data, recente, f) {
    const m = mediana(ps.map(p => p.v)), inc = inclinacao(ps), v4 = m > 0 ? inc * 28 / m * 100 : 0, melhor = maxDe(ps.map(p => p.v));
    const corte = addDias(data, -recente), rec = ps.filter(p => p.data > corte), ant = ps.filter(p => p.data <= corte);
    // v4 é o ritmo, que decide a classe. O que a tela mostra é quanto a mesma tendência mudou de ponta a ponta, com o período de onde saiu.
    const dias = diasEntre(ps[0].data, ps[ps.length - 1].data), inicio = m - inc * dias / 2;
    const basta = ps.length >= R.minParado && rec.length >= R.minRecente && ant.length >= R.minAntes, melhorAnt = maxDe(ant.map(p => p.v)), melhorRec = maxDe(rec.map(p => p.v));
    // Subiu antes e parou: a tendência do período ainda aponta para cima, mas nada do fim passou o que já tinha feito.
    const parouDeSubir = basta && melhorRec <= melhorAnt + EPS && inclinacao(rec) * 28 / m * 100 < R.paradoPct * f;
    return {basta, parouDeSubir, v4, usadas: ps.length, mudouPct: inc * dias / (inicio > 0 ? inicio : m || 1) * 100, semanas: Math.round(dias / 7), diasSemMelhora: diasEntre(ps.find(p => p.v >= melhor - EPS).data, data),
      parado: parouDeSubir || (basta && v4 < R.paradoPct * f && melhorRec <= melhorAnt * (1 + R.margemPct * f / 100))};
  }
  // Uma classe só por exercício. "pontos" é a força de cada treino: [{data, v, deload}], em ordem. "quedaPct" vem de T.quedas: só a conta única diz que caiu; a tendência daqui serve para subir e parar.
  function classifica(pontos, data, folga, quedaPct) {
    const f = folga || 1, ss = pontos.filter(p => p.data <= data), o = {classe: 'sem_dados', motivo: 'nunca', variacaoPct: null, mudouPct: null, semanas: null, sessoes: ss.length, pausa: null, diasSemTreinar: null, diasSemMelhora: null};
    if (!ss.length) return o;
    o.diasSemTreinar = diasEntre(ss[ss.length - 1].data, data);
    if (o.diasSemTreinar > R.semTreinar) { o.motivo = 'sem_treinar'; return o; }
    let ps = ss.slice(); const pz = ultimaPausa(ss);
    if (pz) {
      const antes = ss.slice(0, pz.i).filter(p => !p.deload).slice(-3), depois = ss.slice(pz.i), ref = antes.length ? mediana(antes.map(p => p.v)) : null;
      const voltou = ref == null ? 0 : depois.findIndex(p => p.v >= ref * R.voltaPct / 100);
      if (voltou >= 0) ps = ss.slice(0, pz.i).concat(depois.slice(voltou));                         // já recuperou: a subida da volta sai da conta
      else if (quedaPct == null && diasEntre(pz.voltouEm, data) <= R.voltaDias) return Object.assign(o, {classe: 'voltando', motivo: 'pausa', pausa: {dias: pz.dias, voltouEm: pz.voltouEm, faltaPct: (1 - maxDe(depois.map(p => p.v)) / ref) * 100}});
      else ps = depois;                                                                              // não recuperou em 4 semanas: conta daqui em diante
    }
    const nosUltimos = n => { const xs = ps.filter(p => !p.deload && p.data > addDias(data, -n)); return xs.some(p => p.anotada === false) ? xs.map(p => Object.assign({}, p, {v: p.feito})) : xs; };      // faltou anotar a sobra em algum: todos pelo que foi feito
    const longa = nosUltimos(R.janelaLonga); ps = nosUltimos(R.janela);
    o.usadas = ps.length;
    if (quedaPct != null) { o.classe = 'caindo'; o.motivo = 'queda'; o.quedaPct = quedaPct; }      // a queda provada vale também com poucos treinos
    if (ps.length < R.minTendencia || diasEntre(ps[0].data, ps[ps.length - 1].data) < R.minDiasTendencia) { if (quedaPct == null) o.motivo = 'poucas_sessoes'; return o; }
    const x = mede(ps, data, R.recente, f), mostra = y => { o.variacaoPct = y.v4; o.mudouPct = y.mudouPct; o.semanas = y.semanas; o.diasSemMelhora = y.diasSemMelhora; };
    mostra(x); if (quedaPct != null) return o;
    if (x.v4 >= R.sobePct * f && !x.parouDeSubir) { o.classe = 'avancando'; o.motivo = 'tendencia'; return o; }
    // Quem falta, ainda mais com semana leve no ciclo, não junta treinos em 8 semanas para dizer que parou. Aí valem 12 semanas, meio a meio. Com treinos bastantes, só as 8.
    const y = x.basta ? x : mede(longa, data, R.janelaLonga / 2, f);
    if (y.parado) { mostra(y); o.usadas = y.usadas; o.classe = 'parado'; o.motivo = 'sem_melhora'; }
    else { o.classe = 'estavel'; o.motivo = 'oscilacao'; }
    return o;
  }
  const folgaDe = tipo => tipo === 'tempo' || tipo === 'distancia' ? R.folgaTempo : 1;
  // A força de cada treino vem da conta única do Treinador. Só entra a sobra que a pessoa anotou: a presumida pelo ciclo diminui toda semana e esconderia quem está subindo.
  const capsDe = exId => guarda('p:' + exId, () => T.capacidades(exId)), quedasEm = data => guarda('q:' + data, () => T.quedas(data));
  const pontosDe = exId => { const cs = capsDe(exId); return cs.map(c => ({data: c.data, sessao_id: c.sessao_id, v: c.c, feito: c.feito, anotada: c.anotada, deload: c.leve})); };
  const pct = x => { const v = Math.round(x * 10) / 10 || 0; return (v > 0 ? '+' : '') + num(v, 1) + '%'; };   // sem "-0,0%"
  function motivoTxt(c) {
    if (c.classe === 'sem_dados') return c.motivo === 'nunca' ? 'Ainda sem treino.' : c.motivo === 'sem_treinar' ? 'Sem treinar há ' + c.diasSemTreinar + ' dias.' : 'Precisa de ' + R.minTendencia + ' treinos em 2 semanas ou mais para ver a tendência.';
    if (c.classe === 'voltando') return 'De volta depois de ' + c.pausa.dias + ' dias, ' + num(c.pausa.faltaPct, 0) + '% abaixo de antes. É esperado e não conta como queda.';
    if (c.classe === 'parado') return 'Sem melhora de verdade nas últimas 4 semanas.';
    if (c.classe === 'caindo') return pct(c.quedaPct) + ' nas últimas 2 semanas, contra as 4 anteriores.';
    return c.mudouPct < 0 ? 'Oscilando, sem mudança clara em ' + c.semanas + ' semanas.' : pct(c.mudouPct) + ' em ' + c.semanas + ' semanas.';
  }
  const classe = (exId, data) => { const d = data || U.hoje(); return guarda('c:' + exId + ':' + d, () => {
    const tipo = tipoDe(exId), c = classifica(pontosDe(exId), d, folgaDe(tipo), quedasEm(d)[exId]);
    if (c.classe === 'parado' && T.semForca(exId)) { c.classe = 'estavel'; c.motivo = 'oscilacao'; }      // manter o tempo de fôlego que o programa pede não é platô
    return Object.assign({id: exId, nome: (N.por('tb_exercicio', exId) || {}).nome || 'Exercício', tipo}, c, {rotulo: CLASSES[c.classe].nome, tom: CLASSES[c.classe].tom, texto: motivoTxt(c)}); }); };
  // Sem a conta de queda: é a T.quedas que pergunta quem está voltando de uma pausa, para não contar como queda o que a pausa explica.
  const semQueda = (exId, d) => guarda('b:' + exId + ':' + d, () => classifica(pontosDe(exId), d, folgaDe(tipoDe(exId)))), voltando = (exId, d) => { const c = semQueda(exId, d); return c.classe === 'voltando' ? c.pausa.dias : 0; };      // dias da pausa, ou 0
  // Platô que merece aviso. Entre mais de 20 exercícios, quem progride sempre tem algum parado por acaso: carga e repetições sobem em degraus. O acaso passa em poucas semanas, o platô fica.
  // Por isso o exercício precisa estar parado há R.platoSemanas seguidas, ou há R.platoSemanasDesce com a tendência para baixo. O parado há mais tempo vem primeiro. Na Evolução ele aparece como "Parado" desde a primeira.
  function platos(data) {
    const d = data || U.hoje(), semanas = id => { let n = 0; while (n < R.janela / 7 && semQueda(id, addDias(d, -7 * n)).classe === 'parado') n++; return n; };
    return classes(d).filter(c => c.classe === 'parado').map(c => Object.assign({semanasParado: semanas(c.id)}, c)).filter(c => c.semanasParado >= (c.variacaoPct <= -R.platoDescePct ? R.platoSemanasDesce : R.platoSemanas)).sort((a, b) => b.semanasParado - a.semanasParado);
  }
  const URGENCIA = ['caindo', 'parado', 'voltando', 'avancando', 'estavel', 'sem_dados'];
  // Exercícios treinados nas últimas 8 semanas, com o que pede atenção primeiro.
  function classes(data) {
    const d = data || U.hoje(), de = addDias(d, -R.janela);
    return N.linhas('tb_exercicio').filter(ex => sessoes(ex.exercicio_id).some(s => s.data > de && s.data <= d)).map(ex => classe(ex.exercicio_id, d))
      .sort((a, b) => URGENCIA.indexOf(a.classe) - URGENCIA.indexOf(b.classe) || b.sessoes - a.sessoes || (a.nome < b.nome ? -1 : 1));
  }

  // ---------- treino contra o anterior: cada exercício contra a vez anterior dele, que pode ter sido em outra rotina ----------
  function comparaTreino(sid) {
    const s = N.por('tb_sessao', sid); if (!s) return null;
    const exs = Array.from(new Set(T.exDaSessao(sid).map(e => e.exercicio_id))).map(id => {
      const todas = sessoes(id), i = todas.findIndex(x => x.sessao_id === sid); if (i < 0) return null;
      const tipo = tipoDe(id), f = folgaDe(tipo), ant = todas.slice(0, i).filter(x => !x.deload).pop(), o = {id, nome: (N.por('tb_exercicio', id) || {}).nome, tipo, situacao: 'novo', forcaPct: null, volumePct: null, volume: soma(todas[i].series.map(x => volumeDe(x, tipo))), volumeAntes: null, dataAntes: null};
      if (!ant) return o;
      const cs = capsDe(id), ca = cs.find(x => x.sessao_id === ant.sessao_id), ch = cs.find(x => x.sessao_id === sid); o.volumeAntes = soma(ant.series.map(x => volumeDe(x, tipo))); o.dataAntes = ant.data;
      o.forcaPct = ca && ch ? T.entreTreinos(ca, ch) : 0; o.volumePct = o.volumeAntes > 0 ? (o.volume - o.volumeAntes) / o.volumeAntes * 100 : null;
      const v = o.volumePct || 0;
      o.situacao = o.forcaPct > R.comparaPct * f ? 'melhor' : o.forcaPct < -R.comparaPct * f ? 'pior' : v >= R.comparaVolumePct ? 'melhor' : v <= -R.comparaVolumePct ? 'pior' : 'igual';
      return o;
    }).filter(Boolean);
    if (!exs.length) return null;
    const n = k => exs.filter(x => x.situacao === k).length, c = {melhor: n('melhor'), igual: n('igual'), pior: n('pior'), novo: n('novo')}, comp = exs.filter(x => x.situacao !== 'novo');
    const kgs = comp.filter(x => x.tipo === 'carga' && x.volumeAntes > 0), va = soma(kgs.map(x => x.volumeAntes)), volumePct = va ? (soma(kgs.map(x => x.volume)) - va) / va * 100 : null;
    const resultado = ehDeload(s) ? 'deload' : !comp.length ? 'primeiro' : c.melhor > c.pior ? 'melhor' : c.pior > c.melhor ? 'pior' : 'igual';
    const partes = [c.melhor && c.melhor + ' acima', c.igual && c.igual + (c.igual === 1 ? ' igual' : ' iguais'), c.pior && c.pior + ' abaixo'].filter(Boolean);
    const texto = resultado === 'deload' ? 'Semana leve: este treino não entra na comparação.' : resultado === 'primeiro' ? 'Primeira vez destes exercícios. A comparação começa no próximo treino.'
      : 'Contra a vez anterior de cada exercício: ' + (partes.length > 1 ? partes.slice(0, -1).join(', ') + ' e ' + partes[partes.length - 1] : partes[0]) + '.' + (volumePct != null ? ' Volume ' + pct(volumePct) + '.' : '');
    return {sessao_id: sid, resultado, contagem: c, volumePct, exercicios: exs, texto};
  }

  // ---------- nível de força ----------
  // Fonte: van den Hoek e colaboradores, 2024, DOI 10.1016/j.jsams.2024.07.005, CC BY 4.0. Força relativa (carga ÷ peso do corpo) de 809.986 resultados
  // de powerlifting sem equipamento e com antidoping. Percentis 10, 20 ... 90 por categoria de peso: tabela 5 (feminino) e tabela 6 (masculino).
  const FONTE = {nome: 'van den Hoek e colaboradores, 2024', url: 'https://doi.org/10.1016/j.jsams.2024.07.005', licenca: 'CC BY 4.0', resultados: 809986};
  const LEVS = {
    agachamento: {nome: 'Agachamento', catalogo: 'agachamento-com-barra', nomes: ['agachamento livre com barra', 'agachamento com barra', 'agachamento livre', 'agachamento']},
    supino: {nome: 'Supino reto', catalogo: 'supino-reto-com-barra', nomes: ['supino reto com barra', 'supino reto']},
    terra: {nome: 'Levantamento terra', catalogo: 'levantamento-terra-com-barra', nomes: ['levantamento terra', 'levantamento terra com barra', 'terra com barra']}
  };
  const TABELA = {   // [peso máximo da categoria, agachamento, supino, terra]
    masculino: [
      [53, [1.13, 1.31, 1.44, 1.55, 1.64, 1.76, 1.89, 2.05, 2.27], [0.76, 0.85, 0.94, 1.00, 1.08, 1.15, 1.23, 1.34, 1.51], [1.55, 1.74, 1.88, 2.00, 2.12, 2.25, 2.38, 2.52, 2.77]],
      [59, [1.46, 1.70, 1.86, 2.02, 2.18, 2.34, 2.50, 2.68, 2.95], [1.03, 1.19, 1.31, 1.43, 1.54, 1.66, 1.79, 1.97, 2.29], [1.90, 2.17, 2.38, 2.55, 2.71, 2.87, 3.06, 3.24, 3.49]],
      [66, [1.59, 1.84, 2.02, 2.17, 2.30, 2.43, 2.58, 2.73, 2.95], [1.09, 1.25, 1.37, 1.47, 1.56, 1.65, 1.76, 1.88, 2.06], [2.03, 2.31, 2.50, 2.66, 2.80, 2.93, 3.08, 3.24, 3.47]],
      [74, [1.69, 1.93, 2.08, 2.21, 2.33, 2.45, 2.57, 2.71, 2.91], [1.15, 1.30, 1.41, 1.50, 1.58, 1.66, 1.75, 1.86, 2.01], [2.10, 2.35, 2.51, 2.64, 2.77, 2.89, 3.02, 3.17, 3.38]],
      [83, [1.71, 1.92, 2.06, 2.18, 2.29, 2.39, 2.51, 2.64, 2.83], [1.16, 1.30, 1.40, 1.48, 1.56, 1.64, 1.72, 1.82, 1.96], [2.08, 2.30, 2.44, 2.56, 2.68, 2.79, 2.91, 3.05, 3.24]],
      [93, [1.66, 1.86, 2.00, 2.10, 2.20, 2.30, 2.41, 2.54, 2.72], [1.14, 1.27, 1.36, 1.44, 1.52, 1.59, 1.67, 1.76, 1.89], [1.99, 2.19, 2.32, 2.44, 2.54, 2.64, 2.75, 2.88, 3.06]],
      [105, [1.58, 1.77, 1.90, 2.00, 2.10, 2.20, 2.30, 2.43, 2.59], [1.09, 1.22, 1.31, 1.39, 1.46, 1.54, 1.61, 1.70, 1.83], [1.86, 2.05, 2.18, 2.28, 2.38, 2.48, 2.58, 2.70, 2.87]],
      [120, [1.47, 1.66, 1.78, 1.89, 1.98, 2.07, 2.17, 2.28, 2.45], [1.02, 1.16, 1.26, 1.33, 1.40, 1.47, 1.54, 1.63, 1.75], [1.69, 1.87, 2.00, 2.10, 2.18, 2.27, 2.37, 2.49, 2.64]],
      [Infinity, [1.25, 1.45, 1.58, 1.68, 1.78, 1.88, 1.97, 2.09, 2.24], [0.87, 1.01, 1.11, 1.19, 1.26, 1.33, 1.40, 1.48, 1.59], [1.38, 1.56, 1.70, 1.80, 1.89, 1.98, 2.08, 2.18, 2.33]]
    ],
    feminino: [
      [43, [1.00, 1.13, 1.23, 1.33, 1.43, 1.53, 1.64, 1.76, 2.01], [0.63, 0.70, 0.76, 0.82, 0.87, 0.93, 1.00, 1.11, 1.25], [1.33, 1.52, 1.65, 1.78, 1.87, 1.98, 2.09, 2.24, 2.48]],
      [47, [1.22, 1.40, 1.55, 1.67, 1.79, 1.92, 2.05, 2.19, 2.40], [0.74, 0.83, 0.91, 0.98, 1.07, 1.15, 1.24, 1.36, 1.58], [1.64, 1.86, 2.03, 2.16, 2.29, 2.42, 2.57, 2.72, 2.96]],
      [52, [1.27, 1.45, 1.59, 1.69, 1.80, 1.92, 2.03, 2.18, 2.39], [0.74, 0.83, 0.91, 0.97, 1.04, 1.11, 1.19, 1.29, 1.45], [1.66, 1.86, 2.00, 2.13, 2.25, 2.36, 2.50, 2.65, 2.88]],
      [57, [1.26, 1.44, 1.57, 1.68, 1.78, 1.88, 1.99, 2.13, 2.32], [0.72, 0.82, 0.89, 0.95, 1.02, 1.08, 1.16, 1.25, 1.40], [1.64, 1.83, 1.97, 2.09, 2.20, 2.32, 2.44, 2.58, 2.77]],
      [63, [1.22, 1.40, 1.52, 1.63, 1.73, 1.83, 1.93, 2.07, 2.24], [0.70, 0.79, 0.86, 0.92, 0.98, 1.04, 1.12, 1.20, 1.33], [1.59, 1.76, 1.89, 2.00, 2.10, 2.22, 2.33, 2.46, 2.65]],
      [69, [1.18, 1.35, 1.47, 1.57, 1.67, 1.76, 1.86, 1.98, 2.16], [0.67, 0.75, 0.82, 0.88, 0.93, 0.99, 1.06, 1.14, 1.27], [1.52, 1.68, 1.80, 1.90, 2.01, 2.10, 2.21, 2.33, 2.52]],
      [76, [1.15, 1.32, 1.43, 1.53, 1.62, 1.71, 1.82, 1.94, 2.10], [0.64, 0.73, 0.79, 0.85, 0.90, 0.96, 1.03, 1.11, 1.24], [1.46, 1.62, 1.73, 1.84, 1.93, 2.02, 2.13, 2.25, 2.42]],
      [84, [1.06, 1.22, 1.32, 1.42, 1.51, 1.60, 1.69, 1.81, 1.97], [0.60, 0.67, 0.73, 0.78, 0.84, 0.89, 0.96, 1.03, 1.15], [1.36, 1.50, 1.61, 1.70, 1.78, 1.86, 1.96, 2.07, 2.23]],
      [Infinity, [0.85, 1.00, 1.11, 1.20, 1.29, 1.38, 1.47, 1.59, 1.73], [0.50, 0.56, 0.61, 0.66, 0.70, 0.75, 0.80, 0.87, 0.98], [1.07, 1.21, 1.31, 1.39, 1.47, 1.56, 1.65, 1.76, 1.90]]
    ]
  };
  // Percentil 50 por idade (tabelas 3 e 4): até 17, 18 a 35, 36 a 59, 60 a 79, 80 ou mais. O estudo não cruza idade com peso;
  // o Shape cruza: corte da categoria × (mediana da idade ÷ mediana de 18 a 35).
  const IDADES = [[17, 'até 17 anos'], [35, '18 a 35 anos'], [59, '36 a 59 anos'], [79, '60 a 79 anos'], [Infinity, '80 anos ou mais']];
  const MEDIANA_IDADE = {
    masculino: {agachamento: [1.92, 2.28, 2.03, 1.62, 1.11], supino: [1.24, 1.56, 1.51, 1.23, 0.93], terra: [2.28, 2.63, 2.34, 2.02, 1.50]},
    feminino: {agachamento: [1.45, 1.72, 1.51, 1.17, 0.67], supino: [0.81, 0.96, 0.90, 0.72, 0.55], terra: [1.76, 2.06, 1.88, 1.60, 1.16]}
  };
  const NIVEIS = [{id: 'iniciante', nome: 'Iniciante', de: 0}, {id: 'intermediario', nome: 'Intermediário', de: 10}, {id: 'avancado', nome: 'Avançado', de: 50}, {id: 'elite', nome: 'Elite', de: 90}];
  // A tabela é de 1 repetição máxima de verdade: uma repetição vale a própria carga, e série longa estima mal.
  const rm1 = x => x.repeticoes === 1 ? +x.carga_kg : T.e1rm(x);
  // Conta pura: pessoa + 1RM → nível. Fora do alcance da tabela, null.
  function nivelDe(lev, sexo, idade, peso, rm) {
    if (!TABELA[sexo] || !LEVS[lev] || !(idade >= 12) || !(peso > 0) || !(rm > 0)) return null;
    const cat = TABELA[sexo].find(c => peso <= c[0]), fx = IDADES.findIndex(i => idade <= i[0]), md = MEDIANA_IDADE[sexo][lev], cortes = cat[Object.keys(LEVS).indexOf(lev) + 1].map(v => v * md[fx] / md[1]), rel = rm / peso;
    let p; if (rel < cortes[0]) p = 10 * rel / cortes[0]; else if (rel >= cortes[8]) p = 90; else { const i = cortes.findIndex(c => rel < c); p = 10 * (i + (rel - cortes[i - 1]) / (cortes[i] - cortes[i - 1])); }
    const niv = NIVEIS.filter(n => p >= n.de).pop(), prox = NIVEIS[NIVEIS.indexOf(niv) + 1] || null;
    return {nivel: niv.id, nome: niv.nome, percentil: p, relativo: rel, faixaIdade: IDADES[fx][1], categoria: cat[0] === Infinity ? 'acima de ' + TABELA[sexo][TABELA[sexo].length - 2][0] + ' kg' : 'até ' + cat[0] + ' kg',
      proximo: prox ? {id: prox.id, nome: prox.nome, kg: cortes[prox.de / 10 - 1] * peso} : null};
  }
  // Pelo catálogo, que não muda quando a pessoa troca o nome; sem vínculo, pelo nome.
  function ehLevantamento(ex, lev) { const it = doCatalogo(ex.exercicio_id); if (it) return it.id === LEVS[lev].catalogo; return ex.tipo_equipamento_id === 'barra' && LEVS[lev].nomes.includes(semAcento(ex.nome)); }
  // Os três levantamentos, com nível ou com o que falta para calcular.
  function niveis(data) {
    const d = data || U.hoje(), pf = T.perfil() || {}, falta = [];
    if (!TABELA[pf.sexo_biologico_id]) falta.push('sexo biológico'); if (!pf.data_nascimento) falta.push('data de nascimento');
    return Object.keys(LEVS).map(lev => {
      const o = {id: lev, nome: LEVS[lev].nome, exercicio_id: null, resultado: null, falta: falta.slice(), motivo: null};
      const xs = [].concat.apply([], N.linhas('tb_exercicio').filter(ex => ehLevantamento(ex, lev)).map(ex => [].concat.apply([], sessoes(ex.exercicio_id).filter(s => s.data <= d).map(s => s.series.filter(x => +x.carga_kg > 0 && x.repeticoes <= R.nivelReps).map(x => ({x, data: s.data, id: ex.exercicio_id}))))));
      if (!xs.length) { o.motivo = 'sem_treino'; return o; }
      const ult = xs.reduce((a, b) => b.data > a ? b.data : a, ''), b = xs.filter(y => y.data > addDias(ult, -R.nivelDias)).reduce((a, y) => rm1(y.x) > rm1(a.x) ? y : a);
      Object.assign(o, {exercicio_id: b.id, rm: rm1(b.x), serie: b.x, data: b.data});
      const pz = T.peso(b.data), todas = T.medicoes('peso_kg'), peso = pz ? pz.atual : todas.length ? +todas[0].valor : null; if (!peso) o.falta.push('peso');
      if (o.falta.length) { o.motivo = 'falta_dado'; return o; }
      const nasc = pf.data_nascimento, idade = +b.data.slice(0, 4) - +nasc.slice(0, 4) - (b.data.slice(5) < nasc.slice(5) ? 1 : 0);
      o.peso = peso; o.idade = idade; o.resultado = nivelDe(lev, pf.sexo_biologico_id, idade, peso, o.rm); if (!o.resultado) o.motivo = 'fora_da_tabela';
      return o;
    });
  }

  // ---------- cartões prontos para encaixar em qualquer tela ----------
  const min1 = s => s.charAt(0).toLowerCase() + s.slice(1);
  const pill = c => `<span class="pill ${c.tom}">${esc(c.rotulo)}</span>`, resto = (xs, n, f, rot) => xs.slice(0, n).map(f).join('') + (xs.length > n ? `</div><details class="dica"><summary>${esc(rot(xs.length - n))}</summary><div class="lista">${xs.slice(n).map(f).join('')}</div></details><div>` : '');
  function cartaoClasses(data) {
    const cs = classes(data); if (!cs.length) return '';
    const linha = c => `<div class="item"><span class="g">${g.EX ? g.EX.link(c.id, c.nome) : esc(c.nome)}<br><span class="nota">${esc(c.texto)}</span></span>${pill(c)}</div>`;
    return `<section class="card" data-cl="classes"><div class="cab"><h2>Quem avança e quem parou</h2><span class="nota">últimas 8 semanas</span></div><div class="lista">${resto(cs, 8, linha, n => 'Ver mais ' + n)}</div><p class="nota">Um dia ruim não muda a classe. Volta depois de uma pausa e semana de deload marcada não contam como queda.</p></section>`;
  }
  function cartaoNiveis(data) {
    const ns = niveis(data), com = ns.filter(n => n.resultado), cab = '<div class="cab"><h2>Nível de força</h2><span class="nota">por sexo, idade e peso</span></div>';
    const falta = Array.from(new Set([].concat.apply([], ns.map(n => n.falta))));
    const linha = n => { const r = n.resultado;
      if (!r) return `<div class="item"><span class="g">${esc(n.nome)}<br><span class="nota">${n.motivo === 'sem_treino' ? 'Registre este exercício com barra, em séries de até ' + R.nivelReps + ' repetições.' : n.motivo === 'fora_da_tabela' ? 'A tabela começa aos 12 anos.' : 'Falta ' + esc(n.falta.join(' e ')) + '.'}</span></span></div>`;
      const quanto = r.percentil < 10 ? 'ainda entre os 10% iniciais' : 'acima de ' + Math.floor(r.percentil) + '%';
      return `<div class="mus"><div class="cab"><span><b>${esc(n.nome)}</b></span><span class="pill">${esc(r.nome)}</span></div><div class="barra"><i style="width:${Math.max(3, r.percentil).toFixed(0)}%"></i></div><span class="nota">Máxima estimada de ${inteiroTxt(n.rm)} (${esc(serieTxt(n.serie, 'carga'))} em ${fmtData(n.data)}), ${quanto} dos competidores.${r.proximo ? ' Próximo nível: ' + esc(min1(r.proximo.nome)) + ', com ' + num(Math.ceil(naUn(r.proximo.kg) - 1e-6), 0) + ' ' + un() + '.' : ''}</span></div>`; };
    return `<section class="card" data-cl="niveis">${cab}${com.map(linha).join('')}${ns.length > com.length ? `<div class="lista">${ns.filter(n => !n.resultado).map(linha).join('')}</div>` : ''}${falta.length && falta[0] !== 'peso' ? '<div class="acoes"><a class="btn sm" href="#ajustes">Completar perfil</a></div>' : ''}
      <p class="nota">A régua é dura: compara com atletas de competição, não com a academia. Intermediário passa 10% deles, avançado passa 50% e elite passa 90%.</p><p class="nota">Fonte: <a class="lk" href="${FONTE.url}" target="_blank" rel="noopener">${esc(FONTE.nome)}</a>, ${num(FONTE.resultados, 0)} resultados de powerlifting, ${FONTE.licenca}. O ajuste por idade dentro da categoria de peso é do Shape.</p></section>`;
  }
  // Tabela de recordes de um exercício (também para a página do exercício).
  function tabelaRecordes(exId, data) {
    const r = recordes(exId, data); if (!r) return '<p class="nota">Ainda sem recorde.</p>';
    const reps = r.porReps.filter((p, i, xs) => !xs[i + 1] || xs[i + 1].carga !== p.carga);   // uma linha por carga, na maior quantidade de repetições
    return `<div class="rolagem"><table class="tab"><tbody>${r.itens.map(i => `<tr><td>${esc(i.nome)}</td><td>${esc(i.texto)}</td><td class="n">${fmtData(i.data)}</td></tr>`).join('')}</tbody></table></div>` +
      (reps.length > 1 ? `<div class="rolagem"><table class="tab"><thead><tr><th>Repetições</th><th>Maior carga</th><th class="n">Dia</th></tr></thead><tbody>${reps.map(p => `<tr><td>${p.reps}</td><td>${cargaTxt(p.carga)}</td><td class="n">${fmtData(p.data)}</td></tr>`).join('')}</tbody></table></div>` : '');
  }
  function cartaoRecordes(data) {
    const d = data || U.hoje(), rs = N.linhas('tb_exercicio').map(ex => recordes(ex.exercicio_id, d)).filter(Boolean).sort((a, b) => b.sessoes - a.sessoes || (a.nome < b.nome ? -1 : 1)); if (!rs.length) return '';
    const linha = r => { const p = r.itens.find(i => i.tipo === (r.tipo === 'tempo' || r.tipo === 'distancia' ? r.tipo : r.tipo === 'corpo' ? 'reps' : 'carga')) || r.itens[0]; return `<details class="dica" data-ex="${esc(r.id)}"><summary>${esc(r.nome)} · ${esc(p.texto)}</summary>${tabelaRecordes(r.id, d)}</details>`; };
    return `<section class="card" data-cl="recordes"><div class="cab"><h2>Recordes</h2><span class="nota">toque para ver todos</span></div><div class="lista">${resto(rs, 8, linha, n => 'Ver mais ' + n)}</div></section>`;
  }

  g.CL = {R, CLASSES, NIVEIS, FONTE, tipoDe, sessoes, recordes, recordesDaSerie, recordesBatidos, recordesDoTreino, classifica, classe, classes, voltando, platos, comparaTreino, nivelDe, niveis, serieTxt, cartaoClasses, cartaoNiveis, tabelaRecordes, cartaoRecordes};
})(typeof window !== 'undefined' ? window : globalThis);
