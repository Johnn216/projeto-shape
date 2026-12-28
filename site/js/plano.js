// Plano: rascunho, avaliação do treinador e gravação. Plano nunca usado é trocado no lugar; plano com sessão vira versão nova.
(function (g) {
  'use strict';
  const N = g.N, T = g.T, U = N.U, S = g.SEMENTE, {addDias, hoje, soma, num} = U;
  const LIM = {treinos: 7, exercicios: 14, seriesLongo: 28, segPorSerie: 45, minAquecimento: 8, seriesDiretas: 4};
  const cmp = c => (a, b) => a[c] < b[c] ? -1 : a[c] > b[c] ? 1 : 0, lista = xs => xs.length > 1 ? xs.slice(0, -1).join(', ') + ' e ' + xs[xs.length - 1] : xs[0] || '';
  const linhaEx = (exId, s, a, b, d, r) => ({ref: null, exercicio_id: exId, series_alvo: s, repeticoes_min: a, repeticoes_max: b, descanso_segundos: d, rir_alvo: r});

  // rascunho: {nome, treinos: [{ref, nome, foco, dias: [0..6], ex: [{ref, exercicio_id, series_alvo, repeticoes_min, repeticoes_max, descanso_segundos, rir_alvo}]}]}
  function rascunho() {
    const p = T.plano(); if (!p) return {nome: 'Meu plano', treinos: []};
    const dias = N.de('tb_plano_dia', 'plano_id', p.plano_id);
    return {nome: p.nome, treinos: T.treinos().map(t => ({ref: t.treino_id, nome: t.nome, foco: t.foco || '', dias: dias.filter(d => d.treino_id === t.treino_id).map(d => d.dia_semana).sort(),
      ex: T.prescricao(t.treino_id).map(te => Object.assign(linhaEx(te.exercicio_id, te.series_alvo, te.repeticoes_min, te.repeticoes_max, te.descanso_segundos, te.rir_alvo), {ref: te.treino_exercicio_id}))}))};
  }
  function doModelo(id) {
    const m = S.MODELOS.find(x => x.id === id); if (!m) return null;
    const porNome = {}; N.linhas('tb_exercicio').forEach(e => { porNome[e.nome] = e.exercicio_id; });
    return {nome: m.nome, treinos: m.treinos.map(t => ({ref: null, nome: t.nome, foco: t.foco || '', dias: t.dias.slice(), ex: t.ex.filter(e => porNome[e[0]]).map(e => linhaEx(porNome[e[0]], e[1], e[2], e[3], e[4], e[5]))}))};
  }
  const exNovo = exId => { const e = N.por('tb_exercicio', exId) || {}; return e.eh_composto ? linhaEx(exId, 3, 8, 12, 120, 2) : linhaEx(exId, 3, 10, 15, 75, 1); };

  // ---------- avaliação: erros que impedem salvar, avisos do treinador e volume semanal por grupo ----------
  function avalia(d) {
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
        if (!(e.repeticoes_min >= 1 && e.repeticoes_max <= 50 && e.repeticoes_max >= e.repeticoes_min)) erros.push(rot + ': repetições de ' + n + ' entre 1 e 50, com o máximo maior ou igual ao mínimo.');
        if (!(e.descanso_segundos >= 15 && e.descanso_segundos <= 600)) erros.push(rot + ': descanso de ' + n + ' entre 15 e 600 segundos.');
        if (!(e.rir_alvo >= 0 && e.rir_alvo <= 5)) erros.push(rot + ': sobra alvo de ' + n + ' entre 0 e 5.');
        T.musculos(e.exercicio_id).forEach(m => { vol[m.grupo_muscular_id] = (vol[m.grupo_muscular_id] || 0) + (+e.series_alvo || 0) * m.fator_volume * t.dias.length;
          if (+m.fator_volume === 1) t.dias.forEach(dia => { const k = m.grupo_muscular_id; (diasDe[k] = diasDe[k] || {})[dia] = (diasDe[k][dia] || 0) + (+e.series_alvo || 0); }); }); });
      t.dias.forEach(dia => { if (usados[dia] != null) erros.push(U.DIAS[dia] + ' está em dois treinos.'); usados[dia] = i; });
      if (t.ex.length && !t.dias.length) avisos.push({grav: 'info', texto: rot + ' não está em nenhum dia da semana: fica no plano, mas não entra na agenda nem no volume.'});
      const minutos = Math.round(soma(t.ex.map(e => (+e.series_alvo || 0) * ((+e.descanso_segundos || 0) + LIM.segPorSerie))) / 60) + (series ? LIM.minAquecimento : 0);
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
    const exReg = new Set(), regs = [];              // exercícios cujo grupo principal carrega uma região que a pessoa acompanha
    T.regioes().forEach(r => { const af = T.R.afeta[r.regiao_corporal_id]; if (!af || !af.pular.length) return; let pega = false;
      d.treinos.forEach(t => t.ex.forEach(e => { if (T.musculos(e.exercicio_id).some(m => +m.fator_volume === 1 && af.pular.includes(m.grupo_muscular_id))) { exReg.add(nomeEx(e.exercicio_id)); pega = true; } }));
      if (pega) regs.push(r.nome.charAt(0).toLowerCase() + r.nome.slice(1)); });
    if (exReg.size) avisos.push({grav: 'info', texto: lista(Array.from(exReg)) + ' carrega ' + lista(regs) + ', que você acompanha. Comece leve; com dor 5 ou mais o treinador tira do dia.'});
    const mt = T.meta('treinos_semana');
    if (nDias && mt && nDias !== mt) avisos.push({grav: 'info', texto: 'O plano tem ' + nDias + (nDias === 1 ? ' dia' : ' dias') + ' de treino. Ao salvar, a meta semanal passa de ' + mt + ' para ' + nDias + '.'});
    return {valido: !erros.length, erros, avisos, volume, treinos, dias: nDias};
  }

  // ---------- gravação ----------
  function salvar(d) {
    const av = avalia(d); if (!av.valido) throw new Error(av.erros[0]);
    const h = hoje(), id = U.uuid, atual = T.plano(), tAtuais = atual ? T.treinos() : [], usado = tAtuais.some(t => N.de('tb_sessao', 'treino_id', t.treino_id).length);
    const mapaT = {}, mapaTE = {}; let planoId;
    if (atual && !usado) {                        // nunca usado: troca o conteúdo no lugar
      planoId = atual.plano_id;
      tAtuais.forEach(t => T.prescricao(t.treino_id).forEach(te => N.apaga('tb_treino_exercicio', te)));
      N.de('tb_plano_dia', 'plano_id', planoId).slice().forEach(x => N.apaga('tb_plano_dia', x));
      tAtuais.forEach(t => N.apaga('tb_treino', t));
      N.grava('tb_plano', Object.assign({}, atual, {nome: d.nome.trim()}));
    } else {                                      // já tem sessão: a versão atual fecha e a nova vale de hoje em diante
      if (atual) N.grava('tb_plano', Object.assign({}, atual, {vigente_ate: atual.vigente_desde >= h ? atual.vigente_desde : addDias(h, -1)}));
      planoId = id();
      N.grava('tb_plano', {plano_id: planoId, nome: d.nome.trim(), vigente_desde: h, vigente_ate: null, aquecimento: atual ? atual.aquecimento : S.PLANO.aquecimento, orientacao_cardio: atual ? atual.orientacao_cardio : S.PLANO.orientacao_cardio});
      if (atual) N.de('tb_plano_orientacao', 'plano_id', atual.plano_id).forEach(o => N.grava('tb_plano_orientacao', Object.assign({}, o, {plano_orientacao_id: id(), plano_id: planoId})));
    }
    d.treinos.forEach((t, i) => { const tid = id(); if (t.ref) mapaT[t.ref] = tid;
      N.grava('tb_treino', {treino_id: tid, plano_id: planoId, nome: t.nome.trim().slice(0, 40), foco: (t.foco || '').trim().slice(0, 120) || null, ordem: i + 1});
      t.dias.forEach(dia => N.grava('tb_plano_dia', {plano_id: planoId, dia_semana: dia, treino_id: tid}));
      t.ex.forEach((e, j) => { const teid = id(); if (e.ref) mapaTE[e.ref] = teid;
        N.grava('tb_treino_exercicio', {treino_exercicio_id: teid, treino_id: tid, exercicio_id: e.exercicio_id, ordem: j + 1, series_alvo: +e.series_alvo, repeticoes_min: +e.repeticoes_min, repeticoes_max: +e.repeticoes_max, descanso_segundos: +e.descanso_segundos, rir_alvo: +e.rir_alvo}); }); });
    let movidas = 0;                              // sessões de hoje em diante acompanham a versão nova
    if (usado) N.linhas('tb_sessao').filter(s => s.data_sessao >= h && mapaT[s.treino_id]).forEach(s => { movidas++; N.grava('tb_sessao', Object.assign({}, s, {treino_id: mapaT[s.treino_id]}));
      T.exDaSessao(s.sessao_id).forEach(se => { if (se.treino_exercicio_id) N.grava('tb_sessao_exercicio', Object.assign({}, se, {treino_exercicio_id: mapaTE[se.treino_exercicio_id] || null})); }); });
    const ml = T.metaLinha('treinos_semana', h);  // a meta de treinos por semana acompanha o plano
    if (av.dias && (!ml || +ml.valor !== av.dias)) N.grava('tb_meta', {meta_id: ml && ml.vigente_desde === h ? ml.meta_id : id(), indicador_id: 'treinos_semana', valor: av.dias, vigente_desde: h, origem_meta_id: 'usuario', motivo: 'O plano passou a ter ' + av.dias + (av.dias === 1 ? ' dia' : ' dias') + ' de treino.'});
    return {planoId, versaoNova: !(atual && !usado), movidas, dias: av.dias};
  }
  // versões fechadas que nunca tiveram sessão não guardam história: saem
  function limparVazios() {
    if (N.pendentes()) return 0; let n = 0;
    N.linhas('tb_plano').filter(p => p.vigente_ate).forEach(p => { const ts = N.de('tb_treino', 'plano_id', p.plano_id).slice(); if (ts.some(t => N.de('tb_sessao', 'treino_id', t.treino_id).length)) return;
      ts.forEach(t => T.prescricao(t.treino_id).forEach(te => N.apaga('tb_treino_exercicio', te))); N.de('tb_plano_dia', 'plano_id', p.plano_id).slice().forEach(x => N.apaga('tb_plano_dia', x)); ts.forEach(t => N.apaga('tb_treino', t));
      N.de('tb_plano_orientacao', 'plano_id', p.plano_id).slice().forEach(o => N.apaga('tb_plano_orientacao', o)); N.apaga('tb_plano', p); n++; });
    return n;
  }
  // exercício próprio: entra no catálogo com grupo principal (conta 1) e auxiliares (contam meia série)
  function criaExercicio(x) {
    const nome = (x.nome || '').trim().replace(/\s+/g, ' ');
    if (nome.length < 2 || nome.length > 80) throw new Error('O nome do exercício precisa ter de 2 a 80 letras.');
    if (N.linhas('tb_exercicio').some(e => e.nome.toLowerCase() === nome.toLowerCase())) throw new Error('Já existe um exercício com esse nome.');
    if (g.CAT.porNome(nome)) throw new Error('Esse exercício já está na biblioteca. Procure pelo nome na lista.');
    if (!N.por('tb_tipo_equipamento', x.tipo_equipamento_id)) throw new Error('Escolha o equipamento.');
    if (!N.por('tb_grupo_muscular', x.principal)) throw new Error('Escolha o grupo muscular principal.');
    const eid = U.uuid();
    N.grava('tb_exercicio', {exercicio_id: eid, nome, tipo_equipamento_id: x.tipo_equipamento_id, eh_composto: !!x.eh_composto, dica_execucao: null, anotacao: null, ativo: true});
    N.grava('tb_exercicio_musculo', {exercicio_id: eid, grupo_muscular_id: x.principal, fator_volume: 1});
    Array.from(new Set(x.auxiliares || [])).filter(a => a !== x.principal && N.por('tb_grupo_muscular', a)).forEach(a => N.grava('tb_exercicio_musculo', {exercicio_id: eid, grupo_muscular_id: a, fator_volume: 0.5}));
    return eid;
  }
  g.PL = {LIM, rascunho, doModelo, exNovo, avalia, salvar, limparVazios, criaExercicio};
})(typeof window !== 'undefined' ? window : globalThis);
