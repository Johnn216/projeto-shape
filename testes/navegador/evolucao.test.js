// Evolução num navegador de verdade, no modo demonstração: mapa do corpo, períodos, barras de treinos e gráfico do exercício.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');

let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(w, h, tema) {
  const ctx = await nav.newContext({viewport: {width: w, height: h}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo'}), pag = await ctx.newPage(), erros = [];
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== '127.0.0.1') return r.abort(); return u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
  if (tema) await pag.addInitScript(t => localStorage.setItem('ps2:tema', t), JSON.stringify(tema));
  await pag.clock.install({time: new Date('2026-12-30T10:00:00-03:00')});
  await pag.goto(srv.url); await pag.waitForSelector(PRIMEIRO);
  await monta(pag, {peso_kg: 82.5, peso_meta_kg: 76, altura_cm: 178, data_nascimento: '1995-06-15'}); await pag.waitForSelector('#tabs:not([hidden])');
  return {ctx, pag, erros};
}
// De 5 de janeiro a 30 de dezembro: 6 treinos numa semana, 5 na outra. A carga do 1º exercício sobe com o mês.
const semeia = pag => pag.evaluate(() => {
  const N = window.N, T = window.T, U = N.U, ts = T.treinos(); let i = 0;
  for (let s = '2026-01-05', k = 0; s <= '2026-12-28'; s = U.addDias(s, 7), k++) for (let j = 0; j < (k % 2 ? 5 : 6); j++) {
    const d = U.addDias(s, j); if (d > '2026-12-30') break;
    const tr = ts[i++ % ts.length], sid = U.uuid(), mes = +d.slice(5, 7);
    N.grava('tb_sessao', {sessao_id: sid, treino_id: tr.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'});
    T.prescricao(tr.treino_id).slice(0, 4).forEach((te, x) => { const se = U.uuid();
      N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: x + 1});
      for (let y = 1; y <= 3; y++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: y, tipo_serie_id: 'trabalho', carga_kg: 30 + 2.5 * mes, repeticoes: 11 - y, rir: 2, concluida_em: d + 'T10:30:00Z'}); });
  }
  window.__app.render(true);
});
const abreSecoes = async (pag, ids) => { for (const id of ids) { const b = pag.locator(`[data-a="ev-sec"][data-v="${id}"]`); if (await b.getAttribute('aria-expanded') === 'false') await b.click(); } };
const entra = async pag => { await pag.click('#tabs a[href="#evolucao"]'); await pag.waitForSelector('[data-ev="resposta"]'); };
const vai = async pag => { await entra(pag); await abreSecoes(pag, ['musculos', 'treinos', 'exercicio']); await pag.waitForSelector('[data-ev="musculos"]'); };
const toca = async (pag, sel, x, y) => { const p = await pag.locator(sel).evaluate((el, [x, y]) => { el.scrollIntoView({block: 'center'}); const q = new DOMPoint(x, y).matrixTransform(el.getScreenCTM()); return [q.x, q.y]; }, [x, y]); await pag.mouse.click(p[0], p[1]); };   // no ponto do desenho, como o dedo
const txt = (pag, s) => pag.locator(s).textContent(), semVazar = pag => pag.evaluate(() => { const m = document.querySelector('#app'); return document.documentElement.scrollWidth <= innerWidth && m.scrollWidth <= m.clientWidth + 1; });

test('sem treino: a tela abre, explica e o mapa fala que não há treino', async () => {
  const {ctx, pag, erros} = await abre(360, 740); await vai(pag);
  assert.match(await pag.getAttribute('.ev-mapa', 'aria-label'), /Sem treino: Peito, Costas/); assert.equal(await pag.locator('.ev-m:not(.ev-nada)').count(), 0);
  assert.match(await txt(pag, '[data-ev="exercicio"]'), /Conclua os primeiros treinos/); assert.ok(await semVazar(pag));
  for (const p of ['d30', 'm3', 'a1', 'tudo']) await pag.click(`[data-a="ev-per"][data-v="${p}"]`);
  for (const p of ['a1', 'tudo']) await pag.click(`[data-a="ev-pert"][data-v="${p}"]`);
  assert.deepEqual(erros, []); await ctx.close();
});

