// Dieta em dois aparelhos e em duas abas (auditoria, rodada 14: 14D1, 14D2 e 14D3). Cada aparelho roda o núcleo e a tela da dieta de verdade; o banco é o de mentira de aparelhos.js.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler} = require('./apoio'), {cenario, aparelho, copia} = require('./aparelhos');
const HOJE = new Date(Date.now() - 86400000 * 3).toISOString().slice(0, 10);

async function comDieta(B, o) {
  const a = await aparelho(B, o), g = a.g, toasts = a.toasts = [];
  g.document.querySelector = () => null; g.__app = {E: {ui: {}}, render() {}, toast: t => toasts.push(t), main: {}};
  for (const f of ['alimentos', 'dieta', 'compras', 'treinador', 'dieta-tela']) vm.runInContext(ler('js/' + f + '.js'), g, {filename: f + '.js'});
  a.toca = (nome, ds) => g.DT.acao(nome, {dataset: ds || {}}); a.outro = () => { a.toca('dt-outro'); a.toca('dt-outro'); }; a.varia = () => { a.toca('dt-variar'); a.toca('dt-variar'); };
  a.menu = d => copia(g.DT.plano(d)); a.kcal = d => g.DIETA.totais(a.menu(d)).kcal; a.comidas = () => copia(a.N.linhas('tb_refeicao'));
  return a;
}
function banco() {
  const B = cenario(); [['kcal', 2200], ['proteina_g', 150]].forEach(([i, v]) => B.poe('tb_meta', {meta_id: 'mt-' + i, indicador_id: i, valor: v, vigente_desde: HOJE, origem_meta_id: 'usuario', motivo: null, criado_em: HOJE + 'T10:00:00+00:00'})); return B;
}
// semana: true põe um cardápio para cada dia
async function dois(semana) {
  const B = banco(), a = await comDieta(B); if (semana) a.varia(); else a.outro(); await a.calmo(); const b = await comDieta(B);
  assert.ok(a.menu().length > 8, 'há cardápio'); assert.deepEqual(b.menu().map(i => i.cardapio_item_id).sort(), a.menu().map(i => i.cardapio_item_id).sort()); return {B, a, b};
}
const junta = async (...xs) => { for (const x of xs) x.rede.fora = false; for (let i = 0; i < 3; i++) for (const x of xs) await x.calmo(); };
const ids = x => x.menu().map(i => i.cardapio_item_id).sort();
const certo = (a, b, rot) => { assert.deepEqual(ids(a), ids(b), rot + ': os dois mostram o mesmo'); for (let n = 0; n < 7; n++) { const d = a.g.N.U.addDias(a.g.N.U.hoje(), n), k = a.kcal(d); assert.ok(Math.abs(k - 2200) <= 2200 * 0.08, rot + ', dia ' + n + ': ' + k + ' kcal'); } };

for (const semana of [false, true]) {
  const nome = semana ? 'cardápio da semana' : 'cardápio igual todo dia';
  test(nome + ': "Montar outro" nos dois sem internet deixa um só, o mais novo', {timeout: 30000}, async () => {
    const {a, b} = await dois(semana); a.rede.fora = b.rede.fora = true; a.outro(); await new Promise(r => setTimeout(r, 5)); b.outro(); const novo = ids(b);
    await junta(a, b); certo(a, b, nome); assert.deepEqual(ids(a), novo, 'vale o último montado'); });
  test(nome + ': o segundo parado aberto, com internet, também não soma', {timeout: 30000}, async () => {
    const {a, b} = await dois(semana); a.outro(); await a.calmo(); b.outro(); await junta(b, a); certo(a, b, nome); });
  test(nome + ': ajustar porções no cardápio que o outro aparelho já trocou não ressuscita os itens velhos', {timeout: 30000}, async () => {
    const {a, b} = await dois(semana); a.rede.fora = b.rede.fora = true; a.outro(); const novo = ids(a); b.menu().forEach(i => b.toca('dt-pmais', {id: i.cardapio_item_id})); await junta(a, b); await junta(b, a); assert.deepEqual(ids(a), novo); assert.deepEqual(ids(b), novo); });
}
test('um muda para a semana e o outro monta igual todo dia: vale um dos dois, nunca a mistura', {timeout: 30000}, async () => {
  const {a, b} = await dois(false); a.rede.fora = b.rede.fora = true; a.varia(); await new Promise(r => setTimeout(r, 5)); b.outro(); await junta(a, b); certo(a, b, 'mistura'); assert.ok(a.menu().every(i => i.dia_semana == null)); });
test('o alimento posto à mão entra no cardápio em uso, e tirar tudo dele não traz de volta o que perdeu', {timeout: 30000}, async () => {
  const {a, b} = await dois(false); a.rede.fora = b.rede.fora = true; a.outro(); await new Promise(r => setTimeout(r, 5)); b.outro(); await junta(a, b); const n = a.menu().length;
  a.toca('dt-pick', {tipo: 'almoco', plano: '1'}); a.toca('dt-add', {al: 'abacate'}); assert.equal(a.menu().length, n + 1); await junta(a, b); assert.ok(b.menu().some(i => i.alimento_id === 'abacate'));
  a.menu().forEach(i => a.toca('dt-prm', {id: i.cardapio_item_id})); assert.equal(a.menu().length, 0); await junta(a, b); assert.equal(b.menu().length, 0); });
