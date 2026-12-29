// Falhas achadas na rodada 2 da auditoria: um teste para cada uma. Todos falhavam antes da correção.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova, carregar, sessao} = require('./apoio');
const g = carregar(); for (const [f, o] of [['calculos', 'CALC'], ['treino-regras', 'RT']]) if (!g[o]) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {RT, N, T, GE, CAT, PL} = g, U = N.U, H = U.hoje(), dias = n => U.addDias(H, n), vezes = (k, s) => Array.from({length: k}, () => s);
let semente = 1; const sorteio = () => (semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648, normal = () => { let s = 0; for (let i = 0; i < 12; i++) s += sorteio(); return s - 6; };

function nova(catId, extra) {
  contaNova(extra); const t = T.treinos()[0], te = Object.assign({}, T.prescricao(t.treino_id)[0], {exercicio_id: CAT.usar(catId), series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12, rir_alvo: 2}); N.grava('tb_treino_exercicio', te); return {t, te};
}

// ---------- 2G2: força caindo só quando cai ----------
// Uma pessoa segue a tela por semanas, com cansaço de série para série e a oscilação normal do dia. forca(semana) multiplica o que ela aguenta. Devolve os dias com 3 ou mais exercícios em queda.
function treinando(tamanho, forca, anota, seed, semanas) {
  semente = seed; const ini = '2026-01-05'; contaNova({peso_kg: 80, peso_meta_kg: 80, altura_cm: 178});
  const m = GE.monta({objetivo: 'hipertrofia', nivel: 'intermediario', dias_semana: 3, minutos_treino: 45, equipamentos: ['barra', 'halter', 'polia'], musculos_foco: []}, ini); PL.salvar(PL.abre({nome: m.nome, treinos: m.treinos}).d); N.linhas('tb_plano').slice().forEach(p => N.grava('tb_plano', Object.assign({}, p, {vigente_desde: ini})));
  if (tamanho) T.comecaCiclo(ini, tamanho); const avisos = [];
  for (let i = 0; i < semanas * 7; i++) {
    const d = U.addDias(ini, i), c = T.ciclo(d), t = T.treinoDoDia(d); if (tamanho && (!c || c.acabou)) T.comecaCiclo(d, tamanho); if (!t) continue;
    const e = RT.gravaRascunho(RT.rascunho(d, t.treino_id));
    e.itens.forEach(it => { const px = RT.dica(it, d, t.treino_id), rm = (px.med.id === 'carga_reps' ? 90 : 110) * forca(i / 7), corpo = px.med.id === 'carga_reps' ? 0 : 80; if (!px.med.r) return;
      it.series.forEach((x, j) => { const pv = RT.previsto(it, j, px); let carga = pv.c; if (carga == null) carga = Math.round(rm / (1 + (it.te.repeticoes_max + it.te.rir_alvo) / 30) / 2.5) * 2.5;
        const max = Math.max(1, Math.floor(30 * (rm * (1 - 0.015 * j) * (1 + 0.012 * normal()) / (corpo + carga || 1) - 1))), reps = Math.max(1, Math.min(max, pv.r, Math.max(1, max - it.te.rir_alvo)));
        N.grava('tb_serie', Object.assign(x, {carga_kg: carga, repeticoes: reps, rir: anota ? Math.min(4, max - reps) : null, concluida_em: d + 'T10:0' + j + ':00Z'})); }); });
    const s = N.por('tb_sessao', e.sessao.sessao_id); N.grava('tb_sessao', Object.assign({}, s, {iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'}));
    if (T.forca(d).filter(x => x.variacaoPct != null && x.variacaoPct <= -T.R.quedaForcaPct).length >= T.R.quedaForcaExercicios) avisos.push(Math.floor(i / 7) + 1);
  }
  return avisos;
}
const CICLOS = [0, 4, 5, 6, 8];
test('2G2: com a força subindo ou parada, nenhum tamanho de ciclo inventa "força caindo"', () => {
  for (const c of CICLOS) for (const anota of [true, false]) for (const [nome, f] of [['subindo', s => 1 + 0.008 * s], ['parada', () => 1]]) for (const seed of [3, 11]) assert.deepEqual(treinando(c, f, anota, seed, 10), [], ['ciclo ' + c, nome, anota ? 'com sobra anotada' : 'sem sobra anotada', 'semente ' + seed].join(', '));
});
test('2G2: a força caindo de verdade é avisada em todo tamanho de ciclo', () => {
  for (const c of CICLOS) for (const anota of [true, false]) { const a = treinando(c, s => s < 5 ? 1 : Math.max(0.85, 1 - 0.075 * (s - 5)), anota, 5, 12); assert.ok(a.length && a[0] >= 6, 'ciclo ' + c + (anota ? '' : ', sem sobra anotada') + ': ' + a.join()); }
});
test('2G2: quem acabou de sair da semana leve não recebe outra', () => {
  const {t} = nova('supino-reto-com-barra'), pres = T.prescricao(t.treino_id).slice(0, 5); [[-35, 10], [-28, 10], [-23, 10], [-5, 5], [-2, 5]].forEach(([d, r]) => pres.forEach(te => sessao(g, dias(d), te, vezes(3, [40, r, 1]))));
  const tem = r => T.alertas(H).some(a => a.regra === r); assert.ok(tem('queda_forca') && tem('deload'));
  pres.forEach(te => sessao(g, dias(-9), te, vezes(2, [40, 7, 3]))); N.linhas('tb_sessao').filter(s => s.data_sessao === dias(-9)).forEach(s => N.grava('tb_sessao', Object.assign({}, s, {eh_deload: true}))); assert.ok(tem('queda_forca')); assert.ok(!tem('deload'));
});

// ---------- peso e dieta ----------
const GENTE = {mulher: {peso_kg: 60, peso_meta_kg: 58, altura_cm: 165, data_nascimento: '1996-05-10', sexo_biologico_id: 'feminino'}, homem: {peso_kg: 105, peso_meta_kg: 85, altura_cm: 178, data_nascimento: '1995-06-15', sexo_biologico_id: 'masculino'}, ganha: {peso_kg: 78, peso_meta_kg: 80, altura_cm: 180, data_nascimento: '1995-06-15', sexo_biologico_id: 'masculino'}};
const pesa = (d, v) => N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: Math.round(v * 10) / 10}), come = (d, kcal) => N.grava('tb_refeicao', {refeicao_id: U.uuid(), data_refeicao: d, tipo_refeicao_id: 'almoco', descricao: 'x', kcal: Math.round(kcal), proteina_g: 120, carboidrato_g: 0, gordura_g: 0});
const comecou = ini => [['tb_fase', 'data_inicio'], ['tb_meta', 'vigente_desde'], ['tb_medicao', 'data_medicao']].forEach(([t, c]) => N.linhas(t).slice().forEach(l => N.grava(t, Object.assign({}, l, {[c]: ini}))));
// A pessoa come o que a meta manda e aceita todo ajuste; a balança oscila como as de verdade. dia(d) roda no fim de cada dia.
function vive(p, ativ, n, seed, dia, extra) {
  semente = seed; const ini = '2026-01-05'; contaNova(p); comecou(ini); let peso = p.peso_kg; const mudou = [];
  for (let i = 0; i < n; i++) { const d = U.addDias(ini, i), gasto = (10 * peso + 6.25 * p.altura_cm - 5 * 30 + (p.sexo_biologico_id === 'feminino' ? -161 : 5)) * ativ, meta = T.meta('kcal', d); come(d, meta * (1 + 0.03 * normal()) * (extra || 1)); peso += (meta * (extra || 1) - gasto) / 7700; pesa(d, peso + 0.35 * normal());
    T.viraFase(d); const aj = T.ajusteCalorias(d); if (aj) { mudou.push({i, de: aj.atual, para: aj.sugerida, gasto}); N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'kcal', valor: aj.sugerida, vigente_desde: d, origem_meta_id: 'algoritmo', motivo: null}); } if (dia) dia(d, i, peso); }
  return {peso, mudou};
}
test('2G3: ao bater a meta, a dieta passa para manutenção e o peso fica lá', () => {
  for (const [p, alvo] of [[GENTE.mulher, 58], [GENTE.ganha, 80]]) for (const seed of [1, 2, 3]) { let virou = null; const r = vive(p, 1.5, 182, seed, d => { if (!virou && T.fase().tipo_fase_id === 'manutencao') virou = d; });
    assert.ok(virou, 'virou manutenção'); assert.equal(T.fase().tipo_fase_id, 'manutencao', 'não volta sozinho'); assert.equal(+T.fase().peso_meta_kg, alvo); assert.ok(Math.abs(r.peso - alvo) < 2, alvo + ' → ' + r.peso.toFixed(1)); assert.equal(N.linhas('tb_fase').length, 2); }
});
function perto(valores) { contaNova(GENTE.mulher); comecou(dias(-40)); N.linhas('tb_medicao').slice().forEach(m => N.apaga('tb_medicao', m)); valores.forEach((v, i) => pesa(dias(i - valores.length + 1), v)); }
test('2G3: vale a média de vários dias, não uma pesagem nem um número digitado errado', () => {
  perto([59, 58.9, 58.8, 58.7, 58.6, 57.4]); assert.equal(T.chegada(H), null, 'um dia abaixo'); assert.equal(T.viraFase(H), false); perto([59, 58.9, 58.8, 50, 58.6, 58.6]); assert.equal(T.chegada(H), null, 'erro de digitação');
  perto([57.9, 57.8]); assert.equal(T.chegada(H), null, 'só duas pesagens'); perto([58.2, 58, 57.9, 57.8, 57.9]); assert.ok(T.chegada(H));
});
test('2G3: o aviso conta que virou manutenção, oferece nova meta e não cobra ritmo', () => {
  perto([58.2, 58, 57.9, 57.8, 57.9]); const antes = T.meta('kcal', H); assert.equal(T.viraFase(H), true); assert.equal(T.viraFase(H), false, 'uma vez só'); assert.ok(T.meta('kcal', H) > antes + 100);
  const al = T.alertas(H), a = al.find(x => x.regra === 'marco_peso'); assert.match(a.titulo, /Meta de peso atingida: 58 kg/); assert.match(a.texto, /manutenção, com 1[.\d]+ kcal/); assert.equal(a.acao.tipo, 'nova_meta'); assert.ok(!al.some(x => /^ritmo|^ajuste/.test(x.regra))); assert.deepEqual(T.marcos(H), []);
  const f = N.linhas('tb_fase').find(x => x.data_fim); assert.equal(f.data_fim, dias(-1)); assert.equal(N.linhas('tb_fase').filter(x => !x.data_fim).length, 1);
});
test('2G3: o peso oscila de volta e a dieta segue na manutenção; se sair de verdade, o app oferece', () => {
  perto([58.2, 58, 57.9, 57.8, 57.9]); T.viraFase(H); const k = T.meta('kcal', H); for (let i = 1; i <= 20; i++) { pesa(dias(i), 58.4 + (i % 2 ? 0.4 : -0.3)); T.viraFase(dias(i)); } assert.equal(T.fase().tipo_fase_id, 'manutencao'); assert.equal(T.meta('kcal', dias(20)), k);
  for (let i = 21; i <= 30; i++) pesa(dias(i), 61); const a = T.alertas(dias(30)).find(x => /acima do que você quer manter/.test(x.titulo)); assert.ok(a); assert.equal(a.acao.tipo, 'nova_meta'); assert.equal(T.fase().tipo_fase_id, 'manutencao');
});
test('2G3: nova meta abre a fase certa, com calorias e proteína novas, e mantém a proteína digitada', () => {
  perto([58.2, 58, 57.9, 57.8, 57.9]); T.viraFase(H); const manter = T.meta('kcal', H);
  let v = T.novaMeta(54, dias(1)); assert.equal(v.tipo, 'cutting'); assert.equal(T.fase().tipo_fase_id, 'cutting'); assert.equal(+T.fase().ritmo_max_pct_semana, 1); assert.ok(T.meta('kcal', dias(1)) < manter); assert.ok(T.meta('kcal', dias(1)) >= T.gasto(dias(1)).tdee * 0.8 - 50); assert.equal(T.meta('proteina_g', dias(1)), 110);
  v = T.novaMeta(62, dias(1)); assert.equal(v.tipo, 'bulking'); assert.equal(N.linhas('tb_fase').filter(f => !f.data_fim).length, 1, 'mudar de ideia no mesmo dia troca a mesma linha'); assert.ok(T.meta('kcal', dias(1)) > manter - 50); N.linhas('tb_fase').forEach(f => assert.ok(!f.data_fim || f.data_fim >= f.data_inicio));
  N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'proteina_g', valor: 150, vigente_desde: dias(2), origem_meta_id: 'usuario'}); T.novaMeta(58, dias(3)); assert.equal(T.meta('proteina_g', dias(3)), 150); assert.equal(T.fase().tipo_fase_id, 'manutencao'); assert.equal(T.novaMeta(12, dias(3)), null);
});
test('2G3: dois aparelhos que percebem a meta criam a mesma fase', () => {
  perto([58.2, 58, 57.9, 57.8, 57.9]); const f = T.fase(); T.viraFase(H); const id = T.fase().fase_id; N.apaga('tb_fase', T.fase()); N.grava('tb_fase', Object.assign({}, f, {data_fim: null})); T.viraFase(H); assert.equal(T.fase().fase_id, id);
});
test('2M1, 2M2 e 2L3: seguindo a dieta, a meta não despenca, ninguém é cobrado e ela não sobe e desce sem parar', () => {
  for (const seed of [977, 1954, 2931, 3908]) { let cobrou = 0; const r = vive(GENTE.homem, 1.35, 140, seed, d => { cobrou += T.alertas(d).some(a => a.regra === 'ritmo_lento') ? 1 : 0; });
    r.mudou.forEach(m => assert.ok(m.de - m.para <= 200, 'dia ' + m.i + ': ' + m.de + ' → ' + m.para)); assert.equal(r.mudou.filter(m => m.i < 20).length, 0, 'antes de 3 semanas a balança ainda engana'); assert.equal(cobrou, 0); assert.ok(r.mudou.length <= 4, r.mudou.length + ' mudanças em 20 semanas'); }
});
test('2M2: quem come acima da meta ouve isso, sem culpar o registro; sem registro, o app pergunta por ele', () => {
  vive(GENTE.homem, 1.35, 30, 5, null, 1.2); const d = '2026-02-03', a = T.alertas(d).find(x => x.regra === 'ritmo_lento'); assert.ok(a, 'avisa'); assert.match(a.texto, /Você comeu em média [\d.]+ kcal, acima da meta/); assert.doesNotMatch(a.texto, /registro/);
  contaNova(GENTE.homem); comecou(dias(-20)); for (let i = -20; i <= 0; i++) pesa(dias(i), 105); assert.match(T.alertas(H).find(x => x.regra === 'ritmo_lento').texto, /entrando no registro/);
});

