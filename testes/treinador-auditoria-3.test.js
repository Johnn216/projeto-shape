// Falhas achadas na rodada 3 da auditoria: um teste para cada uma. Todos falhavam antes da correção.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm');
const {ler, contaNova, carregar, sessao} = require('./apoio');
const g = carregar(); for (const [f, o] of [['calculos', 'CALC'], ['treino-regras', 'RT']]) if (!g[o]) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {RT, N, T, GE, CAT, PL, CALC} = g, U = N.U, H = U.hoje(), dias = n => U.addDias(H, n), INI = '2026-01-05';
let semente = 1; const sorteio = () => (semente = (semente * 1103515245 + 12345) % 2147483648) / 2147483648, normal = () => { let s = 0; for (let i = 0; i < 12; i++) s += sorteio(); return s - 6; };
const emLibras = () => N.grava('tb_preferencia_treino', Object.assign({}, N.pref('tb_preferencia_treino'), {unidade: 'lb'}));

// ---------- 3G1: um toque por série, sem anotar a sobra, tem de progredir em todo tamanho de ciclo ----------
// A pessoa aceita a sugestão; quando não aguenta, faz o que dá. Devolve, por exercício, a força (1RM estimada) mostrada no primeiro terço e no resto, e os dias com aviso de força caindo.
function umToque(ciclo, forca, seed, diasSemana, un) {
  semente = seed; contaNova({peso_kg: 80, peso_meta_kg: 80, altura_cm: 178}); if (un === 'lb') emLibras();
  const m = GE.monta({objetivo: 'hipertrofia', nivel: 'intermediario', dias_semana: diasSemana, minutos_treino: 45, equipamentos: ['barra', 'halter', 'polia'], musculos_foco: []}, INI); PL.salvar(PL.abre({nome: m.nome, treinos: m.treinos}).d); N.linhas('tb_plano').slice().forEach(p => N.grava('tb_plano', Object.assign({}, p, {vigente_desde: INI})));
  if (ciclo) T.comecaCiclo(INI, ciclo); let avisos = 0;
  for (let i = 0; i < 26 * 7; i++) {
    const d = U.addDias(INI, i), c = T.ciclo(d), t = T.treinoDoDia(d); if (ciclo && (!c || c.acabou)) T.comecaCiclo(d, ciclo); if (!t) continue;
    const e = RT.gravaRascunho(RT.rascunho(d, t.treino_id));
    e.itens.forEach(it => { const px = RT.dica(it, d, t.treino_id), corpo = px.med.id === 'carga_reps' ? 0 : 80, rm = (corpo ? 110 : 90) * forca(i / 7); if (!px.med.r) return;
      it.series.forEach((x, j) => { const pv = RT.previsto(it, j, px), carga = pv.c != null ? pv.c : Math.round(rm / (1 + (it.te.repeticoes_max + it.te.rir_alvo) / 30) / 2.5) * 2.5, max = Math.max(1, Math.floor(30 * (rm * (1 - 0.015 * j) * (1 + 0.012 * normal()) / (corpo + carga || 1) - 1)));
        N.grava('tb_serie', Object.assign(x, {carga_kg: carga, repeticoes: Math.max(1, Math.min(max, pv.r)), rir: null, concluida_em: d + 'T10:0' + j + ':00Z'})); }); });
    N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', e.sessao.sessao_id), {iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'})); if (i % 7 > 3 && T.alertas(d).some(a => a.regra === 'queda_forca')) avisos++;
  }
  const rm1 = s => Math.max(...s.series.map(x => (+x.carga_kg || 80) * (1 + x.repeticoes / 30))), melhor = ss => Math.max(...ss.map(rm1));
  const exs = N.linhas('tb_exercicio').map(x => ({nome: x.nome, h: T.historico(x.exercicio_id).filter(s => !s.deload)})).filter(x => x.h.length >= 10).map(x => { const k = Math.floor(x.h.length / 3); return {nome: x.nome, antes: melhor(x.h.slice(0, k)), depois: melhor(x.h.slice(k))}; });
  return {exs, avisos};
}
test('3G1: com a força subindo, nenhum exercício trava em 26 semanas, em todo tamanho de ciclo', () => {
  for (const [ciclo, diasSemana, un] of [[0, 3], [4, 3], [5, 3], [6, 3], [8, 3], [5, 5], [5, 3, 'lb']]) { const r = umToque(ciclo, s => 1 + 0.008 * s, 3, diasSemana, un), onde = ['ciclo ' + ciclo, diasSemana + ' dias', un || 'kg'].join(', ');
    assert.ok(r.exs.length >= 8, onde); assert.deepEqual(r.exs.filter(x => x.depois <= x.antes * 1.02).map(x => x.nome), [], onde); assert.equal(r.avisos, 0, onde + ': falso "força caindo"'); }
});
test('3G1: com a força parada ninguém é avisado de queda; com ela caindo, sim', () => {
  for (const ciclo of [4, 5, 8]) { assert.equal(umToque(ciclo, () => 1, 7, 3).avisos, 0, 'parada, ciclo ' + ciclo); assert.ok(umToque(ciclo, s => s < 10 ? 1 : Math.max(0.85, 1 - 0.0375 * (s - 10)), 7, 3).avisos > 0, 'caindo, ciclo ' + ciclo); }
});
test('3G1: exercício feito uma vez por semana também sobe a carga', () => {
  for (const ciclo of [4, 5, 6, 8]) { contaNova(); const t = T.treinos()[0], te = Object.assign({}, T.prescricao(t.treino_id)[0], {exercicio_id: CAT.usar('supino-reto-com-barra'), series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12, rir_alvo: 2}); N.grava('tb_treino_exercicio', te); T.comecaCiclo(INI, ciclo); let ultima = null, rm = 85;
    for (let s = 0; s < 26; s++) { const d = U.addDias(INI, s * 7), c = T.ciclo(d); if (!c || c.acabou) T.comecaCiclo(d, ciclo); rm *= 1.008; const it = RT.rascunho(d, t.treino_id).itens.find(x => x.te.treino_exercicio_id === te.treino_exercicio_id), px = RT.dica(it, d, t.treino_id);
      sessao(g, d, te, it.series.map((_, j) => { const v = RT.previsto(it, j, px), kg = v.c == null ? 60 : v.c; return [kg, Math.max(1, Math.min(v.r, Math.floor(30 * (rm / kg - 1)))), null]; })); const c2 = T.ciclo(d); if (c2 && c2.deload) N.linhas('tb_sessao').filter(x => x.data_sessao === d).forEach(x => N.grava('tb_sessao', Object.assign({}, x, {eh_deload: true}))); ultima = px.carga; }
    assert.ok(ultima >= 65, 'ciclo ' + ciclo + ': terminou em ' + ultima + ' kg'); }
});
test('3G1: o ciclo novo recomeça 1 repetição acima do anterior; quem anotou menos sobra do que o pedido, não', () => {
  for (const [rir, quer] of [[null, 8], [1, 8], [0, 7]]) { contaNova(); const t = T.treinos()[0], te = Object.assign({}, T.prescricao(t.treino_id)[0], {exercicio_id: CAT.usar('supino-reto-com-barra'), series_alvo: 3, repeticoes_min: 6, repeticoes_max: 12, rir_alvo: 2}); N.grava('tb_treino_exercicio', te); T.comecaCiclo('2026-01-05', 5); T.comecaCiclo('2026-02-09', 5);
    sessao(g, '2026-01-26', te, [0, 1, 2].map(() => [60, 10, rir])); const it = RT.rascunho('2026-02-09', t.treino_id).itens.find(x => x.te.treino_exercicio_id === te.treino_exercicio_id), px = RT.dica(it, '2026-02-09', t.treino_id), folga = px.folga; assert.equal(folga, 3, 'o ciclo novo pede 3 a mais de sobra'); assert.deepEqual([0, 1, 2].map(j => RT.previsto(it, j, px).r), [quer, quer, quer], 'sobra anotada: ' + rir); }
});

