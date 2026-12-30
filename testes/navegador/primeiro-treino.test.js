// O caminho de quem entra pela primeira vez, num navegador de verdade: das perguntas até a tela de treino.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {PRIMEIRO, monta} = require('./conta'), {criar} = require('./nuvem-falsa');
let srv, nav;
test.before(async () => { srv = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });
async function abre(w, h) {
  const ctx = await nav.newContext({viewport: {width: w || 390, height: h || 844}, locale: 'pt-BR'}), pag = await ctx.newPage(), erros = [];
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  await pag.goto(srv.url); await pag.waitForSelector(PRIMEIRO); return {ctx, pag, erros};
}
const titulo = async (pag, t) => { await pag.waitForFunction(x => { const h = document.querySelector('.in-tit h1'); return h && h.textContent === x; }, t); assert.ok(await pag.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), t + ': passa da largura'); assert.equal(await pag.evaluate(() => document.activeElement.tagName), 'H1', 'o foco vai para o título novo'); };
const responde = async (pag, obj, nivel, lugar) => { await pag.click(`[data-v="${obj}"]`); await titulo(pag, 'Há quanto treina?'); await pag.click(`[data-v="${nivel}"]`); await titulo(pag, 'Em que dias dá?'); await pag.click('[data-a="in-dias"]'); await titulo(pag, 'Onde vai treinar?'); await pag.click(`[data-v="${lugar}"]`); await titulo(pag, 'Combina com você'); };
const numeros = async (pag, nasc) => { await pag.waitForSelector('#i-peso'); await pag.fill('#i-peso', '70'); await pag.fill('#i-altura', '170'); await pag.fill('#i-nasc', nasc || '1995-06-15'); await pag.selectOption('#i-sexo', 'masculino'); await pag.click('form[data-form="inicio"] [type=submit]'); };

