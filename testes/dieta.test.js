// Dieta por alimento: a tabela de alimentos, a conta de cada porção e o cardápio que o app monta sozinho.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {carregar, contaNova, ler} = require('./apoio');

const g = carregar();
if (!g.DIETA) for (const f of ['alimentos', 'dieta']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const D = g.DIETA, L = D.LISTA;
const multiplo = (q, s) => Math.abs(q / s - Math.round(q / s)) < 1e-6;
const PADRAO = D.PADRAO.alimentos_excluidos;

test('tabela de alimentos: ids únicos, valores coerentes e medidas caseiras em todos', () => {
  assert.ok(L.length >= 140, 'tabela com ' + L.length + ' alimentos');
  assert.equal(new Set(L.map(a => a.id)).size, L.length, 'id repetido');
  assert.equal(new Set(L.map(a => D.norm(a.n))).size, L.length, 'nome repetido');
  const grupos = new Set(D.GRUPOS.map(x => x.id)), restr = new Set(D.RESTRICOES.map(x => x.id));
  for (const a of L) {
    assert.match(a.id, /^[a-z0-9_]{2,40}$/, a.id);                       // cabe em alimento_id do banco
    assert.ok(a.n.length >= 3 && a.n.length <= 40, a.id + ': nome');
    assert.ok(grupos.has(a.gr), a.id + ': grupo ' + a.gr);
    for (const k of ['k', 'p', 'c', 'g']) assert.ok(Number.isFinite(a[k]) && a[k] >= 0, a.id + ': ' + k);
    assert.ok(a.k <= 900 && a.p <= 100 && a.c <= 100 && a.g <= 100, a.id + ': valor por 100 g fora do possível');
    assert.ok(Math.abs(4 * a.p + 4 * a.c + 9 * a.g - a.k) <= Math.max(30, a.k * 0.2) || a.id === 'cerveja', a.id + ': calorias não batem com proteína, carboidrato e gordura');
    assert.ok(a.m.length >= 1, a.id + ': sem medida caseira');
    assert.equal(new Set(a.m.map(m => m[0])).size, a.m.length, a.id + ': medida repetida');
    for (const m of a.m) {
      assert.match(m[0], /^[a-z0-9_]{1,20}$/, a.id + ': id da medida');   // cabe em medida_id do banco
      assert.notEqual(m[0], 'g', a.id + ': "g" é reservado para o grama');
      assert.ok(m[1] && m[2] && m[3] > 0 && m[3] <= 1000, a.id + ': medida ' + m[0]);
    }
    assert.ok(a.q > 0 && a.s > 0 && multiplo(a.q, a.s), a.id + ': porção usual');
    if (a.lim) assert.ok(a.lim[0] > 0 && a.lim[0] <= a.q && a.q <= a.lim[1] && multiplo(a.lim[0], a.s), a.id + ': limites da porção');
    (a.x || []).forEach(t => assert.ok(restr.has(t), a.id + ': restrição ' + t));
  }
});

test('valores da TACO: arroz, feijão, frango, ovo e banana conferem com a tabela', () => {
  const taco = {arroz_branco: [128, 2.5, 28.1, 0.2], feijao_carioca: [76, 4.8, 13.6, 0.5], frango_peito: [159, 32.0, 0, 2.5], ovo_cozido: [146, 13.3, 0.6, 9.5], banana_prata: [98, 1.3, 26.0, 0.1]};
  for (const [id, [k, p, c, gd]] of Object.entries(taco)) {
    const a = D.alimento(id); assert.ok(a, id);
    assert.equal(Math.round(a.k), k, id + ' kcal'); assert.equal(a.p, p, id + ' proteína'); assert.equal(a.c, c, id + ' carboidrato'); assert.equal(a.g, gd, id + ' gordura');
    assert.ok(a.t > 0, id + ': sem o número da TACO');
  }
});

test('o cardápio só cita alimentos que existem na tabela', () => {
  for (const [papel, P] of Object.entries(D.PAPEL)) P.ids.concat(P.magro || []).forEach(id => assert.ok(D.alimento(id), papel + ': ' + id));
  for (const [tipo, m] of Object.entries(D.MODELO)) { assert.ok(D.TIPOS.some(t => t.id === tipo), tipo); m.forEach(([p]) => assert.ok(D.PAPEL[p], tipo + ': ' + p)); }
  for (const n of [3, 4, 5, 6]) { const ts = D.tiposPara(n); assert.equal(ts.length, n); assert.ok(Math.abs(ts.reduce((s, t) => s + D.FATIAS[n][t], 0) - 1) < 0.011, 'fatias de ' + n + ' refeições somam 100%'); }
});

test('porção: a conta da medida caseira e o que vai para o banco ficam dentro dos limites', () => {
  const arroz = D.alimento('arroz_branco'), x = D.linha(arroz, 'colher_sopa', 6);
  assert.deepEqual(x, {descricao: 'Arroz branco cozido · 6 colheres de sopa', kcal: 238.6, proteina_g: 4.7, carboidrato_g: 52.3, gordura_g: 0.4, alimento_id: 'arroz_branco', medida_id: 'colher_sopa', quantidade: 6, gramas: 186});
  assert.equal(D.linha(arroz, 'colher_sopa', 1).descricao, 'Arroz branco cozido · 1 colher de sopa');
  assert.equal(D.linha(D.alimento('feijao_carioca'), 'concha', 0.5).descricao, 'Feijão carioca cozido · ½ concha');
  assert.equal(D.linha(D.alimento('frango_peito'), 'g', 150).descricao, 'Peito de frango grelhado · 150 g');
  assert.equal(D.linha(D.alimento('frango_peito'), 'g', 150).proteina_g, 48);
  assert.deepEqual([0.5, 1.5, 2, 1.3].map(D.fmtQ), ['½', '1½', '2', '1,3']);
  assert.equal(D.converter(arroz, 'colher_sopa', 7, 'g'), 220);
  assert.equal(D.converter(arroz, 'g', 220, 'colher_sopa'), 7);
  for (const a of L) for (const m of D.medidas(a)) for (const q of [D.passo(a, m[0]), D.usual(a, m[0]), m[0] === 'g' ? 5000 : 99]) {
    const r = D.linha(a, m[0], q), onde = a.id + ' ' + q + ' ' + m[0];
    assert.ok(r.descricao.length >= 1 && r.descricao.length <= 80, onde + ': descrição');
    assert.ok(r.kcal >= 0 && r.kcal <= 9999 && r.proteina_g >= 0 && r.proteina_g <= 999 && r.carboidrato_g <= 999 && r.gordura_g <= 999, onde + ': valores');
    assert.ok(r.quantidade > 0 && r.quantidade <= 5000 && r.gramas > 0 && r.gramas <= 5000, onde + ': quantidade');
    assert.ok(q !== D.usual(a, m[0]) || r.descricao.startsWith(a.n.slice(0, 20)), onde + ': nome cortado demais');
  }
});

test('busca: acha sem acento, por sinônimo e por grupo, com o mais comum primeiro', () => {
  const ids = (q, o) => D.buscar(q, o).map(a => a.id);
  assert.equal(ids('frango')[0], 'frango_peito');
  assert.equal(ids('feijao')[0], 'feijao_carioca');
  assert.equal(ids('FEIJÃO')[0], 'feijao_carioca');
  assert.equal(ids('arroz')[0], 'arroz_branco');
  assert.equal(ids('pao')[0], 'pao_frances');
  assert.equal(ids('ovo')[0], 'ovo_cozido');
  assert.ok(ids('aipim').includes('mandioca'), 'sinônimo');
  assert.deepEqual(ids('iogurte nat').slice(0, 1), ['iogurte_natural']);
  assert.deepEqual(ids('xyzq'), []);
  assert.ok(ids('', {grupo: 'frutas'}).length >= 10 && D.buscar('', {grupo: 'frutas'}).every(a => a.gr === 'frutas'));
  assert.ok(ids('a', {limite: 5}).length <= 5);
  assert.deepEqual(ids('<script>'), ids('script'));
});

// O que todo cardápio gerado precisa respeitar, feche ou não a meta.
function confere(r, o) {
  const tipos = D.tiposPara(o.refeicoes), ex = o.excluidos || [], onde = JSON.stringify(o);
  const porRef = {};
  for (const it of r.itens) {
    const a = D.alimento(it.alimento_id); assert.ok(a, onde + ': alimento ' + it.alimento_id);
    assert.ok(tipos.includes(it.tipo_refeicao_id), onde + ': refeição ' + it.tipo_refeicao_id);
    assert.equal(it.medida_id, a.m[0][0], onde + ': medida principal');
    assert.ok(it.quantidade > 0 && it.quantidade <= 99 && multiplo(it.quantidade, a.s), onde + ': ' + a.id + ' x ' + it.quantidade);
    if (a.lim) assert.ok(it.quantidade <= a.lim[1] + 1e-9, onde + ': ' + a.id + ' acima do que cabe num prato (' + it.quantidade + ')');
    assert.ok(D.permitido(a, ex), onde + ': usou ' + a.id + ', que a pessoa não come');
    const lista = porRef[it.tipo_refeicao_id] || (porRef[it.tipo_refeicao_id] = []);
    assert.ok(!lista.includes(a.id), onde + ': ' + a.id + ' repetido na mesma refeição'); lista.push(a.id);
    assert.equal(it.ordem, lista.length, onde + ': ordem');
  }
  Object.values(porRef).forEach(l => assert.ok(l.length <= D.LIM.itensRefeicao, onde + ': refeição com itens demais'));
  assert.deepEqual(r.total, D.totais(r.itens));
  assert.equal(r.ok, D.dentro(r.total, {kcal: o.kcal, proteina: o.proteina}));
  assert.equal(r.avisos.length > 0, !r.ok, onde + ': aviso só quando não fecha');
}

test('cardápio: fecha calorias (±5%) e proteína em toda a faixa de metas comuns, de 3 a 6 refeições', () => {
  let n = 0;
  for (let kcal = 1400; kcal <= 3600; kcal += 200) for (const dens of [0.20, 0.24, 0.28, 0.32, 0.36]) for (let refeicoes = 3; refeicoes <= 6; refeicoes++) for (let variacao = 0; variacao < 4; variacao++) {
    const o = {kcal, proteina: Math.round(kcal * dens / 4), refeicoes, excluidos: PADRAO, variacao}, r = D.gerar(o);
    confere(r, o); n++;
    assert.ok(r.ok, 'não fechou ' + JSON.stringify(o) + ': ' + r.total.kcal + ' kcal, ' + r.total.p + ' g');
    assert.ok(Math.abs(r.total.kcal - kcal) <= kcal * 0.05 && r.total.p >= o.proteina * 0.95, JSON.stringify(o));
    assert.equal(Object.keys(r.total.por).length, refeicoes, 'toda refeição tem comida: ' + JSON.stringify(o));
  }
  assert.equal(n, 960);
});

test('cardápio: fecha a meta que o app calcula para contas novas de vários tamanhos', () => {
  for (const peso of [50, 60, 75, 90, 110, 130]) for (const dif of [-10, -4, 0, 5]) for (const sexo of [null, 'masculino', 'feminino']) {
    const c = contaNova({peso_kg: peso, peso_meta_kg: peso + dif, altura_cm: Math.round(150 + peso / 3), sexo_biologico_id: sexo}), hoje = c.N.U.hoje();
    const o = {kcal: c.T.meta('kcal', hoje), proteina: c.T.meta('proteina_g', hoje), refeicoes: 4, excluidos: PADRAO, variacao: 0}, r = D.gerar(o);
    confere(r, o);
    assert.ok(r.ok, peso + ' kg, meta ' + (peso + dif) + ' kg: ' + JSON.stringify(o) + ' deu ' + r.total.kcal + ' kcal e ' + r.total.p + ' g');
  }
});

test('cardápio: é sempre o mesmo para a mesma entrada, e "montar outro" muda os alimentos', () => {
  const o = {kcal: 2200, proteina: 160, refeicoes: 4, excluidos: PADRAO, variacao: 0};
  assert.deepEqual(D.gerar(o), D.gerar(o));
  const ids = v => D.gerar(Object.assign({}, o, {variacao: v})).itens.map(i => i.alimento_id).join(',');
  assert.notEqual(ids(0), ids(1)); assert.notEqual(ids(1), ids(2));
  const base = D.gerar(o).itens.map(i => i.alimento_id);
  assert.ok(base.includes('arroz_branco') && base.includes('feijao_carioca'), 'o primeiro cardápio é arroz com feijão');
  assert.ok(!base.includes('whey'), 'whey só entra se a pessoa liberar');
});

test('cardápio: respeita o que a pessoa não come', () => {
  const casos = {vegetariano: ['#vermelha', '#porco', '#frango', '#peixe'], 'sem leite': ['#leite'], 'sem glúten': ['#gluten'], 'sem ovo': ['#ovo'], 'sem arroz e feijão': ['arroz_branco', 'arroz_integral', 'feijao_carioca', 'feijao_preto']};
  for (const [nome, ex] of Object.entries(casos)) for (const [kcal, proteina] of [[1800, 110], [2400, 140], [3000, 170]]) for (let variacao = 0; variacao < 3; variacao++) {
    const o = {kcal, proteina, refeicoes: 4, excluidos: ex.concat(PADRAO), variacao}, r = D.gerar(o);
    confere(r, o);
    assert.ok(r.itens.length >= 8, nome + ': cardápio vazio');
    assert.ok(Math.abs(r.total.kcal - kcal) <= kcal * 0.05, nome + ': calorias fora em ' + JSON.stringify(o) + ' (' + r.total.kcal + ')');
  }
  // sem nenhum alimento de origem animal a proteína pode não fechar: o app avisa em vez de inventar
  const vegano = {kcal: 2000, proteina: 170, refeicoes: 4, excluidos: ['#vermelha', '#porco', '#frango', '#peixe', '#ovo', '#leite', '#whey'], variacao: 0}, rv = D.gerar(vegano);
  confere(rv, vegano);
  if (!rv.ok) assert.match(rv.avisos[0], /proteína/);
});

test('cardápio: sem meta definida, ou com meta absurda, não monta nada e explica', () => {
  for (const o of [{}, {kcal: 0, proteina: 0}, {kcal: 2000}, {kcal: NaN, proteina: 150}, {kcal: 99999, proteina: 150}, {kcal: 2000, proteina: 5}]) {
    const r = D.gerar(Object.assign({refeicoes: 4}, o));
    assert.deepEqual(r.itens, []); assert.equal(r.ok, false); assert.equal(r.avisos.length, 1);
  }
  for (const refeicoes of [undefined, 0, 2, 9, 'x']) confere(D.gerar({kcal: 2000, proteina: 150, refeicoes, excluidos: PADRAO, variacao: 0}), {kcal: 2000, proteina: 150, refeicoes, excluidos: PADRAO});
});

test('ajustar porções: mantém os alimentos e fecha a meta nova', () => {
  const c = D.gerar({kcal: 2000, proteina: 150, refeicoes: 4, excluidos: PADRAO, variacao: 0});
  const igual = D.ajustar(c.itens, {kcal: 2000, proteina: 150});
  assert.equal(igual.ok, true); assert.equal(igual.mudou, false);
  for (const alvo of [{kcal: 2300, proteina: 160}, {kcal: 1750, proteina: 140}]) {
    const r = D.ajustar(c.itens, alvo);
    assert.equal(r.ok, true, JSON.stringify(alvo) + ' deu ' + r.total.kcal + ' kcal e ' + r.total.p + ' g'); assert.equal(r.mudou, true);
    assert.deepEqual(r.itens.map(i => [i.tipo_refeicao_id, i.alimento_id, i.medida_id, i.ordem]), c.itens.map(i => [i.tipo_refeicao_id, i.alimento_id, i.medida_id, i.ordem]));
    r.itens.forEach(i => assert.ok(i.quantidade > 0 && multiplo(i.quantidade, D.alimento(i.alimento_id).s), i.alimento_id));
  }
  assert.equal(c.itens[0].quantidade, D.gerar({kcal: 2000, proteina: 150, refeicoes: 4, excluidos: PADRAO, variacao: 0}).itens[0].quantidade, 'ajustar não altera a lista recebida');
});

test('trocar: oferece alimentos do mesmo papel, em porção que entrega quase o mesmo', () => {
  const c = D.gerar({kcal: 2000, proteina: 150, refeicoes: 4, excluidos: PADRAO, variacao: 0});
  const arroz = c.itens.find(i => i.alimento_id === 'arroz_branco'), frango = c.itens.find(i => i.alimento_id === 'frango_peito');
  const presentes = c.itens.filter(i => i.tipo_refeicao_id === 'almoco').map(i => i.alimento_id);
  const tc = D.equivalentes(arroz, {excluidos: PADRAO, presentes}), kcal = D.totais([arroz]).kcal;
  assert.ok(tc.length >= 4);
  assert.ok(tc.some(e => e.alimento_id === 'macarrao') && tc.some(e => e.alimento_id === 'batata_cozida'));
  for (const e of tc) {
    const a = D.alimento(e.alimento_id);
    assert.ok(!presentes.includes(e.alimento_id) && e.tipo_refeicao_id === 'almoco' && e.medida_id === a.m[0][0] && multiplo(e.quantidade, a.s), e.alimento_id);
    assert.ok(Math.abs(D.totais([e]).kcal - kcal) <= kcal * 0.25, e.alimento_id + ': ' + D.totais([e]).kcal + ' kcal no lugar de ' + kcal);
  }
  const tp = D.equivalentes(frango, {excluidos: ['#peixe', '#whey'], presentes: []}), prot = D.totais([frango]).p;
  assert.ok(tp.length >= 3 && tp.every(e => !(D.alimento(e.alimento_id).x || []).includes('peixe')), 'troca respeita o que a pessoa não come');
  assert.ok(tp.filter(e => Math.abs(D.totais([e]).p - prot) <= prot * 0.3).length >= 3, 'trocas de proteína entregam proteína parecida');
  assert.deepEqual(D.equivalentes({tipo_refeicao_id: 'almoco', alimento_id: 'nao_existe', medida_id: 'g', quantidade: 1}), []);
});

test('fechar a proteína: sugere porções inteiras que cobrem o que falta', () => {
  const s = D.fecharProteina(30, PADRAO);
  assert.ok(s.length >= 3 && s.length <= 4);
  assert.ok(!s.some(x => x.alimento_id === 'whey'));
  assert.ok(s.some(x => x.proteina >= 30), 'pelo menos uma sugestão cobre os 30 g');
  for (const x of s) { const a = D.alimento(x.alimento_id); assert.ok(a && multiplo(x.quantidade, a.s) && x.quantidade <= (a.lim || [0, a.q * 3])[1] && x.proteina > 5 && x.kcal > 0, x.alimento_id); }
  assert.ok(D.fecharProteina(30, []).length === 4);
  assert.deepEqual(D.fecharProteina(30, ['#ovo', '#frango', '#leite', '#peixe', '#whey']).map(x => x.alimento_id), ['tofu', 'soja_texturizada', 'leite_soja']);
});