// ---------- 3M1: o degrau é o da unidade da pessoa ----------
test('3M1: em libras, "Suba a carga" anda um degrau do aparelho, sem pular nenhum', () => {
  for (const id of ['supino-reto-com-barra', 'elevacao-lateral', 'rosca-na-maquina', 'triceps-corda', 'leg-press-45-graus']) for (let k = 1; k <= 40; k++) {
    contaNova(); emLibras(); const t = T.treinos()[0], te = Object.assign({}, T.prescricao(t.treino_id)[0], {exercicio_id: CAT.usar(id), series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12, rir_alvo: 2}); N.grava('tb_treino_exercicio', te);
    const passo = CALC.passo(RT.equipDe(RT.linhaEx(te.exercicio_id)), {unidade: 'lb'}), v = k * passo, c = CALC.paraKg(v, 'lb'); sessao(g, dias(-7), te, [[c, 30, 4], [c, 30, 4], [c, 30, 4]]);
    const it = RT.rascunho(H, t.treino_id).itens.find(x => x.te.treino_exercicio_id === te.treino_exercicio_id), novo = CALC.deKg(RT.dica(it, H, null).carga, 'lb'), n = Math.max(1, Math.round(v * 0.025 / passo)); assert.ok(Math.abs(novo - (v + n * passo)) < 0.05, id + ': ' + v + ' → ' + novo + ' lb'); }
});

