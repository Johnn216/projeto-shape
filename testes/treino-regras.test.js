// Regras da tela de treino (js/treino-regras.js): tipos de série, superséries, medidas, trocar e mover, pausa e horário, atualizar a rotina.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova, carregar, sessao} = require('./apoio');
const g = carregar(); for (const f of ['calculos', 'treino-regras']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const RT = g.RT, N = g.N, T = g.T, U = N.U, CL = g.CL;

const nova = () => { contaNova(); return T.treinos()[0]; };
const comeca = tid => RT.gravaRascunho(RT.rascunho(U.hoje(), tid));
const abre = e => RT.monta(N.por('tb_sessao', e.sessao.sessao_id));
let relogio = 0;
const faz = (x, v) => N.grava('tb_serie', Object.assign({}, x, {carga_kg: 20, repeticoes: 10}, v, {concluida_em: new Date(Date.now() - 36e5 + ++relogio * 1000).toISOString()}));
const ids = e => e.itens.map(it => it.se.sessao_exercicio_id), exs = e => e.itens.map(it => it.se.exercicio_id);
const AJ_lb = on => { if (on) globalThis.AJ = {treino: {ler: () => g.CALC.normaliza({unidade: 'lb'})}}; else delete globalThis.AJ; };
const ordens = e => e.itens.map(it => it.se.ordem);
const exercicio = (nome, equip, extra) => { const id = U.uuid(); N.grava('tb_exercicio', Object.assign({exercicio_id: id, nome, tipo_equipamento_id: equip, eh_composto: false, ativo: true}, extra)); return id; };

// ---------- 5. treino livre ----------
test('treino livre: nasce sem rotina e com nome, recebe exercícios e série feita', () => {
  nova(); let e = comeca(null); assert.equal(e.sessao.treino_id, null); assert.equal(e.sessao.nome, 'Treino livre'); assert.equal(e.itens.length, 0);
  const a = exercicio('Remada livre', 'barra'), id = RT.somaExercicio(e.sessao.sessao_id, a); e = abre(e);
  assert.deepEqual([exs(e), e.itens[0].series.length], [[a], 3]); assert.equal(e.itens[0].te.treino_exercicio_id, null);
  faz(T.seriesDe(id)[0]); assert.equal(T.feitasDaSessao(e.sessao.sessao_id).length, 1);
  const r = T.resumoSessao(N.por('tb_sessao', e.sessao.sessao_id)); assert.deepEqual([r.series, r.volume, r.cumprimento, r.variacaoVolumePct], [1, 200, null, null]);
  assert.equal(RT.mudancas(e.sessao.sessao_id), null, 'treino livre não tem rotina para atualizar');
});
test('treino livre não se compara com outro treino livre', () => {
  nova(); const um = comeca(null), i1 = RT.somaExercicio(um.sessao.sessao_id, exercicio('A', 'barra')); faz(T.seriesDe(i1)[0]); N.grava('tb_sessao', Object.assign({}, um.sessao, {data_sessao: U.addDias(U.hoje(), -3)}));
  const dois = comeca(null), i2 = RT.somaExercicio(dois.sessao.sessao_id, exercicio('B', 'barra')); faz(T.seriesDe(i2)[0], {carga_kg: 40});
  assert.equal(T.resumoSessao(dois.sessao).variacaoVolumePct, null);
});

// ---------- 6. tipos de série ----------
test('aquecimento não conta volume, placar nem recorde; falha e drop contam volume', () => {
  const t = nova(), te = T.prescricao(t.treino_id)[0]; sessao(g, U.addDias(U.hoje(), -7), te, [[20, 10, 2], [20, 10, 2]]);
  let e = comeca(t.treino_id), id = ids(e)[0]; RT.insereSeries(id, 0, [{tipo_serie_id: 'aquecimento'}]); RT.insereSeries(id, 2, [{tipo_serie_id: 'drop'}]);
  const ss = T.seriesDe(id); assert.deepEqual(ss.map(x => x.ordem), ss.map((_, i) => i + 1)); assert.deepEqual(ss.slice(0, 3).map(x => x.tipo_serie_id), ['aquecimento', 'trabalho', 'drop']);
  faz(ss[0], {carga_kg: 90}); let it = abre(e).itens[0]; assert.deepEqual(RT.conta(it), {f: 0, n: ss.length - 1}); assert.deepEqual(CL.recordesDaSerie(ss[0].serie_id), []); assert.equal(T.resumoSessao(e.sessao).volume, 0);
  faz(ss[1], {tipo_serie_id: 'falha'}); faz(ss[2], {carga_kg: 16}); assert.equal(T.resumoSessao(e.sessao).volume, 360);
  it = abre(e).itens[0]; assert.deepEqual([0, 1, 2, 3].map(j => RT.rotuloSerie(it, j)), ['A', '1', 'D', '2']);
});
test('aquecimento pulado não volta depois da primeira série de trabalho', () => {
  const t = nova(), e = comeca(t.treino_id), id = ids(e)[0]; RT.insereSeries(id, 0, [{tipo_serie_id: 'aquecimento'}]);
  assert.equal(RT.pendente(abre(e).itens[0]).tipo_serie_id, 'aquecimento'); faz(T.seriesDe(id)[1]); const it = abre(e).itens[0]; assert.equal(RT.pendente(it).serie_id, it.series[2].serie_id);
});
test('drop não derruba a carga sugerida da próxima vez', () => {
  const t = nova(), te = T.prescricao(t.treino_id)[0], sid = sessao(g, U.addDias(U.hoje(), -7), te, Array.from({length: te.series_alvo}, () => [40, te.repeticoes_max, 1])), seid = T.exDaSessao(sid)[0].sessao_exercicio_id, antes = T.proxima(te, U.hoje());
  assert.equal(antes.tipo, 'subir'); for (let k = 0; k < 4; k++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: 10 + k, tipo_serie_id: 'drop', carga_kg: 10, repeticoes: 4, concluida_em: U.agora()});
  const depois = T.proxima(te, U.hoje()); assert.deepEqual([depois.tipo, depois.carga], [antes.tipo, antes.carga]);
});
test('a série de drop já vem com cerca de 80% da carga e a de aquecimento com metade', () => {
  const te = {repeticoes_min: 8, repeticoes_max: 12}, px = {carga: 40, passo: 2.5, tipo: 'manter', ultima: null}, s = (tipo, extra) => Object.assign({serie_id: tipo, tipo_serie_id: tipo, carga_kg: null, repeticoes: null, concluida_em: null}, extra);
  assert.deepEqual(RT.previsto({te, series: [s('trabalho', {carga_kg: 40, repeticoes: 10, concluida_em: 'x'}), s('drop')]}, 1, px), {c: 32.5, r: 12});
  assert.deepEqual(RT.previsto({te, series: [s('aquecimento')]}, 0, px), {c: 20, r: 8});
});

