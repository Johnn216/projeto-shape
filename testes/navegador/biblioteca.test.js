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
  const escolhe = async () => { await aba(pag, 'plano'); await pag.click('[data-a=ed-abrir]'); await pag.click('[data-a=ed-add] >> nth=2'); await pag.fill('#ex-q-ed', 'agachamento com barra'); await pag.click('[data-a=ed-pick][data-cat="agachamento-com-barra"]'); await pag.waitForSelector('.edx-t b:has-text("' + nome + '")'); };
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

const aberta = pag => pag.evaluate(() => { const d = document.querySelector('.ex-pg'); return !!d && d.open; });
const titulo = pag => pag.locator('#ex-tit').textContent();
const semRolagemLateral = pag => pag.evaluate(() => { const r = document.querySelector('.ex-rola'); return r.scrollWidth <= r.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth; });
// Um treino concluído de cada dia, com o primeiro exercício do plano.
const historia = (pag, n) => pag.evaluate(n => { const {N, T} = window, U = N.U, tr = T.treinos()[0], te = T.prescricao(tr.treino_id)[0];
  for (let i = 1; i <= n; i++) { const d = U.addDias(U.hoje(), -3 * i), s = U.uuid(), se = U.uuid();
    N.grava('tb_sessao', {sessao_id: s, treino_id: tr.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'});
    N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: s, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1});
    N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: 60 - i, repeticoes: 10, rir: 2, concluida_em: d + 'T10:30:00Z'}); }
  window.__app.render(true); return {id: te.exercicio_id, nome: N.por('tb_exercicio', te.exercicio_id).nome}; }, n);