// ---------- 3L1 e 3L2: a água não manda na dieta ----------
const MULHER = {peso_kg: 78, peso_meta_kg: 65, altura_cm: 165, data_nascimento: '1988-05-10', sexo_biologico_id: 'feminino'}, LEVE = {peso_kg: 50, peso_meta_kg: 54, altura_cm: 163, data_nascimento: '1996-05-10', sexo_biologico_id: 'feminino'}, HOMEM = {peso_kg: 105, peso_meta_kg: 88, altura_cm: 178, data_nascimento: '1995-06-15', sexo_biologico_id: 'masculino'};
const pesa = (d, v) => N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: Math.round(v * 10) / 10}), come = (d, kcal) => N.grava('tb_refeicao', {refeicao_id: U.uuid(), data_refeicao: d, tipo_refeicao_id: 'almoco', descricao: 'x', kcal: Math.round(kcal), proteina_g: 120, carboidrato_g: 0, gordura_g: 0});
// Segue a dieta (vezes "fator") e aceita todo ajuste. A balança tem a água da primeira semana (1,5 kg), a do ciclo menstrual (0,6 kg) e o ruído do dia.
function dieta(p, ativ, n, seed, o) {
  semente = seed; contaNova(p); [['tb_fase', 'data_inicio'], ['tb_meta', 'vigente_desde'], ['tb_medicao', 'data_medicao']].forEach(([t, c]) => N.linhas(t).slice().forEach(l => N.grava(t, Object.assign({}, l, {[c]: INI}))));
  o = o || {}; const fem = p.sexo_biologico_id === 'feminino', sinal = p.peso_meta_kg < p.peso_kg ? -1 : 1, mud = [], rapido = []; let peso = p.peso_kg;
  for (let i = 0; i < n; i++) { const d = U.addDias(INI, i), gasto = (10 * peso + 6.25 * p.altura_cm - 5 * (2026 - +p.data_nascimento.slice(0, 4)) + (fem ? -161 : 5)) * ativ, real = T.meta('kcal', d) * (o.fator || 1) * (1 + 0.05 * normal()); come(d, real); peso += (real - gasto) / 7700;
    pesa(d, peso + sinal * Math.min(1.5, i * 0.2) + (fem ? 0.6 * Math.sin(2 * Math.PI * i / 28) : 0) + 0.4 * normal()); if (n <= 40 && T.alertas(d).some(a => a.regra === 'ritmo_rapido')) rapido.push(i + 1);
    const aj = o.recusa ? null : T.ajusteCalorias(d); if (aj) { mud.push({i, de: aj.atual, para: aj.sugerida}); N.grava('tb_meta', {meta_id: U.uuid(), indicador_id: 'kcal', valor: aj.sugerida, vigente_desde: d, origem_meta_id: 'algoritmo', motivo: null}); } }
  return {mud, rapido, voltas: mud.filter((m, k) => k && (m.para - m.de) * (mud[k - 1].para - mud[k - 1].de) < 0).length};
}
test('3L1: com a oscilação do ciclo menstrual, a meta de calorias não vai e volta', () => {
  for (const [nome, p] of [['emagrecendo', MULHER], ['ganhando', LEVE]]) for (const ativ of [1.35, 1.5]) for (const seed of [3, 7, 11, 19]) { const r = dieta(p, ativ, 126, seed), txt = nome + ' ' + ativ + ' ' + seed + ': ' + r.mud.map(m => m.i + ' ' + m.de + '→' + m.para).join(', '); assert.ok(r.voltas <= 1, txt); assert.ok(r.mud.length <= 3, txt); }
});
test('3L2: a água da primeira semana não vira "peso caindo rápido demais"; perder rápido de verdade, sim', () => {
  for (const [p, ativ] of [[HOMEM, 1.5], [MULHER, 1.5], [LEVE, 1.4]]) for (const seed of [3, 7, 11]) { const r = dieta(p, ativ, 21, seed); assert.deepEqual(r.rapido, [], p.peso_kg + ' kg, semente ' + seed); }
  for (const seed of [3, 7, 11]) { const r = dieta(HOMEM, 1.5, 40, seed, {fator: 0.5, recusa: true}); assert.ok(r.rapido.length && r.rapido[0] <= 28, 'avisou no dia ' + r.rapido[0]); }
});

