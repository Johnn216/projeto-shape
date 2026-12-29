// Calculadora de carga e ajustes do treino, na tela de Ajustes. Roda no modo demonstração, sem sair da máquina.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {ler} = require('../apoio');
let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

// comTabela: o núcleo já conhece tb_preferencia_treino (contrato da frente Banco). Sem ela, a preferência espera no aparelho.
async function abre(o) {
  o = Object.assign({w: 390, h: 844, comTabela: true, escuro: false}, o);
  const ctx = await nav.newContext({viewport: {width: o.w, height: o.h}, locale: 'pt-BR', colorScheme: o.escuro ? 'dark' : 'light', hasTouch: o.w < 900}), pag = await ctx.newPage(), erros = []; pag.setDefaultTimeout(8000);
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.hostname !== '127.0.0.1') return r.abort();
    if (u.pathname === '/js/config.js') return r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'});
    if (u.pathname === '/js/nucleo.js') { let js = ler('js/nucleo.js').replace(/\s*tb_preferencia_treino: \['usuario_id'\],?/, ''); if (o.comTabela) js = js.replace("tb_perfil: ['usuario_id'],", "tb_perfil: ['usuario_id'], tb_preferencia_treino: ['usuario_id'],"); return r.fulfill({contentType: 'application/javascript', body: js}); }
    return r.continue();
  });
  if (o.antes) await pag.addInitScript(o.antes);
  await pag.goto(srv.url); await pag.waitForSelector('form[data-form="inicio"], #tabs:not([hidden])');
  if (await pag.locator('form[data-form="inicio"]').count()) {
    await pag.fill('#i-peso', '90'); await pag.fill('#i-meta', '82'); await pag.fill('#i-altura', '175'); await pag.fill('#i-nasc', '1995-03-15');
    await pag.locator('form[data-form="inicio"] button').first().click(); await pag.waitForSelector('#tabs:not([hidden])');
  }
  await vai(pag, 'ajustes'); return {ctx, pag, erros};
}
const vai = async (pag, aba) => { await pag.evaluate(t => { location.hash = t; }, aba); await pag.waitForFunction(t => document.querySelector('#app').dataset.tela === t, aba); };
const prefs = pag => pag.evaluate(() => window.AJ.treino.ler());
const saida = pag => pag.locator('#pt-saida').innerText().then(t => t.replace(/\s+/g, ' '));

test('calculadora: mostra as anilhas de cada lado e o aquecimento da carga digitada', async () => {
  const {ctx, pag, erros} = await abre();
  await pag.fill('#pt-carga', '142,5');
  assert.match(await saida(pag), /2 × 25 \+ 10 \+ 1,25 de cada lado/);
  assert.match(await saida(pag), /70 kg × 8/); assert.equal(await pag.locator('#pt-saida .pt-disco').count(), 4);
  await pag.selectOption('#pt-equip', 'halter'); await pag.fill('#pt-carga', '30');
  assert.equal(await pag.locator('#pt-saida .pt-disco').count(), 0, 'halter não tem anilha'); assert.match(await saida(pag), /16 kg × 8/);
  await pag.fill('#pt-carga', ''); assert.match(await saida(pag), /Digite uma carga/);
  assert.deepEqual(erros, []); await ctx.close();
});

test('calculadora: carga impossível diz a mais próxima, com as anilhas que a academia tem', async () => {
  const {ctx, pag} = await abre();
  for (const a of ['1.25', '15', '25']) await pag.click(`[data-pt=anilha][data-v="${a}"]`);
  assert.deepEqual((await prefs(pag)).anilhas_kg, [20, 10, 5, 2.5]);
  await pag.fill('#pt-carga', '103');
  assert.match(await saida(pag), /Não dá para montar 103 kg.*mais perto é 105 kg.*Abaixo: 100 kg/);
  await pag.fill('#pt-outra', '7,5'); await pag.click('[data-pt=outra]');
  assert.deepEqual((await prefs(pag)).anilhas_kg, [20, 10, 7.5, 5, 2.5]);
  assert.equal(await pag.getAttribute('[data-pt=anilha][data-v="7.5"]', 'aria-pressed'), 'true');
  await ctx.close();
});

