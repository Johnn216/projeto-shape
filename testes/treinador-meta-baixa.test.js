// Meta de peso abaixo do saudável para a altura (IMC 18,5): a pessoa salva, mas o app nunca propõe déficit para chegar lá.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova, carregar} = require('./apoio');
const {N, T} = carregar(), U = N.U, H = U.hoje(), dias = n => U.addDias(H, n);
const ELA = {peso_kg: 60, peso_meta_kg: 58, altura_cm: 165, data_nascimento: '1996-05-10', sexo_biologico_id: 'feminino'};      // mínimo saudável: 50,4 kg
const pesa = (d, v) => N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: v}), come = (d, kcal) => N.grava('tb_refeicao', {refeicao_id: U.uuid(), data_refeicao: d, tipo_refeicao_id: 'almoco', descricao: 'x', kcal, proteina_g: 100, carboidrato_g: 0, gordura_g: 0});
const kcalEm = (d, v) => N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'kcal', valor: v, vigente_desde: d, origem_meta_id: 'algoritmo', motivo: null});
// Uma fase já em curso, como a que versões antigas gravaram: meta, tipo e calorias quaisquer, com pesagens diárias.
function salva(tipo, meta, kcal, n, peso, comido) {
  contaNova(ELA); [['tb_medicao'], ['tb_meta', 'indicador_id', 'kcal']].forEach(([t, k, v]) => N.linhas(t).filter(l => !k || l[k] === v).slice().forEach(l => N.apaga(t, l)));
  N.grava('tb_fase', Object.assign({}, T.fase(), {tipo_fase_id: tipo, peso_meta_kg: meta, peso_inicial_kg: peso(0), data_inicio: dias(-n), ritmo_min_pct_semana: tipo === 'manutencao' ? 0 : 0.5, ritmo_max_pct_semana: 1})); if (kcal) kcalEm(dias(-n), kcal);
  for (let i = 0; i <= n; i++) { pesa(dias(i - n), Math.round(peso(i) * 10) / 10); if (comido && i < n) come(dias(i - n), comido); }
}