// ---------- 3L3: listas de dor ----------
test('3L3: com dor 7 ou mais, a lombar, o ombro e o cotovelo não recebem estes, e quem dói ainda tem troca', () => {
  const CARREGA = {lombar: ['agachamento-hack-na-maquina', 'agachamento-hack-invertido', 'leg-press-pes-altos-na-plataforma', 'leg-press-com-pes-baixos', 'leg-press-com-pes-afastados', 'leg-press-unilateral', 'leg-press-45-graus'], ombro_direito: ['remada-curvada-com-barra', 'remada-curvada-supinada', 'remada-curvada-com-halteres', 'remada-pendlay', 'remada-cavalinho-com-barra'], cotovelo_direito: ['balanco-com-kettlebell', 'balanco-com-halter', 'rolagem-com-barra', 'roda-abdominal']};
  for (const r in CARREGA) for (const id of CARREGA[r]) { assert.ok(CAT.por(id), id); assert.equal(GE.exige(id, r, true), true, r + ': ' + id); }
  assert.equal(GE.exige('leg-press-45-graus', 'lombar', false), false, 'com dor menor, o leg press segue como troca'); assert.equal(GE.exige('cadeira-extensora', 'lombar', true), false); assert.equal(GE.exige('remada-com-apoio-no-peito', 'ombro_direito', true), false);
});

// ---------- meta de peso batida: só o toque troca a fase ----------
const bateu = () => { contaNova({peso_kg: 60, peso_meta_kg: 58, altura_cm: 165, data_nascimento: '1996-05-10', sexo_biologico_id: 'feminino'}); [['tb_fase', 'data_inicio'], ['tb_meta', 'vigente_desde']].forEach(([t, c]) => N.linhas(t).slice().forEach(l => N.grava(t, Object.assign({}, l, {[c]: dias(-100)})))); N.linhas('tb_medicao').slice().forEach(m => N.apaga('tb_medicao', m)); [58.2, 58, 57.9, 57.8, 57.9].forEach((v, i) => pesa(dias(i - 4), v)); };
test('meta batida: o app oferece as duas saídas e nada muda até o toque', () => {
  bateu(); const foto = () => JSON.stringify([N.linhas('tb_fase'), N.linhas('tb_meta')]), antes = foto();
  for (let i = 0; i < 40; i++) { const d = dias(i); pesa(d, 57.8 - i * 0.03); come(d, 1500); const al = T.alertas(d), a = al.filter(x => x.regra === 'marco_peso'); assert.equal(a.length, 1); assert.match(a[0].titulo, /Meta de peso atingida: 58 kg/); assert.deepEqual([a[0].acao.tipo, a[0].acao.outra.tipo], ['manter', 'nova_meta']); assert.equal(al[0], a[0], 'vem primeiro: a tela Hoje só mostra três');
    assert.equal(T.ajusteCalorias(d), null, 'dia ' + i); assert.ok(!al.some(x => /^ritmo|^ajuste|^fadiga|^pausa/.test(x.regra)), al.map(x => x.regra).join()); }
  assert.equal(foto(), antes, 'ler a tela não grava'); const v = T.virada(H); assert.ok(v.kcal > v.atual); assert.equal(T.viraFase(H), true); assert.equal(T.fase().tipo_fase_id, 'manutencao'); assert.equal(T.meta('kcal', H), v.kcal); assert.equal(T.virada(H), null); assert.equal(T.viraFase(H), false);
});
test('meta batida: antes de trocar, o app confere a conta', async () => {
  bateu(); assert.equal(await T.confereFase(), 'igual', 'sem conta não há o que baixar');
  const baixar = N.baixarNova, modo = Object.getOwnPropertyDescriptor(N, 'modo'); Object.defineProperty(N, 'modo', {value: 'nuvem', configurable: true, writable: true});
  try { N.baixarNova = async () => false; assert.equal(await T.confereFase(), 'sem_rede'); N.baixarNova = async () => true; assert.equal(await T.confereFase(), 'igual');
    N.baixarNova = async () => { T.novaMeta(54, H); return true; }; assert.equal(await T.confereFase(), 'mudou'); } finally { N.baixarNova = baixar; Object.defineProperty(N, 'modo', modo); }
});
