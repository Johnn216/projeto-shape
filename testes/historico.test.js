// Histórico (js/historico.js): lista, sequência de semanas, relatório do mês, retrospectiva, copiar e excluir.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, carregar, contaNova, sessao} = require('./apoio');

carregar();
if (!globalThis.CALC) vm.runInThisContext(ler('js/calculos.js'), {filename: 'site/js/calculos.js'});
if (!globalThis.HT) vm.runInThisContext(ler('js/historico.js'), {filename: 'site/js/historico.js'});
const novo = () => { const g = contaNova(), tr = g.T.treinos()[0], tes = g.T.prescricao(tr.treino_id); return {g, HT: g.HT, N: g.N, T: g.T, U: g.N.U, tr, te: tes[0], te2: tes[1]}; };
// Só uma série de 100 kg × 10: volume 1.000 kg por treino.
const treina = (c, ...datas) => datas.map(d => sessao(c.g, d, c.te, [[100, 10, 2]]));

test('período: mês inteiro, mês em andamento e virada de ano', () => {
  const {HT} = novo();
  assert.deepEqual(HT.periodo('2026-02', '2026-06-10'), {chave: '2026-02', de: '2026-02-01', ate: '2026-02-28', parcial: false, antes: {chave: '2026-01', de: '2026-01-01', ate: '2026-01-31'}});
  assert.deepEqual(HT.periodo('2027-01', '2027-01-12').antes, {chave: '2026-12', de: '2026-12-01', ate: '2026-12-12'}, 'janeiro se compara com dezembro do ano anterior, até o mesmo dia');
  assert.equal(HT.periodo('2026-03', '2026-03-30').antes.ate, '2026-02-28', 'dia 30 não existe em fevereiro');
  assert.equal(HT.periodo('2026-02', '2026-02-28').antes.ate, '2026-01-31', 'no último dia o mês já está completo');
  assert.equal(HT.periodo('2028-02', '2028-06-01').ate, '2028-02-29', 'ano bissexto');
});

test('período do ano: em andamento vai até o mesmo dia do ano anterior, inclusive em 29 de fevereiro', () => {
  const {HT} = novo();
  assert.deepEqual(HT.periodo('2026', '2026-08-15'), {chave: '2026', de: '2026-01-01', ate: '2026-08-15', parcial: true, antes: {chave: '2025', de: '2025-01-01', ate: '2025-08-15'}});
  assert.equal(HT.periodo('2028', '2028-02-29').antes.ate, '2027-02-28');
  assert.deepEqual(HT.periodo('2025', '2026-08-15').antes, {chave: '2024', de: '2024-01-01', ate: '2024-12-31'});
});

test('sequência: a semana atual vazia não quebra, uma semana sem treino quebra, a virada de ano conta', () => {
  const {HT} = novo(), h = '2027-01-13';                                            // quarta-feira
  const base = ['2026-12-23', '2026-12-29', '2027-01-08'];                          // semanas de 21/12, 28/12 e 04/01
  assert.deepEqual(HT.sequencia(base, h), {atual: 3, treinouEsta: false, maior: 3});
  assert.deepEqual(HT.sequencia(base.concat('2027-01-11'), h), {atual: 4, treinouEsta: true, maior: 4});
  assert.deepEqual(HT.sequencia(base, '2027-01-20'), {atual: 0, treinouEsta: false, maior: 3}, 'passou uma semana inteira sem treino');
  assert.deepEqual(HT.sequencia([], h), {atual: 0, treinouEsta: false, maior: 0});
});

test('sequência: a semana vai de segunda a domingo e vários treinos na mesma semana contam uma vez', () => {
  const {HT} = novo();
  assert.equal(HT.sequencia(['2026-12-27', '2026-12-28'], '2026-12-28').atual, 2, 'domingo e segunda são semanas diferentes');
  assert.equal(HT.sequencia(['2026-12-28', '2026-12-30', '2027-01-03'], '2027-01-03').atual, 1, 'segunda a domingo é uma semana só, mesmo virando o ano');
});

