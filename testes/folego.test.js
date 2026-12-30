// Corrida e fôlego: avançam por passos, contam como cardio, e quem só faz musculação não vê diferença.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova, carregar, sessao} = require('./apoio');
const g = carregar(); for (const f of ['calculos', 'treino-regras']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {RT, N, T, PL, PRG, CAT, CL} = g, U = N.U, hoje = U.hoje();

const usa = id => { contaNova(); PL.usaConteudo(PL.programa(id).conteudo); };
const te = (cat, t = 0) => T.prescricao(T.treinos()[t].treino_id).find(x => (CAT.doExercicio(x.exercicio_id) || {}).id === cat);
// Faz um treino na data. o.faz(id do catálogo, segundos pedidos, posição) devolve os segundos feitos (0 = série não feita); sem ele, tudo como o app pede.
function treina(d, t, o) {
  o = o || {}; const tid = t.treino_id, r = RT.rascunho(d, tid); if (o.leve) { r.sessao.eh_deload = true; }
  const e = RT.gravaRascunho(r), out = {};
  e.itens.forEach(it => { const px = RT.dica(it, d, tid), cat = CAT.doExercicio(it.se.exercicio_id).id; out[cat] = {n: it.series.length, s: RT.previsto(it, 0, px).t, d: it.te.descanso_segundos, px};
    it.series.forEach((x, j) => { const v = RT.previsto(it, j, px), s = o.faz && v.t ? o.faz(cat, v.t, j) : v.t; if (s === 0) return; x = Object.assign({}, x, {carga_kg: v.c == null ? null : v.c, repeticoes: v.r || null, tempo_segundos: s || null, distancia_m: v.m || null, concluida_em: d + 'T10:00:00Z'}); N.grava('tb_serie', x); it.series[j] = x; }); });
  N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', e.sessao.sessao_id), {iniciada_em: d + 'T09:30:00Z', concluida_em: d + 'T10:10:00Z'})); out.sid = e.sessao.sessao_id; return out;
}
const segunda = semanas => { let d = U.addDias(hoje, -7 * semanas); while (U.diaSemana(d) !== 1) d = U.addDias(d, -1); return d; };
function semanas(n, o, ini) { const xs = []; ini = ini || segunda(n); for (let i = 0; i < n * 7; i++) { const d = U.addDias(ini, i), t = T.treinoDoDia(d); if (t && d < hoje) xs.push(Object.assign({data: d, nome: t.nome}, treina(d, t, o))); } return xs; }
const passos = (xs, cat) => xs.filter(x => x[cat]).map(x => x[cat].n + 'x' + x[cat].s);

test('começar a correr: em 9 semanas à risca chega aos 30 minutos direto, e o aquecimento não muda', () => {
  usa('correr1'); const xs = semanas(10), p = passos(xs, 'corrida-com-pausas-andando');
  assert.deepEqual(p.filter((_, i) => i % 3 === 0).slice(0, 9), ['7x60', '6x90', '4x180', '3x300', '2x480', '2x600', '1x1200', '1x1500', '1x1800']); assert.equal(p[p.length - 1], '1x1800');
  assert.deepEqual(Array.from(new Set(passos(xs, 'caminhada-ao-ar-livre'))), ['1x300']);
  assert.deepEqual([xs[0]['corrida-com-pausas-andando'].d, xs[3]['corrida-com-pausas-andando'].d], [90, 120], 'o descanso acompanha o passo');
  assert.equal(xs[3]['corrida-com-pausas-andando'].px.titulo, 'Subiu: passo 2 de 9'); assert.match(xs[0]['corrida-com-pausas-andando'].px.texto, /^Hoje: 7 × 1 min\. Faltam 3 treinos completos para passar para 6 × 1:30 min\.$/);
});
test('quem não completa repete o passo, e o treino incompleto não conta', () => {
  usa('correr1'); const cat = 'corrida-com-pausas-andando', xs = semanas(3, {faz: (c, s, j) => c === cat && j >= 4 ? 0 : s});
  assert.deepEqual(Array.from(new Set(passos(xs, cat))), ['7x60']); assert.match(xs[1][cat].px.titulo, /^Repita o passo 1 de 9$/);
});
test('cronômetro parado um pouco antes ainda completa; quem já faz mais pula o passo', () => {
  usa('correr1'); const cat = 'corrida-com-pausas-andando'; let xs = semanas(2, {faz: (c, s) => c === cat ? Math.round(s * 0.97) : s}); assert.equal(xs[3][cat].s, 90);
  usa('correr1'); xs = semanas(1, {faz: (c, s) => c === cat ? 180 : s}); assert.equal(passos(xs, cat)[1], '4x180', 'fez 7 de 3 minutos: já está no passo 3');
});
test('pausa volta passos, semana leve não avança, e progressão desligada não mexe em nada', () => {
  usa('correr1'); const cat = 'corrida-com-pausas-andando'; semanas(4, null, segunda(8)); const x = te(cat), ult = T.historico(x.exercicio_id).pop().data, k = d => RT.passo(x, U.addDias(ult, d)).k;
  assert.deepEqual([k(3), k(25), k(45), k(90), k(200)], [4, 3, 2, 1, 0]); assert.equal(RT.passo(x, U.addDias(ult, 25)).volta, 25);
  usa('correr1'); const ys = semanas(3, {leve: true}); assert.equal(RT.passo(te(cat), hoje).k, 0); assert.ok(ys.length > 5);
  usa('correr1'); const e = N.por('tb_exercicio', te(cat).exercicio_id); N.grava('tb_exercicio', Object.assign({}, e, {progressao_desligada: true})); assert.deepEqual(Array.from(new Set(passos(semanas(3), cat))), ['7x60']);
});
test('aquecimento, corrida leve e corrida longa são o mesmo exercício e não se misturam', () => {
  usa('correr21'); const xs = semanas(8), de = nome => passos(xs.filter(x => x.nome === nome), 'corrida-leve');
  assert.deepEqual(de('Corrida longa').slice(0, 7), ['1x4500', '1x5100', '1x5700', '1x3900', '1x6000', '1x6300', '1x6600']);
  assert.deepEqual([de('Leve e força'), de('Tiros')].map(p => Array.from(new Set(p))), [['1x1800'], ['1x900']]);
});
test('mexer em outra parte do plano ou mudar o nome do treino não perde o passo; atualizar a rotina não troca o começo', () => {
  usa('correr1'); const cat = 'corrida-com-pausas-andando', xs = semanas(2), sid = xs[xs.length - 1].sid, k = RT.passo(te(cat), hoje).k; assert.ok(k >= 1);
  assert.equal(RT.mudancas(sid), null, 'fazer o passo do dia não é mudança de rotina');
  const d = PL.rascunho(); d.treinos[0].nome = 'Outro nome'; d.treinos[0].ex.pop(); PL.salvar(d); assert.equal(RT.passo(te(cat), hoje).k, k);
  usa('correr1'); const ys = semanas(2), s2 = ys[ys.length - 1].sid; RT.tiraExercicio(T.exDaSessao(s2)[2].sessao_exercicio_id); const m = RT.mudancas(s2); assert.deepEqual([m.saem.length, m.series], [1, []]); RT.atualizaRotina(s2);
  assert.deepEqual([RT.alvosDe(te(cat)).length, RT.passo(te(cat), hoje).k], [7, k]);
});
test('todo passo parte do que está escrito num programa, sobe até o fim e cabe nos limites', () => {
  const usados = new Set(); PL.programas().forEach(p => p.conteudo.treinos.forEach(t => t.ex.forEach(e => { if (e.series && e.series[0].tempo_segundos && !PRG.ehAquecimento(e.observacao)) usados.add(e.catalogo_id + ' ' + e.series.length + 'x' + e.series[0].tempo_segundos + 's'); })));
  Object.entries(PRG.AVANCO).forEach(([k, a]) => { assert.ok(usados.has(k), k + ' não está em nenhum programa'); const [cat, x] = k.split(' '), p = a.passos; assert.ok(CAT.por(cat), k); assert.equal(p[0].n + 'x' + p[0].s + 's', x);
    p.forEach(y => { assert.ok(y.n >= 1 && y.n <= 12 && y.s <= 6600, k); assert.ok(y.d == null || (y.d >= 15 && y.d <= 600), k); }); if (p.length > 1) assert.ok(p[p.length - 1].n * p[p.length - 1].s > p[0].n * p[0].s, k); });
});
test('nenhum programa de corrida, luta ou fôlego soma segundos: cada tempo pedido é o do programa ou um passo escrito', () => {
  for (const p of PL.programas().filter(x => x.conteudo.treinos.some(t => t.ex.some(e => { const i = CAT.por(e.catalogo_id); return i.alvo === 'folego' || /^(pular-corda|polichinelo|ondas)/.test(i.id); })))) {
    usa(p.id); const T0 = T.treinos(), ok = {}; p.conteudo.treinos.forEach(t => t.ex.forEach(e => { if (!e.series || !e.series[0].tempo_segundos) return; const a = PRG.avanco(e.catalogo_id, e.series.length, e.series[0].tempo_segundos, e.observacao, e.grupo_superserie);
      ok[t.nome + e.catalogo_id] = new Set((a ? a.passos : [{n: e.series.length, s: e.series[0].tempo_segundos}]).map(x => x.n + 'x' + x.s)); }));
    assert.ok(T0.length); semanas(4).forEach(x => Object.keys(x).forEach(cat => { const i = CAT.por(cat); if (!i || !CAT.folego(CAT.idDe(cat)) || i.registro !== 'tempo') return; assert.ok(ok[x.nome + cat].has(x[cat].n + 'x' + x[cat].s), [p.id, x.nome, cat, x[cat].n, x[cat].s].join(' ')); }));
  }
});
test('rotina própria: corrida contínua sobe perto de 10% a cada 3 treinos, rounds e treino livre ficam no tempo da pessoa', () => {
  contaNova(); const mk = (cat, n, s) => Object.assign(PL.exNovo(CAT.usar(cat)), {series_alvo: n, series: Array.from({length: n}, () => ({tipo_serie_id: 'trabalho', tempo_segundos: s}))});
  PL.salvar({nome: 'Meu', treinos: [{ref: null, nome: 'Fôlego', foco: '', dias: [1, 3, 5], ex: [mk('corrida-leve', 1, 1080), mk('saco-de-pancada', 5, 150)]}]}, {guardado: null});
  const xs = semanas(3); assert.deepEqual(passos(xs, 'corrida-leve').slice(0, 7), ['1x1080', '1x1080', '1x1080', '1x1200', '1x1200', '1x1200', '1x1320']); assert.deepEqual(Array.from(new Set(passos(xs, 'saco-de-pancada'))), ['5x150']);
  const e = RT.gravaRascunho(RT.rascunho(hoje, null)); RT.somaExercicio(e.sessao.sessao_id, CAT.idDe('saco-de-pancada')); const it = RT.monta(e.sessao).itens[0], px = RT.dica(it, hoje, null); assert.deepEqual([px.titulo, px.tempo], ['Mesmo tempo', 150]);
});

const cardio = (tipo, min, d) => N.grava('tb_cardio', {cardio_id: U.uuid(), data_cardio: d || hoje, tipo_cardio_id: tipo, duracao_min: min, observacao: null, registrado_em: U.agora()});
test('o treino de corrida conta como cardio, e o mesmo minuto não conta duas vezes', () => {
  usa('correr1'); const d = U.addDias(hoje, -2); treina(d, T.treinos()[0]);
  assert.equal(T.cardioMin(d, d), 21, '5 de caminhada, 7 de trote e 9 andando entre os trotes');
  cardio('bike', 30, d); assert.equal(T.cardioMin(d, d), 51, 'bicicleta é outra atividade');
  cardio('corrida', 10, d); assert.equal(T.cardioMin(d, d), 51, 'a corrida anotada à mão é a do treino'); cardio('corrida', 15, d); assert.equal(T.cardioMin(d, d), 60, 'vale a maior: 25 de corrida anotados, 5 de caminhada do treino e 30 de bicicleta');
  assert.equal(T.cardioMin(U.addDias(d, -6), hoje), 60);
});
test('série por fazer, prancha e musculação não são cardio; distância com tempo é', () => {
  usa('correr1'); const e = RT.gravaRascunho(RT.rascunho(hoje, T.treinos()[0].treino_id)); assert.equal(T.cardioMin(hoje, hoje), 0); void e;
  const g2 = contaNova(), t = T.prescricao(T.treinos()[0].treino_id)[0]; sessao(g2, hoje, t, [[40, 10, 2]]); assert.equal(T.cardioMin(hoje, hoje), 0);
  const s = N.linhas('tb_sessao')[0].sessao_id, faz = (cat, v) => { const id = RT.somaExercicio(s, CAT.usar(cat), null, {series: 1}); N.grava('tb_serie', Object.assign({}, T.seriesDe(id)[0], v, {concluida_em: U.agora()})); };
  faz('prancha', {tempo_segundos: 60}); assert.equal(T.cardioMin(hoje, hoje), 0); faz('corrida-na-esteira', {tempo_segundos: 1800, distancia_m: 5000}); assert.equal(T.cardioMin(hoje, hoje), 30);
});
test('fôlego no tempo do programa não vira platô nem queda de força', () => {
  usa('correr10'); semanas(16); const ids = N.linhas('tb_exercicio').filter(x => T.semForca(x.exercicio_id)).map(x => x.exercicio_id); assert.ok(ids.length >= 3);
  const q = T.quedas(hoje); ids.forEach(id => { assert.equal(q[id], undefined); assert.ok(!['parado', 'caindo'].includes(CL.classe(id, hoje).classe)); }); assert.ok(!CL.platos(hoje).some(p => ids.includes(p.id)));
});
test('semana sem nenhum treino não sai como "no caminho"', () => {
  const g2 = contaNova(), t = T.prescricao(T.treinos()[0].treino_id)[0], seg = segunda(2); sessao(g2, U.addDias(seg, -5), t, [[40, 10, 2]]); const pe = i => N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: U.addDias(seg, 6 - i), valor: 80 + i * 0.07});
  for (let i = 0; i < 28; i++) pe(i); const v = T.veredito(seg, hoje); assert.equal(v.titulo, 'Semana passada: sem treino'); assert.match(v.texto, /^0 de \d treinos/);
});
test('a duração estimada e o cumprimento usam o passo do dia', () => {
  usa('correr1'); const xs = semanas(10), r = T.resumoSessao(N.por('tb_sessao', xs[xs.length - 1].sid)); assert.equal(r.cumprimento, 100);
  const it = RT.rascunho(hoje, T.treinos()[0].treino_id).itens; assert.equal(RT.segSerie(it[1], hoje), 1800); assert.equal(RT.segSerie(it[2], hoje), 40);
});
