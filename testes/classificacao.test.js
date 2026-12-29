// Classificação: recordes (36), nível de força (37) e classe de cada exercício (38). Os resultados esperados foram calculados à mão.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova} = require('./apoio');

const HOJE = '2026-12-28';
function cenario(extra) {
  const g = contaNova(extra), {N, CL} = g, U = N.U;
  const exercicio = (nome, equip, campos) => { const id = U.uuid(); N.grava('tb_exercicio', Object.assign({exercicio_id: id, nome, tipo_equipamento_id: equip, eh_composto: true}, campos)); return id; };
  const ondeNome = nome => N.linhas('tb_exercicio').find(e => e.nome === nome).exercicio_id;
  // treino(data, [[exercicio, [[carga, reps, campos], ...]], ...])
  const treino = (data, itens, campos) => {
    const sid = U.uuid(), ids = [];
    N.grava('tb_sessao', Object.assign({sessao_id: sid, treino_id: g.T.treinos()[0].treino_id, data_sessao: data, iniciada_em: data + 'T10:00:00Z', concluida_em: data + 'T11:00:00Z'}, campos));
    itens.forEach(([ex, series], i) => { const seid = U.uuid(); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: ex, ordem: i + 1});
      series.forEach((s, k) => { const id = U.uuid(); ids.push(id); N.grava('tb_serie', Object.assign({serie_id: id, sessao_exercicio_id: seid, ordem: k + 1, tipo_serie_id: 'trabalho', carga_kg: s[0], repeticoes: s[1], concluida_em: data + 'T10:' + String(10 + k) + ':00Z'}, s[2])); }); });
    return {sid, ids};
  };
  return {g, N, U, CL, T: g.T, exercicio, ondeNome, treino};
}
const item = (r, t) => r.itens.find(i => i.tipo === t);
const pontos = (vs, passo, fim) => { const {addDias} = globalThis.N.U; return vs.map((v, i) => ({data: addDias(fim || HOJE, -(vs.length - 1 - i) * passo), v})); };

// ---------- 36: recordes ----------
test('recordes: carga, força, repetições, volume da série e do treino, cada um na sua data', () => {
  const {CL, exercicio, treino} = cenario(), ex = exercicio('Remada teste', 'barra');
  treino('2026-12-01', [[ex, [[60, 12], [60, 12], [60, 12]]]]);           // série 720, treino 2160, força 84
  treino('2026-12-08', [[ex, [[80, 5], [70, 8]]]]);                       // carga 80, força 80x5 = 93,3; treino 960
  const r = CL.recordes(ex, HOJE);
  assert.equal(r.tipo, 'carga');
  assert.deepEqual([item(r, 'carga').valor, item(r, 'carga').data, item(r, 'carga').texto], [80, '2026-12-08', '80 kg × 5']);
  assert.equal(Math.round(item(r, 'forca').valor * 10) / 10, 93.3);
  assert.deepEqual([item(r, 'reps').valor, item(r, 'reps').data], [12, '2026-12-01']);
  assert.deepEqual([item(r, 'volume_serie').valor, item(r, 'volume_treino').valor, item(r, 'volume_treino').data], [720, 2160, '2026-12-01']);
  assert.equal(CL.recordes(ex, '2026-12-05').itens[0].valor, 60, 'até uma data: só o que já tinha acontecido');
});

test('recordes: melhor carga por número de repetições vale para as faixas menores', () => {
  const {CL, exercicio, treino} = cenario(), ex = exercicio('Remada teste', 'barra');
  treino('2026-12-01', [[ex, [[100, 3], [80, 8], [60, 12]]]]);
  const p = {}; CL.recordes(ex, HOJE).porReps.forEach(x => { p[x.reps] = x.carga; });
  assert.deepEqual(p, {1: 100, 2: 100, 3: 100, 4: 80, 5: 80, 6: 80, 8: 80, 10: 60, 12: 60});
});

test('recordes: aquecimento e série não concluída ficam fora', () => {
  const {CL, exercicio, treino} = cenario(), ex = exercicio('Remada teste', 'barra');
  treino('2026-12-01', [[ex, [[200, 5, {tipo_serie_id: 'aquecimento'}], [150, 5, {concluida_em: null}], [50, 10]]]]);
  assert.equal(item(CL.recordes(ex, HOJE), 'carga').valor, 50);
  assert.equal(CL.recordes(exercicio('Nunca feito', 'barra'), HOJE), null);
});