test('lista: só entra treino com série feita; aquecimento não soma', () => {
  const c = novo(), {HT, N, U} = c;
  treina(c, '2026-05-04'); const vazio = sessao(c.g, '2026-05-05', c.te, []), aq = sessao(c.g, '2026-05-06', c.te, [[60, 10]]);
  N.linhas('tb_serie').filter(x => +x.carga_kg === 60).forEach(x => N.grava('tb_serie', Object.assign({}, x, {tipo_serie_id: 'aquecimento'})));
  const ids = HT.feitos().map(t => t.id);
  assert.equal(ids.length, 1); assert.ok(!ids.includes(vazio) && !ids.includes(aq));
  assert.deepEqual([HT.feitos()[0].series, HT.feitos()[0].volume, HT.feitos()[0].minutos], [1, 1000, 60]);
  assert.ok(U.uuid);
});

test('relatório do mês: totais, dias ativos, músculos e comparação com o mês anterior', () => {
  const c = novo(), {HT, T} = c;
  treina(c, '2026-04-30', '2026-05-01', '2026-05-31', '2026-06-01');                // as bordas ficam cada uma no seu mês
  sessao(c.g, '2026-05-31', c.te2, [[50, 10], [50, 10]]);                           // dois treinos no mesmo dia
  const {atual, antes} = HT.mes('2026-05', '2026-09-01');
  assert.deepEqual([atual.treinos, atual.dias, atual.series, atual.volume, atual.minutos], [3, 2, 4, 3000, 180]);
  assert.deepEqual([antes.treinos, antes.dias, antes.series, antes.volume], [1, 1, 1, 1000]);
  const esperado = {}; [[c.te, 2], [c.te2, 2]].forEach(([te, n]) => T.musculos(te.exercicio_id).forEach(m => { esperado[m.grupo_muscular_id] = (esperado[m.grupo_muscular_id] || 0) + n * m.fator_volume; }));
  assert.deepEqual(atual.musculos, esperado);
});

test('mês em andamento se compara só com o mesmo trecho do mês anterior', () => {
  const c = novo(); treina(c, '2026-05-03', '2026-05-20', '2026-06-02');
  const {atual, antes} = c.HT.mes('2026-06', '2026-06-10');
  assert.deepEqual([atual.treinos, antes.treinos], [1, 1], 'o treino de 20 de maio fica fora em 10 de junho');
});

test('mês vazio: tudo zero, sem erro', () => {
  const c = novo(); treina(c, '2026-05-03');
  const {atual, antes} = c.HT.mes('2026-07', '2026-09-01');
  assert.deepEqual([atual.treinos, atual.dias, atual.series, atual.volume, atual.recordes.length, atual.maiorSequencia, antes.treinos], [0, 0, 0, 0, 0, 0, 0]);
});

// A regra própria do Histórico só vale sem a Classificação: estes dois testes a tiram do caminho.
const semCL = f => { const antes = globalThis.CL; delete globalThis.CL; try { f(); } finally { globalThis.CL = antes; } };

test('recordes sem a Classificação: a primeira vez não conta, igualar não conta, superar conta no mês em que aconteceu', () => semCL(() => {
  const c = novo(), {HT} = c;
  sessao(c.g, '2026-05-04', c.te, [[100, 10]]); sessao(c.g, '2026-05-11', c.te, [[100, 10]]);
  const sid = sessao(c.g, '2026-06-01', c.te, [[100, 9], [105, 10]]); sessao(c.g, '2026-06-08', c.te, [[80, 10]]);
  assert.equal(HT.mes('2026-05', '2026-09-01').atual.recordes.length, 0);
  assert.deepEqual(HT.mes('2026-06', '2026-09-01').atual.recordes, [{data: '2026-06-01', sessao_id: sid, exercicio_id: c.te.exercicio_id, tipo: 'forca', texto: '105 kg × 10'}]);
}));

