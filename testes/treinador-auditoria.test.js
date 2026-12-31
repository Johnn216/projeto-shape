// Falhas achadas na rodada 1 da auditoria: um teste para cada uma. Todos falhavam antes da correção.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova, carregar, sessao} = require('./apoio');
const g = carregar(); for (const [f, o] of [['calculos', 'CALC'], ['treino-regras', 'RT']]) if (!g[o]) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {RT, N, T, GE, CAT} = g, U = N.U, H = U.hoje(), SEG = U.segundaDe(H), dias = n => U.addDias(H, n), n = (k, s) => Array.from({length: k}, () => s);

function nova(catId, extra) {
  contaNova(extra); const t = T.treinos()[0]; let te = T.prescricao(t.treino_id)[0];
  if (catId) { te = Object.assign({}, te, {exercicio_id: CAT.usar(catId), series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12, rir_alvo: 2}); N.grava('tb_treino_exercicio', te); } return {t, te};
}
const libras = () => N.grava('tb_preferencia_treino', Object.assign({}, N.linhas('tb_preferencia_treino')[0] || {}, {unidade: 'lb'}));
const dor = (regiao, nota) => { N.grava('tb_regiao_monitorada', {regiao_corporal_id: regiao, ativo: true, observacao: null}); N.grava('tb_registro_dor', {registro_dor_id: U.uuid(), regiao_corporal_id: regiao, momento_dor_id: 'pos_treino', data_registro: H, intensidade: nota}); };
// 28 dias de peso mudando "taxa" % por semana (negativo emagrece), sem dieta registrada
function pesando(perfil, taxa) {
  perfil = Object.assign({altura_cm: 175, data_nascimento: '1996-06-15', sexo_biologico_id: 'masculino'}, perfil); contaNova(perfil);
  const pz = T.pontoZero(perfil, dias(-28)); N.linhas('tb_fase').slice().forEach(f => N.apaga('tb_fase', f)); N.linhas('tb_meta').filter(m => m.indicador_id === 'kcal').forEach(m => N.apaga('tb_meta', m)); N.linhas('tb_medicao').slice().forEach(m => N.apaga('tb_medicao', m));
  N.grava('tb_fase', Object.assign({fase_id: U.uuid(), data_inicio: dias(-28), data_fim: null, peso_inicial_kg: perfil.peso_kg, peso_meta_kg: perfil.peso_meta_kg}, pz.fase, {data_inicio: dias(-28)}));
  const kcal = perfil.kcal || pz.metas.kcal; N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'kcal', valor: kcal, vigente_desde: dias(-28), origem_meta_id: 'usuario'});
  for (let i = -28; i <= 0; i++) N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: dias(i), valor: Math.round(perfil.peso_kg * (1 + taxa / 100 * (i + 28) / 7) * 100) / 100});
  return kcal;
}

// ---------- G1 ----------
test('G1: no ganho de massa, subindo rápido demais come menos; subindo devagar come mais', () => {
  let k = pesando({peso_kg: 70, peso_meta_kg: 78}, 0.9), a = T.ajusteCalorias(H); assert.equal(T.peso(H).status, 'rapido'); assert.ok(a.sugerida < k, a.sugerida + ' < ' + k); assert.match(a.motivo, /subindo 0,8\d%/); assert.doesNotMatch(a.motivo, /caindo|-/);
  N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'kcal', valor: k, vigente_desde: dias(-3), origem_meta_id: 'usuario'});      // ajuste recente: sobra o aviso do ritmo
  const al = T.alertas(H), r = al.find(x => x.regra === 'ritmo_rapido'); assert.match(r.titulo, /subindo/); assert.doesNotMatch(r.texto, /músculo/);
  k = pesando({peso_kg: 70, peso_meta_kg: 78}, 0.05); a = T.ajusteCalorias(H); assert.equal(T.peso(H).status, 'lento'); assert.ok(a.sugerida > k, a.sugerida + ' > ' + k); assert.match(a.motivo, /subindo/);
});
test('G1: emagrecendo, o ajuste continua do lado certo', () => {
  let k = pesando({peso_kg: 90, peso_meta_kg: 80}, -1.4), a = T.ajusteCalorias(H); assert.ok(a.sugerida > k); assert.match(a.motivo, /caindo/);
  k = pesando({peso_kg: 90, peso_meta_kg: 80, kcal: 2600}, -0.05); a = T.ajusteCalorias(H); assert.ok(a.sugerida < k);
});
test('G1: o marco do ganho de massa fala em média acima', () => {
  pesando({peso_kg: 70, peso_meta_kg: 85}, 2.2); const x = T.alertas(H).find(y => y.regra === 'marco_peso'); assert.ok(x, 'passou de um marco'); assert.match(x.titulo, /acima de/);
});

