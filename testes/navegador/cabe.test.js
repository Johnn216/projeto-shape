// Nada se corta em celular pequeno nem com letra maior: número nos campos, topo, resumos e nomes do desafio. Auditoria, rodada 15.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');

let srv, nav;
test.before(async () => { srv = await iniciar(null, {fechadas: true}); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(w, h) {
  const ctx = await nav.newContext({viewport: {width: w, height: h || 740}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = []; ctx.setDefaultTimeout(8000);
  pag.on('pageerror', e => erros.push(e.message));
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname !== '127.0.0.1' ? r.abort() : u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
  await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')}); await pag.goto(srv.url); await pag.waitForSelector(PRIMEIRO); await monta(pag, {peso_kg: 102.5, peso_meta_kg: 90});
  await pag.evaluate(async () => { const H = N.U.hoje(); N.grava('tb_medicao', {medicao_id: N.U.uuid(), indicador_id: 'peso_kg', data_medicao: H, valor: 102.5}); await document.fonts.ready; });
  const vai = async t => { await pag.evaluate(x => { location.hash = x; }, t); await pag.waitForFunction(x => document.querySelector('main').dataset.tela === x, t); };
  return {pag, vai, tamanho: t => pag.evaluate(x => { TEMA.definir({tamanho: x}, true); }, t), fim: async () => { assert.deepEqual(erros, []); await ctx.close(); }};
}
// O texto do campo é mais largo que o campo? Digita cada valor e mede.
const cortados = (pag, sel, valores) => pag.evaluate(async ([sel, valores]) => {
  const ruins = [], quadro = () => new Promise(r => requestAnimationFrame(r)), els = [...document.querySelectorAll(sel)].filter(e => e.getClientRects().length); if (!els.length) return ['sem campo ' + sel];
  const el = els[0], era = el.value, olha = v => { if (el.scrollWidth > el.clientWidth + 1) ruins.push(`${v}: texto ${el.scrollWidth}, campo ${el.clientWidth}`); if (parseFloat(getComputedStyle(el).fontSize) < 16) ruins.push(v + ': letra miúda'); };
  olha('como abriu, ' + era);
  for (const v of [...valores, era]) { el.value = v; el.dispatchEvent(new Event('input', {bubbles: true})); await quadro(); olha(v); }
  return ruins;
}, [sel, valores]);

for (const w of [320, 360, 390]) test(`número com casa decimal, milhar, libras e repetições cabe no campo a ${w} px, em toda letra e no modo foco`, async () => {
  const {pag, vai, tamanho, fim} = await abre(w), ruins = []; const olha = async (onde, sel, vs) => { for (const r of await cortados(pag, sel, vs)) ruins.push(`${onde}: ${r}`); };
  for (const t of ['normal', 'grande', 'maior']) {
    await tamanho(t); await vai('corpo'); await olha(t + ' corpo', '#cp-peso', ['102,5', '199,9', '88,8', '1.000']); await vai('hoje'); await pag.evaluate(() => document.querySelectorAll('main details').forEach(d => { d.open = true; })); await olha(t + ' hoje', '#h-peso_kg', ['102.5', '199.9', '1000.5']);
    for (const foco of [false, true]) for (const un of ['kg', 'lb']) {
      await vai('treino'); await pag.evaluate(([f, un]) => { JT.definir({treino_foco: f}); AJ.treino.definir({unidade: un}); __app.E.ui.trInteiro = null; __app.render(true); }, [foco, un]);
      assert.equal(await pag.locator('.trn-fc').count() > 0, foco); const onde = `${t} treino ${un}${foco ? ' foco' : ''}`; await olha(onde, '[data-tr=c]', ['102,5', '122,5', '1.000', '1000,5', '2204,5']); await olha(onde, '[data-tr=r]', ['12', '100', '1000']);
    }
  }
  assert.deepEqual(ruins, []); await fim();
});

test('valor corrigido pelo app e botões de mais e menos também cabem', async () => {
  const {pag, vai, tamanho, fim} = await abre(320); await tamanho('maior'); await vai('treino');
  const c = pag.locator('[data-tr=c]').first(), cabe = () => c.evaluate(e => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r(e.scrollWidth <= e.clientWidth + 1)))));
  await c.fill('99999,55'); await c.press('Tab'); assert.ok(await cabe(), await c.inputValue());
  await c.fill('99,5'); await c.press('Tab'); await c.locator('xpath=../following-sibling::button').click(); assert.ok(await cabe(), await c.inputValue()); await fim();
});

test('a 320 px, com Desafios ligado, a engrenagem fica na tela em todo estado da nuvem', async () => {
  const {pag, fim} = await abre(320); await pag.evaluate(() => { document.body.classList.add('desafia'); document.querySelectorAll('.topo .des').forEach(x => { x.hidden = false; }); });
  for (const t of ['Salvo', 'Salvando', 'Carregando', 'Offline', 'Entrar', '12 na fila']) {
    const r = await pag.evaluate(t => { const n = document.querySelector('#nuvem'); n.textContent = t; return document.querySelector('.topo .eng').getBoundingClientRect().right; }, t); assert.ok(r <= 320, `${t}: vai até ${r}`);
  }
  await fim();
});

test('com letra maior os resumos quebram linha em vez de perder o fim, e toda tela tem um título', async () => {
  const {pag, vai, tamanho, fim} = await abre(320); await tamanho('maior');
  for (const t of ['hoje', 'treino', 'corpo', 'dieta', 'evolucao', 'plano', 'ajustes']) {
    await vai(t); const r = await pag.evaluate(() => ({h1: document.querySelectorAll('main h1').length, corta: [...document.querySelectorAll('main .sec-v, main .exr-t small')].filter(e => e.getClientRects().length && e.scrollWidth > e.clientWidth + 1).map(e => e.textContent), vaza: document.querySelector('main').scrollWidth - document.querySelector('main').clientWidth}));
    assert.deepEqual(r, {h1: 1, corta: [], vaza: 0}, t);
  }
  await fim();
});

test('mover um bloco do Hoje pelas setas diz a posição nova', async () => {
  const {pag, fim} = await abre(390); await pag.click('[data-a=jt-arruma]'); await pag.focus('.jt-l[data-b=dia] .jt-h'); await pag.keyboard.press('ArrowDown');
  assert.match(await pag.textContent('#toast'), /: \d+º de \d+\./); await fim();
});

test('blocos de série: nenhum número passa do bloco, com 3 a 12 séries, carga longa e letra maior', async () => {
  const {pag, vai, tamanho, fim} = await abre(320), ruins = []; await vai('treino'); await pag.fill('.sr-p [data-tr=c]', '102,5'); await pag.click('[data-a=tr-feita]');
  for (let n = 4; n <= 12; n++) {
    if (n > 4) await pag.evaluate(() => document.querySelector('[data-a=tr-mais-serie]').click()); if (![4, 5, 7, 9, 12].includes(n)) continue;
    for (const t of ['normal', 'grande', 'maior']) { await tamanho(t); for (const [w, h] of [[320, 568], [344, 882], [360, 740], [390, 844], [412, 915]]) {
      await pag.setViewportSize({width: w, height: h});
      ruins.push(...await pag.evaluate(onde => { const out = []; document.querySelectorAll('.exr.aberto :is(.sr-i,.sr-v)').forEach(b => { const q = b.getBoundingClientRect(), ws = document.createTreeWalker(b, 4); while (ws.nextNode()) { const x = ws.currentNode; if (!x.data.trim()) continue; const g = document.createRange(); g.selectNodeContents(x); const r = g.getBoundingClientRect(); if (r.width && (r.left < q.left - .5 || r.right > q.right + .5)) out.push(`${onde}: ${x.data}`); const f = parseFloat(getComputedStyle(x.parentElement).fontSize); if (f < 12) out.push(`${onde}: ${x.data} com letra de ${f}`); } }); return [...new Set(out)]; }, `${n} séries, ${t}, ${w}`));
    } }
  }
  assert.deepEqual(ruins, []); await fim();
});
