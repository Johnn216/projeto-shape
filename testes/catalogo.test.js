// Biblioteca de exercícios: qualidade dos itens e ligação com a conta.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {carregar, contaNova, sessao} = require('./apoio');

const CONGELADAS = require('./catalogo-chaves.json');

test('chave de item é para sempre: nenhuma some, e item novo entra na lista de chaves', () => {
  const {CAT} = carregar(), ids = CAT.ITENS.map(x => x.id);
  assert.equal(new Set(ids).size, ids.length, 'chave repetida');
  assert.deepEqual(CONGELADAS.filter(id => !CAT.por(id)), [], 'chave que sumiu do catálogo');
  assert.deepEqual(ids.filter(id => !CONGELADAS.includes(id)), [], 'acrescente em testes/catalogo-chaves.json');
});

test('todo item tem nome único, músculo principal, equipamento e passo a passo', () => {
  const {CAT, SEMENTE: S} = carregar(), nomes = new Set(), grupos = new Set(S.DOMINIOS.tb_grupo_muscular.map(x => x.grupo_muscular_id));
  for (const x of CAT.ITENS) {
    assert.ok(!nomes.has(CAT.sem(x.nome)), 'nome repetido: ' + x.nome); nomes.add(CAT.sem(x.nome));
    assert.ok(x.nome.length >= 2 && x.nome.length <= 80, x.nome);
    assert.match(x.id, /^[a-z0-9-]{2,60}$/, x.id);
    assert.equal(x.musculos.filter(m => m[1] === 1).length, 1, x.nome + ': um músculo principal');
    assert.equal(new Set(x.musculos.map(m => m[0])).size, x.musculos.length, x.nome + ': músculo repetido');
    x.musculos.forEach(m => assert.ok(grupos.has(m[0]), x.nome + ': grupo ' + m[0]));
    for (const c of ['preparo', 'execucao', 'erro']) assert.ok(x[c] && x[c].length >= 30, x.nome + ': falta ' + c);
    assert.ok(x.execucao.length <= 600, x.nome + ': a execução passa do limite do banco');
  }
});

test('agachamento, supino e terra com barra existem para o nível de força', () => {
  const {CAT} = carregar();
  for (const k of ['agachamento', 'supino', 'terra']) { const x = CAT.por(CAT.FORCA[k]); assert.ok(x, k); assert.equal(x.equip, 'barra'); assert.equal(x.composto, true); }
});

test('conta nova não recebe o catálogo: o item só entra quando é usado, uma vez só', () => {
  const g = contaNova(), {CAT, N, T, SEMENTE: S} = g, antes = N.linhas('tb_exercicio').length;
  assert.equal(antes, S.EXERCICIOS.length);
  assert.equal(CAT.naConta(CAT.FORCA.supino), null);
  const id = CAT.usar(CAT.FORCA.supino);
  assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-8[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.equal(CAT.usar(CAT.FORCA.supino), id);
  assert.equal(N.linhas('tb_exercicio').length, antes + 1);
  assert.deepEqual(T.musculos(id).map(m => [m.grupo_muscular_id, m.fator_volume]), [['peito', 1], ['triceps', 0.5], ['ombros', 0.5]]);
  assert.equal(CAT.doExercicio(id).id, CAT.FORCA.supino);
  assert.ok(!CAT.disponiveis().some(x => x.id === CAT.FORCA.supino));
});

test('a chave na conta é estável no mesmo usuário e diferente entre itens', () => {
  const {CAT} = contaNova(), ids = CAT.ITENS.map(x => CAT.idConta(x.id));
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual(CAT.ITENS.map(x => CAT.idConta(x.id)), ids);
});

test('exercício próprio com o nome de um item é o mesmo exercício, sem duplicar', () => {
  const g = contaNova(), {CAT, N, U = N.U} = g, eid = U.uuid();
  N.grava('tb_exercicio', {exercicio_id: eid, nome: 'agachamento COM barra', tipo_equipamento_id: 'barra', eh_composto: true, dica_execucao: null, anotacao: null, ativo: true});
  assert.equal(CAT.usar(CAT.FORCA.agachamento), eid);
  assert.throws(() => g.PL.criaExercicio({nome: 'Supino Reto com Barra', tipo_equipamento_id: 'barra', principal: 'peito'}), /biblioteca/);
});

test('rascunho cancelado devolve o que não foi usado e preserva o que tem treino', () => {
  const g = contaNova(), {CAT, N, T} = g, a = CAT.usar(CAT.FORCA.agachamento), b = CAT.usar(CAT.FORCA.terra), te = T.prescricao(T.treinos()[0].treino_id)[0];
  sessao(g, '2026-12-01', Object.assign({}, te, {exercicio_id: b, treino_exercicio_id: null}), [[100, 5, 2]]);
  CAT.devolver([a, b]);
  assert.equal(N.por('tb_exercicio', a), null); assert.equal(T.musculos(a).length, 0);
  assert.ok(N.por('tb_exercicio', b)); assert.equal(T.historico(b).length, 1);
});
