// Achados M7 e L7 da auditoria: volume do cartão Hoje na unidade da conta e nome do tema numa linha só em tela estreita.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');

let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(largura) {
  const ctx = await nav.newContext({viewport: {width: largura, height: 740}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce'}), pag = await ctx.newPage(), erros = [];
  pag.on('pageerror', e => erros.push(e.message));
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname !== '127.0.0.1' ? r.abort() : u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
  await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')});
  await pag.goto(srv.url); await pag.waitForSelector('form[data-form="inicio"]');
  await pag.fill('#i-peso', '82.5'); await pag.fill('#i-meta', '76'); await pag.fill('#i-altura', '178'); await pag.fill('#i-nasc', '1995-06-15');
  await pag.locator('form[data-form="inicio"] button').first().click(); await pag.waitForSelector('#tabs:not([hidden])');
  return {pag, fim: async () => { assert.deepEqual(erros, []); await ctx.close(); }};
}
// Treino de hoje concluído, com n séries de 100 kg × 10 no primeiro exercício.
const conclui = (pag, n, kg) => pag.evaluate(([n, kg]) => {
  const {N, T} = window, U = N.U, d = U.hoje(), t = T.treinoDoDia(d), sid = U.uuid(), seid = U.uuid(), te = T.prescricao(t.treino_id)[0];
  N.grava('tb_sessao', {sessao_id: sid, treino_id: t.treino_id, data_sessao: d, iniciada_em: d + 'T12:00:00Z', concluida_em: d + 'T13:00:00Z'});
  N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1});
  for (let k = 1; k <= n; k++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: k, tipo_serie_id: 'trabalho', carga_kg: kg, repeticoes: 10, rir: 2, concluida_em: d + 'T12:30:00Z'});
  window.__app.render(true);
}, [n, kg]);
const foco = pag => pag.locator('.hero .foco').textContent();

test('Hoje: volume do treino concluído sai na unidade da conta', async () => {
  const {pag, fim} = await abre(390); await conclui(pag, 3, 100);
  assert.equal((await foco(pag)).replace(/\u00a0/g, ' '), 'Treino concluído: 3 séries e 3.000 kg de volume.');
  await pag.evaluate(() => { window.AJ.treino.definir({unidade: 'lb'}); window.__app.render(true); });
  const t = (await foco(pag)).replace(/\u00a0/g, ' '); assert.match(t, /3 séries e 6\.61\d lb de volume/); assert.doesNotMatch(t, /kg/); await fim();
});

test('Hoje: treino sem carga não mostra volume zero', async () => {
  const {pag, fim} = await abre(390); await conclui(pag, 1, 0); assert.equal(await foco(pag), 'Treino concluído: 1 série.'); await fim();
});

for (const fonte of [null, 'DejaVu Sans']) test('Ajustes em 360 px: o nome de cada tema cabe numa linha, com fonte ' + (fonte || 'do app'), async () => {
  const {pag, fim} = await abre(360); if (fonte) await pag.addStyleTag({content: '*{font-family:"' + fonte + '",sans-serif!important}'});
  await pag.evaluate(() => { location.hash = 'ajustes'; }); await pag.waitForSelector('.aj-modo');
  const r = await pag.evaluate(() => Array.from(document.querySelectorAll('.aj-modo')).map(m => { const b = m.querySelector('b'), g = document.createRange(); g.selectNodeContents(b); const x = g.getBoundingClientRect(), c = m.getBoundingClientRect(); return {t: b.textContent, linhas: g.getClientRects().length, dentro: x.right <= c.right && c.right <= innerWidth}; }));
  assert.equal(r.length, 3); r.forEach(x => { assert.equal(x.linhas, 1, x.t); assert.ok(x.dentro, x.t); });
  assert.equal(await pag.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0); await fim();
});

test('Hoje em 360 px: o nome das rotinas cabe na semana e os links têm altura de toque', async () => {
  const {pag, fim} = await abre(360);
  const r = await pag.evaluate(() => ({dias: Array.from(document.querySelectorAll('.semana .mini')).map(m => ({t: m.textContent, sobra: m.clientWidth - m.scrollWidth})), links: Array.from(document.querySelectorAll('main a.lk[href^="#"]')).map(a => a.getBoundingClientRect().height)}));
  assert.equal(r.dias.length, 7); assert.ok(r.dias.some(x => x.t === 'Pernas')); r.dias.forEach(x => assert.ok(x.sobra >= 0, x.t + ' cortado em ' + -x.sobra + ' px'));
  assert.ok(r.links.length); r.links.forEach(h => assert.ok(h >= 44, 'link com ' + h + ' px'));
  assert.equal(await pag.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0); await fim();
});

test('nenhum campo tem letra menor que 16 px, para o iPhone não aproximar a tela', async () => {
  const {pag, fim} = await abre(360), pequenos = () => pag.evaluate(() => Array.from(document.querySelectorAll('main input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=file]):not([type=color]), main select, main textarea')).filter(x => parseFloat(getComputedStyle(x).fontSize) < 16).map(x => (x.id || x.className || x.name || x.dataset.a) + ' ' + getComputedStyle(x).fontSize));
  for (const aba of ['hoje', 'treino', 'corpo', 'dieta', 'evolucao', 'historico', 'plano', 'ajustes']) { await pag.evaluate(t => { location.hash = t; }, aba); await pag.waitForFunction(t => document.querySelector('main').dataset.tela === t, aba);
    await pag.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true; })); assert.deepEqual(await pequenos(), [], aba); }
  await pag.evaluate(() => { document.body.querySelector('main').insertAdjacentHTML('beforeend', '<div class="troca"><select id="p1"></select><input id="p2"></div><input class="dt-med" id="p3">'); }); assert.deepEqual(await pequenos(), []); await fim();
});

test('Hoje: a data do recado do treinador é a do aparelho, também à noite', async () => {
  const {pag, fim} = await abre(390);
  await pag.evaluate(() => { const r = window.N.linhas('tb_recado')[0]; window.N.linhas('tb_recado').forEach(x => window.N.grava('tb_recado', Object.assign({}, x, {criado_em: '2026-12-29T01:30:00Z'}))); if (!r) throw new Error('sem recado'); window.__app.render(true); });
  assert.match(await pag.locator('.recado .eyebrow').first().textContent(), /28\/12$/); await fim();
});

test('toda tabela que sobe para o banco tem nome em palavras na lista de recusados', async () => {
  const {pag, fim} = await abre(390);
  assert.deepEqual(await pag.evaluate(() => Object.keys(window.N.TAB).filter(t => window.__app.descreve({tabela: t, chave: 'x', linha: {}}).startsWith('Registro') || window.__app.descreve({tabela: t, chave: 'x', linha: null}).startsWith('Registro'))), []); await fim();
});
