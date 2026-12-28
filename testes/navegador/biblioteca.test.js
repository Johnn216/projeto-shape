// Biblioteca de exercícios num navegador de verdade, no modo demonstração (nada vai para o banco).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');

const SEGUNDA = '2026-12-28T10:00:00-03:00';
let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(opc) {
  opc = opc || {};
  const ctx = await nav.newContext({viewport: opc.tela || {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: opc.calmo ? 'reduce' : 'no-preference'}), pag = await ctx.newPage(), erros = [], fora = [];
  pag.on('pageerror', e => erros.push(e.message));
  pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1') return u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue();
    fora.push(u.hostname); return r.abort();
  });
  await pag.clock.install({time: new Date(SEGUNDA)});
  await pag.goto(srv.url);
  await pag.waitForSelector('form[data-form="inicio"]');
  await pag.fill('#i-peso', '82.5'); await pag.fill('#i-meta', '76'); await pag.fill('#i-altura', '178'); await pag.fill('#i-nasc', '1995-06-15');
  await pag.locator('form[data-form="inicio"] button').first().click();
  await pag.waitForSelector('#tabs:not([hidden])');
  return {ctx, pag, erros, fora};
}
const aba = async (pag, nome) => { await pag.click('#tabs a[href="#' + nome + '"]'); await pag.waitForFunction(a => location.hash === '#' + a, nome); };
const conta = (pag, nome) => pag.evaluate(n => window.N.linhas('tb_exercicio').filter(e => e.nome === n).length, nome);

test('editor: item da biblioteca entra no treino e só fica na conta se o plano for salvo', async () => {
  const {ctx, pag, erros, fora} = await abre(), nome = 'Agachamento com barra';
  const escolhe = async () => { await aba(pag, 'plano'); await pag.click('[data-a=ed-abrir]'); await pag.click('[data-a=ed-add] >> nth=2'); await pag.fill('#ed-busca', 'agachamento com barra'); await pag.click('[data-a=ed-pick]:has-text("' + nome + '")'); await pag.waitForSelector('.edx-t b:has-text("' + nome + '")'); };
  await escolhe();
  await pag.click('[data-a=ed-cancelar]');
  assert.equal(await conta(pag, nome), 0, 'cancelou: não fica na conta');
  await escolhe();
  await pag.click('[data-a=ed-salvar]');
  assert.equal(await conta(pag, nome), 1);
  assert.ok(await pag.evaluate(n => { const e = window.N.linhas('tb_exercicio').find(x => x.nome === n); return window.N.de('tb_treino_exercicio', 'exercicio_id', e.exercicio_id).length === 1; }, nome));
  assert.deepEqual(erros, []); assert.deepEqual(fora, []);
  await ctx.close();
});

test('treino: dá para fazer hoje um item da biblioteca que não está no plano', async () => {
  const {ctx, pag, erros} = await abre();
  await aba(pag, 'treino'); await pag.click('[data-a=tr-extra]');
  await pag.selectOption('#tr-extra-ex', {label: 'Supino reto com barra'});
  await pag.click('[data-a=tr-extra-add]');
  await pag.waitForSelector('.exr.aberto .exr-t b:has-text("Supino reto com barra")');
  assert.equal(await conta(pag, 'Supino reto com barra'), 1);
  assert.deepEqual(erros, []);
  await ctx.close();
});
