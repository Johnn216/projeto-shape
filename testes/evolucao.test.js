// Evolução (js/evolucao.js): músculos por período, mapa do corpo, treinos por semana e gráfico de cada exercício.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, carregar, contaNova, sessao} = require('./apoio');

carregar();
for (const f of ['corpo-desenho', 'corpo-mapa']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
if (!globalThis.HT) vm.runInThisContext(ler('js/historico.js'), {filename: 'site/js/historico.js'});
if (!globalThis.EV) vm.runInThisContext(ler('js/evolucao.js'), {filename: 'site/js/evolucao.js'});
const H = '2026-12-30';                                                              // quarta-feira
const novo = () => { const g = contaNova(), tr = g.T.treinos()[0], tes = g.T.prescricao(tr.treino_id); return {g, EV: g.EV, HT: g.HT, N: g.N, T: g.T, U: g.N.U, tr, te: tes[0], te2: tes[1]}; };
// Exercício próprio, com os músculos e o tipo que o teste precisa.
function cria(c, nome, equip, musculos, tipo) {
  const id = c.U.uuid(); c.N.grava('tb_exercicio', {exercicio_id: id, nome, tipo_equipamento_id: equip, eh_composto: true, tipo_registro_id: tipo || null, ativo: true});
  musculos.forEach(m => c.N.grava('tb_exercicio_musculo', {exercicio_id: id, grupo_muscular_id: m[0], fator_volume: m[1]}));
  return {treino_id: c.tr.treino_id, exercicio_id: id, treino_exercicio_id: null};
}
const n = (k, s) => Array.from({length: k}, () => s || [50, 10, 2]), grupo = (o, id) => o.grupos.find(x => x.id === id), perto = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-6, (m || '') + ' ' + a + ' ≠ ' + b);

test('períodos: segunda-feira, 30 dias, 3 meses, 1 ano e tudo, com mês mais curto', () => {
  const {EV} = novo();
  assert.equal(EV.inicio('sem', H), '2026-12-28'); assert.equal(EV.inicio('d30', H), '2026-12-01'); assert.equal(EV.inicio('m3', H), '2026-10-01');
  assert.equal(EV.inicio('a1', H), '2025-12-31'); assert.equal(EV.inicio('tudo', H), '');
  assert.equal(EV.inicio('m3', '2026-05-31'), '2026-03-01', '31 de maio menos 3 meses cai em 28 de fevereiro');
  assert.equal(EV.inicio('a1', '2028-02-29'), '2027-03-01');
});

test('músculos na semana: auxiliar conta meia, a semana passada fica separada e cada nível tem o seu limite', () => {
  const c = novo(), ex = cria(c, 'Ex peito', 'barra', [['peito', 1], ['triceps', 0.5]]), pant = cria(c, 'Ex panturrilha', 'maquina', [['panturrilhas', 1]]), abd = cria(c, 'Ex abdômen', 'polia', [['abdomen', 1]]);
  sessao(c.g, '2026-12-27', ex, n(4)); sessao(c.g, '2026-12-28', ex, n(6)); sessao(c.g, '2026-12-30', ex, n(4)); sessao(c.g, '2026-12-29', pant, n(3)); sessao(c.g, '2026-12-29', abd, n(13));
  const o = c.EV.musculos('sem', H);
  assert.deepEqual([grupo(o, 'peito').feito, grupo(o, 'peito').antes, grupo(o, 'peito').nivel], [10, 4, 'faixa'], 'no mínimo exato já está na faixa');
  assert.deepEqual([grupo(o, 'triceps').feito, grupo(o, 'triceps').nivel], [5, 'abaixo']);
  assert.equal(grupo(o, 'panturrilhas').nivel, 'abaixo'); assert.equal(grupo(o, 'abdomen').nivel, 'acima', 'o máximo é 12'); assert.equal(grupo(o, 'costas').nivel, 'nada');
  assert.equal(o.grupos.length, 10); assert.equal(grupo(o, 'peito').feito, c.T.volume('2026-12-28').find(v => v.id === 'peito').feito, 'igual ao volume do treinador');
});