// ---------- G2 ----------
test('G2: quem gasta pouco recebe meta abaixo do gasto, nunca abaixo do basal nem mais de 20% de déficit', () => {
  contaNova(); let vistos = 0;
  for (const sx of ['feminino', 'masculino']) for (const alt of [145, 155, 165, 180]) for (const pk of [42, 55, 70, 95, 140]) for (const nasc of ['1950-01-01', '1990-01-01', '2006-01-01']) {
    const p = T.pontoZero({sexo_biologico_id: sx, altura_cm: alt, peso_kg: pk, peso_meta_kg: pk - 5, data_nascimento: nasc}, '2026-12-28'), idade = +('2026') - +nasc.slice(0, 4), basal = 10 * pk + 6.25 * alt - 5 * idade + (sx === 'feminino' ? -161 : 5); vistos++;
    assert.ok(pk - 5 < T.pesoMinimo(alt) ? Math.abs(p.metas.kcal - p.gasto) <= 30 : p.metas.kcal < p.gasto, [sx, alt, pk, p.metas.kcal, p.gasto].join(' '));      // meta abaixo do peso saudável fica na manutenção
    assert.ok(p.metas.kcal >= basal - 1, 'basal'); assert.ok(p.metas.kcal >= p.gasto * 0.8 - 5, 'déficit');
  }
  assert.equal(vistos, 120);
  const p = T.pontoZero({sexo_biologico_id: 'feminino', altura_cm: 155, peso_kg: 55, peso_meta_kg: 50, data_nascimento: '1990-06-15'}, '2026-12-28'); assert.ok(p.metas.kcal < 1770 && p.metas.kcal >= 1400);
});
test('G2: a conta que já começou com meta acima do gasto recebe a correção', () => {
  pesando({peso_kg: 55, peso_meta_kg: 50, altura_cm: 155, sexo_biologico_id: 'feminino', data_nascimento: '1990-06-15', kcal: 1800}, 0); const a = T.ajusteCalorias(H), gt = T.gasto(H).tdee; assert.ok(1800 >= gt); assert.ok(a && a.sugerida < gt, JSON.stringify(a)); assert.match(a.motivo, /gasto/);
});
test('G2: o ajuste do emagrecimento para no limite e diz por quê', () => {
  const p = {peso_kg: 55, peso_meta_kg: 50, altura_cm: 155, sexo_biologico_id: 'feminino', data_nascimento: '1990-06-15'};
  pesando(Object.assign({kcal: 1550}, p), -0.05); const a = T.ajusteCalorias(H), gt = T.gasto(H).tdee; assert.ok(!a || a.sugerida >= gt * 0.8); if (a) assert.match(a.motivo, /Não desce mais/);
});

// ---------- G3 ----------
function ciclo() {      // um ciclo de 5 semanas e o começo do seguinte, dois treinos por semana, sempre obedecendo à sobra pedida
  const {t} = nova(), ini = U.addDias(SEG, -42), pres = T.prescricao(t.treino_id).filter(te => T.proxima(te, H).tipo === 'primeira' && RT.medida(te.exercicio_id).id === 'carga_reps').slice(0, 5);
  [[ini, U.addDias(ini, 34)], [U.addDias(ini, 35), null]].forEach(([de, ate]) => N.grava('tb_ciclo', {ciclo_id: U.uuid(), data_inicio: de, semanas: 5, rir_inicial: 4, rir_final: 1, semanas_adiadas: 0, deload_pulado: false, data_fim: ate}));
  for (let s = 0; s < 7; s++) for (const d of [0, 3]) { const data = U.addDias(ini, s * 7 + d); if (data > H) continue; const m = T.modo(data);
    for (const te of pres) { const rir = T.sobraDe(te, m), rm = 40 * (1 + 12 / 30), reps = Math.max(1, Math.round((rm / 40 - 1) * 30 - rir)); sessao(g, data, te, n(3, [40, reps, rir])); } }
  return pres;
}
test('G3: com a força parada, começar um ciclo novo não vira "força caindo" nem pede deload', () => {
  const pres = ciclo(), f = T.forca(H).filter(x => pres.some(te => te.exercicio_id === x.id || te.exercicio_id === x.exercicio_id)); assert.ok(f.length >= 3);
  f.forEach(x => assert.ok(x.variacaoPct == null || Math.abs(x.variacaoPct) < 3, x.nome + ' ' + x.variacaoPct)); const al = T.alertas(H).map(a => a.regra); assert.ok(!al.includes('queda_forca')); assert.ok(!al.includes('deload'));
});
test('G3: queda de verdade continua aparecendo', () => {
  const {t} = nova(), pres = T.prescricao(t.treino_id).slice(0, 4); [[-35, 10], [-28, 10], [-21, 10], [-9, 6], [-5, 6], [-2, 6]].forEach(([d, r]) => pres.forEach(te => sessao(g, dias(d), te, n(3, [40, r, 2])))); assert.ok(T.alertas(H).some(a => a.regra === 'queda_forca')); });

