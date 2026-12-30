// Decisões prontas do profissional (decisoes.js): o que sai dos dados de um aluno, o que fica calado e a ordem da fila.
'use strict';
const test = require('node:test'), ok = require('node:assert/strict'), vm = require('node:vm'), {carregar, ler} = require('./apoio'), {monta, dados} = require('./aluno-modelo');
const g = carregar(); g.N._teste.zera(); for (const f of ['alimentos', 'dieta', 'prescricao', 'decisoes']) vm.runInThisContext(ler('js/' + f + '.js'), {filename: f + '.js'});
const {N, DP, PR} = g, H = '2026-12-30', AGORA = new Date(H + 'T12:00:00').getTime(), TODAS = ['treino.ver', 'treino.prescrever', 'execucao.ver', 'corpo.ver', 'saude.ver', 'dieta.ver', 'dieta.prescrever', 'refeicao.ver', 'equipe.conversar'];
const pub = (tipo, conteudo, o) => conteudo && Object.assign({prescricao_id: 'p-' + tipo, tipo, sou_autor: true, situacao: 'publicada', resposta: 'aplicada', conteudo}, o);
const roda = (o, x) => { x = x || {}; const m = monta(g, Object.assign({h: H}, o)), a = {aluno_id: 'a', nome: 'Lia Prado', permissoes: x.perms || TODAS}, d = dados(m.linhas); Object.keys(d).forEach(k => { if (!a.permissoes.includes(k)) delete d[k]; }); return {m, xs: DP.calcula(a, d, [pub('treino', m.treino, x.p), pub('dieta', m.dieta, x.p)].filter(Boolean).concat(x.mais || []), H)}; };
const PARADO = {programa: 'ppl3', kcal: 2000, come: 2050, peso: {hoje: 78, porSemana: 0, meta: 70}}, DOR = {programa: 'ppl3', dor: {regiao: 'ombro_direito', nota: 5, dias: [0, 3]}}, PLATO = {programa: 'ppl3', parado: 'supino-reto-com-barra', semanas: 16, peso: {hoje: 78, porSemana: 0, meta: 78, fase: 'manutencao'}};

test('emprestar as tabelas: a conta de quem atende volta inteira, mesmo com erro, e nada é gravado no meio', () => {
  N.grava('tb_exercicio', {exercicio_id: 'meu', nome: 'Meu exercício', tipo_equipamento_id: 'livre', ativo: true}); const antes = JSON.stringify(N.linhas('tb_exercicio')), regioes = N.linhas('tb_regiao_corporal').length;
  const dentro = N.com({tb_exercicio: [{exercicio_id: 'dela', nome: 'Dela'}]}, () => { ok.equal(N.linhas('tb_regiao_corporal').length, regioes, 'as listas do app continuam'); return N.linhas('tb_exercicio').map(x => x.exercicio_id); });
  ok.deepEqual(dentro, ['dela']); ok.equal(JSON.stringify(N.linhas('tb_exercicio')), antes);
  ok.throws(() => N.com({}, () => { throw new Error('conta estranha'); }), /conta estranha/); ok.equal(JSON.stringify(N.linhas('tb_exercicio')), antes);
  for (const f of [() => N.grava('tb_exercicio', {exercicio_id: 'x', nome: 'X'}), () => N.apaga('tb_exercicio', 'meu'), () => N.gravaLote([['tb_exercicio', [{exercicio_id: 'x'}]]]), () => N.com({}, () => 1)]) ok.throws(() => N.com({}, f), /só para leitura/);
  N.grava('tb_exercicio', {exercicio_id: 'depois', nome: 'Depois', tipo_equipamento_id: 'livre', ativo: true}); ok.ok(N.por('tb_exercicio', 'depois'), 'depois de devolver, grava de novo');
});

