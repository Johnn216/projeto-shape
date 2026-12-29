// Cinta cardíaca: leitura do pacote, treino gravado de 5 em 5 segundos, queda e volta, resumo, exclusão e aparelho sem Bluetooth.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa');
let nav, srv; const abertos = [];
test.before(async () => { nav = await chromium.launch(); srv = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null); });
test.afterEach(async () => { for (const c of abertos.splice(0)) await c.close(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

// Cinta de mentira: __cinta.bate(bpm) manda uma leitura, .cai() derruba, .some = true recusa a volta.
const cinta = () => {
  const car = new EventTarget(); car.startNotifications = async () => { __cinta.ouvindo = true; }; const ap = new EventTarget(); ap.name = 'Cinta H1';
  ap.gatt = {connected: false, connect: async () => { if (__cinta.some) throw new Error('fora de alcance'); if (__cinta.lenta) await new Promise(ok => { __cinta.responde = ok; }); ap.gatt.connected = true; __cinta.vezes++; return {getPrimaryService: async () => ({getCharacteristic: async () => car})}; }, disconnect: () => { ap.gatt.connected = false; ap.dispatchEvent(new Event('gattserverdisconnected')); }};
  window.__cinta = {vezes: 0, some: false, get radio() { return ap.gatt.connected; }, bate: (bpm, f) => { car.value = new DataView(new Uint8Array([f || 0, bpm]).buffer); car.dispatchEvent(new Event('characteristicvaluechanged')); }, cai: () => ap.gatt.disconnect()};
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

test('cinta: cancelar enquanto ela conecta cancela de verdade, e dá para conectar de novo em seguida', async () => {
  const {pag, erros} = await abre(); await comecaTreino(pag); await pag.evaluate(() => { __cinta.lenta = true; }); const ve = () => pag.evaluate(() => [BT._est.fase, __cinta.radio, N.linhas('tb_batimento_sessao').length]);
  await pag.click('[data-bt=conecta]'); await pag.waitForFunction(() => __cinta.responde); assert.match(await pag.textContent('#bt-vivo'), /Conectando/); await pag.click('[data-bt=solta]');
  await pag.evaluate(() => __cinta.responde()); await pag.clock.runFor(500); await bate(pag, 120, 120); assert.deepEqual(await ve(), ['solta', false, 0]); assert.ok(!/conectada|Não deu/.test(await pag.textContent('#toast')), 'quem cancelou não recebe aviso');
  // cancela e toca de novo antes de a primeira tentativa responder: vale só a segunda
  await pag.evaluate(() => { __cinta.responde = null; }); await pag.click('[data-bt=conecta]'); await pag.waitForFunction(() => __cinta.responde); await pag.evaluate(() => { __cinta.velha = __cinta.responde; __cinta.responde = null; }); await pag.click('[data-bt=solta]'); await pag.click('[data-bt=conecta]'); await pag.waitForFunction(() => __cinta.responde);
  await pag.evaluate(() => __cinta.velha()); await pag.clock.runFor(200); assert.equal(await pag.evaluate(() => BT._est.fase), 'ligando'); await pag.evaluate(() => __cinta.responde()); await pag.waitForFunction(() => BT._est.fase === 'ligada'); await bate(pag, 110, 110); assert.deepEqual(await ve(), ['ligada', true, 1]);
  // cancelar a volta automática também vale
  await pag.evaluate(() => { __cinta.responde = null; __cinta.cai(); }); await pag.clock.runFor(1500); await pag.waitForFunction(() => __cinta.responde); assert.match(await pag.textContent('#bt-vivo'), /Reconectando/); await pag.click('[data-bt=solta]'); await pag.evaluate(() => __cinta.responde()); await pag.clock.runFor(60000);
  assert.deepEqual((await ve()).slice(0, 2), ['solta', false]); assert.deepEqual(erros, []);
});

// Conta aberta na nuvem de mentira, com um treino começado.
async function naConta(faz) {
  const nuvem = criar(), s = await iniciar(nuvem.troca); nuvem.tab.tb_perfil = ['conta-1', 'conta-2'].map(u => ({usuario_id: u, nome_exibicao: null, altura_cm: 178, data_nascimento: '1995-06-15', sexo_biologico_id: null, criado_em: '2026-12-01T00:00:00Z', atualizado_em: '2026-12-01T00:00:00Z'}));
  const ctx = await nav.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = []; ctx.setDefaultTimeout(9000); pag.on('pageerror', e => erros.push(e.message));
  try {
    await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort()); await nuvem.liga(ctx, 'conta-1'); await ctx.addInitScript(cinta); await pag.clock.install({time: new Date('2026-12-28T10:00:00')});
    await pag.goto(s.url); await pag.waitForFunction(() => window.N && N.estado.baixou);
    const sid = await pag.evaluate(() => { const U = N.U, t = U.agora(), sid = U.uuid(), se = U.uuid(), ex = U.uuid();
      N.grava('tb_exercicio', {exercicio_id: ex, nome: 'Remada', tipo_equipamento_id: 'halter', eh_composto: true, dica_execucao: null, anotacao: null, ativo: true});
      N.grava('tb_sessao', {sessao_id: sid, treino_id: null, data_sessao: U.hoje(), iniciada_em: t, concluida_em: null}); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: ex, ordem: 1});
      N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'normal', carga_kg: 20, repeticoes: 10, concluida_em: t}); location.hash = 'treino'; return sid; });
    await pag.waitForSelector('[data-bt=conecta]'); await faz({nuvem, s, ctx, pag, sid}); assert.deepEqual(erros, []);
  } finally { await ctx.close(); await s.fechar(); }
}
const ligaEBate = async (pag, sid) => { await pag.click('[data-bt=conecta]'); await pag.waitForFunction(() => BT._est.fase === 'ligada'); await bate(pag, 100, 100, 100, 100, 100, 140, 140, 140, 140, 140); assert.equal(await pag.evaluate(sid => N.por('tb_batimento_sessao', sid).amostras.length, sid), 1, 'até aqui só o primeiro trecho foi gravado'); };
const entra = async (pag, conta) => { await pag.waitForSelector('#l-email'); await pag.fill('#l-email', conta + '@exemplo.com'); await pag.fill('#l-senha', 'senha123'); await pag.click('[data-form=login] button[type=submit]'); await pag.waitForFunction(u => N.uid === u && N.estado.baixou, conta); await pag.clock.runFor(3000); };

