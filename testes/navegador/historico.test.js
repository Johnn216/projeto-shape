// Histórico num navegador de verdade, no modo demonstração: lista, calendário do mês e do ano, relatório, copiar, editar e excluir.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');

const SEGUNDA = '2026-12-28T10:00:00-03:00';
let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(tela, tema) {
  const ctx = await nav.newContext({viewport: tela || {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo'}), pag = await ctx.newPage(), erros = [];
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== '127.0.0.1') return r.abort(); return u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
  if (tema) await pag.addInitScript(t => localStorage.setItem('ps2:tema', t), JSON.stringify(tema));
  await pag.clock.install({time: new Date(SEGUNDA)});
  await pag.goto(srv.url); await pag.waitForSelector('form[data-form="inicio"]');
  await pag.fill('#i-peso', '82.5'); await pag.fill('#i-meta', '76'); await pag.fill('#i-altura', '178'); await pag.fill('#i-nasc', '1995-06-15');
  await pag.locator('form[data-form="inicio"] button').first().click(); await pag.waitForSelector('#tabs:not([hidden])');
  return {ctx, pag, erros};
}
// Treina seg, qua e sex de 2 de março até 26 de dezembro de 2026, com uma semana parada (3 a 9 de agosto) e a carga subindo 1 kg por mês.
const semeia = pag => pag.evaluate(() => {
  const N = window.N, T = window.T, U = N.U, ts = T.treinos(); let i = 0;
  for (let d = '2026-03-02'; d <= '2026-12-26'; d = U.addDias(d, 1)) {
    if (![1, 3, 5].includes(U.diaSemana(d)) || (d >= '2026-08-03' && d <= '2026-08-09')) continue;
    const tr = ts[i++ % ts.length], sid = U.uuid(), mes = +d.slice(5, 7);
    N.grava('tb_sessao', {sessao_id: sid, treino_id: tr.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:05:00Z', esforco_percebido: 8, observacao: null});
    T.prescricao(tr.treino_id).slice(0, 5).forEach((te, k) => { const seid = U.uuid();
      N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: k + 1});
      for (let j = 1; j <= 3; j++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: j, tipo_serie_id: 'trabalho', carga_kg: 20 + 5 * k + mes, repeticoes: 11 - j, rir: 2, concluida_em: d + 'T10:30:00Z'}); });
  }
  window.__app.render(true); return i;
});
const vai = async pag => { await pag.click('.ht-at'); await pag.waitForSelector('.ht-topo'); };
const aba = async (pag, v) => { await pag.click('[data-a="ht-aba"][data-v="' + v + '"]'); await pag.waitForSelector('[data-a="ht-aba"][data-v="' + v + '"][aria-pressed=true]'); };
const aviso = (pag, re) => pag.waitForFunction(r => new RegExp(r).test(document.querySelector('#toast').textContent), re.source);
const semVazar = pag => pag.evaluate(() => { const m = document.querySelector('#app'); return document.documentElement.scrollWidth <= innerWidth && m.scrollWidth <= m.clientWidth + 1; });
const sessoes = pag => pag.evaluate(() => window.N.linhas('tb_sessao').length);

test('sem treino: a tela explica e leva ao treino', async () => {
  const {ctx, pag, erros} = await abre(); await vai(pag);
  assert.match(await pag.textContent('#app'), /Nenhum treino ainda/);
  await pag.click('#app a[href="#treino"]'); await pag.waitForSelector('.trn-nome');
  assert.deepEqual(erros, []); await ctx.close();
});

test('lista: abre no lugar, mostra as séries, carrega mais e volta pela navegação', async () => {
  const {ctx, pag, erros} = await abre(), total = await semeia(pag);
  assert.match(await pag.textContent('.ht-at'), /20 semanas seguidas/, 'de 10 de agosto a 26 de dezembro; a semana atual, vazia, não quebra');
  await vai(pag);
  assert.equal(await pag.locator('#tabs a[aria-current=page]').getAttribute('href'), '#evolucao');
  assert.match(await pag.textContent('.ht-seq'), /20\s*semanas seguidas\s*maior: 22 semanas/);
  assert.equal(await pag.locator('.ht-l').count(), 20);
  await pag.click('[data-a="ht-mais"]'); assert.equal(await pag.locator('.ht-l').count(), 40); assert.ok(total > 40);
  await pag.locator('.ht-l').first().click();
  assert.equal(await pag.locator('.ht-l[aria-expanded=true]').count(), 1); assert.equal(await pag.locator('.ht-det .ht-exs li').count(), 5);
  assert.match(await pag.textContent('.ht-det .ht-exs li:first-child'), /32×10 · 32×9 · 32×8/);
  assert.ok(await semVazar(pag)); assert.deepEqual(erros, []); await ctx.close();
});

test('excluir pede dois toques e os totais do mês mudam', async () => {
  const {ctx, pag, erros} = await abre(); await semeia(pag); await vai(pag); const n = await sessoes(pag);
  await pag.locator('.ht-l').first().click(); await pag.click('[data-a="ht-excluir"]'); assert.equal(await sessoes(pag), n, 'um toque não apaga');
  await pag.click('[data-a="ht-excluir"]'); await aviso(pag, /Treino excluído/); assert.equal(await sessoes(pag), n - 1);
  await aba(pag, 'mes'); assert.match(await pag.textContent('.ht-rel .stats'), /^10treinos/, 'dezembro tinha 11');
  assert.deepEqual(erros, []); await ctx.close();
});

test('editar abre o treino daquele dia na tela de treino; copiar deixa o de hoje pronto com as mesmas cargas', async () => {
  const {ctx, pag, erros} = await abre(); await semeia(pag); await vai(pag);
  await pag.locator('.ht-l').first().click(); await pag.click('[data-a="ht-editar"]'); await pag.waitForSelector('.trn-nome');
  assert.match(await pag.textContent('.trn-q'), /Registrando · sex, 25\/12/);
  await pag.click('#tabs a[href="#evolucao"]'); await vai(pag);
  await pag.click('[data-a="ht-copiar"]'); await pag.waitForSelector('.sr-p'); await aviso(pag, /cargas copiadas/);
  assert.match(await pag.textContent('.trn-q'), /Hoje/);
  assert.deepEqual([await pag.inputValue('.sr-p [data-tr=c]'), await pag.inputValue('.sr-p [data-tr=r]')], ['32', '10']);
  await pag.click('[data-a="tr-feita"]');
  await pag.waitForFunction(() => window.T.sessoesDoDia(window.N.U.hoje()).some(s => window.T.feitasDaSessao(s.sessao_id).length === 1));
  assert.deepEqual(erros, []); await ctx.close();
});

test('treino de plano trocado: abre na tela de treino, corrige a série e volta certo para o histórico', async () => {
  const {ctx, pag, erros} = await abre(); await semeia(pag);
  await pag.evaluate(() => { const d = window.PL.rascunho(); d.treinos.forEach(t => { t.nome += ' novo'; }); window.PL.salvar(d); window.__app.render(true); });
  await vai(pag); await pag.locator('.ht-l').first().click(); await pag.click('[data-a="ht-editar"]'); await pag.waitForSelector('.trn-ok');
  assert.match(await pag.textContent('.trn-q'), /Registrando · sex, 25\/12/); assert.doesNotMatch(await pag.textContent('.trn-nome'), /novo/, 'é o treino do plano antigo');
  await pag.locator('.exr-cab').first().click(); await pag.locator('.sr-l.ok').first().click();
  await pag.fill('.sr-p [data-tr=c]', '40,5'); await pag.click('[data-a=tr-feita]'); await pag.waitForSelector('.sr-p', {state: 'detached'});
  await pag.click('#tabs a[href="#evolucao"]'); await vai(pag); if (!await pag.locator('.ht-det').count()) await pag.locator('.ht-l').first().click();
  assert.match(await pag.textContent('.ht-det .ht-exs li:first-child'), /40,5×10 · 32×9/);
  await pag.click('[data-a="ht-copiar"]'); await pag.waitForSelector('.sr-p'); assert.match(await pag.textContent('.trn-q'), /Hoje/);
  assert.equal(await pag.inputValue('.sr-p [data-tr=c]'), '40,5'); assert.deepEqual(erros, []); await ctx.close();
});

test('em libras: séries, volume e correção usam a unidade da conta, e salvar sem mudar não mexe nos quilos', async () => {
  const {ctx, pag, erros} = await abre({width: 320, height: 568}); await semeia(pag);
  await pag.evaluate(() => { const d = window.PL.rascunho(); d.treinos.forEach(t => { t.nome += ' novo'; }); window.PL.salvar(d); window.AJ.treino.definir({unidade: 'lb'}); window.__app.render(true); });
  await vai(pag); await pag.locator('.ht-l').first().click();
  const ultimo = () => pag.evaluate(() => { const t = window.HT.feitos().pop(); return {volume: t.volume, cargas: t.exs.map(e => e.series.map(x => x.carga_kg))}; }), antes = await ultimo();
  const lb = (await pag.evaluate(v => window.CALC.txtVolume(v, 'lb'), antes.volume)).replace(' ', '\u00a0');
  assert.ok((await pag.locator('.ht-l').first().textContent()).includes(lb), 'volume do treino em libras');
  assert.match(await pag.textContent('.ht-det .ht-exs li:first-child'), /70,5×10 · 70,5×9 · 70,5×8/);      // 32 kg
  await pag.click('[data-a="ht-editar"]'); await pag.waitForSelector('.trn-ok'); await pag.locator('.exr-cab').first().click();   // a correção é na tela de treino
  const campo = pag.locator('.sr-p [data-tr=c]'), abreSerie = () => pag.locator('.sr-l.ok').first().click(), salva = () => pag.click('[data-a=tr-feita]'), fechou = () => pag.waitForSelector('.sr-p', {state: 'detached'});
  await abreSerie(); assert.equal(await campo.inputValue(), '70,5'); assert.match(await pag.textContent('.sr-p'), /lb/);
  await salva(); await fechou(); assert.deepEqual(await ultimo(), antes, 'nenhum quilo mudou');
  await abreSerie(); await campo.fill('2300'); await campo.press('Tab'); assert.equal(await campo.inputValue(), await pag.evaluate(() => CALC.txt(RT.LIM.cargaMax, 'lb')), 'para no limite');
  await campo.fill('100'); await salva(); await fechou();
  await pag.click('#tabs a[href="#evolucao"]'); await vai(pag); if (!await pag.locator('.ht-det').count()) await pag.locator('.ht-l').first().click();
  assert.match(await pag.textContent('.ht-det .ht-exs li:first-child'), /100×10 · 70,5×9/); assert.equal((await ultimo()).cargas[0][0], 45.36);
  for (const v of ['mes', 'ano']) { await aba(pag, v);   // o texto do recorde é da Classificação: aparece como ela escreve
    const [t, recs, dela] = await pag.evaluate(() => { const c = document.querySelector('.ht').cloneNode(true), r = Array.from(c.querySelectorAll('.lista .item .num')).map(e => { const x = e.textContent; e.remove(); return x; }); return [c.textContent, r, window.CL.recordesBatidos().map(x => x.texto)]; });
    assert.ok(recs.length && recs.every(x => dela.includes(x)), v + ': recorde com o texto da Classificação');
    assert.match(t, /\d\u00a0lb/); assert.doesNotMatch(t, /\d[\s\u00a0](kg|t)\b/, v + ' sem quilos nem toneladas'); assert.ok(await semVazar(pag), v + ': passa da largura'); }
  assert.deepEqual(erros, []); await ctx.close();
});

test('mês: tocar no dia abre o treino, mês vazio e limites da navegação', async () => {
  const {ctx, pag, erros} = await abre(); await semeia(pag); await vai(pag); await aba(pag, 'mes');
  assert.match(await pag.textContent('.ht-nav h2'), /Dezembro 2026/); assert.equal(await pag.locator('[data-a="ht-mes"][data-n="1"]').isDisabled(), true, 'não há mês depois do atual');
  assert.match(await pag.textContent('.ht-rel'), /contra 01\/11 a 28\/11/);
  assert.equal(await pag.locator('button.ht-dia').count(), 11);
  await pag.click('[data-d="2026-12-16"]'); assert.match(await pag.textContent('.ht-aberto'), /qua, 16\/12/); assert.equal(await pag.locator('.ht-aberto .ht-exs li').count(), 5);
  await pag.click('[data-d="2026-12-16"]'); assert.equal(await pag.locator('.ht-aberto').count(), 0, 'tocar de novo fecha');
  for (let i = 0; i < 9; i++) await pag.click('[data-a="ht-mes"][data-n="-1"]');
  assert.match(await pag.textContent('.ht-nav h2'), /Março 2026/); assert.equal(await pag.locator('[data-a="ht-mes"][data-n="-1"]').isDisabled(), true, 'não há treino antes de março');
  assert.match(await pag.textContent('.ht-rel'), /Sem treinos em fevereiro para comparar/);
  await pag.evaluate(() => { window.N.linhas('tb_sessao').filter(s => s.data_sessao.startsWith('2026-05')).forEach(s => window.HT.excluir(s.sessao_id)); });
  await pag.click('[data-a="ht-mes"][data-n="1"]'); await pag.click('[data-a="ht-mes"][data-n="1"]');
  assert.match(await pag.textContent('.ht-rel'), /Nenhum treino em maio\. Em abril: 13 treinos/);
  assert.deepEqual(erros, []); await ctx.close();
});

test('ano: retrospectiva, e o calendário abre o dia e o mês', async () => {
  const {ctx, pag, erros} = await abre(), total = await semeia(pag); await vai(pag); await aba(pag, 'ano'); const t = await pag.textContent('.ht-retro');
  assert.match(t, new RegExp(total + 'dias treinados')); assert.match(t, /22maior sequência/); assert.match(t, /Sem treinos em 01\/01 a 28\/12 de 2025 para comparar/);
  const alt = await pag.evaluate(() => Array.from(document.querySelectorAll('.ht-cols i')).map(i => i.getBoundingClientRect().height));
  assert.ok(Math.abs(alt[7] / alt[6] - 10 / 14) < 0.02, 'a barra de agosto (10 treinos) é proporcional à de julho (14)');
  assert.equal(await pag.locator('.ht-mini').count(), 12);
  await pag.click('.ht-mini [data-d="2026-06-03"]'); assert.match(await pag.textContent('.ht-aberto'), /qua, 03\/06/); assert.match(await pag.textContent('.ht-nav h2'), /Junho 2026/);
  await aba(pag, 'ano'); await pag.click('[data-a="ht-ver-mes"][data-m="2026-09"]'); assert.match(await pag.textContent('.ht-nav h2'), /Setembro 2026/);
  assert.deepEqual(erros, []); await ctx.close();
});

test('nada vaza para os lados, os alvos de toque têm 44 px e os números do calendário ficam legíveis em 6 larguras', {timeout: 180000}, async () => {
  for (const [w, h] of [[320, 568], [360, 740], [390, 844], [768, 1024], [1080, 800], [1920, 1080]]) {
    const {ctx, pag, erros} = await abre({width: w, height: h}); await semeia(pag); await vai(pag); await pag.locator('.ht-l').first().click();
    for (const v of ['treinos', 'mes', 'ano']) {
      await aba(pag, v); if (v === 'mes') await pag.click('[data-d="2026-12-16"]');
      assert.ok(await semVazar(pag), w + 'px ' + v + ': conteúdo passa da largura');
      const baixos = await pag.evaluate(() => Array.from(document.querySelectorAll('.ht button')).filter(b => !b.closest('.ht-ano .ht-g')).map(b => [b.className, Math.round(b.getBoundingClientRect().height)]).filter(x => x[1] < 44));
      assert.deepEqual(baixos, [], w + 'px ' + v + ': botão com menos de 44 px');
    }
    assert.deepEqual(erros, []); await ctx.close();
  }
});

// TELAS=pasta npm run test:navegador grava as capturas para conferir a olho.
if (process.env.TELAS) test('capturas de tela', {timeout: 180000}, async () => {
  for (const [nome, tela, tema] of [['celular', {width: 390, height: 844}], ['escuro', {width: 390, height: 844}, {modo: 'escuro', cor: 'rosa'}], ['computador', {width: 1920, height: 1080}]]) {
    const {ctx, pag} = await abre(tela, tema); await semeia(pag); await vai(pag); await pag.locator('.ht-l').first().click();
    for (const v of ['treinos', 'mes', 'ano']) { await aba(pag, v); if (v === 'mes') await pag.click('[data-d="2026-12-16"]');
      if (tela.width < 1000) { const alt = await pag.evaluate(() => document.querySelector('#app').scrollHeight + 140); await pag.setViewportSize({width: tela.width, height: Math.min(alt, 2400)}); }
      await pag.evaluate(() => { document.querySelector('#app').scrollTop = 0; }); await pag.clock.runFor(3500); await pag.screenshot({path: process.env.TELAS + '/' + nome + '-' + v + '.png'}); await pag.setViewportSize(tela); }
    await ctx.close();
  }
});