// ---------- 2M3: degrau grande com carga pequena ----------
test('2M3: 5 → 10 kg na máquina e 4 → 6 no halter esperam a pessoa aguentar', () => {
  for (const [id, c, prox] of [['rosca-na-maquina', 5, 10], ['elevacao-lateral', 4, 6]]) { const {t, te} = nova(id); sessao(g, dias(-7), te, vezes(3, [c, 12, 2])); const p = T.proxima(te, H); assert.equal(p.carga, c, id); assert.match(p.titulo, /Mais repetições/); assert.match(p.texto, new RegExp('próximo peso, ' + prox + ' kg'));
    const it = RT.rascunho(H, t.treino_id).itens[0], v = RT.previsto(it, 0, RT.dica(it, H, null)); assert.deepEqual([v.c, v.r], [c, 13]); }
  const {te} = nova('elevacao-lateral'); sessao(g, dias(-7), te, vezes(3, [4, 28, 2])); assert.equal(T.proxima(te, H).carga, 6, 'quando aguenta, sobe');
  const b = nova('supino-reto-com-barra').te; sessao(g, dias(-7), b, vezes(3, [60, 12, 2])); assert.equal(T.proxima(b, H).carga, 62.5, 'degrau pequeno segue como antes');
});
test('2M3: a carga pequena não entra no vaivém de subir, falhar e descer', () => {
  for (const anota of [true, false]) { const {t, te} = nova('elevacao-lateral'); let desceu = 0, rm = 4 * (1 + 15 / 30);
    for (let d = -140; d <= 0; d += 7) { rm *= 1.006; const it = RT.rascunho(dias(d), t.treino_id).itens.find(x => x.te.treino_exercicio_id === te.treino_exercicio_id), px = RT.dica(it, dias(d), null); if (px.tipo === 'reduzir') desceu++; const v = RT.previsto(it, 0, px), c = v.c == null ? 4 : v.c, max = Math.floor(30 * (rm / c - 1) + 1e-6), r = Math.max(1, Math.min(v.r, max - 2)); sessao(g, dias(d), te, vezes(3, [c, r, anota ? Math.min(4, Math.max(0, max - r)) : null])); }
    assert.ok(desceu <= 1, desceu + ' reduções'); }
});