// ---------- G4 ----------
// Lista escrita à parte da GE.PEGA: a tabela do relatório da auditoria.
const CARREGA = {
  tendao_aquiles_direito: ['agachamento-com-barra', 'afundo-com-barra', 'afundo-com-halteres', 'passada-andando-com-halteres', 'subida-no-banco-com-halteres', 'agachamento-bulgaro-com-halteres', 'leg-press-45-graus', 'escalador', 'panturrilha-sentado'],
  lombar: ['agachamento-hack-com-barra', 'remada-aberta-na-barra-para-posterior-de-ombro', 'remada-unilateral-com-barra', 'agachamento-bulgaro-com-barra', 'afundo-com-barra', 'caminhada-do-fazendeiro-com-halteres', 'desenvolvimento-em-pe-com-barra', 'giro-russo-com-anilha', 'abdominal-completo-com-anilha', 'elevacao-de-posterior-no-banco-ghd', 'roda-abdominal', 'remo-na-maquina', 'panturrilha-em-pe-com-barra', 'crucifixo-inverso-com-halteres', 'agachamento-com-barra', 'levantamento-terra-com-barra'],
  ombro_direito: ['agachamento-com-barra-acima-da-cabeca', 'caminhada-com-carga-acima-da-cabeca', 'puxada-frente', 'remada-renegada', 'pendurar-na-barra', 'elevacao-de-pernas-na-barra', 'balanco-com-kettlebell', 'mergulho-no-banco', 'roda-abdominal'],
  joelho_direito: ['flexao-nordica', 'escalador', 'levantamento-terra-com-barra', 'levantamento-terra-romeno-com-barra', 'agachamento-com-barra', 'agachamento-sissy', 'cadeira-extensora']
};
test('G4: com dor 7 ou mais, todo exercício que carrega a região vem com "não faça" e a troca não carrega', () => {
  for (const r in CARREGA) for (const id of CARREGA[r]) { assert.ok(CAT.por(id), id); const {t, te} = nova(id); dor(r, 8); const a = T.ajustesDor(t.treino_id, H)[te.treino_exercicio_id];
    assert.ok(a, r + ': ' + id); assert.equal(a.tipo, 'parar', id); assert.match(a.texto, /Não faça hoje.*(Troque ou pule|Pule este)/); if (a.troca) assert.ok(!CARREGA[r].includes(a.troca.catalogo_id), a.troca.catalogo_id); }
});
test('G4: em 7 o aviso manda procurar profissional; em 6 vale a regra de antes', () => {
  let {t, te} = nova('agachamento-com-barra'); dor('joelho_direito', 7); assert.match(T.alertas(H).find(a => a.regra === 'dor_alta').texto, /médico ou fisioterapeuta/); assert.equal(T.ajustesDor(t.treino_id, H)[te.treino_exercicio_id].tipo, 'parar');
  ({t, te} = nova('agachamento-com-barra')); dor('joelho_direito', 6); assert.doesNotMatch(T.alertas(H).find(a => a.regra === 'dor_alta').texto, /Não faça/); assert.notEqual(T.ajustesDor(t.treino_id, H)[te.treino_exercicio_id].tipo, 'parar');
});
test('G4: o programa montado não inclui o que carrega a região', () => {
  for (const r in CARREGA) for (const eq of [[], ['halter'], ['barra', 'halter', 'anilha'], ['maquina', 'maquina_anilha', 'polia'], ['peso_corporal']]) for (const d of [3, 5]) { contaNova(); dor(r, 8);
    const r0 = {objetivo: 'hipertrofia', nivel: 'intermediario', dias_semana: d, minutos_treino: 60, equipamentos: eq, musculos_foco: []}, m = GE.monta(r0, H); m.treinos.forEach(t => t.ex.forEach(e => assert.ok(!CARREGA[r].includes(e.catalogo_id), r + ': ' + e.catalogo_id))); assert.match(GE.avisoDe(r0, m), /médico ou fisioterapeuta/); }
});

