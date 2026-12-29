// Calculadoras do treino: anilhas, aquecimento, quilos e libras, última vez e a leitura das preferências.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, carregar, contaNova, sessao} = require('./apoio');
const g = carregar(); vm.runInThisContext(ler('js/calculos.js'), {filename: 'site/js/calculos.js'});
const C = g.CALC, eq = (id, inc) => ({tipo_equipamento_id: id, incremento_kg: inc});
const BARRA = eq('barra', 2.5), HALTER = eq('halter', 2), MAQ = eq('maquina', 5), LEG = eq('maquina_anilha', 5), CORPO = eq('peso_corporal', 0);
const KG = C.normaliza({}), LB = C.trocaUnidade(KG, 'lb');
const com = (base, o) => C.normaliza(Object.assign({}, base, o));

// ---------- quilos e libras ----------
test('libra vira quilo com duas casas e volta ao mesmo número', () => {
  assert.equal(C.paraKg(225, 'lb'), 102.06);
  assert.equal(C.deKg(102.06, 'lb'), 225);
  assert.equal(C.paraKg(102.5, 'kg'), 102.5);
});

test('todo peso digitável em libras, de 0 a 1.500 em passos de 0,25, volta igual depois de guardado em quilos', () => {
  for (let v = 0; v <= 1500; v += 0.25) assert.equal(C.deKg(C.paraKg(v, 'lb'), 'lb'), v, v + ' lb');
});

test('reabrir e salvar sem mexer não muda o valor guardado, em nenhuma carga de 0 a 500 kg', () => {
  for (let c = 0; c <= 50000; c++) { const kg = c / 100; assert.equal(C.leCarga(C.txt(kg, 'lb'), 'lb', kg), kg); assert.equal(C.leCarga(C.txt(kg, 'kg'), 'kg', kg), kg); }
});

test('ler a carga aceita vírgula, ponto de milhar e campo vazio', () => {
  assert.equal(C.leCarga('102,5', 'kg'), 102.5);
  assert.equal(C.leCarga('225', 'lb', 100), 102.06, 'mudou o texto: vale o que foi digitado');
  assert.equal(C.leCarga('1.102,3', 'lb'), 499.99);
  assert.equal(C.leCarga('62.5', 'kg'), 62.5);
  assert.equal(C.leCarga('', 'kg'), null);
  assert.equal(C.leCarga('abc', 'kg'), null);
  assert.equal(C.leCarga('-5', 'kg'), null);
});

test('texto da carga e do volume na unidade da pessoa', () => {
  assert.equal(C.txt(102.5, 'kg'), '102,5');
  assert.equal(C.txtUn(102.06, 'lb'), '225 lb');
  assert.equal(C.txt(null, 'kg'), '–');
  assert.equal(C.txtVolume(12500, 'kg'), '12.500 kg');
  assert.equal(C.txtVolume(1000, 'lb'), '2.205 lb');
});

test('trocar de unidade leva a barra para a equivalente de academia, e volta igual', () => {
  assert.equal(C.deKg(LB.barra_kg, 'lb'), 45);
  assert.deepEqual(C.trocaUnidade(LB, 'kg'), KG);
  assert.equal(C.trocaUnidade(com(KG, {barra_kg: 12}), 'lb').barra_kg, 12, 'barra sem equivalente fica como está');
});

test('carga sugerida em libras cai num peso que existe, e subir sobe de verdade', () => {
  assert.equal(C.sugerida(102.5, BARRA, KG), 102.5, 'em quilos nada muda');
  assert.equal(C.deKg(C.sugerida(102.5, BARRA, LB), 'lb'), 225);
  assert.equal(C.sugerida(null, BARRA, LB), null);
  assert.equal(C.sugerida(0, CORPO, LB), 0);
  for (let lb = 10; lb <= 150; lb += 5) {        // halter: de 55 lb o treinador manda 26 kg, que arredondaria de volta para 55
    const antes = C.paraKg(lb, 'lb'), alvo = Math.round((antes + 2) / 2) * 2;
    assert.ok(C.deKg(C.sugerida(alvo, HALTER, LB, antes), 'lb') > lb, lb + ' lb não subiu');
  }
  assert.ok(C.sugerida(92.5, BARRA, LB, 102.06) < 102.06, 'reduzir continua reduzindo');
});