test('a última anilha não sai: sem nenhuma, a calculadora não teria o que montar', async () => {
  const {ctx, pag} = await abre();
  for (const a of ['25', '20', '15', '10', '5', '2.5', '1.25']) await pag.click(`[data-pt=anilha][data-v="${a}"]`);
  assert.deepEqual((await prefs(pag)).anilhas_kg, [1.25]);
  assert.match(await pag.locator('#toast').textContent(), /pelo menos uma anilha/); await ctx.close();
});

test('aquecimento: mudar, somar e tirar séries vale na hora e continua depois de reabrir', async () => {
  const {ctx, pag, erros} = await abre();
  await pag.fill('#pt-aq-p-0', '40'); await pag.fill('#pt-aq-r-0', '10'); await pag.press('#pt-aq-r-0', 'Tab');
  await pag.click('[data-pt=aq-menos][data-i="2"]'); await pag.click('[data-pt=aq-mais]');
  const aq = (await prefs(pag)).aquecimento; assert.deepEqual([aq.length, aq[0]], [3, {pct: 40, reps: 10}]);
  assert.match(await saida(pag), /40 kg × 10/);
  await pag.fill('#pt-aq-p-0', '300'); await pag.press('#pt-aq-p-0', 'Tab');
  assert.equal((await prefs(pag)).aquecimento[0].pct, 40, 'fora da faixa não entra'); assert.equal(await pag.inputValue('#pt-aq-p-0'), '40');
  await pag.waitForTimeout(1000); await pag.reload(); await pag.waitForSelector('#pt-saida');
  assert.deepEqual((await prefs(pag)).aquecimento, aq); assert.deepEqual(erros, []); await ctx.close();
});

test('libras: tela inteira do cartão troca, a carga digitada é mantida e a volta não muda nada', async () => {
  const {ctx, pag} = await abre();
  const antes = await prefs(pag); await pag.fill('#pt-carga', '102,5');
  await pag.click('[data-pt=unidade][data-v=lb]');
  assert.equal(await pag.inputValue('#pt-barra_kg'), '45'); assert.equal(await pag.inputValue('#pt-carga'), '226');
  assert.match(await saida(pag), /mais perto é 225 lb/); assert.equal(await pag.locator('[data-pt=anilha][data-v="45"]').count(), 1);
  await pag.click('[data-pt=unidade][data-v=kg]');
  assert.equal(await pag.inputValue('#pt-carga'), '102,5'); assert.deepEqual(await prefs(pag), antes); await ctx.close();
});

test('barra: o peso vale para cada equipamento e zero serve para quem anota só as anilhas', async () => {
  const {ctx, pag} = await abre();
  await pag.fill('#pt-barra_kg', '0'); await pag.press('#pt-barra_kg', 'Tab'); await pag.fill('#pt-carga', '100');
  assert.match(await saida(pag), /2 × 25 de cada lado/);
  await pag.fill('#pt-barra_kg', '500'); await pag.press('#pt-barra_kg', 'Tab');
  assert.deepEqual([(await prefs(pag)).barra_kg, await pag.inputValue('#pt-barra_kg')], [0, '0']); await ctx.close();
});

test('ajustes seguem a conta: vão para a linha da pessoa, e o que chega de outro aparelho aparece aqui', async () => {
  const {ctx, pag, erros} = await abre();
  await pag.selectOption('#pt-descanso', '120'); await pag.selectOption('#pt-ultima', 'rotina'); await pag.click('#app [data-a=t-som]');
  const linha = await pag.evaluate(() => window.N.por('tb_preferencia_treino', window.N.uid));
  assert.deepEqual([linha.descanso_padrao_segundos, linha.ultima_vez, linha.som, linha.usuario_id], [120, 'rotina', false, 'local']);
  // como se o outro aparelho tivesse mudado: a linha nova chega e o núcleo avisa
  await pag.evaluate(() => { const N = window.N; N.grava('tb_preferencia_treino', {usuario_id: N.uid, som: true, tela_acesa: false}); window.AJ.treino.espelha(); });
  assert.deepEqual(await pag.evaluate(() => [window.__app.prefs.som, window.__app.prefs.telaAcesa, JSON.parse(localStorage.getItem('ps2:prefs')).som]), [true, false, true]);
  assert.deepEqual(erros, []); await ctx.close();
});

