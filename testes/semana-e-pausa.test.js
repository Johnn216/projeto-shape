// Semana única (musculação, luta, corrida e esporte na mesma conta) e pausa por doença, viagem ou férias.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova, carregar, sessao} = require('./apoio');
const g = carregar(); for (const f of ['calculos', 'treino-regras']) if (!g[{calculos: 'CALC', 'treino-regras': 'RT'}[f]]) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {RT, N, T, CAT} = g, U = N.U, H = U.hoje(), dias = n => U.addDias(H, n), SEG = U.segundaDe(H);

function nova(extra) { contaNova(extra); const t = T.treinos()[0]; return {t, te: T.prescricao(t.treino_id)[0]}; }
const campo = (sid, o) => N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', sid), o));
const fez = (data, tipo, min, esforco) => N.grava('tb_cardio', Object.assign({cardio_id: U.uuid(), data_cardio: data, tipo_cardio_id: tipo, duracao_min: min, observacao: null, registrado_em: data + 'T18:00:00Z'}, esforco ? {esforco} : {}));
const pausa = (de, volta, motivo) => N.grava('tb_pausa', {pausa_id: U.uuid(), motivo: motivo || 'ferias', data_inicio: de, data_volta: volta, criado_em: U.agora()});
const treinou = (data, te, esforco) => { const sid = sessao(g, data, te, [[40, 10, 2], [40, 10, 2], [40, 10, 2]]); if (esforco) campo(sid, {esforco_percebido: esforco}); return sid; };
const doGrupo = perna => { for (const t of T.treinos()) for (const te of T.prescricao(t.treino_id)) if (T.ehPerna(te.exercicio_id) === perna && N.por('tb_exercicio', te.exercicio_id) && !CAT.folego(te.exercicio_id)) return te; };
const regras = d => T.alertas(d || H).map(a => a.regra);

// ---------- a semana única ----------
test('a lista de atividades traz luta, esporte e outra atividade', () => {
  nova(); assert.ok(T.temAtividades());
  ['corrida', 'luta_em_pe', 'luta_de_chao', 'futebol', 'quadra', 'outra'].forEach(id => assert.ok(N.por('tb_tipo_cardio', id), id));
});
test('cada coisa vale minutos vezes esforço, e o que não tem esforço fica de fora da soma', () => {
  const {te} = nova(); treinou(H, te, 7); fez(H, 'luta_em_pe', 50, 8); fez(H, 'bike', 20);
  const xs = T.feitoNoDia(H); assert.deepEqual(xs.map(x => x.pontos), [420, 400, null]);
  const s = T.semanaUnica(H); assert.equal(s.pontos, 820); assert.equal(s.semEsforco, 1);
});
test('a esteira anotada e feita no mesmo treino não conta duas vezes na soma', () => {
  const {te} = nova(), ex = CAT.usar('esteira') || CAT.usar('corrida-na-esteira'), sid = treinou(H, te, 6), se = U.uuid();
  N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: ex, ordem: 2});
  N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'trabalho', tempo_segundos: 1200, concluida_em: H + 'T10:50:00Z'});
  const antes = T.cardioMin(H, H); assert.equal(antes, 20);
  fez(H, 'corrida', 20, 6); assert.equal(T.cardioMin(H, H), 20); assert.equal(T.semanaUnica(H).pontos, 360);
});
test('a semana só é comparada com o normal da pessoa depois de três semanas anotadas', () => {
  nova(); const d = U.addDias(SEG, 3);
  [1, 2].forEach(k => fez(U.addDias(d, -7 * k), 'corrida', 60, 5)); fez(d, 'corrida', 60, 10); assert.equal(T.semanaUnica(d).nivel, null);
  fez(U.addDias(d, -21), 'corrida', 60, 5); const s = T.semanaUnica(d); assert.equal(s.normal, 300); assert.equal(s.nivel, 'acima');
  assert.equal(T.semanaUnica(SEG).nivel, null, 'na segunda ainda não há semana para comparar');
});

// ---------- dia forte e perna com mais sobra ----------
test('dia forte: luta de hoje ou de ontem com esforço alto; leve, curta, antiga ou de braço não', () => {
  const caso = (...a) => { nova(); fez(...a); return T.diaForte(H); };
  assert.equal(caso(dias(-1), 'luta_em_pe', 60, 8).esforco, 8); assert.ok(caso(H, 'futebol', 90, 5));
  assert.equal(caso(dias(-1), 'luta_em_pe', 60, 4), null); assert.equal(caso(dias(-1), 'corrida', 15, 9), null);
  assert.equal(caso(dias(-2), 'corrida', 60, 9), null); assert.equal(caso(dias(-1), 'outra', 60, 9), null); assert.equal(caso(dias(-1), 'corrida', 90), null, 'sem o esforço o app não adivinha');
});
test('poupar a perna segura só os exercícios de perna, com 1 de sobra a mais', () => {
  nova(); const p = doGrupo(true), b = doGrupo(false);
  const carga = te => { sessao(g, dias(-7), te, Array.from({length: te.series_alvo}, () => [40, te.repeticoes_max, 2])); };
  carga(p); carga(b); const m = {perna: true};
  assert.equal(T.proxima(p, H, p.exercicio_id, {}).tipo, 'subir'); assert.notEqual(T.proxima(p, H, p.exercicio_id, m).tipo, 'subir');
  assert.equal(T.proxima(b, H, b.exercicio_id, m).tipo, 'subir');
  assert.equal(T.proxima(p, H, p.exercicio_id, m).sobra, p.rir_alvo + 1); assert.equal(T.proxima(b, H, b.exercicio_id, m).sobra, b.rir_alvo);
});
test('o treino com a perna poupada não vira queda de carga depois', () => {
  nova(); const p = doGrupo(true), sid = sessao(g, dias(-3), p, [[40, 10, 2]]); campo(sid, {perna_poupada: true});
  assert.equal(T.historico(p.exercicio_id)[0].segura, true); assert.equal(T.modo(dias(-3), N.por('tb_sessao', sid)).perna, true);
  const b = doGrupo(false), s2 = sessao(g, dias(-3), b, [[40, 10, 2]]); campo(s2, {perna_poupada: true}); assert.equal(T.historico(b.exercicio_id)[0].segura, false);
});