test('abre com a resposta e três números, cabe em duas telas de celular e cada número leva à sua seção', async () => {
  const {ctx, pag, erros} = await abre(390, 844); await semeia(pag); await entra(pag);
  const r = await pag.evaluate(() => ({r: window.EV.resposta(), al: window.T.alertas(window.N.U.hoje()), cs: window.CL.classes().filter(c => c.classe === 'avancando').length, alto: document.querySelector('#app').scrollHeight}));
  assert.equal(await txt(pag, '.ev-r h1'), r.r.titulo); assert.equal(r.r.numeros[1].valor.split(' ')[0], String(r.cs), 'o número é o mesmo de Quem avança e quem parou'); assert.ok(r.alto <= 844 * 2 + 240 * r.al.filter(a => a.acao).length, 'altura ' + r.alto);
  assert.equal(await pag.locator('.ev-sb[aria-expanded=true]').count(), 0); assert.deepEqual(await pag.locator('.ev-sb').evaluateAll(xs => xs.map(x => x.dataset.v)), ['avisos', 'musculos', 'treinos', 'aderencia', 'exercicio', 'classes', 'niveis', 'recordes', 'checkin', 'relatorio'], 'nada saiu da tela');
  assert.equal(await pag.locator('.coluna > .alerta').count(), r.al.filter(a => a.acao).length, 'aviso que pede decisão fica à vista'); await abreSecoes(pag, ['avisos']); assert.equal(await pag.locator('.alerta').count(), r.al.length, 'os outros ficam na seção');
  await pag.click('[data-a="ev-ir"][data-v="classes"]'); await pag.waitForSelector('[data-cl="classes"]'); assert.ok(await pag.evaluate(() => { const y = document.querySelector('[data-sec="classes"]').getBoundingClientRect().top; return y >= 0 && y < innerHeight / 2; })); assert.equal(await pag.evaluate(() => document.activeElement.dataset.v), 'classes');
  await pag.click('.ev-r a[href="#corpo"]'); await pag.waitForFunction(() => location.hash === '#corpo'); await entra(pag); assert.equal(await pag.locator('[data-cl="classes"]').count(), 1, 'a seção continua aberta na volta');
  assert.deepEqual(erros, []); await ctx.close();
});

test('check-in começado não se perde ao abrir outra seção, nem ao fechar e voltar', async () => {
  const {ctx, pag, erros} = await abre(360, 740); await entra(pag); await abreSecoes(pag, ['checkin']); await pag.fill('#ck-nota', 'semana puxada'); await pag.locator('[data-dim]').first().selectOption('5');
  await abreSecoes(pag, ['aderencia']); assert.equal(await pag.inputValue('#ck-nota'), 'semana puxada'); await pag.click('[data-a="ev-sec"][data-v="checkin"]'); assert.equal(await pag.locator('#ck-nota').count(), 0); await abreSecoes(pag, ['checkin']);
  assert.equal(await pag.inputValue('#ck-nota'), 'semana puxada'); assert.equal(await pag.locator('[data-dim]').first().inputValue(), '5'); await pag.click('[data-form="checkin"] [type="submit"]'); assert.match(await txt(pag, '[data-sec="checkin"] .ev-sb small'), /Feito/);
  assert.deepEqual(await pag.evaluate(() => window.N.linhas('tb_checkin_semanal').map(c => c.observacao)), ['semana puxada']); assert.deepEqual(erros, []); await ctx.close();
});

test('o link dos avisos em Hoje chega com os avisos abertos', async () => {
  const {ctx, pag, erros} = await abre(390, 844); await semeia(pag); await pag.evaluate(() => { const a = document.createElement('a'); a.href = '#evolucao'; a.id = 'lk'; a.textContent = 'Ver os avisos'; document.querySelector('#app .col').prepend(a); });
  await pag.click('#lk'); await pag.waitForSelector('[data-ev="resposta"]'); assert.equal(await pag.getAttribute('[data-a="ev-sec"][data-v="avisos"]', 'aria-expanded'), 'true'); assert.deepEqual(erros, []); await ctx.close();
});

