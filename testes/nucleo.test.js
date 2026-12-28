// Núcleo: datas, números, cache por linha e a semente de uma conta nova.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {carregar, contaNova} = require('./apoio');
const g = carregar(), {N, SEMENTE: S} = g, U = N.U;

test('datas: somar dias atravessa mês, ano e ano bissexto', () => {
  assert.equal(U.addDias('2026-12-28', 5), '2027-01-02');
  assert.equal(U.addDias('2028-02-28', 1), '2028-02-29');
  assert.equal(U.addDias('2026-03-01', -1), '2026-02-28');
  assert.equal(U.diasEntre('2026-12-28', '2027-01-04'), 7);
  assert.equal(U.diasEntre('2027-01-04', '2026-12-28'), -7);
});

test('datas: a semana começa na segunda', () => {
  assert.equal(U.segundaDe('2026-12-28'), '2026-12-28');   // segunda
  assert.equal(U.segundaDe('2027-01-03'), '2026-12-28');   // domingo
  assert.equal(U.diaSemana('2026-12-28'), 1);
  assert.equal(U.fmtData('2026-01-09'), '09/01');
});

test('números: vírgula decimal, arredondamento por passo e formato brasileiro', () => {
  assert.equal(U.toNum('82,5'), 82.5);
  assert.equal(U.toNum(''), null);
  assert.equal(U.toNum('abc'), null);
  assert.equal(U.arred(23.4, 2.5), 22.5);
  assert.equal(U.arred(23.4, 0), 23.4);
  assert.equal(U.num(1.25, 1), '1,3');
  assert.equal(U.num(null), '–');
  assert.equal(U.kg(22.5), '22,5');
  assert.equal(U.seg2(125), '2:05');
});

test('texto vindo da pessoa é escapado antes de virar HTML', () => {
  assert.equal(U.esc('<img src=x onerror="a">&\''), '&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;');
  assert.equal(U.esc(null), '');
});

test('cache: grava, lê por chave e por campo, e apaga', () => {
  N._teste.zera();
  const a = {medicao_id: 'm1', indicador_id: 'peso_kg', data_medicao: '2026-12-01', valor: 80};
  N.grava('tb_medicao', a);
  N.grava('tb_medicao', {medicao_id: 'm2', indicador_id: 'peso_kg', data_medicao: '2026-12-02', valor: 79.6});
  assert.equal(N.por('tb_medicao', 'm1').valor, 80);
  assert.equal(N.de('tb_medicao', 'indicador_id', 'peso_kg').length, 2);
  N.grava('tb_medicao', Object.assign({}, a, {valor: 81}));
  assert.equal(N.por('tb_medicao', 'm1').valor, 81);
  assert.equal(N.linhas('tb_medicao').length, 2);
  N.apaga('tb_medicao', a);
  assert.equal(N.por('tb_medicao', 'm1'), null);
  assert.equal(N.de('tb_medicao', 'indicador_id', 'peso_kg').length, 1);
});

test('semente: catálogo, substitutos e modelos só citam exercícios que existem', () => {
  const nomes = new Set(S.EXERCICIOS.map(e => e.nome));
  assert.equal(nomes.size, S.EXERCICIOS.length, 'exercício repetido no catálogo');
  const grupos = new Set(S.DOMINIOS.tb_grupo_muscular.map(x => x.grupo_muscular_id)), equip = new Set(S.DOMINIOS.tb_tipo_equipamento.map(x => x.tipo_equipamento_id));
  for (const e of S.EXERCICIOS) {
    assert.ok(equip.has(e.tipo_equipamento_id), e.nome + ': equipamento');
    assert.ok(e.musculos.length && e.musculos.every(m => grupos.has(m[0])), e.nome + ': grupo muscular');
    assert.equal(e.musculos.filter(m => m[1] === 1).length, 1, e.nome + ': um grupo principal');
  }
  for (const [n, subs] of Object.entries(S.SUBSTITUTOS)) { assert.ok(nomes.has(n), n); for (const s of subs) assert.ok(nomes.has(s), n + ' -> ' + s); }
  for (const m of S.MODELOS) for (const t of m.treinos) for (const e of t.ex) assert.ok(nomes.has(e[0]), m.id + ': ' + e[0]);
});

test('conta nova: plano, treinos e prescrições ficam ligados entre si', () => {
  contaNova({});
  const ex = new Set(N.linhas('tb_exercicio').map(e => e.exercicio_id)), tr = new Set(N.linhas('tb_treino').map(t => t.treino_id));
  assert.equal(N.linhas('tb_plano').length, 1);
  assert.equal(ex.size, S.EXERCICIOS.length);
  assert.equal(tr.size, S.TREINOS.length);
  for (const te of N.linhas('tb_treino_exercicio')) { assert.ok(ex.has(te.exercicio_id)); assert.ok(tr.has(te.treino_id)); }
  for (const d of N.linhas('tb_plano_dia')) assert.ok(tr.has(d.treino_id));
  for (const s of N.linhas('tb_exercicio_substituto')) { assert.ok(ex.has(s.exercicio_id)); assert.ok(ex.has(s.substituto_exercicio_id)); }
  assert.equal(N.linhas('tb_medicao').length, 1, 'o peso inicial entra como primeira pesagem');
  assert.equal(N.linhas('tb_fase')[0].tipo_fase_id, 'cutting');
});

test('conta nova: só monitora as regiões que a pessoa marcou', () => {
  contaNova({});
  assert.equal(N.linhas('tb_regiao_monitorada').length, 0);
  N._teste.zera();
  N.semear({peso_kg: 70, peso_meta_kg: 70, regioes: [['lombar', null]]});
  assert.deepEqual(N.linhas('tb_regiao_monitorada').map(r => r.regiao_corporal_id), ['lombar']);
  N._teste.zera();
  N.semear({peso_kg: 70, peso_meta_kg: 70});
  assert.equal(N.linhas('tb_regiao_monitorada').length, 0, 'sem escolha, nenhuma região vem de brinde');
});
