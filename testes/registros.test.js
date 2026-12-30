// Registros do dia (site/js/registros.js): a frase que anota tudo, as horas do sono, o ritmo da água e a comparação entre sono e força.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova} = require('./apoio');
const g = contaNova(); if (!g.RD) vm.runInThisContext(ler('js/registros.js'), {filename: 'site/js/registros.js'});
const {RD, N, T} = g, U = N.U, H = '2026-12-28';
const le = (txt, o) => RD.le(txt, Object.assign({hoje: H, copos: [200, 500]}, o)), curto = r => r.itens.map(i => i.tipo === 'agua' ? 'agua ' + i.ml : i.tipo === 'cardio' ? i.id + ' ' + i.min : i.tipo === 'sono' ? 'sono ' + i.horas + (i.deitou != null ? ' ' + RD.hhmm(i.deitou) + '-' + RD.hhmm(i.acordou) : '') : i.ind + ' ' + i.valor).sort();
const FRASES = {
  'peso 82,4': ['peso_kg 82.4'], 'pesei 82.4kg': ['peso_kg 82.4'], '82,4 kg': ['peso_kg 82.4'], 'Balança: 82': ['peso_kg 82'],
  '2 copos': ['agua 400'], 'um copo de água': ['agua 200'], 'bebi 500ml': ['agua 500'], '1,5 litro de água': ['agua 1500'], 'água 2': ['agua 2000'], 'água 300': ['agua 300'], 'meio litro': ['agua 500'], '2 garrafas': ['agua 1000'], '3 copos de 300 ml': ['agua 900'], '1.500 ml': ['agua 1500'], '2 litros e meio': ['agua 2500'], '1 copo, 500 ml': ['agua 700'],
  '8 mil passos': ['passos 8000'], '8.432 passos': ['passos 8432'], 'passos 7500': ['passos 7500'], '7,5 mil passos': ['passos 7500'],
  'dormi 7h30': ['sono 7.5'], 'dormi 7,5': ['sono 7.5'], 'dormi 7 horas e meia': ['sono 7.5'], '8 horas de sono': ['sono 8'], 'sono 6h45': ['sono 6.75'],
  'dormi das 23h às 6h30': ['sono 7.5 23:00-6:30'], 'deitei 23:10 e acordei 6:40': ['sono 7.5 23:10-6:40'], 'dormi 0h às 8h': ['sono 8 0:00-8:00'], 'dormi de 23:30 a 7': ['sono 7.5 23:30-7:00'], 'dormi das 8h às 15h': ['sono 7 8:00-15:00'],
  'corri 30 min': ['corrida 30'], '40 min de bike': ['bike 40'], 'caminhei 1h': ['caminhada 60'], '1h20 de caminhada': ['caminhada 80'],
  'cintura 88,5 cm': ['cintura_cm 88.5'], 'cintura 88 e pescoço 39': ['cintura_cm 88', 'pescoco_cm 39'],
  'peso 82,4, dormi das 23h às 6h30, 8 mil passos, corri 30 min e bebi 2 copos': ['agua 400', 'corrida 30', 'passos 8000', 'peso_kg 82.4', 'sono 7.5 23:00-6:30']
};
test('a frase entende o jeito de falar de cada registro, sem sobrar pedaço', () => { for (const [f, esperado] of Object.entries(FRASES)) { const r = le(f); assert.deepEqual(curto(r), esperado, f); assert.equal(r.resto, '', f + ' sobrou: ' + r.resto); assert.equal(r.dia, H, f); assert.ok(r.itens.every(i => !i.erro), f); } });
test('a frase não inventa: o que não é registro sobra, e bebida que não é água não vira água', () => {
  for (const f of ['', 'oi', 'supino 80', '2 litros de cerveja', '300 ml de leite', 'treino bom', '82', '-5', '12/12']) assert.deepEqual(curto(le(f)), [], f);
  assert.match(le('500 ml de leite').resto, /leite/); assert.match(le('peso 82 e supino 80').resto, /supino/); assert.equal(le('peso 820').itens[0].erro, 'fora da faixa'); assert.equal(le('99 mil passos e 900 mil passos').itens.some(i => i.valor === 900000 && !i.erro), false);
});
test('a frase aceita outro dia, só para trás e só data que existe', () => {
  assert.equal(le('ontem 2 copos').dia, '2026-12-27'); assert.equal(le('anteontem dormi 8h').dia, '2026-12-26'); assert.equal(le('dia 24/12 peso 82').dia, '2026-12-24'); assert.equal(le('30/12 peso 82').dia, '2025-12-30');
  assert.ok(le('ontem peso 82, 2 copos').itens.every(i => i.dia === '2026-12-27'));
});
test('a frase não confunde outra bebida, hora de deitar, fração nem minutos de outra coisa', () => {
  const casos = {'2 copos de cerveja': [], 'cerveja 500 ml': [], 'suco 300 ml, 2 copos': ['agua 400'], 'café 200 ml e 1 copo de água': ['agua 200'], 'tomei 1,5 litro de refrigerante': [], 'garrafas de vinho': [],
    'dormi às 23h': [], 'dormi bem, 2 copos': ['agua 400'], 'dormi 20h': [], 'dormi 8h 10 copos': ['agua 2000', 'sono 8'], 'dormi 7h e 30 min de bike': ['bike 30', 'sono 7'], 'dormi 7h e 30 min': ['sono 7.5'],
    'bebi 0,4 ml': [], '0,3 ml e 2 copos': ['agua 400'], 'bebi 1/2 copo': ['agua 100'], '3/4 litro': ['agua 750'], '1/2 garrafa de água': ['agua 250']};
  for (const [f, e] of Object.entries(casos)) { const r = le(f); assert.deepEqual(curto(r), e, f); assert.equal(r.dia, H, f); }
});
test('a frase com dois dias, ou com data que não existe, não anota nada e diz por quê', () => {
  for (const f of ['ontem dormi 8h, hoje peso 82', 'ontem 2 copos, anteontem 3 copos', '24/12 peso 82, 25/12 peso 81']) { const r = le(f); assert.deepEqual(r.itens, [], f); assert.match(r.aviso, /um dia por vez/i, f); }
  for (const f of ['31/02 peso 82', '45/12 peso 82', '01/01/2027 peso 82']) { const r = le(f); assert.deepEqual(r.itens, [], f); assert.match(r.aviso, /data/, f); } assert.equal(le('hoje peso 82').itens.length, 1);
});
test('o que foi recusado volta escrito, e só ele', () => { const r = le('2 copos, peso 820, supino 80'); assert.deepEqual(r.itens.map(i => [!!i.erro, i.txt]), [[false, '2 copos'], [true, 'peso 820']]); assert.equal(r.resto, 'supino 80'); });
test('texto torto ou enorme não trava nem dá erro', () => { const t0 = Date.now(); for (const f of ['1'.repeat(200), 'h'.repeat(200), 'dormi '.repeat(33), '1 h '.repeat(50), ','.repeat(200), '9:9:9:9', '<b>2 copos</b>', '1,1,1,1,1,1 ml']) le(f); assert.ok(Date.now() - t0 < 500); });