test('mapa do corpo em 360 px: cor, texto e lista dizem a mesma coisa, por toque e por teclado', async () => {
  const {ctx, pag, erros} = await abre(360, 740); await semeia(pag); await vai(pag);
  const nivel = await pag.evaluate(() => Object.fromEntries(window.EV.musculos('sem').grupos.map(x => [x.id, x.nivel])));
  for (const id of Object.keys(nivel)) { assert.ok(await pag.locator(`.ev-m[data-m="${id}"].ev-${nivel[id]}`).count() >= 1, id); assert.equal(await pag.locator(`[data-a="ev-mus"][data-v="${id}"] .ev-q.ev-${nivel[id]}`).count(), 1, id + ' na lista'); }
  await toca(pag, '.ev-mapa', 392 + 150, 330);                                                                        // grande dorsal, na vista de costas
  assert.match(await txt(pag, '.ev-det .ev-sel'), /^Costas: .*séries, /); assert.deepEqual(await pag.locator('.ev-m.on').evaluateAll(xs => Array.from(new Set(xs.map(x => x.dataset.m)))), ['costas']);
  assert.ok(await pag.locator('.ev-det .ev-ps li').count() >= 2, 'mostra as partes'); assert.ok(await pag.locator('.ev-det .ev-de li').count() >= 1, 'mostra de onde vieram');
  await toca(pag, '.ev-mapa', 392 + 150, 330); assert.equal(await pag.locator('.ev-m.on').count(), 0, 'tocar de novo fecha');
  await pag.focus('[data-a="ev-mus"][data-v="peito"]'); await pag.keyboard.press('Enter');
  assert.equal(await pag.getAttribute('[data-a="ev-mus"][data-v="peito"]', 'aria-expanded'), 'true'); assert.match(await txt(pag, '.ev-ab .ev-sel'), /^Peito: /); assert.equal(await pag.evaluate(() => document.activeElement.dataset.v), 'peito', 'o foco continua no botão');
  await pag.click('[data-a="ev-per"][data-v="a1"]'); assert.match(await txt(pag, '.ev-ab .ev-sel'), /séries por semana/); assert.match(await txt(pag, '.ev-lista'), /% do total/);
  assert.ok(await semVazar(pag)); assert.deepEqual(erros, []); await ctx.close();
});

test('mapa: toque ao lado do músculo vale, o que falta e Ver exercícios levam ao lugar certo, e Descanso conta os dias', async () => {
  const {ctx, pag, erros} = await abre(360, 740, {modo: 'escuro', cor: 'anilha'}); await semeia(pag); await vai(pag);
  await toca(pag, '.ev-mapa', 392 + 72, 232); assert.match(await txt(pag, '.ev-det .ev-sel'), /^Ombros: /, 'fora do desenho, a poucos milímetros da parte de trás do ombro');
  const falta = pag.locator('[data-a="ev-falta"]').first(), m = await falta.getAttribute('data-v'); await falta.click(); assert.equal(await pag.locator('.ev-m.on').first().getAttribute('data-m'), m);
  await pag.click('.ev-det [data-x=explora]'); await pag.waitForSelector('.ex-pg .ex-l'); assert.equal(await pag.inputValue('#ex-m-pg'), m);
  await pag.locator('.ex-pg .ex-p').first().click(); await pag.waitForSelector('.ex-mus .mc'); await pag.click('.ex-pg [data-x=volta]'); await pag.click('.ex-pg [data-x=volta]'); await pag.waitForFunction(() => !document.querySelector('.ex-pg').open);
  await pag.click('[data-a="ev-ver"][data-v="descanso"]'); const dias = await pag.evaluate(() => window.EV.descanso().grupos.filter(x => x.dias === 0).map(x => x.nome)); assert.ok(dias.length);
  assert.match(await txt(pag, `.ev-l:has(b:text-is("${dias[0]}"))`), /hoje/); assert.match(await pag.getAttribute('.ev-mapa', 'aria-label'), new RegExp(dias[0] + ': hoje')); assert.ok(await semVazar(pag));
  assert.deepEqual(erros, []); await ctx.close();
});

test('mais feitos levam ao gráfico do exercício', async () => {
  const {ctx, pag, erros} = await abre(390, 844); await semeia(pag); await vai(pag); await pag.click('[data-a="ev-per"][data-v="a1"]');
  assert.equal(await pag.locator('.ev-ex li').count(), 5); await pag.click('[data-a="ev-todos"]'); assert.ok(await pag.locator('.ev-ex li').count() > 5);
  const alvo = pag.locator('.ev-ex button').nth(5), id = await alvo.getAttribute('data-v'); await alvo.click();
  assert.equal(await pag.inputValue('#ev-ex'), id); assert.equal(await pag.getAttribute('[data-a="ev-pere"][data-v="a1"]', 'aria-pressed'), 'true', 'o gráfico abre no mesmo período');
  assert.ok(await pag.evaluate(() => { const y = document.querySelector('[data-ev="exercicio"]').getBoundingClientRect().top; return y > -5 && y < innerHeight / 2; }), 'o gráfico fica à vista');
  assert.deepEqual(erros, []); await ctx.close();
});