test('manter a carga devolve exatamente a anterior, em quilos e em libras', () => {
  for (const [e, lb] of [[MAQ, 75], [MAQ, 15], [HALTER, 52.5], [HALTER, 12], [BARRA, 137.5], [eq('polia', 2.5), 42.5], [eq('polia', 2.5), 7.5], [eq('kettlebell', 4), 35], [eq('kettlebell', 4), 53]]) {
    const kg = C.paraKg(lb, 'lb'); assert.equal(C.sugerida(kg, e, LB, kg), kg, e.tipo_equipamento_id + ' ' + lb + ' lb'); assert.equal(C.deKg(C.sugerida(kg, e, LB, kg), 'lb'), lb);
  }
  for (const p of [KG, LB]) for (const e of [BARRA, HALTER, MAQ, LEG, CORPO]) for (let c = 0; c <= 30000; c += 7) assert.equal(C.sugerida(c / 100, e, p, c / 100), c / 100);
});
test('fora dos pesos de libras, subir continua subindo e reduzir continua reduzindo', () => {
  for (const [e, lb] of [[MAQ, 75], [HALTER, 52.5], [HALTER, 12], [BARRA, 137.5]]) {
    const kg = C.paraKg(lb, 'lb'), s = C.passo(e, LB), sobe = C.deKg(C.sugerida(kg + e.incremento_kg, e, LB, kg), 'lb'), desce = C.deKg(C.sugerida(kg - e.incremento_kg, e, LB, kg), 'lb');
    assert.ok(sobe > lb && sobe % s === 0, lb + ' subiu para ' + sobe); assert.ok(desce < lb && desce % s === 0, lb + ' desceu para ' + desce);
  }
});

const APARELHOS = {barra: 2.5, halter: 2, smith: 2.5, maquina: 5, maquina_anilha: 5, polia: 2.5, kettlebell: 4, anilha: 2.5, outro: 2.5};
test('um degrau: em todas as cargas de cada aparelho, subir vai ao peso seguinte e descer ao anterior', () => {
  for (const p of [KG, LB]) for (const [id, inc] of Object.entries(APARELHOS)) {
    const e = eq(id, inc), s = C.passo(e, p), un = p.unidade;
    for (let k = 0; k * s <= (un === 'lb' ? 700 : 320); k++) {
      const kg = C.paraKg(k * s, un), n = Math.max(1, Math.round(k * 0.025)), nome = id + ' ' + k * s + ' ' + un;      // carga alta: 2,5%, que pode ser mais de um degrau
      assert.equal(C.deKg(C.degrau(kg, e, p), un), (k + n) * s, nome + ' subindo');
      assert.equal(C.deKg(C.degrau(kg, e, p, true), un), Math.max(0, k - 1) * s, nome + ' descendo');
    }
  }
});
test('um degrau a partir de um peso fora da grade cai na grade, a pelo menos meio degrau', () => {
  for (const [e, p, v, sobe, desce] of [[MAQ, LB, 75, 80, 70], [HALTER, LB, 52.5, 55, 50], [HALTER, LB, 12, 15, 5], [BARRA, LB, 137.5, 140, 135], [HALTER, KG, 11, 12, 10], [MAQ, KG, 34, 40, 30]]) {
    const kg = C.paraKg(v, p.unidade); assert.deepEqual([C.degrau(kg, e, p), C.degrau(kg, e, p, true)].map(c => C.deKg(c, p.unidade)), [sobe, desce], v + ' ' + p.unidade);
  }
  assert.equal(C.degrau(null, BARRA, LB), null); assert.equal(C.degrau(12, CORPO, LB), 12, 'aparelho sem degrau: nada muda');
});
test('a subida calculada em quilos vira um degrau em libras, e a já calculada em libras não anda de novo', () => {
  const arred = (v, d) => Math.round(v / d) * d, emQuilos = (c, inc) => arred(c + Math.max(inc, arred(c * 0.025, inc)), inc);
  for (const [id, inc] of Object.entries(APARELHOS)) { const e = eq(id, inc), s = C.passo(e, LB);
    for (let v = s; v <= 700; v += 2.5) { const kg = C.paraKg(v, 'lb'), certo = C.degrau(kg, e, LB); assert.equal(C.sugerida(emQuilos(kg, inc), e, LB, kg), certo, id + ' ' + v + ' lb'); assert.equal(C.sugerida(certo, e, LB, kg), certo, id + ' ' + v + ' lb, de novo'); }
  }
});