test('treino: a mesma lista, com os dois filtros, põe no dia um item da biblioteca que não está no plano', async () => {
  const {ctx, pag, erros} = await abre({tela: {width: 360, height: 740}});
  await aba(pag, 'treino'); await pag.click('[data-a=tr-extra]');
  await pag.selectOption('#ex-m-pg', 'peito'); await pag.selectOption('#ex-e-pg', 'barra');
  const nomes = await pag.locator('.ex-pg .ex-p b').allTextContents();
  assert.ok(nomes.includes('Supino reto com barra') && !nomes.includes('Agachamento com barra'), nomes.join());
  assert.ok(await semRolagemLateral(pag));
  await pag.fill('#ex-q-pg', 'supino reto');
  await pag.click('.ex-pg [data-x=abre][data-ref="cat:supino-reto-com-barra"]');
  assert.equal(await titulo(pag), 'Supino reto com barra');
  await pag.click('[data-x=este]');
  await pag.waitForSelector('.exr.aberto .exr-t b:has-text("Supino reto com barra")');
  assert.equal(await aberta(pag), false); assert.equal(await conta(pag, 'Supino reto com barra'), 1);
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('a página do exercício abre do plano, do treino, do editor, do histórico e da evolução, com o histórico inteiro', async () => {
  const {ctx, pag, erros} = await abre({tela: {width: 360, height: 740}}), ex = await historia(pag, 14), sel = '[data-x=abre][data-ref="' + ex.id + '"]';
  const confere = async onde => { await pag.waitForSelector('.ex-pg[open]'); assert.equal(await titulo(pag), ex.nome, onde); await pag.goBack(); await pag.waitForSelector('.ex-pg', {state: 'hidden'}); };
  await aba(pag, 'plano'); await pag.locator(sel).first().click();
  await pag.waitForSelector('.ex-pg[open]');
  assert.equal(await pag.locator('.ex-como li').count(), 3); assert.equal(await pag.locator('.ex-fig svg.mov').count(), 1);
  assert.equal(await pag.locator('.ex-h li').count(), 10); await pag.click('[data-x=hist]'); assert.equal(await pag.locator('.ex-h li').count(), 14);
  assert.ok(await pag.locator('.ex-pg svg.graf').count()); assert.match(await pag.locator('.ex-pg .tab').first().textContent(), /59/);
  assert.ok(await semRolagemLateral(pag));
  await pag.fill('#ex-anot', 'banco no 4'); await pag.locator('#ex-anot').blur();
  await confere('plano');
  assert.equal(await pag.evaluate(id => window.N.por('tb_exercicio', id).anotacao, ex.id), 'banco no 4');
  await pag.click('[data-a=ed-abrir]'); await pag.locator(sel).first().click(); await confere('editor'); await pag.click('[data-a=ed-cancelar]');
  await aba(pag, 'evolucao'); await pag.locator('[data-cl=classes] ' + sel).first().click(); await confere('evolução');
  await pag.evaluate(() => { location.hash = 'historico'; }); await pag.locator('[data-a=ht-abrir]').first().click(); await pag.locator('.ht-det ' + sel).first().click(); await confere('histórico');
  await aba(pag, 'treino');
  await pag.evaluate(id => { const {T} = window; window.__app.E.ui.treinoSel = T.treinos()[0].treino_id; window.__app.render(true); }, ex.id);
  await pag.locator('.exr').first().waitFor(); if (!await pag.locator('.exr.aberto').count()) await pag.locator('.exr-cab').first().click();
  await pag.locator('.exr.aberto .exr-mais summary').click(); await pag.locator('.exr.aberto ' + sel).click(); await confere('treino');
  await pag.locator('.exr.aberto ' + sel).click(); await pag.locator('.ex-pg [data-x=evolucao]').click(); await pag.waitForSelector('.ex-pg', {state: 'hidden'});
  assert.equal(await pag.locator('#ev-ex').inputValue(), ex.id, 'a Evolução abre no gráfico do exercício'); assert.equal(await pag.evaluate(() => location.hash), '#evolucao');
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('escolher no corpo: tocar no músculo filtra, a parte afina e a página mostra o que o exercício trabalha', async () => {
  for (const largura of [320, 390]) {
    const {ctx, pag, erros} = await abre({tela: {width: largura, height: 740}});
    await pag.evaluate(() => { window.EX.escolhe({titulo: 'Escolher exercício', aoEscolher() {}}); }); await pag.click('.ex-pg [data-x=corpo]');
    const p = await pag.locator('.ex-mapa').evaluate(el => { const q = new DOMPoint(392 + 105, 230).matrixTransform(el.getScreenCTM()); return [q.x, q.y]; }); await pag.mouse.click(p[0], p[1]);
    assert.equal(await pag.inputValue('#ex-m-pg'), 'ombros'); const antes = await pag.locator('.ex-pg .ex-l').count();
    await pag.click('.ex-ps [data-p="ombro-tras"]'); const nomes = await pag.locator('.ex-pg .ex-p b').allTextContents(); assert.ok(nomes.length && nomes.length < antes && nomes.includes('Face pull') && !nomes.some(n => /^Desenvolvimento/.test(n)), nomes.join());
    assert.ok(await pag.evaluate(() => Array.from(document.querySelectorAll('.ex-ps button')).every(b => { const r = b.getBoundingClientRect(); return r.height >= 44 && r.right <= innerWidth; })), 'partes inteiras na tela'); assert.ok(await semRolagemLateral(pag));
    await pag.selectOption('#ex-m-pg', ''); assert.equal(await pag.locator('.ex-ps').count(), 0, 'tirar o músculo tira a parte');
    await pag.fill('#ex-q-pg', 'supino inclinado com halteres'); await pag.click('.ex-pg [data-x=abre][aria-label="Ver Supino inclinado com halteres"]');
    assert.match(await pag.getAttribute('.ex-mus .mc', 'aria-label'), /Principal: Peito\. Ajuda: /); assert.match(await pag.textContent('.ex-mus .mc-principal'), /parte de cima/); assert.ok(await semRolagemLateral(pag));
    assert.deepEqual(erros, []); await ctx.close();
  }
});

test('exercício próprio: criar no editor, editar sem perder histórico, duplicar e excluir a cópia', async () => {
  const {ctx, pag, erros} = await abre(), ex = await historia(pag, 2);
  await aba(pag, 'plano'); await pag.click('[data-a=ed-abrir]'); await pag.locator('[data-a=ed-add]').first().click();
  await pag.fill('#ex-q-ed', 'puxada do meu jeito'); await pag.click('.ex-sel [data-x=novo]');
  assert.equal(await pag.inputValue('#ex-nome'), 'Puxada do meu jeito');
  await pag.fill('#ex-nome', 'Prancha'); await pag.click('.ex-form [type=submit]'); await pag.waitForSelector('.ex-form [role=alert]:not([hidden])');
  await pag.fill('#ex-nome', 'Puxada do meu jeito'); await pag.selectOption('#ex-equip', 'polia'); await pag.selectOption('#ex-princ', 'costas'); await pag.click('.ex-form [data-x=aux][data-g=biceps]'); await pag.fill('#ex-dica', 'Cotovelo no corpo.');
  await pag.click('.ex-form [type=submit]'); await pag.waitForSelector('.edx-t b:has-text("Puxada do meu jeito")');
  assert.equal(await aberta(pag), false);
  await pag.click('[data-a=ed-cancelar]');
  await pag.locator('[data-x=abre][data-ref="' + ex.id + '"]').first().click();
  await pag.click('[data-x=editar]'); await pag.fill('#ex-nome', 'Nome novo'); await pag.click('.ex-form [type=submit]');
  await pag.waitForSelector('.ex-pg .av.ok'); assert.equal(await titulo(pag), 'Nome novo'); assert.equal(await pag.locator('.ex-h li').count(), 2);
  await pag.click('[data-x=duplicar]'); assert.equal(await pag.inputValue('#ex-nome'), 'Nome novo (cópia)'); await pag.click('.ex-form [type=submit]');
  await pag.waitForFunction(() => document.querySelector('#ex-tit').textContent === 'Nome novo (cópia)');
  assert.equal(await pag.locator('.ex-h li').count(), 0); assert.equal(await pag.locator('.ex-fig svg').count(), 1, 'a cópia segue com o desenho');
  await pag.click('[data-x=volta]'); await pag.waitForSelector('.ex-pg', {state: 'hidden'});
  assert.equal(await conta(pag, 'Nome novo'), 1); assert.equal(await conta(pag, 'Nome novo (cópia)'), 1);
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('sem internet a página abre com o desenho; com menos movimento ele fica parado nas duas posições', async () => {
  const {ctx, pag, erros} = await abre({calmo: true});
  await aba(pag, 'plano'); await ctx.setOffline(true);
  await pag.locator('[data-x=abre]').first().click(); await pag.waitForSelector('.ex-pg[open]');
  assert.equal(await pag.locator('.ex-fig svg.mov').count(), 2); assert.equal(await pag.locator('.ex-fig animate').count(), 0);
  await pag.locator('.ex-par [data-x=abre]').first().click(); const n = await titulo(pag); assert.ok(n);
  await pag.goBack(); await pag.waitForFunction(x => document.querySelector('#ex-tit').textContent !== x, n);
  await pag.keyboard.press('Escape'); await pag.waitForSelector('.ex-pg', {state: 'hidden'});
  assert.deepEqual(erros, []);
  await ctx.close();
});
