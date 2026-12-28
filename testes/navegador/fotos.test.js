// Fotos de evolução: redução e localização removida, comparação, uso sem conta, envio para o balde privado, outro aparelho, apagar e sair.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa');
const CSP = /Content-Security-Policy: (.+)/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'site', '_headers'), 'utf8'))[1];
const UID = '11111111-1111-4111-8111-111111111111', BALDE = 'fotos-evolucao:'; let nav, local; const abertos = [], servidores = [];
test.before(async () => { nav = await chromium.launch(); local = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null); });
test.afterEach(async () => { for (const c of abertos.splice(0)) await c.close(); for (const s of servidores.splice(0)) await s.fechar(); });
test.after(async () => { await nav.close(); await local.fechar(); });

// JPEG de câmera de mentira: deitado, com a marca de "girar 90°" e um texto no lugar da localização.
async function camera(pag, cor, w, h) {
  const b = Buffer.from(await pag.evaluate(([cor, w, h]) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.fillStyle = cor; x.fillRect(0, 0, w, h); return c.toDataURL('image/jpeg', 0.9).split(',')[1]; }, [cor, w || 2400, h || 1600]), 'base64');
  const seg = 'GPS-SECRETO-23.55', tiff = Buffer.concat([Buffer.from('4d4d002a00000008', 'hex'), Buffer.from('0002', 'hex'), Buffer.from('010e0002', 'hex'), Buffer.from([0, 0, 0, seg.length + 1, 0, 0, 0, 38]), Buffer.from('01120003000000010006000000000000', 'hex').subarray(0, 12), Buffer.from('00000000', 'hex'), Buffer.from(seg + '\0')]), corpo = Buffer.concat([Buffer.from('Exif\0\0'), tiff]), tam = Buffer.alloc(2); tam.writeUInt16BE(corpo.length + 2);
  return Buffer.concat([b.subarray(0, 2), Buffer.from('ffe1', 'hex'), tam, corpo, b.subarray(2)]);
}
async function aparelho(url, nuvem, o) {
  o = Object.assign({w: 390, h: 844}, o); const ctx = await nav.newContext({viewport: {width: o.w, height: o.h}, locale: 'pt-BR', hasTouch: !!o.toque, isMobile: !!o.toque}), pag = await ctx.newPage(), erros = []; abertos.push(ctx);
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error' && /Content Security/i.test(m.text())) erros.push(m.text()); });
  await ctx.route('**/*', async r => { const u = new URL(r.request().url()); if (u.hostname !== '127.0.0.1') return u.protocol === 'data:' ? r.continue() : r.abort(); if (u.pathname !== '/') return r.continue(); const p = await r.fetch(); return r.fulfill({response: p, headers: Object.assign(p.headers(), {'content-security-policy': nuvem ? CSP.replace("connect-src 'self'", "connect-src 'self' data:") : CSP})}); });
  if (nuvem) await nuvem.liga(ctx, UID);
  await pag.goto(url); return {ctx, pag, erros};
}
async function comeca(pag) { await pag.waitForSelector('form[data-form="inicio"]'); await pag.fill('#i-peso', '90'); await pag.fill('#i-meta', '80'); await pag.fill('#i-altura', '178'); await pag.fill('#i-nasc', '1995-06-15'); await pag.locator('form[data-form="inicio"] button').first().click(); await pag.waitForFunction(() => window.T.perfil()); }
const corpo = async pag => { await pag.evaluate(() => { location.hash = 'corpo'; window.__app.ir ? window.__app.ir('corpo') : 0; }); await pag.waitForSelector('#ft-cartao'); };
async function poe(pag, cor, dia, ang) {
  const buffer = await camera(pag, cor), [esc] = await Promise.all([pag.waitForEvent('filechooser'), pag.click('[data-ft=galeria]')]); await esc.setFiles({name: 'IMG_1.jpg', mimeType: 'image/jpeg', buffer});
  await pag.waitForSelector('#ft-form'); await pag.fill('#ft-dia', dia); if (ang) await pag.check('[name=ang][value=' + ang + ']'); await pag.click('#ft-form [type=submit]'); await pag.waitForFunction(() => !document.querySelector('#ft-janela').open);
}
const dias = (pag, n) => pag.evaluate(n => N.U.addDias(N.U.hoje(), n), n);
const guardadas = pag => pag.evaluate(() => new Promise(ok => { const r = indexedDB.open('ps2-fotos', 1); r.onsuccess = () => { const q = r.result.transaction('foto').objectStore('foto').getAll(); q.onsuccess = () => ok(q.result.map(f => ({id: f.foto_id, bytes: f.dados.byteLength, texto: new TextDecoder('latin1').decode(f.dados).includes('SECRETO'), enviada: f.enviada}))); }; }));
const espera = async (fn, oque) => { for (let i = 0; i < 100; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 50)); } assert.fail('não aconteceu: ' + oque); };