// ---------- anilhas ----------
test('monta a carga com o menor número de anilhas de cada lado', () => {
  const r = C.anilhas(100, BARRA, KG);
  assert.deepEqual([r.lado, r.total, r.exata, r.barra], [[25, 15], 100, true, 20]);
  assert.equal(r.texto, '25 + 15 de cada lado');
  assert.deepEqual(C.anilhas(142.5, BARRA, KG).lado, [25, 25, 10, 1.25]);
  assert.equal(C.anilhas(180, BARRA, KG).texto, '3 × 25 + 5 de cada lado');
});

test('escolha gulosa não basta: com 10 e 7,5 a carga de 50 usa duas de 7,5', () => {
  const r = C.anilhas(50, BARRA, com(KG, {anilhas_kg: [10, 7.5]}));
  assert.deepEqual([r.lado, r.exata], [[7.5, 7.5], true]);
});

test('carga impossível mostra a mais próxima e as vizinhas', () => {
  const r = C.anilhas(103, BARRA, com(KG, {anilhas_kg: [20, 10, 5, 2.5]}));
  assert.deepEqual([r.exata, r.total, r.menor.total, r.maior.total], [false, 105, 100, 105]);
  assert.deepEqual(r.lado, [20, 20, 2.5]);
});

test('no empate fica a mais leve', () => {
  const r = C.anilhas(102.5, BARRA, com(KG, {anilhas_kg: [20, 10, 5, 2.5]}));
  assert.deepEqual([r.total, r.maior.total], [100, 105]);
});

test('carga menor que a barra, igual à barra e sem nenhuma anilha', () => {
  const a = C.anilhas(12, BARRA, KG);
  assert.deepEqual([a.total, a.lado, a.exata, a.menor, a.texto], [20, [], false, null, 'só a barra']);
  assert.equal(C.anilhas(20, BARRA, KG).exata, true);
  assert.equal(C.anilhas(0, LEG, KG).texto, 'sem anilhas');
});

test('só mostra anilhas em barra, Smith e máquina com anilhas', () => {
  assert.equal(C.anilhas(40, HALTER, KG), null);
  assert.equal(C.anilhas(40, MAQ, KG), null);
  assert.equal(C.anilhas(null, BARRA, KG), null);
  assert.equal(C.anilhas(100, LEG, KG).texto, '2 × 25 de cada lado');
});

test('em libras usa as anilhas em libras e guarda o total em quilos', () => {
  const r = C.anilhas(102.06, BARRA, LB);
  assert.deepEqual([r.lado, r.total, r.exata, r.un, r.totalKg], [[45, 45], 225, true, 'lb', 102.06]);
  const q = C.anilhas(C.paraKg(228, 'lb'), BARRA, LB);
  assert.deepEqual([q.exata, q.total], [false, 230]);
});

test('toda carga possível é montada certa: soma das anilhas, da barra e nenhuma mais próxima', () => {
  const p = com(KG, {anilhas_kg: [20, 7.5, 5, 1.25]}), pos = new Set([0]);
  for (let s = 0; s <= 24000; s += 125) if (pos.has(s)) [2000, 750, 500, 125].forEach(a => pos.add(s + a));
  for (let c = 2000; c <= 40000; c += 50) {
    const r = C.anilhas(c / 100, BARRA, p), soma = r.lado.reduce((a, b) => a + b, 0);
    assert.equal(r.total, 20 + 2 * soma);
    let menor = Infinity; pos.forEach(s => { menor = Math.min(menor, Math.abs(2000 + 2 * s - c)); });
    assert.equal(Math.round(Math.abs(r.total * 100 - c)), menor, c / 100 + ' kg');
  }
});

test('anilha quebrada e carga máxima não travam a conta', () => {
  const p = com(KG, {anilhas_kg: [25.01, 20, 15, 10, 5, 2.5, 1.25, 1.13, 0.5, 0.25]}), t = Date.now();
  assert.equal(C.anilhas(999, BARRA, p).total <= 1001, true);
  assert.ok(Date.now() - t < 500);
});

// ---------- aquecimento ----------
test('aquecimento padrão sai das porcentagens e cai em peso que dá para montar', () => {
  assert.deepEqual(C.aquecimento(100, BARRA, KG), [{pct: 50, reps: 8, kg: 50}, {pct: 70, reps: 4, kg: 70}, {pct: 85, reps: 2, kg: 85}]);
  assert.deepEqual(C.aquecimento(62.5, BARRA, com(KG, {anilhas_kg: [20, 10, 5]})).map(x => x.kg), [30, 40, 50], 'sem anilha pequena, arredonda para o que existe');
});

