// A sugestão de calorias contra a balança, em todas as combinações: fase, quanto a pessoa anota, se come o que o app pede e o que o peso faz (falhas 5M2 e 6G1 da auditoria).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova, carregar} = require('./apoio');
const {N, T} = carregar(), U = N.U, INI = '2026-01-05', dia = n => U.addDias(INI, n), kcalPorKg = 7700;
const PESSOAS = {
  ganha: {peso_kg: 66, peso_meta_kg: 72, altura_cm: 180, data_nascimento: '2004-06-15', sexo_biologico_id: 'masculino'}, ganhaMagra: {peso_kg: 50, peso_meta_kg: 54, altura_cm: 163, data_nascimento: '2002-06-15', sexo_biologico_id: 'feminino'},
  perde: {peso_kg: 95, peso_meta_kg: 80, altura_cm: 178, data_nascimento: '1990-06-15', sexo_biologico_id: 'masculino'}, perdeEla: {peso_kg: 75, peso_meta_kg: 62, altura_cm: 165, data_nascimento: '1990-06-15', sexo_biologico_id: 'feminino'},
  mantem: {peso_kg: 72, peso_meta_kg: 72, altura_cm: 175, data_nascimento: '1990-06-15', sexo_biologico_id: 'masculino'}};
const pesa = (d, v) => ({medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: Math.round(v * 10) / 10}), come = (d, kcal) => ({refeicao_id: U.uuid(), data_refeicao: d, tipo_refeicao_id: 'almoco', descricao: 'x', kcal: Math.round(kcal), proteina_g: 110, carboidrato_g: 0, gordura_g: 0});
const kcalEm = (d, v) => N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'kcal', valor: v, vigente_desde: d, origem_meta_id: 'algoritmo', motivo: null});
const basal = (p, w) => 10 * w + 6.25 * p.altura_cm - 5 * (2026 - p.data_nascimento.slice(0, 4)) + (p.sexo_biologico_id === 'feminino' ? -161 : 5), sinalDe = p => Math.sign(p.peso_meta_kg - p.peso_kg);
function conta(p) {
  contaNova(p); N.linhas('tb_medicao').slice().forEach(m => N.apaga('tb_medicao', m));
  N.linhas('tb_fase').slice().forEach(f => N.grava('tb_fase', Object.assign({}, f, {data_inicio: INI}))); N.linhas('tb_meta').slice().forEach(m => N.grava('tb_meta', Object.assign({}, m, {vigente_desde: INI})));
}
function sorteio(s) { const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; for (let i = 0; i < 9; i++) r(); return () => (r() + r() + r() - 1.5) * 2; }
// Vive n dias. come = parte do pedido que a pessoa come; anota = parte do que come que ela registra. Aceita todo ajuste.
function vive(p, n, o) {
  conta(p); const z = sorteio(o.seed || 7), ajustes = [], ws = []; let w = p.peso_kg;
  for (let i = 0; i < n; i++) {
    const d = dia(i), aj = T.ajusteCalorias(d); ws.push(w); if (aj) { ajustes.push({i, de: aj.atual, para: aj.sugerida, pct: i >= 14 ? (w - ws[i - 14]) / w * 50 : 0, tmb: basal(p, w)}); kcalEm(d, aj.sugerida); }
    const real = T.meta('kcal', d) * (o.come || 1); N.grava('tb_refeicao', come(d, real * (o.anota || 1) * (1 + 0.05 * z()))); w += (real - basal(p, w) * (o.ativ || 1.5)) / kcalPorKg; N.grava('tb_medicao', pesa(d, w + 0.4 * z()));
  }
  return {w, ajustes};
}
const txt = a => 'dia ' + a.i + ': ' + a.de + ' para ' + a.para + ', peso ' + a.pct.toFixed(2) + '% por semana';