// ---------- M1, M2 ----------
test('M1: barra fixa com lastro sobe e desce a carga', () => {
  const {te} = nova('barra-fixa-com-lastro'); sessao(g, dias(-7), te, n(3, [10, 12, 2])); let p = T.proxima(te, H); assert.deepEqual([p.tipo, p.carga], ['subir', 12.5]);
  const b = nova('barra-fixa-com-lastro').te; [-14, -7].forEach(d => sessao(g, dias(d), b, n(3, [10, 6, 0]))); p = T.proxima(b, H); assert.equal(p.tipo, 'reduzir'); assert.ok(p.carga < 10 && p.carga >= 0);
});
test('M2: tirar 2,5 kg de lastro não é perder metade da força', () => {
  const {te} = nova('barra-fixa-com-lastro'); [-35, -28, -21].forEach(d => sessao(g, dias(d), te, n(3, [5, 8, 2]))); [-10, -6, -2].forEach(d => sessao(g, dias(d), te, n(3, [2.5, 8, 2])));
  const f = T.forca(H).find(x => x.nome === N.por('tb_exercicio', te.exercicio_id).nome); assert.ok(f.variacaoPct > -6 && f.variacaoPct < 0, String(f.variacaoPct));
});

// ---------- M3 ----------
test('M3: rampa sem alvo por série mantém uma carga para cada série', () => {
  const {t, te} = nova('supino-reto-na-maquina'); N.grava('tb_treino_exercicio', Object.assign({}, te, {series_alvo: 4})); const te4 = N.por('tb_treino_exercicio', te.treino_exercicio_id), antes = [50, 60, 70, 80]; sessao(g, dias(-7), te4, antes.map(c => [c, 12, 2]));
  const p = T.proxima(te4, H); assert.equal(p.tipo, 'subir'); assert.equal(p.cargas.length, 4); p.cargas.forEach((c, i) => assert.ok(c > antes[i] && c <= antes[i] + 5, i + ': ' + c));
  const it = RT.rascunho(H, t.treino_id).itens[0], px = RT.dica(it, H, null); antes.forEach((a, j) => { const c = RT.previsto(it, j, px).c; assert.ok(c > a && c <= a + 5, 'série ' + (j + 1) + ': ' + c); });
});

// ---------- reduzir nunca sobe ----------
test('reduzir nunca sugere carga maior; sem degrau abaixo, mantém e diz isso (kg e lb)', () => {
  for (const lb of [false, true]) for (const [id, cs] of [['rosca-na-polia', [1, 2, 2.27, 2.5, 5, 20]], ['supino-reto-na-maquina', [2, 3, 4.54, 5, 7, 40]], ['rosca-direta-com-halteres', [1, 2, 3, 12]], ['agachamento-com-barra', [1, 2.5, 20, 100]]]) for (const c of cs) {
    const {t, te} = nova(id); if (lb) libras(); [-14, -7].forEach(d => sessao(g, dias(d), te, n(3, [c, 5, 0]))); const p = T.proxima(te, H); assert.ok(p.carga <= c, [lb, id, c, p.carga].join(' ')); assert.equal(p.tipo, p.carga < c ? 'reduzir' : 'manter');
    if (p.carga === c) assert.match(p.texto, /Não há peso menor/); const it = RT.rascunho(H, t.treino_id).itens[0], px = RT.dica(it, H, null), v = RT.previsto(it, 0, px).c; assert.ok(v <= c + 0.01, 'na tela: ' + [lb, id, c, v].join(' '));
    const x = nova(id).te; if (lb) libras(); sessao(g, dias(-60), x, n(3, [c, 12, 2])); assert.ok(T.proxima(x, H).carga <= c, 'volta de pausa ' + c);
  }
});