test('conta sem linha ainda: o som desligado neste aparelho é respeitado e sobe junto na primeira mudança', async () => {
  const {ctx, pag} = await abre({antes: () => { if (!localStorage.getItem('ps2:prefs')) localStorage.setItem('ps2:prefs', '{"som":false}'); }});
  assert.equal((await prefs(pag)).som, false); assert.equal(await pag.getAttribute('#app [data-a=t-som]', 'aria-checked'), 'false');
  await pag.selectOption('#pt-descanso', '60');
  assert.deepEqual(await pag.evaluate(() => { const l = window.N.por('tb_preferencia_treino', 'local'); return [l.som, l.descanso_padrao_segundos]; }), [false, 60]); await ctx.close();
});

test('abrir o app não cria linha na conta; mexer na tela acesa ou no sino do cronômetro cria', async () => {
  for (const [sel, campo] of [['[data-pwa=tela]', 'tela_acesa'], ['#app [data-a=t-som]', 'som']]) {
    const {ctx, pag} = await abre();
    assert.equal(await pag.evaluate(() => window.N.por('tb_preferencia_treino', 'local')), null, 'só de abrir');
    await pag.click(sel); assert.equal(await pag.evaluate(c => window.N.por('tb_preferencia_treino', 'local')[c], campo), false, campo);
    await pag.click(sel); assert.equal(await pag.evaluate(c => window.N.por('tb_preferencia_treino', 'local')[c], campo), true, campo + ' de volta'); await ctx.close();
  }
});

test('aparelho novo sem internet: mudar um ajuste não apaga os outros que estão na conta', async () => {
  const {ctx, pag} = await abre();
  const l = await pag.evaluate(() => { const N = window.N; Object.defineProperty(N, 'modo', {get: () => 'nuvem'}); N.estado.baixou = false; window.AJ.treino.definir({descanso_padrao_segundos: 180}); window.__app.prefs.som = false; window.__app.salvaPrefs(); return Object.keys(N.por('tb_preferencia_treino', N.uid)).sort(); });
  assert.deepEqual(l, ['descanso_padrao_segundos', 'som', 'usuario_id']); await ctx.close();
});

test('app antes do banco: sem a tabela, o ajuste fica guardado no aparelho', async () => {
  const {ctx, pag, erros} = await abre({comTabela: false});
  await pag.selectOption('#pt-descanso', '150'); await pag.reload(); await pag.waitForSelector('#pt-saida');
  assert.equal((await prefs(pag)).descanso_padrao_segundos, 150); assert.deepEqual(erros, []); await ctx.close();
});

test('o descanso padrão entra no exercício fora do plano', async () => {
  const {ctx, pag} = await abre();
  await pag.selectOption('#pt-descanso', '150'); await vai(pag, 'treino');
  if (await pag.locator('[data-a=tr-sel]').count()) await pag.locator('[data-a=tr-sel]').first().click();
  await pag.click('[data-a=tr-extra]'); await pag.locator('.ex-pg .ex-p').first().click();
  assert.match(await pag.locator('.exr.aberto .exr-t small').textContent(), /descanso 2:30/); await ctx.close();
});

test('mexer num ajuste mantém o foco e não vaza da tela, de 320 px a 1920 px, também com muitas anilhas', async () => {
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [1080, 800], [1920, 1080]]) {
    const {ctx, pag} = await abre({w, h});
    await pag.fill('#pt-carga', '473,75'); await pag.click('[data-pt=anilha][data-v="25"]');
    assert.equal(await pag.evaluate(() => document.activeElement.dataset.v), '25', w + 'px: o foco fica no botão tocado');
    const v = await pag.evaluate(() => { const m = document.querySelector('#app'), c = Array.from(document.querySelectorAll('[data-aj=treino] *,[data-aj=carga] *')).filter(e => { const r = e.getBoundingClientRect(), p = e.closest('.card').getBoundingClientRect(); return r.width && (r.right > p.right + 1 || r.left < p.left - 1); }); return [m.scrollWidth - m.clientWidth, c.map(e => e.className || e.tagName)]; });
    assert.deepEqual(v, [0, []], w + 'px'); await ctx.close();
  }
});