test('treinos por semana: a barra de 5 é menor que a de 6, na proporção, e tocar mostra o número', async () => {
  const {ctx, pag, erros} = await abre(360, 740); await semeia(pag); await vai(pag);
  const bs = await pag.evaluate(() => Array.from(document.querySelectorAll('.ev-cols button')).map(b => ({n: +b.querySelector('b').textContent, h: b.querySelector('i').getBoundingClientRect().height})));
  assert.equal(bs.length, 13); const cinco = bs.find(b => b.n === 5), seis = bs.find(b => b.n === 6); assert.ok(Math.abs(cinco.h / seis.h - 5 / 6) < 0.02, cinco.h + ' e ' + seis.h);
  const y = await pag.evaluate(() => { const i = Array.from(document.querySelectorAll('.ev-cols button')).find(b => b.querySelector('b').textContent === '6').querySelector('i'); return Math.abs(document.querySelector('.ev-cols u').getBoundingClientRect().top - i.getBoundingClientRect().top); });
  assert.ok(y <= 2, 'a linha da meta (6) encosta no topo da barra de 6');
  await pag.locator('.ev-cols button').nth(11).click(); assert.match(await txt(pag, '[data-ev="treinos"] .ev-lido'), /[56] treinos Semana de 21\/12 · média de 5,\d treinos por semana/);
  await pag.click('[data-a="ev-met"][data-v="volume"]'); await pag.click('[data-a="ev-pert"][data-v="a1"]');
  assert.match(await txt(pag, '[data-ev="treinos"] h2'), /Volume por mês/); assert.equal(await pag.locator('.ev-cols button').count(), 12);
  const v = await pag.evaluate(() => [window.EV.blocos('volume', 'a1').blocos[11].v, window.HT.mes('2026-12').atual.volume]); assert.equal(v[0], v[1]);
  assert.deepEqual(erros, []); await ctx.close();
});

test('gráfico do exercício: medida, período, leitura pelas setas e pelo toque', async () => {
  const {ctx, pag, erros} = await abre(390, 844); await semeia(pag); await vai(pag); const lido = () => txt(pag, '.ev-g .ev-lido');
  assert.match(await lido(), /^80 kg/); assert.equal(await pag.inputValue('#ev-metrica'), 'forca');                    // 60 kg × 10 em dezembro
  await pag.selectOption('#ev-metrica', 'carga'); assert.match(await lido(), /^60 kg .*60 kg × 10/);
  await pag.click('[data-a="ev-pere"][data-v="tudo"]'); await pag.focus('.ev-svg'); await pag.keyboard.press('Home'); assert.match(await lido(), /^32,5 kg \d\d\/01/);
  await pag.keyboard.press('ArrowRight'); assert.match(await lido(), /^32,5 kg/); await pag.keyboard.press('End'); assert.match(await lido(), /^60 kg/);
  const cx = await pag.locator('.ev-svg').boundingBox(); await pag.mouse.move(cx.x + cx.width * 0.14, cx.y + 60); assert.match(await lido(), /^32,5 kg/);
  await pag.selectOption('#ev-metrica', 'volume'); assert.match(await lido(), /^1\.620 kg/);                             // 60 × (10 + 9 + 8)
  assert.match(await txt(pag, '[data-ev="exercicio"] table >> nth=0'), /Volume/); assert.match(await txt(pag, '[data-ev="exercicio"]'), /Melhor no período: 1\.620 kg/);
  assert.deepEqual(erros, []); await ctx.close();
});

test('EV.abre leva de qualquer tela ao gráfico do exercício', async () => {
  const {ctx, pag, erros} = await abre(390, 844); await semeia(pag); const id = await pag.evaluate(() => { const x = window.EV.maisFeitos('tudo')[3].id; window.EV.abre(x); return x; });
  await pag.waitForSelector('#ev-ex'); assert.equal(await pag.inputValue('#ev-ex'), id); assert.deepEqual(erros, []); await ctx.close();
});