test('na conta: o que o caminho grava chega ao servidor sem recusa, e outro aparelho já abre no app', async () => {
  const nuvem = criar(), s2 = await iniciar(nuvem.troca), liga = async () => { const ctx = await nav.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR'}), pag = await ctx.newPage(); await nuvem.liga(ctx, 'nova'); await pag.goto(s2.url); return {ctx, pag}; };
  const a = await liga(); await a.pag.waitForSelector(PRIMEIRO); await responde(a.pag, 'corrida', 'iniciante', 'academia'); await a.pag.click('.in-um [data-a="in-escolhe"]'); await numeros(a.pag); await titulo(a.pag, 'Tudo pronto');
  await a.pag.waitForFunction(() => !N.pendentes()); assert.equal(await a.pag.evaluate(() => N.recusados().length), 0);
  assert.equal(nuvem.tab.tb_plano.length, 1); assert.equal(nuvem.tab.tb_perfil.length, 1); assert.ok(['hipertrofia', 'forca', 'resistencia', 'saude'].includes(nuvem.tab.tb_preferencia_programa[0].objetivo), 'só os quatro objetivos que o banco aceita');
  const b = await liga(); await b.pag.waitForSelector('#tabs:not([hidden])'); assert.equal(await b.pag.locator(PRIMEIRO).count(), 0); assert.equal(await b.pag.evaluate(() => T.plano().nome), nuvem.tab.tb_plano[0].nome);
  await a.ctx.close(); await b.ctx.close(); await s2.fechar();
});

for (const modo of ['pula', 'programa']) test(`conta nova aberta em dois aparelhos: o que o outro terminou não se perde (10D3 e 10D4, ${modo})`, async () => {
  const nuvem = criar(), s2 = await iniciar(nuvem.troca), liga = async () => { const ctx = await nav.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR'}), pag = await ctx.newPage(); await nuvem.liga(ctx, 'nova'); await pag.goto(s2.url); await pag.waitForSelector(PRIMEIRO); return {ctx, pag}; };
  const a = await liga(), b = await liga(), abertos = () => nuvem.tab.tb_plano.filter(p => !p.vigente_ate);
  if (modo === 'programa') { await responde(a.pag, 'forca', 'intermediario', 'academia'); await a.pag.click('.in-um [data-a="in-escolhe"]'); await a.pag.waitForSelector('#i-peso'); }
  await responde(b.pag, 'hipertrofia', 'iniciante', 'academia'); await b.pag.click('.in-um [data-a="in-escolhe"]'); await numeros(b.pag); await titulo(b.pag, 'Tudo pronto'); await b.pag.waitForFunction(() => !N.pendentes()); const doB = abertos()[0].nome, peso = nuvem.tab.tb_fase[0].peso_inicial_kg;
  if (modo === 'pula') { await a.pag.click('[data-a="in-pula"]'); await a.pag.click('[data-a="in-depois"]'); await a.pag.waitForFunction(() => T.perfil() && !__app.E.ui.ini); }
  else { await a.pag.fill('#i-peso', '91'); await a.pag.fill('#i-altura', '190'); await a.pag.fill('#i-nasc', '1990-01-01'); await a.pag.selectOption('#i-sexo', 'masculino'); await a.pag.click('form[data-form="inicio"] [type=submit]'); await titulo(a.pag, 'Tudo pronto'); }
  assert.match(await a.pag.locator('#toast').innerText(), modo === 'pula' ? /outro aparelho/ : /já tinha os números/); await a.pag.waitForFunction(() => !N.pendentes()); assert.equal(await a.pag.evaluate(() => N.recusados().length), 0);
  assert.equal(abertos().length, 1); assert.equal(nuvem.tab.tb_fase.length, 1); assert.equal(nuvem.tab.tb_fase[0].peso_inicial_kg, peso);
  if (modo === 'pula') assert.equal(abertos()[0].nome, doB); else { assert.notEqual(abertos()[0].nome, doB); assert.ok((nuvem.tab.tb_plano_guardado || []).some(p => p.nome === doB), 'o plano do outro aparelho foi para os guardados'); }
  await a.ctx.close(); await b.ctx.close(); await s2.fechar();
});

for (const [w, h] of [[360, 640], [390, 844], [820, 1180], [1440, 900]]) test(`pessoa nova chega ao treino em ${w} px`, async () => {
  const {ctx, pag, erros} = await abre(w, h); assert.ok(await pag.locator('#tabs').isHidden());
  await responde(pag, 'hipertrofia', 'iniciante', 'academia');
  assert.ok((await pag.locator('.in-um .in-pq').innerText()).length > 5, 'diz por que combina');
  await pag.click('.in-um [data-a="in-ver"]'); await pag.waitForSelector('.in-ex li'); await pag.click('[data-a="in-volta"]'); await titulo(pag, 'Combina com você');
  await pag.click('[data-a="in-escolhe"]'); await numeros(pag); await titulo(pag, 'Tudo pronto');
  assert.equal(await pag.evaluate(() => T.fase().tipo_fase_id), 'manutencao', 'sem peso meta, a dieta mantém');
  assert.deepEqual(await pag.evaluate(() => N.linhas('tb_plano_dia').filter(d => d.plano_id === T.plano().plano_id).every(d => [1, 3, 5].includes(d.dia_semana))), true);
  await pag.click('[data-a="in-treinar"]'); await pag.waitForSelector('.trn-topo'); assert.equal(await pag.evaluate(() => __app.E.tab), 'treino'); assert.equal(await pag.evaluate(() => T.prescricao(T.treinos()[0].treino_id).length > 0), true);
  await pag.waitForTimeout(1200); await pag.reload(); await pag.waitForSelector('#tabs:not([hidden])'); assert.equal(await pag.locator(PRIMEIRO).count(), 0, 'o caminho não volta sozinho');
  assert.deepEqual(erros, []); await ctx.close();
});
test('pular tudo leva ao Hoje, que convida; os números e o treino entram depois', async () => {
  const {ctx, pag, erros} = await abre(); await pag.click('[data-a="in-pula"]'); await pag.click('[data-a="in-depois"]');
  await pag.waitForSelector('.hero [data-a="in-abre"]'); assert.doesNotMatch(await pag.locator('#app').innerText(), /Dia de recuperar/);
  for (const t of ['treino', 'corpo', 'dieta', 'evolucao', 'plano', 'ajustes', 'hoje']) { await pag.evaluate(x => { location.hash = x; }, t); await pag.waitForFunction(x => document.querySelector('#app').dataset.tela === x, t); assert.doesNotMatch(await pag.locator('#app').innerText(), /Algo deu errado|undefined|NaN/, t); }
  await pag.click('[data-a="in-numeros"]'); await numeros(pag); await pag.waitForFunction(() => __app.E.tab === 'hoje' && T.fase()); assert.equal(await pag.locator('#in-numeros').count(), 0);
  await pag.click('[data-a="in-abre"]'); await titulo(pag, 'O que você quer?'); await responde(pag, 'forca', 'intermediario', 'academia'); await pag.click('[data-a="in-escolhe"]'); await titulo(pag, 'Tudo pronto');
  assert.deepEqual(erros, []); await ctx.close();
});
test('montar do zero abre o editor com um treino por dia marcado', async () => {
  const {ctx, pag, erros} = await abre(); await responde(pag, 'saude', 'iniciante', 'corpo'); await pag.click('[data-a="in-zero"]'); await titulo(pag, 'Seu ponto zero');
  await pag.fill('#i-peso', '71.5'); await pag.evaluate(() => { document.activeElement.blur(); __app.render(true); }); assert.equal(await pag.inputValue('#i-peso'), '71.5', 'redesenhar não apaga o que foi digitado'); await pag.click('[data-a="in-volta"]'); await pag.click('[data-a="in-zero"]'); assert.equal(await pag.inputValue('#i-peso'), '71.5'); await pag.click('[data-a="in-depois"]');
  await pag.waitForSelector('#ed-nome'); assert.deepEqual(await pag.evaluate(() => __app.E.ui.ed.d.treinos.map(t => t.dias)), [[1], [3], [5]]); assert.deepEqual(erros, []); await ctx.close();
});
test('sob medida e lista completa funcionam para quem é novo', async () => {
  const {ctx, pag, erros} = await abre(); await responde(pag, 'emagrecimento', 'iniciante', 'halteres'); await pag.click('[data-a="in-todos"]'); await titulo(pag, 'Todos os programas'); await pag.click('[data-a="in-volta"]');
  await pag.click('[data-a="in-medida"]'); await titulo(pag, 'Seu ponto zero'); await pag.fill('#i-meta', '65'); await numeros(pag); await pag.waitForSelector('#ed-nome');
  assert.deepEqual(await pag.evaluate(() => __app.E.ui.ed.d.treinos.flatMap(t => t.dias).sort()), [1, 3, 5]); assert.ok(await pag.evaluate(() => __app.E.ui.ed.d.treinos.every(t => t.ex.length))); assert.deepEqual(erros, []); await ctx.close();
});
test('o cuidado aparece antes de escolher, e dias seguidos têm conserto em um toque (10M2 e 10M3)', async () => {
  const {ctx, pag, erros} = await abre(360, 740); await pag.click('[data-v="saude"]'); await pag.click('[data-v="iniciante"]'); for (const d of [3, 5, 2]) await pag.click(`[data-dia="${d}"]`); await pag.click('[data-a="in-dias"]'); await pag.click('[data-v="academia"]'); await titulo(pag, 'Combina com você');
  const um = pag.locator('.in-um'); assert.match(await um.innerText(), /Converse com um médico/); assert.match(await um.innerText(), /seg e ter.*dias seguidos/);
  await um.locator('[data-a="in-folga"]').click(); assert.equal(await pag.evaluate(() => document.activeElement.dataset.a), 'in-escolhe', 'o foco segue para escolher'); assert.doesNotMatch(await um.innerText(), /dias seguidos/); assert.match(await um.innerText(), /Dias do treino/);
  await pag.click('.in-um [data-a="in-escolhe"]'); await numeros(pag); await titulo(pag, 'Tudo pronto'); assert.deepEqual(await pag.evaluate(() => PL.avalia(PL.rascunho()).avisos.filter(a => /dias seguidos/.test(a.texto))), []);
  assert.deepEqual(erros, []); await ctx.close();
});
test('corrida em três dias seguidos: avisa, troca em um toque, e o ano com dois dígitos não passa (11M1 e 11L2)', async () => {
  const {ctx, pag, erros} = await abre(360, 740); await pag.click('[data-v="corrida"]'); await pag.click('[data-v="iniciante"]'); for (const d of [3, 5, 2, 3]) await pag.click(`[data-dia="${d}"]`); await pag.click('[data-a="in-dias"]'); await pag.click('[data-v="academia"]'); await titulo(pag, 'Combina com você');
  const um = pag.locator('.in-um'); assert.match(await um.innerText(), /Nos seus dias \(seg, ter e qua\), você corre em dias seguidos, sem descanso\. Deixe um dia de folga entre as corridas\./);
  await um.locator('[data-a="in-folga"]').click(); assert.doesNotMatch(await um.innerText(), /dias seguidos/); assert.match(await um.innerText(), /Dias do treino/);
  await pag.click('.in-um [data-a="in-escolhe"]'); await numeros(pag, '0095-06-15'); assert.equal(await pag.evaluate(() => document.querySelector('#i-nasc').validity.rangeUnderflow && !T.perfil()), true, 'nada é gravado com o ano errado');
  await numeros(pag); await titulo(pag, 'Tudo pronto'); assert.deepEqual(await pag.evaluate(() => PL.avalia(PL.rascunho()).avisos.filter(a => /dias seguidos/.test(a.texto))), []);
  assert.deepEqual(erros, []); await ctx.close();
});
test('sexo biológico vem sem escolha e é pedido antes de calcular', async () => {
  const {ctx, pag, erros} = await abre(); await pag.click('[data-a="in-pula"]'); await pag.waitForSelector('#i-peso');
  assert.equal(await pag.inputValue('#i-sexo'), ''); await pag.fill('#i-peso', '70'); await pag.fill('#i-altura', '170'); await pag.fill('#i-nasc', '1995-06-15'); await pag.click('form[data-form="inicio"] [type=submit]');
  assert.equal(await pag.evaluate(() => document.querySelector('#i-sexo').validity.valueMissing && !T.perfil()), true, 'sem a resposta, nada é calculado');
  await pag.selectOption('#i-sexo', 'masculino'); await pag.click('form[data-form="inicio"] [type=submit]'); await pag.waitForFunction(() => T.fase()); assert.equal(await pag.evaluate(() => T.perfil().sexo_biologico_id), 'masculino');
  assert.deepEqual(erros, []); await ctx.close();
});
test('60 anos ou mais: a data confere a escolha antes de gravar, oferece o programa da idade e deixa seguir (10M2)', async () => {
  const {ctx, pag, erros} = await abre(360, 740); await responde(pag, 'forca', 'iniciante', 'academia'); await pag.click('.in-um [data-a="in-escolhe"]'); await numeros(pag, '1955-03-01'); await titulo(pag, 'Antes de começar');
  assert.equal(await pag.evaluate(() => T.perfil()), null, 'nada gravado ainda'); assert.match(await pag.locator('.in').innerText(), /converse com um médico/i);
  await pag.click('.in-um [data-a="in-ver"]'); await pag.waitForSelector('.in-ex li'); await pag.click('[data-a="in-volta"]'); await titulo(pag, 'Antes de começar'); await pag.click('.in-um [data-a="in-ver"]'); await pag.waitForSelector('.in-ex li'); await pag.click('[data-a="in-escolhe"]'); await titulo(pag, 'Tudo pronto');
  assert.ok(await pag.evaluate(() => PL.programas().find(p => p.nome === T.plano().nome).objetivo === 'longevidade' && T.fase() && T.meta('kcal') > 1000), 'os números digitados valem'); assert.equal(await pag.evaluate(() => N.linhas('tb_plano').length), 1);
  await pag.click('#tabs a[href="#hoje"]'); await pag.click('#tabs a[href="#plano"]'); await pag.click('#in-plano [data-a="in-abre"]'); await responde(pag, 'forca', 'iniciante', 'academia'); await pag.click('.in-um [data-a="in-escolhe"]'); await titulo(pag, 'Antes de começar'); await pag.click('[data-a="in-ciente"]'); await titulo(pag, 'Tudo pronto');
  assert.deepEqual(erros, []); await ctx.close();
});
test('quem já usa o app não cai nas perguntas, abre quando quer e troca sem perder o plano anterior', async () => {
  const {ctx, pag, erros} = await abre(); await monta(pag); assert.equal(await pag.locator(PRIMEIRO).count(), 0); const id = await pag.evaluate(() => T.plano().plano_id);
  await pag.evaluate(() => { location.hash = 'plano'; }); await pag.click('#in-plano [data-a="in-abre"]'); await titulo(pag, 'O que você quer?'); assert.equal(await pag.locator('[data-a="in-pula"]').count(), 0);
  await pag.click('[data-a="in-volta"]'); await pag.waitForSelector('#in-plano'); assert.equal(await pag.evaluate(() => T.plano().plano_id), id);
  await pag.click('#in-plano [data-a="in-abre"]'); await responde(pag, 'hipertrofia', 'intermediario', 'academia'); assert.equal(await pag.evaluate(() => T.plano().nome), 'Push, Pull, Pernas', 'nada muda antes de escolher');
  await pag.click('.in-um [data-a="in-escolhe"]'); await titulo(pag, 'Tudo pronto'); assert.notEqual(await pag.evaluate(() => T.plano().nome), 'Push, Pull, Pernas'); await pag.click('#tabs a[href="#hoje"]'); await pag.click('#tabs a[href="#plano"]'); await pag.waitForSelector('#in-plano');
  assert.deepEqual(erros, []); await ctx.close();
});