// ---------- 7. superséries ----------
test('supersérie: alterna sozinha e só descansa no fim da volta', () => {
  const t = nova(); let e = comeca(t.treino_id); const [a, b, c] = ids(e); assert.ok(RT.junta(a)); assert.ok(RT.junta(b));
  const nome = {[a]: 'A', [b]: 'B', [c]: 'C'}, passos = []; e = abre(e); let r = RT.retoma(e); const total = e.itens.slice(0, 3).reduce((n, it) => n + it.series.length, 0), max = Math.max(...e.itens.slice(0, 3).map(it => it.series.length));
  for (let i = 0; i < total; i++) { faz(r.x); passos.push(nome[r.it.se.sessao_exercicio_id]); e = abre(e); const q = e.itens.find(it => it.se.sessao_exercicio_id === r.it.se.sessao_exercicio_id); r = RT.seguinte(e, q, q.series.find(x => x.serie_id === r.x.serie_id)); passos.push(r.descansa ? '|' : ''); }
  assert.match(passos.join(''), /^(ABC\|){3}/); assert.equal(passos.join('').split('|').length - 1, max, 'um descanso por volta'); assert.ok(!nome[r.it.se.sessao_exercicio_id], 'acabou o grupo: vai para o próximo exercício');
});
test('supersérie: fechar o app no meio e voltar cai na série certa', () => {
  const t = nova(); let e = comeca(t.treino_id); const [a, b] = ids(e); RT.junta(a); faz(T.seriesDe(a)[0]); assert.equal(RT.retoma(abre(e)).it.se.sessao_exercicio_id, b);
  faz(T.seriesDe(b)[0]); const r = RT.retoma(abre(e)); assert.equal(r.it.se.sessao_exercicio_id, a); assert.equal(r.x.ordem, 2);
});
test('drop na supersérie sai antes de trocar de exercício, sem descanso', () => {
  const t = nova(), e = comeca(t.treino_id), [a, b] = ids(e); RT.junta(a); RT.insereSeries(a, 1, [{tipo_serie_id: 'drop'}]); faz(T.seriesDe(a)[0]); let r = RT.retoma(abre(e));
  assert.deepEqual([r.x.tipo_serie_id, r.descansa], ['drop', false]); faz(r.x); r = RT.retoma(abre(e)); assert.deepEqual([r.it.se.sessao_exercicio_id, r.descansa], [b, false]);
});
test('separar de um grupo de dois desfaz a supersérie dos dois', () => {
  const t = nova(), e = comeca(t.treino_id), [a, b] = ids(e); RT.junta(a); RT.separa(b); assert.deepEqual(abre(e).itens.map(it => it.se.grupo_superserie == null).filter(x => !x), []);
});
test('a rotina com supersérie e alvo por série abre o treino montado', () => {
  const t = nova(), [x, y] = T.prescricao(t.treino_id); [x, y].forEach(te => N.grava('tb_treino_exercicio', Object.assign({}, te, {grupo_superserie: 1})));
  ['aquecimento', 'trabalho', 'drop'].forEach((tipo, i) => N.grava('tb_treino_serie', {treino_serie_id: U.uuid(), treino_exercicio_id: x.treino_exercicio_id, ordem: i + 1, tipo_serie_id: tipo}));
  const e = comeca(t.treino_id); assert.deepEqual(e.itens.slice(0, 3).map(it => it.se.grupo_superserie == null ? null : it.se.grupo_superserie), [1, 1, null]); assert.deepEqual(e.itens[0].series.map(s => s.tipo_serie_id), ['aquecimento', 'trabalho', 'drop']);
});