test('aquecimento vale para qualquer exercício com carga e some no peso do corpo', () => {
  assert.deepEqual(C.aquecimento(30, HALTER, KG).map(x => x.kg), [16, 22, 26]);
  assert.deepEqual(C.aquecimento(60, MAQ, KG).map(x => x.kg), [30, 40, 50]);
  assert.deepEqual(C.aquecimento(0, CORPO, KG), []);
  assert.deepEqual(C.aquecimento(null, BARRA, KG), []);
});

test('carga leve não repete peso nem chega à carga de trabalho', () => {
  assert.deepEqual(C.aquecimento(25, BARRA, KG).map(x => [x.kg, x.reps]), [[20, 8]]);
  assert.deepEqual(C.aquecimento(20, BARRA, KG), []);
  assert.deepEqual(C.aquecimento(5, MAQ, KG), []);
});

test('aquecimento da pessoa: porcentagens próprias, e 0% é a barra vazia', () => {
  const p = com(KG, {aquecimento: [{pct: 60, reps: 5}, {pct: 0, reps: 15}, {pct: 80, reps: 3}]});
  assert.deepEqual(C.aquecimento(100, BARRA, p).map(x => [x.kg, x.reps]), [[20, 15], [60, 5], [80, 3]]);
  assert.deepEqual(C.aquecimento(50, MAQ, p).map(x => [x.kg, x.reps]), [[30, 5], [40, 3]], 'sem barra, o 0% não existe');
  assert.deepEqual(C.aquecimento(100, BARRA, com(KG, {aquecimento: []})), []);
});

test('aquecimento em libras cai em anilha de libra', () => {
  assert.deepEqual(C.aquecimento(102.06, BARRA, LB).map(x => C.deKg(x.kg, 'lb')), [110, 155, 190]);
});

// ---------- preferências ----------
test('preferência ausente, estragada ou fora da faixa vira o padrão, sem quebrar', () => {
  const p = C.normaliza({unidade: 'pedra', barra_kg: -3, anilhas_kg: ['x', 20, 20, 0, 5], anilhas_lb: null, aquecimento: 'nada', descanso_padrao_segundos: 9999, som: 'sim', ultima_vez: 'ontem'});
  assert.deepEqual([p.unidade, p.barra_kg, p.anilhas_kg, p.anilhas_lb, p.descanso_padrao_segundos, p.som, p.ultima_vez], ['kg', 20, [20, 5], [45, 35, 25, 10, 5, 2.5], 90, true, 'qualquer']);
  assert.deepEqual(p.aquecimento, C.PADRAO.aquecimento);
  assert.deepEqual(C.normaliza(null), C.normaliza({}));
  assert.equal(C.normaliza({barra_kg: '15.00'}).barra_kg, 15, 'o banco pode devolver número como texto');
  assert.equal(C.normaliza({barra_kg: 0}).barra_kg, 0, 'zero vale: quem anota só as anilhas');
  assert.equal(C.normaliza({som: false}).som, false);
});

test('normalizar não deixa ninguém mudar o padrão por engano', () => {
  C.normaliza({}).anilhas_kg.push(99); C.normaliza({}).aquecimento[0].pct = 1;
  assert.ok(!C.PADRAO.anilhas_kg.includes(99)); assert.equal(C.PADRAO.aquecimento[0].pct, 50);
});

// ---------- última vez: mesma rotina ou qualquer treino ----------
test('última vez respeita a escolha entre a mesma rotina e qualquer treino', () => {
  contaNova(); const {T, N} = g, [a, b] = T.treinos(), te = T.prescricao(a.treino_id)[0];
  sessao(g, '2026-12-01', te, [[50, 10]]);
  sessao(g, '2026-12-05', Object.assign({}, te, {treino_id: b.treino_id, treino_exercicio_id: null}), [[60, 6]]);
  const q = o => C.ultimaVez(te.exercicio_id, a.treino_id, '2026-12-10', o);
  assert.deepEqual([q('qualquer').data, q('rotina').data], ['2026-12-05', '2026-12-01']);
  assert.equal(+q('rotina').series[0].carga_kg, 50);
  assert.equal(C.ultimaVez(te.exercicio_id, a.treino_id, '2026-12-01', 'rotina'), null, 'só conta o que veio antes');
  // editar o plano cria outra versão da rotina, com outro id e o mesmo nome: continua sendo a mesma rotina
  const nova = N.U.uuid(); N.grava('tb_treino', Object.assign({}, a, {treino_id: nova, nome: a.nome.toUpperCase()}));
  assert.equal(C.ultimaVez(te.exercicio_id, nova, '2026-12-10', 'rotina').data, '2026-12-01');
});