test('com o peso subindo, parado ou caindo e qualquer anotação, a sugestão nunca vai contra a balança', () => {
  let vistos = 0, sobe = 0, desce = 0;
  for (const nome in PESSOAS) for (const anota of [0.5, 0.6, 0.7, 0.8, 0.9, 1, 1.1, 1.2]) for (const pct of [-1.4, -0.75, -0.3, 0, 0.3, 0.75, 1.2]) for (const n of [30, 60]) {
    const p = PESSOAS[nome], s = sinalDe(p); conta(p); const k = T.meta('kcal', INI), porDia = pct / 700 * p.peso_kg; N.gravaLote([['tb_medicao', Array.from({length: n}, (_, i) => pesa(dia(i), p.peso_kg + porDia * i))], ['tb_refeicao', Array.from({length: n}, (_, i) => come(dia(i), k * anota))]]);
    const d = dia(n - 1), aj = T.ajusteCalorias(d); if (T.peso(d).bateu) continue; vistos++; if (!aj) continue; const dif = aj.sugerida - aj.atual, onde = [nome, 'anota ' + anota, pct + '%', n + ' dias', aj.atual + ' para ' + aj.sugerida].join(', '); assert.ok(Math.abs(dif) <= 200, onde); if (dif > 0) sobe++; else desce++;
    if (s > 0) assert.ok(dif > 0 ? pct < 0.375 : pct > 0.375, onde); else if (s < 0) assert.ok(dif > 0 ? pct <= -0.75 || aj.atual < basal(p, p.peso_kg) : pct > -0.9, onde); else assert.ok(dif > 0 ? pct < 0 : pct > 0, onde);
  }
  assert.ok(vistos > 400 && sobe > 20 && desce > 20, [vistos, sobe, desce].join(' '));
});
test('quem come o que o app pede chega ao mesmo lugar, anote tudo ou só metade', () => {
  for (const nome in PESSOAS) for (const ativ of [1.35, 1.5, 1.7]) {
    const p = PESSOAS[nome], s = sinalDe(p), tudo = vive(p, 182, {ativ}); for (const anota of [0.5, 0.7, 0.85]) { const r = vive(p, 182, {anota, ativ}), onde = nome + ', gasto ' + ativ + ', anota ' + anota + ': ' + r.w.toFixed(1) + ' e ' + tudo.w.toFixed(1); assert.ok(Math.abs(r.w - tudo.w) < p.peso_kg * 0.06, onde); if (s) assert.ok(s * (r.w - p.peso_kg) > 1, onde); }
  }
});
test('no caminho, comendo o pedido, mais ou menos, nenhum ajuste vai contra o peso real', () => {
  for (const nome in PESSOAS) for (const comeu of [0.85, 1, 1.15]) for (const anota of [0.5, 0.75, 1, 1.2]) {
    const s = sinalDe(PESSOAS[nome]), r = vive(PESSOAS[nome], 154, {come: comeu, anota, seed: 14}); for (const a of r.ajustes) { const onde = [nome, 'come ' + comeu, 'anota ' + anota, txt(a)].join(', '); assert.ok(Math.abs(a.para - a.de) <= 200, onde);
      if (s > 0 && a.para < a.de) assert.ok(a.pct > 0.1, onde); if (s < 0 && a.para < a.de) assert.ok(a.pct > -1, onde); if (s < 0 && a.para > a.de) assert.ok(a.pct < -0.3 || a.de < a.tmb, onde); }
  }
});
test('quem ganha rápido demais e anota tudo ainda recebe a descida', () => {
  for (const nome of ['ganha', 'ganhaMagra']) for (const seed of [7, 14, 21]) { const r = vive(PESSOAS[nome], 90, {ativ: 1.2, seed}); assert.ok(r.ajustes.some(a => a.para < a.de), nome + ' ' + seed + ': ' + r.ajustes.map(txt).join('; ')); }
});
test('6G1: 50 kg, meta 54, anota 70%: ganha peso em vez de perder; definir outra meta não derruba as calorias', () => {
  for (const seed of [7, 14, 21]) { const r = vive(PESSOAS.ganhaMagra, 200, {anota: 0.7, seed}); assert.ok(r.w > 52, r.w.toFixed(1)); const d = dia(199), g = T.gasto(d); assert.ok(g.tdee > 1700 && g.anotado < 1650, JSON.stringify([g.tdee, g.anotado])); assert.ok(T.previaMeta(58, d).kcal > g.tdee); }
});
test('6M1: abaixo do peso saudável no ganho, o app avisa, e insiste se o peso não sobe', () => {
  const p = {peso_kg: 50, peso_meta_kg: 53, altura_cm: 175, data_nascimento: '2000-05-10', sexo_biologico_id: 'masculino'}, aviso = d => T.alertas(d).filter(a => /abaixo do saudável/.test(a.titulo)), poe = f => { conta(p); for (let i = 0; i < 40; i++) N.grava('tb_medicao', pesa(dia(i), f(i))); };
  poe(i => 50 - i * 0.05); let a = aviso(dia(39)); assert.equal(a.length, 1); assert.equal(a[0].grav, 'atencao'); assert.match(a[0].texto, /56,7 kg.*não está subindo.*médico ou nutricionista/); assert.notEqual(a[0].chave, aviso(dia(32))[0].chave, 'volta na outra semana');
  poe(i => 50 + i * 0.04); a = aviso(dia(39)); assert.equal(a[0].grav, 'info'); assert.match(a[0].texto, /está subindo: siga assim/); assert.equal(a[0].chave, aviso(dia(32))[0].chave, 'um recado só');
  poe(i => Math.min(53.3, 50 + i * 0.15)); a = T.alertas(dia(39)).find(x => /Meta de peso atingida/.test(x.titulo)); assert.match(a.texto, /peso saudável começa em 56,7 kg: vale seguir com uma meta maior/);
});
test('6L2: uma pesagem digitada errada não muda média, gasto nem sugestão; mudança de verdade entra', () => {
  conta(PESSOAS.perde); for (let i = 0; i < 40; i++) { N.grava('tb_medicao', pesa(dia(i), 95 - i * 0.09)); N.grava('tb_refeicao', come(dia(i), 2100)); } const d = dia(40), foto = () => JSON.stringify([T.peso(d).atual, T.gasto(d).tdee, T.ajusteCalorias(d), T.meta('kcal', d)]), antes = foto();
  const e = N.grava('tb_medicao', pesa(d, 30)); assert.equal(foto(), antes); assert.equal(T.pesoEstranho(d), true); assert.equal(T.medicoes('peso_kg').pop().valor, 30, 'continua na lista'); N.grava('tb_medicao', Object.assign({}, e, {valor: 90.5})); assert.equal(T.pesoEstranho(d), false); assert.notEqual(foto(), antes);
  conta(PESSOAS.perde); for (let i = 0; i < 10; i++) N.grava('tb_medicao', pesa(dia(i), 95)); for (let i = 0; i < 5; i++) N.grava('tb_medicao', pesa(dia(100 + i), 78)); assert.ok(Math.abs(T.peso(dia(104)).atual - 78) < 0.1, 'voltar depois de meses com outro peso vale');
});
test('7M1: quem anota mais do que come não é mandado comer mais com o peso já subindo', () => {
  // 28 dias parado e 28 subindo: a janela longa ainda mostra pouco, a dos últimos 28 dias já mostra a subida.
  const historia = (nome, antes, depois, anota) => { const p = PESSOAS[nome]; conta(p); const k = T.meta('kcal', INI); let w = p.peso_kg; for (let i = 0; i < 63; i++) { N.grava('tb_medicao', pesa(dia(i), w + (i % 2 ? 0.2 : -0.2))); N.grava('tb_refeicao', come(dia(i), k * anota)); w += (i < 35 ? antes : depois) / 700 * p.peso_kg; } return T.ajusteCalorias(dia(63)); };
  for (const anota of [1.1, 1.2, 1.3]) { for (const nome of ['ganha', 'ganhaMagra']) { const a = historia(nome, 0, 0.6, anota); assert.ok(!a || a.sugerida < a.atual, nome + ' ' + anota + ' ' + JSON.stringify(a)); } const m = historia('mantem', -0.7, 0.3, anota); assert.ok(!m || m.sugerida < m.atual, 'mantem ' + anota + ' ' + JSON.stringify(m)); }
  // A trava não segura quem precisa comer mais: peso parado ou caindo, anotando só parte ou tudo.
  for (const anota of [0.6, 0.8, 1]) { for (const nome of ['ganha', 'ganhaMagra']) { const a = historia(nome, 0, 0, anota); assert.ok(a && a.sugerida > a.atual, nome + ' ' + anota + ' ' + JSON.stringify(a)); } const m = historia('mantem', -0.3, -0.3, anota); assert.ok(m && m.sugerida > m.atual, 'mantem ' + anota + ' ' + JSON.stringify(m)); }
});
test('7L2: a pesagem digitada errada também fica fora da força da barra fixa', () => {
  conta(PESSOAS.mantem); assert.equal(T.pesoRef(), 72, 'sem pesagem, vale o peso inicial'); for (let i = 0; i < 12; i++) N.grava('tb_medicao', pesa(dia(i), 75)); N.grava('tb_medicao', pesa(dia(12), 45)); assert.equal(T.pesoRef(), 75); N.grava('tb_medicao', pesa(dia(13), 74)); assert.equal(T.pesoRef(), 74);
});
// 8M1: come o que a tela pede (ou parte), se pesa a cada `cada` dias e anota a comida só em `anota` dos dias. ciclo = água do ciclo menstrual, 0,9 kg para cada lado.
function semDiario(p, n, o) {
  conta(p); const z = sorteio(o.seed || 7), ws = [], ajustes = []; let w = p.peso_kg;
  for (let i = 0; i < n; i++) {
    const d = dia(i), aj = T.ajusteCalorias(d); ws.push(w); if (aj) { ajustes.push({i, de: aj.atual, para: aj.sugerida, pct: i >= 28 ? (w - ws[i - 28]) / w * 25 : 0, motivo: aj.motivo}); kcalEm(d, aj.sugerida); }
    const real = T.meta('kcal', d) * (o.come || 1); if (o.anota && i % 10 < o.anota * 10) N.grava('tb_refeicao', come(d, real)); w += (real - basal(p, w) * o.ativ) / kcalPorKg;
    if (i % (o.cada || 1) === 0) N.grava('tb_medicao', pesa(d, w + 0.4 * z() + (o.ciclo ? 0.9 * Math.sin((i + (o.seed || 7)) / 28 * 2 * Math.PI) : 0) + (o.agua ? o.agua(i) : 0)));
  }
  return {w, ajustes, ws, gasto: basal(p, w) * o.ativ, pede: T.meta('kcal', dia(n - 1))};
}
const ELA = {altura_cm: 163, data_nascimento: '1994-05-10', sexo_biologico_id: 'feminino'}, MANTEM_ELA = Object.assign({peso_kg: 52, peso_meta_kg: 52}, ELA), PERDE_ELA = Object.assign({peso_kg: 56, peso_meta_kg: 51}, ELA), MAGRA = Object.assign({peso_kg: 47, peso_meta_kg: 47}, ELA);
test('8M1: quem se pesa e quase não anota a comida para de perder peso quando não quer perder', () => {
  for (const [anota, ativ, cada, ciclo] of [[0, 1.65, 1, false], [0, 1.8, 1, true], [0, 1.8, 3, false], [0.3, 1.8, 3, true]]) {
    const onde = 'anota ' + anota + ', gasto ' + ativ + ', pesa a cada ' + cada + (ciclo ? ', com ciclo' : ''), o = {anota, ativ, cada, ciclo};
    const m = semDiario(MANTEM_ELA, 240, o); assert.ok(m.w > 48.3, 'mantém: ' + onde + ' ' + m.w.toFixed(1)); assert.ok(m.ws[210] - m.w < 0.5, 'mantém, no fim: ' + onde); for (const a of m.ajustes) assert.ok(Math.abs(a.para - a.de) <= 200 && (a.para > a.de ? a.pct < 0.1 : a.pct > -0.1), onde + ', ' + txt(a));
    const e = semDiario(PERDE_ELA, 240, o); assert.ok(e.w > 48.3, 'chegou à meta: ' + onde + ' ' + e.w.toFixed(1)); const b = semDiario(MAGRA, 240, o); assert.ok(b.w > 43 && b.ws[210] - b.w < 0.7, 'magra: ' + onde + ' ' + b.w.toFixed(1));
  }
  const semana = semDiario(MANTEM_ELA, 240, {ativ: 1.8, cada: 7}); assert.ok(semana.w > 47.5, 'uma pesagem por semana: ' + semana.w.toFixed(1));
  const m = semDiario(MANTEM_ELA, 240, {ativ: 1.8}); assert.match(m.ajustes[0].motivo, /calorias da meta e pela variação do peso em \d+ dias/); assert.equal(T.gasto(dia(239)).base, 'balanca');
});
test('8M1: a balança sozinha não baixa a dieta de quem não anota, nem sobe com o peso parado', () => {
  for (const ciclo of [false, true]) for (const cada of [1, 3, 7]) for (const come of [1, 1.2]) for (const seed of [7, 14]) {
    const onde = [ciclo, cada, come, seed].join(' '), a = semDiario(MANTEM_ELA, 112, {ativ: 1.25, ciclo, cada, come, seed}), k = T.metaLinha('kcal', INI).valor; assert.ok(a.pede >= k, onde + ' ' + a.pede + ' ' + k); assert.ok(a.ajustes.every(x => x.para > x.de || x.para >= k), onde);
    if (!ciclo && come === 1) assert.equal(semDiario(PESSOAS.mantem, 112, {ativ: 1.5, cada, seed}).ajustes.length, 0, 'parado ' + onde);
  }
  conta(MANTEM_ELA); for (let i = 0; i < 60; i += 14) N.grava('tb_medicao', pesa(dia(i), 52 - i * 0.04)); assert.equal(T.gasto(dia(60)).base, 'formula', 'cinco pesagens em dois meses não bastam');
});
// 9M1: a balança mexe sem o corpo mudar. Quem gasta o que a fórmula diz e come o pedido não precisa de ajuste nenhum.
const ELA58 = Object.assign({}, MANTEM_ELA, {peso_kg: 58, peso_meta_kg: 58}), ELE75 = {peso_kg: 75, peso_meta_kg: 75, altura_cm: 177, data_nascimento: '1994-05-10', sexo_biologico_id: 'masculino'};
const AGUA = {ciclo: f => i => 1.5 * Math.sin((i + f) / 28 * 2 * Math.PI), gripe: () => i => i >= 60 && i < 70 ? -2.5 * Math.sin((i - 60) / 10 * Math.PI) : 0, creatina: () => i => i < 60 ? 1.5 : Math.max(0, 1.5 - (i - 60) * 0.1), balancaNova: () => i => i < 70 ? 1.2 : 0};
test('9M1: água do ciclo, gripe, creatina e balança nova não viram "coma mais"', () => {
  for (const p of [ELA58, ELE75]) for (const nome in AGUA) for (const cada of [1, 7]) for (const seed of [7, 16]) {
    const r = semDiario(p, 130, {ativ: 1.5, cada, seed, agua: AGUA[nome](seed)}); assert.equal(r.ajustes.length, 0, [p.peso_kg, nome, 'pesa a cada ' + cada, seed].join(', ') + ': ' + r.ajustes.map(txt).join('; ')); assert.equal(T.gasto(dia(129)).base, 'formula');
  }
});
test('9M1: a subida pedida pela balança é desfeita quando o peso volta, e para na fórmula', () => {
  const historia = (peso, sobe, cada) => { conta(ELA58); const k = +T.metaLinha('kcal', INI).valor; kcalEm(dia(60), k + sobe); for (let i = 0; i < 110; i += cada) N.grava('tb_medicao', pesa(dia(i), peso(i))); return {k, a: T.ajusteCalorias(dia(110))}; };
  for (const cada of [1, 7]) {
    let {k, a} = historia(i => i < 60 ? 58 - i * 0.03 : 56.2 + (i - 60) * 0.07, 150, cada); assert.ok(a && a.sugerida < a.atual && a.sugerida >= k, 'voltou e passou, a cada ' + cada + ' ' + JSON.stringify(a)); assert.match(a.motivo, /O peso voltou e passou dos 58 kg/);
    ({k, a} = historia(i => i < 60 ? 58 - i * 0.03 : 56.2 + (i - 60) * 0.03, 150, cada)); assert.equal(a, null, 'ainda voltando ' + JSON.stringify(a));
    ({k, a} = historia(i => 58 + i * 0.03, 0, cada)); assert.equal(a, null, 'sem subida para desfazer, não baixa da fórmula');
  }
  const r = semDiario(Object.assign({}, ELA58), 1, {ativ: 1.5}), k = r.pede; conta(ELA58); kcalEm(dia(1), k + 200); let w = 58.6, z = sorteio(7), ultimo;
  for (let i = 0; i < 200; i++) { const d = dia(i), a = i > 1 && T.ajusteCalorias(d); if (a) { assert.ok(a.sugerida < a.atual); kcalEm(d, a.sugerida); } ultimo = T.meta('kcal', d); w += (ultimo - basal(ELA58, w) * 1.5) / kcalPorKg; N.grava('tb_medicao', pesa(d, w + 0.4 * z())); }
  assert.ok(ultimo <= k + 50 && w < 60.5, ultimo + ' kcal, ' + w.toFixed(1) + ' kg');
});
test('9M1: parado abaixo do peso saudável, quem não anota recebe mais comida', () => {
  conta(MANTEM_ELA); const k = +T.metaLinha('kcal', INI).valor; kcalEm(dia(80), k + 350); for (let i = 0; i < 170; i++) N.grava('tb_medicao', pesa(dia(i), 52 - Math.min(i, 80) * 0.04)); const a = T.ajusteCalorias(dia(170)); assert.ok(a && a.sugerida > a.atual && a.sugerida - a.atual <= 200, JSON.stringify(a));
});
test('9M1: quem se pesa uma vez por semana também é avisado de que saiu do peso', () => {
  const aviso = (cada, peso) => { conta(ELA58); for (let i = 0; i < 71; i += cada) N.grava('tb_medicao', pesa(dia(i), peso(i))); return T.alertas(dia(70)).find(a => /do que você quer manter/.test(a.titulo)); };
  let a = aviso(7, i => 58 + i * 0.05); assert.match(a.titulo, /acima do que/); assert.match(a.texto, /média das últimas pesagens está em 61,2 kg/); assert.match(aviso(1, i => 58 + i * 0.05).texto, /média dos últimos 7 dias/);
  assert.equal(aviso(7, i => i === 70 ? 61 : 58), undefined, 'uma pesagem alta sozinha não avisa'); assert.match(aviso(7, i => 58 - i * 0.05).titulo, /abaixo do que/);
  N.linhas('tb_fase').slice().forEach(l => N.apaga('tb_fase', l)); assert.equal(T.peso(dia(70)).fase || null, null); assert.ok(Array.isArray(T.alertas(dia(70))), 'conta com pesagens e sem meta de peso'); assert.doesNotThrow(() => [T.gasto(dia(70)), T.ajusteCalorias(dia(70))]);
});
test('14M2: quem está abaixo do peso saudável e ganhando não é mandado comer menos', () => {
  const p = {peso_kg: 46, peso_meta_kg: 54, altura_cm: 165, data_nascimento: '2004-06-06', sexo_biologico_id: 'feminino'}, poe = f => { conta(p); const k = T.meta('kcal', INI); for (let i = 0; i < 63; i++) { N.grava('tb_medicao', pesa(dia(i), f(i) + [0.1, -0.1, 0.2, -0.2, 0, 0.1, -0.1][i % 7])); N.grava('tb_refeicao', come(dia(i), k)); } };
  for (const [nome, f] of [['0,45 kg por semana', i => 46 + i * 0.45 / 7], ['0,6 kg por semana', i => 46 + i * 0.6 / 7], ['água do ciclo', i => 46 + (i % 28 >= 20 ? 0.9 * (i % 28 - 20) / 7 : i % 28 < 3 ? 0.5 : 0)]]) {
    poe(f); let magra = 0; for (let i = 14; i < 63; i++) { const d = dia(i), w = T.peso(d); if (!w.abaixo) continue; magra++; const a = T.ajusteCalorias(d), onde = nome + ', dia ' + i; assert.ok(!a || a.sugerida > a.atual, onde + ' ' + JSON.stringify(a)); assert.notEqual(w.status, 'rapido', onde); assert.equal(T.alertas(d).filter(x => /rápido demais/.test(x.titulo)).length, 0, onde); } assert.ok(magra > 30, nome);
  }
  // No peso saudável a descida continua valendo.
  const s = {peso_kg: 60, peso_meta_kg: 66, altura_cm: 165, data_nascimento: '2004-06-06', sexo_biologico_id: 'feminino'}; conta(s); const k = T.meta('kcal', INI); for (let i = 0; i < 40; i++) { N.grava('tb_medicao', pesa(dia(i), 60 + i * 0.1)); N.grava('tb_refeicao', come(dia(i), k)); } const a = T.ajusteCalorias(dia(40)); assert.ok(a && a.sugerida < a.atual, JSON.stringify(a));
});