// ---------- 8. tempo, distância e peso do corpo ----------
test('os oito jeitos de medir: cada um pede só os campos dele e grava série que conta', () => {
  nova(); const campos = {carga_reps: 'c r', corpo_reps: 'r', corpo_lastro: 'c r', corpo_ajuda: 'c r', tempo: 't', tempo_carga: 'c t', distancia_tempo: 't m', distancia_carga: 'c m'};
  assert.deepEqual(Object.keys(RT.MEDIDAS).sort(), g.SEMENTE.DOMINIOS.tb_tipo_registro.map(x => x.tipo_registro_id).sort());
  for (const [id, txt] of Object.entries(campos)) {
    const ex = exercicio('Teste ' + id, 'maquina', {tipo_registro_id: id}), med = RT.medida(ex); assert.equal(['c', 'r', 't', 'm'].filter(k => med[k]).join(' '), txt);
    const v = {concluida_em: U.agora(), repeticoes: med.r ? 8 : null, tempo_segundos: med.t ? 40 : null, distancia_m: med.m ? 100 : null}; assert.ok(T.feita(v), id);
    const d = g.SEMENTE.DOMINIOS.tb_tipo_registro.find(x => x.tipo_registro_id === id); assert.deepEqual([med.c, med.r, med.t, med.m], [d.usa_carga, d.usa_repeticoes, d.usa_tempo, d.usa_distancia], id);
  }
});
test('peso do corpo: sem carga pede só repetições; quem já pôs peso continua com o campo de carga', () => {
  nova(); const ex = exercicio('Barra fixa minha', 'peso_corporal'); assert.equal(RT.medida(ex).id, 'corpo_reps');
  const e = comeca(null), id = RT.somaExercicio(e.sessao.sessao_id, ex); faz(T.seriesDe(id)[0], {carga_kg: 10}); assert.equal(RT.medida(ex).id, 'corpo_lastro');
});
test('prancha é por tempo e os segundos anotados antes como repetições continuam valendo', () => {
  const t = nova(), ex = exercicio('Prancha lateral minha', 'peso_corporal'), te = {treino_id: t.treino_id, exercicio_id: ex, treino_exercicio_id: null}; sessao(g, U.addDias(U.hoje(), -7), te, [[0, 40], [0, 35]]);
  assert.equal(RT.medida(ex).id, 'tempo'); const e = comeca(null); RT.somaExercicio(e.sessao.sessao_id, ex); const it = abre(e).itens[0], px = RT.dica(it, U.hoje(), null);
  assert.equal(px.tempo, 40); assert.deepEqual(RT.previsto(it, 0, px), {t: 40});
});
test('tempo: 5 segundos a mais que a menor série; com carga, sobe o peso depois de 1 minuto', () => {
  const t = nova(), monta = (reg, series) => { const ex = exercicio(reg + series.length + Math.random(), 'halter', {tipo_registro_id: reg}), s = sessao(g, U.addDias(U.hoje(), -7), {treino_id: t.treino_id, exercicio_id: ex, treino_exercicio_id: null}, series.map(x => [x[0], null])); T.seriesDe(T.exDaSessao(s)[0].sessao_exercicio_id).forEach((x, i) => N.grava('tb_serie', Object.assign({}, x, series[i][1]))); const e = comeca(null); RT.somaExercicio(e.sessao.sessao_id, ex); return RT.dica(abre(e).itens[0], U.hoje(), null); };
  assert.equal(monta('tempo', [[null, {tempo_segundos: 50}], [null, {tempo_segundos: 45}]]).tempo, 50);
  const c = monta('tempo_carga', [[20, {tempo_segundos: 60}], [20, {tempo_segundos: 70}]]); assert.deepEqual([c.tipo, c.carga, c.tempo], ['subir', 22, 30]);
  const m = monta('distancia_carga', [[30, {distancia_m: 40}], [30, {distancia_m: 45}]]); assert.deepEqual([m.tipo, m.carga, m.dist], ['subir', 32, 20]);
  const k = monta('distancia_tempo', [[null, {distancia_m: 400, tempo_segundos: 110}]]); assert.deepEqual([k.dist, k.tempo], [400, 110]);
});
test('com ajuda: abaixo da faixa duas vezes seguidas aumenta a ajuda; uma vez só, ou em dia ruim e semana leve, não', () => {
  const caso = (dias, dia) => { const t = nova(), ex = exercicio('Barra na máquina', 'maquina', {tipo_registro_id: 'corpo_ajuda'}), mn = 8;
    dias.forEach(([aj, reps, extra], k) => { const s = sessao(g, U.addDias(U.hoje(), -7 * (dias.length - k)), {treino_id: t.treino_id, exercicio_id: ex, treino_exercicio_id: null}, [[aj, reps], [aj, reps], [aj, reps]]); if (extra) { const x = N.linhas('tb_sessao').slice().sort((a, b) => a.data_sessao < b.data_sessao ? -1 : 1).pop(); N.grava('tb_sessao', Object.assign({}, x, extra)); } });
    const e = comeca(null), id = RT.somaExercicio(e.sessao.sessao_id, ex), it = abre(e).itens[0]; it.te = Object.assign({}, it.te, {repeticoes_min: mn, repeticoes_max: 12}); if (dia) it.dia = dia; const px = RT.dica(it, U.hoje(), null); return {px, v: RT.previsto(it, 0, px), id}; };
  const passo = +RT.equipDe({tipo_equipamento_id: 'maquina'}).incremento_kg, duas = caso([[30, 6], [30, 6]]);
  assert.deepEqual([duas.px.tipo, duas.px.titulo, duas.px.carga, duas.v.c], ['reduzir', 'Mais ajuda', 30 + passo, 30 + passo]); assert.equal(duas.v.r, 10, 'com mais ajuda, meio da faixa'); assert.match(duas.px.texto, /Duas sessões seguidas abaixo de 8/);
  assert.equal(caso([[25, 6], [30, 6]]).px.carga, 30 + passo, 'já tinha aumentado e ainda não bastou'); assert.equal(caso([[30, 6], [30, 6]], {segura: true}).px.tipo, 'reduzir', 'dia ruim não segura quem precisa de mais ajuda');
  for (const [d, txt] of [[[[30, 6]], 'uma vez só'], [[[30, 10], [30, 6]], 'a anterior foi boa'], [[[35, 6], [30, 6]], 'tentou com menos ajuda'], [[[30, 6], [30, 9]], 'a última foi boa'], [[[30, 6], [30, 6, {eh_deload: true}]], 'semana leve não conta'], [[[30, 6], [30, 6, {prontidao_aplicada: true}]], 'dia ruim não conta']]) assert.deepEqual([caso(d).px.tipo, caso(d).px.carga], ['manter', 30], txt);
});
test('sobe a carga a cada série: cada uma vem com a sua, e mudar uma no meio leva a diferença para as seguintes', () => {
  const t = nova(), e = comeca(t.treino_id), it = e.itens[0], med = RT.MEDIDAS.carga_reps, ult = [50, 60, 70, 80].map(c => ({carga_kg: c, repeticoes: 12})); while (it.series.length < 5) it.series.push(Object.assign({}, it.series[0], {serie_id: U.uuid(), ordem: it.series.length + 1}));
  it.te = Object.assign({}, it.te, {repeticoes_min: 8, repeticoes_max: 12}); const px = {med, alvos: [], passo: 2.5, tipo: 'subir', carga: 72.5, cargas: [52.5, 62.5, 72.5, 82.5], ultima: {series: ult}}, cs = () => it.series.map((_, j) => RT.previsto(it, j, px).c), feitaCom = (j, c) => Object.assign(it.series[j], {carga_kg: c, repeticoes: 10, concluida_em: U.agora()});
  assert.deepEqual(cs(), [52.5, 62.5, 72.5, 82.5, 82.5], 'série a mais repete a última'); feitaCom(0, 52.5); assert.deepEqual(cs(), [52.5, 62.5, 72.5, 82.5, 82.5], 'aceitar não achata a subida');
  feitaCom(1, 57.5); assert.deepEqual(cs(), [52.5, 57.5, 67.5, 77.5, 77.5], 'fez com 5 kg a menos: as próximas acompanham'); feitaCom(2, 20); assert.deepEqual(cs().slice(3), [30, 30]);
  it.series.splice(0, 0, {serie_id: U.uuid(), ordem: 0, tipo_serie_id: 'aquecimento', carga_kg: 30, repeticoes: 8, concluida_em: U.agora()}); assert.equal(RT.previsto(it, 4, px).c, 30, 'aquecimento não desloca a posição');
});
test('em libras, manter é manter: o valor preenchido é a carga exata da última vez', () => {
  for (const [eq, lb] of [['maquina', 75], ['maquina', 15], ['halter', 52.5], ['halter', 12], ['barra', 137.5], ['polia', 42.5]]) {
    const t = nova(), te = T.prescricao(t.treino_id)[0]; AJ_lb(true); N.grava('tb_exercicio', Object.assign({}, N.por('tb_exercicio', te.exercicio_id), {tipo_equipamento_id: eq})); const c = g.CALC.paraKg(lb, 'lb');
    sessao(g, U.addDias(U.hoje(), -7), te, Array.from({length: te.series_alvo}, () => [c, te.repeticoes_min])); const e = comeca(t.treino_id), it = e.itens[0], px = RT.dica(it, U.hoje(), t.treino_id);
    try { assert.equal(px.tipo, 'manter'); it.series.forEach((_, j) => assert.equal(RT.previsto(it, j, px).c, c, eq + ' ' + lb + ' lb')); } finally { AJ_lb(false); }
  }
});
test('com ajuda: evoluir é tirar ajuda, e o peso da ajuda não vira volume', () => {
  const t = nova(), ex = exercicio('Barra na máquina', 'maquina', {tipo_registro_id: 'corpo_ajuda'}); sessao(g, U.addDias(U.hoje(), -7), {treino_id: t.treino_id, exercicio_id: ex, treino_exercicio_id: null}, [[30, 12], [30, 12], [30, 12]]);
  const e = comeca(null), id = RT.somaExercicio(e.sessao.sessao_id, ex), px = RT.dica(abre(e).itens[0], U.hoje(), null); assert.deepEqual([px.tipo, px.carga], ['subir', 25]);
  faz(T.seriesDe(id)[0], {carga_kg: 25}); assert.equal(T.resumoSessao(e.sessao).volume, 0); assert.equal(CL.recordesDaSerie(T.seriesDe(id)[0].serie_id)[0].nome, 'Menor ajuda'); assert.ok(!T.forca(U.hoje()).some(x => x.id === ex), 'menos ajuda não pode parecer perda de força');
});
test('tempo digitado: segundos, minutos com dois-pontos, vírgula ou ponto, e o que não é tempo', () => {
  assert.deepEqual(['90', '1:30', '1,30', '1.30', '1:05:00', '0:45', '1:3', '', 'abc', '1:75'].map(RT.leTempo), [90, 90, 90, 90, 3900, 45, 90, null, null, null]);
  for (const s of [5, 59, 60, 90, 3599, 3600, 4000]) assert.equal(RT.leTempo(RT.tempoTxt(s)), s);
});