test('músculos no período: a porcentagem soma 100 e a média não cobra as semanas antes do primeiro treino', () => {
  const c = novo(), a = cria(c, 'Ex A', 'barra', [['peito', 1]]), b = cria(c, 'Ex B', 'barra', [['costas', 1]]);
  sessao(c.g, '2026-12-17', a, n(12)); sessao(c.g, '2026-12-24', a, n(12)); sessao(c.g, '2026-12-24', b, n(8));   // 17 a 30 de dezembro: duas semanas
  const o = c.EV.musculos('a1', H), p = grupo(o, 'peito');
  assert.equal(o.semanas, 2); assert.equal(o.de, '2026-12-17'); assert.deepEqual([p.feito, p.media, p.nivel], [24, 12, 'faixa']); perto(p.pct, 75);
  perto(o.grupos.reduce((s, x) => s + x.pct, 0), 100); assert.deepEqual(p.exs.map(x => [x.nome, x.series]), [['Ex A', 24]]);
  const vazio = novo(); assert.ok(vazio.EV.musculos('tudo', H).grupos.every(x => x.nivel === 'nada' && x.pct === 0), 'sem treino não há divisão por zero');
});

test('as séries por músculo de um mês são as mesmas do relatório do Histórico', () => {
  const c = novo(); ['2026-12-02', '2026-12-09', '2026-12-16', '2026-12-30'].forEach(d => sessao(c.g, d, c.te, n(3))); sessao(c.g, '2026-11-30', c.te, n(5));
  const o = c.EV.musculos('d30', H), m = c.HT.mes('2026-12', H).atual.musculos;      // 1 a 30 de dezembro nos dois
  o.grupos.forEach(x => assert.equal(x.feito, m[x.id] || 0, x.nome));
});

test('mais feitos: pela quantidade de treinos, depois de séries, só dentro do período', () => {
  const c = novo(), a = cria(c, 'Ex A', 'barra', [['peito', 1]]), b = cria(c, 'Ex B', 'barra', [['costas', 1]]), d = cria(c, 'Ex C', 'barra', [['costas', 1]]);
  sessao(c.g, '2026-12-10', a, n(1)); sessao(c.g, '2026-12-20', a, n(1)); sessao(c.g, '2026-12-20', b, n(9)); sessao(c.g, '2026-12-21', d, n(4)); sessao(c.g, '2026-06-01', d, n(4)); sessao(c.g, '2026-06-08', d, n(4));
  assert.deepEqual(c.EV.maisFeitos('d30', H).map(x => [x.nome, x.treinos, x.series]), [['Ex A', 2, 2], ['Ex B', 1, 9], ['Ex C', 1, 4]]);
  assert.equal(c.EV.maisFeitos('tudo', H)[0].nome, 'Ex C');
});

test('mapa do corpo: os 10 grupos do banco estão desenhados e nenhum desenho sobra', () => {
  const c = novo(), MC = c.g.MC, des = Object.keys(c.g.CORPO.frente.partes).concat(Object.keys(c.g.CORPO.costas.partes)), grupos = Object.values(MC.PARTES).map(p => p.grupo).filter(Boolean);
  assert.deepEqual(Array.from(new Set(des)).sort(), Object.keys(MC.PARTES).sort());
  assert.deepEqual(Array.from(new Set(grupos)).sort(), c.N.linhas('tb_grupo_muscular').map(x => x.grupo_muscular_id).sort());
});

