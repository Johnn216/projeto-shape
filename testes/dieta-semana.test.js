// Dieta da semana: lista de compras em quantidade de mercado, cozinhar para vários dias e o ajuste das porções dito em comida.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs'), path = require('node:path');
const {carregar, contaNova, ler} = require('./apoio');

const g = carregar();
if (!g.DIETA) for (const f of ['alimentos', 'dieta', 'compras']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const D = g.DIETA, C = g.COMPRAS, SEM = ['#whey'];
const it = (tipo, id, mid, q) => ({tipo_refeicao_id: tipo, alimento_id: id, medida_id: mid, quantidade: q});
const acha = (ss, id) => ss.flatMap(s => s.itens).find(i => i.id === id);

test('compras: todo alimento aponta para um produto que existe, e o cardápio automático nunca cai em "outros"', () => {
  const secoes = new Set(C.SECOES.map(s => s[0]));
  for (const [id, p] of Object.entries(C.PROD)) { assert.ok(secoes.has(p[1]), id); assert.ok(['kg', 'un', 'duzia', 'emb'].includes(p[2]), id); if (p[2] !== 'kg') assert.ok(p[3] > 0, id); if (p[2] === 'emb') assert.ok(p[4] && p[5], id); }
  for (const [id, c] of Object.entries(C.COMO)) { assert.ok(D.alimento(id), 'alimento ' + id); c.de.forEach(([p, x]) => { assert.ok(C.PROD[p], id + ': produto ' + p); assert.ok(x > 0 && x < 4, id); }); }
  Object.values(D.PAPEL).forEach(P => P.ids.concat(P.magro || []).forEach(id => assert.ok(C.COMO[id], 'o cardápio usa ' + id + ', que não está nas compras')));
  for (const a of D.LISTA) { const ss = C.lista([it('almoco', a.id, a.m[0][0], a.q)], 1); assert.ok(ss.length >= 1 && ss[0].itens[0].txt && !/undefined|NaN/.test(JSON.stringify(ss)), a.id); }
});

test('compras: o peso cru sai da própria TACO (carnes pela proteína, grãos e massas pelas calorias)', () => {
  const taco = {}; fs.readFileSync(path.join(__dirname, '..', 'ferramentas', 'taco', 'taco4.csv'), 'utf8').trim().split('\n').slice(1).forEach(l => { const c = l.split(';'); taco[c[0]] = {k: +c[3], p: +c[4]}; });
  const pares = {arroz_branco: [4, 'k'], arroz_integral: [2, 'k'], feijao_carioca: [562, 'k'], feijao_preto: [568, 'k'], lentilha: [578, 'k'], grao_bico: [575, 'k'], macarrao: [40, 'k'], cuscuz: [43, 'k'], polenta: [43, 'k'],
    frango_peito: [409, 'p'], frango_desfiado: [409, 'p'], patinho: [376, 'p'], carne_moida: [327, 'p'], carne_panela: [352, 'p'], lombo: [433, 'p'], merluza: [302, 'p'], salmao: [316, 'p'], figado: [355, 'p'], linguica_porco: [421, 'p'], linguica_frango: [418, 'p']};
  for (const [id, [cru, c]] of Object.entries(pares)) { const x = D.alimento(id)[c] / taco[cru][c], usa = C.COMO[id].de[0][1]; assert.ok(Math.abs(usa / x - 1) < 0.03, id + ': ' + usa + ' contra ' + x.toFixed(3)); }
});

test('compras: quantidades de mercado, arredondadas para cima, somando refeições e dias', () => {
  const pl = [it('almoco', 'arroz_branco', 'colher_sopa', 6), it('jantar', 'arroz_branco', 'g', 186), it('almoco', 'frango_peito', 'file', 1.5), it('cafe', 'ovo_frito', 'unidade', 2), it('jantar', 'ovo_cozido', 'unidade', 1), it('cafe', 'pao_frances', 'unidade', 1.5), it('cafe', 'mamao', 'metade', 1), it('jantar', 'azeite', 'colher_sopa', 1), it('almoco', 'pizza', 'fatia', 2)];
  const s7 = C.lista(pl, 7), s1 = C.lista(pl, 1);
  assert.equal(acha(s7, 'arroz_branco').txt, '1 pacote de 1 kg');               // 186 g x 2 x 7 x 0,36 = 937 g
  assert.equal(acha(s7, 'frango_peito').txt, '1,6 kg');                         // 150 g x 7 x 1,49 = 1.565 g
  assert.equal(acha(s7, 'ovos').txt, '2 dúzias'); assert.equal(acha(s7, 'ovos').usa, 'usa 21');
  assert.equal(acha(s1, 'ovos').txt, 'meia dúzia');
  assert.equal(acha(s7, 'pao_frances').txt, '11 unidades'); assert.equal(acha(s7, 'mamao').txt, '4 unidades');
  assert.equal(acha(s7, 'azeite').usa, 'usa pouco: veja se já tem');
  assert.equal(acha(s7, '_pizza').txt, '14 fatias');
  assert.deepEqual(C.lista([], 7), []);
  for (let d = 1; d < 7; d++) for (const i of C.lista(pl, d).flatMap(s => s.itens)) assert.ok(acha(C.lista(pl, d + 1), i.id).n >= i.n, i.id + ' diminui de ' + d + ' para ' + (d + 1) + ' dias');
  const t = C.texto(s7, 7); assert.match(t, /Peito de frango sem osso: 1,6 kg/); assert.ok(!/kcal|proteína/i.test(t), 'a mensagem não leva calorias nem metas');
});

test('cozinhar: soma o que vai à panela, divide por pote e separa o que é da hora', () => {
  const pl = [it('almoco', 'arroz_branco', 'colher_sopa', 5), it('jantar', 'arroz_branco', 'colher_sopa', 4), it('almoco', 'salada', 'prato', 1), it('cafe', 'ovo_cozido', 'unidade', 2)], r = C.panela(pl, 4, ['almoco', 'jantar']);
  assert.equal(r.fogo.length, 1); assert.equal(r.fogo[0].cru, '410 g');          // 279 g x 4 x 0,36 = 402 g
  assert.deepEqual(r.fogo[0].potes.map(p => p.txt), ['5 colheres de sopa', '4 colheres de sopa']);
  assert.deepEqual(r.hora.map(h => h.nome), ['Salada de alface e tomate']);
  assert.equal(C.panela(pl, 3, ['cafe']).fogo[0].cru, '6 unidades');
  assert.deepEqual(C.panela(pl, 3, []), {fogo: [], hora: []});
});

test('ajuste: poucos alimentos mudam, a mudança vem em comida e o cardápio nunca fica abaixo do mínimo da pessoa', () => {
  let n = 0, ate3 = 0;
  for (const k of [1300, 1500, 1800, 2200, 2600, 3200]) for (const p of [90, 130, 170]) for (const v of [0, 1, 2, 3]) for (const ref of [3, 4, 5, 6]) {
    const c = D.gerar({kcal: k, proteina: p, refeicoes: ref, excluidos: SEM, variacao: v}); if (!c.ok) continue;
    for (const d of [-200, -150, 0, 150, 200]) {
      const alvo = {kcal: k + d, proteina: p}, r = D.ajustar(c.itens, alvo, alvo.kcal), m = D.mudancas(c.itens, r.itens); n++; if (m.length <= 3) ate3++;
      assert.ok(r.total.kcal >= alvo.kcal || r.total.kcal >= c.total.kcal, [k, p, v, ref, d, c.total.kcal, r.total.kcal].join(' '));      // só fica abaixo quem já estava, e sem perder comida
      assert.equal(r.mudou, m.length > 0); m.forEach(x => assert.match(x.texto, /^(mais|menos) .+ de .+ n[oa] .+ \(de .+ para .+\)$/));
      r.itens.forEach((x, i) => { assert.equal(x.alimento_id, c.itens[i].alimento_id); assert.ok(x.quantidade > 0); });
    }
  }
  assert.ok(n > 800 && ate3 / n > 0.9, ate3 + ' de ' + n + ' ajustes com até 3 alimentos');
  const pl = [it('almoco', 'arroz_branco', 'colher_sopa', 6)], x = D.mudancas(pl, [Object.assign({}, pl[0], {quantidade: 5})]);
  assert.equal(x[0].texto, 'menos 1 colher de sopa de arroz branco cozido no almoço (de 6 para 5)');
});

test('ajuste: medida trocada pela pessoa também entra na conta', () => {
  const c = D.gerar({kcal: 2200, proteina: 150, refeicoes: 4, excluidos: SEM, variacao: 0}), em = c.itens.map(i => { const a = D.alimento(i.alimento_id); return Object.assign({}, i, {medida_id: 'g', quantidade: D.gramas(a, i.medida_id, i.quantidade)}); });
  const r = D.ajustar(em, {kcal: 2050, proteina: 150}, 0); assert.ok(r.ok && r.mudou, JSON.stringify(r.total));
});

test('mínimo de calorias: basal e 20% de déficit ao emagrecer; com a dieta segurada, a própria meta', () => {
  const {T, N} = contaNova({peso_kg: 90, peso_meta_kg: 80, altura_cm: 178, sexo_biologico_id: 'masculino'}), h = N.U.hoje(), gt = T.gasto(h), basal = gt.formula / 1.5;
  assert.ok(Math.abs(T.pisoKcal(h) - Math.max(basal, gt.tdee * 0.8)) < 10, T.pisoKcal(h) + ' ' + JSON.stringify(gt));
  assert.ok(T.meta('kcal', h) >= T.pisoKcal(h) - 1, 'a meta inicial respeita o mínimo');
  const m = contaNova({peso_kg: 58, peso_meta_kg: 50, altura_cm: 175, sexo_biologico_id: 'feminino'});      // meta abaixo do peso saudável: sem déficit
  assert.ok(m.T.semDeficit()); assert.ok(m.T.pisoKcal(h) >= m.T.meta('kcal', h));
});

test('seis meses emagrecendo, aceitando todo ajuste: o cardápio nunca desce do basal nem dos 20% de déficit', () => {
  const U = g.N.U, INI = '2026-01-05', dia = i => U.addDias(INI, i); let ajustes = 0;
  for (const [pessoa, come, ativ] of [[{peso_kg: 75, peso_meta_kg: 62, altura_cm: 165, sexo_biologico_id: 'feminino'}, 1.12, 1.35], [{peso_kg: 95, peso_meta_kg: 80, altura_cm: 178, sexo_biologico_id: 'masculino'}, 1.1, 1.3], [{peso_kg: 62, peso_meta_kg: 54, altura_cm: 158, sexo_biologico_id: 'feminino'}, 1.1, 1.25]]) {
    const {T, N} = contaNova(Object.assign({data_nascimento: '1990-06-15'}, pessoa)); N.linhas('tb_medicao').slice().forEach(m => N.apaga('tb_medicao', m));
    N.linhas('tb_fase').slice().forEach(f => N.grava('tb_fase', Object.assign({}, f, {data_inicio: INI}))); N.linhas('tb_meta').slice().forEach(m => N.grava('tb_meta', Object.assign({}, m, {vigente_desde: INI})));
    let w = pessoa.peso_kg, pl = D.gerar({kcal: T.meta('kcal', INI), proteina: T.meta('proteina_g', INI), refeicoes: 4, excluidos: SEM, variacao: 0}).itens;
    for (let i = 0; i < 182; i++) {
      const d = dia(i), aj = i && T.ajusteCalorias(d);
      if (aj) { ajustes++; const piso = T.pisoKcal(d), antes = D.totais(pl).kcal, r = D.ajustar(pl, {kcal: aj.sugerida, proteina: T.meta('proteina_g', d)}, piso); assert.ok(r.total.kcal >= Math.min(piso, aj.sugerida) - 0.1 || r.total.kcal >= antes, [i, aj.sugerida, piso, antes, r.total.kcal].join(' ')); pl = r.itens;
        N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'kcal', valor: aj.sugerida, vigente_desde: d, origem_meta_id: 'algoritmo', motivo: null}); }
      const real = T.meta('kcal', d) * come, tmb = 10 * w + 6.25 * pessoa.altura_cm - 5 * 35 + (pessoa.sexo_biologico_id === 'feminino' ? -161 : 5);
      N.grava('tb_refeicao', {refeicao_id: U.uuid(), data_refeicao: d, tipo_refeicao_id: 'almoco', descricao: 'x', kcal: Math.round(real), proteina_g: 110, carboidrato_g: 0, gordura_g: 0}); w += (real - tmb * ativ) / 7700; N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: Math.round(w * 10) / 10});
    }
  }
  assert.ok(ajustes >= 3, ajustes + ' ajustes');
});