// ---------- libras ----------
test('em libras, carga e texto do treinador saem na unidade da pessoa e a carga guardada continua em quilos', () => {
  const t = nova(), te = T.prescricao(t.treino_id)[0]; sessao(g, U.addDias(U.hoje(), -7), te, Array.from({length: te.series_alvo}, () => [g.CALC.paraKg(45, 'lb'), te.repeticoes_max, 1]));
  globalThis.AJ = {treino: {ler: () => g.CALC.normaliza({unidade: 'lb'})}};
  try { const px = RT.dica(comeca(t.treino_id).itens[0], U.hoje(), t.treino_id); assert.equal(px.tipo, 'subir'); const lb = g.CALC.deKg(px.carga, 'lb'); assert.ok(lb > 45 && lb % 2.5 === 0, 'peso que existe em libras: ' + lb); assert.match(px.texto, new RegExp('com 45 lb\\. Hoje: ' + String(lb).replace('.', ',') + ' lb')); assert.ok(!/kg/.test(px.texto)); } finally { delete globalThis.AJ; }
});

test('manter a carga: a série já vem com o peso da última vez, em quilos e em libras', () => {
  for (const un of ['lb', 'kg']) for (const [equip, v] of [['maquina', 75], ['maquina', 15], ['halter', 52.5], ['halter', 12], ['barra', 137.5], ['polia', 42.5]]) {
    const t = nova(), te = Object.assign({}, T.prescricao(t.treino_id)[0], {exercicio_id: exercicio('Teste ' + equip, equip)}), kg = g.CALC.paraKg(v, un); N.grava('tb_treino_exercicio', te);
    sessao(g, U.addDias(U.hoje(), -7), te, Array.from({length: te.series_alvo}, () => [kg, te.repeticoes_min, 1]));
    globalThis.AJ = {treino: {ler: () => g.CALC.normaliza({unidade: un})}};
    try { const it = comeca(t.treino_id).itens[0], px = RT.dica(it, U.hoje(), t.treino_id), nome = equip + ' ' + v + ' ' + un; assert.deepEqual([px.tipo, px.carga, RT.previsto(it, 0, px).c], ['manter', kg, kg], nome); assert.ok(px.texto.includes('Mantenha ' + g.CALC.txtUn(kg, un) + ' e '), px.texto); } finally { delete globalThis.AJ; }
  }
});
test('manter com carga diferente em cada série: cada uma repete a sua, em libras', () => {
  const t = nova(), te = T.prescricao(t.treino_id)[0], lbs = [137.5, 122.5, 107.5], kgs = lbs.map(v => g.CALC.paraKg(v, 'lb')); N.grava('tb_exercicio', Object.assign({}, N.por('tb_exercicio', te.exercicio_id), {tipo_equipamento_id: 'barra'}));
  [12, 10, 8].forEach((r, i) => N.grava('tb_treino_serie', {treino_serie_id: U.uuid(), treino_exercicio_id: te.treino_exercicio_id, ordem: i + 1, tipo_serie_id: 'trabalho', repeticoes_min: r - 2, repeticoes_max: r}));
  sessao(g, U.addDias(U.hoje(), -7), te, kgs.map((c, i) => [c, 11 - 2 * i, 1])); globalThis.AJ = {treino: {ler: () => g.CALC.normaliza({unidade: 'lb'})}};
  try { const px = RT.dica(comeca(t.treino_id).itens[0], U.hoje(), t.treino_id); assert.equal(px.tipo, 'manter'); assert.deepEqual(px.cargas, kgs); } finally { delete globalThis.AJ; }
});

test('suba a carga: um degrau do aparelho em todas as cargas, em quilos e em libras, e o texto diz o mesmo peso', () => {
  for (const un of ['lb', 'kg']) for (const equip of ['maquina', 'maquina_anilha', 'barra', 'halter', 'polia']) {
    const t = nova(), te = Object.assign({}, T.prescricao(t.treino_id)[0], {exercicio_id: exercicio('Teste ' + equip, equip), repeticoes_min: 8, repeticoes_max: 12}); N.grava('tb_treino_exercicio', te);
    const s = g.CALC.passo(N.por('tb_tipo_equipamento', equip), {unidade: un}), seid = T.exDaSessao(sessao(g, U.addDias(U.hoje(), -7), te, Array.from({length: te.series_alvo}, () => [1, 30, 4])))[0].sessao_exercicio_id, it = comeca(t.treino_id).itens[0];
    globalThis.AJ = {treino: {ler: () => g.CALC.normaliza({unidade: un})}};
    try { for (let k = 1; k <= 60; k++) {
      T.seriesDe(seid).forEach(x => N.grava('tb_serie', Object.assign({}, x, {carga_kg: g.CALC.paraKg(k * s, un)})));
      const px = RT.dica(it, U.hoje(), t.treino_id), nome = equip + ' ' + k * s + ' ' + un, certo = (k + Math.max(1, Math.round(k * 0.025))) * s; assert.equal(px.tipo, 'subir', nome); assert.equal(g.CALC.deKg(px.carga, un), certo, nome);
      assert.ok(px.texto.includes('Hoje: ' + g.CALC.txtUn(px.carga, un)), nome + ': ' + px.texto);
    } } finally { delete globalThis.AJ; }
  }
});

// ---------- 9. tirar, mover, trocar ----------
test('tirar e desfazer devolve o exercício no lugar, com as séries feitas', () => {
  const t = nova(), e = comeca(t.treino_id), antes = ids(e), seid = antes[1]; faz(T.seriesDe(seid)[0], {carga_kg: 33}); RT.junta(seid); const v = RT.tiraExercicio(seid);
  let d = abre(e); assert.equal(d.itens.length, antes.length - 1); assert.deepEqual(ordens(d), d.itens.map((_, i) => i + 1)); assert.ok(d.itens.every(it => it.se.grupo_superserie == null), 'o par que sobrou deixa de ser supersérie');
  assert.ok(RT.devolveExercicio(v)); d = abre(e); assert.deepEqual(ids(d), antes); assert.deepEqual(ordens(d), antes.map((_, i) => i + 1)); assert.equal(+d.itens[1].series[0].carga_kg, 33); assert.equal(d.itens[1].se.grupo_superserie, d.itens[2].se.grupo_superserie); assert.notEqual(d.itens[1].se.grupo_superserie, null);
});
test('subir e descer trocam a ordem sem repetir número; a supersérie anda junta', () => {
  const t = nova(), e = comeca(t.treino_id), [a, b, c, d] = ids(e); RT.move(b, -1); assert.deepEqual(ids(abre(e)).slice(0, 3), [b, a, c]); assert.equal(RT.move(b, -1), false);
  RT.junta(a); RT.move(d, -1); let x = abre(e); assert.deepEqual(ids(x).slice(0, 4), [b, d, a, c], 'pula o grupo inteiro'); RT.move(a, 1); x = abre(e); assert.deepEqual(ids(x).slice(0, 4), [b, d, c, a], 'dentro do grupo, os dois trocam');
  RT.move(c, -1); x = abre(e); assert.deepEqual(ids(x).slice(0, 4), [b, c, a, d], 'o primeiro do grupo leva o grupo para cima'); assert.deepEqual(ordens(x), x.itens.map((_, i) => i + 1));
});
test('trocar no meio: as séries feitas ficam no exercício antigo e o novo entra logo depois com as que faltam', () => {
  const t = nova(), e = comeca(t.treino_id), seid = ids(e)[0], n = e.itens[0].series.length, novo = exercicio('Supino do vizinho', 'maquina'); faz(T.seriesDe(seid)[0]); const id = RT.troca(seid, novo), d = abre(e);
  assert.notEqual(id, seid); assert.deepEqual([d.itens[0].series.length, d.itens[1].se.exercicio_id, d.itens[1].series.length], [1, novo, n - 1]); assert.equal(T.feitasDaSessao(e.sessao.sessao_id).length, 1); assert.equal(d.itens[1].se.treino_exercicio_id, d.itens[0].se.treino_exercicio_id); assert.deepEqual(ordens(d), d.itens.map((_, i) => i + 1));
  const outro = exercicio('Outro', 'maquina'); assert.equal(RT.troca(id, outro), id, 'sem série feita, troca no lugar'); assert.equal(N.por('tb_sessao_exercicio', id).exercicio_id, outro);
});

