// Primeiro treino (inicio.js): dias que a pessoa marcou, conta nova sem plano imposto e números deixados para depois.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, carregar, contaNova} = require('./apoio');
const g = carregar(); vm.runInThisContext(ler('js/inicio.js'), {filename: 'site/js/inicio.js'});
const {N, T, PL, IN, PRG} = g, NUMEROS = {peso_kg: 82, peso_meta_kg: 75, altura_cm: 175, data_nascimento: '1995-06-15', sexo_biologico_id: 'masculino', regioes: []};
const c = (...dias) => ({nome: 'X', cardio: 'Caminhar', treinos: dias.map((d, i) => ({nome: 'T' + i, dias: d, ex: []}))}), dias = x => x.treinos.map(t => t.dias);
const programa = (nivel, equip) => PL.programas().find(p => p.nivel === nivel && p.equip === equip);

test('os treinos caem nos dias marcados, na mesma ordem, e o cardio do programa continua', () => {
  const r = IN.encaixa(c([1, 4], [2, 5]), [2, 3, 5, 6]);
  assert.deepEqual(dias(r), [[2, 5], [3, 6]]); assert.equal(r.cardio, 'Caminhar');
  assert.deepEqual(dias(IN.encaixa(c([1], [3], [5]), [0, 2, 4])), [[2], [4], [0]], 'domingo é o último dia da semana');
});
test('programa com menos dias usa os mais espaçados; com mais dias, completa e mantém os da pessoa', () => {
  assert.deepEqual(dias(IN.encaixa(c([1, 4]), [1, 2, 5])), [[1, 5]]);
  const d = dias(IN.encaixa(c([1], [2], [4], [5]), [1, 3, 5])).flat(); assert.equal(new Set(d).size, 4); [1, 3, 5].forEach(x => assert.ok(d.includes(x)));
  assert.deepEqual(dias(IN.encaixa(c([1, 4]), [])), [[1, 4]], 'sem resposta, valem os dias do programa');
});
test('todo programa, em qualquer combinação de dias, fica com um treino por dia e a mesma quantidade', () => {
  for (const p of PL.programas()) for (let m = 1; m < 128; m++) {
    const meus = [0, 1, 2, 3, 4, 5, 6].filter(i => m & (1 << i)), d = dias(IN.encaixa(p.conteudo, meus)).flat();
    assert.equal(d.length, p.dias, p.id); assert.equal(new Set(d).size, p.dias, p.id); if (meus.length >= p.dias) assert.ok(d.every(x => meus.includes(x)), p.id);
  }
});
test('mesmo músculo em dias seguidos: usa a folga que a pessoa tem, e quando não dá o conserto sempre existe (10M3)', () => {
  const S7 = [0, 1, 2, 3, 4, 5, 6]; let sobrou = 0;
  for (const p of PL.programas()) for (let m = 1; m < 128; m++) {
    const meus = S7.filter(i => m & (1 << i)), c = IN.encaixa(p.conteudo, meus); if (!IN.repete(c).length) continue; sobrou++;
    const f = IN.encaixa(p.conteudo, meus, true); assert.deepEqual(IN.repete(f), [], p.id + ' ' + meus); assert.equal(new Set(dias(f).flat()).size, p.dias);
    if (meus.length >= p.dias) for (let k = 1; k < 128; k++) { const ds = S7.filter(i => k & (1 << i)); if (ds.length === p.dias && ds.every(d => meus.includes(d))) assert.ok(IN.repete(IN.encaixa(p.conteudo, ds)).length, p.id + ' ' + meus + ': ' + ds + ' serviam'); }
  }
  assert.ok(sobrou > 0); const p = PL.programa('maquinas2').conteudo; assert.ok(IN.repete(IN.encaixa(p, [1, 2])).length); assert.deepEqual(IN.repete(IN.encaixa(p, [1, 2, 3])), [], 'com um dia de sobra, escolhe os que dão descanso');
});
test('corrida em dias seguidos conta como falta de descanso, no caminho e na avaliação do plano (11M1)', () => {
  const corre = (id, ds, folga) => IN.encaixa(PL.programa(id).conteudo, ds, folga);
  for (const id of ['correr1', 'correr5']) {
    assert.deepEqual(IN.repete(corre(id, [1, 2, 3])), ['corrida'], id); assert.deepEqual(IN.repete(corre(id, [1, 2, 3], true)), [], id); assert.deepEqual(IN.repete(corre(id, [1, 3, 5])), [], id);
    contaNova(); PL.usaConteudo(corre(id, [1, 2, 3])); const av = PL.avalia(PL.rascunho()); assert.ok(av.valido, 'avisa, não impede'); assert.ok(av.avisos.some(x => /^Corrida em dias seguidos \(/.test(x.texto)), id);
  }
  assert.deepEqual(dias(corre('correr1', [1, 2, 3, 5])).flat().sort(), [1, 3, 5], 'com um dia de sobra, já escolhe os que dão descanso');
  for (const p of PL.programas()) assert.ok(!IN.repete(p.conteudo).includes('corrida'), p.id + ': nos dias do próprio programa não há o que avisar');
});
test('o aviso de dias seguidos segue a mesma régua da avaliação do plano', () => {
  for (const [id, ds] of [['ab3', [1, 2, 3]], ['ab3', [1, 3, 5]], ['maquinas2', [1, 2]], ['supinf4i', [1, 2, 3, 4]], ['hibrido5', [1, 2, 3, 4, 5]], ['correr1', [1, 2, 3]], ['correr5', [5, 6, 0]], ['correr10', [1, 2, 3, 4, 5]], ['correr21', [1, 2, 3, 4, 5]], ['ppl3', [4, 5, 6]]]) {
    contaNova(); const c = IN.encaixa(PL.programa(id).conteudo, ds); PL.usaConteudo(c); const av = PL.avalia(PL.rascunho()).avisos.filter(x => /em dias seguidos/.test(x.texto));
    assert.equal(IN.repete(c).length, av.length, id + ' ' + ds);
  }
});
test('conta nova com programa: só ele entra, com metas, orientações e os exercícios que usa', () => {
  N._teste.zera(); const p = programa('iniciante', 'academia'); IN.cria(NUMEROS, IN.encaixa(p.conteudo, [1, 3, 5]), 3);
  assert.equal(N.linhas('tb_plano').length, 1); assert.equal(T.plano().nome, p.nome); assert.equal(T.treinos().length, p.treinos);
  assert.equal(N.linhas('tb_exercicio').length, new Set(p.conteudo.treinos.flatMap(t => t.ex.map(e => e.catalogo_id))).size, 'sem os 43 exercícios soltos');
  assert.ok(N.linhas('tb_plano_orientacao').length > 5); assert.equal(T.meta('treinos_semana'), p.dias); assert.ok(T.meta('kcal') > 1200); assert.equal(T.fase().tipo_fase_id, 'cutting');
  const chaves = N.linhas('tb_meta').map(m => m.indicador_id); assert.equal(new Set(chaves).size, chaves.length, 'uma meta por indicador');
});
test('pular tudo: a conta nasce sem plano imposto e sem meta de comida inventada; os números entram depois', () => {
  N._teste.zera(); IN.cria(null, null, 0);
  assert.ok(T.perfil()); assert.equal(T.treinos().length, 0); assert.equal(N.linhas('tb_exercicio').length, 0); assert.equal(T.fase(), null); assert.equal(T.meta('kcal'), null);
  assert.ok(IN.semTreino()); assert.match(IN.cartaoNumeros(), /Faltam seus números/);
  IN.poeNumeros(NUMEROS); assert.ok(T.meta('kcal') > 1200); assert.equal(T.fase().peso_meta_kg, 75); assert.equal(IN.cartaoNumeros(), '');
  const chaves = N.linhas('tb_meta').map(m => m.indicador_id); assert.equal(new Set(chaves).size, chaves.length);
  PL.usaConteudo(programa('iniciante', 'academia').conteudo); assert.ok(N.de('tb_plano_orientacao', 'plano_id', T.plano().plano_id).length > 5, 'o plano escolhido depois leva as orientações');
});
test('quem já usa o app: nada muda até escolher, e as respostas partem do plano de agora', () => {
  contaNova(); const antes = JSON.stringify(N.linhas('tb_plano')); const e = IN.comeco();
  assert.deepEqual(e.r.dias.slice().sort(), [1, 2, 3, 4, 5, 6]); assert.equal(JSON.stringify(N.linhas('tb_plano')), antes);
});
test('todo objetivo tem o que mostrar para quem está começando, em qualquer lugar', () => {
  for (const o of PRG.OBJETIVOS) for (const lugar of ['academia', 'barra', 'halteres', 'kettlebell', 'elastico', 'corpo']) {
    const xs = IN.recomenda({objetivo: o.id, nivel: 'iniciante', dias: [1, 3, 5], lugar}, 3); assert.ok(xs.length, o.id + ' em ' + lugar);
    xs.forEach(x => assert.ok(x.combina.concat(x.difere).length, 'sempre diz por quê'));
  }
});
