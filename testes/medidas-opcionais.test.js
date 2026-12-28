// Medidas com fita são opcionais: a maioria acompanha só pelo peso, e o app não cobra de quem nunca mediu.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova} = require('./apoio');

const mede = (g, ind, data, valor) => g.N.grava('tb_medicao', {medicao_id: g.N.U.uuid(), indicador_id: ind, data_medicao: data, valor, registrada_em: data + 'T08:00:00Z'});
const avisos = (g, data) => g.T.alertas(data).filter(a => a.regra === 'medidas_atrasadas');

test('quem só se pesa não recebe aviso de medidas, nem semanas depois', () => {
  const g = contaNova({}), U = g.N.U, h = U.hoje();
  for (let d = 1; d <= 30; d++) mede(g, 'peso_kg', U.addDias(h, d), 80 - d * 0.05);
  assert.deepEqual(avisos(g, h), []);
  assert.deepEqual(avisos(g, U.addDias(h, 30)), []);
});

test('quem já mede é lembrado depois de duas semanas sem medir', () => {
  const g = contaNova({}), U = g.N.U, h = U.hoje();
  mede(g, 'cintura_cm', h, 88); mede(g, 'pescoco_cm', h, 38);
  assert.deepEqual(avisos(g, U.addDias(h, g.T.R.diasEntreMedidas - 1)), [], 'antes do intervalo não lembra');
  const a = avisos(g, U.addDias(h, g.T.R.diasEntreMedidas));
  assert.equal(a.length, 1);
  assert.match(a[0].titulo, /dias sem medir/);
});

test('quem mediu só a cintura é avisado de que falta o pescoço', () => {
  const g = contaNova({}), h = g.N.U.hoje();
  mede(g, 'cintura_cm', h, 88);
  const a = avisos(g, h);
  assert.equal(a.length, 1);
  assert.match(a[0].titulo, /pescoço/);
});