test('partes: a divisão é só para mostrar, o total do músculo não muda, e aparece a parte que ficou de fora', () => {
  const c = novo(), id = c.g.CAT.usar('desenvolvimento-com-halteres'), te = {treino_id: c.tr.treino_id, exercicio_id: id, treino_exercicio_id: null};
  sessao(c.g, '2026-12-29', te, n(4)); const o = c.EV.musculos('sem', H), falta = c.EV.faltou(o);
  assert.equal(grupo(o, 'ombros').feito, c.T.volume('2026-12-28').find(v => v.id === 'ombros').feito); assert.equal(grupo(o, 'ombros').feito, 4);
  assert.equal(o.partes['ombro-frente'], 4); assert.ok(!o.partes['ombro-tras']);
  assert.ok(falta.some(x => x.m === 'ombros' && /trás/i.test(x.nome)), 'o músculo foi treinado, a parte de trás não'); assert.ok(falta.some(x => x.m === 'quadriceps' && x.nome === 'Quadríceps'), 'músculo inteiro sem treino sai com o nome dele');
  const vazio = novo(); assert.deepEqual(vazio.EV.faltou(vazio.EV.musculos('sem', H)), [], 'sem treino na semana não há cobrança');
});

test('descanso: conta do último treino em que o músculo foi o principal; ajuda, aquecimento e treino futuro não contam', () => {
  const c = novo(), ex = cria(c, 'Ex peito', 'barra', [['peito', 1], ['triceps', 0.5]]), costas = cria(c, 'Ex costas', 'barra', [['costas', 1]]);
  sessao(c.g, '2026-12-20', ex, n(3)); const ult = sessao(c.g, '2026-12-27', ex, n(3)); sessao(c.g, '2026-12-31', costas, n(3)); sessao(c.g, '2026-12-30', costas, []);
  const o = c.EV.descanso(H), g = id => o.grupos.find(x => x.id === id);
  assert.deepEqual([g('peito').dias, g('peito').data, g('peito').sessao.sessao_id], [3, '2026-12-27', ult]); assert.equal(g('triceps').dias, Infinity, 'só ajudou'); assert.equal(g('costas').dias, Infinity);
  assert.equal(c.EV.descanso('2026-12-31').grupos.find(x => x.id === 'costas').dias, 0);
});

test('treinos por semana: 5 e 6 ficam diferentes, a semana atual fica fora da média', () => {
  const c = novo(), sem = (seg, k) => Array.from({length: k}, (_, i) => sessao(c.g, c.U.addDias(seg, i), c.te, n(2)));
  sem('2026-12-14', 5); sem('2026-12-21', 6); sem('2026-12-28', 1);
  const o = c.EV.blocos('treinos', 'm3', H), v = o.blocos.map(b => b.v);
  assert.equal(v.length, 13); assert.deepEqual(v.slice(-4), [0, 5, 6, 1]); perto(o.media, 5.5); assert.equal(o.meta, 6); assert.equal(o.blocos[12].de, '2026-12-28');
  assert.equal(c.EV.blocos('treinos', 'a1', H).meta, null, 'a meta é por semana: não vale para o mês');
});

test('treinos por mês: volume, tempo e repetições iguais ao relatório do Histórico, e tudo vira ano depois de 24 meses', () => {
  const c = novo(); sessao(c.g, '2026-11-10', c.te, [[60, 10, 2], [60, 8, 1]]); sessao(c.g, '2026-12-05', c.te, [[62.5, 9, 2]]); sessao(c.g, '2026-12-12', c.te2, [[20, 12, 2]]);
  const ult = (m, i) => c.EV.blocos(m, 'a1', H).blocos.slice(i)[0], nov = c.HT.mes('2026-11', H).atual, dez = c.HT.mes('2026-12', H).atual;
  assert.equal(c.EV.blocos('volume', 'a1', H).blocos.length, 12);
  assert.equal(ult('volume', -2).v, nov.volume); assert.equal(ult('volume', -1).v, dez.volume); assert.equal(ult('tempo', -1).v, dez.minutos); assert.equal(ult('treinos', -1).v, dez.treinos); assert.equal(ult('reps', -2).v, 18);
  assert.equal(c.EV.blocos('treinos', 'tudo', H).blocos.length, 2); assert.equal(c.EV.blocos('treinos', 'tudo', H).passo, 'mes');
  sessao(c.g, '2024-03-01', c.te, n(1)); const anos = c.EV.blocos('treinos', 'tudo', H);
  assert.equal(anos.passo, 'ano'); assert.deepEqual(anos.blocos.map(b => [b.rot, b.v]), [['2024', 1], ['2025', 0], ['2026', 3]]);
});

