// Plano: rascunho, avaliação do treinador, gravação, planos guardados, programas prontos e arquivo para enviar.
// Na conta, mudar o plano sempre fecha a versão em uso e abre outra; na demonstração, plano nunca usado é trocado no lugar.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, S = g.SEMENTE, {addDias, hoje, soma, num} = U;
  const LIM = {treinos: 7, exercicios: 14, seriesLongo: 28, segPorSerie: 45, minAquecimento: 8, seriesDiretas: 4, series: 10, linhas: 20, nota: 300, grupos: 20, conteudo: 100000, arquivo: 300000};
  const cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0, lista = xs => xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : xs[0] || '';
  // Campos novos da rotina só são gravados quando o banco da conta já os conhece; na demonstração, sempre.
  const temAlvos = () => N.tem('tb_treino_serie'), temGuardados = () => N.tem('tb_plano_guardado');
  const linhaEx = (exId, s, a, b, d, r) => ({ref: null, exercicio_id: exId, series_alvo: s, repeticoes_min: a, repeticoes_max: b, descanso_segundos: d, rir_alvo: r, grupo_superserie: null, observacao: null, series: null});

  // ---------- alvo por série ----------
  // Linha: {tipo_serie_id, carga_kg, repeticoes_min, repeticoes_max, rir_alvo, tempo_segundos, distancia_m}; vazio = null. series null = alvo único do exercício.
  const CAMPOS_S = ['carga_kg', 'repeticoes_min', 'repeticoes_max', 'rir_alvo', 'tempo_segundos', 'distancia_m'];
  const linhaSerie = o => { const r = {tipo_serie_id: (o && o.tipo_serie_id) || 'trabalho'}; CAMPOS_S.forEach(c => { r[c] = o && o[c] != null ? +o[c] : null; }); return r; };
  const conta = x => x.tipo_serie_id !== 'aquecimento', normal = x => conta(x) && x.tipo_serie_id !== 'drop';
  // Como o exercício é medido: {c: carga, r: repetições, t: tempo, m: distância}. A regra é a da tela de treino (RT) quando ela está carregada.
  function medida(exId) {
    if (g.RT && g.RT.medida) return g.RT.medida(exId);
    const e = N.por('tb_exercicio', exId) || {}, item = g.CAT.doExercicio(exId), id = e.tipo_registro_id || (item && item.registro) || (e.tipo_equipamento_id === 'peso_corporal' ? 'corpo_reps' : 'carga_reps');
    const t = N.por('tb_tipo_registro', id) || {usa_carga: true, usa_repeticoes: true}; return {id, c: !!t.usa_carga, r: !!t.usa_repeticoes, t: !!t.usa_tempo, m: !!t.usa_distancia};
  }
  const alvosDe = teId => N.de('tb_treino_serie', 'treino_exercicio_id', teId).slice().sort(cmp('ordem')).map(linhaSerie);
  // Abre o alvo único em linhas, uma por série.
  const emLinhas = e => Array.from({length: Math.max(1, e.series_alvo || 0)}, () => linhaSerie(medida(e.exercicio_id).r ? {repeticoes_min: e.repeticoes_min, repeticoes_max: e.repeticoes_max, rir_alvo: e.rir_alvo} : {rir_alvo: e.rir_alvo}));
  // Muda quantas séries normais o exercício tem (sem contar aquecimento e drop). Com alvo por série, tira do fim ou repete a última.
  // Com outro exercício no lugar, a carga alvo sai e, se ele é medido de outro jeito, valem as linhas padrão dele.
  function comSeries(e, n, exId) {
    const o = Object.assign({}, e, {exercicio_id: exId || e.exercicio_id}), mudou = o.exercicio_id !== e.exercicio_id; n = Math.max(1, Math.min(LIM.series, n));
    const a = medida(e.exercicio_id), b = medida(o.exercicio_id), igual = a.r === b.r && a.t === b.t && a.m === b.m;
    if (mudou && !igual) { const p = exNovo(o.exercicio_id); o.series = p.series; }
    if (!o.series) { o.series_alvo = n; return o; }
    let xs = o.series.map(x => Object.assign({}, x, mudou ? {carga_kg: null} : {})), q = xs.filter(normal).length;
    while (q > n) { let i = xs.length - 1; while (!normal(xs[i])) i--; let k = 1; while (xs[i + k] && xs[i + k].tipo_serie_id === 'drop') k++; xs.splice(i, k); q--; }      // o drop sai com a série dele
    while (q < n) { const u = xs.filter(normal).pop() || emLinhas(Object.assign({}, e, {series_alvo: 1}))[0]; xs.push(Object.assign({}, u)); q++; }
    while (xs.filter(conta).length > LIM.series) { const i = xs.map(x => x.tipo_serie_id).lastIndexOf('drop'); if (i < 0) break; xs.splice(i, 1); }
    o.series = xs; o.series_alvo = xs.filter(conta).length; return o;
  }
  // Exercício por tempo ou distância precisa de linhas. Antes de elas existirem, os segundos da prancha ficavam no lugar das repetições.
  function completa(e) {
    if (e.series && e.series.length) return e; const m = medida(e.exercicio_id); if (m.r || !temAlvos()) return Object.assign({}, e, {series: null});
    const x = m.m ? exNovo(e.exercicio_id).series[0] : linhaSerie({tempo_segundos: e.repeticoes_max >= 15 ? e.repeticoes_max : 30}); return Object.assign({}, e, {series: Array.from({length: Math.max(1, +e.series_alvo || 1)}, () => Object.assign({}, x))});
  }
  // O alvo único acompanha as linhas: é ele que o resumo, o volume e quem ainda não lê as linhas usam.
  function acerta(e) {
    e = completa(e); if (!e.series || !e.series.some(conta)) return e;      // só aquecimento: quem avalia mostra o erro
    const o = +e.series_alvo !== e.series.filter(conta).length ? comSeries(e, +e.series_alvo || 1) : Object.assign({}, e), w = o.series.filter(x => normal(x) && x.repeticoes_max != null), r = o.series.find(x => normal(x) && x.rir_alvo != null);
    if (w.length) { const lim = v => Math.max(1, Math.min(50, v)); o.repeticoes_min = lim(Math.min.apply(null, w.map(x => x.repeticoes_min == null ? x.repeticoes_max : x.repeticoes_min))); o.repeticoes_max = lim(Math.max.apply(null, w.map(x => x.repeticoes_max))); }
    if (r) o.rir_alvo = Math.min(5, r.rir_alvo);
    return o;
  }
  // Volta das linhas para um alvo só, com a faixa e a sobra que elas tinham.
  const alvoUnico = e => Object.assign(acerta(e), {series: null});
  const tempoTxt = s => s < 60 ? s + ' s' : U.seg2(s) + ' min', distTxt = m => m >= 1000 ? num(m / 1000, m % 1000 ? 2 : 0) + ' km' : U.kg(m) + ' m';
  const faixaTxt = (a, b) => a == null || a === b ? String(b) : a + '–' + b;
  const serieTxt = x => (x.distancia_m ? distTxt(x.distancia_m) + (x.tempo_segundos ? ' em ' + tempoTxt(x.tempo_segundos) : '') : x.tempo_segundos ? tempoTxt(x.tempo_segundos) : x.repeticoes_max ? faixaTxt(x.repeticoes_min, x.repeticoes_max) : 'livre') + ({falha: ' até a falha', drop: ' drop'}[x.tipo_serie_id] || '');
  // Alvo em uma linha: "3 × 8–12", "3 × 40 s", "12 / 10 / 8". Serve para item do rascunho e para linha de tb_treino_exercicio.
  function alvoTxt(e) {
    const xs = e.series || (e.treino_exercicio_id ? alvosDe(e.treino_exercicio_id) : []); if (!xs.length) return e.series_alvo + ' × ' + faixaTxt(e.repeticoes_min, e.repeticoes_max);
    const w = xs.filter(conta).map(serieTxt), aq = xs.length - w.length;
    return (w.every(t => t === w[0]) ? w.length + ' × ' + w[0] : w.join(' / ')) + (aq ? ' + ' + aq + ' de aquecimento' : '');
  }

  // ---------- supersérie: exercícios seguidos com o mesmo número ----------
  // Só vale grupo de dois ou mais em sequência; o resto perde o número, e os grupos são numerados de novo.
  function arrumaGrupos(ex) {
    let n = 0; for (let i = 0; i < ex.length;) { const v = ex[i].grupo_superserie; let j = i + 1; if (v != null) while (j < ex.length && ex[j].grupo_superserie === v) j++;
      const vale = v != null && j - i > 1; if (vale) n++; for (; i < j; i++) ex[i].grupo_superserie = vale ? 'g' + n : null; }
    ex.forEach(e => { if (e.grupo_superserie != null) e.grupo_superserie = +e.grupo_superserie.slice(1); }); return ex;
  }
  const bloco = (ex, i) => { const v = ex[i].grupo_superserie; if (v == null) return [i, i]; let a = i, b = i; while (a > 0 && ex[a - 1].grupo_superserie === v) a--; while (b < ex.length - 1 && ex[b + 1].grupo_superserie === v) b++; return [a, b]; };
  // Sobe (-1) ou desce (+1). A supersérie anda junta; dentro dela, os exercícios trocam de lugar entre si.
  function moveEx(ex, i, dir) {
    const j = i + dir; if (j < 0 || j >= ex.length) return false;
    if (ex[i].grupo_superserie != null && ex[j].grupo_superserie === ex[i].grupo_superserie) { const x = ex[i]; ex[i] = ex[j]; ex[j] = x; return true; }
    const [a, b] = bloco(ex, i), viz = dir < 0 ? a - 1 : b + 1; if (viz < 0 || viz >= ex.length) return false;
    const [c, d] = bloco(ex, viz), meu = ex.splice(a, b - a + 1); ex.splice.apply(ex, [dir < 0 ? c : a + d - c + 1, 0].concat(meu)); return true;
  }
  function juntaEx(ex, i) { if (i + 1 >= ex.length) return false; const [a] = bloco(ex, i), [, b] = bloco(ex, i + 1); for (let k = a; k <= b; k++) ex[k].grupo_superserie = 99; arrumaGrupos(ex); return true; }
  // Sai da supersérie. Quem estava no meio vai para depois dela, para o grupo continuar junto.
  function separaEx(ex, i) { const x = ex[i]; if (x.grupo_superserie == null) return; const [a, b] = bloco(ex, i); x.grupo_superserie = null; if (i > a && i < b) { ex.splice(i, 1); ex.splice(b, 0, x); } arrumaGrupos(ex); }

  // ---------- rascunho ----------
  // {nome, treinos: [{ref, nome, foco, dias: [0..6], ex: [{ref, exercicio_id, series_alvo, repeticoes_min, repeticoes_max, descanso_segundos, rir_alvo, grupo_superserie, observacao, series}]}]}
  function rascunho() {
    const p = T.plano(); if (!p) return {nome: 'Meu plano', treinos: []};
    const dias = N.de('tb_plano_dia', 'plano_id', p.plano_id);
    return {nome: p.nome, cardio: p.orientacao_cardio || undefined, treinos: T.treinos().map(t => ({ref: t.treino_id, nome: t.nome, foco: t.foco || '', dias: dias.filter(d => d.treino_id === t.treino_id).map(d => d.dia_semana).sort(),
      ex: T.prescricao(t.treino_id).map(te => { const xs = alvosDe(te.treino_exercicio_id); return completa(Object.assign(linhaEx(te.exercicio_id, te.series_alvo, te.repeticoes_min, te.repeticoes_max, te.descanso_segundos, te.rir_alvo), {ref: te.treino_exercicio_id, grupo_superserie: te.grupo_superserie == null ? null : te.grupo_superserie, observacao: te.observacao || null, series: xs.length ? xs : null})); })}))};
  }
  function exNovo(exId) {
    const e = N.por('tb_exercicio', exId) || {}, m = medida(exId), o = e.eh_composto ? linhaEx(exId, 3, 8, 12, 120, 2) : linhaEx(exId, 3, 10, 15, 75, 1);
    if (m.r || !temAlvos()) return o;
    const so = m.t && m.m ? {distancia_m: 1000, tempo_segundos: 360} : m.m ? {distancia_m: 20} : {tempo_segundos: 30}; o.series_alvo = m.t && m.m ? 1 : 3;
    o.series = Array.from({length: o.series_alvo}, () => linhaSerie(so)); return o;
  }
  const semRef = t => ({ref: null, nome: t.nome, foco: t.foco || '', dias: (t.dias || []).slice(), ex: t.ex.map(e => Object.assign({}, e, {ref: null, series: e.series ? e.series.map(x => Object.assign({}, x)) : null}))});
  // Nome que ainda não existe na lista: "Push", "Push (2)", "Push (3)".
  function nomeLivre(nome, usados, max) { const b = nome.trim().replace(/ \(\d+\)$/, ''), tem = n => usados.some(u => g.CAT.sem(u) === g.CAT.sem(n)); if (!tem(nome)) return nome.trim().slice(0, max); for (let i = 2; ; i++) { const n = b.slice(0, max - 5).trim() + ' (' + i + ')'; if (!tem(n)) return n; } }
  function duplicaTreino(d, i) { const t = semRef(d.treinos[i]); t.dias = []; t.nome = nomeLivre(t.nome, d.treinos.map(x => x.nome), 40); d.treinos.splice(i + 1, 0, t); return i + 1; }
  // Põe um treino no rascunho, sem tomar o dia de outro. Devolve a posição ou -1 se o plano já está cheio.
  function somaTreino(d, t) { if (d.treinos.length >= LIM.treinos) return -1; const n = semRef(t), tomados = new Set([].concat.apply([], d.treinos.map(x => x.dias))); n.dias = n.dias.filter(x => !tomados.has(x)); n.nome = nomeLivre(n.nome, d.treinos.map(x => x.nome), 40); d.treinos.push(n); return d.treinos.length - 1; }

  // Um treino feito vira rotina: exercícios na ordem, quantas séries e as repetições que saíram. O que já era da rotina mantém faixa, descanso e nota.
  function treinoDaSessao(sid) {
    const s = N.por('tb_sessao', sid); if (!s) return null; const fez = x => !!x.concluida_em && (x.repeticoes > 0 || x.tempo_segundos > 0 || x.distancia_m > 0), ex = [];
    T.exDaSessao(sid).forEach(se => {
      const ss = T.seriesDe(se.sessao_exercicio_id).filter(fez); if (!ss.some(conta)) return;
      const ja = ex.find(e => e.exercicio_id === se.exercicio_id); if (ja) return void ja.feitas.push.apply(ja.feitas, ss);
      const te = se.treino_exercicio_id && N.por('tb_treino_exercicio', se.treino_exercicio_id), base = te && te.exercicio_id === se.exercicio_id ? linhaEx(te.exercicio_id, 1, te.repeticoes_min, te.repeticoes_max, te.descanso_segundos, te.rir_alvo) : null;
      ex.push(Object.assign(base || exNovo(se.exercicio_id), {da: !!base, observacao: (base && te.observacao) || null, grupo_superserie: se.grupo_superserie == null ? null : se.grupo_superserie, feitas: ss}));
    });
    const itens = ex.slice(0, LIM.exercicios).map(e => {
      const m = medida(e.exercicio_id), w = e.feitas.filter(conta).slice(0, LIM.series), o = Object.assign({}, e, {series: null, series_alvo: w.length}); delete o.feitas; delete o.da;
      const reps = w.filter(x => x.tipo_serie_id !== 'drop' && x.repeticoes > 0).map(x => x.repeticoes);
      if (!e.da && reps.length) { o.repeticoes_min = Math.min(50, Math.min.apply(null, reps)); o.repeticoes_max = Math.min(50, Math.max(Math.max.apply(null, reps), o.repeticoes_min + 2)); }
      const linhas = e.feitas.slice(0, LIM.linhas), cargas = new Set(w.filter(normal).map(x => +x.carga_kg || 0));
      // Só abre em linhas o que o alvo único não conta: tempo, distância, aquecimento, falha, drop ou carga diferente em cada série.
      if (temAlvos() && (!m.r || linhas.some(x => x.tipo_serie_id && x.tipo_serie_id !== 'trabalho') || cargas.size > 1)) { let k = 0;
        o.series = linhas.filter(x => !conta(x) || ++k <= LIM.series).map(x => linhaSerie({tipo_serie_id: x.tipo_serie_id, carga_kg: m.c && x.carga_kg > 0 ? x.carga_kg : null, repeticoes_min: m.r ? x.repeticoes || null : null, repeticoes_max: m.r ? x.repeticoes || null : null, tempo_segundos: m.t ? x.tempo_segundos || x.repeticoes || null : null, distancia_m: m.m ? x.distancia_m || null : null})); }
      return o; });
    if (!itens.length) return null;
    const tr = s.treino_id && N.por('tb_treino', s.treino_id);
    return {ref: null, nome: String(s.nome || (tr && tr.nome) || 'Treino livre').slice(0, 40), foco: (tr && tr.foco) || '', dias: [], ex: arrumaGrupos(itens)};
  }

  // ---------- avaliação: erros que impedem salvar, avisos do treinador e volume semanal por grupo ----------
  function avaliaSeries(e, med, rot, erros) {
    const w = e.series.filter(conta), dentro = (v, a, b) => v == null || (v >= a && v <= b);
    if (!w.length) erros.push(rot + ' só tem aquecimento.'); else if (w.length > LIM.series || e.series.length > LIM.linhas) erros.push(rot + ': use até ' + LIM.series + ' séries, fora o aquecimento.');
    e.series.forEach((x, i) => { const q = rot + ', série ' + (i + 1) + ': ';
      if (!dentro(x.carga_kg, 0, 999)) erros.push(q + 'carga fora do limite.');
      if (med.r && !(dentro(x.repeticoes_min, 1, 1000) && dentro(x.repeticoes_max, 1, 1000) && !(x.repeticoes_min > x.repeticoes_max) && !(x.repeticoes_min != null && x.repeticoes_max == null))) erros.push(q + 'repetições a partir de 1, com o máximo maior ou igual ao mínimo.');
      if (!dentro(x.rir_alvo, 0, 5)) erros.push(q + 'sobra entre 0 e 5.');
      if (med.m ? !(x.distancia_m > 0 && x.distancia_m <= 500000) : med.t && !(x.tempo_segundos >= 1 && x.tempo_segundos <= 86400)) erros.push(q + (med.m ? 'diga a distância.' : 'diga o tempo.')); });
  }
  // Tempo do treino: na supersérie só se descansa no fim da volta, e o drop vem sem descanso antes.
  function minutosDe(ex) {
    if (!ex.length) return 0;
    const seg = soma(ex.map((e, i) => { const n = +e.series_alvo || 0, pausa = e.grupo_superserie != null && ex[i + 1] && ex[i + 1].grupo_superserie === e.grupo_superserie ? 0 : +e.descanso_segundos || 0, xs = e.series && e.series.filter(conta);
      return xs ? soma(xs.map((x, k) => (x.tempo_segundos || LIM.segPorSerie) + (xs[k + 1] && xs[k + 1].tipo_serie_id === 'drop' ? 0 : pausa))) : n * (pausa + LIM.segPorSerie); }));
    return Math.round(seg / 60) + (seg ? LIM.minAquecimento : 0);
  }
  // Corrida gasta articulação e tendão, e não aparece na conta de séries por músculo: até 3 dias por semana, cabe um dia de descanso entre todas.
  // Quem corre 4 dias ou mais já alterna forte e leve. Devolve, para cada treino, se é de corrida que precisa desse descanso.
  const CORRE = /^(corrida|tiros-de-corrida|tiros-na-subida)/;
  function corridas(treinos) {
    const v = treinos.map(t => t.ex.some(e => { const it = e.catalogo_id ? g.CAT.por(e.catalogo_id) : e.exercicio_id && g.CAT.doExercicio(e.exercicio_id); return !!it && CORRE.test(it.id); }));
    return soma(treinos.map((t, i) => v[i] ? (t.dias || []).length : 0)) > 3 ? v.map(() => false) : v;
  }
  // de: para quem é o plano, quando não é para a própria conta: {regioes: [{regiao_corporal_id, nome}], meta: dias por semana, nome}.
  function avalia(d, de) {
    const erros = [], avisos = [], vol = {}, diasDe = {}, usados = {};
    const nomeEx = id => (N.por('tb_exercicio', id) || {}).nome || 'exercício';
    if (!d.nome || d.nome.trim().length < 2) erros.push('Dê um nome ao plano.');
    if (!d.treinos.length) erros.push('Adicione pelo menos um treino.');
    const treinos = d.treinos.map((t, i) => {
      const rot = t.nome && t.nome.trim() || 'Treino ' + (i + 1), series = soma(t.ex.map(e => +e.series_alvo || 0)), ids = new Set();
      if (!t.nome || t.nome.trim().length < 2) erros.push('O treino ' + (i + 1) + ' precisa de um nome.');
      if (!t.ex.length) erros.push(rot + ' está sem exercício.');
      t.ex.forEach(e => { const n = nomeEx(e.exercicio_id);
        if (ids.has(e.exercicio_id)) erros.push(rot + ': ' + n + ' aparece duas vezes.'); ids.add(e.exercicio_id);
        if (!(e.series_alvo >= 1 && e.series_alvo <= 10)) erros.push(rot + ': séries de ' + n + ' entre 1 e 10.');
        if (e.series) avaliaSeries(e, medida(e.exercicio_id), rot + ': ' + n, erros);
        if ((e.observacao || '').length > LIM.nota) erros.push(rot + ': a nota de ' + n + ' passa de ' + LIM.nota + ' letras.');
        if (!e.series && !(e.repeticoes_min >= 1 && e.repeticoes_max <= 50 && e.repeticoes_max >= e.repeticoes_min)) erros.push(rot + ': repetições de ' + n + ' entre 1 e 50, com o máximo maior ou igual ao mínimo.');
        if (!(e.descanso_segundos >= 15 && e.descanso_segundos <= 600)) erros.push(rot + ': descanso de ' + n + ' entre 15 e 600 segundos.');
        if (!(e.rir_alvo >= 0 && e.rir_alvo <= 5)) erros.push(rot + ': sobra alvo de ' + n + ' entre 0 e 5.');
        T.musculos(e.exercicio_id).forEach(m => { vol[m.grupo_muscular_id] = (vol[m.grupo_muscular_id] || 0) + (+e.series_alvo || 0) * m.fator_volume * t.dias.length;
          if (+m.fator_volume === 1) t.dias.forEach(dia => { const k = m.grupo_muscular_id; (diasDe[k] = diasDe[k] || {})[dia] = (diasDe[k][dia] || 0) + (+e.series_alvo || 0); }); }); });
      t.dias.forEach(dia => { if (usados[dia] != null) erros.push(U.DIAS[dia] + ' está em dois treinos.'); usados[dia] = i; });
      if (t.ex.length && !t.dias.length) avisos.push({grav: 'info', texto: rot + ' não está em nenhum dia da semana: fica no plano, mas não entra na agenda nem no volume.'});
      const minutos = minutosDe(t.ex);
      if (series > LIM.seriesLongo) avisos.push({grav: 'atencao', texto: rot + ' tem ' + series + ' séries, perto de ' + minutos + ' minutos. Acima de ' + LIM.seriesLongo + ' a qualidade das últimas cai.'});
      return {series, minutos};
    });
    const nDias = Object.keys(usados).length;
    if (d.treinos.length && !nDias) erros.push('Escolha pelo menos um dia da semana para treinar.');
    const volume = N.linhas('tb_grupo_muscular').slice().sort(cmp('ordem')).map(gm => { const v = vol[gm.grupo_muscular_id] || 0; return {id: gm.grupo_muscular_id, nome: gm.nome, series: v, min: gm.series_min_semana, max: gm.series_max_semana, status: v < gm.series_min_semana ? 'abaixo' : v > gm.series_max_semana ? 'acima' : 'na_faixa'}; });
    const baixo = volume.filter(v => v.status === 'abaixo'), alto = volume.filter(v => v.status === 'acima');
    if (nDias && baixo.length) avisos.push({grav: 'info', texto: 'Volume abaixo da faixa: ' + lista(baixo.map(v => v.nome.toLowerCase() + ' (' + num(v.series, 0) + ' de ' + v.min + ')')) + '.'});
    if (alto.length) avisos.push({grav: 'atencao', texto: 'Volume acima da faixa: ' + lista(alto.map(v => v.nome.toLowerCase() + ' (' + num(v.series, 0) + ', teto ' + v.max + ')')) + '. Mais série não vira mais músculo.'});
    Object.keys(diasDe).forEach(gid => { const ds = diasDe[gid], forte = x => (ds[x] || 0) >= LIM.seriesDiretas, par = [0, 1, 2, 3, 4, 5, 6].find(x => forte(x) && forte((x + 1) % 7));
      if (par != null) avisos.push({grav: 'atencao', texto: ((N.por('tb_grupo_muscular', gid) || {}).nome || gid) + ' em dias seguidos (' + U.DIAS3[par] + ' e ' + U.DIAS3[(par + 1) % 7] + '): menos de 48 horas de descanso para o mesmo grupo.'}); });
    const corre = new Set(), cs = corridas(d.treinos); d.treinos.forEach((t, i) => { if (cs[i]) t.dias.forEach(x => corre.add(x)); });
    const junto = [1, 2, 3, 4, 5, 6, 0].find(x => corre.has(x) && corre.has((x + 1) % 7));
    if (junto != null) avisos.push({grav: 'atencao', texto: 'Corrida em dias seguidos (' + U.DIAS3[junto] + ' e ' + U.DIAS3[(junto + 1) % 7] + '): quem está começando precisa de um dia de descanso entre elas.'});
    const exReg = new Set(), regs = [];              // exercícios cujo grupo principal carrega uma região que a pessoa acompanha
    (de ? de.regioes || [] : T.regioes()).forEach(r => { const af = T.R.afeta[r.regiao_corporal_id]; if (!af || !af.pular.length) return; let pega = false;
      d.treinos.forEach(t => t.ex.forEach(e => { if (T.musculos(e.exercicio_id).some(m => +m.fator_volume === 1 && af.pular.includes(m.grupo_muscular_id))) { exReg.add(nomeEx(e.exercicio_id)); pega = true; } }));
      if (pega) regs.push(r.nome.charAt(0).toLowerCase() + r.nome.slice(1)); });
    if (exReg.size) avisos.push({grav: 'info', texto: lista(Array.from(exReg)) + ' carrega ' + lista(regs) + (de ? ', que ' + (de.nome || 'o aluno') + ' acompanha por causa de dor. Prefira cargas leves no começo.' : ', que você acompanha. Comece leve; com dor 5 ou mais o treinador tira do dia.')});
    const mt = de ? null : T.meta('treinos_semana');
    if (nDias && mt && nDias !== mt) avisos.push({grav: 'info', texto: 'O plano tem ' + nDias + (nDias === 1 ? ' dia' : ' dias') + ' de treino. Ao salvar, a meta semanal passa de ' + mt + ' para ' + nDias + '.'});
    return {valido: !erros.length, erros, avisos, volume, treinos, dias: nDias};
  }

  // ---------- gravação ----------
  // o.guardado: de qual plano guardado veio (uuid ou null). Sem dizer nada, o plano continua ligado ao mesmo de antes.
  function salvar(d, o) {
    d = Object.assign({}, d, {treinos: d.treinos.map(t => Object.assign({}, t, {ex: arrumaGrupos(t.ex.map(acerta))}))});
    const av = avalia(d); if (!av.valido) throw new Error(av.erros[0]);
    const h = hoje(), id = U.uuid, atual = T.plano(), tAtuais = atual ? T.treinos() : [], usado = tAtuais.some(t => N.de('tb_sessao', 'treino_id', t.treino_id).length);
    const noLugar = atual && !usado && N.modo === 'local', mapaT = {}, mapaTE = {}, gid = o && 'guardado' in o ? o.guardado : atual ? atual.plano_guardado_id || null : null, elo = temGuardados() ? {plano_guardado_id: gid} : {}, cardio = cardioDe(d) || (atual ? atual.orientacao_cardio : S.PLANO.orientacao_cardio); let planoId;
    if (noLugar) {                                // nunca usado e sem conta: troca o conteúdo no lugar
      planoId = atual.plano_id;
      tAtuais.forEach(t => T.prescricao(t.treino_id).forEach(te => N.apagaArvore('tb_treino_exercicio', te)));
      N.de('tb_plano_dia', 'plano_id', planoId).slice().forEach(x => N.apaga('tb_plano_dia', x));
      tAtuais.forEach(t => N.apaga('tb_treino', t));
      N.grava('tb_plano', Object.assign({}, atual, {nome: d.nome.trim(), orientacao_cardio: cardio}, elo));
    } else {                                      // a versão atual fecha e a nova vale de hoje em diante. Na conta é sempre assim: outro aparelho, sem internet, pode ter treinado nela
      if (atual) N.grava('tb_plano', Object.assign({}, atual, {vigente_ate: atual.vigente_desde >= h ? atual.vigente_desde : addDias(h, -1)}));
      planoId = id();
      N.grava('tb_plano', Object.assign({plano_id: planoId, nome: d.nome.trim(), vigente_desde: h, vigente_ate: null, aquecimento: atual ? atual.aquecimento : S.PLANO.aquecimento, orientacao_cardio: cardio}, elo));
      if (atual) N.de('tb_plano_orientacao', 'plano_id', atual.plano_id).forEach(o => N.grava('tb_plano_orientacao', Object.assign({}, o, {plano_orientacao_id: id(), plano_id: planoId})));
    }
    d.treinos.forEach((t, i) => { const tid = id(); if (t.ref) mapaT[t.ref] = tid;
      N.grava('tb_treino', {treino_id: tid, plano_id: planoId, nome: t.nome.trim().slice(0, 40), foco: (t.foco || '').trim().slice(0, 120) || null, ordem: i + 1});
      t.dias.forEach(dia => N.grava('tb_plano_dia', {plano_id: planoId, dia_semana: dia, treino_id: tid}));
      t.ex.forEach((e, j) => { const teid = id(); if (e.ref) mapaTE[e.ref] = teid;
        N.grava('tb_treino_exercicio', Object.assign({treino_exercicio_id: teid, treino_id: tid, exercicio_id: e.exercicio_id, ordem: j + 1, series_alvo: +e.series_alvo, repeticoes_min: +e.repeticoes_min, repeticoes_max: +e.repeticoes_max, descanso_segundos: +e.descanso_segundos, rir_alvo: +e.rir_alvo},
          temAlvos() ? {grupo_superserie: e.grupo_superserie == null ? null : e.grupo_superserie, observacao: (e.observacao || '').trim() || null} : {}));
        if (e.series && temAlvos()) e.series.forEach((x, k) => N.grava('tb_treino_serie', Object.assign({treino_serie_id: id(), treino_exercicio_id: teid, ordem: k + 1}, linhaSerie(x)))); }); });
    let movidas = 0;                              // sessões de hoje em diante acompanham a versão nova
    if (!noLugar) N.linhas('tb_sessao').filter(s => s.data_sessao >= h && mapaT[s.treino_id]).forEach(s => { movidas++; N.grava('tb_sessao', Object.assign({}, s, {treino_id: mapaT[s.treino_id]}));
      T.exDaSessao(s.sessao_id).forEach(se => { if (se.treino_exercicio_id) N.grava('tb_sessao_exercicio', Object.assign({}, se, {treino_exercicio_id: mapaTE[se.treino_exercicio_id] || null})); }); });
    const ml = T.metaLinha('treinos_semana', h);  // a meta de treinos por semana acompanha o plano
    if (av.dias && (!ml || +ml.valor !== av.dias)) N.grava('tb_meta', {meta_id: ml && ml.vigente_desde === h ? ml.meta_id : id(), indicador_id: 'treinos_semana', valor: av.dias, vigente_desde: h, origem_meta_id: 'usuario', motivo: 'O plano passou a ter ' + av.dias + (av.dias === 1 ? ' dia' : ' dias') + ' de treino.'});
    const gu = gid && temGuardados() && N.por('tb_plano_guardado', gid); if (gu) guardar(d, {id: gid});      // o guardado em uso é o próprio plano em uso: anda junto
    return {planoId, versaoNova: !(atual && !usado), movidas, dias: av.dias};
  }
  // Versões fechadas que nunca tiveram sessão não guardam história: saem. Na conta esperam um prazo, porque um aparelho sem internet
  // pode ter um treino feito nelas; ficam só as mais novas. Se mesmo assim o treino chegar depois, religa() acha outra rotina para ele.
  const VAZIAS = {dias: 30, max: 6}, idade = p => p.vigente_desde + (p.criado_em || '~');      // linha que ainda não voltou do banco é a mais nova
  function limparVazios() {
    if (N.pendentes()) return 0; let n = 0;
    const vazias = N.linhas('tb_plano').filter(p => p.vigente_ate && !N.de('tb_treino', 'plano_id', p.plano_id).some(t => N.de('tb_sessao', 'treino_id', t.treino_id).length)).sort((a, b) => idade(a) < idade(b) ? 1 : -1);
    const limite = addDias(hoje(), -VAZIAS.dias), local = N.modo === 'local';
    vazias.forEach((p, i) => { if ((local || i >= VAZIAS.max || p.vigente_ate < limite) && N.apagaArvore('tb_plano', p)) n++; });
    return n;
  }

  // ---------- dois aparelhos na mesma conta ----------
  // Rotina do plano em uso com pelo menos metade dos exercícios do treino feito. Com "nome", só serve a de mesmo nome.
  function rotinaDe(sid, nome) {
    const exs = T.exDaSessao(sid).map(e => e.exercicio_id), sem = g.CAT.sem; let melhor = null, pts = 0;
    T.treinos().forEach(t => { if (nome && sem(t.nome) !== sem(nome)) return; const meus = new Set(T.prescricao(t.treino_id).map(e => e.exercicio_id)), n = exs.filter(x => meus.has(x)).length; if (n * 2 >= exs.length && n > pts) { melhor = t; pts = n; } });
    return melhor;
  }
  // Grava só o vínculo: o resto da sessão pode estar mudando em outro aparelho agora.
  function ligaSessao(s, tid) {
    N.grava('tb_sessao', Object.assign({sessao_id: s.sessao_id, treino_id: tid}, tid || s.nome ? {} : {nome: 'Treino livre'}));
    T.exDaSessao(s.sessao_id).forEach(se => ligaExercicio(se, tid));
  }
  function ligaExercicio(se, tid) {
    const te = tid && T.prescricao(tid).find(x => x.exercicio_id === se.exercicio_id), id = te ? te.treino_exercicio_id : null;
    if ((se.treino_exercicio_id || null) !== id) N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se.sessao_exercicio_id, treino_exercicio_id: id});
  }
  // O banco recusou porque a rotina deste treino foi apagada em outro aparelho: o treino passa para a rotina equivalente ou vira treino livre.
  function soltaPresas() {
    N.recusados().forEach(r => {
      if (r.tabela === 'tb_sessao') { const s = N.por('tb_sessao', r.chave); if (!s || !s.treino_id || N.por('tb_treino', s.treino_id)) return; const t = rotinaDe(s.sessao_id); if (t || temAlvos()) ligaSessao(s, t ? t.treino_id : null); }
      else if (r.tabela === 'tb_sessao_exercicio') { const se = N.por('tb_sessao_exercicio', r.chave), s = se && N.por('tb_sessao', se.sessao_id); if (s && se.treino_exercicio_id && !N.por('tb_treino_exercicio', se.treino_exercicio_id)) ligaExercicio(se, s.treino_id); }
    });
  }
  // Depois de baixar: o treino feito em outro aparelho numa versão que fechou, desde o dia em que a de agora começou, passa para ela.
  // Roda a cada 'dados', que também sai quando outra aba grava: sem nada para religar, não grava nada. Plano aberto em dobro o núcleo já resolveu.
  function religa() {
    const p = T.plano(); if (!p) return;
    N.linhas('tb_sessao').filter(s => s.treino_id && s.data_sessao >= p.vigente_desde).forEach(s => {
      const velho = N.por('tb_treino', s.treino_id); if (!velho || velho.plano_id === p.plano_id) return;
      const t = rotinaDe(s.sessao_id, velho.nome); if (t && !T.sessaoDe(t.treino_id, s.data_sessao)) ligaSessao(s, t.treino_id); });
    soltaPresas();
  }
  N.ouvir(tipo => { if (tipo === 'dados') religa(); else if (tipo === 'sinc' && N.modo === 'nuvem') soltaPresas(); });

  // ---------- formato que sai da conta: plano guardado, programa pronto e arquivo ----------
  // {nome, treinos: [{nome, foco, dias, ex: [{exercicio_id, catalogo_id, nome, proprio, series_alvo, ...}]}]}. "proprio" descreve o exercício criado
  // pela pessoa, para nascer de novo em outra conta. Sempre com os campos na mesma ordem, para comparar dois planos pelo texto.
  const NUMS = ['series_alvo', 'repeticoes_min', 'repeticoes_max', 'descanso_segundos', 'rir_alvo'];
  function enxuga(e, eh) {
    const o = {}; if (eh.exercicio_id) o.exercicio_id = eh.exercicio_id; if (eh.catalogo_id) o.catalogo_id = eh.catalogo_id; o.nome = eh.nome;
    if (eh.proprio) o.proprio = {equipamento: eh.proprio.equipamento, composto: !!eh.proprio.composto, registro: eh.proprio.registro || null, musculos: eh.proprio.musculos.map(m => [m[0], +m[1]])};
    NUMS.forEach(c => { o[c] = +e[c]; }); if (e.grupo_superserie != null) o.grupo_superserie = +e.grupo_superserie; if ((e.observacao || '').trim()) o.observacao = e.observacao.trim();
    if (e.series && e.series.length) o.series = e.series.map(x => { const r = {tipo_serie_id: x.tipo_serie_id || 'trabalho'}; CAMPOS_S.forEach(c => { if (x[c] != null) r[c] = +x[c]; }); return r; });
    return o;
  }
  // cardio é a orientação do plano para fora da musculação; só aparece quando existe.
  const cardioDe = c => String((c && c.cardio) || '').trim().slice(0, 400);
  const emForma = c => Object.assign({nome: String(c.nome || '').trim()}, cardioDe(c) ? {cardio: cardioDe(c)} : {}, {treinos: c.treinos.map(t => ({nome: String(t.nome || '').trim(), foco: String(t.foco || '').trim(), dias: (t.dias || []).slice().sort(), ex: t.ex.map(e => enxuga(e, e))}))});
  function empacota(d) {
    return emForma({nome: d.nome, cardio: d.cardio, treinos: d.treinos.map(t => Object.assign({}, t, {ex: arrumaGrupos(t.ex.map(acerta)).map(e => {
      const x = N.por('tb_exercicio', e.exercicio_id) || {}, item = g.CAT.doExercicio(e.exercicio_id);
      return Object.assign({}, e, {catalogo_id: item ? item.id : null, nome: x.nome || (item && item.nome) || 'Exercício', proprio: item ? null : {equipamento: x.tipo_equipamento_id, composto: x.eh_composto, registro: x.tipo_registro_id, musculos: T.musculos(e.exercicio_id).map(m => [m.grupo_muscular_id, +m.fator_volume]).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))}}); })}))});
  }
  // Texto do plano sem o nome e sem os ids da conta: igual quer dizer o mesmo treino.
  const assinatura = c => JSON.stringify(emForma(c).treinos.map(t => Object.assign({}, t, {ex: t.ex.map(e => Object.assign({}, e, {exercicio_id: 0, nome: e.catalogo_id || g.CAT.sem(e.nome), proprio: 0}))})));
  // Volta a ser rascunho. Exercício que a conta não tem entra nela; "novos" são esses, para devolver com CAT.devolver se a pessoa desistir.
  function abre(c) {
    const novos = [], CAT = g.CAT;
    const acha = e => {
      const na = e.exercicio_id && N.por('tb_exercicio', e.exercicio_id); if (na) return na.exercicio_id;
      const item = CAT.por(e.catalogo_id) || CAT.porNome(e.nome), meu = item ? CAT.naConta(item.id) : N.linhas('tb_exercicio').find(x => CAT.sem(x.nome) === CAT.sem(e.nome));
      if (meu && meu.ativo !== false) return meu.exercicio_id;
      let id = meu && meu.exercicio_id;
      if (item) id = CAT.usar(item.id); else if (meu) N.grava('tb_exercicio', Object.assign({}, meu, {ativo: true}));
      else { const p = e.proprio || {}, ms = (p.musculos || []).filter(m => N.por('tb_grupo_muscular', m[0])), eq = N.por('tb_tipo_equipamento', p.equipamento) ? p.equipamento : 'maquina'; if (!ms.length) return null;
        id = CAT.criar({nome: e.nome, tipo_equipamento_id: eq, eh_composto: !!p.composto, principal: ms[0][0], auxiliares: ms.slice(1).map(m => m[0]), tipo_registro_id: p.registro || null}); }
      if (id && !meu) novos.push(id); return id;
    };
    const d = {nome: c.nome, cardio: cardioDe(c) || undefined, treinos: c.treinos.map(t => ({ref: null, nome: t.nome, foco: t.foco || '', dias: (t.dias || []).slice(), ex: arrumaGrupos(t.ex.map(e => { const id = acha(e); if (!id) return null; const o = linhaEx(id, e.series_alvo, e.repeticoes_min, e.repeticoes_max, e.descanso_segundos, e.rir_alvo);
      o.grupo_superserie = e.grupo_superserie == null ? null : e.grupo_superserie; o.observacao = e.observacao || null; o.series = e.series && e.series.length && temAlvos() ? e.series.map(linhaSerie) : null; return o; }).filter((e, i, xs) => e && xs.findIndex(y => y && y.exercicio_id === e.exercicio_id) === i))}))};
    return {d, novos};
  }

  // ---------- programas prontos (programas.js e os modelos da semente) ----------
  let progs = null;
  // Uma linha de programa: "chave-do-catalogo 3x8-12 90 2 | nota" (séries x repetições, descanso, sobra); "3x40s" e "1x20min" são tempo, "3x20m" é distância e "+" no começo junta com o de cima em supersérie.
  function lePrograma(l) {
    const m = /^(\+?)(\S+) (\d+)x(\d+)(?:-(\d+))?(s|min|m)? (\d+)(?: (\d))?(?: \| (.+))?$/.exec(l), item = m && g.CAT.por(m[2]); if (!item) throw new Error('Programa com linha inválida: ' + l);
    const n = +m[3], o = {catalogo_id: item.id, nome: item.nome, series_alvo: n, repeticoes_min: m[6] ? 8 : +m[4], repeticoes_max: m[6] ? 12 : +(m[5] || m[4]), descanso_segundos: +m[7], rir_alvo: m[8] == null ? 2 : +m[8], junto: !!m[1], observacao: m[9] || null};
    if (m[6]) o.series = Array.from({length: n}, () => ({tipo_serie_id: 'trabalho', [m[6] === 'm' ? 'distancia_m' : 'tempo_segundos']: m[4] * (m[6] === 'min' ? 60 : 1)})); return o;
  }
  // Quantos treinos, dias por semana e minutos do treino mais longo.
  const resumo = c => ({treinos: c.treinos.length, dias: soma(c.treinos.map(t => (t.dias || []).length)), minutos: Math.max.apply(null, [0].concat(c.treinos.map(t => minutosDe(t.ex))))});
  function programas() {
    if (progs) return progs;
    const velhos = S.MODELOS.map(m => Object.assign({id: m.id, nome: m.nome, descricao: m.descricao}, g.PRG.DA_SEMENTE[m.id], {treinos: m.treinos.map(t => ({nome: t.nome, foco: t.foco || '', dias: t.dias, ex: t.ex.map(e => { const it = g.CAT.porNome(e[0]); return {catalogo_id: it && it.id, nome: e[0], series_alvo: e[1], repeticoes_min: e[2], repeticoes_max: e[3], descanso_segundos: e[4], rir_alvo: e[5]}; })}))}));
    const novos = (g.PROGRAMAS || []).map(p => Object.assign({}, p, {treinos: p.treinos.map(t => { let gr = 0; const ex = t.ex.map(lePrograma);
      ex.forEach((e, i) => { if (e.junto && i) { if (ex[i - 1].grupo_superserie == null) ex[i - 1].grupo_superserie = ++gr; e.grupo_superserie = ex[i - 1].grupo_superserie; } delete e.junto; }); return {nome: t.nome, foco: t.foco || '', dias: t.dias, ex}; })}));
    progs = novos.concat(velhos).map(p => { const f = g.PRG.ficha(p, Array.from(new Set([].concat.apply([], p.treinos.map(t => t.ex.map(e => g.CAT.por(e.catalogo_id).equip)))))), c = emForma({nome: p.nome, treinos: p.treinos, cardio: f.cardio});
      return Object.assign({id: p.id, nome: p.nome, nivel: p.nivel, equip: p.equip, descricao: p.descricao, conteudo: c}, f, resumo(c)); });
    return progs;
  }
  const programa = id => programas().find(p => p.id === id) || null;
  const doModelo = id => { const p = programa(id); return p ? abre(p.conteudo).d : null; };

  // ---------- planos guardados ----------
  const guardados = () => temGuardados() ? N.linhas('tb_plano_guardado').slice().sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) : [];
  const emUso = gid => { const p = T.plano(); return !!(p && gid && p.plano_guardado_id === gid); };
  const pastaCerta = p => (p || '').trim().replace(/\s+/g, ' ').slice(0, 40) || null;
  // Guarda um rascunho. o: {id: qual atualizar, pasta}. Rascunho incompleto pode ser guardado; só não pode ser usado.
  function guardar(d, o) {
    o = o || {}; const nome = (d.nome || '').trim(), c = empacota(d), txt = JSON.stringify(c), ant = o.id && N.por('tb_plano_guardado', o.id);
    if (nome.length < 2 || nome.length > 80) throw new Error('Dê um nome ao plano, de 2 a 80 letras.');
    if (!c.treinos.length) throw new Error('Adicione pelo menos um treino antes de guardar.');
    if (txt.length + (txt.match(/[,:]/g) || []).length > LIM.conteudo) throw new Error('Este plano ficou grande demais para guardar. Tire notas ou séries detalhadas.');
    const h = U.agora(), id = ant ? ant.plano_guardado_id : U.uuid();
    N.grava('tb_plano_guardado', {plano_guardado_id: id, nome, pasta: 'pasta' in o ? pastaCerta(o.pasta) : ant ? ant.pasta : null, conteudo: c, criado_em: ant ? ant.criado_em : h, atualizado_em: h});
    return id;
  }
  const poePasta = (gid, pasta) => { const r = N.por('tb_plano_guardado', gid); if (r) N.grava('tb_plano_guardado', Object.assign({}, r, {pasta: pastaCerta(pasta), atualizado_em: U.agora()})); };
  function duplicaGuardado(gid) { const r = N.por('tb_plano_guardado', gid); if (!r) return null; const nome = nomeLivre(r.nome, guardados().map(x => x.nome), 80), h = U.agora(), id = U.uuid(); N.grava('tb_plano_guardado', {plano_guardado_id: id, nome, pasta: r.pasta, conteudo: Object.assign({}, r.conteudo, {nome}), criado_em: h, atualizado_em: h}); return id; }
  const excluiGuardado = gid => { const r = N.por('tb_plano_guardado', gid); if (r) N.apaga('tb_plano_guardado', r); };      // o plano em uso continua valendo, só perde o vínculo
  // Guarda o plano em uso como ele está agora e liga os dois. Devolve o id, ou null se não há o que guardar.
  function guardaEmUso(o) {
    const p = T.plano(), d = p && rascunho(); if (!temGuardados() || !d || !d.treinos.length) return null;
    const r = p.plano_guardado_id && N.por('tb_plano_guardado', p.plano_guardado_id), c = empacota(d), sig = assinatura(c);
    if (r) { if (r.nome !== c.nome || assinatura(r.conteudo) !== sig) guardar(d, {id: r.plano_guardado_id}); return r.plano_guardado_id; }
    const nunca = !T.treinos().some(t => N.de('tb_sessao', 'treino_id', t.treino_id).length);
    if (o && o.auto && nunca && programas().some(x => assinatura(x.conteudo) === sig)) return null;      // programa pronto que nunca foi treinado: continua na lista de programas
    const igual = guardados().find(x => x.nome === c.nome && assinatura(x.conteudo) === sig), id = igual ? igual.plano_guardado_id : guardar(d);
    N.grava('tb_plano', Object.assign({}, p, {plano_guardado_id: id})); return id;
  }
  // Troca o plano em uso por outro. O de antes fica em Planos guardados, com tudo que mudou nele, e o histórico não é tocado.
  function trocar(d, gid) {
    const av = avalia(d = Object.assign({}, d, {treinos: d.treinos.map(semRef)})); if (!av.valido) throw new Error(av.erros[0]);
    if (T.sessoesDoDia(hoje()).some(s => s.iniciada_em && !s.concluida_em && T.feitasDaSessao(s.sessao_id).length)) throw new Error('Conclua o treino de hoje antes de trocar de plano.');
    const antes = guardaEmUso({auto: true}); return Object.assign(salvar(d, {guardado: gid || null}), {anterior: antes});
  }
  function usar(gid) {
    const r = N.por('tb_plano_guardado', gid); if (!r) throw new Error('Este plano não está mais guardado.');
    if (emUso(gid)) throw new Error('Este plano já está em uso.');
    return usaConteudo(r.conteudo, gid);
  }
  function usaConteudo(c, gid) { const {d, novos} = abre(c); try { return trocar(d, gid); } catch (e) { g.CAT.devolver(novos); throw e; } }

  // ---------- arquivo para enviar ----------
  const FORMATO = {app: 'projeto-shape', tipo: 'plano', versao: 1};
  // Vai o treino, não a pessoa: sem os ids da conta e sem a carga de cada série, que é de quem treina.
  const arquivo = c => JSON.stringify(Object.assign({}, FORMATO, {plano: {nome: c.nome, treinos: emForma(c).treinos.map(t => Object.assign({}, t, {ex: t.ex.map(e => { const o = Object.assign({}, e); delete o.exercicio_id; if (o.series) o.series = o.series.map(x => { const y = Object.assign({}, x); delete y.carga_kg; return y; }); return o; })}))}}), null, 1);
  const nomeArquivo = c => 'treino-' + (g.CAT.sem(c.nome).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'shape') + '.json';
  // Lê e confere tudo antes de mostrar. Qualquer coisa fora do lugar recusa o arquivo inteiro e diz onde está.
  function leArquivo(txt) {
    const nao = m => { throw new Error(m); }, obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
    if (String(txt).length > LIM.arquivo) nao('Este arquivo é grande demais para ser um treino do Projeto Shape.');
    let j; try { j = JSON.parse(String(txt).replace(/^\uFEFF/, '')); } catch (e) { nao('Este arquivo não é um treino do Projeto Shape, ou veio cortado.'); }
    if (!obj(j) || j.app !== FORMATO.app) nao('Este arquivo não é um treino do Projeto Shape.');
    if (j.tipo !== FORMATO.tipo) nao(j.tabelas ? 'Este arquivo é uma cópia completa dos dados, não um treino para compartilhar.' : 'Este arquivo não traz um treino.');
    if (!(j.versao >= 1)) nao('O arquivo não diz a versão dele. Peça para enviarem de novo.');
    if (j.versao > FORMATO.versao) nao('Este arquivo foi feito numa versão mais nova do app. Atualize o app e tente de novo.');
    if (!obj(j.plano) || !Array.isArray(j.plano.treinos) || !j.plano.treinos.length) nao('O arquivo não traz nenhum treino.');
    return confere(j.plano);
  }
  // Confere um plano que veio de fora da conta: arquivo recebido ou treino publicado por um profissional (prescricao.js).
  // o.cargas: aceita a carga alvo de cada série. No arquivo ela sai, porque é de quem enviou.
  function confere(p, o0) {
    const cargas = !!(o0 && o0.cargas), nao = m => { throw new Error(m); }, obj = x => !!x && typeof x === 'object' && !Array.isArray(x);
    const texto = (v, a, b, onde) => { if (typeof v !== 'string' || v.trim().length < a || v.trim().length > b) nao(onde + (a ? ' precisa ter de ' + a + ' a ' + b + ' letras.' : ' passa de ' + b + ' letras.')); return v.trim(); };
    const nume = (v, a, b, onde, inteiro) => { if (typeof v !== 'number' || !(v >= a && v <= b) || (inteiro !== false && v % 1)) nao(onde + ' fora do limite (' + a + ' a ' + b + ').'); return v; };
    if (!obj(p) || !Array.isArray(p.treinos) || !p.treinos.length) nao('Não há nenhum treino aqui.');
    if (p.treinos.length > LIM.treinos) nao('Aqui há ' + p.treinos.length + ' treinos, e um plano aceita até ' + LIM.treinos + '.');
    const usados = new Set(), proprios = new Set();
    const c = {nome: texto(p.nome, 2, 80, 'O nome do plano'), treinos: p.treinos.map((t, i) => {
      const rt = 'Treino ' + (i + 1); if (!obj(t)) nao(rt + ' está vazio.'); if (!Array.isArray(t.ex) || !t.ex.length) nao(rt + ' não tem exercício.'); if (t.ex.length > LIM.exercicios) nao(rt + ' tem mais de ' + LIM.exercicios + ' exercícios.');
      const dias = t.dias == null ? [] : t.dias; if (!Array.isArray(dias) || dias.some(x => !(Number.isInteger(x) && x >= 0 && x <= 6))) nao(rt + ' tem dia da semana inválido.');
      dias.forEach(x => { if (usados.has(x)) nao('Dois treinos no mesmo dia: ' + U.DIAS[x] + '.'); usados.add(x); }); const vistos = new Set();
      return {nome: texto(t.nome, 2, 40, 'O nome do treino ' + (i + 1)), foco: t.foco == null ? '' : texto(t.foco, 0, 120, 'O foco do treino ' + (i + 1)), dias, ex: t.ex.map((e, k) => {
        const re = rt + ', exercício ' + (k + 1); if (!obj(e)) nao(re + ' está vazio.'); const nome = texto(e.nome, 2, 80, re + ': o nome'), item = (typeof e.catalogo_id === 'string' && g.CAT.por(e.catalogo_id)) || g.CAT.porNome(nome), ch = item ? item.id : g.CAT.sem(nome);
        if (vistos.has(ch)) nao(re + ': ' + nome + ' aparece duas vezes no mesmo treino.'); vistos.add(ch); let pr = null, medido = item && item.registro;
        if (!item) { const q = e.proprio; if (!obj(q) || !Array.isArray(q.musculos) || !q.musculos.length || q.musculos.length > 10 || q.musculos.some(m => !Array.isArray(m) || !N.por('tb_grupo_muscular', m[0]) || !(m[1] === 1 || m[1] === 0.5))) nao(re + ': ' + nome + ' não está na biblioteca e falta dizer que músculos ele treina.');
          pr = {equipamento: N.por('tb_tipo_equipamento', q.equipamento) ? q.equipamento : 'maquina', composto: q.composto === true, registro: N.por('tb_tipo_registro', q.registro) ? q.registro : null, musculos: q.musculos}; proprios.add(nome); medido = pr.registro; }
        const o = {catalogo_id: item ? item.id : null, nome: item ? item.nome : nome, proprio: pr, series_alvo: nume(e.series_alvo, 1, LIM.series, re + ': séries'), repeticoes_min: nume(e.repeticoes_min, 1, 50, re + ': repetições'), repeticoes_max: nume(e.repeticoes_max, 1, 50, re + ': repetições'),
          descanso_segundos: nume(e.descanso_segundos, 15, 600, re + ': descanso'), rir_alvo: nume(e.rir_alvo, 0, 5, re + ': sobra')};
        if (o.repeticoes_min > o.repeticoes_max) nao(re + ': o mínimo de repetições passa do máximo.');
        if (e.grupo_superserie != null) o.grupo_superserie = nume(e.grupo_superserie, 1, LIM.grupos, re + ': supersérie');
        if (e.observacao != null) o.observacao = texto(e.observacao, 0, LIM.nota, re + ': a nota');
        if (e.series != null) { if (!Array.isArray(e.series) || !e.series.length || e.series.length > LIM.linhas) nao(re + ': séries detalhadas inválidas.');
          const tr = N.por('tb_tipo_registro', medido || 'carga_reps') || {};
          o.series = e.series.map((x, n) => { const rs = re + ', série ' + (n + 1); if (!obj(x) || !N.por('tb_tipo_serie', x.tipo_serie_id)) nao(rs + ': tipo de série desconhecido.');
            const y = {tipo_serie_id: x.tipo_serie_id}, L = {repeticoes_min: [1, 1000], repeticoes_max: [1, 1000], rir_alvo: [0, 5], tempo_segundos: [1, 86400], distancia_m: [0.1, 500000]}; if (cargas) L.carga_kg = [0, 999];
            Object.keys(L).forEach(q => { if (x[q] != null) y[q] = nume(x[q], L[q][0], L[q][1], rs + ': valor', q !== 'distancia_m' && q !== 'carga_kg'); });
            if (y.repeticoes_min > y.repeticoes_max || (y.repeticoes_min != null && y.repeticoes_max == null)) nao(rs + ': o mínimo de repetições passa do máximo.');
            if (tr.usa_distancia ? !y.distancia_m : tr.usa_tempo && !y.tempo_segundos) nao(rs + ': falta ' + (tr.usa_distancia ? 'a distância.' : 'o tempo.')); return y; });
          const w = o.series.filter(conta).length; if (w < 1 || w > LIM.series) nao(re + ': séries fora do limite (1 a ' + LIM.series + ').'); o.series_alvo = w; }
        return o; })}; })};
    return {conteudo: emForma(c), proprios: Array.from(proprios).filter(n => !N.linhas('tb_exercicio').some(x => g.CAT.sem(x.nome) === g.CAT.sem(n)))};
  }

  // exercício próprio: entra no catálogo com grupo principal (conta 1) e auxiliares (contam meia série)
  // O exercício próprio mora na biblioteca (catalogo.js): criar, editar e duplicar seguem as mesmas regras.
  const criaExercicio = x => g.CAT.criar(x);
  g.PL = {LIM, rascunho, exNovo, avalia, corridas, salvar, limparVazios, criaExercicio, temAlvos, temGuardados, medida, linhaSerie, emLinhas, conta, comSeries, alvoUnico, alvoTxt, arrumaGrupos, moveEx, juntaEx, separaEx, nomeLivre, duplicaTreino, somaTreino, treinoDaSessao,
    empacota, abre, assinatura, programas, programa, resumo, doModelo, guardados, emUso, guardar, poePasta, duplicaGuardado, excluiGuardado, guardaEmUso, trocar, usar, usaConteudo, arquivo, nomeArquivo, leArquivo, confere};
})(typeof window !== 'undefined' ? window : globalThis);
