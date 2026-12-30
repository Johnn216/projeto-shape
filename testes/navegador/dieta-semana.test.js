// Dieta da semana no navegador: lista de compras, cozinhar para vários dias, "igual a ontem" e o ajuste num toque.
// SHAPE_TELAS=pasta guarda as telas do celular.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');

let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

// Conta pronta no modo demonstração, direto pelo núcleo: não depende das telas de entrada.
async function abre(tela) {
  const ctx = await nav.newContext({viewport: tela || {width: 390, height: 844}, deviceScaleFactor: 2, locale: 'pt-BR', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = [];
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname !== '127.0.0.1' ? r.abort() : u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
  await pag.goto(srv.url); await pag.waitForFunction(() => window.__app && N.logado && N.estado);
  await pag.evaluate(() => { const d = {nome: 'Teste', peso_kg: 90, peso_meta_kg: 80, altura_cm: 178, data_nascimento: '1995-06-15', sexo_biologico_id: 'masculino'}, pz = T.pontoZero(d); N.semear(Object.assign({}, d, {fase: pz.fase, metas: pz.metas, plano: SEMENTE.PLANO_GERAL, regioes: []})); __app.E.ui = {}; __app.render(true); });
  await pag.waitForSelector('#tabs:not([hidden])'); await pag.click('#tabs a[href="#dieta"]');
  await pag.click('[data-a="dt-var"][data-v="0"]'); await pag.locator('form[data-form="dt-montar"] button[type=submit]').click(); await pag.waitForSelector('.dt-ref');
  return {ctx, pag, erros};
}
const foto = async (pag, nome) => { if (process.env.SHAPE_TELAS) { await pag.evaluate(() => document.querySelector('#toast').classList.remove('on')); await pag.waitForTimeout(400); await pag.screenshot({path: path.join(process.env.SHAPE_TELAS, nome + '.png')}); } };
const cabe = async (pag, onde) => assert.ok(await pag.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1 && Array.from(document.querySelectorAll('.lc button, .dt-aj button, .dt-igual, .lc-ata .btn, .lc a.btn')).every(b => { const r = b.getBoundingClientRect(); return !r.width || (r.right <= innerWidth + 1 && r.height >= 43); })), onde + ': passa da tela ou botão pequeno');

test('lista de compras: dias, marcar, enviar só o que falta e lembrar neste aparelho', async () => {
  const {ctx, pag, erros} = await abre(); await foto(pag, '1-dieta');
  await cabe(pag, 'dieta'); await pag.click('[data-a="dt-lc-abre"][data-modo="lista"]'); await pag.waitForSelector('.lc-i'); await cabe(pag, 'lista'); await foto(pag, '2-lista');
  const itens = await pag.locator('.lc-i').count(), nome = await pag.locator('.lc-i b').first().innerText(); assert.ok(itens >= 8);
  const zap = () => pag.locator('.lc a[href^="https://wa.me/"]').getAttribute('href').then(h => decodeURIComponent(h.split('text=')[1]));
  assert.match(await zap(), /^Lista de compras para 7 dias/); assert.ok((await zap()).includes(nome));
  await pag.locator('.lc-i').first().click(); assert.equal(await pag.locator('.lc-i').first().getAttribute('aria-checked'), 'true'); assert.ok(!(await zap()).includes('- ' + nome + ':'), 'o marcado não vai na mensagem');
  await foto(pag, '3-lista-marcada');
  await pag.click('[data-a="dt-lc-dias"][data-n="2"]'); assert.match(await zap(), /para 2 dias/); assert.equal(await pag.locator('.lc-i[aria-checked="true"]').count(), 1, 'o que basta para 7 basta para 2');
  await pag.reload(); await pag.waitForFunction(() => window.__app && T.perfil()); await pag.evaluate(() => { __app.E.tab = 'dieta'; __app.render(true); }); await pag.click('[data-a="dt-lc-abre"][data-modo="lista"]');
  assert.equal(await pag.getAttribute('[data-a="dt-lc-dias"][data-n="2"]', 'aria-pressed'), 'true'); assert.equal(await pag.locator('.lc-i[aria-checked="true"]').count(), 1);
  await pag.locator('.lc-i[aria-checked="true"]').click(); await pag.locator('.lc-i').first().click(); await pag.click('[data-a="dt-lc-dias"][data-n="7"]'); assert.equal(await pag.locator('.lc-i[aria-checked="true"]').count(), 0, 'comprado para 2 dias não basta para 7');
  await pag.click('[data-a="dt-lc-abre"][data-modo="panela"]'); await pag.waitForSelector('.lc-p'); await pag.click('[data-a="dt-lc-potes"][data-n="5"]'); await cabe(pag, 'cozinhar'); assert.match(await pag.locator('.lc').innerText(), /Congele o resto/); await foto(pag, '4-cozinhar');
  await pag.click('[data-a="dt-lc-volta"]'); await pag.waitForSelector('.dt-ref'); assert.deepEqual(erros, []); await ctx.close();
});

test('igual a ontem: repete a refeição e o dia, e desfaz', async () => {
  const {ctx, pag, erros} = await abre();
  await pag.evaluate(() => { const D = DIETA, o = N.U.addDias(N.U.hoje(), -1), poe = (t, id, mid, q) => N.grava('tb_refeicao', Object.assign({refeicao_id: N.U.uuid(), data_refeicao: o, tipo_refeicao_id: t, registrada_em: o + 'T12:00:00Z'}, D.linha(D.alimento(id), mid, q)));
    poe('cafe', 'tapioca', 'colher_sopa', 5); poe('cafe', 'ovo_frito', 'unidade', 2); poe('almoco', 'pizza', 'fatia', 2); __app.render(true); });
  const deHoje = () => pag.evaluate(() => T.refeicoes(N.U.hoje()).map(r => r.alimento_id).sort());
  await cabe(pag, 'igual'); await pag.locator('[data-a="dt-igual"][data-tipo="cafe"]').evaluate(b => b.scrollIntoView({block: 'center'})); await foto(pag, '5-igual-a-ontem');
  await pag.click('[data-a="dt-igual"][data-tipo="cafe"]'); assert.deepEqual(await deHoje(), ['ovo_frito', 'tapioca']); assert.equal(await pag.locator('.dt-ref.feito').count(), 1); assert.equal(await pag.locator('[data-a="dt-igual"][data-tipo="cafe"]').count(), 0);
  await pag.click('[data-a="dt-desfazer"][data-tipo="cafe"]'); await pag.click('[data-a="dt-desfazer"][data-tipo="cafe"]'); assert.deepEqual(await deHoje(), []);
  await pag.click('[data-a="dt-dia-igual"]'); assert.deepEqual(await deHoje(), ['ovo_frito', 'pizza', 'tapioca']); await pag.click('[data-a="dt-dia-volta"]'); assert.deepEqual(await deHoje(), []);
  assert.equal(await pag.evaluate(() => T.refeicoes(N.U.addDias(N.U.hoje(), -1)).length), 3, 'ontem continua igual'); assert.deepEqual(erros, []); await ctx.close();
});

// Cinco semanas de dieta com o peso parado: o treinador pede menos calorias.
const parado = pag => pag.evaluate(() => { const U = N.U, h = U.hoje(), ini = U.addDias(h, -35), k = T.meta('kcal', h); N.linhas('tb_fase').slice().forEach(f => N.grava('tb_fase', Object.assign({}, f, {data_inicio: ini}))); N.linhas('tb_meta').slice().forEach(m => N.grava('tb_meta', Object.assign({}, m, {vigente_desde: ini}))); N.linhas('tb_medicao').slice().forEach(m => N.apaga('tb_medicao', m));
  for (let i = 35; i >= 1; i--) { const d = U.addDias(h, -i); N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: 90, registrada_em: d + 'T09:00:00Z'}); N.grava('tb_refeicao', {refeicao_id: U.uuid(), data_refeicao: d, tipo_refeicao_id: null, descricao: 'x', kcal: k, proteina_g: 150, carboidrato_g: null, gordura_g: null, registrada_em: d + 'T12:00:00Z'}); }
  __app.render(true); });