test('nada vaza para os lados nem corta texto em 5 larguras, com a fonte de reserva mais larga', {timeout: 180000}, async () => {
  for (const [w, h, tema] of [[320, 568], [360, 740, {cor: 'rosa', modo: 'escuro'}], [768, 1024], [1366, 768], [1920, 1080, {cor: 'grafite', modo: 'escuro'}]]) {
    const {ctx, pag, erros} = await abre(w, h, tema); await semeia(pag); await pag.addStyleTag({content: 'body{font-family:"DejaVu Sans",sans-serif!important}'}); await entra(pag); assert.ok(await semVazar(pag), w + 'px fechado'); await vai(pag); await abreSecoes(pag, ['avisos', 'aderencia', 'classes', 'niveis', 'recordes', 'checkin', 'relatorio']);
    for (const [per, met, pert] of [['sem', 'treinos', 'm3'], ['m3', 'volume', 'a1'], ['tudo', 'reps', 'tudo'], ['a1', 'tempo', 'm3']]) {
      await pag.click(`[data-a="ev-per"][data-v="${per}"]`); await pag.click(`[data-a="ev-met"][data-v="${met}"]`); await pag.click(`[data-a="ev-pert"][data-v="${pert}"]`);
      assert.ok(await semVazar(pag), `${w}px ${per} ${met}`);
      const fora = await pag.evaluate(() => { const c = document.querySelector('[data-ev="treinos"]').closest('.ev-gr').getBoundingClientRect(); return Array.from(document.querySelectorAll('.ev-cols b,.ev-cols span')).filter(e => { const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.width && (b.left < c.left || b.right > c.right); }).map(e => e.textContent); });
      assert.deepEqual(fora, [], `${w}px ${met}: rótulo fora do cartão`);
    }
    assert.ok(await pag.evaluate(() => Array.from(document.querySelectorAll('.ev-l,.ev-seg button,.ev-sb,.ev-tres>*')).every(b => b.getBoundingClientRect().height >= 44)), `${w}px: alvo de toque menor que 44`);
    assert.deepEqual(erros, [], w + 'px'); await ctx.close();
  }
});

test('treino com drops: resumo, Hoje, imagem, lista e relatório do Histórico mostram o mesmo total', async () => {
  const {ctx, pag, erros} = await abre(390, 844);
  const x = await pag.evaluate(() => {
    const N = window.N, T = window.T, U = N.U, d = U.hoje(), tr = T.treinoDoDia(d) || T.treinos()[0], sid = U.uuid();
    N.grava('tb_sessao', {sessao_id: sid, treino_id: tr.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'});
    T.prescricao(tr.treino_id).slice(0, 2).forEach((te, i) => { const se = U.uuid(); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: i + 1});
      ['aquecimento', 'trabalho', 'trabalho', 'drop', 'drop', 'falha'].forEach((t, k) => N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: k + 1, tipo_serie_id: t, carga_kg: 40, repeticoes: 10, concluida_em: d + 'T10:30:00Z'})); });
    const im = window.IMG.dados(sid); return {sid, imagem: im.numeros[0], porEx: im.exercicios.map(e => e.series)};
  });
  assert.deepEqual(x.imagem, ['6', 'séries']); assert.deepEqual(x.porEx, [3, 3]);
  const vai = async (h, sel) => { await pag.evaluate(v => { location.hash = v; }, h); await pag.waitForSelector(sel); };
  await vai('#treino', '.trn-st'); assert.match(await pag.innerText('.trn-st .stat >> nth=0'), /^6\s+séries feitas$/i);
  await vai('#hoje', 'p.foco'); assert.match(await pag.innerText('p.foco'), /Treino concluído: 6 séries/);
  await vai('#historico', `li[data-sessao="${x.sid}"]`); assert.match(await pag.innerText(`li[data-sessao="${x.sid}"] small`), / 6 séries /);
  await pag.click('[data-a=ht-aba][data-v=mes]'); await pag.waitForSelector('.ht-rel');
  assert.match(await pag.innerText('.ht-rel'), /(^|\s)6\s+séries/i); assert.deepEqual(erros, []); await ctx.close();
});
