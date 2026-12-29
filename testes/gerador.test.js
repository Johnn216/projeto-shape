// Gerador (js/gerador.js): programa por objetivo (24), variedade e exercícios recusados (29), listas de dor.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {contaNova, carregar} = require('./apoio');
const g = carregar(), {N, T, GE, CAT, PL} = g, U = N.U, H = U.hoje();
const R0 = {objetivo: 'hipertrofia', nivel: 'intermediario', dias_semana: 4, minutos_treino: 60, equipamentos: [], musculos_foco: []};
const EQ = {tudo: [], halteres: ['halter'], corpo: ['peso_corporal'], elastico: ['elastico'], kettlebell: ['kettlebell'], livre: ['barra', 'halter', 'anilha'], maquinas: ['maquina', 'maquina_anilha', 'polia']};
const abre = m => PL.abre({nome: m.nome, treinos: m.treinos}).d, itens = m => [].concat.apply([], m.treinos.map(t => t.ex.map(e => CAT.por(e.catalogo_id))));

test('as listas do gerador só usam exercícios que existem, no grupo certo e contados em repetições', () => {
  contaNova(); for (const gm in GE.MOV) GE.MOV[gm].flat().forEach(id => { const x = CAT.por(id); assert.ok(x, id); assert.equal(x.principal, gm, id); assert.match(x.registro, /reps|lastro/, id); });
});
test('as listas de dor só usam exercícios que existem, e nenhuma troca carrega a região', () => {
  for (const r in GE.POUPA) for (const gm in GE.POUPA[r]) GE.POUPA[r][gm].forEach(id => { assert.ok(CAT.por(id), id); assert.equal(GE.exige(id, r === 'tendao' ? 'tendao_aquiles_direito' : r), false, id); });
  for (const r in GE.PEGA) { const P = GE.PEGA[r]; P.f.concat(P.F).forEach(f => assert.ok(CAT.ITENS.some(x => x.familia === f), 'família ' + f)); assert.ok(CAT.ITENS.some(x => P.i.test(x.id)), r); }
  for (const r of N.linhas('tb_regiao_corporal')) assert.notEqual(GE.exige('burpee', r.regiao_corporal_id), undefined);
});
test('todo programa passa na avaliação do editor, cabe no tempo e tem os dias pedidos', () => {
  contaNova(); let n = 0;
  for (const objetivo in GE.OBJ) for (const nivel in GE.NIVEL) for (let dias_semana = 1; dias_semana <= 7; dias_semana++) for (const minutos_treino of [30, 60, 90]) for (const e in EQ) for (const musculos_foco of [[], ['ombros', 'gluteos']]) {
    const r = {objetivo, nivel, dias_semana, minutos_treino, equipamentos: EQ[e], musculos_foco}, m = GE.monta(r, H), a = PL.avalia(abre(m)), q = JSON.stringify(r); n++;
    assert.deepEqual(a.erros, [], q); assert.deepEqual(a.avisos.filter(x => x.grav === 'atencao'), [], q); assert.equal(a.dias, dias_semana, q); a.treinos.forEach(t => assert.ok(t.minutos <= minutos_treino, q + ' ' + t.minutos));
    if (EQ[e].length) itens(m).forEach(x => assert.ok(EQ[e].includes(x.equip) || x.equip === 'peso_corporal', q + ' ' + x.id));
  }
  assert.equal(n, 4 * 3 * 7 * 3 * 7 * 2);
});
test('com uma hora e a academia toda, a semana fecha o mínimo de todos os grupos', () => {
  contaNova(); for (const objetivo in GE.OBJ) for (const dias_semana of [4, 6]) assert.deepEqual(GE.monta(Object.assign({}, R0, {objetivo, dias_semana}), H).baixos, [], objetivo + dias_semana);
});
test('o objetivo muda as repetições, o foco aumenta o volume e o iniciante não recebe os difíceis', () => {
  contaNova(); const m = o => GE.monta(Object.assign({}, R0, o), H), reps = x => Math.min.apply(null, [].concat.apply([], x.treinos.map(t => t.ex.map(e => e.repeticoes_max)))); assert.equal(reps(m({objetivo: 'forca'})), 6); assert.equal(reps(m({objetivo: 'resistencia'})), 20);
  const vol = o => PL.avalia(abre(m(o))).volume.find(v => v.id === 'gluteos').series; assert.ok(vol({musculos_foco: ['gluteos']}) > vol({}));
  assert.ok(!itens(m({nivel: 'iniciante'})).some(x => ['barra-fixa', 'agachamento-com-barra', 'levantamento-terra-romeno-com-barra'].includes(x.id)));
});
test('as mesmas respostas montam sempre o mesmo programa', () => { contaNova(); assert.deepEqual(GE.monta(R0, H), GE.monta(R0, H)); });
test('nenhum exercício bloqueado por dor ou recusado entra', () => {
  for (const r of ['tendao_aquiles_direito', 'ombro_esquerdo', 'joelho_direito', 'lombar', 'cotovelo_direito']) { contaNova({regioes: [[r, null]]}); N.grava('tb_registro_dor', {registro_dor_id: U.uuid(), regiao_corporal_id: r, momento_dor_id: 'dia_a_dia', data_registro: H, intensidade: 7});
    for (const e in EQ) { const m = GE.monta(Object.assign({}, R0, {equipamentos: EQ[e]}), H); assert.ok(m.treinos.length, r + e); itens(m).forEach(x => assert.ok(!GE.exige(x, r), r + ' ' + x.id)); assert.equal(PL.avalia(abre(m)).valido, true); assert.match(GE.avisoDe(R0, m), /por causa da dor/); } }
  contaNova(); const antes = itens(GE.monta(R0, H))[0].id; GE.recusa(antes, true); assert.ok(!itens(GE.monta(R0, H)).some(x => x.id === antes));
});