test('duas horas do relógio viram uma noite: passa da meia-noite, dorme de dia, e mais de 16 h não vale', () => {
  assert.deepEqual(RD.juntaHoras('23:00', '06:30'), {deitou: 660, acordou: 1110, horas: 7.5}); assert.deepEqual(RD.juntaHoras('00:30', '08:00'), {deitou: 750, acordou: 1200, horas: 7.5}); assert.deepEqual(RD.juntaHoras('08:00', '15:00'), {deitou: 1200, acordou: 1620, horas: 7});
  for (const [a, b] of [['07:00', '06:59'], ['07:00', '07:00'], ['', '07:00'], ['25:00', '07:00'], ['23:70', '7:00']]) assert.equal(RD.juntaHoras(a, b), null, a + ' ' + b);
  for (let i = 0; i < 1440; i += 7) for (let j = 0; j < 1440; j += 11) { const h = x => Math.floor(x / 60) + ':' + U.pad(x % 60), r = RD.juntaHoras(h(i), h(j)); if (r) { assert.ok(r.deitou >= 0 && r.acordou <= 2160 && r.acordou > r.deitou && r.horas <= 16); assert.equal(RD.hhmm(r.deitou), h(i)); assert.equal(RD.hhmm(r.acordou), h(j)); } }
});
test('o ritmo da água espalha a meta pelo dia da pessoa', () => {
  assert.equal(RD.ritmo(3, 3, 1500).meta, true); assert.equal(RD.ritmo(0, 3, 1140).ok, true, 'ao acordar ninguém está atrasado'); assert.equal(RD.ritmo(0.2, 3, 1700).ok, false); assert.equal(RD.ritmo(0, 0, 1700), null);
  const cedo = RD.ritmo(1, 3, 1500, 1020, 600), tarde = RD.ritmo(1, 3, 1500, 1320, 840); assert.ok(cedo.falta > tarde.falta, 'quem acorda antes já devia ter bebido mais'); let ant = -1; for (let m = 720; m < 2160; m += 10) { const f = RD.ritmo(0, 3, m).falta; assert.ok(f >= ant && f <= 3); ant = f; }
});

