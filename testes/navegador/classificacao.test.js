// Classificação na aba Evolução: oito semanas de treino viram classe, nível de força e recordes na tela (nada vai para o banco).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');

let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

for (const [nome, tela] of [['celular', {width: 360, height: 780}], ['computador', {width: 1920, height: 1080}]]) test('Evolução mostra quem avança, o nível de força com a fonte e os recordes: ' + nome, async () => {
  const ctx = await nav.newContext({viewport: tela, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo'}), pag = await ctx.newPage(), erros = [];
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname !== '127.0.0.1' ? r.abort() : u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
  await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')});
  await pag.goto(srv.url); await pag.waitForSelector(PRIMEIRO);
  await monta(pag, {peso_kg: 80, peso_meta_kg: 76, altura_cm: 178, data_nascimento: '1995-06-15'}); await pag.waitForSelector('#tabs:not([hidden])');
  await pag.click('#tabs a[href="#evolucao"]'); await pag.click('[data-a="ev-sec"][data-v="niveis"]'); await pag.waitForSelector('[data-cl="niveis"]');
  assert.equal(await pag.locator('[data-v="classes"].ev-sb').count(), 0, 'sem treino não há classe');
  await pag.evaluate(() => {
    const N = window.N, T = window.T, U = N.U, ex = (nome, equip) => { const e = N.linhas('tb_exercicio').find(x => x.nome === nome) || {exercicio_id: U.uuid(), nome, tipo_equipamento_id: equip, eh_composto: true}; N.grava('tb_exercicio', e); return e.exercicio_id; };
    N.grava('tb_perfil', Object.assign({}, N.linhas('tb_perfil')[0], {sexo_biologico_id: 'masculino'}));
    const ids = [ex('Agachamento com barra', 'barra'), ex('Supino reto com barra', 'barra'), ex('Prancha')];
    for (let i = 0; i < 8; i++) { const d = U.addDias(U.hoje(), -49 + i * 7), sid = U.uuid();
      N.grava('tb_sessao', {sessao_id: sid, treino_id: T.treinos()[0].treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'});
      [[120 + 2.5 * i, 6], [80, 8], [0, 60]].forEach((s, k) => { const se = U.uuid(); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: ids[k], ordem: k + 1}); N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: s[0], repeticoes: s[1], concluida_em: d + 'T10:10:00Z'}); }); }
    window.__app.render(true);
  });
  await pag.click('[data-a="ev-sec"][data-v="classes"]'); await pag.click('[data-a="ev-sec"][data-v="recordes"]'); await pag.waitForSelector('[data-cl="classes"]');
  const item = n => pag.locator('[data-cl="classes"] .item', {hasText: n}).textContent();
  assert.match(await item('Agachamento com barra'), /Avançando/);
  assert.match(await item('Supino reto com barra'), /Parado/);
  const niv = await pag.locator('[data-cl="niveis"]').textContent();
  assert.match(niv, /Agachamento\s*Intermediário/);                          // 137,5 x 6 = 165 kg, 2,06 vezes o peso
  assert.match(niv, /atletas de competição/); assert.match(niv, /van den Hoek/); assert.match(niv, /CC BY 4\.0/);
  const rec = pag.locator('[data-cl="recordes"] details', {hasText: 'Agachamento com barra'});
  await rec.locator('summary').click();
  assert.match(await rec.textContent(), /Volume da série137,5 kg × 6 \(825 kg\)/);
  await pag.evaluate(() => { window.AJ.treino.definir({unidade: 'lb'}); window.__app.render(true); });
  const lb = await pag.locator('[data-cl]').allTextContents().then(x => x.join(' '));
  assert.match(lb, /Máxima estimada de 364 lb \(303,1 lb × 6/); assert.match(lb, /Próximo nível: avançado, com \d+ lb/); assert.doesNotMatch(lb, /\d kg/);
  assert.ok(await pag.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), 'sem rolagem lateral');
  assert.deepEqual(erros, []);
  await ctx.close();
});
