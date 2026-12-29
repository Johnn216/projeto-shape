// Falhas da rodada 5 da auditoria: calorias depois da meta batida ou perto do peso mínimo, comemoração fora de hora e demora com dois anos de uso.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova, carregar} = require('./apoio');
const {N, T} = carregar(), U = N.U, INI = '2026-01-05', dia = n => U.addDias(INI, n);
const pesa = (d, v) => N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: Math.round(v * 10) / 10});
const come = (d, kcal) => N.grava('tb_refeicao', {refeicao_id: U.uuid(), data_refeicao: d, tipo_refeicao_id: 'almoco', descricao: 'x', kcal: Math.round(kcal), proteina_g: 110, carboidrato_g: 0, gordura_g: 0});
const kcalEm = (d, v) => N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'kcal', valor: v, vigente_desde: d, origem_meta_id: 'algoritmo', motivo: null});
const ELA = {peso_kg: 50, peso_meta_kg: 43, altura_cm: 160, data_nascimento: '1996-05-10', sexo_biologico_id: 'feminino'}, ELE = {peso_kg: 75, peso_meta_kg: 72, altura_cm: 175, data_nascimento: '1994-05-10', sexo_biologico_id: 'masculino'};
const pesoAviso = d => T.alertas(d).filter(a => a.regra === 'marco_peso');
function sorteio(s) { const r = () => (s = (s * 1103515245 + 12345) % 2147483648) / 2147483648; for (let i = 0; i < 9; i++) r(); return () => (r() + r() + r() - 1.5) * 2; }      // perto de uma curva normal, desvio 1
function conta(p) {
  contaNova(p); N.linhas('tb_medicao').slice().forEach(m => N.apaga('tb_medicao', m));
  N.linhas('tb_fase').slice().forEach(f => N.grava('tb_fase', Object.assign({}, f, {data_inicio: INI}))); N.linhas('tb_meta').slice().forEach(m => N.grava('tb_meta', Object.assign({}, m, {vigente_desde: INI})));
}
// Vive n dias comendo a meta que o app mostra e aceitando os ajustes. o: ativ (gasto), anota (parte que registra), extra(dia), falta (chance de não se pesar), ruido.
function vive(p, n, o, ver) {
  conta(p); const z = sorteio(o.seed || 7), homem = p.sexo_biologico_id === 'masculino', idade = 2026 - p.data_nascimento.slice(0, 4), gasto = w => (o.ativ || 1.5) * (10 * w + 6.25 * p.altura_cm - 5 * idade + (homem ? 5 : -161)); let w = p.peso_kg;
  for (let i = 0; i < n; i++) {
    const d = dia(i), aj = T.ajusteCalorias(d), k = T.meta('kcal', d); if (ver) ver(d, k, w, aj); if (aj) kcalEm(d, aj.sugerida);
    const real = k + (o.extra ? o.extra(d) : 0); come(d, real * (o.anota || 1)); w += (real - gasto(w)) / 7700; if (!o.falta || Math.abs(z()) > o.falta) pesa(d, w + (o.ruido || 0.4) * z());
  }
  return w;
}