test('peso mínimo saudável: IMC 18,5, arredondado para cima; sem altura não há', () => {
  contaNova(ELA); assert.equal(T.pesoMinimo(165), 50.4); assert.equal(T.pesoMinimo(), 50.4); assert.equal(T.pesoMinimo(200), 74); assert.equal(T.pesoMinimo(0), null); assert.equal(T.pesoMinimo(null), null);
  for (let a = 140; a <= 210; a++) { const m = T.pesoMinimo(a); assert.ok(m / (a * a / 10000) >= 18.5 - 1e-9 && (m - 0.1) / (a * a / 10000) < 18.5, String(a)); }
});
test('prévia e nova meta: abaixo do mínimo fica na manutenção; no mínimo ou acima, segue como antes', () => {
  contaNova(ELA); const g = T.gasto(H).tdee, v = T.previaMeta(48, H); assert.equal(v.baixo, true); assert.ok(v.kcal >= g - 25, v.kcal + ' de ' + g); assert.equal(v.proteina_g, T.previaMeta(60, H).proteina_g);
  const ok = T.previaMeta(50.4, H); assert.equal(ok.baixo, false); assert.equal(ok.tipo, 'cutting'); assert.ok(ok.kcal < g - 100);
  T.novaMeta(48, H); assert.equal(+T.fase().peso_meta_kg, 48, 'a meta escolhida fica salva'); assert.equal(T.meta('kcal', H), v.kcal); assert.equal(T.semDeficit(), true); assert.equal(T.ajusteCalorias(H), null);
  N.grava('tb_perfil', Object.assign({}, T.perfil(), {altura_cm: null})); assert.equal(T.previaMeta(48, H).baixo, false, 'sem altura não dá para saber');
});
test('ponto zero: a conta que começa com meta baixa não recebe déficit', () => {
  const p = T.pontoZero(Object.assign({}, ELA, {peso_meta_kg: 45}), H); assert.ok(p.metas.kcal >= p.gasto - 30, p.metas.kcal + ' de ' + p.gasto); assert.equal(p.metas.proteina_g, T.pontoZero(Object.assign({}, ELA, {peso_meta_kg: 60}), H).metas.proteina_g);
  assert.equal(T.pontoZero(Object.assign({}, ELA, {peso_meta_kg: 52}), H).fase.tipo_fase_id, 'cutting');
});
test('meta baixa salva por versão antiga: o app sobe as calorias, e nada cobra nem festeja a queda', () => {
  salva('cutting', 46, 1500, 40, () => 60, 1950); const p = T.peso(H), a = T.ajusteCalorias(H); assert.equal(p.baixa, true); assert.equal(p.status, 'ok'); assert.equal(p.previsao, null); assert.ok(a && a.sugerida > 1500); assert.match(a.motivo, /46 kg fica abaixo do peso saudável.*50,4 kg/); assert.deepEqual(T.marcos(H), []);
  kcalEm(H, a.sugerida); assert.equal(T.ajusteCalorias(H), null, 'uma vez basta'); assert.ok(!T.alertas(H).some(x => /^ritmo_lento|^ajuste|^fadiga|^pausa/.test(x.regra)));
});
test('em nenhum tipo de fase, peso ou ingestão a meta baixa faz o app pedir para comer menos', () => {
  for (const tipo of ['cutting', 'manutencao', 'bulking']) for (const meta of [44, 48]) for (const [nome, peso] of [['parado', () => 60], ['subindo', i => 47 + i * 0.09], ['caindo', i => 60 - i * 0.05], ['abaixo da meta', () => 43.5]]) for (const kcal of [1500, 2000, 3200]) for (const n of [10, 25, 45]) {
    salva(tipo, meta, kcal, n, peso, kcal); const onde = [tipo, meta, nome, kcal, n].join(', '), a = T.ajusteCalorias(H); assert.ok(!a || a.sugerida > kcal, onde + ': ' + (a && a.sugerida)); const al = T.alertas(H);
    if (tipo !== 'bulking') assert.ok(!al.some(x => x.regra === 'ritmo_lento' || (x.regra === 'marco_peso' && /atingida|Marco|acima/.test(x.titulo))), onde + ': ' + al.map(x => x.titulo).join(' | ')); else assert.ok(!al.some(x => x.regra === 'ritmo_rapido'), onde);
    const antes = T.meta('kcal', H); T.viraFase(H); assert.ok(T.meta('kcal', H) >= antes, onde + ': virou com menos');
  }
});
test('queda rápida com meta baixa ainda é avisada', () => {
  salva('cutting', 46, 1950, 30, i => 60 - i * 0.13, 1300); assert.equal(T.peso(H).status, 'rapido'); assert.ok(T.alertas(H).some(a => a.regra === 'ritmo_rapido' || a.regra === 'ajuste_calorias'));
});
test('quem está abaixo do mínimo e quer ganhar segue com superávit, mesmo até uma meta ainda baixa', () => {
  salva('manutencao', 45, 1700, 10, () => 45); const v = T.previaMeta(48, H); assert.deepEqual([v.tipo, v.baixo], ['bulking', true]); assert.ok(v.kcal > T.gasto(H).formula || v.kcal > T.gasto(H).tdee); T.novaMeta(48, H); assert.equal(T.semDeficit(), false); assert.equal(T.meta('kcal', H), v.kcal);
});
test('mudar a altura no perfil muda a resposta na hora', () => {
  salva('cutting', 52, 1500, 30, () => 60, 1950); assert.equal(T.peso(H).baixa, false); N.grava('tb_perfil', Object.assign({}, T.perfil(), {altura_cm: 172})); assert.equal(T.pesoMinimo(), 54.8); assert.equal(T.peso(H).baixa, true); assert.ok(T.ajusteCalorias(H).sugerida > 1500);
});
test('veredito da semana não dá nota ao peso quando a meta é baixa', () => {
  salva('cutting', 46, 1950, 30, () => 60, 1950); const t = T.treinos()[0], te = T.prescricao(t.treino_id)[0], seg = U.segundaDe(H); [-7, -5, -3].forEach(k => { const d = U.addDias(seg, k), s = U.uuid(), e = U.uuid(); N.grava('tb_sessao', {sessao_id: s, treino_id: t.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'}); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: e, sessao_id: s, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1}); N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: e, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: 40, repeticoes: 10, rir: 2, concluida_em: d + 'T10:30:00Z'}); });
  const v = T.veredito(U.addDias(seg, -7), H); assert.ok(v); assert.equal(v.peso, null); assert.doesNotMatch(v.texto, /peso/);
});
