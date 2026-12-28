// Medidas completas (Corpo) e o cartão "Seus dados" (Ajustes) num navegador de verdade, no modo demonstração.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');

let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(tela) {
  const ctx = await nav.newContext({viewport: tela || {width: 360, height: 780}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', acceptDownloads: true}), pag = await ctx.newPage(), erros = [], fora = [];
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === '127.0.0.1') return u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); fora.push(u.hostname); return r.abort(); });
  await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')}); await pag.goto(srv.url); await pag.waitForSelector('form[data-form="inicio"]');
  await pag.fill('#i-peso', '82.5'); await pag.fill('#i-meta', '76'); await pag.fill('#i-altura', '178'); await pag.fill('#i-nasc', '1995-06-15'); await pag.selectOption('#i-sexo', 'masculino');
  await pag.locator('form[data-form="inicio"] button').first().click(); await pag.waitForSelector('#tabs:not([hidden])');
  return {ctx, pag, erros, fora};
}
const vai = async (pag, nome) => { await pag.evaluate(n => { location.hash = n; }, nome); await pag.waitForFunction(n => document.querySelector('#app').dataset.tela === n, nome); };
const aviso = (pag, re) => pag.waitForFunction(r => new RegExp(r).test(document.querySelector('#toast').textContent), re.source);
const semTransbordo = pag => pag.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const conta = (pag, t) => pag.evaluate(x => window.N.linhas(x).length, t);
const HEVY = Buffer.from('title,start_time,end_time,description,exercise_title,superset_id,exercise_notes,set_index,set_type,weight_kg,reps,distance_km,duration_seconds,rpe\n' +
  ['Treino <b>A</b>,"6 Sep 2026, 18:00","6 Sep 2026, 19:05",,Bench Press (Barbell),,,0,normal,80,8,,,8', 'Treino <b>A</b>,"6 Sep 2026, 18:00","6 Sep 2026, 19:05",,Plank,,,0,normal,,,,90,', 'Treino <b>A</b>,"6 Sep 2026, 18:00","6 Sep 2026, 19:05",,Movimento <i>Raro</i>,,,0,normal,10,10,,,', 'B,"8 Sep 2026, 18:00","8 Sep 2026, 19:05",,Running,,,0,normal,,,5,1800,'].join('\n') + '\n');
const STRONG = Buffer.from('Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2026-03-02 07:05:00,Peito,1h 5m,Squat (Barbell),1,100,5,0,0,,,\n');
async function escolhe(pag, nome, corpo) { const [fc] = await Promise.all([pag.waitForEvent('filechooser'), pag.click('[data-dd=arquivo]')]); await fc.setFiles({name: nome, mimeType: 'text/csv', buffer: corpo}); }

test('medidas: 14 com fita e a gordura digitada, em outro dia, com gráfico, correção e exclusão', async () => {
  const {ctx, pag, erros} = await abre(); await vai(pag, 'corpo'); await pag.click('[data-a=cp-med]'); await pag.waitForSelector('form[data-form="cp-medidas"]');
  assert.equal(await pag.locator('form[data-form="cp-medidas"] [data-ind]').count(), 15); assert.equal(await pag.locator('#cp-m-braco_cm').count(), 0, 'braço e coxa sem lado não são mais pedidos'); assert.ok(await semTransbordo(pag));
  const salva = () => pag.click('form[data-form="cp-medidas"] button[type=submit]');
  await pag.fill('#cp-md', '2026-12-01'); await pag.locator('#cp-md').dispatchEvent('change'); await pag.fill('#cp-m-braco_esquerdo_cm', '36,5'); await pag.fill('#cp-m-gordura_pct', '19,5'); await salva(); await aviso(pag, /Medidas de 01\/12 salvas/);
  await pag.fill('#cp-m-braco_esquerdo_cm', '37'); await salva(); await aviso(pag, /Medidas salvas/);
  assert.deepEqual(await pag.evaluate(() => window.T.medicoes('braco_esquerdo_cm').map(m => [m.data_medicao, +m.valor])), [['2026-12-01', 36.5], ['2026-12-28', 37]]);
  assert.match(await pag.locator('.crp-m').textContent(), /19,5%\s*gordura informada/);
  await pag.selectOption('#cp-mv', 'braco_esquerdo_cm'); assert.match(await pag.locator('.crp-m svg.graf').getAttribute('aria-label'), /Braço esquerdo de 01\/12 a 28\/12: de 36,5 para 37,0 cm/); assert.match(await pag.locator('.crp-mvd').textContent(), /\+0,5 cm/);
  // valor impossível: nada é gravado pela metade e o que foi digitado continua na tela
  await pag.fill('#cp-m-cintura_cm', '900'); await pag.fill('#cp-m-peito_cm', '100'); await salva(); await aviso(pag, /Cintura fora da faixa/);
  assert.equal(await pag.inputValue('#cp-m-peito_cm'), '100'); assert.equal(await pag.evaluate(() => window.T.medicoes('peito_cm').length), 0);
  await pag.click('[data-a=cp-mrm][data-v="2026-12-01"]'); assert.equal(await pag.evaluate(() => window.T.medicoes('gordura_pct').length), 0);
  await pag.click('[data-a=cp-mdes]'); assert.equal(await pag.evaluate(() => window.T.medicoes('gordura_pct').length + window.T.medicoes('braco_esquerdo_cm').length), 3);
  assert.ok(await semTransbordo(pag)); assert.deepEqual(erros, []); await ctx.close();
});