test('5M1: meta abaixo do saudável e gasto menor que a fórmula: as calorias também descem, de 200 em 200, e o peso para', () => {
  for (const seed of [7, 14, 21]) { let desceu = 0; const w = vive(ELA, 210, {ativ: 1.25, seed}, (d, k, peso, aj) => { if (!aj) return; assert.ok(Math.abs(aj.sugerida - aj.atual) <= 200, aj.atual + ' para ' + aj.sugerida); if (aj.sugerida < aj.atual) { desceu++; assert.match(aj.motivo, /O peso subiu .*sem déficit/); } });
    assert.ok(desceu > 0, 'desce'); assert.ok(w < 53.5 && w > T.pesoMinimo(), 'peso no fim: ' + w.toFixed(1)); }
});
test('5M1: se o peso sobe mesmo assim, o app avisa', () => {
  conta(ELA); for (let i = 0; i < 60; i++) pesa(dia(i), 50 + i * 0.05); const a = pesoAviso(dia(59)); assert.equal(a.length, 1); assert.match(a[0].titulo, /2,\d kg acima de quando a meta começou/); assert.match(a[0].texto, /sem déficit/);
  conta(ELA); for (let i = 0; i < 60; i++) pesa(dia(i), 50); assert.deepEqual(pesoAviso(dia(59)), []);
  conta(Object.assign({}, ELA, {peso_kg: 44, peso_meta_kg: 44})); for (let i = 0; i < 60; i++) pesa(dia(i), 44 + i * 0.05); assert.ok(!pesoAviso(dia(59)).some(x => /acima/.test(x.titulo)), 'voltar ao peso saudável não é problema');
});
test('5M1: um déficit antigo grande é corrigido em passos, não de uma vez', () => {
  conta(ELA); N.linhas('tb_meta').filter(m => m.indicador_id === 'kcal').slice().forEach(m => N.grava('tb_meta', Object.assign({}, m, {valor: 1300}))); for (let i = 0; i < 40; i++) { pesa(dia(i), 50); come(dia(i), 1850); }
  assert.equal(T.ajusteCalorias(dia(39)).sugerida, 1500); kcalEm(dia(39), 1500); assert.equal(T.ajusteCalorias(dia(39)), null, 'no mesmo dia não'); assert.equal(T.ajusteCalorias(dia(41)).sugerida, 1700);
});
test('5M2: quem come o que o app pede e anota só 80% para de perder peso', () => {
  for (const seed of [7, 14, 21]) { const p = Object.assign({}, ELA, {peso_meta_kg: 47, altura_cm: 158}), w = vive(p, 210, {anota: 0.8, seed}); assert.ok(w > T.pesoMinimo() - 0.3, w.toFixed(1) + ' kg, mínimo ' + T.pesoMinimo()); }
});
test('5M2: enquanto o peso cai abaixo do saudável, o app não diz que está tudo na manutenção', () => {
  const p = Object.assign({}, ELA, {peso_meta_kg: 47, altura_cm: 158}); conta(p); for (let i = 0; i < 90; i++) { pesa(dia(i), 49 - i * 0.05); come(dia(i), 1000); } const d = dia(89), sp = T.semPerder(d), a = pesoAviso(d)[0]; assert.ok(sp.kcal && sp.cai);
  assert.equal(a.grav, 'atencao'); assert.match(a.texto, /continua caindo: coma mais/); assert.doesNotMatch(a.texto, /ficam na manutenção/);
  conta(p); for (let i = 0; i < 90; i++) { pesa(dia(i), 46.8 + (i % 2) * 0.4); come(dia(i), 1700); } assert.equal(T.semPerder(dia(89)).cai, false); assert.match(pesoAviso(dia(89))[0].texto, /manutenção/);
});
test('5M3: a meta foi batida e o peso voltou: o app para de comemorar e oferece os dois caminhos', () => {
  conta(ELE); const alto = [], k = T.meta('kcal', INI); let i = 0; for (let w = 75; w > 71.6; w -= 0.1) pesa(dia(i++), w); assert.match(pesoAviso(dia(i - 1))[0].titulo, /Meta de peso atingida: 72 kg/);
  for (let w = 71.6; w < 78; w += 0.08) { pesa(dia(i++), w); alto.push(pesoAviso(dia(i - 1))[0].titulo); }
  const d = dia(i - 1), a = pesoAviso(d)[0], p = T.peso(d); assert.match(a.titulo, /acima da meta que você atingiu/); assert.deepEqual([a.acao.tipo, a.acao.outra.tipo], ['nova_meta', 'manter']); assert.equal(p.longe, true); assert.ok(p.progresso < 1); assert.ok(T.marcos(d).every(m => !m.final || !m.atingido));
  assert.equal(alto.filter((t, j) => j && t.slice(0, 5) !== alto[j - 1].slice(0, 5)).length, 1, 'troca de aviso uma vez só'); assert.ok(T.meta('kcal', d) >= k, 'nada volta ao déficit sem o toque');
  const v = T.virada(d); assert.equal(v.longe, true); T.viraFase(d); assert.equal(+T.fase().peso_meta_kg, v.alvo); assert.ok(Math.abs(v.alvo - p.atual) <= 0.5, 'manter vale para o peso de agora'); assert.ok(!pesoAviso(U.addDias(d, 1)).some(x => /atingida/.test(x.titulo)));
});
test('5M3: oscilar perto da meta não apaga a conquista; no ganho, passar muito dela também avisa', () => {
  conta(ELE); for (let i = 0; i < 80; i++) pesa(dia(i), i < 40 ? 75 - i * 0.09 : 72 + (i % 9) * 0.2); assert.match(pesoAviso(dia(79))[0].titulo, /Meta de peso atingida: 72 kg/); assert.equal(T.peso(dia(79)).longe, false);
  conta(Object.assign({}, ELE, {peso_kg: 66, peso_meta_kg: 70})); for (let i = 0; i < 90; i++) pesa(dia(i), 66 + i * 0.1); const p = T.peso(dia(89)); assert.equal(p.longe, true); assert.equal(p.progresso, 1); assert.match(pesoAviso(dia(89))[0].titulo, /acima da meta que você atingiu/); assert.ok(T.marcos(dia(89)).find(m => m.final).atingido);
});
test('5L3: quem se pesa pouco não vê a meta mudar mais de 200 kcal de um dia para o outro', () => {
  for (const [p, o] of [[{peso_meta_kg: 47, altura_cm: 158}, {falta: 0.7}], [{peso_kg: 44, peso_meta_kg: 44}, {ruido: 0.8}]]) for (const seed of [7, 14, 21, 28, 35, 42]) {
    let antes = null; vive(Object.assign({}, ELA, p), 210, Object.assign({seed}, o), (d, k) => { if (antes != null) assert.ok(Math.abs(k - antes) <= 200, d + ': ' + antes + ' para ' + k + ', caso ' + seed); antes = k; });
  }
});
test('5M5: com dois anos de uso a média de 7 dias não é refeita a cada chamada, e muda na hora com uma pesagem nova', () => {
  conta(ELE); for (let i = 0; i < 730; i++) pesa(dia(i), 75 + (i % 3) * 0.2); const d = dia(729), a = T.peso(d); assert.equal(a.serie, T.peso(d).serie, 'a mesma conta'); a.atual = 0; assert.ok(T.peso(d).atual > 70, 'quem recebe não estraga a conta guardada');
  const lento = i => { const xs = a.serie.slice(Math.max(0, i - 6), i + 1).map(x => x.peso); return xs.reduce((s, x) => s + x, 0) / xs.length; }; [0, 3, 6, 400, 729].forEach(i => assert.ok(Math.abs(a.serie[i].media - lento(i)) < 1e-9));
  const antes = T.peso(d).atual; pesa(d, 81); assert.ok(T.peso(d).atual > antes + 0.7); const m = T.medicoes('peso_kg'); m.pop(); assert.equal(T.medicoes('peso_kg').length, m.length + 1, 'a lista devolvida é uma cópia');
});
