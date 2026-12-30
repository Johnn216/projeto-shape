// Treino guiado num navegador de verdade, em tela de celular e no modo demonstração (nada vai para o banco).
// O relógio do navegador é falso: passos curtos são o app vivo; um pulo grande é a tela apagada.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {monta} = require('./conta');

const TERCA = '2026-12-29T10:00:00-03:00';
let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(opc) {
  opc = opc || {};
  const ctx = await nav.newContext({viewport: opc.tela || {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo'}), erros = [], fora = [];
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === '127.0.0.1') return u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); fora.push(u.hostname); return r.abort(); });
  // O navegador de teste não tem voz: esta anota o que seria dito.
  await ctx.addInitScript(vozes => { window.ditas = []; const s = {speaking: false, pending: false, getVoices: () => vozes, speak: u => window.ditas.push(u.text), cancel: () => {}, addEventListener: () => {}}; Object.defineProperty(window, 'speechSynthesis', {value: s, configurable: true}); window.SpeechSynthesisUtterance = function (t) { this.text = t; }; }, opc.semVoz ? [{lang: 'en-US', localService: true}] : [{lang: 'en-US', localService: true}, {lang: 'pt-BR', localService: true}]);
  const nova = async () => { const pag = await ctx.newPage(); pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); }); return pag; };
  const pag = await nova(); await pag.clock.install({time: new Date(TERCA)}); await pag.goto(srv.url); await monta(pag);
  if (opc.programa) await pag.evaluate(p => { window.PL.usaConteudo(window.PL.programa(p).conteudo); window.__app.E.virt = {}; }, opc.programa);
  await pag.click('#tabs a[href="#treino"]'); if (opc.treino != null) { if (!await pag.locator('[data-a="tr-sel"]').count()) await pag.click('[data-a="tr-escolha"]'); await pag.locator('[data-a="tr-sel"]').nth(opc.treino).click(); }
  return {ctx, pag, erros, fora, nova};
}
const feitas = pag => pag.evaluate(() => window.N.linhas('tb_serie').filter(window.T.feita).sort((a, b) => a.concluida_em < b.concluida_em ? -1 : 1).map(x => ({t: x.tempo_segundos, r: x.repeticoes, em: x.concluida_em})));
const fase = pag => pag.locator('.gu-fase').textContent();
// Passos de 4 segundos: menos que os 5 a partir dos quais o app entende que ficou parado.
const anda = async (pag, seg) => { for (let s = 0; s < seg; s += 4) await pag.clock.fastForward(Math.min(4, seg - s) * 1000); };
const semTransbordo = pag => pag.evaluate(() => { const el = document.querySelector('#guiado') || document.documentElement; return el.scrollWidth <= innerWidth + 1; });
const cabe = pag => pag.evaluate(() => { const el = document.querySelector('#guiado'); return el.scrollHeight <= el.clientHeight + 1; });