// ---------- 12. pausa, dia e horário ----------
test('pausa: soma ao voltar e sai da duração, na tela e no resumo', () => {
  const t = nova(), e = comeca(t.treino_id), ag = Date.now(), iso = m => new Date(ag - m * 6e4).toISOString(); let s = N.grava('tb_sessao', Object.assign({}, e.sessao, {iniciada_em: iso(60), pausada_em: iso(10), pausa_segundos: 300}));
  assert.equal(RT.minutosDe(s), 45); s = RT.retomada(s); assert.equal(s.pausada_em, null); assert.ok(Math.abs(s.pausa_segundos - 900) <= 2); faz(T.seriesDe(ids(e)[0])[0]);
  s = N.grava('tb_sessao', Object.assign({}, s, {concluida_em: new Date(ag).toISOString()})); assert.equal(RT.minutosDe(s), 45); assert.equal(T.resumoSessao(s).minutos, 45);
});
test('corrigir horário: grava dia, início e duração, e recusa futuro e número impossível', () => {
  const t = nova(), e = comeca(t.treino_id), ontem = U.addDias(U.hoje(), -1), s = Object.assign({}, e.sessao, {iniciada_em: U.agora(), concluida_em: U.agora()});
  const ok = RT.horario(s, {data: ontem, inicio: '07:30', dur: 50, pausa: 10}).ok; assert.equal(ok.data_sessao, ontem); assert.equal(new Date(ok.iniciada_em).getHours(), 7); assert.equal((Date.parse(ok.concluida_em) - Date.parse(ok.iniciada_em)) / 6e4, 60); assert.equal(RT.minutosDe(ok), 50);
  for (const f of [{data: U.addDias(U.hoje(), 1), inicio: '07:00', dur: 50}, {data: ontem, inicio: '07:00', dur: 0}, {data: ontem, inicio: '07:00', dur: 900}, {data: ontem, inicio: '07:00', dur: NaN}, {data: ontem, inicio: '', dur: 50}, {data: '', inicio: '07:00', dur: 50}, {data: ontem, inicio: '07:00', dur: 50, pausa: -1}]) assert.ok(RT.horario(s, f).erro, JSON.stringify(f));
  assert.equal(RT.horario(Object.assign({}, s, {concluida_em: null, iniciada_em: null}), {data: ontem, inicio: ''}).ok.data_sessao, ontem, 'treino de outro dia pode ficar sem hora');
});
test('esqueceu de concluir: a hora de término é a da última série', () => {
  const t = nova(), e = comeca(t.treino_id), h = n => new Date(Date.now() - n * 36e5).toISOString(), s = N.grava('tb_sessao', Object.assign({}, e.sessao, {iniciada_em: h(9)})); N.grava('tb_serie', Object.assign({}, T.seriesDe(ids(e)[0])[0], {carga_kg: 20, repeticoes: 10, concluida_em: h(8)}));
  assert.ok(Math.abs(RT.termino(s) - Date.parse(h(8))) < 2000);
});
// Treino feito de h1 a h2 horas atrás, com duas séries.
const passou = (h1, h2, extra) => { const t = nova(), e = comeca(t.treino_id), h = n => new Date(Date.now() - n * 36e5).toISOString(), ss = T.seriesDe(ids(e)[0]); RT.esquece && RT.esquece(e.sessao.sessao_id);
  [h1 - .1, h2 + .1].forEach((n, i) => N.grava('tb_serie', Object.assign({}, ss[i], {carga_kg: 20, repeticoes: 10, concluida_em: h(n)}))); const s = N.grava('tb_sessao', Object.assign({}, e.sessao, {data_sessao: h(h1).slice(0, 10), iniciada_em: h(h1), concluida_em: h(h2)}, extra));
  return {s, h, sid: s.sessao_id, marca: n => N.grava('tb_serie', Object.assign({}, ss[2], {carga_kg: 20, repeticoes: 10, concluida_em: h(n)}))}; };
const perto = (a, b, txt) => assert.ok(Math.abs(a - Date.parse(b)) < 2000, txt + ': ' + new Date(a).toISOString() + ' em vez de ' + b);
test('reabrir treino antigo: corrigir ou marcar série que faltava não muda a duração', () => {
  for (const h of [48, 8]) { const x = passou(h, h - 1); let s = RT.reabre(x.s); assert.equal(s.concluida_em, null); perto(RT.termino(s), x.h(h - 1), 'só reabriu'); x.marca(0); perto(RT.termino(s), x.h(h - 1), 'série nova');
    s = N.grava('tb_sessao', Object.assign({}, s, {concluida_em: new Date(RT.termino(s)).toISOString()})); assert.equal(T.resumoSessao(s).minutos, 60); }
});
test('reabrir logo depois: sem série nova fica o fim de antes; continuando o treino, vale agora', () => {
  const x = passou(1.5, .5), s = RT.reabre(x.s); perto(RT.termino(s), x.h(.5), 'só conferiu'); x.marca(-0.001); perto(RT.termino(s), x.h(0), 'continuou');
});
test('reaberto e com o início corrigido: a duração acompanha', () => {
  const x = passou(48, 47), s = RT.reabre(x.s); perto(RT.termino(Object.assign({}, s, {iniciada_em: x.h(50)})), x.h(49), 'início duas horas antes');
});
test('reaberto em outro aparelho, que não sabe o fim de antes: vale a última série do treino, não a de agora', () => {
  const x = passou(48, 47), s = N.grava('tb_sessao', Object.assign({}, x.s, {concluida_em: null})); x.marca(0); perto(RT.termino(s), x.h(47.1), 'última série seguida');
});
test('pausa longa no meio não encerra o treino', () => {
  const x = passou(6, 5), s = N.grava('tb_sessao', Object.assign({}, x.s, {concluida_em: null, pausa_segundos: 4 * 3600})); x.marca(0.5); perto(RT.termino(s), x.h(0), 'voltou da pausa');
});

