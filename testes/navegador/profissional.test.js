// Área do profissional num navegador de verdade, com um banco de mentira que segue o contrato da migração 010:
// só responde por aluno com vínculo e permissão. A barreira de verdade é a do banco (banco/testes/testes_profissionais.sql).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright'), {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa');

const PRO = '00000000-0000-4000-8000-0000000000a1', MARINA = '00000000-0000-4000-8000-0000000000b1', RAFA = '00000000-0000-4000-8000-0000000000b2', ALHEIO = '00000000-0000-4000-8000-0000000000c1';
const TODAS = ['treino.ver', 'treino.prescrever', 'execucao.ver', 'corpo.ver', 'saude.ver', 'dieta.ver', 'dieta.prescrever', 'refeicao.ver'];
const CADASTRO = 'form[data-form="inicio"], .in-topo';      // a tela de quem ainda não tem perfil; a segunda é a do primeiro treino guiado (PR 87)
let nav; test.before(async () => { nav = await chromium.launch(); }); test.after(async () => { await nav.close(); });
const abertos = []; test.afterEach(async () => { for (const f of abertos.splice(0)) await f(); });      // fecha também quando o teste falha
const dia = n => { const d = new Date(Date.now() + n * 864e5); return new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo'}).format(d); };

function banco(o) {
  o = Object.assign({papeis: ['consultoria'], alunos: [MARINA, RAFA]}, o); let serie = 0;
  const nega = {data: null, error: {code: '42501', message: 'Você não tem acesso a isto.'}}, ok = data => ({data: data === undefined ? null : JSON.parse(JSON.stringify(data)), error: null}), B = {o, presc: [], convites: [], vinc: {}, negados: [], cai: false};
  const NOMES = {[MARINA]: 'Marina Alves', [RAFA]: 'Rafael Souza'}; o.alunos.forEach(a => { B.vinc[a] = TODAS.slice(); }); if (B.vinc[RAFA]) B.vinc[RAFA] = ['treino.prescrever', 'execucao.ver'];
  const pode = (a, p) => (B.vinc[a] || []).includes(p) || (B.negados.push([a, p]), false), res = (a, t) => { const p = B.presc.find(x => x.a === a && x.tipo === t && x.situacao === 'publicada'), r = B.presc.some(x => x.a === a && x.tipo === t && x.situacao === 'rascunho'); return p || r ? {publicada_em: p ? p.publicada_em : null, valida_ate: p ? p.valida_ate : null, resposta: p ? p.resposta : null, rascunho: r} : null; };
  const dados = {
    'treino.ver': {tb_plano: [{plano_id: 'p1', nome: 'Plano da Marina'}], tb_treino: [{treino_id: 't1', plano_id: 'p1', nome: 'Treino A', foco: '', ordem: 1}], tb_plano_dia: [1, 3, 5].map(d => ({plano_id: 'p1', treino_id: 't1', dia_semana: d})), tb_treino_exercicio: [{treino_exercicio_id: 'te1', treino_id: 't1', exercicio_id: 'e1', ordem: 1, series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12, descanso_segundos: 90, rir_alvo: 2}], tb_treino_serie: [], tb_exercicio: [{exercicio_id: 'e1', nome: 'Supino reto com barra', tipo_equipamento_id: 'barra', eh_composto: true, musculos: [{grupo_muscular_id: 'peito', fator_volume: 1}]}]},
    'execucao.ver': {tb_sessao: [{sessao_id: 's1', nome: 'Treino A', data_sessao: dia(-10), iniciada_em: dia(-10) + 'T10:00:00Z', concluida_em: dia(-10) + 'T10:50:00Z', esforco_percebido: 7}], tb_sessao_exercicio: [{sessao_exercicio_id: 'x1', sessao_id: 's1', exercicio_id: 'e1', ordem: 1}], tb_serie: [1, 2, 3].map(n => ({serie_id: 'se' + n, sessao_exercicio_id: 'x1', ordem: n, tipo_serie_id: 'trabalho', carga_kg: 47.5, repeticoes: 8})), tb_exercicio: [{exercicio_id: 'e1', nome: 'Supino reto com barra', tipo_equipamento_id: 'barra', eh_composto: true, musculos: []}]},
    'corpo.ver': {tb_perfil: [{altura_cm: 165, data_nascimento: '1996-03-02', sexo_biologico_id: null}], tb_fase: [], tb_medicao: [-20, -10, 0].map((d, i) => ({indicador_id: 'peso_kg', data_medicao: dia(d), valor: 64 - i}))},
    'saude.ver': {tb_registro_dor: [{regiao_corporal_id: 'lombar', data_registro: dia(-1), intensidade: 6}], tb_regiao_monitorada: [{regiao_corporal_id: 'lombar', ativo: true}], tb_medicao: [], tb_checkin_semanal: [], tb_checkin_resposta: []},
    'dieta.ver': {tb_cardapio_item: [], tb_meta: [{indicador_id: 'kcal', valor: 1750, vigente_desde: dia(-30)}, {indicador_id: 'proteina_g', valor: 120, vigente_desde: dia(-30)}], tb_preferencia_dieta: []}, 'refeicao.ver': {tb_refeicao: [{data_refeicao: dia(-1), kcal: 1600, proteina_g: 100}]}};
  const f = {
    fn_meus_papeis: () => ok(o.papeis.map(p => ({papel: p, nome: 'Paula', apresentacao: null, suspenso: !!o.suspenso, limite_alunos: 10}))),
    fn_prof_alunos: () => ok(Object.keys(B.vinc).map(a => ({vinculo_id: 'v-' + a, aluno_id: a, papel: 'consultoria', nome: NOMES[a], desde: dia(-40) + 'T12:00:00Z', permissoes: B.vinc[a], dias_plano: 3, ultimo_treino: dia(-10), treinos_7d: 0, peso_kg: a === MARINA ? 62 : null, peso_em: null, dor: a === MARINA ? {regiao: 'Lombar', intensidade: 6, data: dia(-1)} : null, ultima_refeicao: null, treino: res(a, 'treino'), dieta: res(a, 'dieta')}))),
    fn_prof_convites: () => ok(B.convites), fn_prof_convidar: x => { B.convites.push({convite_id: 'c' + (++serie), codigo: 'ABCDE23456', papel: x.p_papel, nome: x.p_nome, expira_em: dia(7) + 'T12:00:00Z'}); return ok('ABCDE23456'); }, fn_prof_cancelar_convite: x => { B.convites = B.convites.filter(c => c.convite_id !== x.p_convite); return ok(); },
    fn_aluno_dados: x => pode(x.p_aluno, x.p_permissao) ? ok(dados[x.p_permissao]) : nega, fn_prescricoes: x => B.vinc[x.p_aluno] ? ok(B.presc.filter(p => p.a === x.p_aluno)) : (B.negados.push([x.p_aluno, 'prescricoes']), nega),
    fn_prescricao_salvar: x => { if (!pode(x.p_aluno, x.p_tipo + '.prescrever')) return nega; let r = B.presc.find(p => p.a === x.p_aluno && p.tipo === x.p_tipo && p.situacao === 'rascunho'); if (!r) B.presc.push(r = {prescricao_id: 'r' + (++serie), a: x.p_aluno, tipo: x.p_tipo, situacao: 'rascunho', sou_autor: true, resposta: null}); Object.assign(r, {titulo: x.p_titulo, conteudo: x.p_conteudo, atualizada_em: new Date().toISOString()}); return ok(r.prescricao_id); },
    fn_prescricao_publicar: x => { const r = B.presc.find(p => p.prescricao_id === x.p_id && p.situacao === 'rascunho'); if (!r || !pode(r.a, r.tipo + '.prescrever')) return nega; B.presc.filter(p => p.a === r.a && p.tipo === r.tipo && p.situacao === 'publicada').forEach(p => { p.situacao = 'substituida'; }); Object.assign(r, {situacao: 'publicada', recado: x.p_recado, valida_ate: x.p_valida_ate, publicada_em: new Date().toISOString()}); return ok(); },
    fn_prescricao_descartar: x => { B.presc = B.presc.filter(p => p.prescricao_id !== x.p_id); return ok(); }, fn_vinculo_encerrar: x => { delete B.vinc[x.p_vinculo.slice(2)]; return ok(); }};
  B.rpc = {}; Object.keys(f).forEach(n => { B.rpc[n] = args => o.antigo ? {data: null, error: {code: 'PGRST202', message: 'Could not find the function public.' + n + ' in the schema cache'}} : f[n](args || {}); }); return B;
}
async function abre(o, tela, perfil) {
  const B = banco(o), nuvem = criar({rpc: B.rpc}); if (perfil) nuvem.tab.tb_perfil = [{usuario_id: PRO, altura_cm: 165, data_nascimento: '1990-01-01', sexo_biologico_id: null}];
  const srv = await iniciar(nuvem.troca), ctx = await nav.newContext({viewport: tela || {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block'}), erros = []; await nuvem.liga(ctx, PRO);
  const p = await ctx.newPage(); p.setDefaultTimeout(10000); p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept().catch(() => {})); await p.goto(srv.url);
  abertos.push(async () => { await ctx.close(); await srv.fechar(); });
  return {B, nuvem, srv, ctx, p, erros, fim: async () => assert.deepEqual(erros, [])};
}
const abreAluno = async (p, n) => { await p.click(`.pf-al:has-text("${n}")`); await p.waitForSelector('.pf-aluno [data-tipo="treino"] .btn'); };
const guardado = p => p.evaluate(() => JSON.stringify(Object.assign({}, localStorage)) + JSON.stringify(Object.assign({}, sessionStorage)));

test('banco sem a migração: nada da área nova aparece, e conta nova segue para o cadastro', async () => {
  const a = await abre({antigo: true}, null, true); await a.p.waitForSelector('#tabs:not([hidden])'); await a.p.evaluate(() => { location.hash = 'alunos'; }); await a.p.waitForTimeout(300);
  assert.equal(await a.p.locator('a[href="#alunos"]:visible').count(), 0); assert.equal(await a.p.locator('.pf').count(), 0); assert.equal(await a.p.evaluate(() => window.__app.E.tab), 'hoje'); await a.p.evaluate(() => { location.hash = 'ajustes'; }); await a.p.waitForSelector('.aj-hero'); assert.equal(await a.p.locator('#pf-dona').count(), 0); await a.fim();
  const b = await abre({antigo: true}); await b.p.waitForSelector(CADASTRO); await b.fim();
});
test('quem treina e não atende continua sem ver a área, e papel suspenso também', async () => {
  for (const o of [{papeis: []}, {suspenso: true}]) { const a = await abre(o, null, true); await a.p.waitForSelector('#tabs:not([hidden])'); await a.p.waitForTimeout(300); assert.equal(await a.p.locator('a[href="#alunos"]:visible').count(), 0); assert.ok(!a.nuvem.chamadas.some(c => c[0] === 'fn_prof_alunos')); await a.fim(); }
});
test('quem só atende abre nos alunos, sem cadastro de treino, e quem atende e treina tem os dois', async () => {
  const a = await abre(); await a.p.waitForSelector('.pf-al'); assert.equal(await a.p.locator(CADASTRO).count(), 0); assert.deepEqual(await a.p.locator('#tabs a:visible').evaluateAll(x => x.map(y => y.getAttribute('href'))), ['#alunos', '#ajustes']);
  await a.p.click('#tabs a[href="#ajustes"]'); await a.p.click('[data-a="pf-treinar"]'); await a.p.waitForSelector(CADASTRO); await a.p.click('[data-a="pf-nao-treinar"]'); await a.p.waitForSelector('.pf-al'); await a.fim();
  const b = await abre({}, null, true); await b.p.waitForSelector('#tabs:not([hidden])'); await b.p.click('a[href="#alunos"]:visible'); await b.p.waitForSelector('.pf-al'); await b.p.click('#tabs a[href="#treino"]'); assert.equal(await b.p.evaluate(() => window.__app.E.tab), 'treino'); await b.fim();
});
test('treino: monta a partir do plano em uso, salva o rascunho sozinho, publica e nada fica na conta do profissional', async () => {
  const a = await abre(), {p, B, nuvem} = a; await p.waitForSelector('.pf-al'); assert.match(await p.locator('.pf-al').first().innerText(), /Marina Alves\s+Dor 6 de 10: lombar\s+Sem treinar há 10 dias/); await abreAluno(p, 'Marina'); await p.waitForSelector('[data-area="execucao.ver"] details'); await p.click('[data-area="execucao.ver"] summary'); assert.match(await p.locator('[data-area="execucao.ver"]').innerText(), /47,5 kg: 8, 8 e 8/);
  await p.click('[data-a="pf-comeca"][data-t="treino"]'); await p.click('[data-de="uso"]'); await p.waitForSelector('#pf-publicar, [data-a="pf-publicar"]'); assert.match(await p.locator('.edx').first().innerText(), /47,5 kg/); await p.locator('[data-a="ed-x-mais"]').first().click(); await p.fill('#ed-b-0-0', '10'); await p.locator('#ed-b-0-0').blur();
  await p.waitForFunction(() => /Rascunho salvo/.test(document.querySelector('#pf-salvo').textContent)); const r = B.presc[0]; assert.equal(r.situacao, 'rascunho'); assert.equal(r.conteudo.treinos[0].ex[0].repeticoes_max, 10); assert.ok(!JSON.stringify(r.conteudo).includes('exercicio_id'));
  await p.fill('#pf-recado', 'Sem pressa.'); await p.selectOption('#pf-vale', '45'); await p.click('[data-a="pf-publicar"]'); await p.waitForSelector('text=Treino publicado'); assert.deepEqual([B.presc.length, r.situacao, r.recado, r.valida_ate], [1, 'publicada', 'Sem pressa.', dia(45)]);
  await p.click('.acoes [data-a="pf-volta-aluno"]'); await p.waitForSelector('[data-tipo="treino"] >> text=aguardando o aluno'); assert.doesNotMatch(await guardado(p), /Marina|Lombar|47[.,]5/i);
  for (let i = 0; i < 50 && (nuvem.tab.tb_exercicio || []).length; i++) await p.waitForTimeout(100);      // o exercício emprestado para o editor sai da conta
  const linhas = Object.entries(nuvem.tab).filter(([, v]) => v.length); assert.doesNotMatch(JSON.stringify(linhas), /Marina|47\.5/); ['tb_plano', 'tb_treino', 'tb_exercicio', 'tb_plano_guardado', 'tb_sessao', 'tb_medicao'].forEach(t => assert.equal((nuvem.tab[t] || []).length, 0, t)); assert.deepEqual(B.negados, []); await a.fim();
});
test('dieta: monta pela meta, ajusta, publica e não mexe no cardápio de quem publica', async () => {
  const a = await abre(), {p, B, nuvem} = a; await p.waitForSelector('.pf-al'); await abreAluno(p, 'Marina'); await p.waitForSelector('[data-area="dieta.ver"] >> text=1.750'); await p.click('[data-a="pf-comeca"][data-t="dieta"]'); assert.equal(await p.inputValue('#pf-dt-kcal'), '1750'); assert.equal(await p.isDisabled('[data-a="pf-publicar"]'), true);
  await p.click('[data-a="pf-dt-monta"]'); await p.waitForSelector('.dt-ref'); await p.locator('[data-a="pf-dt-mais"]').first().click(); await p.fill('#pf-dt-kcal', '100'); assert.equal(await p.isDisabled('[data-a="pf-publicar"]'), true); await p.fill('#pf-dt-kcal', '1800'); await p.locator('#pf-dt-kcal').blur(); await p.waitForTimeout(250); await p.click('[data-a="pf-publicar"]'); await p.waitForSelector('text=Dieta publicada');
  const r = B.presc[0]; assert.equal(r.situacao, 'publicada'); assert.deepEqual(r.conteudo.metas, {kcal: 1800, proteina_g: 120}); assert.ok(r.conteudo.itens.length > 8); await p.evaluate(c => window.PR.dieta(c), r.conteudo); ['tb_cardapio_item', 'tb_meta', 'tb_preferencia_dieta'].forEach(t => assert.equal((nuvem.tab[t] || []).length, 0, t)); await a.fim();
});
test('só pede ao banco o que o aluno liberou, e diz o que falta', async () => {
  const a = await abre(), {p, B, nuvem} = a; await p.waitForSelector('.pf-al'); await abreAluno(p, 'Rafael'); await p.waitForTimeout(300); const pedidos = nuvem.chamadas.filter(c => c[0] === 'fn_aluno_dados').map(c => [c[1].p_aluno, c[1].p_permissao]); assert.deepEqual(pedidos, [[RAFA, 'execucao.ver']]); assert.deepEqual(B.negados, []);
  assert.match(await p.locator('.pf-aluno').innerText(), /não liberou: .*peso e medidas/); assert.equal(await p.locator('[data-tipo="dieta"],[data-area="corpo.ver"]').count(), 0); await a.fim();
});
test('aluno alheio: pedir pelo id é recusado e nada entra na tela', async () => {
  const a = await abre(), {p, B} = a; await p.waitForSelector('.pf-al');
  const r = await p.evaluate(async id => { const f = (n, x) => window.N.rpc(n, x).then(() => 'passou', e => e.message); window.__app.E.ui.pf.id = id; window.__app.E.ui.pf.tela = 'aluno'; window.__app.render(true); return [document.querySelectorAll('.pf-aluno').length, await f('fn_aluno_dados', {p_aluno: id, p_permissao: 'corpo.ver'}), await f('fn_prescricao_salvar', {p_aluno: id, p_tipo: 'treino', p_titulo: 'Invasão', p_conteudo: {}}), await f('fn_prescricoes', {p_aluno: id})]; }, ALHEIO);
  assert.deepEqual(r, [0].concat(Array(3).fill('Você não tem acesso a isto.'))); assert.equal(B.presc.length, 0); await a.fim();
});
test('aluno que encerra com o editor aberto: não publica, e os dados dele saem da memória', async () => {
  const a = await abre(), {p, B} = a; await p.waitForSelector('.pf-al'); await abreAluno(p, 'Marina'); await p.waitForSelector('[data-area="treino.ver"] details'); await p.click('[data-a="pf-comeca"][data-t="treino"]'); await p.click('[data-de="uso"]'); await p.waitForSelector('[data-a="pf-publicar"]'); delete B.vinc[MARINA]; await p.click('[data-a="pf-publicar"]'); await p.waitForFunction(() => /não tem acesso/.test(document.querySelector('#toast').textContent)); assert.equal(B.presc.length, 0);
  await p.click('[data-a="pf-sai"]'); await p.click('[data-a="pf-perde-sim"]'); await p.waitForFunction(() => window.__app.E.ui.pf.tela === 'lista' && window.__app.E.ui.pf.alunos.length === 1); assert.doesNotMatch(await p.evaluate(() => JSON.stringify(window.__app.E.ui.pf)), /Marina|(?<!\d)64(?!\d)|lombar/i); assert.equal(await p.locator('.pf-al').count(), 1); await a.fim();
});
test('sem internet: o rascunho não some, publicar avisa e a segunda tentativa vale uma vez só', async () => {
  const a = await abre(), {p, B, nuvem, ctx} = a; await p.waitForSelector('.pf-al'); await abreAluno(p, 'Rafael'); await p.click('[data-a="pf-comeca"][data-t="treino"]'); await p.locator('[data-de="programa"]').first().click(); await p.waitForSelector('[data-a="pf-publicar"]'); nuvem.cai(ctx); await p.click('[data-a="pf-publicar"]'); await p.waitForFunction(() => /Sem conexão/.test(document.querySelector('#toast').textContent)); assert.ok(await p.locator('.edx').count() > 0);
  nuvem.volta(ctx); await p.click('[data-a="pf-publicar"]'); await p.waitForSelector('text=Treino publicado'); assert.deepEqual(B.presc.map(x => x.situacao), ['publicada']); await a.fim();
});
test('sair da conta com aluno aberto: a conta seguinte não vê nada dele', async () => {
  const a = await abre(), {p} = a; await p.waitForSelector('.pf-al'); await abreAluno(p, 'Marina'); await p.evaluate(() => window.N.sair()); await p.waitForFunction(() => !window.N.logado); assert.doesNotMatch(await p.evaluate(() => document.body.innerText + JSON.stringify(window.__app.E.ui)), /Marina/); assert.doesNotMatch(await guardado(p), /Marina/); await a.fim();
});
test('convite: gera o código, monta a mensagem, aparece na lista e cancela com dois toques', async () => {
  const a = await abre({alunos: []}), {p, B} = a; await p.click('[data-a="pf-convidar"]'); await p.fill('#pf-nome', 'Lia <b>'); await p.click('form[data-form="pf-convite"] [type="submit"]'); assert.equal(await p.locator('.pf-cod').innerText(), 'ABCDE-23456'); const href = decodeURIComponent(await p.locator('a[href^="https://wa.me"]').getAttribute('href')); assert.match(href, /^https:\/\/wa\.me\/\?text=Oi, Lia! .*#convite-ABCDE23456.*ABCDE-23456/); assert.equal(await p.locator('.pf b b').count(), 0);
  await p.click('.acoes [data-a="pf-lista"]'); await p.click('[data-a="pf-conv-tira"]'); assert.equal(B.convites.length, 1); await p.click('[data-a="pf-conv-tira"]'); await p.waitForFunction(() => !document.querySelector('[data-a="pf-conv-tira"]')); assert.equal(B.convites.length, 0); await a.fim();
});
test('encerrar pede confirmação e tira o aluno da lista', async () => {
  const a = await abre(), {p, B} = a; await p.waitForSelector('.pf-al'); await abreAluno(p, 'Rafael'); await p.click('[data-a="pf-sair"]'); assert.ok(B.vinc[RAFA]); await p.click('[data-a="pf-encerra"]'); await p.waitForFunction(() => document.querySelectorAll('.pf-al').length === 1); assert.ok(!B.vinc[RAFA] && B.vinc[MARINA]); await a.fim();
});
for (const [w, h] of [[360, 640], [390, 844], [1080, 800], [1440, 900]]) test(`telas em ${w} por ${h}: nada passa da largura, e os botões têm tamanho de dedo`, async () => {
  const a = await abre({}, {width: w, height: h}), {p} = a, mede = async onde => { const r = await p.evaluate(() => { const m = document.querySelector('#app'), l = m.getBoundingClientRect(); return {sobra: Math.max(m.scrollWidth - m.clientWidth, document.documentElement.scrollWidth - innerWidth), fora: [...m.querySelectorAll('button,input,select,textarea,h1,h2')].filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > l.right + 1 || b.left < l.left - 1) && !e.closest('.chips'); }).map(e => e.outerHTML.slice(0, 90)), baixos: [...m.querySelectorAll('.pf-al,.btn:not(.sm)')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.height < 40; }).length}; }); assert.deepEqual(r, {sobra: 0, fora: [], baixos: 0}, onde); };
  await p.waitForSelector('.pf-al'); await mede('lista'); await p.click('[data-a="pf-convidar"]'); await mede('convite'); await p.click('.pt-v'); await abreAluno(p, 'Marina'); await p.waitForSelector('[data-area="treino.ver"] details'); await mede('aluno'); await p.click('[data-a="pf-comeca"][data-t="treino"]'); await mede('começo'); await p.click('[data-de="uso"]'); await p.waitForSelector('[data-a="pf-publicar"]'); await mede('treino'); await p.click('[data-a="pf-sai"]'); await p.waitForSelector('.pf-aluno [data-t="dieta"]'); await p.click('[data-a="pf-comeca"][data-t="dieta"]'); await p.click('[data-a="pf-dt-monta"]'); await mede('dieta'); await a.fim();
});