test('recordes: peso do corpo conta repetições; com carga extra, a carga; com ajuda, menos é melhor; tempo em segundos', () => {
  const {CL, exercicio, treino, ondeNome} = cenario(), barra = exercicio('Barra fixa', 'peso_corporal'), ajuda = ondeNome('Barra fixa assistida'), prancha = ondeNome('Prancha'), novo = exercicio('Isometria na parede', 'peso_corporal', {tipo_registro_id: 'tempo'});
  assert.deepEqual([barra, ajuda, prancha, novo].map(CL.tipoDe), ['corpo', 'assistido', 'tempo', 'tempo']);
  treino('2026-12-01', [[barra, [[0, 12], [0, 10]]], [ajuda, [[30, 8]]], [prancha, [[0, 60]]], [novo, [[null, null, {tempo_segundos: 45}]]]]);
  treino('2026-12-08', [[barra, [[10, 6]]], [ajuda, [[20, 8]]], [prancha, [[0, 95]]], [novo, [[null, null, {tempo_segundos: 50}]]]]);
  const b = CL.recordes(barra, HOJE);
  assert.deepEqual([item(b, 'reps').texto, item(b, 'carga').texto, item(b, 'volume_treino').texto], ['12 repetições', '+10 kg × 6', '22 repetições no treino']);
  assert.deepEqual([item(CL.recordes(ajuda, HOJE), 'carga').nome, item(CL.recordes(ajuda, HOJE), 'carga').valor], ['Menor ajuda', 20]);
  assert.equal(item(CL.recordes(prancha, HOJE), 'tempo').texto, '1:35 min');
  assert.equal(item(CL.recordes(novo, HOJE), 'tempo').valor, 50);
});

test('recorde da série: diz qual caiu, só contra o que veio antes, e nunca na primeira vez', () => {
  const {CL, exercicio, treino} = cenario(), ex = exercicio('Remada teste', 'barra');
  const a = treino('2026-12-01', [[ex, [[60, 10], [60, 10]]]]);
  assert.deepEqual(CL.recordesDaSerie(a.ids[0]), [], 'primeira vez não é recorde');
  const b = treino('2026-12-08', [[ex, [[62.5, 8], [62.5, 8], [60, 11], [50, 10]]]]), tipos = i => CL.recordesDaSerie(b.ids[i]).map(r => r.tipo);
  assert.deepEqual(tipos(0), ['carga'], '62,5 x 8 = 79,2 de força, menos que 60 x 10 = 80');
  assert.deepEqual(tipos(1), [], 'repetir a mesma marca no mesmo treino não é recorde de novo');
  assert.deepEqual(tipos(2), ['forca', 'volume_serie', 'volume_treino'], '60 x 11 = 82; série 660; treino passa de 1200');
  assert.deepEqual(tipos(3), [], 'o volume do treino avisa uma vez só');
  assert.deepEqual([CL.recordesDaSerie(b.ids[0])[0].texto, CL.recordesDaSerie(b.ids[0])[0].anterior], ['62,5 kg × 8', '60 kg × 10']);
});

test('recorde da série: carga maior para o mesmo número de repetições, quando nenhum recorde maior caiu', () => {
  const {CL, exercicio, treino} = cenario(), ex = exercicio('Remada teste', 'barra');
  treino('2026-12-01', [[ex, [[100, 5], [60, 12], [60, 12], [60, 12]]]]);
  const r = CL.recordesDaSerie(treino('2026-12-08', [[ex, [[65, 12]]]]).ids[0]).map(x => x.tipo);
  assert.deepEqual(r, ['volume_serie']);                                     // 780 contra 720
  const s = CL.recordesDaSerie(treino('2026-12-09', [[ex, [[75, 9]]]]).ids[0]);
  assert.deepEqual([s[0].tipo, s[0].nome, s[0].anterior], ['carga_por_reps', 'Carga para 9 repetições', '65 kg']);
});