// ---------- 13. atualizar a rotina ----------
test('rotina igual não pergunta: pular exercício, aquecimento, drop e troca de carga não contam como mudança', () => {
  const t = nova(), e = comeca(t.treino_id), id = ids(e)[0]; faz(T.seriesDe(id)[0], {carga_kg: 99}); RT.insereSeries(id, 0, [{tipo_serie_id: 'aquecimento'}]); RT.insereSeries(id, 2, [{tipo_serie_id: 'drop'}]); assert.equal(RT.mudancas(e.sessao.sessao_id), null);
});
test('rotina mudou: diz o que muda e, com o sim, grava versão nova sem perder o histórico nem os outros treinos', () => {
  const t = nova(), outros = T.treinos().slice(1).map(x => T.prescricao(x.treino_id).map(te => te.exercicio_id + te.series_alvo).join()), pres = T.prescricao(t.treino_id), velha = sessao(g, U.addDias(U.hoje(), -7), pres[0], [[20, 10]]);
  N.grava('tb_treino_exercicio', Object.assign({}, pres[2], {observacao: 'cotovelo junto'})); const e = comeca(t.treino_id), sid = e.sessao.sessao_id, novo = exercicio('Novo', 'maquina');
  RT.move(ids(e)[1], -1); RT.insereSeries(pega(e, pres[0]), T.seriesDe(pega(e, pres[0])).length, [{}]); RT.tiraExercicio(pega(e, pres[3])); RT.somaExercicio(sid, novo); faz(T.seriesDe(ids(e)[1])[0]);
  const m = RT.mudancas(sid), nome = i => N.por('tb_exercicio', pres[i].exercicio_id).nome; assert.deepEqual([m.entram, m.saem, m.ordem, m.series], [['Novo'], [nome(3)], true, [{nome: nome(0), de: pres[0].series_alvo, para: pres[0].series_alvo + 1}]]);
  RT.atualizaRotina(sid); const t2 = T.treinos()[0], p2 = T.prescricao(t2.treino_id); assert.notEqual(t2.treino_id, t.treino_id); assert.deepEqual(p2.map(x => x.exercicio_id), exs(abre(e)));
  assert.equal(p2.find(x => x.exercicio_id === pres[0].exercicio_id).series_alvo, pres[0].series_alvo + 1); assert.equal(p2.find(x => x.exercicio_id === pres[2].exercicio_id).observacao, 'cotovelo junto'); assert.equal(RT.mudancas(sid), null, 'depois de atualizar, nada mais muda');
  assert.equal(N.por('tb_sessao', sid).treino_id, t2.treino_id); assert.equal(N.por('tb_sessao', velha).treino_id, t.treino_id); assert.deepEqual(T.treinos().slice(1).map(x => T.prescricao(x.treino_id).map(te => te.exercicio_id + te.series_alvo).join()), outros);
  assert.ok(T.exDaSessao(sid).every(se => p2.some(te => te.treino_exercicio_id === se.treino_exercicio_id)), 'o treino de hoje aponta para a rotina nova');
});
const pega = (e, te) => T.exDaSessao(e.sessao.sessao_id).find(x => x.exercicio_id === te.exercicio_id).sessao_exercicio_id;
test('trocar por outro exercício no meio do treino conta como uma troca só na rotina', () => {
  const t = nova(), e = comeca(t.treino_id), novo = exercicio('No lugar', 'maquina'), pres = T.prescricao(t.treino_id); faz(T.seriesDe(ids(e)[0])[0]); RT.troca(ids(e)[0], novo); const m = RT.mudancas(e.sessao.sessao_id); assert.deepEqual([m.entram, m.saem.length, m.series.length], [['No lugar'], 1, 0]);
  RT.atualizaRotina(e.sessao.sessao_id); const p2 = T.prescricao(T.treinos()[0].treino_id); assert.equal(p2.length, pres.length); assert.deepEqual([p2[0].exercicio_id, p2[0].series_alvo], [novo, pres[0].series_alvo]);
});

// ---------- banco que ainda não mudou ----------
test('campo novo só viaja quando tem valor: banco antigo continua aceitando a série comum', () => {
  const t = nova(), e = comeca(t.treino_id); assert.ok(!('grupo_superserie' in e.itens[0].se)); const x = RT.com(T.seriesDe(ids(e)[0])[0], {tempo_segundos: null, distancia_m: null}); assert.ok(!('tempo_segundos' in x) && !('distancia_m' in x)); assert.ok('tempo_segundos' in RT.com({tempo_segundos: 5}, {tempo_segundos: null}));
});
test('alvo por série da rotina: pirâmide 12, 10, 8 já vem na série certa', () => {
  const t = nova(), te = T.prescricao(t.treino_id)[0]; [['aquecimento', 15], ['trabalho', 12], ['trabalho', 10], ['trabalho', 8]].forEach(([tipo, r], i) => N.grava('tb_treino_serie', {treino_serie_id: U.uuid(), treino_exercicio_id: te.treino_exercicio_id, ordem: i + 1, tipo_serie_id: tipo, repeticoes_min: r, repeticoes_max: r}));
  const it = comeca(t.treino_id).itens[0], px = RT.dica(it, U.hoje(), t.treino_id); assert.deepEqual([0, 1, 2, 3].map(j => RT.previsto(it, j, px).r), [15, 12, 10, 8]); assert.equal(RT.faixaTxt(RT.alvoDe(it, 3, px)), '8 reps');
});
// ---------- que série serve de referência para a próxima ----------
// Marca as séries na ordem em que estão, aceitando o que o app sugere; "p" diz quem ganha um drop logo depois.
const aceita = (e, i, d, dropa, primeira) => { const se = e.itens[i].se.sessao_exercicio_id; let n = 0;
  for (;;) { const it = abre(e).itens[i], j = it.series.findIndex(x => !x.concluida_em); if (j < 0) return it.series; const x = it.series[j], v = RT.previsto(it, j, RT.dica(it, d, e.sessao.treino_id)), nn = it.series.slice(0, j + 1).filter(y => !RT.drop(y) && !RT.aquec(y)).length;
    N.grava('tb_serie', Object.assign({}, x, {carga_kg: v.c == null ? primeira : v.c, repeticoes: v.r, rir: 2, concluida_em: d + 'T10:' + String(10 + n++).padStart(2, '0') + ':00.000Z'})); if (!RT.drop(x) && !RT.aquec(x) && dropa(nn)) RT.insereSeries(se, j + 1, [{tipo_serie_id: 'drop'}]); } };
