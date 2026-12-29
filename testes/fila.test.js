// Fila de envio: nada que a pessoa registrou se perde quando o banco recusa, cai ou ainda não conhece a tabela.
// O banco daqui é de mentira, mas segue as regras do real: pedido inteiro ou nada, chaves únicas conferidas no fim do pedido, vínculos e exclusão em cascata.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {carregar} = require('./apoio');

const adiados = []; let avanco = 0;
const relogio = Date.now.bind(Date), giro = globalThis.setImmediate;
globalThis.setTimeout = (f, ms) => { adiados.push(ms); return 0; };      // o teste chama enviar() na hora que quer
globalThis.clearTimeout = () => {};
Date.now = () => relogio() + avanco;
globalThis.addEventListener = () => {};
console.warn = () => {};
const g = carregar(), {N} = g, U = N.U, UID = '00000000-0000-4000-8000-000000000001';

let B, falha, pedidos, semTabela;
const UNICAS = {tb_medicao: ['indicador_id', 'data_medicao'], tb_exercicio: ['nome'], tb_treino_exercicio: ['treino_id', 'ordem'], tb_serie: ['sessao_exercicio_id', 'ordem']};
const FILHAS = {tb_sessao: [['tb_sessao_exercicio', 'sessao_id']], tb_sessao_exercicio: [['tb_serie', 'sessao_exercicio_id']], tb_importacao: [['tb_sessao', 'importacao_id'], ['tb_medicao', 'importacao_id']], tb_exercicio: [['tb_exercicio_musculo', 'exercicio_id']]};
const MAES = {tb_sessao_exercicio: [['tb_sessao', 'sessao_id'], ['tb_exercicio', 'exercicio_id']], tb_serie: [['tb_sessao_exercicio', 'sessao_exercicio_id']], tb_exercicio_musculo: [['tb_exercicio', 'exercicio_id']]};
const pk = t => N.TAB[t] || [Object.keys(g.SEMENTE.DOMINIOS[t][0])[0]], ch = (t, r) => pk(t).map(c => r[c]).join('|'), tab = t => B[t] || (B[t] = {});
const erro = (code, message) => ({data: null, error: {code, message: message || code, details: null}});
function insere(t, rs, soNovas) {
  pedidos.push([t, rs.length]); if (soNovas) rs = rs.filter(r => !tab(t)[ch(t, r)]);
  if (semTabela.has(t)) return erro('PGRST205', 'sem tabela');
  const f = falha && falha(t, rs); if (f) return f;
  const novo = Object.assign({}, tab(t));
  for (const r of rs) {
    if (t === 'tb_serie' && r.repeticoes > 1000) return erro('23514', 'repetições demais');
    for (const [m, c] of MAES[t] || []) if (!tab(m)[r[c]]) return erro('23503', 'falta ' + m);
    novo[ch(t, r)] = Object.assign({}, novo[ch(t, r)], r);
  }
  if (UNICAS[t]) { const v = Object.values(novo).map(r => UNICAS[t].map(c => r[c]).join('|')); if (new Set(v).size < v.length) return erro('23505', 'repetido em ' + t); }
  B[t] = novo; return {data: soNovas ? rs : null, error: null};
}
function muda(t, onde, valores) { const k = Object.keys(tab(t)).find(x => onde.every(([c, v]) => (tab(t)[x][c] == null ? null : tab(t)[x][c]) === v)); if (!k) { pedidos.push([t, 0]); return {data: [], error: null}; } const r = insere(t, [Object.assign({}, tab(t)[k], valores)]); return r.error ? r : {data: [tab(t)[k]], error: null}; }
function remove(t, onde) {
  pedidos.push([t, 'apaga']); const f = falha && falha(t, null); if (f) return f;
  (function some(t2, cond) { Object.entries(tab(t2)).forEach(([k, r]) => { if (!Object.keys(cond).every(c => (r[c] == null ? null : r[c]) === cond[c])) return; delete B[t2][k]; (FILHAS[t2] || []).forEach(([f2, c]) => some(f2, {[c]: r[c]})); }); })(t, onde);
  return {data: null, error: null};
}
const cliente = {
  auth: {getSession: async () => ({data: {session: {access_token: 'x', user: {id: UID, email: 'a@exemplo.invalid'}}}}), onAuthStateChange: () => {}},
  from: t => ({
    upsert: (rs, op) => { assert.equal(op.defaultToNull, false); assert.equal(op.onConflict, pk(t).join(',')); if (op.ignoreDuplicates) return {select: async () => insere(t, JSON.parse(JSON.stringify(rs)), true)}; return insere(t, JSON.parse(JSON.stringify(rs))); },
    update: valores => { const onde = [], q = {match: m => { onde.push(...Object.entries(m)); return q; }, eq: (c, v) => { onde.push([c, v]); return q; }, is: (c, v) => { onde.push([c, v]); return q; }, select: () => q, then: (ok, no) => Promise.resolve(muda(t, onde, JSON.parse(JSON.stringify(valores)))).then(ok, no)}; return q; },
    delete: () => ({match: m => { const q = {is: (c, v) => { m = Object.assign({}, m, {[c]: v}); return q; }, select: () => q, then: (ok, no) => Promise.resolve(remove(t, m)).then(ok, no)}; return q; }}),
    select: () => { let f1 = null; const q = {order: () => q, in: (c, vs) => { f1 = [c, vs]; return q; }, range: async (a, b) => { if (f1) { pedidos.push([t, 'le']); const f = falha && falha(t, null); if (f) return f; } if (semTabela.has(t)) return erro('PGRST205'); return {data: JSON.parse(JSON.stringify(Object.values(tab(t)).filter(r => !f1 || f1[1].includes(r[f1[0]])).slice(a, b + 1))), error: null}; }}; return q; }
  })
};
globalThis.supabase = {createClient: () => cliente};
const espera = async () => { for (let i = 0; i < 60; i++) await new Promise(ok => giro(ok)); };
const zera = async () => {
  N._teste.zera(); ['c', 'p', 'v'].forEach(x => localStorage.removeItem('ps2:' + x + ':' + UID)); B = {}; falha = null; pedidos = []; semTabela = new Set(); avanco = 0; adiados.length = 0;
  await N.iniciar({url: 'https://x.exemplo.invalid', chave: 'k'}); await N.baixar(); pedidos.length = 0;
};
function treino(series) {
  const ex = U.uuid(), s = U.uuid(), se = U.uuid();
  N.grava('tb_exercicio', {exercicio_id: ex, nome: 'Ex ' + ex.slice(0, 6), tipo_equipamento_id: 'halter'});
  N.grava('tb_sessao', {sessao_id: s, treino_id: null, data_sessao: '2026-12-28'});
  N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: s, exercicio_id: ex, ordem: 1});
  const ids = series.map((reps, i) => { const id = U.uuid(); N.grava('tb_serie', {serie_id: id, sessao_exercicio_id: se, ordem: i + 1, tipo_serie_id: 'trabalho', carga_kg: 20, repeticoes: reps}); return id; });
  return {ex, s, se, ids};
}

