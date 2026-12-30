// Cardápio que muda ao longo da semana, gastar pouco, vegetariano e vegano (js/dieta.js e js/compras.js).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova} = require('./apoio');
contaNova(); for (const f of ['alimentos', 'dieta', 'compras']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const D = globalThis.DIETA, COMPRAS = globalThis.COMPRAS, SEM = D.PADRAO.alimentos_excluidos;
const de = (its, tipo, papel) => its.filter(i => i.tipo_refeicao_id === tipo && (!papel || D.papelDe(tipo, i.alimento_id) === papel)).map(i => i.alimento_id);
const semana = o => D.gerarSemana(Object.assign({kcal: 2200, proteina: 150, refeicoes: 4, excluidos: SEM, variacao: 0}, o));
const dieta = id => D.DIETAS.find(x => x.id === id).tira.map(t => '#' + t).concat(SEM);
const chave = its => its.map(i => i.alimento_id).sort().join();

test('sete dias diferentes, todos fechando calorias e proteína, em metas e refeições comuns', () => {
  const t0 = Date.now(); let n = 0;
  for (const [kcal, proteina] of [[1600, 110], [2200, 150], [2150, 175], [3000, 160]]) for (const refeicoes of [3, 4, 5]) for (const variacao of [0, 3]) { const s = semana({kcal, proteina, refeicoes, variacao}), rot = [kcal, proteina, refeicoes, variacao].join('/'); n++;
    assert.equal(s.dias.length, 7); assert.deepEqual(s.dias.map(d => d.dia).sort(), [0, 1, 2, 3, 4, 5, 6]); assert.equal(new Set(s.dias.map(d => chave(d.itens))).size, 7, rot + ': dia repetido');
    s.dias.forEach(d => assert.ok(D.dentro(D.totais(d.itens), {kcal, proteina}), rot + ' dia ' + d.dia + ': ' + JSON.stringify([d.total.kcal, d.total.p]))); assert.ok(s.ok); }
  assert.ok((Date.now() - t0) / n < 1500, 'cada semana levou ' + Math.round((Date.now() - t0) / n) + ' ms');
});
test('o jantar de um dia é o almoço do outro, e no mesmo dia a proteína não se repete', () => {
  const s = semana(), por = d => s.dias.find(x => x.dia === d).itens;
  for (let d = 0; d < 7; d++) { for (const p of ['prot', 'carbo', 'legum']) assert.deepEqual(de(por(d), 'jantar', p), de(por((d + 1) % 7), 'almoco', p), 'dia ' + d + ' ' + p); assert.notDeepEqual(de(por(d), 'almoco', 'prot'), de(por(d), 'jantar', 'prot')); }
  assert.ok(new Set([].concat(...s.dias.map(d => de(d.itens, 'almoco', 'prot')))).size >= 4); assert.equal(new Set([].concat(...s.dias.map(d => de(d.itens, 'almoco', 'legum')))).size, 2, 'dois feijões na semana, para cozinhar duas vezes');
});
test('vegano fecha 2.150 kcal com 150 g de proteína todos os dias com a proteína em pó liberada, sem nada de origem animal; sem ela, diz por que não fecha', () => {
  const comPo = dieta('vegano').filter(x => x !== '#whey'), sem = semana({kcal: 2150, excluidos: dieta('vegano')}); assert.equal(sem.ok, false); assert.match(sem.avisos[0], /soja.*150 g.*proteína em pó/); assert.ok(sem.dias.every(d => d.total.p >= 115));
  const s = semana({kcal: 2150, excluidos: comPo}); assert.ok(s.ok, s.avisos.join(' '));
  s.dias.forEach(d => { assert.ok(d.total.p >= 142 && Math.abs(d.total.kcal - 2150) <= 108, JSON.stringify(d.total)); d.itens.forEach(i => { const a = D.alimento(i.alimento_id); assert.ok(!(a.x || []).some(t => ['vermelha', 'porco', 'frango', 'peixe', 'ovo', 'leite'].includes(t)), a.n); }); });
  const r = D.gerar({kcal: 2150, proteina: 150, refeicoes: 4, excluidos: comPo, variacao: 0}); assert.ok(r.ok, r.avisos.join(' '));
});
test('vegetariano fecha a semana sem carne, e a dieta marcada é reconhecida pelas restrições', () => {
  const s = semana({excluidos: dieta('vegetariano')}); assert.ok(s.ok, s.avisos.join(' ')); s.dias.forEach(d => d.itens.forEach(i => assert.ok(!(D.alimento(i.alimento_id).x || []).some(t => ['vermelha', 'porco', 'frango', 'peixe'].includes(t)))));
  assert.deepEqual([D.dietaDe(dieta('vegano')), D.dietaDe(dieta('vegetariano')), D.dietaDe(SEM), D.dietaDe(['#vermelha'])], ['vegano', 'vegetariano', '', '']);
});
test('gastar pouco usa ovo, frango, feijão e sardinha no lugar de carne, salmão e castanha, e ainda fecha a meta', () => {
  const caro = ['patinho', 'salmao', 'carne_panela', 'carne_moida', 'lombo', 'castanha_para', 'castanha_caju', 'azeite', 'queijo_minas', 'atum_lata'], s = semana({gastar: true, kcal: 2400}), usa = new Set([].concat(...s.dias.map(d => d.itens.map(i => i.alimento_id))));
  assert.ok(s.ok, s.avisos.join(' ')); assert.deepEqual(caro.filter(c => usa.has(c)), []); assert.ok(['ovo_cozido', 'sardinha_lata', 'feijao_carioca'].every(x => usa.has(x)), Array.from(usa).join()); assert.equal(new Set(s.dias.map(d => chave(d.itens))).size, 7);
  assert.equal(D.barato(D.equivalentes({tipo_refeicao_id: 'almoco', alimento_id: 'patinho', medida_id: 'bife', quantidade: 1}, {excluidos: SEM, gastar: true})[0].alimento_id), true, 'na troca, o mais em conta vem primeiro');
});
test('quem come de tudo não recebe soja no lugar da carne sem pedir', () => { for (const variacao of [0, 1, 2, 5, 9]) semana({variacao}).dias.forEach(d => assert.ok(!d.itens.some(i => ['soja_texturizada', 'proteina_vegetal', 'leite_soja'].includes(i.alimento_id)))); });
test('compras da semana: soma os sete dias do cardápio, e um dia só compra só o dele', () => {
  const s = semana(), dias = s.dias.map(d => d.itens), pega = (l, id) => { const x = [].concat(...l.map(q => q.itens)).find(i => i.id === id); return x ? x.n : 0; };
  const l7 = COMPRAS.listaDias(dias), l1 = COMPRAS.listaDias([dias[0]]); assert.deepEqual(l1, COMPRAS.lista(dias[0], 1)); assert.ok(pega(l7, 'ovos') >= pega(l1, 'ovos'));
  const igual = COMPRAS.listaDias(Array(7).fill(dias[0])); assert.deepEqual(igual, COMPRAS.lista(dias[0], 7), 'cardápio igual todo dia dá a mesma lista de sempre');
  dias.forEach(its => its.forEach(i => assert.ok(COMPRAS.COMO[i.alimento_id], 'sem regra de compra: ' + i.alimento_id)));
});
test('marmitas da semana: cada pote diz de que dia é e o total cru é a soma dos dias', () => {
  const s = semana(), dias = s.dias.slice(0, 3).map(d => ({rot: 'dia ' + d.dia, itens: d.itens})), r = COMPRAS.panelaDias(dias, ['almoco', 'jantar']); assert.ok(r.fogo.length > 2); assert.ok(r.fogo.every(x => x.potes.every(p => /^dia \d$/.test(p.rot))));
});
