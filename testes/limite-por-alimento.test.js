// Limite por alimento no dia (js/dieta.js): o app nunca monta 15 ovos ou 1 kg de tofu para fechar a proteína, e diz quando o limite impede a meta.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova} = require('./apoio');
contaNova(); for (const f of ['alimentos', 'dieta']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const D = globalThis.DIETA, CARNES = ['#vermelha', '#porco', '#frango', '#peixe'], PO = '#whey';
const gr = (itens, ...ids) => itens.filter(i => ids.includes(i.alimento_id)).reduce((s, i) => s + D.gramas(D.alimento(i.alimento_id), i.medida_id, +i.quantidade), 0);
const confere = (itens, rot) => { const o = gr(itens, 'ovo_cozido', 'ovo_frito') / 50; assert.ok(o <= 4, rot + ': ' + o + ' ovos'); assert.ok(gr(itens, 'tofu') <= 400, rot + ': ' + gr(itens, 'tofu') + ' g de tofu'); assert.ok(gr(itens, 'clara') / 33 <= 8, rot + ': claras'); assert.deepEqual(D.excessos(itens), [], rot); };
const it = (tipo, id, q) => ({tipo_refeicao_id: tipo, alimento_id: id, medida_id: D.alimento(id).m[0][0], quantidade: q, ordem: 0});

test('os dois casos da auditoria: homem de 95 kg sem carne e sem leite, e mulher vegana de 68 kg', () => {
  for (const [kcal, proteina, ex] of [[2300, 190, CARNES.concat('#leite', PO)], [1700, 122, CARNES.concat('#leite', '#ovo', PO)]]) for (const refeicoes of [3, 4, 5, 6]) for (let variacao = 0; variacao < 4; variacao++) confere(D.gerar({kcal, proteina, refeicoes, excluidos: ex, variacao}).itens, [kcal, refeicoes, variacao].join('/'));
});
test('vale para qualquer restrição, igual todo dia ou na semana, com e sem gastar pouco', () => {
  for (const ex of [[], CARNES, CARNES.concat('#leite'), CARNES.concat('#ovo', '#leite'), ['#leite', '#gluten'], ['#peixe', '#ovo'], ['#vermelha', '#porco', '#frango', '#ovo', '#leite']]) for (const gastar of [false, true]) for (const [kcal, proteina] of [[1500, 110], [2600, 190], [3600, 220]]) {
    const o = {kcal, proteina, refeicoes: 5, excluidos: ex.concat(PO), variacao: 1, gastar}, rot = JSON.stringify([ex, gastar, kcal]); confere(D.gerar(o).itens, rot); D.gerarSemana(o).dias.forEach(d => confere(d.itens, rot + ' dia ' + d.dia)); }
});
test('ajustar as porções não passa do limite, e não mexe à força no que a pessoa já pôs acima dele', () => {
  const pl = [it('cafe', 'ovo_cozido', 2), it('almoco', 'arroz_branco', 5), it('almoco', 'ovo_cozido', 1), it('jantar', 'ovo_cozido', 1), it('jantar', 'arroz_branco', 5)], r = D.ajustar(pl, {kcal: 1500, proteina: 120}); confere(r.itens, 'ajuste');
  const muito = [it('cafe', 'ovo_cozido', 4), it('almoco', 'ovo_cozido', 4), it('almoco', 'arroz_branco', 6)], x = D.ajustar(muito, {kcal: 1400, proteina: 110}); assert.ok(gr(x.itens, 'ovo_cozido') / 50 <= 8);
});
test('trocar e fechar a proteína respeitam o que já está no dia', () => {
  const dia = [it('cafe', 'ovo_frito', 3), it('almoco', 'frango_peito', 1.5)], eq = D.equivalentes(dia[1], {excluidos: [], presentes: ['frango_peito'], dia}), ovo = eq.find(e => e.alimento_id === 'ovo_cozido');
  assert.ok(!ovo || ovo.quantidade <= 1, JSON.stringify(ovo)); const cheio = [it('cafe', 'ovo_frito', 4)]; assert.ok(!D.fecharProteina(40, [], cheio).some(f => f.alimento_id === 'ovo_cozido')); assert.ok(D.fecharProteina(40, [], []).some(f => f.alimento_id === 'ovo_cozido'));
});
test('quando o limite impede a meta, o app diz qual limite, a quanto chegou e o que fazer', () => {
  const r = D.gerar({kcal: 2000, proteina: 200, refeicoes: 4, excluidos: CARNES.concat('#ovo', '#leite', PO), variacao: 0}); assert.equal(r.ok, false); const t = r.avisos[0];
  assert.match(t, /soja/); assert.match(t, new RegExp(Math.round(r.total.p) + ' g de proteína')); assert.match(t, /200 g/); assert.match(t, /proteína em pó/); assert.equal(D.motivo(r.itens, {kcal: 2000, proteina: 200}, CARNES.concat('#ovo', '#leite', PO)), t, 'a tela mostra a mesma frase depois');
  assert.equal(D.motivo(r.itens, {kcal: r.total.kcal, proteina: r.total.p}, []), '', 'na meta, nada a dizer');
});
test('cardápio de antes do limite, ou mudado à mão, é apontado em comida', () => {
  const x = D.excessos([it('cafe', 'ovo_frito', 4), it('almoco', 'ovo_cozido', 4), it('jantar', 'arroz_branco', 5)]); assert.equal(x.length, 1); assert.match(x[0].texto, /8 ovos/); assert.match(x[0].texto, /4/);
});

// Uma troca com o dia quase cheio: a primeira opção é a que mais se parece com o que sai, não a que sobrou espremida.
const PESSOAS = [['tudo', []], ['vegetariano', CARNES], ['vegano', CARNES.concat('#ovo', '#leite')], ['sem leite', ['#leite']], ['só peixe', ['#vermelha', '#porco', '#frango', '#ovo', '#leite']]];
function cadaTroca(f) { for (const [nome, base] of PESSOAS) for (const gastar of [false, true]) for (const [kcal, proteina] of [[2200, 150], [2400, 170], [3000, 200]]) for (let variacao = 0; variacao < 3; variacao++) { const ex = base.concat(PO), dia = D.gerar({kcal, proteina, refeicoes: 4, excluidos: ex, variacao, gastar}).itens;
  dia.forEach(x => f(x, {excluidos: ex.concat(x.alimento_id), gastar, dia, presentes: dia.filter(y => y.tipo_refeicao_id === x.tipo_refeicao_id).map(y => y.alimento_id)}, [nome, gastar, kcal, variacao, x.tipo_refeicao_id, x.alimento_id].join(' '))); } }
const forca = (x, e) => { const p = D.papelDe(x.tipo_refeicao_id, x.alimento_id), c = p ? D.PAPEL[p].chave : 'kcal', v = i => { const a = D.alimento(i.alimento_id); return D.macros(a, D.gramas(a, i.medida_id, +i.quantidade))[c]; }; return v(x) ? v(e) / v(x) : 1; };
test('a primeira troca é parecida com o que sai, quando existe uma parecida', () => {
  let n = 0; cadaTroca((x, o, rot) => { const a = D.alimento(x.alimento_id), eq = D.equivalentes(x, o); if (!eq.length || a.livre) return; n++; const fs = eq.filter(e => !D.alimento(e.alimento_id).livre).map(e => forca(x, e)); if (!fs.length) return; assert.ok(fs[0] >= 0.6 || fs[0] >= Math.max(...fs) - 1e-9, rot + ': ' + fs.map(y => y.toFixed(2)).join(' ')); }); assert.ok(n > 500);
});
test('o que a pessoa não come sempre dá lugar a outro alimento, mesmo com o limite do dia cheio', () => {
  let cheio = 0; cadaTroca((x, o, rot) => { const livre = D.equivalentes(x, Object.assign({}, o, {dia: null})); if (!D.equivalentes(x, o).length && livre.length) cheio++; assert.equal(!!D.troca(x, o), !!livre.length, rot); }); assert.ok(cheio > 0, 'o caso acontece');
});
test('fechar a proteína não oferece um resto que não resolve', () => {
  const dia = [it('cafe', 'ovo_frito', 3)], xs = D.fecharProteina(40, [], dia); assert.ok(xs.length); assert.ok(!xs.some(f => f.alimento_id === 'ovo_cozido'), JSON.stringify(xs[0])); assert.ok(xs[0].proteina >= 20, JSON.stringify(xs[0])); xs.forEach((f, i) => assert.ok(!i || xs[i - 1].proteina >= 20 || f.proteina <= xs[i - 1].proteina, 'o que cobre pouco fica no fim'));
});