test('cardápio de antes desta versão continua valendo, e aceita alimento novo', {timeout: 30000}, async () => {
  const B = banco(); B.poe('tb_cardapio_item', {cardapio_item_id: '0f0f0f0f-1111-4222-8333-444444444444', tipo_refeicao_id: 'almoco', alimento_id: 'arroz_branco', medida_id: 'colher_sopa', quantidade: 5, ordem: 1, criado_em: HOJE + 'T10:00:00+00:00'});
  const a = await comDieta(B); assert.equal(a.menu().length, 1); a.toca('dt-pick', {tipo: 'almoco', plano: '1'}); a.toca('dt-add', {al: 'abacate'}); assert.equal(a.menu().length, 2); a.outro(); assert.ok(a.menu().length > 8); assert.ok(!a.menu().some(i => i.cardapio_item_id[0] === '0' && i.cardapio_item_id.startsWith('0f0f'))); });

test('cardápio feito à mão, depois de tirar tudo, vale mais que o que o outro aparelho montou antes', {timeout: 30000}, async () => {
  const {a, b} = await dois(false); a.rede.fora = b.rede.fora = true; b.outro(); await new Promise(r => setTimeout(r, 5)); a.menu().forEach(i => a.toca('dt-prm', {id: i.cardapio_item_id})); a.toca('dt-pick', {tipo: 'almoco', plano: '1'}); a.toca('dt-add', {al: 'abacate'}); a.toca('dt-add', {al: 'arroz_branco'});
  await junta(b, a); for (const x of [a, b]) assert.deepEqual(x.menu().map(i => i.alimento_id).sort(), ['abacate', 'arroz_branco']); });
test('alimento posto à mão por um aparelho que ainda não atualizou aparece e não é apagado; um cardápio inteiro dele não soma', {timeout: 30000}, async () => {
  const {B, a, b} = await dois(false), n = a.menu().length, velho = (id, ms, tipo, al) => ({cardapio_item_id: id + '-1111-4222-8333-444444444444', tipo_refeicao_id: tipo, alimento_id: al, medida_id: a.g.DIETA.alimento(al).m[0][0], quantidade: 2, ordem: 9, criado_em: new Date(Date.now() + ms).toISOString()});
  a.N.grava('tb_cardapio_item', velho('0f0f0f0f', 60000, 'almoco', 'abacate')); assert.equal(a.menu().length, n + 1); a.toca('dt-prm', {id: a.menu().find(i => i.tipo_refeicao_id === 'jantar').cardapio_item_id}); assert.ok(a.menu().some(i => i.alimento_id === 'abacate')); assert.equal(a.menu().length, n);
  a.N.grava('tb_cardapio_item', velho('0a0a0a0a', -86400000, 'almoco', 'mamao')); assert.equal(a.menu().length, n, 'de antes da montagem não volta');
  ['arroz_branco', 'feijao_carioca', 'frango_peito', 'ovo_cozido'].forEach((al, i) => a.N.grava('tb_cardapio_item', velho('0b0b0b0' + i, 120000 + i, 'jantar', al))); assert.equal(a.menu().length, n, 'gravados juntos: é um cardápio inteiro'); });

test('a mesma refeição marcada nos dois aparelhos conta uma vez, sem internet e com o segundo parado', {timeout: 30000}, async () => {
  for (const fora of [true, false]) { const {a, b} = await dois(false), n = a.menu().filter(i => i.tipo_refeicao_id === 'almoco').length; if (fora) a.rede.fora = b.rede.fora = true;
    a.toca('dt-comi', {tipo: 'almoco'}); if (!fora) await a.calmo(); b.toca('dt-comi', {tipo: 'almoco'}); await junta(a, b); assert.equal(a.comidas().length, n); assert.equal(b.comidas().length, n); } });
test('desfazer e marcar de novo registra outra vez, e outra refeição não se mistura', {timeout: 30000}, async () => {
  const {a, b} = await dois(false), n = t => a.menu().filter(i => i.tipo_refeicao_id === t).length; a.toca('dt-comi', {tipo: 'almoco'}); await a.calmo(); a.toca('dt-desfazer', {tipo: 'almoco'}); a.toca('dt-desfazer', {tipo: 'almoco'}); assert.equal(a.comidas().length, 0);
  a.toca('dt-comi', {tipo: 'almoco'}); await junta(a, b); assert.equal(b.comidas().length, n('almoco')); a.toca('dt-comi', {tipo: 'jantar'}); await junta(a, b); assert.equal(b.comidas().length, n('almoco') + n('jantar')); });

test('lista de compras em duas abas: a marca de uma não apaga a da outra', {timeout: 30000}, async () => {
  const B = banco(), a = await comDieta(B); a.outro(); await a.calmo(); const c = await comDieta(B, {guardado: a.guardado}), chave = 'ps2:compras:' + a.N.uid;
  const lista = a.g.COMPRAS.lista(a.g.DT.plano(), 7), it = [].concat(...lista.map(s => s.itens)).slice(0, 3).map(i => i.id), tem = () => Object.keys(JSON.parse(a.guardado[chave]).tem).sort();
  a.toca('dt-lc-abre', {modo: 'lista'}); c.toca('dt-lc-abre', {modo: 'lista'}); a.toca('dt-lc-marca', {id: it[0]}); c.toca('dt-lc-marca', {id: it[1]}); a.toca('dt-lc-marca', {id: it[2]}); assert.deepEqual(tem(), it.slice().sort()); });