const cargas = (ss, f) => ss.filter(f).map(x => +x.carga_kg), normal = x => !RT.drop(x) && !RT.aquec(x);
const noDia = (tid, d) => RT.gravaRascunho(RT.rascunho(d, tid));
test('drop no meio: a série normal seguinte volta à carga da normal, e o próximo treino não herda a do drop', () => {
  for (const dropa of [() => true, n => n === 2, n => n === 1]) {
    const t = nova(), te = T.prescricao(t.treino_id)[0], d = k => U.addDias(U.hoje(), k); sessao(g, d(-14), te, Array.from({length: te.series_alvo}, () => [20, te.repeticoes_min, 2]));
    const ss = aceita(noDia(t.treino_id, d(-7)), 0, d(-7), dropa), n = cargas(ss, normal); assert.equal(n.length, te.series_alvo); assert.deepEqual(n, n.map(() => 20)); assert.ok(cargas(ss, RT.drop).every(c => c < 20) && ss.some(RT.drop));
    const it = noDia(t.treino_id, d(0)).itens[0], px = RT.dica(it, d(0), t.treino_id); it.series.forEach((_, j) => assert.ok(RT.previsto(it, j, px).c >= 20, 'próximo treino'));
  }
});
test('drop no meio: vale também na primeira vez, com carga por série, com a progressão desligada e depois de a pessoa mudar a carga', () => {
  let t = nova(), e = comeca(t.treino_id); assert.deepEqual(new Set(cargas(aceita(e, 0, U.hoje(), () => true, 30), normal)), new Set([30]), 'primeira vez');
  const com4 = f => { t = nova(); const te0 = T.prescricao(t.treino_id)[0]; N.grava('tb_treino_exercicio', Object.assign({}, te0, {series_alvo: 4})); const te = N.por('tb_treino_exercicio', te0.treino_exercicio_id); if (f) f(te); sessao(g, U.addDias(U.hoje(), -7), te, [[50, te.repeticoes_min, 2], [60, te.repeticoes_min, 2], [70, te.repeticoes_min, 2], [80, te.repeticoes_min, 2]]); return comeca(t.treino_id); };
  assert.deepEqual(cargas(aceita(com4(), 0, U.hoje(), () => true), normal), [50, 60, 70, 80], 'escada');
  assert.deepEqual(cargas(aceita(com4(te => N.grava('tb_exercicio', Object.assign({}, N.por('tb_exercicio', te.exercicio_id), {progressao_desligada: true}))), 0, U.hoje(), () => true), normal), [50, 60, 70, 80], 'progressão desligada');
  e = com4(); const id = ids(e)[0]; faz(T.seriesDe(id)[0], {carga_kg: 55}); RT.insereSeries(id, 1, [{tipo_serie_id: 'drop'}]); faz(T.seriesDe(id)[1], {carga_kg: 40});
  const it = abre(e).itens[0], px = RT.dica(it, U.hoje(), t.treino_id); assert.deepEqual([2, 3, 4].map(j => RT.previsto(it, j, px).c), [65, 75, 85], 'a diferença vem da normal, não do drop');
});
test('aquecimento não é referência; falha é; e cada drop desce a partir da série logo antes dele', () => {
  const t = nova(), te = T.prescricao(t.treino_id)[0], n = te.series_alvo; sessao(g, U.addDias(U.hoje(), -7), te, Array.from({length: n}, () => [40, te.repeticoes_min, 2]));
  const e = comeca(t.treino_id), id = ids(e)[0], ve = () => { const it = abre(e).itens[0], px = RT.dica(it, U.hoje(), t.treino_id); return it.series.map((_, j) => RT.previsto(it, j, px).c); };
  RT.insereSeries(id, 0, [{tipo_serie_id: 'aquecimento'}]); faz(T.seriesDe(id)[0], {carga_kg: 15}); assert.ok(ve().slice(1).every(c => c === 40), 'aquecimento');
  faz(T.seriesDe(id)[1], {carga_kg: 44, tipo_serie_id: 'falha'}); assert.equal(ve()[2], 44, 'falha');
  RT.insereSeries(id, 2, [{tipo_serie_id: 'drop'}, {tipo_serie_id: 'drop'}]); faz(T.seriesDe(id)[2], {carga_kg: 30}); let v = ve(); assert.ok(v[3] < 30, 'segundo drop desce do primeiro'); assert.equal(v[4], 44);
  RT.insereSeries(id, 5, [{tipo_serie_id: 'drop'}]); v = ve(); assert.ok(v[5] < 44 && v[5] > 30, 'drop de uma série por fazer: desce da carga dela, não do último drop');
});
test('barra com ajuda: drop aumenta a ajuda, e a série seguinte volta à de antes', () => {
  const t = nova(), te0 = T.prescricao(t.treino_id)[0], ex = exercicio('Barra na máquina de ajuda', 'maquina', {tipo_registro_id: 'corpo_ajuda'}); N.grava('tb_treino_exercicio', Object.assign({}, te0, {exercicio_id: ex})); const te = N.por('tb_treino_exercicio', te0.treino_exercicio_id);
  sessao(g, U.addDias(U.hoje(), -7), te, Array.from({length: te.series_alvo}, () => [20, te.repeticoes_min, 2])); const ss = aceita(comeca(t.treino_id), 0, U.hoje(), () => true);
  assert.ok(cargas(ss, normal).every(c => c === 20)); assert.ok(cargas(ss, RT.drop).every(c => c > 20));
});

// ---------- pesos que existem na unidade da pessoa ----------
const emLb = f => { AJ_lb(true); try { return f(); } finally { AJ_lb(false); } }, lbDe = c => g.CALC.deKg(c, 'lb');
// Uma série feita com a carga dada, um drop logo depois e um aquecimento somado à mão antes: devolve o que o app preenche.
const leves = (eq, c, antes) => { const t = nova(), te = T.prescricao(t.treino_id)[0], ex = exercicio('Teste ' + eq, eq); N.grava('tb_treino_exercicio', Object.assign({}, te, {exercicio_id: ex})); if (antes) sessao(g, U.addDias(U.hoje(), -7), N.por('tb_treino_exercicio', te.treino_exercicio_id), Array.from({length: te.series_alvo}, () => [c, te.repeticoes_min, 2]));
  const e = comeca(t.treino_id), id = ids(e)[0]; RT.insereSeries(id, 1, [{tipo_serie_id: 'drop'}, {tipo_serie_id: 'drop'}]); if (!antes) faz(T.seriesDe(id)[0], {carga_kg: c}); RT.insereSeries(id, 0, [{tipo_serie_id: 'aquecimento'}]); const it = abre(e).itens[0], px = RT.dica(it, U.hoje(), t.treino_id); return [0, 1, 2, 3, 4].map(j => RT.previsto(it, j, px).c); };