test('recordes batidos: um por exercício em cada treino, em ordem, e corrigir treino antigo corrige a lista', () => {
  const {CL, N, exercicio, treino} = cenario(), ex = exercicio('Remada teste', 'barra'), ab = exercicio('Barra fixa', 'peso_corporal');
  const s1 = treino('2026-12-01', [[ex, [[60, 10]]], [ab, [[0, 8]]]]);
  treino('2026-12-15', [[ex, [[65, 10]]], [ab, [[0, 8]]]]);
  treino('2026-12-08', [[ex, [[62.5, 10]]], [ab, [[0, 9]]]]);
  assert.deepEqual(CL.recordesBatidos().map(r => [r.data, r.exercicio_id === ex, r.tipo, r.texto]).sort(), [
    ['2026-12-08', false, 'reps', '9 repetições'], ['2026-12-08', true, 'carga', '62,5 kg × 10'], ['2026-12-15', true, 'carga', '65 kg × 10']]);
  assert.deepEqual(CL.recordesBatidos().map(r => r.data), ['2026-12-08', '2026-12-08', '2026-12-15']);
  assert.deepEqual(CL.recordesDoTreino(s1.sid), []); assert.equal(CL.recordesBatidos().filter(r => CL.recordesDoTreino(r.sessao_id).includes(r)).length, 3);
  assert.equal(CL.recordesBatidos(), CL.recordesBatidos(), 'sem mudança nos dados, a conta não é refeita');
  N.grava('tb_serie', Object.assign({}, N.por('tb_serie', s1.ids[0]), {carga_kg: 70}));
  assert.deepEqual(CL.recordesBatidos().map(r => r.tipo), ['reps']);
});

// ---------- 38: classe ----------
test('classe: sobe, segura, para e cai', () => {
  const {CL} = cenario(), c = (vs, passo) => CL.classifica(pontos(vs, passo || 7), HOJE);
  const sobe = c([100, 101, 102, 103, 104, 105, 106, 107]);
  assert.equal(sobe.classe, 'avancando');
  assert.equal(Math.round(sobe.variacaoPct * 10) / 10, 3.9);                 // 1 por semana x 4 sobre a mediana de 103,5
  assert.equal(c([100, 100, 100, 100, 100, 100, 100, 100]).classe, 'parado');
  assert.equal(c([107, 106, 105, 104, 103, 102, 101, 100]).classe, 'parado', 'a tendência sozinha não diz que caiu: quem diz é a conta única do Treinador');
  const q = CL.classifica(pontos([107, 106, 105, 104, 103, 102, 101, 100], 7), HOJE, 1, -8.4);
  assert.deepEqual([q.classe, q.quedaPct], ['caindo', -8.4]);
  assert.equal(c([100, 100.4, 100.8, 101.2, 101.6, 102]).classe, 'estavel');  // 1,6% em 4 semanas: anda, mas devagar
});

test('classe: a porcentagem mostrada é do período que o texto diz; quem subiu e parou há mais de 4 semanas não aparece avançando', () => {
  const {CL, exercicio, treino, U} = cenario(), dia = d => U.addDias(HOJE, d);
  const poe = (nome, vs, passo, campos) => { const ex = exercicio(nome, 'barra'); vs.forEach((v, i) => treino(dia(-(vs.length - 1 - i) * passo), [[ex, [[v, 5, campos]]]])); return CL.classe(ex, HOJE); };
  const sobe = poe('Sobe sempre', [100, 101, 102, 103, 104, 105, 106, 107], 7);
  assert.deepEqual([sobe.classe, sobe.texto], ['avancando', '+7,0% em 7 semanas.']);                       // 100 → 107, de ponta a ponta
  const cai = poe('Cai sempre', [114, 112, 110, 107, 104, 100, 96, 92], 7, {rir: 1});                               // melhor das 2 últimas semanas: 96. As quatro anteriores: 110, 107, 104 e 100; vale a segunda maior queda, 96 contra 107
  assert.deepEqual([cai.classe, cai.texto], ['caindo', '-10,3% nas últimas 2 semanas, contra as 4 anteriores.']);
  assert.equal(poe('Oscila para baixo', [103, 104, 103, 102, 103], 7).texto, 'Oscilando, sem mudança clara em 4 semanas.', 'número negativo só aparece com a queda provada');
  assert.equal(poe('Pouco tempo', [100, 102, 104, 106], 7).texto, '+6,0% em 3 semanas.');
  // caso da auditoria: sobe por 4 semanas e repete a carga nas seguintes (duas vezes por semana, a última subida há 31 dias)
  const ex = exercicio('Subiu e parou', 'barra'); [[-55, 100], [-52, 101], [-48, 102.5], [-45, 104], [-41, 105], [-38, 107], [-34, 108.5], [-31, 110], [-27, 110], [-24, 110], [-20, 110], [-17, 110], [-13, 110], [-10, 110], [-6, 110], [-3, 110]].forEach(([d, v]) => treino(dia(d), [[ex, [[v, 5]]]]));
  const parou = CL.classe(ex, HOJE);
  assert.ok(parou.variacaoPct >= CL.R.sobePct, 'a tendência das 8 semanas sozinha diria que avança');
  assert.deepEqual([parou.classe, parou.texto, parou.diasSemMelhora], ['parado', 'Sem melhora de verdade nas últimas 4 semanas.', 31]);
  // parou há menos de 4 semanas: ainda é avanço, e o número diz de quantas semanas é
  const cedo = poe('Parou há pouco', [100, 102, 104, 106, 108, 110, 110, 110], 7);
  assert.deepEqual([cedo.classe, cedo.semanas], ['avancando', 7]); assert.match(cedo.texto, /^\+1\d(,\d)?% em 7 semanas\.$/);
});