test('recordes sem a Classificação: batem com o resumo que o treino mostra ao concluir', () => semCL(() => {
  const c = novo(), {HT, T, N} = c;
  [[90, 8], [92.5, 8], [90, 10], [95, 6], [95, 9]].forEach((x, i) => sessao(c.g, '2026-05-0' + (i + 1), c.te, [x]));
  const porTreino = N.linhas('tb_sessao').reduce((n, s) => n + T.resumoSessao(s).recordes.length, 0);
  assert.ok(porTreino > 0); assert.equal(HT.mes('2026-05', '2026-09-01').atual.recordes.length, porTreino);
}));

test('recordes com a Classificação de verdade: o mês mostra os mesmos que ela conta, com o texto dela', () => {
  const c = novo();
  sessao(c.g, '2026-05-04', c.te, [[100, 10]]); sessao(c.g, '2026-05-11', c.te, [[100, 10]]);
  const sid = sessao(c.g, '2026-06-01', c.te, [[100, 9], [105, 10]]); sessao(c.g, '2026-06-08', c.te, [[80, 10]]);
  assert.equal(c.HT.mes('2026-05', '2026-09-01').atual.recordes.length, 0);
  assert.deepEqual(c.HT.mes('2026-06', '2026-09-01').atual.recordes, globalThis.CL.recordesBatidos());
  assert.deepEqual(c.HT.mes('2026-06', '2026-09-01').atual.recordes.map(r => [r.sessao_id, r.tipo, r.texto]), [[sid, 'carga', '105 kg × 10']]);
});

test('em libras: o recorde próprio converte, o texto da Classificação passa como veio e as contas seguem em quilos', () => {
  const c = novo(), antes = globalThis.AJ; globalThis.AJ = {treino: {ler: () => ({unidade: 'lb'})}};
  try {
    treina(c, '2026-05-04'); const sid = sessao(c.g, '2026-06-01', c.te, [[102.06, 10, 2]]);            // 225 lb
    semCL(() => { const m = c.HT.mes('2026-06', '2026-09-01').atual; assert.equal(m.recordes[0].texto, '225 lb × 10'); assert.equal(Math.round(m.volume * 10) / 10, 1020.6); });
    const cl = globalThis.CL; globalThis.CL = {recordesBatidos: () => [{data: '2026-06-01', sessao_id: sid, exercicio_id: c.te.exercicio_id, tipo: 'carga', texto: '225 lb × 10'}]};
    try { assert.equal(c.HT.mes('2026-06', '2026-09-01').atual.recordes[0].texto, '225 lb × 10'); } finally { globalThis.CL = cl; }
  } finally { if (antes) globalThis.AJ = antes; else delete globalThis.AJ; }
});

test('recordes: quando a frente Classificação entra, a regra dela vale', () => {
  const c = novo(); const [sid] = treina(c, '2026-05-04');
  const antes = globalThis.CL; globalThis.CL = {recordesBatidos: () => [{data: '2026-05-04', sessao_id: sid, exercicio_id: c.te.exercicio_id, tipo: 'carga', texto: '100 kg'}]};
  try { assert.deepEqual(c.HT.mes('2026-05', '2026-09-01').atual.recordes.map(r => r.texto), ['100 kg']); } finally { if (antes) globalThis.CL = antes; else delete globalThis.CL; }
});

test('retrospectiva: dias, maior sequência dentro do ano, melhor mês e ano anterior', () => {
  const c = novo();
  treina(c, '2025-03-03', '2025-12-29', '2026-01-02', '2026-03-02', '2026-03-09', '2026-03-16', '2026-07-01', '2026-07-02');
  const o = c.HT.retrospectiva('2026', '2027-02-01');
  assert.deepEqual([o.atual.dias, o.atual.treinos, o.atual.maiorSequencia], [6, 6, 3]);
  assert.deepEqual([o.melhorMes.ym, o.melhorMes.treinos], ['2026-03', 3]);
  assert.deepEqual([o.antes.dias, o.antes.maiorSequencia], [2, 1]);
  assert.deepEqual(o.meses.map(m => m.treinos), [1, 0, 3, 0, 0, 0, 2, 0, 0, 0, 0, 0]);
  assert.equal(c.HT.retrospectiva('2024', '2027-02-01').melhorMes, null, 'ano sem treino');
});