test('calorias: peso parado numa fase de perder baixa a meta e já traz as porções', () => {
  const {xs} = roda(PARADO), x = xs.find(y => y.chave === 'kcal'); ok.ok(x); ok.equal(x.tipo, 'dieta'); ok.ok(x.conteudo.metas.kcal < 2000); ok.equal(x.conteudo.metas.proteina_g, 140); ok.ok(x.pronta); ok.ok(x.muda.length); ok.equal(x.base, 'p-dieta');
  PR.dieta(x.conteudo); const s = g.DIETA.totais(x.conteudo.itens); ok.ok(Math.abs(s.kcal - x.conteudo.metas.kcal) / x.conteudo.metas.kcal < 0.08, 'as porções somam a meta nova: ' + s.kcal);
  ok.doesNotMatch(x.porque, /você/); ok.match(x.recado, /2\.000 para/);
});
test('calorias: perdendo rápido demais, sobe; no ritmo certo, não sugere nada; meta baixa demais nunca sai sozinha', () => {
  const r = roda({kcal: 1600, come: 1550, peso: {hoje: 78, porSemana: -1.2, meta: 66}}).xs[0]; ok.ok(r && r.conteudo.metas.kcal > 1600);
  const b = roda({kcal: 1250, prot: 90, come: 1240, peso: {hoje: 52, porSemana: 0, meta: 50, altura: 155}}).xs.filter(x => x.chave === 'kcal'); ok.ok(b.every(x => x.conteudo.metas.kcal >= PR.LIM.kcalBaixa), JSON.stringify(b.map(x => x.para)));
});
test('dor que volta troca o que dói, sem levar a carga; um dia só de dor leve fica com o app do aluno', () => {
  const {xs, m} = roda(DOR), x = xs.find(y => /^dor:/.test(y.chave)); ok.ok(x); ok.equal(x.chave, 'dor:ombro_direito'); ok.ok(x.pronta); PR.treino(x.conteudo); ok.ok(!x.conteudo.treinos.some(t => t.ex.some(e => e.catalogo_id === 'supino-reto-com-barra')));
  const n = c => c.treinos.map(t => t.ex.length).join(); ok.equal(n(x.conteudo), n(m.treino), 'mesmo número de exercícios'); ok.ok(!JSON.stringify(x.conteudo).includes('exercicio_id":"')); ok.equal(x.nota, '');
  ok.equal(roda(Object.assign({}, DOR, {dor: {regiao: 'ombro_direito', nota: 5, dias: [0]}})).xs.length, 0);
  const f = roda(Object.assign({}, DOR, {dor: {regiao: 'ombro_direito', nota: 8, dias: [0]}})).xs[0]; ok.match(f.nota, /avaliação/); ok.equal(f.peso, 90);
});
test('exercício parado: troca por um que usa o mesmo equipamento do treino', () => {
  const x = roda(PLATO).xs.find(y => y.chave === 'plato:supino-reto-com-barra'); ok.ok(x); ok.ok(x.pronta); ok.equal(x.muda.length, 1); PR.treino(x.conteudo);
  const equip = new Set(roda(PLATO).m.treino.treinos.flatMap(t => t.ex.map(e => g.CAT.por(e.catalogo_id).equip))), novo = x.conteudo.treinos[0].ex[0].catalogo_id; ok.notEqual(novo, 'supino-reto-com-barra'); ok.ok(equip.has(g.CAT.por(novo).equip));
});
test('sem decisão: rascunho aberto, versão que o aluno não aplicou, de outra pessoa, ou sem permissão', () => {
  ok.equal(roda(PARADO, {mais: [{tipo: 'dieta', sou_autor: true, situacao: 'rascunho'}]}).xs.length, 0); ok.equal(roda(PARADO, {p: {resposta: null}}).xs.length, 0); ok.equal(roda(PARADO, {p: {sou_autor: false}}).xs.length, 0);
  ok.equal(roda(DOR, {perms: TODAS.filter(p => p !== 'saude.ver')}).xs.length, 0); ok.equal(roda(PARADO, {perms: TODAS.filter(p => p !== 'dieta.prescrever')}).xs.length, 0); ok.equal(roda(PARADO, {perms: TODAS.filter(p => p !== 'corpo.ver')}).xs.length, 0);
});
test('áreas: só pede ao banco o que pode virar decisão, e só o que foi liberado', () => {
  const a = (perms, o) => DP.areas(Object.assign({permissoes: perms, treino: {resposta: 'aplicada'}, dieta: {resposta: 'aplicada'}}, o)).sort();
  ok.deepEqual(a(TODAS), ['corpo.ver', 'dieta.ver', 'execucao.ver', 'refeicao.ver', 'saude.ver', 'treino.ver']); ok.deepEqual(a(['treino.ver', 'treino.prescrever', 'execucao.ver']), ['execucao.ver', 'treino.ver']);
  ok.deepEqual(a(['dieta.ver', 'dieta.prescrever', 'corpo.ver']), ['corpo.ver', 'dieta.ver']); ok.deepEqual(a(TODAS, {treino: null, dieta: {resposta: null}}), []); ok.deepEqual(a(TODAS, {treino: {resposta: 'aplicada', rascunho: true}, dieta: null}), []);
});
test('contato: nas semanas 1, 2 e 4, só se a conversa esfriou, e o texto não inventa treino', () => {
  const a = d => ({aluno_id: 'a', nome: 'Lia Prado', permissoes: TODAS, desde: N.U.addDias(H, -d) + 'T12:00:00'}), w = {dias_plano: [1, 3, 5], treinos: ['2026-12-28', '2026-12-26'], ultimo_recado: null}, c = (d, x) => DP.contato(a(d), Object.assign({}, w, x), H);
  ok.equal(c(5), null); ok.equal(c(7).chave, 'contato:7'); ok.match(c(7).recado, /2 de 3 treinos/); ok.equal(c(15).chave, 'contato:14'); ok.equal(c(28).chave, 'contato:28'); ok.equal(c(36), null, 'passou da data: não cobra atrasado');
  ok.equal(c(8, {ultimo_recado: N.U.addDias(H, -1) + 'T12:00:00'}), null); ok.ok(c(15, {ultimo_recado: N.U.addDias(H, -9) + 'T12:00:00'})); ok.doesNotMatch(c(7, {treinos: null}).recado, /treino/); ok.doesNotMatch(c(7, {treinos: []}).recado, /0 de|0 treinos/);
  ok.equal(DP.contato(Object.assign(a(7), {permissoes: ['treino.ver']}), w, H), null);
});
test('fila: ordem, silêncio depois da resposta, e renovação só de quem não vai receber versão nova', () => {
  const al = (id, nome) => ({aluno_id: id, nome, permissoes: TODAS, desde: '2026-06-01T12:00:00'}), d = (chave, tipo, peso, pronta) => ({chave, tipo, peso, pronta: pronta !== false}), v = (id, tipo, n) => ({aluno_id: id, tipo, n, renova: '2027-02-01', valida_ate: N.U.addDias(H, n)});
  const o = {alunos: [al('a', 'Bia'), al('b', 'Ana')], painel: {a: {decisoes: []}, b: {decisoes: [{chave: 'kcal', em: new Date(AGORA - 3 * 864e5).toISOString()}]}}, dos: {a: [d('kcal', 'dieta', 50)], b: [d('kcal', 'dieta', 50), d('dor:x', 'treino', 90)]}, vencem: [v('a', 'dieta', 1), v('a', 'treino', 2), v('b', 'dieta', -2), v('b', 'treino', 20)], renova: true, h: H, agora: AGORA};
  ok.deepEqual(DP.fila(o).map(x => x.aluno_id + ' ' + x.chave), ['b dor:x', 'b renova:dieta', 'a kcal', 'a renova:treino'], 'a dieta de b venceu e as calorias ficaram como estavam: vale renovar');
  o.renova = false; ok.ok(!DP.fila(o).some(x => /^renova/.test(x.chave))); o.painel.b.decisoes[0].em = new Date(AGORA - 15 * 864e5).toISOString(); ok.ok(DP.fila(o).some(x => x.aluno_id === 'b' && x.chave === 'kcal'), 'passados 14 dias, volta');
});
test('dado estranho de um aluno não derruba a conta', () => { const c = console.error; console.error = () => {}; try { const a = {permissoes: TODAS, nome: 'X'}; ok.deepEqual(DP.calcula(a, {}, [], H), []); ok.deepEqual(DP.calcula(a, {'corpo.ver': {tb_fase: [{}]}, 'treino.ver': {tb_plano: [{plano_id: 'x'}]}}, [pub('treino', {treinos: []}), pub('dieta', {itens: [], metas: {kcal: 2000, proteina_g: 100}})], H), []); } finally { console.error = c; } });
test('pausa: não parece sumiço nem falta, e a contagem recomeça na volta', () => {
  const dia = n => N.U.addDias(H, n), a = o => Object.assign({permissoes: TODAS, nome: 'Lia', desde: '2026-06-01T12:00:00', ultimo_treino: dia(-12), treino: {publicada_em: dia(-20) + 'T12:00:00', valida_ate: dia(30), resposta: 'aplicada'}, dieta: {publicada_em: dia(-20) + 'T12:00:00', valida_ate: dia(30), resposta: 'aplicada'}}, o), m = o => PR.motivos(a(o), H).map(x => x.t);
  ok.deepEqual(m({}), ['Sem treinar há 12 dias']); ok.deepEqual(m({pausas: [{de: dia(-10), volta: dia(2)}]}), []); ok.deepEqual(m({pausas: [{de: dia(-10), volta: dia(-2)}]}), []); ok.deepEqual(m({pausas: [{de: dia(-11), volta: dia(-8)}]}), ['Sem treinar há 8 dias']); ok.equal(PR.emPausa({pausas: [{de: dia(-3), volta: H}]}, H), null, 'no dia da volta já treina');
  const l = {aluno_id: 'a', nome: 'Lia', permissoes: TODAS, desde: dia(-7) + 'T12:00:00', pausas: [{de: dia(-3), volta: dia(2)}]}, d = k => ({chave: k, tipo: 'treino', peso: 1, pronta: true}); ok.deepEqual(DP.fila({alunos: [l], painel: {a: {}}, dos: {a: [d('kcal'), d('plato:x'), d('dor:y')]}, vencem: [], renova: true, h: H, agora: AGORA}).map(x => x.chave), ['dor:y']);
});