test('gráfico: cada medida bate com o treino do Histórico, sem aquecimento, e respeita o período', () => {
  const c = novo(), id = c.te.exercicio_id;
  sessao(c.g, '2026-08-01', c.te, [[50, 10, 2]]); const sid = sessao(c.g, '2026-12-10', c.te, [[80, 5, 1], [70, 10, 2], [60, 12, 2]]); sessao(c.g, '2026-12-17', c.te, [[82.5, 5, 1]]);
  const se = c.N.de('tb_sessao_exercicio', 'sessao_id', sid)[0]; c.N.grava('tb_serie', {serie_id: c.U.uuid(), sessao_exercicio_id: se.sessao_exercicio_id, ordem: 9, tipo_serie_id: 'aquecimento', carga_kg: 200, repeticoes: 20, concluida_em: '2026-12-10T10:00:00Z'});
  const v = (m, p) => c.EV.pontos(id, m, p || 'm3', H).map(x => x.v), hist = c.HT.feitos().find(t => t.id === sid);
  assert.deepEqual(c.EV.metricasDe(id), ['forca', 'carga', 'volume', 'reps']);
  assert.equal(v('volume')[0], hist.volume); assert.equal(v('volume')[0], 80 * 5 + 700 + 720); assert.equal(v('reps')[0], 27); assert.deepEqual(v('carga'), [80, 82.5]);
  perto(v('forca')[0], 70 * (1 + 10 / 30)); assert.deepEqual(c.EV.pontos(id, 'forca', 'tudo', H).map(x => x.v), c.T.forca(H).find(x => x.id === id).pontos.map(x => x.e), 'a mesma força estimada de antes');
  assert.equal(v('carga').length, 2, 'agosto fica fora dos 3 meses'); assert.equal(v('carga', 'a1').length, 3);
  assert.equal(c.EV.pontos(id, 'carga', 'm3', H)[0].serie.carga_kg, 80, 'a série mostrada é a da medida');
});

test('gráfico: cada tipo de exercício tem as próprias medidas', () => {
  const c = novo(), barra = cria(c, 'Barra fixa teste', 'peso_corporal', [['costas', 1]]), pr = cria(c, 'Prancha teste', 'peso_corporal', [['abdomen', 1]], 'tempo'), aj = cria(c, 'Barra com ajuda', 'maquina', [['costas', 1]], 'corpo_ajuda');
  sessao(c.g, '2026-12-01', barra, [[null, 8], [null, 6]]); sessao(c.g, '2026-12-02', aj, [[30, 8], [20, 6]]);
  assert.deepEqual(c.EV.metricasDe(barra.exercicio_id), ['reps_serie', 'reps'], 'sem carga extra não há gráfico de carga');
  sessao(c.g, '2026-12-08', barra, [[10, 5]]); assert.deepEqual(c.EV.metricasDe(barra.exercicio_id), ['reps_serie', 'reps', 'carga']);
  const p = (x, m) => c.EV.pontos(x.exercicio_id, m, 'm3', H).map(y => y.v);
  assert.deepEqual(p(barra, 'reps_serie'), [8, 5]); assert.deepEqual(p(barra, 'reps'), [14, 5]); assert.deepEqual(p(barra, 'carga'), [10], 'treino sem carga extra não vira ponto zero');
  assert.deepEqual(p(aj, 'ajuda'), [20], 'menos ajuda é melhor');
  // Tempo pelo campo novo do banco e pelo jeito antigo, com os segundos no lugar das repetições.
  const sid = sessao(c.g, '2026-12-03', pr, [[null, null], [null, null]]); c.N.de('tb_sessao_exercicio', 'sessao_id', sid).forEach(se => c.T.seriesDe(se.sessao_exercicio_id).forEach((x, i) => c.N.grava('tb_serie', Object.assign({}, x, {tempo_segundos: 60 + 30 * i})))); sessao(c.g, '2026-12-10', pr, [[null, 100]]);
  assert.deepEqual(p(pr, 'tempo'), [90, 100]); assert.deepEqual(p(pr, 'tempo_treino'), [150, 100]);
  assert.equal(grupo(c.EV.musculos('d30', H), 'abdomen').feito, 3, 'série por tempo conta no volume do músculo');
});