test('fotos: reduz, desvira, tira a localização, guarda e compara duas datas com o peso da época', async () => {
  const {pag, erros} = await aparelho(local.url); await comeca(pag); await corpo(pag); const antes = await dias(pag, -84), hoje = await dias(pag, 0);
  await pag.evaluate(a => N.grava('tb_medicao', {medicao_id: N.U.uuid(), indicador_id: 'peso_kg', data_medicao: a, valor: 94.2}), antes);
  await poe(pag, '#a03030', antes); await poe(pag, '#3030a0', hoje); await poe(pag, '#30a030', hoje, 'costas');
  const ls = await pag.evaluate(() => N.linhas('tb_foto_evolucao').map(f => [f.angulo_foto_id, f.largura, f.altura])); assert.deepEqual(ls.sort(), [['costas', 1080, 1620], ['frente', 1080, 1620], ['frente', 1080, 1620]]);      // 2400×1600 deitada vira 1080×1620 em pé
  const g = await guardadas(pag); assert.equal(g.length, 3); assert.ok(g.every(f => f.bytes > 1000 && f.bytes <= 1e6 && !f.texto), 'sem localização e até 1 MB');
  await pag.click('[data-ft=angulo][data-v=frente]'); assert.equal(await pag.locator('.ft-b').count(), 2); await pag.waitForFunction(() => Array.from(document.querySelectorAll('.ft-b img')).every(i => i.naturalWidth > 0));
  await pag.click('[data-ft=comparar]'); await pag.waitForFunction(() => Array.from(document.querySelectorAll('.ft-cmp img')).every(i => i.naturalWidth === 1080));
  assert.equal(await pag.textContent('#ft-dif'), '84 dias entre as duas: 94,2 kg e 90,0 kg (−4,2 kg).');
  await pag.click('[data-ft=modo][data-v=sobre]'); await pag.locator('[data-ft-desl]').fill('20'); assert.equal(await pag.evaluate(() => getComputedStyle(document.querySelector('.ft-cmp img+img')).clipPath), 'inset(0px 0px 0px 20%)');
  await pag.keyboard.press('Escape');
  await pag.click('.ft-b >> nth=0'); await pag.waitForFunction(() => { const i = document.querySelector('#ft-janela .ft-g'); return i && i.naturalWidth > 0; });
  await pag.click('[data-ft=apagar]'); assert.equal(await pag.evaluate(() => N.linhas('tb_foto_evolucao').length), 3, 'o primeiro toque só pergunta'); await pag.click('[data-ft=apagar]'); await pag.waitForFunction(() => N.linhas('tb_foto_evolucao').length === 2);
  assert.equal((await guardadas(pag)).length, 2); assert.deepEqual(erros, []);
});

test('fotos: arquivo que não é imagem avisa e não grava nada; a janela cabe em telas pequenas e grandes', async () => {
  for (const [w, h] of [[320, 568], [844, 390], [1920, 1080]]) {
    const {pag, erros} = await aparelho(local.url, null, {w, h}); await comeca(pag); await corpo(pag);
    if (w === 320) { const [esc] = await Promise.all([pag.waitForEvent('filechooser'), pag.click('[data-ft=galeria]')]); await esc.setFiles({name: 'x.heic', mimeType: 'image/heic', buffer: Buffer.from('nada')}); await pag.waitForFunction(() => /Não deu para abrir/.test(document.querySelector('#toast').textContent)); assert.equal(await pag.evaluate(() => N.linhas('tb_foto_evolucao').length), 0); }
    await poe(pag, '#a03030', await dias(pag, -30)); await poe(pag, '#3030a0', await dias(pag, 0)); await pag.click('[data-ft=comparar]'); await pag.waitForFunction(() => Array.from(document.querySelectorAll('.ft-cmp img')).every(i => i.naturalWidth > 0));
    const r = await pag.evaluate(() => { const x = document.querySelector('#ft-janela'), b = x.getBoundingClientRect(); return {dentro: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, lado: x.scrollWidth <= x.clientWidth, pagina: document.documentElement.scrollWidth <= innerWidth}; });
    assert.deepEqual(r, {dentro: true, lado: true, pagina: true}, w + '×' + h); assert.deepEqual(erros, []);
  }
});

