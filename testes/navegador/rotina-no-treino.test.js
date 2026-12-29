// Rotinas e Registro juntos: o que se define no plano aparece no treino, e atualizar a rotina não perde alvo, nota nem supersérie.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');

let srv, nav;
test.before(async () => { srv = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre() {
  const ctx = await nav.newContext({viewport: {width: 360, height: 780}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce'}), pag = await ctx.newPage(), erros = [];
  pag.setDefaultTimeout(9000); pag.on('pageerror', e => erros.push(e.message)); await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')});
  await pag.goto(srv.url); await pag.waitForSelector('form[data-form="inicio"]'); await pag.fill('#i-peso', '82.5'); await pag.fill('#i-meta', '76'); await pag.fill('#i-altura', '178'); await pag.fill('#i-nasc', '1995-06-15');
  await pag.locator('form[data-form="inicio"] button').first().click(); await pag.waitForSelector('#tabs:not([hidden])');
  // Primeiro treino de segunda: pirâmide 12, 10 e 8 com nota no primeiro exercício, em supersérie com o segundo.
  await pag.evaluate(() => { const d = PL.rascunho(), t = d.treinos.find(x => x.dias.includes(1)), [a, b] = t.ex; a.observacao = 'Descer em <b>3</b> segundos'; a.grupo_superserie = b.grupo_superserie = 1;
    a.series = [12, 10, 8].map(r => PL.linhaSerie({repeticoes_min: r, repeticoes_max: r, rir_alvo: 1, carga_kg: 40})); a.series_alvo = 3; b.series_alvo = 3; b.series = null; PL.salvar(d); location.hash = 'treino'; });
  await pag.waitForSelector('.sr-p'); return {ctx, pag, erros};
}
const rotina = pag => pag.evaluate(() => { const t = T.treinoDoDia(N.U.hoje()); return T.prescricao(t.treino_id).slice(0, 2).map(te => ({ex: te.exercicio_id, nota: te.observacao || null, grupo: te.grupo_superserie == null ? null : te.grupo_superserie, alvo: PL.alvoTxt(te)})); });

test('alvo por série, nota e supersérie do plano aparecem no treino e ficam na série gravada', async () => {
  const {ctx, pag, erros} = await abre();
  assert.match(await pag.textContent('.exr.aberto .exr-ref'), /Nota da rotina: Descer em <b>3<\/b> segundos/); assert.match(await pag.textContent('.exr.aberto'), /Supersérie/);
  for (const r of [12, 10, 8]) { assert.match(await pag.textContent('.sr-p .sr-rot'), new RegExp('alvo ' + r + ' reps')); assert.equal(await pag.inputValue('.sr-p [data-tr=r]'), String(r));
    await pag.fill('.sr-p [data-tr=c]', '40'); await pag.click('[data-a=tr-feita]'); await pag.fill('.sr-p [data-tr=c]', '20'); await pag.click('[data-a=tr-feita]'); }
  const reps = await pag.evaluate(() => { const s = T.sessoesDoDia(N.U.hoje())[0], se = T.exDaSessao(s.sessao_id)[0]; return T.seriesDe(se.sessao_exercicio_id).map(x => [+x.carga_kg, x.repeticoes]); });
  assert.deepEqual(reps, [[40, 12], [40, 10], [40, 8]]); assert.ok(await pag.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)); assert.deepEqual(erros, []); await ctx.close();
});

test('atualizar a rotina no fim guarda o alvo por série, a nota e a supersérie dos exercícios que ficaram', async () => {
  const {ctx, pag, erros} = await abre(), antes = await rotina(pag);
  assert.deepEqual([antes[0].alvo, antes[0].grupo, antes[1].grupo], ['12 / 10 / 8', 1, 1]);
  await pag.fill('.sr-p [data-tr=c]', '40'); await pag.click('[data-a=tr-feita]');
  await pag.evaluate(() => { const s = T.sessoesDoDia(N.U.hoje())[0], ult = T.exDaSessao(s.sessao_id).pop(); RT.tiraExercicio(ult.sessao_exercicio_id); __app.render(true); });
  const n = await pag.evaluate(() => T.prescricao(T.treinoDoDia(N.U.hoje()).treino_id).length);
  await pag.click('[data-a=tr-concluir]'); await pag.click('form[data-form="tr-fim"] button[type=submit]'); await pag.click('[data-a=tr-rotina-sim]');
  assert.equal(await pag.evaluate(() => T.prescricao(T.treinoDoDia(N.U.hoje()).treino_id).length), n - 1);
  assert.deepEqual(await rotina(pag), antes); assert.deepEqual(erros, []); await ctx.close();
});