test('classe: oscilação normal não vira platô nem queda', () => {
  const {CL} = cenario(), c = vs => CL.classifica(pontos(vs, 7), HOJE).classe;
  // quem ganha cerca de 1% por semana com dias bons e ruins: a regra antiga (4 sessões, 0,5%) dizia platô em todos
  for (const vs of [[100, 103, 101, 105, 103, 108, 104, 107], [100, 98, 103, 101, 104, 107, 103, 106], [97, 102, 100, 104, 102, 107, 106, 105]]) {
    const u = vs.slice(-4); assert.ok(Math.max(u[2], u[3]) <= Math.max(u[0], u[1]) * 1.005, 'caso em que a regra antiga erra');
    assert.equal(c(vs), 'avancando', vs.join(' '));
  }
  assert.notEqual(c([100, 101, 102, 103, 104, 105, 106, 92]), 'caindo', 'um dia ruim');
  assert.equal(c([100, 102, 99, 101, 100, 102, 99, 101]), 'parado', 'oito semanas em volta do mesmo número');
});

test('classe: com menos de 6 treinos não se fala em parado; com menos de 4, não se fala em tendência', () => {
  const {CL} = cenario(), c = n => CL.classifica(pontos(Array(n).fill(100), 7), HOJE);
  assert.equal(c(3).motivo, 'poucas_sessoes');
  assert.equal(c(5).classe, 'estavel');
  assert.equal(c(6).classe, 'parado');
  assert.equal(CL.classifica(pontos([100, 100, 100, 100, 100, 100], 1), HOJE).motivo, 'poucas_sessoes', 'seis treinos em uma semana não mostram tendência');
  assert.equal(CL.classifica([], HOJE).motivo, 'nunca');
});