test('fotos: no celular há botão de câmera, e a foto da câmera entra com a data de hoje', async () => {
  const {pag} = await aparelho(local.url, null, {toque: true}); await comeca(pag); await corpo(pag);
  const buffer = await camera(pag, '#a03030'), [esc] = await Promise.all([pag.waitForEvent('filechooser'), pag.tap('[data-ft=camera]')]); assert.equal(await esc.element().getAttribute('capture'), 'environment');
  await esc.setFiles({name: 'IMG.jpg', mimeType: 'image/jpeg', buffer}); await pag.waitForSelector('#ft-form'); assert.equal(await pag.inputValue('#ft-dia'), await dias(pag, 0));
});

test('fotos na conta: sobe para a pasta da pessoa, espera a conexão, aparece no outro aparelho, some dos dois ao apagar', async () => {
  const nuvem = criar(), srv = await iniciar(nuvem.troca); servidores.push(srv);
  const a = await aparelho(srv.url, nuvem); await comeca(a.pag); await corpo(a.pag);
  nuvem.cai(a.ctx); await poe(a.pag, '#a03030', await dias(a.pag, 0)); await a.pag.waitForTimeout(300); assert.equal(nuvem.arq.size, 0); assert.equal((await guardadas(a.pag))[0].enviada, null, 'sem conexão a foto espera no aparelho');
  nuvem.volta(a.ctx); await a.pag.evaluate(() => window.dispatchEvent(new Event('online'))); await espera(() => nuvem.arq.size === 1, 'a foto subir');
  const id = await a.pag.evaluate(() => N.linhas('tb_foto_evolucao')[0].foto_id), arq = nuvem.arq.get(BALDE + UID + '/' + id + '.jpg'); assert.ok(arq, 'caminho = pasta da pessoa'); assert.equal(arq.tipo, 'image/jpeg'); assert.ok(!arq.dados.includes('SECRETO'));
  await a.pag.evaluate(() => N.enviar()); await espera(() => (nuvem.tab.tb_foto_evolucao || []).length === 1, 'a linha subir');
  const b = await aparelho(srv.url, nuvem); await b.pag.waitForFunction(() => window.T.perfil()); await corpo(b.pag); await b.pag.waitForFunction(() => { const i = document.querySelector('.ft-b img'); return i && i.naturalWidth > 0; }); assert.equal((await guardadas(b.pag)).length, 1);
  await b.pag.click('.ft-b'); await b.pag.click('[data-ft=apagar]'); await b.pag.click('[data-ft=apagar]'); await espera(() => nuvem.arq.size === 0, 'o arquivo sair do balde'); await espera(() => nuvem.tab.tb_foto_evolucao.length === 0, 'a linha sair');
  assert.deepEqual(a.erros.concat(b.erros), []);
});

test('fotos na conta: sair tira do aparelho o que já subiu e mantém o que ainda não subiu', async () => {
  const nuvem = criar(), srv = await iniciar(nuvem.troca); servidores.push(srv); const a = await aparelho(srv.url, nuvem); await comeca(a.pag); await corpo(a.pag);
  await poe(a.pag, '#a03030', await dias(a.pag, -30)); await espera(async () => (await guardadas(a.pag)).some(f => f.enviada === UID), 'a primeira subir');
  nuvem.cai(a.ctx); await poe(a.pag, '#3030a0', await dias(a.pag, 0)); await a.pag.evaluate(() => N.sair()); await espera(async () => (await guardadas(a.pag)).length === 1, 'a enviada sair'); assert.equal((await guardadas(a.pag))[0].enviada, null);
  assert.equal(await a.pag.locator('#ft-cartao').count(), 0);
});

test('fotos: enquanto o banco não tem a tabela, o cartão não aparece e nada fica preso na fila', async () => {
  const nuvem = criar({faltam: ['tb_foto_evolucao', 'tb_angulo_foto']}), srv = await iniciar(nuvem.troca); servidores.push(srv); const a = await aparelho(srv.url, nuvem); await comeca(a.pag);
  await a.pag.evaluate(() => { location.hash = 'corpo'; }); await a.pag.waitForSelector('#cp-peso'); assert.equal(await a.pag.locator('#ft-cartao').count(), 0); assert.deepEqual(a.erros, []);
});
