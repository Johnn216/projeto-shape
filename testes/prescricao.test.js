// Prescrição e área do profissional, sem tela: o que o app aceita publicar, quem precisa de atenção e as contas com os dados do aluno.
// As tentativas de ver ou mudar dados de aluno alheio são barradas no banco e testadas lá (banco/testes/testes_profissionais.sql).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {contaNova, ler} = require('./apoio');
const g = contaNova(); for (const f of ['alimentos', 'dieta', 'prescricao']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'});
const {PR, PL, DIETA} = g, copia = x => JSON.parse(JSON.stringify(x)), HOJE = '2026-12-29';

const item = (al, tipo, o) => Object.assign({tipo_refeicao_id: tipo || 'cafe', alimento_id: al, medida_id: DIETA.alimento(al).m[0][0], quantidade: 1, ordem: 1}, o);
const dieta = (itens, metas) => ({itens: itens || [item('ovo_cozido'), item('pao_frances')], metas: metas || {kcal: 1800, proteina_g: 120}});
const treino = () => ({nome: 'Base', treinos: [{nome: 'Treino A', foco: '', dias: [1, 4], ex: [{catalogo_id: 'supino-reto-com-barra', nome: 'Supino reto com barra', series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12, descanso_segundos: 90, rir_alvo: 2}]}]});

test('treino: todo programa pronto pode ser publicado, e conferir de novo não muda nada', () => {
  const ps = PL.programas(); assert.ok(ps.length > 20);
  ps.forEach(p => { const c = PR.treino(copia(PL.programa(p.id).conteudo)); assert.deepEqual(PR.treino(copia(c)), c, p.id); });
});
test('treino: a carga escolhida para o aluno viaja, e o id do exercício da conta do profissional não', () => {
  const c = treino(); Object.assign(c.treinos[0].ex[0], {exercicio_id: 'id-da-conta', series: [{tipo_serie_id: 'trabalho', repeticoes_min: 8, repeticoes_max: 12, rir_alvo: 2, carga_kg: 40}, {tipo_serie_id: 'trabalho', repeticoes_min: 8, repeticoes_max: 12, rir_alvo: 2, carga_kg: 42.5}, {tipo_serie_id: 'trabalho', repeticoes_min: 8, repeticoes_max: 12, rir_alvo: 2, carga_kg: null}]});
  const r = PR.treino(c), e = r.treinos[0].ex[0]; assert.deepEqual(e.series.map(s => s.carga_kg == null ? null : s.carga_kg), [40, 42.5, null]); assert.ok(!JSON.stringify(r).includes('id-da-conta'));
});
test('treino: conteúdo estranho é recusado inteiro', () => {
  const ruim = f => { const c = treino(); f(c); return c; };
  [null, {}, [], 'x', ruim(c => { c.treinos = []; }), ruim(c => { c.treinos[0].dias = [9]; }), ruim(c => { c.treinos[0].ex[0].series_alvo = 500; }), ruim(c => { c.treinos[0].ex[0].repeticoes_min = '<b>'; }), ruim(c => { c.treinos[0].ex[0].nome = 'x'.repeat(5000); c.treinos[0].ex[0].catalogo_id = null; })]
    .forEach((c, i) => assert.throws(() => PR.treino(c), undefined, 'caso ' + i));
});
test('dieta: só passa o que é conhecido, em ordem de refeição', () => {
  const c = dieta([item('ovo_cozido', 'jantar', {ordem: 7, extra: 'x'}), item('pao_frances', 'cafe', {ordem: 3})]); c.outro = 1; const r = PR.dieta(c);
  assert.deepEqual(r.itens.map(i => [i.tipo_refeicao_id, i.ordem]), [['cafe', 1], ['jantar', 1]]); assert.ok(!('outro' in r) && !('extra' in r.itens[1])); assert.deepEqual(PR.dieta(copia(r)), r);
});
test('dieta: o que o app monta sozinho passa na conferência', () => {
  for (const kcal of [1300, 1800, 2600, 3500]) { const r = DIETA.gerar({kcal, proteina: Math.round(kcal / 16), refeicoes: 4, excluidos: [], variacao: 0}); PR.dieta({itens: r.itens.map((i, k) => Object.assign({ordem: k + 1}, i)), metas: {kcal, proteina_g: Math.round(kcal / 16)}}); }
});
test('dieta: conteúdo estranho é recusado', () => {
  const casos = [null, {itens: []}, dieta(null, {kcal: 300, proteina_g: 120}), dieta(null, {kcal: 1800}), dieta(null, {kcal: '1800', proteina_g: 120}), dieta([item('ovo_cozido', 'cafe', {alimento_id: 'nao_existe'})]), dieta([item('ovo_cozido', 'ceia_errada')]), dieta([item('ovo_cozido', 'cafe', {medida_id: 'balde'})]),
    dieta([item('ovo_cozido', 'cafe', {quantidade: 0})]), dieta([item('ovo_cozido', 'cafe', {quantidade: 1e6})]), dieta([item('ovo_cozido', 'cafe', {quantidade: NaN})]), dieta([item('ovo_cozido'), item('ovo_cozido')])];
  casos.forEach((c, i) => assert.throws(() => PR.dieta(c), undefined, 'caso ' + i)); assert.throws(() => PR.confere('remedio', dieta()));
});

const TODAS = ['treino.prescrever', 'dieta.prescrever', 'execucao.ver', 'saude.ver'], pub = o => Object.assign({publicada_em: '2026-12-20T12:00:00Z', valida_ate: '2027-01-20', resposta: 'aplicada', rascunho: false}, o);
const al = o => Object.assign({aluno_id: 'a', vinculo_id: 'v', nome: 'Ana', desde: '2026-12-01T12:00:00Z', permissoes: TODAS, ultimo_treino: '2026-12-28', dor: null, treino: pub(), dieta: pub()}, o), ts = o => PR.motivos(al(o), HOJE).map(m => m.t);
test('atenção: em dia não tem motivo, e a dor forte vem antes de tudo', () => {
  assert.deepEqual(ts(), []); assert.deepEqual(ts({dor: {regiao: 'Lombar', intensidade: 3}}), []);
  assert.deepEqual(ts({treino: null, ultimo_treino: '2026-12-19', dor: {regiao: 'Lombar', intensidade: 6}}), ['Dor 6 de 10: lombar', 'Sem treinar há 10 dias', 'Falta montar o treino']);
});
test('atenção: prazo, resposta e rascunho', () => {
  assert.deepEqual(ts({treino: pub({valida_ate: HOJE})}), ['O treino vence hoje']); assert.deepEqual(ts({treino: pub({valida_ate: '2026-12-30'})}), ['O treino vence em 1 dia']); assert.deepEqual(ts({dieta: pub({valida_ate: '2026-12-28'})}), ['A dieta venceu em 28/12']);
  assert.deepEqual(ts({dieta: pub({resposta: 'recusada'})}), ['Não aplicou a dieta que você enviou']); assert.deepEqual(ts({treino: pub({resposta: null})}), ['Ainda não aplicou o treino de 20/12']);
  assert.deepEqual(ts({dieta: {publicada_em: null, valida_ate: null, resposta: null, rascunho: true}}), ['Dieta em rascunho, falta publicar']);
});
test('atenção: não cobra nem comenta o que o aluno não liberou', () => {
  assert.deepEqual(ts({permissoes: ['treino.prescrever'], dieta: null, ultimo_treino: null}), []); assert.deepEqual(ts({ultimo_treino: null}), ['Nenhum treino registrado ainda']); assert.deepEqual(ts({ultimo_treino: null, desde: '2026-12-28T12:00:00Z'}), []);
});
test('dois vínculos com a mesma pessoa viram uma linha só', () => {
  const r = PR.junta([al({vinculo_id: 'v1', permissoes: ['treino.prescrever'], dieta: null}), al({vinculo_id: 'v2', permissoes: ['dieta.prescrever'], treino: null, desde: '2026-11-01T12:00:00Z'}), al({aluno_id: 'b', vinculo_id: 'v3'})]);
  assert.equal(r.length, 2); assert.deepEqual(r[0].vinculos, ['v1', 'v2']); assert.deepEqual(r[0].permissoes, ['treino.prescrever', 'dieta.prescrever']); assert.ok(r[0].treino && r[0].dieta); assert.equal(r[0].desde.slice(0, 7), '2026-11'); assert.deepEqual(PR.junta(null), []);
});

const T7 = {tb_exercicio: [{exercicio_id: 'e1', nome: 'Supino reto com barra', tipo_equipamento_id: 'barra', eh_composto: true, musculos: [{grupo_muscular_id: 'peito', fator_volume: 1}]}, {exercicio_id: 'e2', nome: 'Invenção da Ana', tipo_equipamento_id: 'halter', eh_composto: false, musculos: [{grupo_muscular_id: 'gluteos', fator_volume: 1}]}]};
test('treinos feitos: ordem, minutos, aquecimento fora da conta e a última vez de cada exercício', () => {
  const s = (id, d, m) => ({sessao_id: id, data_sessao: d, nome: 'A', iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T10:' + m + ':00Z', esforco_percebido: 7}), se = (sx, o, kg, r, t) => ({sessao_exercicio_id: sx, ordem: o, carga_kg: kg, repeticoes: r, tipo_serie_id: t || 'trabalho'});
  const f = PR.treinosFeitos(Object.assign({}, T7, {tb_sessao: [s('s1', '2026-12-01', '50'), s('s2', '2026-12-08', '40')], tb_sessao_exercicio: [{sessao_exercicio_id: 'x1', sessao_id: 's1', exercicio_id: 'e1', ordem: 1}, {sessao_exercicio_id: 'x2', sessao_id: 's2', exercicio_id: 'e1', ordem: 1}], tb_serie: [se('x1', 1, 50, 8), se('x2', 3, 60, 6), se('x2', 1, 20, 12, 'aquecimento'), se('x2', 2, 60, 8)]}));
  assert.deepEqual(f.map(x => [x.data, x.minutos, x.series]), [['2026-12-08', 40, 2], ['2026-12-01', 50, 1]]); assert.equal(PR.seriesTxt(f[0].ex[0].series), '60 kg: 8 e 6'); assert.deepEqual(Object.values(PR.ultimas(f)), [{data: '2026-12-08', txt: '60 kg: 8 e 6'}]); assert.deepEqual(PR.treinosFeitos(null), []);
});
test('plano em uso do aluno abre no formato da prescrição, com o exercício próprio dele', () => {
  const t = Object.assign({}, T7, {tb_plano: [{plano_id: 'p', nome: 'Plano da Ana'}], tb_treino: [{treino_id: 't', plano_id: 'p', nome: 'Treino A', foco: null, ordem: 1}, {treino_id: 'z', plano_id: 'p', nome: 'Vazio', ordem: 2}], tb_plano_dia: [{treino_id: 't', dia_semana: 3}, {treino_id: 't', dia_semana: 1}], tb_treino_exercicio: ['e2', 'e1'].map((e, i) => ({treino_exercicio_id: 'te' + i, treino_id: 't', exercicio_id: e, ordem: 2 - i, series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12, descanso_segundos: 90, rir_alvo: 2}))});
  const c = PR.planoEmUso(t); assert.deepEqual(c.treinos.map(x => [x.nome, x.dias, x.ex.map(e => e.catalogo_id)]), [['Treino A', [1, 3], ['supino-reto-com-barra', null]]]); assert.equal(PR.treino(c).treinos[0].ex[1].nome, 'Invenção da Ana'); assert.equal(PR.planoEmUso({}), null);
});
test('médias de peso e de comida, e metas pelo corpo só com o que o aluno preencheu', () => {
  const peso = [['2026-12-28', 71], ['2026-12-29', 69], ['2026-12-01', 75]].map(x => ({indicador_id: 'peso_kg', data_medicao: x[0], valor: String(x[1])})), t = {tb_medicao: peso, tb_perfil: [{altura_cm: 165, data_nascimento: '1996-03-02', sexo_biologico_id: null}]};
  assert.deepEqual(PR.pesos(t).map(x => x.media), [75, 71, 70]); assert.equal(PR.metasPeloCorpo({}).falta, 'uma pesagem'); assert.equal(PR.metasPeloCorpo({tb_medicao: peso}).falta, 'a altura');
  const m = PR.metasPeloCorpo(t); assert.ok(m.kcal > 1200 && m.kcal < 3500 && m.proteina_g > 80 && m.baixo === null, JSON.stringify(m)); assert.ok(PR.metasPeloCorpo({tb_medicao: [{indicador_id: 'peso_kg', data_medicao: HOJE, valor: 40}], tb_perfil: t.tb_perfil}).baixo > 40);
  const r = PR.comeu({tb_refeicao: [{data_refeicao: HOJE, kcal: 500, proteina_g: 30}, {data_refeicao: HOJE, kcal: 700, proteina_g: 40}, {data_refeicao: '2026-12-28', kcal: 1000, proteina_g: 50}, {data_refeicao: '2026-12-01', kcal: 9000, proteina_g: 1}]}, '2026-12-23', HOJE); assert.deepEqual([r.n, r.kcal, r.prot], [2, 1100, 60]);
});

test('números de uma prescrição: séries da semana sem aquecimento, vezes os dias de cada treino (a mesma conta do teste 13 do banco)', () => {
  const T1 = {treinos: [{dias: [1, 3, 5], ex: [{series_alvo: 4}, {series_alvo: 9, series: [{tipo_serie_id: 'aquecimento'}, {tipo_serie_id: 'trabalho'}, {}]}]}]};
  assert.deepEqual(PR.numeros('treino', T1), {dias: 3, series: 18}); assert.deepEqual(PR.numeros('treino', {treinos: [{ex: [{series_alvo: 3}]}, {dias: [], ex: [{series_alvo: 2}]}]}), {dias: 0, series: 5}); assert.deepEqual(PR.numeros('dieta', {metas: {kcal: 2200, proteina_g: 160}}), {kcal: 2200, proteina_g: 160});
});
test('mudança do colega: diz o que mudou, e só dá dica quando a diferença é grande', () => {
  const d = (agora, antes) => PR.efeito({tipo: 'dieta', agora, antes}), t = (agora, antes) => PR.efeito({tipo: 'treino', agora, antes}), k = (kcal, proteina_g) => ({kcal, proteina_g}), s = (dias, series) => ({dias, series});
  assert.deepEqual(d(null, null), {fatos: [], dica: ''}); assert.deepEqual(d(k(2200, 160), null), {fatos: ['2.200 kcal e 160 g de proteína por dia.'], dica: ''});
  const x = d(k(2200, 160), k(2600, 150)); assert.deepEqual(x.fatos, ['Calorias por dia: de 2.600 para 2.200.', 'Proteína por dia: de 150 para 160 g.']); assert.match(x.dica, /Com menos energia/); assert.match(d(k(2900, 150), k(2600, 150)).dica, /Com mais energia/); assert.equal(d(k(2500, 150), k(2600, 150)).dica, ''); assert.match(d(k(2600, 150), k(2600, 150)).fatos[0], /continuam iguais/);
  const y = t(s(5, 60), s(3, 40)); assert.deepEqual(y.fatos, ['Dias por semana: de 3 para 5.', 'Séries por semana: de 40 para 60.']); assert.match(y.dica, /gasto sobe/); assert.match(t(s(3, 30), s(3, 40)).dica, /gasto cai/); assert.equal(t(s(4, 42), s(3, 40)).dica, ''); assert.deepEqual(t(s(1, 9), null).fatos, ['1 dia e 9 séries por semana.']); assert.deepEqual(t(s(0, 9), null).fatos, ['9 séries por semana.']); assert.match(t(s(3, 40), s(3, 40)).fatos[0], /continuam iguais/);
  const ms = PR.motivos(al({mudancas: [{tipo: 'dieta', autor_nome: 'Rita Dias', nova: true}, {tipo: 'treino', autor_nome: 'Rui', nova: false}]}), HOJE).map(m => m.t); assert.ok(ms.includes('Rita publicou uma dieta nova') && !ms.some(m => /Rui/.test(m)), ms.join());
  assert.ok(!/undefined/.test(PR.chamaColega('dieta', 'https://x/')) && /você, da dieta/.test(PR.chamaColega('dieta', 'https://x/')) && /você, do treino/.test(PR.chamaColega('treino', 'https://x/')));
});

// O app e o banco têm de falar a mesma língua: nome da função, nomes dos parâmetros e os obrigatórios.
test('contrato: toda função que as áreas do profissional e do aluno chamam existe nas migrações, com os mesmos parâmetros', () => {
  const raiz = path.join(__dirname, '..'), sql = ['010_profissionais', '013_area_do_aluno', '014_trabalho_em_conjunto', '015_modelos_e_renovacao', '017_paineis'].map(f => fs.readFileSync(path.join(raiz, 'banco/migracoes/' + f + '.sql'), 'utf8')).join('\n'), js = ['profissional', 'profissional-dieta', 'profissional-modelos', 'painel', 'aluno'].map(f => ler('js/' + f + '.js')).join('\n'), fn = {};
  for (const m of sql.matchAll(/create (?:or replace )?function public\.(\w+)\s*\(([^)]*)\)/gi)) fn[m[1]] = m[2].split(',').map(p => p.trim()).filter(Boolean).map(p => ({n: p.split(/\s+/)[0], op: /default|=/i.test(p)}));
  const chamadas = [...js.matchAll(/(?:pede|manda|N\.rpc)\('(fn_\w+)'(?:, (?:Object\.assign\()?\{([^}]*)\})?/g)]; assert.ok(new Set(chamadas.map(m => m[1])).size >= 25);
  for (const [, nome, args] of chamadas) { assert.ok(fn[nome], nome + ' não existe nas migrações'); const tem = [...(args || '').matchAll(/(p_\w+):/g)].map(m => m[1]); tem.forEach(a => assert.ok(fn[nome].some(p => p.n === a), nome + ' não tem ' + a)); fn[nome].filter(p => !p.op).forEach(p => assert.ok(tem.includes(p.n), nome + ' sem ' + p.n)); }
});
test('o app não chama ninguém de nutricionista nem fala em registro profissional', () => {
  for (const f of ['js/profissional.js', 'js/profissional-dieta.js', 'js/profissional-modelos.js', 'js/painel.js', 'js/decisoes.js', 'js/prescricao.js', 'js/equipe.js', 'js/aluno.js']) assert.ok(!/nutricionista|\bCRN\b|\bCREF\b/i.test(ler(f)), f);
});
