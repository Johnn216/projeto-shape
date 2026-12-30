// Falhas leves do Treinador achadas nas rodadas 14 e 15 da auditoria: avisos que cobravam o que a pessoa já fez e textos que se contradiziam.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova, carregar, sessao} = require('./apoio');
const g = carregar(), {N, T} = g, U = N.U, H = U.hoje(), dias = n => U.addDias(H, n), SEG = U.segundaDe(H), ANT = U.addDias(SEG, -7), NA_SEMANA = U.addDias(SEG, 1);

function nova(extra) { contaNova(extra); const t = T.treinos()[0]; return {t, te: T.prescricao(t.treino_id)[0]}; }
const fez = (data, tipo, min, esforco) => N.grava('tb_cardio', {cardio_id: U.uuid(), data_cardio: data, tipo_cardio_id: tipo, duracao_min: min, observacao: null, registrado_em: data + 'T18:00:00Z', esforco});
const regras = d => T.alertas(d).map(a => a.regra), meta = (id, valor, desde) => N.grava('tb_meta', Object.assign({}, T.metaLinha(id, H), {meta_id: U.uuid(), valor, vigente_desde: desde}));
// A semana do plano inteira, dia por dia. menos = séries a menos em cada exercício.
const semanaDoPlano = (seg, menos) => N.de('tb_plano_dia', 'plano_id', T.plano().plano_id).forEach((d, i) => T.prescricao(d.treino_id).forEach(te => sessao(g, U.addDias(seg, Math.min(i, 6)), te, Array.from({length: Math.max(1, te.series_alvo - (menos || 0))}, () => [30, te.repeticoes_min, 2]))));
// A conta existe há meses: só assim a semana passada conta como cheia.
const velha = () => { N.linhas('tb_meta').forEach(m => N.grava('tb_meta', Object.assign({}, m, {vigente_desde: dias(-200)}))); N.grava('tb_fase', Object.assign({}, T.fase(), {data_inicio: dias(-200)})); };

test('15L3: antes do primeiro registro do dia, a semana é comparada até ontem', () => {
  const qui = U.addDias(SEG, 3), sex = U.addDias(SEG, 4), base = () => { nova(); [1, 2, 3, 4].forEach(k => [0, 2, 4].forEach(d => fez(U.addDias(SEG, d - 7 * k), 'corrida', 60, 5))); fez(SEG, 'corrida', 60, 5); fez(U.addDias(SEG, 2), 'corrida', 60, 5); };
  base(); assert.equal(T.semanaUnica(sex).nivel, 'normal', 'sexta de manhã, com o treino de sexta por fazer'); assert.equal(T.semanaUnica(sex).pontos, 600);
  fez(sex, 'corrida', 60, 10); assert.equal(T.semanaUnica(sex).nivel, 'acima', 'feito, o dia entra na conta');
  base(); assert.equal(T.semanaUnica(U.addDias(SEG, 5)).nivel, 'abaixo', 'sábado, sem o de sexta: aí sim, abaixo'); assert.equal(T.semanaUnica(qui).nivel, 'normal');
});
test('14L1: quem fez todas as séries do plano não lê "Volume baixo"; quem fez menos, sim', () => {
  const texto = () => (T.alertas(NA_SEMANA).find(a => a.regra === 'volume_baixo') || {}).texto || '';
  nova(); velha(); T.treinos().forEach(t => T.prescricao(t.treino_id).forEach(te => N.grava('tb_treino_exercicio', Object.assign({}, N.por('tb_treino_exercicio', te.treino_exercicio_id), {series_alvo: 2})))); semanaDoPlano(ANT);
  assert.ok(T.volume(ANT).some(x => x.planejado > 0 && x.status === 'abaixo'), 'o plano é curto'); assert.equal(texto(), '');
  nova(); velha(); semanaDoPlano(ANT, 2); assert.notEqual(texto(), ''); texto().replace(/ séries\.$/, '').split(' · ').forEach(x => { const [, feito, min] = x.match(/ (\d+) de (\d+)$/); assert.ok(+feito < +min, x); });
});
test('14L4: no dia seguinte à volta, a semana parada não é cobrada; uma semana com poucos treinos é', () => {
  const cobra = ['aderencia_treino', 'volume_baixo', 'cardio_baixo', 'veredito_semana'], ter = NA_SEMANA, veio = () => regras(ter).filter(r => cobra.includes(r));
  let te = nova().te; velha(); [-40, -38, -36].forEach(n => sessao(g, U.addDias(SEG, n), te, [[40, 8, 2]])); sessao(g, SEG, te, [[30, 8, 2]]); assert.deepEqual(veio(), []);
  te = nova().te; velha(); [-40, -38, -36, -5].forEach(n => sessao(g, U.addDias(SEG, n), te, [[40, 8, 2]])); assert.ok(veio().includes('aderencia_treino'));
});
test('14L5: "Falta 1 treino" no singular, e quem voltou à carga de antes da pausa não lê "até chegar lá"', () => {
  let {te} = nova(); meta('treinos_semana', 1, dias(-100)); assert.match(T.fecharSemana(SEG).frases[0], /^Falta 1 treino em /); meta('treinos_semana', 3, dias(-99)); assert.match(T.fecharSemana(SEG).frases[0], /^Faltam 3 treinos em /);
  te = nova().te; const xs = c => Array.from({length: te.series_alvo}, () => [c, te.repeticoes_max, 2]); sessao(g, dias(-60), te, xs(20)); sessao(g, dias(-3), te, xs(18));
  const p = T.proxima(te, H); assert.equal(p.titulo, 'Retomando a carga'); assert.equal(p.carga, 20); assert.equal(p.texto, 'Antes da pausa eram 20 kg. Hoje você volta a essa carga.');
  te = nova().te; sessao(g, dias(-60), te, xs(60)); sessao(g, dias(-3), te, xs(40)); assert.match(T.proxima(te, H).texto, /até chegar lá/);
});
test('14L5: na volta de uma pausa, quem não treina com carga não lê sobre carga', () => {
  const {te} = nova(), texto = () => T.alertas(H).find(a => a.regra === 'retorno_treino').texto, IN = g.IN; sessao(g, dias(-40), te, [[40, 8, 2]]); assert.match(texto(), /cargas do próximo treino/);
  try { g.IN = {comCarga: () => false}; assert.doesNotMatch(texto(), /carga/); assert.match(texto(), /mais leve/); } finally { if (IN) g.IN = IN; else delete g.IN; }
});
test('14L2: no domingo, com cardio que não cabe mais, o app não promete fechar no domingo', () => {
  nova(); const dom = U.addDias(SEG, 6), f = T.fecharSemana(dom).frases.join(' '); assert.match(f, /60 min hoje/); assert.doesNotMatch(f, /fechar no domingo/); assert.match(T.fecharSemana(SEG).frases.join(' '), /mantêm o ritmo para fechar no domingo/);
});