test('libras: só a tela muda, o número guardado continua em quilos', () => {
  const c = novo(), M = c.EV.METRICAS; assert.equal(M.carga.txt(100), '100 kg'); assert.equal(M.volume.txt(1000), '1.000 kg');
  const antes = globalThis.AJ; globalThis.AJ = {treino: {ler: () => ({unidade: 'lb'})}};
  try { assert.match(M.carga.txt(45.36), /^100 lb$/); assert.equal(M.volume.txt(1000), '2.205 lb'); assert.equal(M.forca.txt(100), '220 lb'); } finally { if (antes) globalThis.AJ = antes; else delete globalThis.AJ; }
});

test('série com drops conta 1 nos músculos e nos mais feitos, igual ao Treinador e ao Histórico, e a carga total soma os drops', () => {
  const c = novo(), ex = cria(c, 'Ex drop', 'barra', [['peito', 1], ['triceps', 0.5]]);
  const poe = (sid, xs) => { const se = c.N.de('tb_sessao_exercicio', 'sessao_id', sid)[0]; xs.forEach((x, i) => c.N.grava('tb_serie', {serie_id: c.U.uuid(), sessao_exercicio_id: se.sessao_exercicio_id, ordem: 10 + i, tipo_serie_id: x[0], carga_kg: x[1], repeticoes: x[2], concluida_em: '2026-12-29T10:40:00Z'})); };
  const sid = sessao(c.g, '2026-12-29', ex, n(2)); poe(sid, [['drop', 40, 10], ['drop', 30, 10], ['falha', 50, 8], ['aquecimento', 20, 10]]);
  poe(sessao(c.g, '2026-12-22', ex, n(3)), [['drop', 40, 10]]);
  const o = c.EV.musculos('sem', H), p = grupo(o, 'peito'), vol = c.T.volume('2026-12-28'), mes = c.HT.mes('2026-12', H).atual.musculos, d30 = c.EV.musculos('d30', H);
  assert.deepEqual([p.feito, p.antes, p.exs[0].series], [3, 3, 3], 'duas séries e uma até a falha'); assert.equal(grupo(o, 'triceps').feito, 1.5);
  o.grupos.forEach(x => assert.equal(x.feito, vol.find(v => v.id === x.id).feito, 'Treinador: ' + x.nome)); d30.grupos.forEach(x => assert.equal(x.feito, mes[x.id] || 0, 'Histórico: ' + x.nome));
  assert.deepEqual(c.EV.maisFeitos('d30', H).map(x => [x.treinos, x.series]), [[2, 6]]);
  assert.equal(c.EV.pontos(ex.exercicio_id, 'volume', 'm3', H)[1].v, 2 * 500 + 400 + 300 + 400); assert.equal(c.HT.feitos().find(t => t.id === sid).volume, 2100);
  // Drop importado sem a série dele: aparece como treino feito, sem série e sem pintar o músculo.
  const so = cria(c, 'Ex só drop', 'barra', [['costas', 1]]); poe(sessao(c.g, '2026-12-30', so, []), [['drop', 30, 10]]);
  assert.deepEqual([grupo(c.EV.musculos('sem', H), 'costas').nivel, grupo(c.EV.musculos('sem', H), 'costas').exs.length], ['nada', 0]);
});