test('linha recusada fica guardada, as boas entram e a recusada sobrevive a nova descida', async () => {
  await zera();
  const x = treino([10, 5000, 8]);
  await N.enviar();
  assert.deepEqual(Object.keys(B.tb_serie).sort(), [x.ids[0], x.ids[2]].sort());
  assert.equal(N.pendentes(), 1); assert.equal(N.estado.rejeitados, 1);
  const r = N.recusados()[0]; assert.equal(r.tabela, 'tb_serie'); assert.equal(r.chave, x.ids[1]); assert.ok(r.erro && r.desde);
  for (let i = 0; i < 6; i++) { await N.baixar(); await N.enviar(); }
  assert.equal(N.por('tb_serie', x.ids[1]).repeticoes, 5000, 'seis recusas depois, continua no aparelho'); assert.equal(N.pendentes(), 1);
  N.grava('tb_serie', {serie_id: x.ids[1], repeticoes: 9}); await N.enviar();
  assert.equal(B.tb_serie[x.ids[1]].repeticoes, 9, 'corrigida, entra'); assert.equal(N.pendentes(), 0); assert.equal(N.estado.rejeitados, 0);
});

test('recusada espera cada vez mais e não é reenviada antes da hora', async () => {
  await zera();
  treino([5000]); await N.enviar();
  assert.ok(adiados.at(-1) >= 59000 && adiados.at(-1) <= 61000, 'primeira espera de 1 minuto');
  pedidos.length = 0; await N.enviar(); assert.equal(pedidos.length, 0);
  avanco += 61000; await N.enviar(); assert.equal(pedidos.length, 1);
  assert.ok(adiados.at(-1) > 200000, 'a segunda espera é maior');
});