const poe = (ind, dia, v) => N.grava('tb_medicao', {medicao_id: U.uuid(), data_medicao: dia, indicador_id: ind, valor: v, observacao: null}), noites = xs => { contaNova(); xs.forEach(([de, ate], i) => { const x = U.addDias(H, -i); poe('deitou_min', x, de); poe('acordou_min', x, ate); poe('sono_h', x, (ate - de) / 60); }); };
test('sono: sem registro nada é dito; com registro, média, falta, variação e hora de deitar', () => {
  contaNova(); let s = RD.sono(H); assert.deepEqual([s.media, s.falta, s.varia, s.costume, s.cama], [null, null, null, null, null]);
  noites([[660, 1080], [660, 1080]]); s = RD.sono(H); assert.equal(s.media, 7); assert.equal(s.falta, null, 'duas noites não dão a conta da semana'); assert.equal(s.costume, null);
  const alvo = s.alvo; noites(Array.from({length: 7}, () => [660, 1080])); s = RD.sono(H); assert.ok(Math.abs(s.falta - 7 * (alvo - 7)) < 1e-9); assert.equal(s.varia, 0); assert.deepEqual(s.costume, {deitou: 660, acordou: 1080}); assert.equal(s.cama.min, 1080 - alvo * 60 - 15 - (s.falta >= 2 ? 30 : 0));
  noites(Array.from({length: 7}, (_, i) => [600 + (i % 2) * 120, 1140])); assert.equal(Math.round(RD.sono(H).varia), 59); noites(Array.from({length: 7}, () => [600, 1200])); assert.equal(RD.sono(H).falta, 0, 'dormir a mais não vira dívida');
});
test('sono e força: só fala com 5 treinos de cada lado, e só diz que há diferença quando ela é clara', () => {
  const xs = (n, sono, f) => Array.from({length: n}, (_, i) => ({sono, pct: f(i)})), v = i => (i % 3) - 1;
  assert.equal(RD.forcaSono(xs(9, 8, v).concat(xs(4, 6, v))).falta, true); let r = RD.forcaSono(xs(6, 8, v).concat(xs(6, 6, v))); assert.equal(r.clara, false); assert.deepEqual(r.n, [6, 6]);
  r = RD.forcaSono(xs(8, 8, i => 3 + v(i)).concat(xs(8, 6, v))); assert.equal(r.clara, true); assert.ok(r.dif > 2.5 && r.dif < 3.5); assert.equal(RD.forcaSono(xs(8, 8, i => 10 * v(i) + 2).concat(xs(8, 6, i => 10 * v(i)))).clara, false, 'treinos muito variados não provam nada');
  assert.equal(RD.forcaSono(xs(20, 8, () => 0.5).concat(xs(20, 6, () => 0))).clara, false, 'menos de 1% não interessa');
});
test('sono e força no histórico de verdade: noites curtas com menos repetições aparecem; iguais, não', () => {
  const roda = queda => {
    contaNova(); const ex = T.treinos().flatMap(t => T.prescricao(t.treino_id)).filter(x => N.por('tb_exercicio', x.exercicio_id).tipo_equipamento_id === 'barra').slice(0, 2); assert.equal(ex.length, 2);
    for (let i = 0; i < 24; i++) {
      const x = U.addDias(H, -3 * i), mal = i % 2, sid = U.uuid(); poe('sono_h', x, mal ? 5.5 : 8); N.grava('tb_sessao', {sessao_id: sid, treino_id: ex[0].treino_id, data_sessao: x, iniciada_em: x + 'T10:00:00Z', concluida_em: x + 'T11:00:00Z'});
      ex.forEach((e, k) => { const se = U.uuid(); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: e.exercicio_id, treino_exercicio_id: e.treino_exercicio_id, ordem: k + 1}); N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: 60, repeticoes: 10 - (mal ? queda : 0), rir: 1, concluida_em: x + 'T10:30:00Z'}); });
    }
    return RD.sonoForca(H);
  };
  const pior = roda(3), igual = roda(0); assert.equal(pior.clara, true, JSON.stringify(pior)); assert.ok(pior.dif > 5); assert.equal(igual.clara, false); assert.equal(igual.dif, 0);
});
test('as horas de deitar e acordar só valem quando as listas do banco já as têm', () => { contaNova(); assert.equal(RD.temHoras(), true); const x = N.por('tb_indicador', 'deitou_min'); assert.deepEqual([+x.valor_minimo, +x.valor_maximo], [0, 2160]); });

test('água do dia: soma os goles, o último total vale no lugar do que veio antes, e o teto é 15 L', () => {
  const r = (id, h, ml, tot) => ({agua_id: id, ml, eh_total: !!tot, registrado_em: '2026-12-28T' + h + ':00Z'}), ml = xs => T.somaAgua(xs).ml, a = r('a', '10:00', 500), b = r('b', '11:00', 200), t = r('t', '12:00', 2000, 1), c = r('c', '13:00', 125);
  assert.equal(ml([]), 0); assert.equal(ml([a, b]), 700); assert.equal(ml([c, t, b, a]), 2125); assert.equal(ml([t, r('u', '12:30', 300, 1), c]), 425); assert.equal(ml([a, r('z', '14:00', 14900)]), 15000);
  assert.deepEqual(T.somaAgua([c, t, b, a]).contam.map(x => x.agua_id), ['t', 'c']); assert.equal(ml([r('b', '12:00', 100), r('a', '12:00', 900, 1)]), 1000, 'na mesma hora, decide o código, como no banco'); assert.equal(T.temAgua(), false, 'sem conta, vale o total');
});
