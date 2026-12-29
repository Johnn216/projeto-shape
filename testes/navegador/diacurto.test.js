// "Tenho 30 minutos" num navegador de verdade: escolher, treinar, ver o que mudou, voltar atrás, reabrir o app e concluir sem mexer na rotina.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {monta} = require('./conta');

let srv, nav; const abertos = [];
test.before(async () => { srv = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null); nav = await chromium.launch(); });
test.afterEach(async () => { for (const c of abertos.splice(0)) await c.close(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(w, h) {
  const ctx = await nav.newContext({viewport: {width: w || 390, height: h || 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce'}); abertos.push(ctx); ctx.setDefaultTimeout(9000);
  const pag = await ctx.newPage(), erros = []; pag.on('pageerror', e => erros.push(e.message)); await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')});
  await pag.goto(srv.url); await monta(pag);
  await pag.evaluate(() => { const U = N.U, d = U.addDias(U.hoje(), -7), tr = T.treinos()[0], sid = U.uuid(); N.grava('tb_sessao', {sessao_id: sid, treino_id: tr.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'});
    T.prescricao(tr.treino_id).forEach((te, i) => { const seid = U.uuid(); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: i + 1}); for (let k = 1; k <= te.series_alvo; k++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: k, tipo_serie_id: 'trabalho', carga_kg: 60, repeticoes: te.repeticoes_max - 1, rir: 2, concluida_em: d + 'T10:30:00Z'}); }); location.hash = 'treino'; });
  await pag.waitForSelector('.sr-p'); return {pag, erros};
}
const nomes = pag => pag.locator('.exr-t b').allTextContents(), total = async pag => +(await pag.textContent('.trn-ct')).match(/\/(\d+)/)[1];
const escolhe = async (pag, min) => { if (!await pag.locator('.dc-p').count()) await pag.click('.trn-sub [data-a=tr-dc]'); await pag.click(`[data-a=tr-dc-min][data-v="${min}"]`); };
const banco = pag => pag.evaluate(() => { const s = T.sessoesDoDia(N.U.hoje())[0]; return s ? {concluida: !!s.concluida_em, series: T.seriesDaSessao(s.sessao_id).length, feitas: T.feitasDaSessao(s.sessao_id).length} : null; });

test('30 minutos do primeiro toque ao fim: cabe, conclui, nada some do banco e a rotina fica igual', async () => {
  const {pag, erros} = await abre(), n0 = await nomes(pag), t0 = await total(pag), rotina = () => pag.evaluate(() => JSON.stringify(T.treinos().map(t => T.prescricao(t.treino_id)))), antes = await rotina();
  await escolhe(pag, 30); const n1 = await nomes(pag), t1 = await total(pag); assert.ok(n1.length < n0.length && t1 < t0); assert.deepEqual(n1, n0.slice(0, n1.length)); assert.match(await pag.textContent('.trn-sub'), /~30 min/); assert.equal(await banco(pag), null, 'escolher o tempo não grava treino');
  await pag.click('[data-a=tr-dc-ver]'); const l = await pag.textContent('.dc-l'); for (const x of n0.filter(y => !n1.includes(y))) assert.ok(l.includes(x), x);
  await pag.reload(); await pag.waitForSelector('.sr-p'); assert.deepEqual(await nomes(pag), n1, 'fechar o app antes de começar não perde a escolha');
  for (let i = 0; i < t1; i++) await pag.click('[data-a=tr-feita]'); assert.deepEqual(await banco(pag), {concluida: false, series: t0, feitas: t1});
  await pag.click('form[data-form="tr-fim"] button[type=submit]'); await pag.waitForSelector('.trn-ok'); const fim = await pag.textContent('.trn-ok'); assert.match(fim, /100%/); assert.match(fim, /Treino de 30 minutos/); assert.ok(!/de volume \(/.test(fim), 'dia curto não se compara com o inteiro');
  assert.equal(await pag.locator('[data-a=tr-rotina-sim]').count(), 0, 'não oferece mudar a rotina'); assert.equal(await rotina(), antes); assert.deepEqual(erros, []);
});

test('45 minutos monta supersérie que se alterna; dá para separar e para voltar ao treino todo', async () => {
  const {pag, erros} = await abre(), n0 = await nomes(pag), t0 = await total(pag); await escolhe(pag, 45); assert.equal(await pag.locator('.exr.sup').count(), 2); assert.equal(await pag.locator('.exr.sup-fim').count(), 1);
  const b = pag.locator('.exr.sup .exr-cab').first(), par = await pag.locator('.exr.sup .exr-t b').allTextContents(); await b.click(); await pag.click('[data-a=tr-feita]'); assert.equal(await pag.textContent('.exr.aberto .exr-t b'), par[1]); assert.equal(await pag.locator('#timer.on').count(), 0);
  await pag.click('[data-a=tr-feita]'); assert.equal(await pag.textContent('.exr.aberto .exr-t b'), par[0]); assert.equal(await pag.locator('#timer.on').count(), 1); await pag.click('[data-a=tr-t-pular]');
  await pag.click('.exr.aberto .exr-mais summary'); await pag.click('[data-a=tr-separa]'); assert.equal(await pag.locator('.exr.sup').count(), 0);
  await pag.click('.dc-r [data-a=tr-dc-min]'); assert.deepEqual(await nomes(pag), n0); assert.equal(await total(pag), t0); assert.equal((await banco(pag)).feitas, 2); assert.deepEqual(erros, []);
});

test('no meio do treino: "Preciso acabar antes" corta só o que falta, e subir ou somar série continua valendo', async () => {
  const {pag, erros} = await abre(); for (let i = 0; i < 2; i++) await pag.click('[data-a=tr-feita]'); const t0 = await total(pag); await pag.click('[data-a=tr-dc][data-topo]'); await pag.click('[data-a=tr-dc-min][data-v="20"]'); const t1 = await total(pag); assert.ok(t1 < t0); assert.equal((await banco(pag)).feitas, 2);
  const n = await nomes(pag); assert.ok(n.length > 1); await pag.click('.exr.aberto [data-a=tr-mais-serie]'); assert.equal(await total(pag), t1 + 1); await pag.click('.exr.aberto [data-a=tr-menos-serie]'); assert.equal(await total(pag), t1);
  await pag.click('.exr.aberto .exr-mais summary'); await pag.click('[data-a=tr-desce]'); const m = await nomes(pag); assert.equal(m.indexOf(n[0]), 1, 'desceu um lugar entre os que estão na tela'); assert.deepEqual(erros, []);
});

for (const [w, h] of [[320, 568], [360, 740], [390, 844], [1280, 800]]) test(`em ${w} × ${h} a escolha e o resumo cabem na largura, com alvo de toque`, async () => {
  const {pag, erros} = await abre(w, h), confere = async onde => { const r = await pag.evaluate(() => ({larg: document.documentElement.scrollWidth - innerWidth, baixos: [...document.querySelectorAll('.dc-p button, .dc-r button, .dc-t')].filter(b => b.getBoundingClientRect().height < 43.5).length, cortados: [...document.querySelectorAll('.dc-p button')].filter(b => b.getBoundingClientRect().right > b.parentNode.getBoundingClientRect().right + 1 || b.scrollWidth > b.clientWidth).length})); assert.deepEqual([r.larg <= 0, r.baixos, r.cortados], [true, 0, 0], onde); };
  await confere('fechado'); await pag.click('.trn-sub [data-a=tr-dc]'); await confere('escolha'); await escolhe(pag, 45); await confere('resumo'); await pag.click('[data-a=tr-dc-ver]'); await confere('lista'); assert.deepEqual(erros, []);
});

test('dia de força com cardio no fim: em 45 minutos o cardio sai, e a tela diz quanto tempo sobra para um curto', async () => {
  const {pag, erros} = await abre(320, 568); await pag.evaluate(() => { PL.usaConteudo(PL.programas().find(p => p.nome === 'Emagrecer: força e tiros').conteudo); const t = T.treinos().find(x => x.nome === 'Inferior e cardio leve'); __app.E.ui.treinoSel = t.treino_id; __app.render(true); });
  await pag.waitForFunction(() => /Inferior e cardio/.test(document.querySelector('.trn-nome').textContent)); await escolhe(pag, 45);
  assert.match(await pag.textContent('.dc-r'), /Sobram uns \d+ min para um cardio curto/); assert.ok(await pag.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(erros, []);
});
