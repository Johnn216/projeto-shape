// Treinador: as regras que decidem a carga do dia e o ponto de partida da dieta.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova, sessao} = require('./apoio');

// primeiro exercício do treino Push: halteres, sobe de 2 em 2 kg, faixa de 6 a 10
function cenario() {
  const g = contaNova({}), {N, T} = g, treino = T.treinos()[0], te = T.prescricao(treino.treino_id)[0];
  return {g, N, T, te, inc: +N.por('tb_tipo_equipamento', N.por('tb_exercicio', te.exercicio_id).tipo_equipamento_id).incremento_kg};
}
const rep = (n, s) => Array.from({length: n}, () => s);

test('força estimada (Epley): 100 kg x 10 vale 133,3 kg', () => {
  const {T} = cenario();
  assert.equal(Math.round(T.e1rm({carga_kg: 100, repeticoes: 10}) * 10) / 10, 133.3);
  assert.equal(T.e1rm({carga_kg: 0, repeticoes: 10}), 0);
});

test('agenda: o treino do dia vem dos dias do plano', () => {
  const {T} = cenario();
  assert.equal(T.treinoDoDia('2026-12-28').nome, 'Push');     // segunda
  assert.equal(T.treinoDoDia('2026-12-29').nome, 'Pull');     // terça
  assert.equal(T.treinoDoDia('2026-12-30').nome, 'Pernas');   // quarta
  assert.equal(T.treinoDoDia('2027-01-03'), null);            // domingo
});

test('carga: primeira vez não sugere carga', () => {
  const {T, te} = cenario(), p = T.proxima(te, '2026-12-28');
  assert.equal(p.tipo, 'primeira');
  assert.equal(p.carga, null);
});

test('carga: fechou o topo da faixa em todas as séries, sobe um degrau', () => {
  const {g, T, te, inc} = cenario();
  sessao(g, '2026-12-21', te, rep(te.series_alvo, [20, te.repeticoes_max, 2]));
  const p = T.proxima(te, '2026-12-28');
  assert.equal(p.tipo, 'subir');
  assert.equal(p.carga, 20 + inc);
  assert.equal(p.aquecimento.length, 3, 'primeiro exercício composto ganha aquecimento');
});

test('carga: topo só vale com todas as séries do plano feitas', () => {
  const {g, T, te} = cenario();
  sessao(g, '2026-12-21', te, rep(te.series_alvo - 1, [20, te.repeticoes_max, 2]));
  assert.equal(T.proxima(te, '2026-12-28').tipo, 'manter');
});

test('carga: topo em uma série só não basta para subir', () => {
  const {g, T, te} = cenario(), series = rep(te.series_alvo, [20, te.repeticoes_max - 1, 2]); series[0] = [20, te.repeticoes_max, 2];
  sessao(g, '2026-12-21', te, series);
  const p = T.proxima(te, '2026-12-28');
  assert.equal(p.tipo, 'manter');
  assert.equal(p.carga, 20);
});

test('carga: dentro da faixa, mantém e pede mais repetições', () => {
  const {g, T, te} = cenario();
  sessao(g, '2026-12-21', te, rep(te.series_alvo, [20, te.repeticoes_min + 1, 2]));
  const p = T.proxima(te, '2026-12-28');
  assert.equal(p.tipo, 'manter');
  assert.equal(p.carga, 20);
});

test('carga: sobrou demais, sobe mesmo sem bater o topo', () => {
  const {g, T, te, inc} = cenario();
  sessao(g, '2026-12-21', te, rep(te.series_alvo, [20, te.repeticoes_min + 1, 4]));
  const p = T.proxima(te, '2026-12-28');
  assert.equal(p.tipo, 'subir');
  assert.equal(p.carga, 20 + inc);
});

test('carga: uma sessão abaixo da faixa mantém; duas seguidas reduzem 10%', () => {
  const {g, T, te} = cenario(), baixo = rep(te.series_alvo, [30, te.repeticoes_min - 1, 0]);
  sessao(g, '2026-12-14', te, baixo);
  assert.equal(T.proxima(te, '2026-12-21').tipo, 'manter');
  sessao(g, '2026-12-21', te, baixo);
  const p = T.proxima(te, '2026-12-28');
  assert.equal(p.tipo, 'reduzir');
  assert.equal(p.carga, 28);                                  // 30 x 0,9 = 27, no degrau de 2 kg mais próximo
});

test('carga: a sessão de hoje não entra na conta de hoje', () => {
  const {g, T, te} = cenario();
  sessao(g, '2026-12-28', te, rep(te.series_alvo, [20, te.repeticoes_max, 2]));
  assert.equal(T.proxima(te, '2026-12-28').tipo, 'primeira');
});

test('ponto de partida: fase e calorias saem do peso e da meta', () => {
  const {T} = cenario();
  const cut = T.pontoZero({peso_kg: 90, peso_meta_kg: 80, altura_cm: 180, data_nascimento: '1996-06-15'}, '2026-12-28');
  assert.equal(cut.fase.tipo_fase_id, 'cutting');
  assert.equal(cut.gasto, 2820);                              // (10x90 + 6,25x180 - 5x30 + 5) x 1,5
  assert.ok(cut.metas.kcal < cut.gasto && cut.metas.kcal >= cut.gasto * 0.8);
  assert.equal(cut.metas.proteina_g, 160);                    // 2 g por kg do peso de meta
  assert.equal(T.pontoZero({peso_kg: 80, peso_meta_kg: 80.5}).fase.tipo_fase_id, 'manutencao');
  const bulk = T.pontoZero({peso_kg: 70, peso_meta_kg: 78, altura_cm: 175, data_nascimento: '1996-06-15'}, '2026-12-28');
  assert.equal(bulk.fase.tipo_fase_id, 'bulking');
  assert.ok(bulk.metas.kcal > bulk.gasto);
});

test('ponto de partida: nunca recomenda menos que o gasto em repouso', () => {
  const {T} = cenario();
  const p = T.pontoZero({peso_kg: 50, peso_meta_kg: 45, altura_cm: 150, data_nascimento: '1960-01-01'}, '2026-12-28');
  assert.ok(p.metas.kcal >= p.gasto / 1.5 && p.metas.kcal < p.gasto);
});

test('conta sem histórico: alertas, volume e relatório rodam sem erro', () => {
  const {T, N} = cenario(), h = N.U.hoje();
  assert.ok(Array.isArray(T.alertas(h)));
  assert.equal(typeof T.relatorio(30), 'string');
  assert.doesNotThrow(() => { T.volume(N.U.segundaDe(h)); T.peso(h); T.aderencia(h); T.prontidao(h); T.forca(h); T.ajusteCalorias(h); T.fecharSemana(h); });
});