test('recusa por vínculo que faltava entra sozinha quando o vínculo chega', async () => {
  await zera();
  let trava = true; falha = t => trava && t === 'tb_sessao' ? erro('23514', 'regra antiga do banco') : null;
  const x = treino([10]); await N.enviar();
  assert.equal(N.pendentes(), 3); assert.ok(!B.tb_serie || !Object.keys(B.tb_serie).length);
  trava = false; avanco += 61000; await N.enviar(); await N.enviar();
  assert.ok(B.tb_serie[x.ids[0]]); assert.equal(N.pendentes(), 0);
});

test('banco fora do ar ou login vencido não contam como recusa', async () => {
  for (const c of ['57014', 'PGRST301', '40P01', '53300']) {
    await zera(); let fora = true; falha = () => fora ? erro(c) : null;
    treino([10]); await N.enviar();
    assert.equal(N.estado.rejeitados, 0, c); assert.equal(N.pendentes(), 4, c); assert.equal(N.estado.sinc, 'offline');
    fora = false; await N.enviar(); assert.equal(N.pendentes(), 0, c);
  }
});

test('apagar com o banco fora do ar continua na fila', async () => {
  await zera();
  const x = treino([10]); await N.enviar();
  falha = () => erro('57014'); N.apaga('tb_serie', N.por('tb_serie', x.ids[0])); await N.enviar();
  assert.equal(N.pendentes(), 1); falha = null; await N.enviar();
  assert.equal(N.pendentes(), 0); assert.ok(!B.tb_serie[x.ids[0]]);
});

test('tabela que o banco ainda não tem espera calada e entra depois da migração', async () => {
  await zera(); semTabela.add('tb_ciclo');
  N.grava('tb_ciclo', {ciclo_id: 'c1', data_inicio: '2026-12-28'}); await N.enviar(); await N.baixar(); await N.enviar();
  assert.equal(N.pendentes(), 1); assert.equal(N.estado.rejeitados, 0); assert.equal(N.tem('tb_ciclo'), false); assert.ok(N.por('tb_ciclo', 'c1'));
  semTabela.clear(); avanco += 61 * 60000; await N.baixar(); await N.enviar();
  assert.equal(N.pendentes(), 0); assert.ok(B.tb_ciclo.c1); assert.equal(N.tem('tb_ciclo'), true);
});

test('troca de ordem vai no mesmo pedido, mesmo com uma linha ruim em outro treino', async () => {
  await zera();
  const a = treino([10, 8]); await N.enviar(); const b = treino([5000]);
  N.grava('tb_serie', {serie_id: a.ids[0], ordem: 2}); N.grava('tb_serie', {serie_id: a.ids[1], ordem: 1}); await N.enviar();
  assert.equal(B.tb_serie[a.ids[0]].ordem, 2); assert.equal(B.tb_serie[a.ids[1]].ordem, 1);
  assert.deepEqual(N.recusados().map(r => r.chave), b.ids);
});

test('dois aparelhos criaram o mesmo exercício: assume o do banco e leva os filhos junto', async () => {
  await zera();
  const x = treino([10]), nome = N.por('tb_exercicio', x.ex).nome;
  N.grava('tb_exercicio_musculo', {exercicio_id: x.ex, grupo_muscular_id: 'peito', fator_volume: 1});
  B.tb_exercicio = {outro: {exercicio_id: 'outro', nome, tipo_equipamento_id: 'halter', usuario_id: UID}};
  await N.enviar(); await espera(); await N.enviar(); await espera(); await N.enviar();
  assert.equal(N.pendentes(), 0); assert.deepEqual(Object.keys(B.tb_exercicio), ['outro']);
  assert.equal(B.tb_sessao_exercicio[x.se].exercicio_id, 'outro'); assert.ok(B.tb_exercicio_musculo['outro|peito']); assert.ok(B.tb_serie[x.ids[0]]);
  assert.equal(N.por('tb_exercicio', x.ex), null);
});