test('tiros: um toque em Começar conduz o treino e grava cada série sozinho', async () => {
  const {ctx, pag, erros, fora} = await abre({programa: 'correr10'});
  assert.match(await pag.locator('.gu-ent').textContent(), /Treino guiado/); await pag.click('.gu-ent');
  assert.match(await pag.locator('.gu-bl').textContent(), /Tiros de corrida6 × 2:00 min · descanso 1:30 min/); assert.equal(await pag.locator('#app').evaluate(el => el.inert), true, 'o resto do app fica parado atrás');
  await pag.click('[data-gu=comeca]'); assert.equal(await fase(pag), 'Prepare-se'); assert.match((await pag.evaluate(() => window.ditas)).join(), /Prepare-se\. Corrida leve/);
  await anda(pag, 12); assert.equal(await fase(pag), 'Agora'); assert.equal((await feitas(pag)).length, 0);
  await anda(pag, 600); assert.equal(await fase(pag), 'Descanso'); assert.deepEqual((await feitas(pag)).map(x => x.t), [600]);
  await anda(pag, 60); assert.equal(await fase(pag), 'Tiro 1 de 6'); await anda(pag, 6 * 120 + 5 * 90); await anda(pag, 4);
  assert.match(await pag.locator('#guiado h1').textContent(), /Feito/); const f = await feitas(pag); assert.deepEqual(f.map(x => x.t), [600, 120, 120, 120, 120, 120, 120]);
  assert.equal((Date.parse(f[2].em) - Date.parse(f[1].em)) / 1000, 210, 'a hora gravada é a do fim de cada tiro');
  const ditas = await pag.evaluate(() => window.ditas); for (const t of ['Tiro 1', 'Dez segundos', 'Descanso, 1 minuto e 30 segundos. ', 'Último. ', 'Treino guiado concluído. Bom trabalho.']) assert.ok(ditas.includes(t), 'faltou dizer: ' + t + ' em ' + ditas.join('|'));
  await pag.click('[data-gu=concluir]'); await pag.waitForSelector('.trn-fim'); await pag.click('.trn-fim [type=submit]'); await pag.waitForSelector('.trn-ok');
  assert.equal(await pag.evaluate(() => localStorage.getItem('ps2:guiado:local')), null); assert.deepEqual([erros, fora], [[], []]); await ctx.close();
});

test('circuito: repetições entram como previstas e dá para corrigir no descanso', async () => {
  const {ctx, pag, erros} = await abre({programa: 'circuito25', treino: 1}); await pag.click('.gu-ent'); assert.match(await pag.locator('#guiado').textContent(), /no descanso dá para corrigir/);
  await pag.click('[data-gu=comeca]'); await anda(pag, 11 + 30 + 16); assert.equal((await feitas(pag)).length, 1);
  await pag.click('[data-gu=pronto]'); assert.equal(await fase(pag), 'Próximo exercício'); const r = (await feitas(pag))[1].r; assert.ok(r > 0);
  await pag.click('[data-gu=aj][data-k="-1"]'); assert.equal((await feitas(pag))[1].r, r - 1); assert.match(await pag.locator('#gu-aj').textContent(), new RegExp('^' + (r - 1) + ' '));
  await pag.click('[data-gu=pausa]'); assert.equal(await fase(pag), 'Pausado'); await anda(pag, 60); assert.equal((await feitas(pag)).length, 2); await pag.click('[data-gu=continua]'); assert.equal(await fase(pag), 'Próximo exercício');
  await pag.click('[data-gu=sair]'); assert.match(await pag.locator('#guiado').textContent(), /2 séries já estão guardadas/); await pag.click('[data-gu=para]');
  assert.equal(await pag.locator('#guiado').count(), 0); assert.equal(await pag.locator('.trn-ct b').textContent(), '2'); assert.match(await pag.locator('.gu-ent').textContent(), /Continuar guiado/); assert.deepEqual(erros, []); await ctx.close();
});

test('tela apagada no meio: pergunta quantas séries foram feitas e grava só essas', async () => {
  const {ctx, pag, erros} = await abre({programa: 'correr10'}); await pag.click('.gu-ent'); await pag.click('[data-gu=comeca]'); await anda(pag, 700); assert.equal(await fase(pag), 'Tiro 1 de 6');
  await pag.clock.fastForward(400e3); await pag.waitForSelector('.gu-q'); assert.match(await pag.locator('#guiado').textContent(), /parado por 7 minutos.*passaram 2 séries/); assert.equal((await feitas(pag)).length, 1, 'nada entra sem a resposta');
  await pag.click('[data-gu=fez][data-k="1"]'); const f = await feitas(pag); assert.deepEqual(f.map(x => x.t), [600, 120]); assert.equal((Date.parse(f[1].em) - Date.parse(f[0].em)) / 1000, 180, 'na hora em que o tiro acabou, não na da resposta');
  assert.equal(await fase(pag), 'Prepare-se'); await anda(pag, 6); assert.equal(await fase(pag), 'Tiro 2 de 6'); assert.deepEqual(erros, []); await ctx.close();
});