// ---------- M6 ----------
test('M6: depois de 200 dias parado, a carga volta em poucos treinos, sem passar da antiga', () => {
  const {te} = nova('supino-reto-com-barra'); sessao(g, dias(-240), te, n(3, [100, 10, 2])); let treinos = 0, c = null;
  for (let d = -40; d <= 0 && c !== 100; d += 4) { const p = T.proxima(te, dias(d)), ante = c; c = p.carga; if (ante) assert.ok(c <= ante * 1.1 + 2.5 && c <= 100, ante + ' → ' + c); treinos++; sessao(g, dias(d), te, n(3, [c, 12, 4])); if (ante && c < 100) assert.match(p.texto, /Antes da pausa eram 100 kg/); }
  assert.equal(c, 100); assert.ok(treinos <= 11, treinos + ' treinos');
});
test('M6: quem não está sobrando não acelera', () => {
  const {te} = nova('supino-reto-com-barra'); sessao(g, dias(-240), te, n(3, [100, 10, 2])); sessao(g, dias(-4), te, n(3, [60, 9, 1])); assert.notEqual(T.proxima(te, H).tipo, 'subir');
});

// ---------- M7 ----------
test('M7: em libras, o alerta de recorde e o relatório saem em libras', () => {
  const {te} = nova('supino-reto-com-barra'); libras(); [-28, -21, -14].forEach(d => sessao(g, dias(d), te, n(3, [60, 10, 2]))); sessao(g, dias(-1), te, n(3, [70, 10, 2]));
  const r = [H, dias(-1)].map(d => T.alertas(d).find(a => a.regra === 'recorde')).find(Boolean); assert.ok(r, 'há recorde'); assert.match(r.titulo + r.texto, /154(,\d+)? lb/); assert.doesNotMatch(r.titulo + r.texto, /70 kg/);
  const rel = T.relatorio(30), linha = rel.split('\n').filter(l => /Supino/i.test(l)).join(' '); assert.match(linha, /154(,\d+)?×10/); assert.match(rel, /TREINOS \(cargas em lb\)/); assert.match(rel, /\d lb/);
});

// ---------- M8 ----------
test('M8: a série com drops conta 1 no volume da semana e inteira na carga total', () => {
  const {te} = nova('rosca-direta-com-halteres'), v = () => T.volume(SEG).find(x => x.id === 'biceps').feito;
  sessao(g, SEG, te, n(3, [10, 10, 1])); const s = N.linhas('tb_sessao')[0], so = v(), carga = T.resumoSessao(s).volume, se = N.linhas('tb_sessao_exercicio')[0]; assert.ok(so > 0);
  [4, 5].forEach(o => N.grava('tb_serie', Object.assign({}, N.linhas('tb_serie')[0], {serie_id: U.uuid(), sessao_exercicio_id: se.sessao_exercicio_id, ordem: o, tipo_serie_id: 'drop', carga_kg: 6})));
  assert.equal(v(), so); assert.equal(T.resumoSessao(s).volume, carga + 120);
});

// ---------- leves ----------
test('L1: quem treina 3 vezes por semana também recebe a sugestão de deload', () => {
  const {te} = nova(); N.linhas('tb_meta').filter(m => m.indicador_id === 'treinos_semana').forEach(m => N.grava('tb_meta', Object.assign({}, m, {valor: 3, vigente_desde: dias(-200)})));
  if (!N.linhas('tb_meta').some(m => m.indicador_id === 'treinos_semana')) N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'treinos_semana', valor: 3, vigente_desde: dias(-200), origem_meta_id: 'usuario'});
  for (let s = 1; s <= 9; s++) [0, 2, 4].forEach(d => sessao(g, U.addDias(SEG, -7 * s + d), te, n(2, [40, 8, 2]))); assert.equal(T.semanasSeguidas(H), 9); assert.ok(T.alertas(H).some(a => a.regra === 'deload'));
});
test('L2: cargas diferentes nas duas sessões: o texto cita só a última', () => {
  const {te} = nova('supino-reto-com-barra'); sessao(g, dias(-14), te, n(3, [60, 6, 0])); sessao(g, dias(-7), te, n(3, [55, 6, 0])); const p = T.proxima(te, H); assert.match(p.texto, /a última com 55 kg/); assert.doesNotMatch(p.texto, /repetições com 55 kg/);
});
test('L3: fora do emagrecimento, nenhum alerta fala em cutting ou déficit', () => {
  for (const meta of [78, 70]) { pesando({peso_kg: 70, peso_meta_kg: meta}, 0); const te = T.prescricao(T.treinos()[0].treino_id); te.slice(0, 5).forEach(x => { [-35, -28].forEach(d => sessao(g, dias(d), x, n(3, [60, 10, 1]))); sessao(g, U.addDias(SEG, -3), x, n(12, [40, 10, 1])); });      // sempre na semana passada: é dela que os alertas falam
    const xs = T.alertas(H); assert.ok(xs.length); xs.forEach(a => assert.doesNotMatch(a.titulo + ' ' + a.texto, /cutting|déficit/i, a.regra)); }
});
test('L4: só com o peso do corpo, o aviso diz como resolver o bíceps', () => {
  contaNova(); const r = {objetivo: 'hipertrofia', nivel: 'intermediario', dias_semana: 2, minutos_treino: 60, equipamentos: ['peso_corporal'], musculos_foco: []}, m = GE.monta(r, H); assert.ok(m.baixos.includes('biceps')); assert.match(GE.avisoDe(r, m), /elástico ou um halter/);
});
test('L5: iniciante sem resposta salva começa com até 3 dias', () => { contaNova(); const r = GE.respostas(); assert.equal(r.nivel, 'iniciante'); assert.ok(r.dias_semana <= 3); });