test('corrigir ou excluir um treino antigo muda os totais do mês dele', () => {
  const c = novo(), {HT, N} = c, [a, b] = treina(c, '2026-05-04', '2026-05-11');
  const x = N.linhas('tb_serie').find(y => N.por('tb_sessao_exercicio', y.sessao_exercicio_id).sessao_id === a);
  N.grava('tb_serie', Object.assign({}, x, {carga_kg: 60}));
  assert.equal(HT.mes('2026-05', '2026-09-01').atual.volume, 1600);
  assert.equal(HT.mes('2026-05', '2026-09-01').atual.recordes.length, 1, 'com o primeiro corrigido para baixo, o segundo vira recorde');
  assert.equal(HT.excluir(a), true);
  assert.deepEqual([HT.mes('2026-05', '2026-09-01').atual.treinos, HT.mes('2026-05', '2026-09-01').atual.recordes.length], [1, 0]);
  assert.equal(N.linhas('tb_sessao_exercicio').length, 1, 'não sobra exercício órfão'); assert.equal(N.linhas('tb_serie').length, 1, 'nem série');
  assert.equal(N.por('tb_sessao', b).data_sessao, '2026-05-11');
});

test('copiar para hoje: mesmos exercícios e cargas, nada marcado como feito, original intacto', () => {
  const c = novo(), {HT, N, T, U} = c, h = U.hoje(), sid = sessao(c.g, U.addDias(h, -30), c.te, [[80, 10, 1], [82.5, 8, 0]]);
  const r = HT.copiar(sid); assert.equal(r.ok, true);
  const nova = T.sessaoDe(c.tr.treino_id, h), exs = T.exDaSessao(nova.sessao_id), ss = T.seriesDe(exs[0].sessao_exercicio_id);
  assert.equal(nova.concluida_em, null); assert.equal(exs.length, 1); assert.equal(exs[0].treino_exercicio_id, c.te.treino_exercicio_id);
  assert.deepEqual(ss.map(x => [x.carga_kg, x.repeticoes, x.rir, x.concluida_em]), [[80, 10, null, null], [82.5, 8, null, null]]);
  assert.equal(HT.feitos().length, 1, 'a cópia só entra no histórico depois da primeira série feita');
  assert.equal(T.feitasDaSessao(sid).length, 2);
  HT.copiar(sid); assert.equal(T.exDaSessao(nova.sessao_id).length, 1, 'copiar de novo substitui o rascunho em vez de somar'); assert.equal(N.de('tb_sessao', 'data_sessao', h).length, 1);
});

test('copiar para hoje não passa por cima do que já foi feito hoje', () => {
  const c = novo(), {HT, T, U} = c, h = U.hoje(), sid = treina(c, U.addDias(h, -30))[0], deHoje = sessao(c.g, h, c.te, [[90, 9]]);
  const r = HT.copiar(sid); assert.equal(r.ja, true); assert.ok(!r.ok);
  assert.deepEqual(T.feitasDaSessao(deHoje).map(x => [x.carga_kg, x.repeticoes]), [[90, 9]]);
  assert.ok(HT.copiar(deHoje).erro, 'treino de hoje não se copia para hoje');
});

test('copiar treino de um plano trocado: acha pelo nome ou pede para escolher', () => {
  const c = novo(), {HT, T, U} = c, g = c.g, sid = treina(c, U.addDias(U.hoje(), -30))[0];
  const d = g.PL.rascunho(); g.PL.salvar(d);
  assert.notEqual(T.treinos()[0].treino_id, c.tr.treino_id, 'mudar o plano cria treinos novos');
  assert.equal(HT.noPlano(g.N.por('tb_sessao', sid)).treino_id, T.treinos()[0].treino_id);
  const d2 = g.PL.rascunho(); d2.treinos[0].nome = 'Peito novo'; g.PL.salvar(d2);
  assert.deepEqual(HT.copiar(sid), {escolher: true});
  const r = HT.copiar(sid, T.treinos()[0].treino_id); assert.equal(r.ok, true); assert.equal(T.exDaSessao(T.sessaoDe(r.treino_id, U.hoje()).sessao_id).length, 1);
});