// ---------- 29 ----------
test('não sugerir de novo: some das trocas e volta quando se desfaz', () => {
  contaNova(); const te = T.prescricao(T.treinos()[0].treino_id)[0], um = CAT.substitutos(te.exercicio_id)[0], ref = um.item ? um.item.id : um.id, tem = () => CAT.substitutos(te.exercicio_id, 30).some(x => x.nome === um.nome);
  GE.recusa(ref, true); GE.recusa(ref, true); assert.equal(tem(), false); assert.equal(N.pref('tb_preferencia_programa').exercicios_recusados.length, 1); GE.recusa(ref, false); assert.equal(tem(), true); assert.deepEqual(N.pref('tb_preferencia_programa').exercicios_recusados, []);
});
const isolados = () => [].concat.apply([], T.treinos().map(t => T.prescricao(t.treino_id))).filter(te => !(N.por('tb_exercicio', te.exercicio_id) || {}).eh_composto);
const pref = v => N.grava('tb_preferencia_programa', Object.assign({}, N.linhas('tb_preferencia_programa')[0] || {}, {variedade: v}));
test('variedade: manter nunca troca; toda semana alterna com o original e não muda dentro da semana', () => {
  contaNova(); const xs = isolados(), seg = U.segundaDe(H), sem = k => xs.map(te => GE.variacao(te, U.addDias(seg, 7 * k))); assert.ok(sem(0).concat(sem(1)).every(x => x === null)); pref('toda_semana');
  const a = sem(0), b = sem(1), c = sem(2); assert.deepEqual(a, c); assert.ok(a.every(x => !x) !== b.every(x => !x), 'uma semana com o original, outra com a variação');
  const v = a.some(Boolean) ? 0 : 1, te = xs[sem(v).findIndex(Boolean)], id = GE.variacao(te, U.addDias(seg, 7 * v)); CAT.usar(id); assert.equal(GE.variacao(te, U.addDias(seg, 7 * v + 6)), id, 'entrar na conta não muda a escolha');
  const it = CAT.por(id); assert.equal(it.composto, false); assert.equal(it.principal, CAT.doExercicio(te.exercicio_id).principal);
});
test('variedade por ciclo: só troca com ciclo, e cada ciclo tem a sua', () => {
  contaNova(); pref('por_ciclo'); const xs = isolados(), seg = U.segundaDe(H); assert.ok(xs.every(te => !GE.variacao(te, H))); T.comecaCiclo(seg, 4); assert.ok(xs.every(te => !GE.variacao(te, H)), 'o primeiro ciclo é o plano como está');
  T.comecaCiclo(U.addDias(seg, 28), 4); assert.ok(xs.some(te => GE.variacao(te, U.addDias(seg, 28)))); assert.ok(xs.every(te => !GE.variacao(te, H)), 'o ciclo de antes continua como era');
});