test('linha na fila mantém a coluna que só o banco conhece', async () => {
  await zera();
  B.tb_medicao = {m1: {medicao_id: 'm1', indicador_id: 'peso_kg', data_medicao: '2026-12-01', valor: 80, coluna_nova: 'x', usuario_id: UID}};
  N.grava('tb_medicao', {medicao_id: 'm1', indicador_id: 'peso_kg', data_medicao: '2026-12-01', valor: 80}); N.grava('tb_medicao', {medicao_id: 'm1', valor: 81}); await N.baixar();
  assert.equal(N.por('tb_medicao', 'm1').valor, 81); assert.equal(N.por('tb_medicao', 'm1').coluna_nova, 'x');
});

test('importação grande: um aviso só, blocos de 500 e desfazer com um pedido', async () => {
  await zera();
  let avisos = 0; N.ouvir(t => { if (t === 'escrita') avisos++; });
  const imp = U.uuidDe('imp'), ms = Array.from({length: 1201}, (_, i) => ({medicao_id: U.uuidDe('m' + i), importacao_id: imp, indicador_id: 'peso_kg', data_medicao: U.addDias('2020-01-01', i), valor: 80}));
  assert.equal(N.gravaLote([['tb_importacao', [{importacao_id: imp, origem: 'hevy'}]], ['tb_medicao', ms]]), true);
  assert.equal(avisos, 1); await N.enviar();
  assert.deepEqual(pedidos, [['tb_importacao', 1], ['tb_medicao', 500], ['tb_medicao', 500], ['tb_medicao', 201]]); assert.equal(N.pendentes(), 0);
  pedidos.length = 0; assert.equal(N.apagaArvore('tb_importacao', N.por('tb_importacao', imp)), 1202); await N.enviar();
  assert.deepEqual(pedidos, [['tb_importacao', 'apaga']]); assert.equal(Object.keys(B.tb_medicao).length, 0); assert.equal(N.linhas('tb_medicao').length, 0);
});

test('importação que não cabe no aparelho não deixa nada para trás', async () => {
  await zera();
  N.grava('tb_medicao', {medicao_id: 'm1', indicador_id: 'peso_kg', data_medicao: '2026-12-01', valor: 80});
  const poe = localStorage.setItem; localStorage.setItem = (k, v) => { if (v.length > 5000) throw new Error('cheio'); poe(k, v); };
  const r = N.gravaLote([['tb_importacao', [{importacao_id: 'i1', origem: 'strong'}]], ['tb_medicao', Array.from({length: 300}, (_, i) => ({medicao_id: i ? 'n' + i : 'm1', indicador_id: 'peso_kg', data_medicao: '2026-12-01', valor: 1}))]]);
  localStorage.setItem = poe;
  assert.equal(r, false); assert.equal(N.linhas('tb_medicao').length, 1); assert.equal(N.por('tb_medicao', 'm1').valor, 80); assert.equal(N.linhas('tb_importacao').length, 0); assert.equal(N.pendentes(), 1);
});

test('apagar a árvore: treino feito leva exercícios e séries; exercício em uso não sai', async () => {
  await zera();
  const x = treino([10, 9]);
  assert.equal(N.apagaArvore('tb_exercicio', N.por('tb_exercicio', x.ex)), false); assert.ok(N.por('tb_exercicio', x.ex));
  await N.enviar(); assert.equal(N.apagaArvore('tb_sessao', N.por('tb_sessao', x.s)), 4); await N.enviar();
  assert.equal(Object.keys(B.tb_serie).length, 0); assert.equal(N.linhas('tb_serie').length, 0); assert.equal(N.pendentes(), 0);
  assert.ok(N.apagaArvore('tb_exercicio', N.por('tb_exercicio', x.ex)));
});

test('uuidDe: igual para o mesmo texto, diferente entre textos, formato de uuid', () => {
  assert.equal(U.uuidDe('a'), U.uuidDe('a')); assert.notEqual(U.uuidDe('a'), U.uuidDe('b'));
  assert.match(U.uuidDe('a'), /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(new Set(Array.from({length: 20000}, (_, i) => U.uuidDe('serie ' + i))).size, 20000);
});

test('preferências: padrão do app por baixo do que a pessoa mudou', async () => {
  await zera();
  assert.equal(N.pref('tb_preferencia_treino').barra_kg, 20);
  N.grava('tb_preferencia_treino', {usuario_id: UID, barra_kg: 15, som: false, unidade: null});
  const p = N.pref('tb_preferencia_treino'); assert.equal(p.barra_kg, 15); assert.equal(p.som, false); assert.equal(p.unidade, 'kg'); assert.equal(p.vibracao, true);
});