const ve = pag => pag.evaluate(() => { const h = N.U.hoje(); return {kcal: T.meta('kcal', h), piso: T.pisoKcal(h), total: DIETA.totais(N.linhas('tb_cardapio_item')).kcal, q: N.linhas('tb_cardapio_item').map(i => i.cardapio_item_id + ':' + i.quantidade).sort().join(), metas: N.de('tb_meta', 'indicador_id', 'kcal').length}; });

test('ajuste num toque na Dieta: diz em comida, muda meta e porções juntas, respeita o mínimo e desfaz', async () => {
  const {ctx, pag, erros} = await abre(); await parado(pag); await pag.waitForSelector('.dt-aj'); await cabe(pag, 'ajuste'); const a = await ve(pag);
  assert.match(await pag.locator('.dt-aj').innerText(), /Um pouco menos de comida[\s\S]*Menos .+ de .+ n[oa] .+\(de .+ para .+\)/i); await foto(pag, '6-ajuste');
  await pag.click('[data-a="dt-meta"]'); const b = await ve(pag); assert.ok(b.kcal < a.kcal && b.total < a.total && b.q !== a.q, JSON.stringify([a, b])); assert.ok(b.kcal >= b.piso - 1 && b.total >= Math.min(b.piso, b.kcal), JSON.stringify(b)); await foto(pag, '7-ajustado');
  await pag.click('[data-a="dt-meta-volta"]'); const c = await ve(pag); assert.deepEqual([c.kcal, c.q, c.metas], [a.kcal, a.q, a.metas], 'desfazer devolve tudo');
  await pag.waitForSelector('[data-a="dt-meta"]'); await pag.click('.dt-aj [data-a="dispensar"]'); assert.equal(await pag.locator('.dt-aj').count(), 0); assert.deepEqual(erros, []); await ctx.close();
});

test('ajuste num toque no Hoje: o aviso do treinador mostra a comida e muda as porções junto', async () => {
  const {ctx, pag, erros} = await abre({width: 360, height: 740}); await parado(pag); const a = await ve(pag); await pag.click('#tabs a[href="#hoje"]');
  const b = pag.locator('[data-a="aplicar"][data-r="ajuste_calorias"]'); await b.waitFor(); assert.match(await pag.locator('.alerta', {has: b}).innerText(), /No seu cardápio:[\s\S]*Menos /); await b.scrollIntoViewIfNeeded(); await foto(pag, '8-hoje'); assert.ok(await pag.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await b.click(); const c = await ve(pag); assert.ok(c.kcal < a.kcal && c.total < a.total); assert.deepEqual(erros, []); await ctx.close();
});
