// Modelos e vencimentos do profissional, sem tela: até quando renovar, o que mostrar primeiro e como uma dieta de modelo cabe em outro aluno.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), {contaNova, ler} = require('./apoio');
const g = contaNova(); for (const f of ['alimentos', 'dieta', 'prescricao', 'profissional-modelos']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {PM, PR, DIETA} = g, H = '2026-12-30', pub = o => Object.assign({publicada_em: '2026-12-01T12:00:00Z', valida_ate: '2026-12-31', resposta: 'aplicada', rascunho: false}, o);

test('renovar: repete a duração de antes a partir de hoje, só perto do fim e só o que o aluno usa', () => {
  assert.equal(PM.novoPrazo(pub(), H), '2027-01-29'); assert.equal(PM.novoPrazo(pub({valida_ate: '2026-12-16'}), H), '2027-01-14'); assert.equal(PM.novoPrazo(pub({valida_ate: '2026-12-20', publicada_em: '2026-12-18T12:00:00Z'}), H), '2027-01-29', 'duração curta demais vira o padrão');
  assert.equal(PM.novoPrazo(pub({valida_ate: '2027-01-14'}), H), '2027-02-12'); assert.equal(PM.novoPrazo(pub({valida_ate: '2027-01-15'}), H), null, 'longe do fim');
  for (const p of [null, pub({resposta: null}), pub({resposta: 'recusada'}), pub({valida_ate: null})]) assert.equal(PM.novoPrazo(p, H), null); assert.equal(PM.novoPrazo({publicada_em: '2026-12-29T12:00:00Z', valida_ate: '2027-01-06', resposta: 'aplicada'}, H), '2027-01-07', 'nunca encurta');
});
test('vencimentos: do mais urgente ao mais distante, só do que a pessoa pode montar', () => {
  const al = (id, nome, o) => Object.assign({aluno_id: id, nome, permissoes: ['treino.prescrever', 'dieta.prescrever'], treino: null, dieta: null, dor: null}, o);
  const xs = PM.vencimentos([al('a', 'Ana', {treino: pub({valida_ate: '2027-03-01'}), dieta: pub()}), al('b', 'Bia', {treino: pub({valida_ate: '2026-12-20', rascunho: true}), dor: {regiao: 'Lombar', intensidade: 6}}), al('c', 'Caio', {permissoes: ['treino.prescrever'], dieta: pub(), treino: {publicada_em: null, rascunho: true}}), al('d', 'Davi', {treino: pub({resposta: null})})], H);
  assert.deepEqual(xs.map(x => [x.nome, x.tipo, x.n, !!x.renova]), [['Bia', 'treino', -10, false], ['Ana', 'dieta', 1, true], ['Davi', 'treino', 1, false], ['Ana', 'treino', 61, false]]); assert.equal(xs[0].dor.intensidade, 6); assert.deepEqual(PM.vencimentos(undefined, H), []);
});
const base = (kcal, prot) => { const r = DIETA.gerar({kcal, proteina: prot, refeicoes: 4, excluidos: [], variacao: 0}); return {itens: r.itens.map((i, k) => Object.assign({ordem: k + 1}, i)), metas: {kcal, proteina_g: prot}}; };
test('modelo de dieta: as porções vão para a meta do aluno, e o modelo não muda', () => {
  const c = base(1800, 120), antes = JSON.stringify(c);
  for (const [k, p] of [[1500, 100], [2200, 140], [2600, 160]]) { const r = PM.encaixa(c, {metas: {kcal: k, proteina_g: p}, excluidos: []}); assert.equal(r.meta, 'aluno'); assert.deepEqual(r.conteudo.metas, {kcal: k, proteina_g: p}); assert.equal(r.ok, true, k + ' kcal'); assert.ok(DIETA.dentro(DIETA.totais(r.conteudo.itens), {kcal: k, proteina: p})); PR.dieta(r.conteudo); }
  assert.equal(JSON.stringify(c), antes); const s = PM.encaixa(c, {metas: null, excluidos: []}); assert.equal(s.meta, 'modelo'); assert.deepEqual(s.conteudo.metas, c.metas); assert.equal(PM.encaixa(c, {metas: {kcal: 300, proteina_g: 10}, excluidos: []}).meta, 'modelo', 'meta absurda não vale');
});
test('modelo de dieta: o que o aluno não come sai, e o que não tem troca é avisado', () => {
  const c = base(1800, 120);
  for (const x of DIETA.RESTRICOES) { const ex = ['#' + x.id], r = PM.encaixa(c, {metas: null, excluidos: ex}); PR.dieta(r.conteudo); const proibidos = r.conteudo.itens.map(i => DIETA.alimento(i.alimento_id)).filter(a => !DIETA.permitido(a, ex)).map(a => a.n); assert.deepEqual(Array.from(new Set(proibidos)).sort(), r.fica.slice().sort(), x.id); r.trocas.forEach(t => assert.notEqual(t[0], t[1])); }
  const um = c.itens[0], r = PM.encaixa(c, {metas: null, excluidos: [um.alimento_id]}); assert.ok(!r.conteudo.itens.some(i => i.alimento_id === um.alimento_id) || r.fica.length); assert.ok(r.trocas.length + r.fica.length > 0);
});
test('o limite por alimento nunca deixa no modelo o que o aluno não come', () => {
  const C = ['#vermelha', '#porco', '#frango', '#peixe'];
  for (const ex of [C.concat('#ovo', '#leite', '#whey'), C.concat('#leite', '#whey'), C.concat('#whey')]) for (const [kcal, proteina] of [[2200, 150], [2800, 190]]) for (let variacao = 0; variacao < 4; variacao++) {
    const itens = DIETA.gerar({kcal, proteina, refeicoes: 4, excluidos: [], variacao}).itens, r = PM.encaixa({itens, metas: {kcal, proteina_g: proteina}}, {metas: null, excluidos: ex});
    assert.deepEqual(r.conteudo.itens.map(i => i.alimento_id).filter(id => !DIETA.permitido(DIETA.alimento(id), ex)), [], [ex.length, kcal, variacao].join('/')); }
});
test('modelo de treino: o nome do aluno não vai junto', () => {
  assert.equal(PM.nomeSem('Treino da Marina', 'Marina Alves', 'Modelo'), 'Modelo'); assert.equal(PM.nomeSem('ANA: força', 'Ana', 'Modelo'), 'Modelo'); assert.equal(PM.nomeSem('Semana de força', 'Ana', 'Modelo'), 'Semana de força'); assert.equal(PM.nomeSem(' ', 'Ana', 'Modelo'), 'Modelo'); assert.equal(PM.nomeSem('Força do José', 'José', 'Modelo'), 'Modelo');
});