test('classe: a semana de deload marcada não conta', () => {
  const {CL, exercicio, treino} = cenario(), ex = exercicio('Remada teste', 'barra'), {addDias} = globalThis.N.U, leve = [];
  [100, 101, 102, 103, 104, 105].forEach((v, i) => treino(addDias(HOJE, -56 + i * 7 + 1), [[ex, [[v, 5]]]]));
  [-10, -7, -3, 0].forEach(d => leve.push(treino(addDias(HOJE, d), [[ex, [[70, 5]]]], {eh_deload: true}).sid));
  assert.equal(CL.classe(ex, HOJE).classe, 'avancando');
  const N = globalThis.N; leve.forEach(sid => N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', sid), {eh_deload: false})));
  assert.notEqual(CL.classe(ex, HOJE).classe, 'avancando', 'sem a marca, as mesmas sessões derrubam a tendência');
});

test('classe: volta depois de semanas parado não é queda', () => {
  const {CL} = cenario(), {addDias} = globalThis.N.U, antes = pontos([100, 101, 102, 103, 104, 105], 7, '2026-11-20');
  const volta = CL.classifica(antes.concat([{data: '2026-12-21', v: 90}, {data: '2026-12-28', v: 94}]), HOJE);
  assert.deepEqual([volta.classe, volta.pausa.dias, volta.pausa.voltouEm], ['voltando', 31, '2026-12-21']);
  assert.equal(Math.round(volta.pausa.faltaPct), 10);                        // 94 contra a mediana 104 dos três últimos
  // pausa de 21 dias e carga de volta ao que era: a subida de 90 a 102 é recuperação, não avanço
  const curta = pontos([100, 101, 102, 103, 104, 105], 7, '2026-11-27').concat([90, 95, 102, 104, 105].map((v, i) => ({data: addDias('2026-12-18', i * 7), v})));
  const r = CL.classifica(curta, '2027-01-15');
  assert.deepEqual([r.classe, r.usadas], ['estavel', 4]);
  const parou = antes.concat(Array(7).fill(90).map((v, i) => ({data: addDias('2026-12-21', i * 7), v})));
  assert.equal(CL.classifica(parou, '2027-02-01').classe, 'parado', 'seis semanas depois sem recuperar, a conta recomeça da volta');
  assert.equal(CL.classifica(antes, HOJE).motivo, 'sem_treinar');
});

test('classe: exercício feito a cada 14 dias não é pausa', () => {
  const {CL} = cenario();
  assert.equal(CL.classifica(pontos([90, 95, 100, 98, 97, 96], 14), HOJE).classe !== 'voltando', true);
});

test('classe: emagrecer não muda a barra fixa; menos ajuda é avanço', () => {
  const {CL, N, U, exercicio, ondeNome, treino} = cenario(), bf = exercicio('Barra fixa', 'peso_corporal'), aj = ondeNome('Barra fixa assistida');
  for (let i = 0; i < 8; i++) { const d = U.addDias(HOJE, -49 + i * 7); N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: 90 - i}); treino(d, [[bf, [[0, 8]]], [aj, [[40 - i * 3, 8]]]]); }
  assert.equal(CL.classe(bf, HOJE).classe, 'parado');
  assert.equal(CL.classe(aj, HOJE).classe, 'avancando');
  assert.deepEqual(CL.classes(HOJE).map(c => c.id), [bf, aj], 'o que pede atenção vem primeiro');
});

// ---------- treino contra o anterior ----------
test('treino contra o anterior: cada exercício contra a vez anterior dele', () => {
  const {CL, exercicio, treino} = cenario(), [a, b, c, d] = ['A', 'B', 'C', 'D'].map(n => exercicio('Exercício ' + n, 'barra'));
  const p = treino('2026-12-01', [[a, [[50, 10], [50, 10]]], [b, [[40, 10], [40, 10]]], [c, [[30, 10], [30, 10]]]]);
  assert.equal(CL.comparaTreino(p.sid).resultado, 'primeiro');
  const h = CL.comparaTreino(treino('2026-12-08', [[a, [[55, 10], [55, 10]]], [b, [[40, 10], [40, 10]]], [c, [[30, 8], [30, 8]]], [d, [[20, 10]]]]).sid);
  assert.deepEqual(h.contagem, {melhor: 1, igual: 1, pior: 1, novo: 1});
  assert.equal(h.resultado, 'igual');
  assert.equal(Math.round(h.volumePct * 100) / 100, -0.83);                  // 2380 contra 2400; o exercício novo fica fora
  assert.equal(CL.comparaTreino(treino('2026-12-15', [[a, [[55, 10], [55, 10], [55, 10]]]]).sid).resultado, 'melhor', 'mesma força com uma série a mais');
  const leve = treino('2026-12-22', [[a, [[40, 5]]]], {eh_deload: true}).sid;
  assert.equal(CL.comparaTreino(leve).resultado, 'deload');
  assert.equal(CL.comparaTreino(treino('2026-12-28', [[a, [[55, 10], [55, 10], [55, 10]]]]).sid).resultado, 'igual', 'compara com o último treino que não foi deload');
});