// ---------- auditoria de dados, falha 12 ----------
test('variedade: abrir as rotinas não cria exercício; começar cria; o que ficou sem série sai', () => {
  contaNova(); N.grava('tb_preferencia_programa', {variedade: 'toda_semana'}); const total = () => N.linhas('tb_exercicio').length, antes = total(); let dia = null;
  for (const d of [H, dias(7)]) for (const t of T.treinos()) { const e = RT.rascunho(d, t.treino_id); e.itens.forEach(it => { assert.notEqual(RT.linhaEx(it.se.exercicio_id).nome, undefined); RT.dica(it, d, t.treino_id); }); if (e.itens.some(it => it.se.exercicio_id !== it.te0.exercicio_id && !N.por('tb_exercicio', it.se.exercicio_id))) dia = {d, t, e}; }
  assert.equal(total(), antes, 'só olhar não grava'); assert.ok(dia, 'há variação nova');
  const vars = dia.e.itens.filter(it => it.se.exercicio_id !== it.te0.exercicio_id && !N.por('tb_exercicio', it.se.exercicio_id)); assert.ok(vars.length > 1);
  const m = RT.gravaRascunho(dia.e); vars.forEach(v => assert.ok(N.por('tb_exercicio', v.se.exercicio_id))); const s1 = T.seriesDe(vars[0].se.sessao_exercicio_id)[0]; N.grava('tb_serie', Object.assign({}, s1, {carga_kg: 10, repeticoes: 10, concluida_em: U.agora()}));
  RT.limpaVariacao(m.sessao.sessao_id); assert.ok(N.por('tb_exercicio', vars[0].se.exercicio_id), 'o que foi treinado fica');
  vars.slice(1).forEach(v => { assert.equal(N.por('tb_exercicio', v.se.exercicio_id), null); assert.equal(N.por('tb_sessao_exercicio', v.se.sessao_exercicio_id).exercicio_id, v.te0.exercicio_id); }); assert.equal(total(), antes + 1);
});

test('variedade: apagar um treino começado tira da conta só o que a variação criou', () => {
  contaNova(); N.grava('tb_preferencia_programa', {variedade: 'toda_semana'}); const falta = x => !N.por('tb_exercicio', x), de = it => it.se.exercicio_id;
  let e = null; for (const d of [H, dias(7)]) for (const t of T.treinos()) { const r = RT.rascunho(d, t.treino_id); if (!e && r.itens.filter(it => falta(de(it))).length > 1) e = r; } assert.ok(e);
  const vars = e.itens.filter(it => falta(de(it))).map(de), meu = CAT.criar({nome: 'Meu exercício', tipo_equipamento_id: 'halter', eh_composto: false, principal: 'biceps', auxiliares: []}), escolhido = CAT.usar('agachamento-sissy');
  const m = RT.gravaRascunho(e), te = T.prescricao(T.treinos()[0].treino_id)[0]; N.grava('tb_treino_exercicio', Object.assign({}, te, {exercicio_id: vars[0]}));      // uma delas foi para a rotina
  N.apagaArvore('tb_sessao', m.sessao); RT.tiraVariacoes();
  assert.ok(!falta(vars[0]), 'a que está na rotina fica'); vars.slice(1).forEach(v => assert.ok(falta(v))); assert.ok(!falta((meu && meu.exercicio_id) || meu)); assert.ok(!falta(escolhido));
});