// ---------- pausa ----------
test('a pausa vale do primeiro dia até a véspera da volta', () => {
  nova(); pausa(dias(-2), dias(3), 'doenca');
  assert.equal(T.pausa(dias(-3)), null); assert.equal(T.pausa(dias(-2)).motivo, 'doenca'); assert.ok(T.pausa(dias(2))); assert.equal(T.pausa(dias(3)), null);
  assert.equal(T.diasDePausa(dias(-6), dias(6)), 5);
});
test('em pausa somem as cobranças de treino, dieta e registro', () => {
  const {te} = nova(); [-40, -38, -36, -33].forEach(d => treinou(dias(d), te));
  const antes = regras(); assert.ok(antes.length, 'sem pausa o treinador cobra'); pausa(dias(-30), dias(5), 'lesao');
  const cobra = ['veredito_semana', 'volume_baixo', 'aderencia_treino', 'cardio_baixo', 'pesagens_insuficientes', 'plato', 'retorno_treino', 'deload', 'proteina_baixa', 'medidas_atrasadas', 'ciclo_treino', 'queda_forca'];
  assert.deepEqual(regras().filter(r => cobra.includes(r)), []); assert.equal(T.sumiu(H), false);
});
test('dor forte continua avisando durante a pausa', () => {
  nova({regioes: [['joelho_direito', null]]}); pausa(dias(-3), dias(5)); N.grava('tb_registro_dor', {registro_dor_id: U.uuid(), regiao_corporal_id: 'joelho_direito', momento_dor_id: 'pos_treino', data_registro: H, intensidade: 8});
  assert.ok(regras().includes('dor_alta'));
});
test('a volta usa a regra de carga que já existe', () => {
  const {te} = nova(); treinou(dias(-30), te); const sem = T.proxima(te, H).carga; pausa(dias(-28), H); assert.equal(T.pausa(H), null);
  assert.equal(T.proxima(te, H).carga, sem); assert.ok(sem < 40); assert.ok(regras().includes('retorno_treino'));
});
test('aderência: dia de pausa não conta contra, e semana inteira parada fica sem nota', () => {
  const {te} = nova(); const inteira = T.aderencia(H); treinou(H, te);
  pausa(dias(-6), dias(-2)); const a = T.aderencia(H); assert.ok(a.partes.every(p => p.alvo >= 1)); assert.ok(a.partes[0].alvo < inteira.partes[0].alvo);
  pausa(dias(-6), dias(1)); assert.equal(T.aderencia(H).nota, null);
});
test('fechar a semana: em pausa a frase diz até quando e não pede treino nem cardio', () => {
  nova(); pausa(H, dias(4)); const f = T.fecharSemana(H).frases; assert.equal(f.length, 2); assert.match(f[0], /^Em pausa/); assert.doesNotMatch(f.join(' '), /[Ff]alta/);
});
test('o ciclo espera: semana com quatro dias parados não conta', () => {
  nova(); N.grava('tb_ciclo', {ciclo_id: U.uuid(), data_inicio: U.addDias(SEG, -21), semanas: 6, rir_inicial: 3, rir_final: 1, semanas_adiadas: 0, deload_pulado: false, data_fim: null});
  const antes = T.ciclo(H).semana; pausa(U.addDias(SEG, -14), U.addDias(SEG, -7)); assert.equal(T.ciclo(H).semana, antes - 1);
});
test('quem lutou nesta semana não sumiu, mesmo sem musculação', () => {
  const {te} = nova(); treinou(dias(-20), te); assert.equal(T.sumiu(H), true); fez(dias(-2), 'luta_de_chao', 60); assert.equal(T.sumiu(H), false); assert.equal(T.parado(H), 20);
});
test('o relatório traz o esforço da atividade e a pausa', () => {
  nova(); fez(dias(-1), 'luta_em_pe', 60, 8); pausa(dias(-5), dias(-2), 'viagem'); const r = T.relatorio(14); assert.match(r, /60 min, esforço 8\/10/); assert.match(r, /Pausa \(viagem\)/);
});

test('volta no domingo depois de seis dias parado: a meta da semana nunca vira zero', () => {
  nova(); const l = T.metaLinha('treinos_semana', H), dom = U.addDias(SEG, 6); N.grava('tb_meta', Object.assign({}, l, {valor: 3})); pausa(SEG, dom); const f = T.fecharSemana(dom).frases.join(' '); assert.doesNotMatch(f, /0 de 0/); assert.match(f, /[Ff]alta/);
});

// ---------- quem não usa, não sente ----------
test('banco sem a 018: nada novo aparece e nada quebra', () => {
  const {te} = nova(); treinou(dias(-1), te); N.linhas('tb_pausa'); assert.deepEqual(T.pausas(), []); assert.equal(T.pausa(H), null); assert.equal(T.diaForte(H), null); assert.equal(T.modo(H).perna, false);
});
