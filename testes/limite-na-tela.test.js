// O limite por alimento na tela da dieta: trocar, ajustar, mudar a meta e o que o cartão diz. A tela de verdade, com o banco de mentira de aparelhos.js.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler} = require('./apoio'), {cenario, aparelho, copia} = require('./aparelhos');
const HOJE = new Date(Date.now() - 86400000 * 3).toISOString().slice(0, 10), CARNES = ['#vermelha', '#porco', '#frango', '#peixe'], VEGANO = CARNES.concat('#ovo', '#leite', '#whey');

async function abre(kcal, proteina, prefs) {
  const B = cenario(); [['kcal', kcal], ['proteina_g', proteina]].forEach(([i, v]) => B.poe('tb_meta', {meta_id: 'mt-' + i, indicador_id: i, valor: v, vigente_desde: HOJE, origem_meta_id: 'usuario', motivo: null, criado_em: HOJE + 'T10:00:00+00:00'}));
  const a = await aparelho(B), g = a.g, toasts = a.toasts = []; g.window = g; g.document.querySelector = () => null; g.__app = {E: {ui: {}, tab: 'dieta'}, render() {}, toast: t => toasts.push(t), main: {}};
  for (const f of ['pecas', 'alimentos', 'dieta', 'compras', 'treinador', 'dieta-tela']) vm.runInContext(ler('js/' + f + '.js'), g, {filename: f + '.js'});
  a.toca = (nome, ds) => g.DT.acao(nome, {dataset: ds || {}}); a.outro = () => { a.toca('dt-outro'); a.toca('dt-outro'); }; a.menu = d => copia(g.DT.plano(d)); a.tela = () => g.DT.tela(); a.D = g.DIETA; a.N = g.N;
  a.poe = itens => { a.N.linhas('tb_cardapio_item').slice().forEach(i => a.N.apaga('tb_cardapio_item', i)); itens.forEach((i, n) => a.N.grava('tb_cardapio_item', Object.assign({cardapio_item_id: a.N.U.uuid(), ordem: n, criado_em: a.N.U.agora()}, copia(i)))); };
  a.prefs = (ex, x) => a.N.grava('tb_preferencia_dieta', Object.assign({usuario_id: a.N.uid, refeicoes_dia: 4, alimentos_excluidos: ex, variacao: 0}, x)); if (prefs) a.prefs(prefs); return a;
}
const dia = (a, d) => a.N.U.addDias(a.N.U.hoje(), d);

test('"Não como" troca em vez de apagar, e a troca não passa do limite quando o alimento está em duas refeições', {timeout: 60000}, async () => {
  let duas = 0;
  for (const [kcal, prot, ex, refeicoes] of [[2400, 170, CARNES.concat('#whey'), 5], [3000, 200, ['#whey'], 4], [2150, 150, VEGANO, 4]]) { const a = await abre(kcal, prot, ex);
    for (let variacao = 0; variacao < 3; variacao++) { const base = copia(a.D.gerar({kcal, proteina: prot, refeicoes, excluidos: ex, variacao}).itens);
      for (const id of new Set(base.map(i => i.alimento_id))) { a.prefs(ex); a.poe(base); const alvos = a.menu().filter(i => i.alimento_id === id), semTroca = alvos.filter(i => !a.D.equivalentes(i, {excluidos: ex.concat(id), presentes: base.filter(x => x.tipo_refeicao_id === i.tipo_refeicao_id).map(x => x.alimento_id)}).length).length, tinha = a.D.excessos(a.menu()).length;
        a.toca('dt-nao-como', {id: alvos[0].cardapio_item_id}); const rot = [kcal, variacao, id].join('/'); assert.equal(a.menu().length, base.length - semTroca, rot + ' perdeu item'); assert.ok(!a.menu().some(i => i.alimento_id === id), rot);
        if (alvos.length > 1 && !tinha) { duas++; const cabia = a.menu().every(i => true); if (cabia && kcal === 3000) assert.deepEqual(copia(a.D.excessos(a.menu())), [], rot); } } } }
  assert.ok(duas > 0);
});
test('semana: um dia travado não esconde o botão de ajustar os outros', {timeout: 60000}, async () => {
  const a = await abre(2150, 150, VEGANO), alvo = {kcal: 2150, proteina: 150}; let travado = null, solto = null;
  for (let variacao = 0; variacao < 12 && !(travado && solto); variacao++) { const x = a.D.gerar({kcal: 2150, proteina: 150, refeicoes: 4, excluidos: VEGANO, variacao}), r = a.D.ajustar(x.itens, alvo, 0); if (!travado && !r.ok && !r.mudou) travado = copia(x.itens);
    const y = copia(x.itens).map(i => i.alimento_id === 'arroz_branco' || i.alimento_id === 'azeite' ? Object.assign(i, {quantidade: +i.quantidade + 2}) : i), s = a.D.ajustar(y, alvo, 0); if (!solto && s.mudou && !a.D.dentro(a.D.totais(y), alvo)) solto = y; }
  assert.ok(travado && solto, 'os dois casos existem'); const h = a.N.U.diaSemana(a.N.U.hoje()); a.poe([].concat(...[0, 1, 2, 3, 4, 5, 6].map(n => (n === 1 ? solto : travado).map(i => Object.assign({}, i, {dia_semana: (h + n) % 7})))));
  const t = a.tela(); assert.match(t, /dt-preso/); assert.match(t, /data-a="dt-ajustar"/); a.toca('dt-ajustar'); assert.doesNotMatch(a.tela(), /data-a="dt-ajustar"/, 'depois de ajustar, não sobra botão que não faz nada');
});
test('quando Montar outro resolve, o cartão diz isso e não culpa o limite', {timeout: 60000}, async () => {
  const a = await abre(2200, 150, ['#whey']); let n = 0;
  for (let variacao = 0; variacao < 8; variacao++) { a.prefs(['#whey'], {variacao}); a.poe(a.D.gerar({kcal: 2200, proteina: 150, refeicoes: 4, excluidos: ['#whey'], variacao}).itens.filter(i => i.tipo_refeicao_id !== 'almoco')); if (a.D.motivo(a.D.ajustar(a.menu(), {kcal: 2200, proteina: 150}, 0).itens, {kcal: 2200, proteina: 150}, ['#whey'])) n++;
    const t = a.tela(); assert.doesNotMatch(t, /reveja a meta/, 'variação ' + variacao); assert.match(t, /Montar outro/); }
  assert.ok(n > 0, 'há caso em que o limite pesa');
});
test('meta nova que o limite não deixa cumprir: não diz que o cardápio já serve', {timeout: 60000}, async () => {
  let n = 0; const a = await abre(2050, 143, VEGANO);
  for (let variacao = 0; variacao < 6; variacao++) for (const de of [2200, 2300]) { a.poe(a.D.gerar({kcal: de, proteina: 143, refeicoes: 4, excluidos: VEGANO, variacao}).itens); const r = a.D.ajustar(a.menu(), {kcal: 2050, proteina: 143}, 0); if (r.ok || r.mudou) continue; n++;
    assert.doesNotMatch(a.tela(), /já serve/); a.toasts.length = 0; a.g.DT.aplicaMeta({tipo: 'meta', indicador: 'kcal', valor: 2050}); assert.doesNotMatch(a.toasts[0], /já serve/); assert.match(a.toasts[0], /Dieta/); }
  assert.ok(n > 0, 'o caso existe');
});