test('contrato do banco: treino sem rotina, dois no mesmo dia, pausa, série por tempo e peso de ajuda', () => {
  const c = novo(), {HT, N, U} = c, d = '2026-05-04';
  const livre = (h, ex, serie, extra) => { const sid = U.uuid(), seid = U.uuid();
    N.grava('tb_sessao', Object.assign({sessao_id: sid, treino_id: null, nome: 'Rua', data_sessao: d, iniciada_em: d + 'T' + h + ':00:00Z', concluida_em: d + 'T' + h + ':50:00Z'}, extra));
    N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: ex, treino_exercicio_id: null, ordem: 1});
    N.grava('tb_serie', Object.assign({serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: null, repeticoes: null, rir: null, concluida_em: d + 'T' + h + ':30:00Z'}, serie)); return sid; };
  livre('08', c.te.exercicio_id, {tempo_segundos: 90, distancia_m: 400}, {pausa_segundos: 600});
  N.grava('tb_exercicio', Object.assign({}, N.por('tb_exercicio', c.te2.exercicio_id), {tipo_registro_id: 'corpo_ajuda'}));
  livre('18', c.te2.exercicio_id, {carga_kg: 30, repeticoes: 8, tipo_serie_id: 'falha'});
  const ts = HT.feitos(), {atual} = HT.mes('2026-05', '2026-09-01');
  assert.deepEqual(ts.map(t => [t.s.nome, t.series, t.volume, t.minutos]), [['Rua', 1, 0, 40], ['Rua', 1, 0, 50]]);
  assert.deepEqual([atual.treinos, atual.dias, atual.series], [2, 1, 2]);
});

test('copiar com a tela de treino que abre qualquer treino: mantém sem rotina e aceita o segundo do dia', () => {
  const c = novo(), {HT, N, T, U} = c, h = U.hoje(), sid = treina(c, U.addDias(h, -30))[0], deHoje = treina(c, h)[0], tr0 = globalThis.TR; globalThis.TR = {abreSessao() {}};
  try {
    const r = HT.copiar(sid); assert.equal(r.ok, true); assert.notEqual(r.sessao_id, deHoje); assert.equal(T.sessoesDoDia(h).length, 2);
    N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', sid), {treino_id: null, nome: 'Praia'}));
    const q = HT.copiar(sid), nova = N.por('tb_sessao', q.sessao_id); assert.deepEqual([nova.treino_id, nova.nome, q.nome], [null, 'Praia', 'Praia']);
  } finally { if (tr0) globalThis.TR = tr0; else delete globalThis.TR; }
});

const src = ler('js/historico.js'), css = ler('historico.css');
test('tela: toda ação tem quem trate, nenhuma cor fixa e texto livre passa pelo escape', () => {
  const usadas = new Set(Array.from(src.matchAll(/data-a="(ht-[a-z-]+)"/g)).map(m => m[1])), tratadas = new Set(Array.from(src.matchAll(/case '(ht-[a-z-]+)'/g)).map(m => m[1]));
  assert.ok(usadas.size >= 8); for (const a of usadas) assert.ok(tratadas.has(a), 'botão sem tratamento: ' + a);
  assert.deepEqual(css.replace(/\/\*[\s\S]*?\*\//g, '').match(/#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/gi) || [], []);
  assert.ok(!/\$\{\s*(?:nomeTreino|nomeEx)\(/.test(src), 'nome sem escape'); assert.ok(!/\$\{\s*(?:s\.observacao|r\.texto|nota)\s*\}/.test(src), 'texto sem escape');
});
