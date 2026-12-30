// Músculos do corpo (js/corpo-desenho.js e js/corpo-mapa.js): partes de cada exercício, contas e desenho.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, carregar, contaNova, sessao} = require('./apoio');

carregar();
for (const f of ['corpo-desenho', 'corpo-mapa']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {MC, CAT, CORPO} = globalThis, ref = id => 'cat:' + id, papeis = (id, papel) => { const p = MC.doExercicio(ref(id)); return Object.keys(p).filter(k => p[k].papel === papel).sort(); };

test('toda regra aponta para família, exercício e parte que existem', () => {
  const familias = new Set(CAT.ITENS.map(x => x.familia)), itens = new Set(CAT.ITENS.map(x => x.id));
  assert.deepEqual(Object.keys(MC.FAMILIA).filter(k => !familias.has(k)), []); assert.deepEqual(Object.keys(MC.ITEM).filter(k => !itens.has(k)), []);
  Object.entries(Object.assign({}, MC.FAMILIA, MC.ITEM)).forEach(([k, v]) => { const r = MC.le(v); assert.deepEqual(Object.keys(r.partes).concat(r.mais).filter(p => !MC.PARTES[p]), [], k); });
});

test('os 501 exercícios: todo músculo do cadastro acende uma parte dele, e o principal acende uma parte principal', () => {
  contaNova();
  CAT.ITENS.forEach(x => { const f = CAT.ficha(ref(x.id)), ps = MC.partesDe(f); f.musculos.forEach(([m, k]) => { const da = MC.DO_GRUPO[m].filter(p => ps[p]); assert.ok(da.length, x.nome + ': ' + m); if (k === 1) assert.ok(da.some(p => ps[p].papel === 'principal'), x.nome + ': ' + m + ' principal'); });
    Object.keys(ps).forEach(p => { const m = MC.PARTES[p].grupo; if (m) assert.ok(f.musculos.some(y => y[0] === m), x.nome + ': ' + p + ' fora do cadastro'); }); });
  const usadas = new Set(CAT.ITENS.flatMap(x => papeis(x.id, 'principal'))); assert.deepEqual(Object.keys(MC.PARTES).filter(p => !usadas.has(p)), [], 'parte sem nenhum exercício');
});

test('exemplos conhecidos: inclinado é peito de cima, face pull é ombro de trás, panturrilha sentada é sóleo', () => {
  assert.deepEqual(papeis('supino-inclinado-com-halteres', 'principal'), ['peito-cima']); assert.ok(papeis('supino-inclinado-com-halteres', 'ajuda').includes('ombro-frente'));
  assert.ok(MC.trabalha(CAT.ficha(ref('face-pull')), 'ombro-tras')); assert.ok(!MC.trabalha(CAT.ficha(ref('face-pull')), 'ombro-frente')); assert.ok(MC.trabalha(CAT.ficha(ref('encolhimento-com-barra')), 'trapezio'));
});

test('busca por parte: só os que têm a parte como principal, dentro do músculo', () => {
  contaNova(); const tudo = CAT.busca({musculo: 'ombros'}).catalogo, tras = CAT.busca({musculo: 'ombros', parte: 'ombro-tras'}).catalogo;
  assert.ok(tras.length > 3 && tras.length < tudo.length); assert.ok(tras.every(f => MC.doExercicio(f.ref)['ombro-tras'].papel === 'principal'));
});

test('séries por músculo de um treino: a conta do cartão é a do treinador', () => {
  const g = contaNova(), tr = g.T.treinos()[0], tes = g.T.prescricao(tr.treino_id).slice(0, 4); tes.forEach(te => sessao(g, '2026-12-29', te, [[50, 10, 2], [50, 9, 2], [50, 8, 2]]));
  const n = MC.contaGrupos(tes.map(te => ({ref: te.exercicio_id, series: 3}))); g.T.volume('2026-12-28').forEach(v => assert.equal(n[v.id] || 0, v.feito, v.nome));
});

test('cartões: exercício próprio, treino do plano, treino feito e lista vazia', () => {
  const g = contaNova(), id = g.N.U.uuid(), te = g.T.prescricao(g.T.treinos()[0].treino_id)[0];
  g.N.grava('tb_exercicio', {exercicio_id: id, nome: 'Meu <b>', tipo_equipamento_id: 'barra', eh_composto: true, ativo: true}); g.N.grava('tb_exercicio_musculo', {exercicio_id: id, grupo_muscular_id: 'peito', fator_volume: 1});
  assert.equal(Object.keys(MC.doExercicio(id)).length, MC.DO_GRUPO.peito.length, 'sem regra, o músculo acende inteiro'); assert.match(MC.cartaoExercicio(id), /Principal: Peito/);
  assert.match(MC.cartaoTreino(g.T.treinos()[0].treino_id), /<svg class="mc/); assert.match(MC.cartaoSessao(sessao(g, '2026-12-29', te, [[50, 10, 2]])), /Séries: /);
  assert.equal(MC.cartaoSessao(sessao(g, '2026-12-30', te, [])), '', 'treino sem série não mostra corpo'); assert.equal(MC.cartaoLista([]), ''); assert.doesNotMatch(MC.cartaoExercicio(id), /NaN|undefined/);
});

test('desenho: medidas inteiras e crédito da licença à vista', () => {
  for (const v of ['frente', 'costas']) [CORPO[v].silhueta, CORPO[v].resto].concat(Object.values(CORPO[v].partes)).forEach(d => assert.match(d, /^M[\d\sa-zA-Z.,-]+$/));
  assert.match(ler('js/corpo-desenho.js'), /CC BY-SA 4\.0/); assert.match(MC.credito(), /Humanome.*BodyParts3D.*CC BY-SA 4\.0.*creativecommons\.org/); assert.match(ler('js/app.js'), /MC\.credito\(\)/);
});
