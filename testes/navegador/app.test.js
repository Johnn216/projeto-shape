// O app inteiro num navegador de verdade (Chromium), em tela de celular, sem tocar no banco:
// qualquer pedido para fora da máquina é barrado, então o teste nunca grava nada na conta de ninguém.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');

const ABAS = ['hoje', 'treino', 'corpo', 'dieta', 'evolucao', 'plano'];
let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

// local = true troca o config.js por um vazio: o app abre no modo demonstração, com os dados só no navegador.
async function abre(local, tela) {
  const ctx = await nav.newContext({viewport: tela || {width: 390, height: 844}, locale: 'pt-BR'}), pag = await ctx.newPage(), erros = [], fora = [];
  pag.on('pageerror', e => erros.push(e.message));
  pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1') return local && u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue();
    if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return r.fulfill({contentType: 'text/css', body: ''});
    fora.push(u.hostname); return r.abort();
  });
  await pag.goto(srv.url);
  return {ctx, pag, erros, fora};
}
const semTransbordo = pag => pag.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test('primeiro acesso: cadastro, todas as abas, registro de peso e dados guardados', async () => {
  const {ctx, pag, erros, fora} = await abre(true);
  await pag.waitForSelector('form[data-form="inicio"]');
  assert.equal(await pag.locator('#tabs').isHidden(), true, 'sem cadastro não há abas');
  await pag.fill('#i-peso', '82.5'); await pag.fill('#i-meta', '76'); await pag.fill('#i-altura', '178'); await pag.fill('#i-nasc', '1995-06-15');
  await pag.locator('form[data-form="inicio"] button').first().click();
  await pag.waitForSelector('#tabs:not([hidden])');

  for (const aba of ABAS) {
    await pag.click('#tabs a[href="#' + aba + '"]');
    await pag.waitForFunction(a => location.hash === '#' + a && document.querySelector('#app').textContent.trim().length > 40, aba);
    assert.ok(await semTransbordo(pag), 'a aba ' + aba + ' passa da largura da tela do celular');
  }

  await pag.click('#tabs a[href="#corpo"]');
  await pag.waitForSelector('form[data-form="cp-peso"] #cp-peso');
  await pag.fill('#cp-peso', '82.1');
  await pag.locator('form[data-form="cp-peso"] button[type=submit]').click();
  await pag.waitForFunction(() => /Peso de hoje salvo/.test(document.querySelector('#toast').textContent));

  await pag.waitForTimeout(1200);                              // o cache local grava com um pequeno atraso
  await pag.reload();
  await pag.waitForSelector('#tabs:not([hidden])');
  assert.equal(await pag.locator('form[data-form="inicio"]').count(), 0, 'depois de recarregar o cadastro não volta');
  assert.deepEqual(erros, [], 'erros no console');
  assert.deepEqual(fora, [], 'pedidos para fora no modo demonstração');
  await ctx.close();
});

test('sem login: a tela de entrada aparece e nada quebra com o banco fora do ar', async () => {
  const {ctx, pag, erros} = await abre(false);
  await pag.waitForSelector('form[data-form="login"]');
  assert.equal(await pag.locator('#l-email').isVisible(), true);
  assert.equal(await pag.locator('#tabs').isHidden(), true);
  assert.ok(await semTransbordo(pag));
  assert.deepEqual(erros.filter(e => !/Failed to load resource|ERR_FAILED/.test(e)), [], 'erros no console');
  await ctx.close();
});

test('tela grande (1920 x 1080): o app abre e as abas respondem', async () => {
  const {ctx, pag, erros} = await abre(true, {width: 1920, height: 1080});
  await pag.waitForSelector('form[data-form="inicio"]');
  await pag.fill('#i-peso', '70'); await pag.fill('#i-meta', '70'); await pag.fill('#i-altura', '170'); await pag.fill('#i-nasc', '1990-01-01');
  await pag.locator('form[data-form="inicio"] button').first().click();
  await pag.waitForSelector('#tabs:not([hidden])');
  for (const aba of ABAS) { await pag.click('#tabs a[href="#' + aba + '"]'); await pag.waitForFunction(a => location.hash === '#' + a, aba); assert.ok(await semTransbordo(pag), aba); }
  assert.deepEqual(erros, []);
  await ctx.close();
});
