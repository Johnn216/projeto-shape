// Termo de uso da fase de testes: na entrada, no topo de Hoje até aceitar, e sempre em Ajustes.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa'), {monta} = require('./conta');

let nav; const abertos = [], FOTOS = process.env.FOTOS;
test.before(async () => { nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await Promise.all(abertos.map(s => s.fechar())); });

async function cena(uid, tema) {
  const nuvem = criar(), srv = await iniciar(nuvem.troca, {fechadas: true}), erros = []; abertos.push(srv);
  const ctx = await nav.newContext({viewport: {width: 360, height: 740}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}); ctx.setDefaultTimeout(10000);
  if (tema) await ctx.addInitScript(t => localStorage.setItem('ps2:tema', t), JSON.stringify(tema));
  await nuvem.liga(ctx, uid || 'ninguem'); if (!uid) await ctx.addInitScript(() => localStorage.removeItem('falso:uid')); await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => erros.push(e.message)); await p.goto(srv.url);
  return {p, foto: async n => { if (FOTOS) await p.screenshot({path: FOTOS + '/' + n + '.png'}); },
    cabe: async () => assert.equal(await p.evaluate(() => Math.max(document.documentElement.scrollWidth - document.documentElement.clientWidth, __app.main.scrollWidth - __app.main.clientWidth)), 0),
    fim: async () => { await ctx.close(); assert.deepEqual(erros, []); }};
}

test('entrada: diz que é fase de testes e abre o termo antes de criar a conta', async () => {
  const {p, foto, cabe, fim} = await cena(null); await p.waitForSelector('[data-form=login]');
  assert.match(await p.textContent('#tu-login'), /fase de testes.*os dados podem se perder/); assert.equal(await p.locator('.tu').count(), 0); await cabe(); await p.locator('#tu-login').scrollIntoViewIfNeeded(); await foto('entrada');
  await p.fill('#l-email', 'a@exemplo.com'); await p.click('#tu-login [data-tu=ler]'); const j = p.locator('#tu-janela'); assert.ok(await j.isVisible());
  assert.match(await j.textContent(), /não se responsabilizam por perda de dados, dentro do que a lei permite/); assert.equal(await j.locator('[data-tu=aceitar]').count(), 0); await foto('janela');
  await j.locator('[data-tu=fechar]').click(); assert.equal(await j.isVisible(), false); assert.equal(await p.inputValue('#l-email'), 'a@exemplo.com', 'ler o termo não apaga o que foi digitado'); await fim();
});

for (const modo of ['claro', 'escuro']) test('conta que já existe: o aviso fica em Hoje até aceitar e não volta; ' + modo, async () => {
  const {p, foto, cabe, fim} = await cena('ana', {modo}); await monta(p); const n = () => p.locator('.tu').count(); assert.equal(await n(), 1); await cabe(); await foto('hoje-' + modo);
  await p.click('#tabs a[href="#treino"]'); assert.equal(await n(), 0, 'o treino não perde espaço'); await p.click('#tabs a[href="#hoje"]'); assert.equal(await n(), 1);
  await p.click('.tu [data-tu=ler]'); await foto('janela-' + modo); await p.click('#tu-janela [data-tu=aceitar]'); assert.equal(await p.locator('#tu-janela').isVisible(), false); assert.equal(await n(), 0);
  await p.reload(); await p.waitForSelector('#tabs:not([hidden])'); assert.equal(await n(), 0, 'aceito continua aceito');
  await p.evaluate(() => { location.hash = 'ajustes'; }); await p.click('[data-sec=termo-uso] > summary'); assert.match(await p.textContent('#tu-cartao'), /desenvolvimento inicial.*Seus dados podem se perder.*É de graça/s); await cabe(); await p.locator('[data-sec=termo-uso]').scrollIntoViewIfNeeded(); await foto('ajustes-' + modo);
  // versão nova do texto: pergunta de novo, uma vez
  await p.evaluate(() => { localStorage.setItem('ps2:termo:' + N.uid, 'testes-0'); location.hash = 'hoje'; }); await p.reload(); await p.waitForSelector('.tu'); await p.click('.tu [data-tu=aceitar]'); assert.equal(await n(), 0); await fim();
});