test('app fechado no meio: volta sozinho, com tudo o que já acabou', async () => {
  const {ctx, pag, erros, nova} = await abre({programa: 'correr10'}); await pag.click('.gu-ent'); await pag.click('[data-gu=comeca]'); await anda(pag, 850); assert.equal((await feitas(pag)).length, 2);
  await pag.reload(); await pag.waitForSelector('.gu-num'); assert.equal(await fase(pag), 'Descanso'); assert.equal((await feitas(pag)).length, 2);
  // Fechado de vez: outra janela, minutos depois. O que estava só na memória do app (a última série) volta do guardado do treino guiado.
  const agora = await pag.evaluate(() => Date.now()); await pag.evaluate(() => { const k = Object.keys(localStorage).find(q => /ps2:/.test(q) && /tb_serie/.test(localStorage.getItem(q))); window.__k = k; }); await pag.close();
  const p2 = await nova(); await p2.clock.install({time: new Date(agora + 300e3)}); await p2.goto(srv.url); await p2.waitForSelector('.gu-q'); assert.equal((await feitas(p2)).length, 2);
  await p2.click('[data-gu=fez][data-k="0"]'); await p2.clock.runFor(6000); assert.equal(await fase(p2), 'Tiro 2 de 6'); assert.equal((await feitas(p2)).length, 2); assert.deepEqual(erros, []); await ctx.close();
});

test('série marcada um instante antes de o app morrer volta do guardado', async () => {
  const {ctx, pag, erros} = await abre({programa: 'correr10'}); await pag.click('.gu-ent'); await pag.click('[data-gu=comeca]'); await anda(pag, 616);
  await pag.evaluate(() => { const x = window.N.linhas('tb_serie').find(window.T.feita); window.N.grava('tb_serie', Object.assign({}, x, {concluida_em: null, tempo_segundos: null})); });      // o app fechou antes de gravar
  await pag.clock.runFor(1500); await pag.reload(); await pag.waitForSelector('.gu-num'); assert.deepEqual((await feitas(pag)).map(x => x.t), [600]); assert.deepEqual(erros, []); await ctx.close();
});

test('cronômetro de rounds: modelo pronto, vira treino livre no histórico; parar no começo não deixa lixo', async () => {
  const {ctx, pag, erros} = await abre(); await pag.click('[data-a="tr-escolha"]'); await pag.click('[data-gu=rounds]'); await pag.click('[data-gu=modo][data-k=muay]');
  assert.deepEqual(await pag.locator('.gu-st output').allTextContents(), ['5', '3:00', '2:00']); for (let k = 0; k < 3; k++) await pag.click('[data-gu=r-menos][data-k=n]'); await pag.selectOption('#gu-ex', 'saco-de-pancada'); assert.ok(await semTransbordo(pag));
  await pag.click('[data-gu=comeca]'); await anda(pag, 30); await pag.click('[data-gu=sair]'); await pag.click('[data-gu=para]'); assert.equal(await pag.evaluate(() => window.N.linhas('tb_sessao').length), 0, 'nada feito, nada guardado');
  if (!await pag.locator('[data-gu=rounds]').count()) await pag.click('[data-a="tr-escolha"]'); await pag.click('[data-gu=rounds]'); assert.deepEqual(await pag.locator('.gu-st output').allTextContents(), ['2', '3:00', '2:00'], 'lembra o último');
  await pag.click('[data-gu=comeca]'); await anda(pag, 11); assert.equal(await fase(pag), 'Round 1 de 2'); await anda(pag, 180 + 120 + 180); assert.match(await pag.locator('#guiado h1').textContent(), /Feito/); assert.match(await pag.locator('.gu-tot').textContent(), /2 séries guardadas.*6:00 de esforço/);
  await pag.click('[data-gu=concluir]'); await pag.click('.trn-fim [type=submit]'); await pag.waitForSelector('.trn-ok');
  assert.deepEqual(await pag.evaluate(() => window.N.linhas('tb_sessao').map(s => [s.treino_id, !!s.concluida_em, window.T.feitasDaSessao(s.sessao_id).map(x => x.tempo_segundos)])), [[null, true, [180, 180]]]); assert.deepEqual(erros, []); await ctx.close();
});

