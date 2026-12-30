// Do jeito de cada um, no navegador: arrumar o Hoje, aparência, como o app fala e o modo foco do treino. O app como vai ao ar (seções fechadas).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');

let srv, nav;
test.before(async () => { srv = await iniciar(null, {fechadas: true}); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(o) {
  o = Object.assign({w: 390, h: 844, toque: false}, o); const ctx = await nav.newContext({viewport: {width: o.w, height: o.h}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = []; ctx.setDefaultTimeout(8000);
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error' && !/ERR_FAILED/.test(m.text())) erros.push(m.text()); });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname !== '127.0.0.1' ? r.abort() : u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
  await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')}); await pag.goto(srv.url); await pag.waitForSelector(PRIMEIRO); await monta(pag, o.conta);
  const vai = async t => { await pag.evaluate(x => { location.hash = x; }, t); await pag.waitForFunction(x => document.querySelector('main').dataset.tela === x, t); };
  return {pag, vai, seca: id => pag.locator(`[data-sec="${id}"] > summary`).click(), fim: async () => { assert.deepEqual(erros, []); await ctx.close(); }};
}
const ordem = pag => pag.$$eval('#jt-vis .jt-l', xs => xs.map(x => x.dataset.b));
const vaza = pag => pag.evaluate(() => { const x = document.querySelector('main'); return x.scrollWidth - x.clientWidth; });

test('arrumar o Hoje: tirar, pôr, subir e voltar ao padrão, com a escolha guardada', async () => {
  const {pag, fim} = await abre(); await pag.click('[data-a=jt-arruma]'); const antes = await ordem(pag);
  await pag.click('.jt-l[data-b=cardio] [data-a=jt-tira]'); assert.ok(!(await ordem(pag)).includes('cardio')); assert.equal(await pag.evaluate(() => document.activeElement.closest('.jt-l').dataset.b), 'cardio', 'o foco segue o bloco');
  await pag.click('.jt-l[data-b=refeicao] [data-a=jt-poe]'); assert.equal((await ordem(pag)).pop(), 'refeicao');
  await pag.click('.jt-l[data-b=refeicao] [data-a=jt-abre]'); await pag.click('.jt-l[data-b=refeicao] [data-a=jt-sobe]'); assert.equal((await ordem(pag)).slice(-2)[0], 'refeicao');
  await pag.click('[data-a=jt-pronto]'); assert.equal(await pag.locator('[data-sec=cardio]').count(), 0); assert.equal(await pag.locator('#h-refeicao').count(), 1);
  await pag.clock.runFor(1500); await pag.reload(); await pag.waitForSelector('#tabs:not([hidden])'); assert.equal(await pag.locator('[data-sec=cardio]').count(), 0);
  await pag.click('[data-a=jt-arruma]'); await pag.click('[data-a=jt-auto]'); assert.deepEqual(await ordem(pag), antes); assert.equal(await pag.locator('[data-a=jt-auto]').count(), 0); await fim();
});

test('arrumar o Hoje: arrastar com o dedo e com as setas dão no mesmo; sair da tela fecha', async () => {
  const {pag, vai, fim} = await abre(); await pag.click('[data-a=jt-arruma]');
  const c = async id => { const b = await pag.locator(`.jt-l[data-b=${id}] .jt-h`).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const [x, y] = await c('dia'), [, y2] = await c('semana'); await pag.mouse.move(x, y); await pag.mouse.down(); await pag.mouse.move(x, y - 20, {steps: 3}); await pag.mouse.move(x, y2 - 10, {steps: 8}); await pag.clock.runFor(100); await pag.mouse.up(); await pag.clock.runFor(50);
  assert.equal((await ordem(pag))[0], 'dia'); await pag.focus('.jt-l[data-b=dia] .jt-h'); await pag.keyboard.press('ArrowDown'); assert.equal((await ordem(pag))[1], 'dia'); await pag.keyboard.press('ArrowDown'); assert.equal((await ordem(pag))[2], 'dia');
  await vai('corpo'); await vai('hoje'); assert.equal(await pag.locator('.jt').count(), 0); await fim();
});

test('todos os blocos ligados cabem em 320 px, no claro e no escuro, e nenhum dá erro', async () => {
  const {pag, fim} = await abre({w: 320, h: 640}); await pag.click('[data-a=jt-arruma]'); assert.ok(await vaza(pag) <= 0);
  const baixos = await pag.$$eval('.jt button', bs => bs.filter(b => b.getBoundingClientRect().height < 44 || b.getBoundingClientRect().width < 44).map(b => b.dataset.a)); assert.deepEqual(baixos, []);
  while (await pag.locator('[data-a=jt-poe]').count()) await pag.locator('[data-a=jt-poe]').first().click();
  await pag.click('[data-a=jt-pronto]'); for (const id of ['h-musculos', 'h-recordes']) await pag.locator(`[data-sec=${id}] > summary`).click(); assert.ok(await vaza(pag) <= 0); assert.equal(await pag.locator('#h-proximo, #h-refeicao').count(), 2);
  await pag.evaluate(() => TEMA.definir({modo: 'escuro', cantos: 'redondos', treinos: 'cor'}, true)); assert.ok(await vaza(pag) <= 0); await fim();
});

test('o app cumprimenta pelo nome, muda com o objetivo e para de falar quando a pessoa pede', async () => {
  const {pag, vai, seca, fim} = await abre(); await vai('ajustes'); await seca('perfil'); await pag.fill('#p-nome', '  Bia   Souza '); await pag.click('[data-form=perfil] button[type=submit]');
  assert.match(await pag.textContent('[data-sec=perfil] .sec-v'), /Bia Souza/); await vai('hoje'); assert.match(await pag.textContent('.hero .fala'), /^Bom dia, Bia\. \S/); const uma = await pag.textContent('.hero .fala');
  await vai('ajustes'); await seca('jeito'); await pag.selectOption('#jt-obj', 'corrida'); assert.match(await pag.textContent('[data-sec=jeito] .sec-v'), /Correr melhor/); await vai('hoje'); assert.notEqual(await pag.textContent('.hero .fala'), uma);
  await vai('ajustes'); await pag.click('[data-jt=tom][data-v=nenhum]'); assert.equal(await pag.evaluate(() => document.activeElement.dataset.v), 'nenhum'); await vai('hoje'); assert.equal(await pag.locator('.fala').count(), 0); await fim();
});

test('estilo pronto muda tudo num toque, e mexer em uma cor depois desmarca o estilo', async () => {
  const {pag, vai, seca, fim} = await abre({w: 360, h: 740}); await vai('ajustes'); await seca('aparencia'); const marcado = () => pag.$$eval('[data-tema=estilo][aria-checked=true]', xs => xs.map(x => x.dataset.v));
  assert.deepEqual(await marcado(), ['painel']); await pag.click('[data-tema=estilo][data-v=ferro]'); assert.deepEqual(await marcado(), ['ferro']);
  assert.deepEqual(await pag.evaluate(() => { const d = document.documentElement.dataset; return [d.modo, d.cor, d.cantos, d.treinos]; }), ['escuro', 'grafite', 'retos', 'cor']); assert.equal(await pag.evaluate(() => getComputedStyle(document.querySelector('.card')).borderTopLeftRadius), '0px');
  await pag.click('[data-tema=cor][data-v=ciano]'); assert.deepEqual(await marcado(), []); await pag.click('[data-tema=cantos][data-v=redondos]'); assert.ok(await pag.evaluate(() => parseFloat(getComputedStyle(document.querySelector('.card')).borderTopLeftRadius)) >= 14);
  await pag.click('[data-tema=treinos]'); assert.equal(await pag.evaluate(() => document.documentElement.dataset.treinos), undefined); assert.ok(await vaza(pag) <= 0);
  await pag.click('[data-tema=restaurar]'); assert.deepEqual(await marcado(), ['painel']); await fim();
});

test('modo foco: um exercício por tela, um botão, do começo ao fim do treino', async () => {
  const {pag, vai, fim} = await abre({w: 360, h: 740}); await vai('treino'); assert.equal(await pag.locator('.trn-fc').count(), 0); await pag.click('.trn-lado [data-a=tr-foco]');
  assert.equal(await pag.locator('.trn-fc .exr').count(), 1); assert.ok(await pag.evaluate(() => document.body.classList.contains('em-foco'))); assert.equal(await pag.locator('.topo').isVisible(), false); assert.ok(await pag.locator('#tabs').isVisible(), 'antes da primeira série ainda dá para sair pelo menu');
  assert.equal(await pag.locator('.trn-fc .btn.pri:visible').count(), 1); const b = await pag.locator('.trn-fc [data-a=tr-feita]').boundingBox(); const menu = await pag.locator('#tabs').boundingBox(); assert.ok(b.height >= 60 && b.y + b.height <= menu.y, JSON.stringify([b, menu])); assert.ok(await vaza(pag) <= 0);
  const nome = () => pag.textContent('.fc-nome'), n0 = await nome(); await pag.click('.fc-nav [aria-label^="Próximo"]'); assert.notEqual(await nome(), n0); await pag.click('.fc-nav [aria-label^="Anterior"]'); assert.equal(await nome(), n0);
  if (await pag.locator('.trn-fc [data-tr=c]').count()) await pag.fill('.trn-fc [data-tr=c]', '40'); await pag.click('.trn-fc [data-a=tr-feita]'); assert.equal(await pag.locator('.fc-pts .ok').count(), 1); assert.match(await pag.textContent('.fc-ct'), /1\/\d+ séries/); assert.equal(await pag.locator('#tabs').isVisible(), false); assert.ok(await pag.locator('#timer.on').isVisible());
  const total = await pag.evaluate(() => +document.querySelector('.fc-ct').textContent.match(/\/(\d+)/)[1]);
  for (let i = 1; i < total; i++) { const c = pag.locator('.trn-fc [data-tr=c]'); if (await c.count() && !(await c.inputValue())) await c.fill('20'); await pag.clock.runFor(700); await pag.click('.trn-fc [data-a=tr-feita]'); }
  await pag.waitForSelector('[data-form=tr-fim]'); await pag.click('[data-form=tr-fim] button[type=submit]'); assert.equal(await pag.locator('.trn-fc').count(), 0); assert.ok(await pag.locator('.trn-ok .fala').isVisible()); assert.ok(await pag.locator('#tabs').isVisible()); await fim();
});

test('modo foco: volta ao treino inteiro num toque, sem perder nada, e a escolha fica', async () => {
  const {pag, vai, seca, fim} = await abre(); await vai('ajustes'); await seca('foco'); await pag.click('button[data-jt=foco]'); assert.equal(await pag.textContent('[data-sec=foco] .sec-v'), 'Ligado'); await vai('treino'); assert.equal(await pag.locator('.trn-fc').count(), 1);
  await pag.fill('.trn-fc [data-tr=c]', '40'); await pag.click('.trn-fc [data-a=tr-feita]'); await pag.click('.fc-mais > summary'); await pag.click('.fc-mais [data-a=tr-painel][data-v=trocar]'); assert.ok(await pag.locator('.fc-mais [data-a=tr-trocar]').isVisible(), 'o que estava aberto continua aberto');
  await pag.click('[data-a=tr-foco]'); assert.equal(await pag.locator('.trn-fc').count(), 0); assert.ok(await pag.locator('.exr').count() > 3); assert.equal(await pag.locator('.sr-i.ok').count(), 1); assert.ok(await pag.locator('#tabs').isVisible());
  await vai('dieta'); await vai('treino'); assert.equal(await pag.locator('.trn-fc').count(), 0, 'vale até o fim deste treino'); assert.equal(await pag.evaluate(() => JT.foco()), true, 'olhar o treino inteiro não muda a escolha'); await pag.click('.trn-lado [data-a=tr-foco]'); assert.equal(await pag.locator('.trn-fc').count(), 1);
  await vai('ajustes'); await pag.click('button[data-jt=foco]'); await pag.clock.runFor(1500); await pag.reload(); await pag.waitForSelector('#tabs:not([hidden])'); await vai('treino'); assert.equal(await pag.locator('.trn-fc').count(), 0); await fim();
});

test('modo foco no computador: o menu ao lado continua e nada vaza', async () => {
  const {pag, vai, fim} = await abre({w: 1440, h: 900}); await pag.evaluate(() => { JT.definir({treino_foco: true}); }); await vai('treino'); assert.equal(await pag.locator('.trn-fc').count(), 1); assert.ok(await pag.locator('#tabs').isVisible()); assert.ok(await vaza(pag) <= 0); await fim();
});

test('modo foco: tirar exercício tem desfazer, encurtar abre a pergunta, trocar de treino e pausar estão à mão', async () => {
  const {pag, vai, fim} = await abre(); await pag.evaluate(() => { JT.definir({treino_foco: true}); }); await vai('treino'); const quantos = async () => +(await pag.textContent('.fc-nav .nota')).match(/de (\d+)/)[1], n = await quantos();
  await pag.click('.fc-mais > summary'); await pag.click('.fc-mais .exr-mais > summary'); await pag.click('.fc-mais [data-a=tr-extra-rm]'); if (await quantos() === n) await pag.click('.fc-mais [data-a=tr-extra-rm]'); assert.equal(await quantos(), n - 1); await pag.click('.trn-fc [data-a=tr-desfaz]'); assert.equal(await quantos(), n);
  await pag.evaluate(() => { __app.E.ui.dcPainel = true; __app.render(true); }); await pag.click('[data-a=tr-dc-min][data-v="30"]'); assert.equal(await pag.locator('.trn-fc').count(), 1); assert.ok(await pag.evaluate(() => +document.querySelector('.fc-ct').textContent.match(/\/(\d+)/)[1]) < 20);
  if (!await pag.locator('.fc-mais[open]').count()) await pag.click('.fc-mais > summary'); await pag.click('.fc-mais [data-a=tr-escolha]'); assert.equal(await pag.locator('.trn-fc').count(), 0); await pag.click('[data-a=tr-escolha]'); assert.equal(await pag.locator('.trn-fc').count(), 1);
  if (await pag.locator('.trn-fc [data-tr=c]').count()) await pag.fill('.trn-fc [data-tr=c]', '40'); await pag.click('.trn-fc [data-a=tr-feita]'); if (!await pag.locator('.fc-mais[open]').count()) await pag.click('.fc-mais > summary'); await pag.click('.fc-mais [data-a=tr-pausa]'); assert.ok(await pag.locator('.trn-fc .trn-pausa').isVisible()); await fim();
});

test('modo foco no treino livre: dá para somar exercício sem sair dele', async () => {
  const {pag, vai, fim} = await abre(); await pag.evaluate(() => { JT.definir({treino_foco: true}); }); await vai('treino'); await pag.click('.fc-mais > summary'); await pag.click('.fc-mais [data-a=tr-escolha]'); await pag.click('[data-a=tr-livre]');
  const soma = async () => { await pag.locator('[data-a=tr-extra]').first().click(); await pag.locator('[data-x=pega]').first().click(); };
  await soma(); await pag.waitForSelector('.trn-fc'); assert.match(await pag.textContent('.fc-nav .nota'), /1 de 1/); assert.ok(await pag.locator('.trn-fc [data-a=tr-extra]').isVisible()); await soma(); await pag.waitForFunction(() => /2 de 2/.test((document.querySelector('.fc-nav .nota') || {}).textContent)); await fim();
});

test('estilos prontos: sem estilo marcado, o teclado ainda entra no grupo', async () => {
  const {pag, vai, seca, fim} = await abre(); await pag.evaluate(() => TEMA.definir({cor: 'azul'}, true)); await vai('ajustes'); await seca('aparencia');
  assert.equal(await pag.locator('[data-tema=estilo][aria-checked=true]').count(), 0); assert.equal(await pag.locator('[data-tema=estilo][tabindex="0"]').count(), 1); await fim();
});
