// Falha 4M1 da rodada 4 da auditoria: quem batia a meta de peso e não tocava em nada seguia em déficit, até abaixo do peso saudável.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova, carregar, sessao} = require('./apoio');
const g = carregar(), {N, T} = g, U = N.U, INI = '2026-01-05', dia = n => U.addDias(INI, n);
const pesa = (d, v) => N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: Math.round(v * 10) / 10});
const come = (d, kcal) => N.grava('tb_refeicao', {refeicao_id: U.uuid(), data_refeicao: d, tipo_refeicao_id: 'almoco', descricao: 'x', kcal: Math.round(kcal), proteina_g: 110, carboidrato_g: 0, gordura_g: 0});
const ELA = {peso_kg: 50, peso_meta_kg: 47, altura_cm: 158, data_nascimento: '1994-05-10', sexo_biologico_id: 'feminino'}, ELE = {peso_kg: 63, peso_meta_kg: 60, altura_cm: 178, data_nascimento: '1994-05-10', sexo_biologico_id: 'masculino'};
const gravado = () => JSON.stringify([N.linhas('tb_fase'), N.linhas('tb_meta')]), kcalGravada = d => +T.metaLinha('kcal', d).valor, regra = (d, re) => T.alertas(d).filter(a => re.test(a.titulo));
// A conta começa em INI, sem a pesagem do cadastro. `kcal` e `origem` trocam a meta gravada.
function conta(p, o) {
  contaNova(p); N.linhas('tb_medicao').slice().forEach(m => N.apaga('tb_medicao', m));
  N.linhas('tb_fase').slice().forEach(f => N.grava('tb_fase', Object.assign({}, f, {data_inicio: INI}, o && o.fase)));
  N.linhas('tb_meta').slice().forEach(m => N.grava('tb_meta', Object.assign({}, m, {vigente_desde: INI}, o && o.kcal && m.indicador_id === 'kcal' ? {valor: o.kcal, origem_meta_id: o.origem || 'algoritmo'} : null)));
}
const pesos = (de, vs) => vs.forEach((v, i) => pesa(dia(de + i), v)), igual = (v, n) => Array(n).fill(v);

test('4M1: bateu a meta e não tocou em nada: o peso para acima do mínimo saudável, sem gravar nada e sem salto de calorias', () => {
  for (const p of [ELA, ELE]) {
    let s = 7; const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648 - 0.5; conta(p);
    const gasto = w => 1.5 * (10 * w + 6.25 * p.altura_cm - 160 + (p === ELE ? 5 : -161)); let w = p.peso_kg, menor = w, foto = null, antes = null, chegou = null;
    for (let i = 0; i < 260; i++) {
      const d = dia(i), k = T.meta('kcal', d); if (antes != null) assert.ok(Math.abs(k - antes) <= 200, d + ': ' + antes + ' para ' + k); antes = k;
      come(d, k); w += (k - gasto(w)) / 7700; menor = Math.min(menor, w); pesa(d, w + 1.4 * r());
      if (!chegou && T.chegada(d)) { chegou = i; foto = gravado(); }
      if (chegou) { assert.equal(T.ajusteCalorias(d), null); continue; }
      const aj = T.ajusteCalorias(d); if (aj) N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'kcal', valor: aj.sugerida, vigente_desde: d, origem_meta_id: 'algoritmo', motivo: null});
    }
    assert.ok(chegou && chegou < 200, 'chega à meta'); assert.equal(gravado(), foto, 'nada muda na conta'); assert.ok(menor >= T.pesoMinimo(), menor.toFixed(1) + ' kg, mínimo ' + T.pesoMinimo());
    assert.ok(Math.abs(w - p.peso_meta_kg) < 1.2, 'fica perto da meta: ' + w.toFixed(1)); assert.ok(T.meta('kcal', dia(259)) > kcalGravada(dia(259)) + 100);
  }
});
test('4M1: uma pesagem fora da curva não liga a regra, e a oscilação não desliga', () => {
  conta(ELA, {kcal: 1450}); pesos(0, igual(48, 20)); pesa(dia(20), 44); assert.equal(T.meta('kcal', dia(20)), 1450, 'um dia só'); pesos(21, igual(48, 6)); assert.equal(T.meta('kcal', dia(26)), 1450);
  conta(ELA, {kcal: 1450, fase: {tipo_fase_id: 'manutencao', peso_meta_kg: 48}}); const min = T.pesoMinimo(); pesos(0, igual(min + 0.3, 10)); assert.equal(T.meta('kcal', dia(9)), 1450);
  pesos(10, igual(min - 0.6, 10)); const k = T.meta('kcal', dia(19)); assert.ok(k > 1450);
  pesos(20, igual(min + 0.2, 10)); assert.ok(T.meta('kcal', dia(29)) >= k, 'pouco acima do mínimo ainda segura'); pesos(30, igual(min + 1.5, 10)); assert.ok(T.meta('kcal', dia(39)) > 1450, 'recuperou o peso: segue na manutenção, porque a gravada pediria déficit de novo'); assert.equal(T.peso(dia(39)).abaixo, null); assert.equal(regra(dia(39), /abaixo do saudável/).length, 0);
});
test('4M1: abaixo do saudável, o app avisa, indica um profissional e não chama a perda de ritmo certo', () => {
  conta(ELA, {kcal: 1450}); pesos(0, Array.from({length: 56}, (_, i) => 48 - i * 0.05)); const d = dia(55), min = T.pesoMinimo(); assert.ok(T.peso(d).atual < min);
  const a = regra(d, /abaixo do saudável/); assert.equal(a.length, 1); assert.equal(a[0].grav, 'atencao'); assert.match(a[0].texto, /médico ou nutricionista/); assert.match(a[0].texto, /sem déficit/); assert.equal(a[0].acao.tipo, 'manter'); assert.equal(regra(d, /Meta de peso atingida/).length, 0);
  const seg = U.addDias(U.segundaDe(d), -7), te = T.prescricao(T.treinos()[0].treino_id)[0]; sessao(g, U.addDias(seg, 1), te, [[40, 8, 2]]); const v = T.veredito(seg, d); assert.doesNotMatch(v.texto, /ritmo/); assert.match(v.texto, /abaixo do saudável/); assert.equal(v.peso, -1);
});
test('4M1: ganho de peso e calorias digitadas depois da meta não são tocados', () => {
  conta(Object.assign({}, ELA, {peso_kg: 44, peso_meta_kg: 50}), {kcal: 1900}); assert.equal(T.fase().tipo_fase_id, 'bulking'); pesos(0, igual(44, 20)); assert.equal(T.meta('kcal', dia(19)), 1900); assert.match(regra(dia(19), /abaixo do saudável/)[0].texto, /médico ou nutricionista/);
  conta(ELA, {kcal: 1450}); pesos(0, igual(46.8, 20)); assert.ok(T.meta('kcal', dia(19)) > 1450);
  N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'kcal', valor: 1500, vigente_desde: dia(15), origem_meta_id: 'usuario', motivo: null}); assert.equal(T.meta('kcal', dia(19)), 1500, 'o que a pessoa digitou vale');
});
test('4M1: o toque em manter grava o mesmo valor que a tela já mostrava', () => {
  conta(ELA, {kcal: 1450}); pesos(0, igual(46.8, 25)); const d = dia(24), k = T.meta('kcal', d); assert.ok(k > 1450); assert.equal(T.virada(d).kcal, k);
  T.viraFase(d); assert.equal(T.fase().tipo_fase_id, 'manutencao'); assert.equal(kcalGravada(d), k); assert.equal(T.meta('kcal', d), k);
});