test('importar do Hevy: prévia, gravação, nada repetido e desfazer', async () => {
  const {ctx, pag, erros, fora} = await abre(), exAntes = await conta(pag, 'tb_exercicio'); await vai(pag, 'ajustes');
  await escolhe(pag, 'workouts.csv', HEVY); await pag.waitForSelector('#dd-janela[open]'); const txt = await pag.locator('#dd-janela').textContent();
  assert.match(txt, /Importar do Hevy/); assert.match(txt, /2\s*treinos/); assert.match(txt, /4\s*séries/); assert.match(txt, /Movimento <i>Raro<\/i>/, 'nome do arquivo aparece como texto'); assert.equal(await conta(pag, 'tb_sessao'), 0, 'a prévia não grava'); assert.ok(await semTransbordo(pag));
  await pag.click('#dd-janela details summary'); await pag.locator('#dd-janela .dd-ex', {hasText: 'Movimento'}).locator('select[data-dd-grupo]').selectOption('costas');
  await pag.click('[data-dd=importar]'); await aviso(pag, /2 treinos importados/); assert.equal(await conta(pag, 'tb_sessao'), 2); assert.equal(await conta(pag, 'tb_serie'), 4);
  assert.equal(await pag.evaluate(() => { const e = window.N.linhas('tb_exercicio').find(x => /Raro/.test(x.nome)); return window.T.musculos(e.exercicio_id)[0].grupo_muscular_id; }), 'costas');
  for (const a of ['hoje', 'treino', 'corpo', 'dieta', 'evolucao', 'plano', 'ajustes']) { await vai(pag, a); assert.equal(await pag.locator('#app', {hasText: 'Algo deu errado'}).count(), 0, a + ' quebrou com treino sem rotina'); }
  await escolhe(pag, 'workouts.csv', HEVY); await pag.waitForSelector('#dd-janela[open]'); assert.match(await pag.locator('#dd-janela').textContent(), /Nada novo/); assert.equal(await pag.locator('[data-dd=importar]').count(), 0); await pag.click('#dd-janela [data-dd=fechar]');
  await pag.waitForTimeout(100); await pag.clock.runFor(1500); await pag.reload(); await pag.waitForSelector('#tabs:not([hidden])'); await vai(pag, 'ajustes'); assert.equal(await conta(pag, 'tb_sessao'), 2, 'continua depois de reabrir');
  await pag.click('[data-dd=desfazer]'); assert.equal(await conta(pag, 'tb_sessao'), 2, 'o primeiro toque só pergunta'); await pag.click('[data-dd=desfazer]'); await aviso(pag, /Importação desfeita/);
  assert.deepEqual([await conta(pag, 'tb_sessao'), await conta(pag, 'tb_serie'), await conta(pag, 'tb_exercicio')], [0, 0, exAntes]); assert.equal(await pag.locator('[data-dd=desfazer]').count(), 0);
  assert.deepEqual(erros, []); assert.deepEqual(fora, []); await ctx.close();
});

test('Strong antigo: só importa depois de dizer a unidade; arquivo estranho é recusado', async () => {
  const {ctx, pag, erros} = await abre({width: 1920, height: 1080}); await vai(pag, 'ajustes');
  await escolhe(pag, 'fotos.csv', Buffer.from('a,b\n1,2\n')); await aviso(pag, /Não reconheci este arquivo/); assert.equal(await pag.locator('#dd-janela[open]').count(), 0);
  await escolhe(pag, 'strong.csv', STRONG); await pag.waitForSelector('#dd-janela[open]'); assert.equal(await pag.locator('[data-dd=importar]').isDisabled(), true);
  await pag.click('[data-dd=unidade][data-v=lb]'); assert.equal(await pag.locator('[data-dd=importar]').isDisabled(), false); await pag.click('[data-dd=importar]'); await aviso(pag, /1 treino importado/);
  assert.equal(await pag.evaluate(() => +window.N.linhas('tb_serie')[0].carga_kg), 45.36); assert.deepEqual(erros, []); await ctx.close();
});

test('planilhas de treinos e medidas são baixadas e abrem com acento', async () => {
  const {ctx, pag, erros} = await abre(); await vai(pag, 'ajustes'); await pag.click('[data-dd=treinos]'); await aviso(pag, /Nenhuma série feita/);
  await escolhe(pag, 'workouts.csv', HEVY); await pag.click('[data-dd=importar]'); await aviso(pag, /importados/);
  const baixa = async s => { const [b] = await Promise.all([pag.waitForEvent('download'), pag.click(s)]); return {nome: b.suggestedFilename(), txt: fs.readFileSync(await b.path(), 'utf8')}; };
  const t = await baixa('[data-dd=treinos]'); assert.equal(t.nome, 'shape-treinos-2026-12-28.csv'); assert.equal(t.txt.charCodeAt(0), 0xfeff); assert.match(t.txt, /Repetições/); assert.match(t.txt, /2026-09-06 18:00:00/); assert.equal(t.txt.trim().split('\r\n').length, 5);
  const m = await baixa('[data-dd=medidas]'); assert.equal(m.nome, 'shape-medidas-2026-12-28.csv'); assert.match(m.txt, /Data;Peso \(kg\)\r\n2026-12-28;82,5/);
  assert.match((await baixa('[data-a=backup]')).nome, /\.json$/); assert.deepEqual(erros, []); await ctx.close();
});