test('cinta: sair da conta com ela ligada guarda os batimentos do último minuto', () => naConta(async ({pag, sid}) => {
  await ligaEBate(pag, sid); await pag.evaluate(() => { N.sair(); }); await pag.clock.runFor(6000); await pag.waitForFunction(() => !N.uid); assert.equal(await pag.evaluate(() => BT._est.fase), 'solta');
  await pag.evaluate(() => localStorage.setItem('falso:uid', 'conta-1')); await pag.reload(); await pag.waitForFunction(sid => window.N && N.uid && N.por('tb_batimento_sessao', sid), sid); assert.deepEqual(await pag.evaluate(sid => N.por('tb_batimento_sessao', sid).amostras, sid), [100, 140]);
}));

test('cinta: sair pela outra aba guarda o último minuto, que só volta para a mesma conta', () => naConta(async ({nuvem, s, ctx, pag, sid}) => {
  await ligaEBate(pag, sid); const p2 = await ctx.newPage(); await p2.goto(s.url + '/manifest.webmanifest');
  await p2.evaluate(() => { localStorage.setItem('sb-falso-auth-token', '{}'); localStorage.removeItem('sb-falso-auth-token'); }); await pag.waitForFunction(() => !N.uid); assert.equal(await pag.evaluate(() => BT._est.fase), 'solta');
  await entra(pag, 'conta-2'); assert.equal(await pag.evaluate(() => N.linhas('tb_batimento_sessao').length), 0); await p2.evaluate(() => { localStorage.setItem('sb-falso-auth-token', '{}'); localStorage.removeItem('sb-falso-auth-token'); }); await pag.waitForFunction(() => !N.uid);
  await entra(pag, 'conta-1'); assert.deepEqual(await pag.evaluate(sid => N.por('tb_batimento_sessao', sid).amostras, sid), [100, 140]); assert.equal(await pag.evaluate(() => localStorage.getItem('ps2:bt:conta-1')), null);
  await pag.clock.runFor(5000); const la = nuvem.tab.tb_batimento_sessao; assert.deepEqual(la.map(r => [r.usuario_id, r.amostras, r.bpm_maximo]), [['conta-1', [100, 140], 140]]);
}));

test('cinta: sair enquanto ela conecta não liga a cinta na conta seguinte', () => naConta(async ({pag}) => {
  await pag.evaluate(() => { __cinta.lenta = true; }); await pag.click('[data-bt=conecta]'); await pag.waitForFunction(() => __cinta.responde); await pag.evaluate(() => { N.sair(); }); await pag.clock.runFor(6000); await pag.waitForFunction(() => !N.uid);
  await entra(pag, 'conta-2'); await pag.evaluate(() => __cinta.responde()); await pag.clock.runFor(500); await bate(pag, 120, 120); assert.deepEqual(await pag.evaluate(() => [BT._est.fase, __cinta.radio, N.linhas('tb_batimento_sessao').length]), ['solta', false, 0]);
}));