// ---------- 37: nível de força ----------
test('nível: cortes da tabela publicada, homem de 80 kg e 30 anos', () => {
  const {CL} = cenario(), n = rm => CL.nivelDe('agachamento', 'masculino', 30, 80, rm);   // categoria até 83 kg: 1,71 / 2,29 / 2,83
  assert.deepEqual([n(136).nivel, n(137).nivel, n(183).nivel, n(184).nivel, n(226).nivel, n(227).nivel], ['iniciante', 'intermediario', 'intermediario', 'avancado', 'avancado', 'elite']);
  assert.equal(Math.round(n(80 * 2.29).percentil), 50);
  assert.equal(Math.round(n(80 * 2.34).percentil), 55, 'entre 50 e 60 (2,29 e 2,39)');
  assert.equal(Math.round(n(100).proximo.kg * 10) / 10, 136.8);
  assert.equal(n(300).proximo, null);
  assert.equal(n(140).categoria, 'até 83 kg');
});

test('nível: mulher, idade e peso mudam a régua', () => {
  const {CL} = cenario();
  assert.equal(Math.round(CL.nivelDe('supino', 'feminino', 25, 60, 60 * 0.98).percentil), 50);
  assert.equal(Math.round(CL.nivelDe('terra', 'masculino', 65, 80, 80 * 2.68 * 2.02 / 2.63).percentil), 50, '60 a 79 anos: mediana 2,02 contra 2,63');
  assert.ok(CL.nivelDe('supino', 'masculino', 40, 80, 100).percentil > CL.nivelDe('supino', 'masculino', 30, 80, 100).percentil);
  assert.equal(CL.nivelDe('supino', 'masculino', 30, 130, 150).categoria, 'acima de 120 kg');
  assert.equal(CL.nivelDe('supino', 'masculino', 30, 83, 100).categoria, 'até 83 kg');
  assert.equal(CL.nivelDe('supino', 'masculino', 11, 40, 40), null);
  assert.equal(CL.nivelDe('supino', null, 30, 80, 100), null);
});

test('nível: percentil só cresce com a carga, em toda categoria, idade e sexo', () => {
  const {CL} = cenario();
  for (const sexo of ['masculino', 'feminino']) for (const lev of ['agachamento', 'supino', 'terra']) for (const peso of [40, 45, 50, 55, 60, 65, 70, 80, 90, 100, 115, 140]) for (const idade of [15, 25, 45, 70, 85]) {
    let ant = -1; for (let rel = 0.1; rel < 4; rel += 0.02) { const p = CL.nivelDe(lev, sexo, idade, peso, peso * rel).percentil; assert.ok(p >= ant && p <= 90, [sexo, lev, peso, idade, rel].join(' ')); ant = p; }
  }
});

test('nível: sai do melhor treino recente do exercício com barra, e diz o que falta', () => {
  const s = cenario({peso_kg: 80, data_nascimento: '1996-06-15', sexo_biologico_id: 'masculino'}), {CL, N, exercicio, treino} = s;
  const ag = exercicio('Agachamento com barra', 'barra'), ha = exercicio('Agachamento', 'halter'), um = id => CL.niveis(HOJE).find(n => n.id === id);
  assert.equal(um('agachamento').motivo, 'sem_treino');
  treino('2026-12-01', [[ha, [[100, 5]]], [ag, [[120, 1], [90, 15]]]]);
  treino('2026-12-08', [[ag, [[120, 5]]]]);                                   // 120 x (1 + 5/30) = 140 kg
  const n = um('agachamento');
  assert.deepEqual([Math.round(n.rm), n.data, n.idade, n.resultado.nivel], [140, '2026-12-08', 30, 'intermediario']);
  assert.equal(um('supino').motivo, 'sem_treino');
  const uma = exercicio('Supino reto com barra', 'barra'); treino('2026-12-09', [[uma, [[100, 1]]]]);
  assert.equal(um('supino').rm, 100, 'uma repetição vale a própria carga');
  N.grava('tb_perfil', Object.assign({}, N.linhas('tb_perfil')[0], {sexo_biologico_id: null}));
  assert.deepEqual([um('agachamento').motivo, um('agachamento').falta], ['falta_dado', ['sexo biológico']]);
});

test('catálogo: o vínculo manda, mesmo com o nome trocado', () => {
  const {g, CL, exercicio, treino} = cenario({sexo_biologico_id: 'masculino'}), ex = exercicio('Meu agacho', 'barra'), falso = exercicio('Agachamento', 'barra');
  const real = g.CAT;
  g.CAT = {doExercicio: id => id === ex ? {id: 'agachamento-com-barra', registro: 'carga_reps'} : id === falso ? {id: 'agachamento-frontal', registro: 'carga_reps'} : null};
  try { treino('2026-12-01', [[ex, [[100, 5]]], [falso, [[180, 5]]]]); assert.equal(CL.niveis(HOJE)[0].exercicio_id, ex); } finally { g.CAT = real; }
});