test('total de séries do treino: resumo, lista e relatório do Histórico contam a série com drops como 1', () => {
  const c = novo(), sid = sessao(c.g, '2026-12-29', c.te, n(2)), se = c.N.de('tb_sessao_exercicio', 'sessao_id', sid)[0], s = c.N.por('tb_sessao', sid), antes = c.T.resumoSessao(s);
  ['drop', 'drop', 'aquecimento'].forEach((t, i) => c.N.grava('tb_serie', {serie_id: c.U.uuid(), sessao_exercicio_id: se.sessao_exercicio_id, ordem: 10 + i, tipo_serie_id: t, carga_kg: 30, repeticoes: 12, concluida_em: '2026-12-29T10:40:00Z'}));
  const r = c.T.resumoSessao(s), t = c.HT.feitos()[0], m = c.HT.mes('2026-12', H).atual;
  assert.deepEqual([r.series, t.series, m.series, c.EV.maisFeitos('tudo', H)[0].series], [2, 2, 2, 2]);
  assert.equal(r.cumprimento, antes.cumprimento, 'drop não preenche o lugar de uma série que faltou'); assert.deepEqual([r.volume, t.volume, m.volume], [antes.volume + 720, antes.volume + 720, antes.volume + 720]);
  assert.equal(t.exs[0].series.length, 4, 'o detalhe do treino continua mostrando cada drop');
});

test('resposta: sem treino não julga; com força subindo diz que sim, com os números do Treinador e das classes', () => {
  const c = novo(); let r = c.EV.resposta(H); assert.equal(r.titulo, 'Ainda não dá para saber'); assert.deepEqual(r.numeros.slice(0, 2).map(x => x.valor), ['0', '–']);
  const a = cria(c, 'Sobe', 'barra', [['peito', 1]]), b = cria(c, 'Parado', 'barra', [['costas', 1]]);
  for (let i = 0; i < 16; i++) { const d = c.U.addDias(H, -53 + 3.5 * i | 0); sessao(c.g, d, a, n(3, [50 + 1.5 * i, 10, 2])); sessao(c.g, d, b, n(3, [60, 10, 2])); }
  r = c.EV.resposta(H); const v = c.T.veredito(c.U.addDias(H, -6)), cs = globalThis.CL.classes(H);
  assert.equal(v.subindo, cs.filter(x => x.classe === 'avancando').length); assert.equal(r.numeros[1].valor, v.subindo + ' de ' + v.exercicios); assert.equal(r.numeros[0].valor, v.feitos + ' de ' + v.meta);
  assert.equal(v.forca, 1); assert.match(r.titulo, /^(Sim|Na força, sim)/); assert.match(r.texto, /1 exercício parou de subir\./);
});
test('resposta: cada combinação de força e peso tem uma frase só, sem contradizer o veredito', () => {
  const c = novo(), T = c.T, orig = T.veredito, base = {nivel: 'ok', treinos: 0, feitos: 5, meta: 6, subindo: 3, caindo: 0, exercicios: 6, pesoTexto: null, falta: []}; const com = o => { T.veredito = () => Object.assign({}, base, o); return c.EV.resposta(H); };
  try {
    assert.equal(com({forca: 1, peso: 1}).titulo, 'Sim, você está avançando'); assert.equal(com({forca: 1, peso: -1}).titulo, 'Na força, sim. No peso, não'); assert.equal(com({forca: -1, peso: 0, caindo: 4}).titulo, 'Não, a força está caindo'); assert.match(com({forca: -1, peso: 0, caindo: 4}).texto, /Caiu em 4 de 6 exercícios\./);
    assert.equal(com({forca: 0, peso: 1}).titulo, 'No peso, sim. A força está estável'); assert.match(com({forca: 0, peso: 0}).texto, /o conjunto ainda não passou/); assert.equal(com({forca: null, peso: null, exercicios: 0, falta: ['da força', 'do peso']}).titulo, 'Cedo para dizer');
    assert.match(com({forca: null, peso: null, exercicios: 0, falta: ['da força', 'do peso']}).texto, /Ainda não sei da força nem do peso\./); assert.equal(com({nivel: 'sem_treino', treinos: -1, feitos: 0, forca: 1, peso: 1}).titulo, 'Nenhum treino em 7 dias'); assert.match(com({treinos: -1, feitos: 4, forca: 1, peso: 1}).texto, /^Faltaram 2 treinos/);
  } finally { T.veredito = orig; }
});
