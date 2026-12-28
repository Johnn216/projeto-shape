// Editor de plano: avaliação do rascunho e gravação (troca no lugar ou versão nova).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova, sessao} = require('./apoio');

test('todos os modelos prontos passam na avaliação e salvam', () => {
  const g = contaNova({}), {PL, SEMENTE: S, T} = g;
  for (const m of S.MODELOS) {
    const d = PL.doModelo(m.id), av = PL.avalia(d);
    assert.deepEqual(av.erros, [], m.id);
    assert.equal(av.dias, m.dias, m.id + ': dias de treino');
    assert.equal(d.treinos.length, m.treinos.length);
    PL.salvar(d);
    assert.equal(T.treinos().length, m.treinos.length, m.id);
    assert.equal(T.meta('treinos_semana'), m.dias, m.id + ': a meta semanal acompanha o plano');
  }
  assert.equal(PL.doModelo('nao-existe'), null);
});

test('avaliação barra rascunho inválido', () => {
  const g = contaNova({}), {PL} = g, base = () => PL.rascunho();
  const erro = (mexe, re) => { const d = base(); mexe(d); const av = PL.avalia(d); assert.equal(av.valido, false); assert.ok(av.erros.some(e => re.test(e)), av.erros.join(' | ')); assert.throws(() => PL.salvar(d)); };
  assert.equal(PL.avalia(base()).valido, true);
  erro(d => { d.nome = ' '; }, /nome ao plano/);
  erro(d => { d.treinos = []; }, /pelo menos um treino/);
  erro(d => { d.treinos[0].ex = []; }, /sem exercício/);
  erro(d => { d.treinos[1].dias = d.treinos[0].dias.slice(); }, /em dois treinos/);
  erro(d => { d.treinos[0].ex.push(Object.assign({}, d.treinos[0].ex[0], {ref: null})); }, /aparece duas vezes/);
  erro(d => { d.treinos[0].ex[0].series_alvo = 0; }, /séries/);
  erro(d => { d.treinos[0].ex[0].repeticoes_min = 15; d.treinos[0].ex[0].repeticoes_max = 8; }, /repetições/);
  erro(d => { d.treinos[0].ex[0].descanso_segundos = 5; }, /descanso/);
  erro(d => { d.treinos.forEach(t => { t.dias = []; }); }, /pelo menos um dia/);
});

test('avaliação avisa de volume alto e de grupo em dias seguidos', () => {
  const g = contaNova({}), {PL} = g, d = PL.rascunho();
  d.treinos[0].ex.forEach(e => { e.series_alvo = 10; });
  assert.ok(PL.avalia(d).avisos.some(a => /acima da faixa/.test(a.texto)));
  const d2 = PL.rascunho(); d2.treinos[0].dias = [1, 2]; d2.treinos[1].dias = [4, 5];
  assert.ok(PL.avalia(d2).avisos.some(a => /dias seguidos/.test(a.texto)));
});

test('plano nunca usado é trocado no lugar', () => {
  const g = contaNova({}), {PL, T, N} = g, antes = T.plano().plano_id, d = PL.rascunho();
  d.nome = 'Meu ABC'; d.treinos.pop();
  const r = PL.salvar(d);
  assert.equal(r.versaoNova, false);
  assert.equal(T.plano().plano_id, antes);
  assert.equal(T.plano().nome, 'Meu ABC');
  assert.equal(N.linhas('tb_plano').length, 1);
  assert.equal(T.treinos().length, 2);
  assert.equal(N.linhas('tb_treino').length, 2, 'os treinos antigos saem');
});

test('plano já treinado vira versão nova e o histórico fica na antiga', () => {
  const g = contaNova({}), {PL, T, N} = g, antigo = T.plano(), te = T.prescricao(T.treinos()[0].treino_id)[0];
  const sid = sessao(g, N.U.addDias(N.U.hoje(), -3), te, [[20, 8, 2]]);
  const d = PL.rascunho(); d.treinos[0].ex.pop();
  const r = PL.salvar(d);
  assert.equal(r.versaoNova, true);
  assert.notEqual(T.plano().plano_id, antigo.plano_id);
  assert.ok(N.por('tb_plano', antigo.plano_id).vigente_ate, 'a versão antiga é fechada');
  assert.equal(N.por('tb_sessao', sid).treino_id, te.treino_id, 'sessão passada continua no treino antigo');
  assert.equal(N.de('tb_plano_orientacao', 'plano_id', T.plano().plano_id).length, N.de('tb_plano_orientacao', 'plano_id', antigo.plano_id).length, 'as orientações acompanham a versão nova');
  assert.equal(T.historico(te.exercicio_id).length, 1, 'o histórico de carga segue o exercício, não o plano');
});

test('exercício próprio: valida nome, equipamento e grupo', () => {
  const g = contaNova({}), {PL, N, T} = g, ok = {nome: '  Remada  cavalinho ', tipo_equipamento_id: 'barra', eh_composto: true, principal: 'costas', auxiliares: ['biceps', 'costas', 'biceps']};
  const id = PL.criaExercicio(ok);
  assert.equal(N.por('tb_exercicio', id).nome, 'Remada cavalinho');
  assert.deepEqual(T.musculos(id).map(m => [m.grupo_muscular_id, m.fator_volume]).sort(), [['biceps', 0.5], ['costas', 1]]);
  assert.throws(() => PL.criaExercicio(ok), /Já existe/);
  assert.throws(() => PL.criaExercicio(Object.assign({}, ok, {nome: 'x'})), /nome/);
  assert.throws(() => PL.criaExercicio(Object.assign({}, ok, {nome: 'Outro', tipo_equipamento_id: 'nada'})), /equipamento/);
  assert.throws(() => PL.criaExercicio(Object.assign({}, ok, {nome: 'Outro', principal: 'nada'})), /grupo/);
});