test('catálogo: os três levantamentos existem com as chaves que o nível de força procura', () => {
  const {g, CL, treino} = cenario({sexo_biologico_id: 'masculino'}), {CAT} = g;
  assert.deepEqual(CAT.FORCA, {agachamento: 'agachamento-com-barra', supino: 'supino-reto-com-barra', terra: 'levantamento-terra-com-barra'});
  const ids = Object.values(CAT.FORCA).map(id => CAT.usar(id)), ex = ids.map(x => x && x.exercicio_id || x);
  treino('2026-12-20', ex.map(id => [id, [[100, 5]]]));
  assert.deepEqual(CL.niveis(HOJE).map(n => n.exercicio_id), ex);
  assert.ok(CL.niveis(HOJE).every(n => n.resultado));
});

// ---------- cartões ----------
test('cartões: conta vazia não quebra, nome de exercício não vira HTML e a fonte aparece', () => {
  const {CL, exercicio, treino} = cenario();
  assert.equal(CL.cartaoClasses(HOJE), ''); assert.equal(CL.cartaoRecordes(HOJE), '');
  assert.match(CL.cartaoNiveis(HOJE), /10\.1016\/j\.jsams\.2024\.07\.005/);
  assert.match(CL.cartaoNiveis(HOJE), /atletas de competição/);
  treino('2026-12-20', [[exercicio('<img src=x>', 'barra'), [[50, 10]]]]);
  for (const h of [CL.cartaoClasses(HOJE), CL.cartaoRecordes(HOJE)]) { assert.ok(!h.includes('<img')); assert.ok(h.includes('&lt;img')); }
});

// ---------- unidade da conta ----------
test('libras: recordes, volume e série saem na unidade da conta; as contas seguem em quilos', () => {
  const vm = require('node:vm'), {ler} = require('./apoio'), {g, CL, exercicio, treino} = cenario(), ex = exercicio('Remada teste', 'barra'), ajuda = exercicio('Barra com ajuda', 'assistido'), corpo = exercicio('Barra fixa', 'peso_corporal');
  if (!g.CALC) vm.runInThisContext(ler('js/calculos.js'), {filename: 'site/js/calculos.js'});
  treino('2026-12-01', [[ex, [[60, 8]]], [corpo, [[0, 8]]]]);
  const b = treino('2026-12-08', [[ex, [[61.23, 8]]], [corpo, [[4.54, 8]]]]);          // 135 lb e 10 lb, como o app guarda
  const antes = g.AJ, kgs = CL.recordesBatidos().map(r => r.texto), it = t => item(CL.recordes(ex, HOJE), t);
  assert.deepEqual([kgs[0], it('volume_treino').texto], ['61,23 kg × 8', '490 kg no treino']);
  try {
    g.AJ = {treino: {ler: () => ({unidade: 'lb'})}};
    assert.deepEqual([it('carga').texto, it('carga').valor], ['135 lb × 8', 61.23]);
    assert.equal(it('forca').texto, '171 lb (135 lb × 8)');                              // 77,56 kg
    assert.deepEqual([it('volume_serie').texto, it('volume_treino').texto], ['135 lb × 8 (1.080 lb)', '1.080 lb no treino']);
    assert.equal(CL.recordesBatidos()[0].texto, '135 lb × 8', 'a troca de unidade não reaproveita o texto em quilos');
    assert.deepEqual(CL.recordesDaSerie(b.ids[0]).map(r => r.anterior)[0], '132,3 lb × 8');
    assert.equal(CL.serieTxt({carga_kg: 4.54, repeticoes: 8}, 'corpo'), '+10 lb × 8');
    assert.equal(CL.serieTxt({carga_kg: 9.07, repeticoes: 6}, 'assistido'), '6 × com 20 lb de ajuda');
    assert.doesNotMatch(CL.tabelaRecordes(ex, HOJE) + CL.cartaoRecordes(HOJE), / kg/);
  } finally { g.AJ = antes; }
  assert.equal(CL.recordesBatidos()[0].texto, kgs[0]);
});
