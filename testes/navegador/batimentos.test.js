// Cinta cardíaca: leitura do pacote, treino gravado de 5 em 5 segundos, queda e volta, resumo, exclusão e aparelho sem Bluetooth.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
let nav, srv; const abertos = [];
test.before(async () => { nav = await chromium.launch(); srv = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null); });
test.afterEach(async () => { for (const c of abertos.splice(0)) await c.close(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

// Cinta de mentira: __cinta.bate(bpm) manda uma leitura, .cai() derruba, .some = true recusa a volta.
const cinta = () => {
  const car = new EventTarget(); car.startNotifications = async () => { __cinta.ouvindo = true; }; const ap = new EventTarget(); ap.name = 'Cinta H1';
  ap.gatt = {connected: false, connect: async () => { if (__cinta.some) throw new Error('fora de alcance'); ap.gatt.connected = true; __cinta.vezes++; return {getPrimaryService: async () => ({getCharacteristic: async () => car})}; }, disconnect: () => { ap.gatt.connected = false; ap.dispatchEvent(new Event('gattserverdisconnected')); }};
  window.__cinta = {vezes: 0, some: false, bate: (bpm, f) => { car.value = new DataView(new Uint8Array([f || 0, bpm]).buffer); car.dispatchEvent(new Event('characteristicvaluechanged')); }, cai: () => ap.gatt.disconnect()};
  Object.defineProperty(navigator, 'bluetooth', {configurable: true, value: {requestDevice: async o => { __cinta.pedido = JSON.stringify(o); if (__cinta.recusa) { const e = new Error('User cancelled the requestDevice() chooser.'); e.name = 'NotFoundError'; throw e; } return ap; }}});
};
async function abre(o) {
  o = Object.assign({com: true, w: 390, h: 844}, o); const ctx = await nav.newContext({viewport: {width: o.w, height: o.h}, locale: 'pt-BR'}), pag = await ctx.newPage(), erros = []; abertos.push(ctx); pag.on('pageerror', e => erros.push(e.message));
  await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  await pag.clock.install({time: new Date('2026-12-28T10:00:00')});
  if (o.com) await ctx.addInitScript(cinta); else await ctx.addInitScript(() => Object.defineProperty(navigator, 'bluetooth', {configurable: true, value: undefined}));
  await pag.goto(srv.url); await pag.waitForSelector('form[data-form="inicio"]'); await pag.fill('#i-peso', '82'); await pag.fill('#i-meta', '76'); await pag.fill('#i-altura', '178'); await pag.fill('#i-nasc', '1995-06-15'); await pag.locator('form[data-form="inicio"] button').first().click(); await pag.waitForFunction(() => window.T.perfil());
  await pag.evaluate(() => { __app.E.ui.treinoSel = T.treinos()[0].treino_id; location.hash = 'treino'; }); await pag.waitForSelector('.trn-barra'); return {pag, erros};
}
const comecaTreino = pag => pag.evaluate(() => { const t = T.treinos()[0].treino_id, d = N.U.hoje(), m = __app.materializa(d, t), x = m.itens[0].series[0]; N.grava('tb_sessao', Object.assign({}, m.sessao, {iniciada_em: new Date().toISOString()})); N.grava('tb_serie', Object.assign({}, x, {carga_kg: 20, repeticoes: 10, concluida_em: new Date().toISOString()})); __app.render(true); return m.sessao.sessao_id; });
const bate = async (pag, ...bs) => { for (const b of bs) { await pag.evaluate(b => __cinta.bate(b), b); await pag.clock.runFor(1000); } };

test('cinta: lê batimento em 1 e 2 bytes e descarta leitura sem contato ou impossível', async () => {
  const {pag} = await abre(); const r = await pag.evaluate(() => [[0, 72], [1, 44, 1], [1, 150, 0], [4, 80], [6, 80], [0, 0], [0, 250], [0], [1, 90]].map(b => BT.le(new DataView(new Uint8Array(b).buffer))));
  assert.deepEqual(r, [72, 0, 150, 0, 80, 0, 0, null, null]);
});

test('cinta: grava no treino de 5 em 5 segundos, volta sozinha quando cai e mostra a curva no resumo', async () => {
  const {pag, erros} = await abre(); await pag.click('[data-bt=conecta]'); await pag.waitForFunction(() => BT._est.fase === 'ligada'); assert.match(await pag.evaluate(() => __cinta.pedido), /heart_rate/);
  await bate(pag, 90, 90); assert.equal(await pag.textContent('.bt-n'), '90'); assert.equal(await pag.evaluate(() => N.linhas('tb_batimento_sessao').length), 0, 'antes da primeira série não grava');
  const sid = await comecaTreino(pag); await bate(pag, 100, 100, 100, 100, 100, 140, 140, 140, 140, 140);
  await pag.evaluate(() => __cinta.cai()); assert.match(await pag.textContent('#bt-vivo'), /Reconectando/); await pag.clock.runFor(1500); await pag.waitForFunction(() => BT._est.fase === 'ligada' && __cinta.vezes === 2);
  await pag.clock.runFor(18500); await bate(pag, 160, 160, 160, 160, 160);
  await pag.evaluate(sid => { N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', sid), {concluida_em: new Date().toISOString()})); __app.render(true); }, sid);
  const r = await pag.evaluate(sid => N.por('tb_batimento_sessao', sid), sid); assert.equal(r.intervalo_segundos, 5); assert.equal(r.bpm_maximo, 160); assert.deepEqual(r.amostras.slice(0, 6), [100, 140, 0, 0, 0, 0]); assert.equal(r.amostras[6], 160); assert.equal(r.bpm_medio, Math.round([100, 140, ...r.amostras.slice(6)].filter(x => x).reduce((a, b, _, l) => a + b / l.length, 0)));
  assert.match(await pag.textContent('.bt-r'), /máximo 160 bpm/); assert.equal((await pag.getAttribute('.bt-r .l1', 'd')).split('M').length - 1, 2, 'o trecho sem sinal fica em branco');
  await pag.evaluate(sid => { N.apaga('tb_sessao', N.por('tb_sessao', sid)); }, sid); assert.equal(await pag.evaluate(() => N.linhas('tb_batimento_sessao').length), 0, 'treino excluído leva os batimentos');
  assert.deepEqual(erros, []);
});

test('cinta: desiste depois de várias tentativas e oferece reconectar; fechar a lista não reclama', async () => {
  const {pag, erros} = await abre({w: 320, h: 568}); await pag.evaluate(() => { __cinta.recusa = true; }); await pag.click('[data-bt=conecta]'); await pag.clock.runFor(500); assert.equal(await pag.evaluate(() => BT._est.fase), 'solta'); assert.ok(!/Bluetooth/.test(await pag.textContent('#toast')));
  await pag.evaluate(() => { __cinta.recusa = false; }); await pag.click('[data-bt=conecta]'); await pag.waitForFunction(() => BT._est.fase === 'ligada'); await pag.evaluate(() => { __cinta.some = true; __cinta.cai(); });
  for (let i = 0; i < 9; i++) await pag.clock.runFor(10000); assert.equal(await pag.evaluate(() => BT._est.fase), 'caiu'); assert.equal(await pag.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await pag.evaluate(() => { __cinta.some = false; }); await pag.click('[data-bt=conecta]'); await pag.waitForFunction(() => BT._est.fase === 'ligada'); await pag.click('[data-bt=solta]'); assert.equal(await pag.evaluate(() => BT._est.fase), 'solta'); assert.deepEqual(erros, []);
});

test('cinta: sem Web Bluetooth (iPhone) o botão não existe e o treino funciona igual', async () => {
  const {pag, erros} = await abre({com: false}); await comecaTreino(pag); assert.equal(await pag.locator('#bt-vivo').count(), 0); assert.ok(await pag.locator('.exr').count() > 0); assert.deepEqual(erros, []);
});