test('sem voz em português fica só o sino; musculação só mostra o botão na vez do exercício por tempo', async () => {
  const {ctx, pag, erros} = await abre({programa: 'emagrece4', treino: 0, semVoz: true}); assert.equal(await pag.locator('.gu-ent').count(), 0);
  await pag.evaluate(() => { const N = window.N, T = window.T, e = window.TR.materializa(window.N.U.hoje(), T.treinos()[0].treino_id); e.itens.slice(0, -1).forEach(it => it.series.forEach(x => N.grava('tb_serie', Object.assign({}, x, {carga_kg: 20, repeticoes: 10, concluida_em: N.U.agora()})))); window.__app.render(true); });
  assert.match(await pag.locator('.gu-ent').textContent(), /Continuar guiado/); await pag.click('.gu-ent'); assert.match(await pag.locator('#guiado').textContent(), /não tem voz em português/); await pag.click('[data-gu=comeca]'); assert.deepEqual(await pag.evaluate(() => window.ditas), []); assert.deepEqual(erros, []); await ctx.close();
});

test('cabe em celular pequeno, em pé e deitado, sem rolar durante o treino', async () => {
  for (const tela of [{width: 360, height: 640}, {width: 390, height: 844}, {width: 740, height: 360}]) {
    const {ctx, pag} = await abre({programa: 'circuito25', treino: 1, tela}); await pag.click('.gu-ent'); assert.ok(await semTransbordo(pag)); await pag.click('[data-gu=comeca]');
    for (const s of [0, 12, 30, 20, 30]) { await anda(pag, s); assert.ok(await semTransbordo(pag), JSON.stringify(tela) + await fase(pag)); assert.ok(await cabe(pag), 'rola em ' + JSON.stringify(tela) + ' ' + await fase(pag)); }
    await ctx.close(); }
});

// js/diacurto.js ("tenho 30 minutos") esconde séries do treino de hoje. Aqui o corte é de mentira: uma série por exercício.
test('treino encurtado: guia só o que ficou para hoje, e o que não coube continua no treino', async () => {
  const {ctx, pag, erros} = await abre({programa: 'circuito25', treino: 1});
  const n = await pag.evaluate(() => { window.DC = Object.assign({}, window.DC, {vale: e => e && Object.assign({}, e, {itens: e.itens.map(it => Object.assign({}, it, {series: it.series.slice(0, 1)}))})}); const e = Object.values(window.__app.E.virt)[0]; return {ex: e.itens.length, series: e.itens.reduce((s, it) => s + it.series.length, 0)}; }); assert.ok(n.series > n.ex);
  await pag.click('.gu-ent'); assert.match(await pag.locator('.gu-bl').textContent(), /1 × /); assert.doesNotMatch(await pag.locator('.gu-bl').textContent(), /[2-9] × /);
  await pag.click('[data-gu=comeca]'); assert.equal(await pag.evaluate(() => window.N.linhas('tb_serie').length), n.series, 'o treino inteiro vai para a conta, não o cortado');
  for (let i = 0; i < 90 && !await pag.locator('[data-gu=concluir]').count(); i++) await anda(pag, 16);
  assert.equal(await pag.locator('[data-gu=concluir]').count(), 1, 'o que ficou para hoje foi feito: oferece concluir'); assert.equal((await feitas(pag)).length, n.ex); assert.equal(await pag.evaluate(() => window.N.linhas('tb_serie').length), n.series); assert.deepEqual(erros, []); await ctx.close();
});