// ---------- 2M5: listas de dor ----------
test('2M5: com dor 7 ou mais, a lombar, o ombro e o cotovelo não recebem estes', () => {
  const CARREGA = {lombar: ['arremesso-de-bola-na-parede', 'abdominal-na-maquina', 'abdominal-na-polia-ajoelhado', 'abdominal-na-polia-em-pe', 'abdominal-curto-com-anilha'], ombro_direito: ['levantamento-terra-com-barra', 'levantamento-terra-romeno-com-barra', 'stiff', 'stiff-com-halteres', 'lenhador-na-polia-alta'], cotovelo_direito: ['levantamento-terra-com-barra', 'levantamento-terra-sumo', 'stiff', 'stiff-com-halteres']};
  for (const r in CARREGA) for (const id of CARREGA[r]) { assert.ok(CAT.por(id), id); assert.equal(GE.exige(id, r, true), true, r + ': ' + id); }
  assert.equal(GE.exige('agachamento-isometrico-na-parede', 'lombar', true), false); assert.equal(GE.exige('stiff-unilateral-sem-peso', 'cotovelo_direito', true), false);
});

// ---------- leves ----------
test('2L1: na carga por série, a que já está no menor peso não vem com repetições abaixo do mínimo', () => {
  const {t, te} = nova('elevacao-lateral'); [-14, -7].forEach(d => sessao(g, dias(d), te, [[2, 5, 0], [6, 5, 0], [6, 5, 0]])); const it = RT.rascunho(H, t.treino_id).itens[0], px = RT.dica(it, H, null); assert.equal(px.tipo, 'reduzir');
  [0, 1, 2].forEach(j => { const v = RT.previsto(it, j, px); assert.ok(v.r >= 8, 'série ' + (j + 1) + ': ' + v.r); assert.ok(v.c <= [2, 6, 6][j]); });
});
test('2L4: o exercício que volta pelo rodízio não perde carga; por dor ou pausa, perde', () => {
  const outro = CAT.usar('elevacao-lateral-na-polia'), monta = (variedade, meio) => { const {te} = nova('elevacao-lateral'); N.grava('tb_preferencia_programa', Object.assign({}, N.pref('tb_preferencia_programa'), {variedade})); if (variedade === 'por_ciclo') T.comecaCiclo(dias(-40), 4); sessao(g, dias(-35), te, vezes(3, [10, 11, 2])); if (meio) [-25, -18, -10].forEach(d => sessao(g, dias(d), Object.assign({}, te, {exercicio_id: CAT.usar('elevacao-lateral-na-polia')}), vezes(3, [5, 12, 2]))); return te; };
  assert.ok(outro); let p = T.proxima(monta('por_ciclo', true), H); assert.equal(p.carga, 10); assert.match(p.titulo, /rodízio/); assert.ok(T.proxima(monta('por_ciclo', false), H).carga < 10, 'o músculo parou'); assert.ok(T.proxima(monta('manter', true), H).carga < 10, 'sem variedade é pausa');
  const te = monta('por_ciclo', true); N.grava('tb_regiao_monitorada', {regiao_corporal_id: 'ombro_direito', ativo: true, observacao: null}); N.grava('tb_registro_dor', {registro_dor_id: U.uuid(), regiao_corporal_id: 'ombro_direito', momento_dor_id: 'pos_treino', data_registro: dias(-20), intensidade: 6}); assert.ok(T.proxima(te, H).carga < 10, 'saiu por dor');
});