test('em libras, drop e aquecimento somado à mão caem num peso que existe', () => emLb(() => {
  for (const [eq, passo] of [['barra', 5], ['polia', 5], ['halter', 5], ['maquina', 10], ['maquina_anilha', 10], ['kettlebell', 10]]) for (const lb of [50, 70, 90, 140, 230]) for (const antes of [false, true]) {
    const c = g.CALC.paraKg(lb, 'lb'), [aq, um, d1, d2, dois] = leves(eq, c, antes).map(lbDe), rot = [eq, lb, antes, aq, um, d1, d2, dois].join(' ');
    assert.equal(um, lb, rot); assert.equal(dois, lb, rot); assert.ok(d1 < um && d2 < d1 && d2 >= 0, rot); for (const v of antes ? [aq, d1, d2] : [d1, d2]) assert.equal(v % passo, 0, rot); if (antes) assert.ok(aq > 0 && aq < lb, rot);
  }
  assert.equal(lbDe(leves('polia', g.CALC.paraKg(90, 'lb'))[2]), 70); assert.equal(lbDe(leves('polia', g.CALC.paraKg(45, 'lb'))[2]), 35);
}));
test('em quilos, drop e aquecimento continuam no degrau do aparelho, e com barra não descem abaixo dela', () => {
  assert.deepEqual(leves('polia', 40, true), [20, 40, 32.5, 25, 40]); assert.deepEqual(leves('maquina', 50, true), [25, 50, 40, 30, 50]); assert.deepEqual(leves('halter', 20, true), [10, 20, 16, 12, 20]);
  assert.deepEqual(leves('barra', 60, true), [30, 60, 47.5, 37.5, 60]); assert.deepEqual(leves('barra', 25, true).slice(0, 3), [20, 25, 20], 'a barra vazia pesa 20');
});
test('lastro, prancha com peso e ajuda sem máquina: drop e aquecimento caem em peso que se monta', () => {
  const monta = (reg, un, c, aq) => { const L = v => un === 'lb' ? g.CALC.paraKg(v, 'lb') : v, t = nova(), te = T.prescricao(t.treino_id)[0], ex = exercicio('T ' + reg, 'peso_corporal', {tipo_registro_id: reg}), id = RT.somaExercicio(comeca(null).sessao.sessao_id, ex); assert.equal(RT.medida(ex).id, reg);
    faz(T.seriesDe(id)[0], Object.assign({carga_kg: L(c)}, reg === 'tempo_carga' ? {repeticoes: null, tempo_segundos: 40} : {})); RT.insereSeries(id, 1, [{tipo_serie_id: 'drop'}, {tipo_serie_id: 'drop'}, {}]);
    const it = abre({sessao: N.por('tb_sessao', N.por('tb_sessao_exercicio', id).sessao_id)}).itens.find(x => x.se.sessao_exercicio_id === id), px = RT.dica(it, U.hoje(), null);
    if (aq) return RT.previsto({te: it.te, series: [{tipo_serie_id: 'aquecimento'}]}, 0, Object.assign({}, px, {carga: c})).c; return [1, 2, 3].map(j => { const v = RT.previsto(it, j, px).c; return un === 'lb' ? lbDe(v) : v; }); };
  assert.deepEqual(monta('corpo_lastro', 'kg', 20), [15, 12.5, 20]); assert.deepEqual(monta('corpo_lastro', 'kg', 2.5), [0, 0, 2.5], 'sem anilha menor, o drop é só o corpo'); assert.deepEqual(monta('corpo_lastro', 'kg', 12), [10, 7.5, 12], 'fora da grade também cai nela'); assert.equal(monta('corpo_lastro', 'kg', 25, true), 12.5, 'aquecimento');
  assert.deepEqual(monta('tempo_carga', 'kg', 20), [15, 12.5, 20]); assert.deepEqual(monta('corpo_ajuda', 'kg', 20), [25, 30, 20]);
  emLb(() => { assert.deepEqual(monta('corpo_lastro', 'lb', 45), [35, 30, 45]); assert.deepEqual(monta('corpo_ajuda', 'lb', 40), [50, 60, 40]); });
});
test('em libras, ajuda, tempo e distância com carga também andam de degrau em degrau', () => emLb(() => {
  const passa = (reg, eq, lb, v) => { const t = nova(), te = T.prescricao(t.treino_id)[0], ex = exercicio('T ' + reg, eq, {tipo_registro_id: reg}); N.grava('tb_treino_exercicio', Object.assign({}, te, {exercicio_id: ex})); const sid = sessao(g, U.addDias(U.hoje(), -7), N.por('tb_treino_exercicio', te.treino_exercicio_id), Array.from({length: te.series_alvo}, () => [g.CALC.paraKg(lb, 'lb'), te.repeticoes_max, 1]));
    N.linhas('tb_serie').slice().forEach(x => N.grava('tb_serie', Object.assign({}, x, v))); const px = RT.dica(comeca(t.treino_id).itens[0], U.hoje(), t.treino_id); return [lbDe(px.carga), px.texto]; };
  const aj = passa('corpo_ajuda', 'maquina', 60, {}); assert.equal(aj[0], 50); assert.match(aj[1], /50 lb/); assert.equal(passa('tempo_carga', 'halter', 40, {repeticoes: null, tempo_segundos: 60})[0], 45); assert.equal(passa('distancia_carga', 'halter', 40, {repeticoes: null, distancia_m: 40})[0], 45);
}));
test('em libras, mudar a carga no meio de uma escada mantém os degraus certos', () => emLb(() => {
  const t = nova(), te0 = T.prescricao(t.treino_id)[0], L = v => g.CALC.paraKg(v, 'lb'); N.grava('tb_treino_exercicio', Object.assign({}, te0, {series_alvo: 4, exercicio_id: exercicio('Escada', 'polia')})); const te = N.por('tb_treino_exercicio', te0.treino_exercicio_id);
  sessao(g, U.addDias(U.hoje(), -7), te, [50, 60, 70, 80].map(v => [L(v), te.repeticoes_min, 2])); const e = comeca(t.treino_id); faz(T.seriesDe(ids(e)[0])[0], {carga_kg: L(55)}); const it = abre(e).itens[0], px = RT.dica(it, U.hoje(), t.treino_id);
  assert.deepEqual([1, 2, 3].map(j => RT.previsto(it, j, px).c), [65, 75, 85].map(L));
}));

// ---------- repetições decididas pelo treinador (px.reps) ----------
test('px.reps manda nas repetições enquanto a carga for a sugerida, com a carga igual, maior, menor ou por série', () => {
  const t = nova(), te0 = T.prescricao(t.treino_id)[0]; N.grava('tb_treino_exercicio', Object.assign({}, te0, {series_alvo: 4, repeticoes_min: 6, repeticoes_max: 10})); const te = N.por('tb_treino_exercicio', te0.treino_exercicio_id); sessao(g, U.addDias(U.hoje(), -7), te, [[20, 9, 1], [20, 8, 1], [20, 8, 1]]);
  const e = comeca(t.treino_id), it = abre(e).itens[0], dica = RT.dica(it, U.hoje(), t.treino_id), rs = o => { const px = Object.assign({}, dica, o); return abre(e).itens[0].series.map((_, j, xs) => RT.previsto(abre(e).itens[0], j, px).r); };
  assert.ok(!dica.reps); for (const o of [{carga: 20}, {carga: 22}, {carga: 18}, {carga: 20, folga: 2}, {carga: 22, cargas: [22, 20, 18]}]) assert.deepEqual(rs(Object.assign({reps: [8, 7, 6]}, o)), [8, 7, 6, 6], JSON.stringify(o));
  const semReps = rs({carga: 20}); assert.deepEqual(rs({carga: 20, reps: []}), semReps, 'sem o campo nada muda');
  faz(T.seriesDe(ids(e)[0])[0], {carga_kg: 24, repeticoes: 6}); assert.deepEqual(rs({carga: 20, reps: [9, 9, 9]}).slice(1), [6, 6, 6], 'a pessoa subiu a carga: menos repetições, dentro da faixa');
  RT.insereSeries(ids(e)[0], 1, [{tipo_serie_id: 'drop'}]); assert.equal(rs({carga: 20, reps: [9, 9, 9]})[1], 10, 'o drop não segue a lista');
});
