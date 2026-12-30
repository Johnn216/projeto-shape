// Lugares de treino no navegador: criar no treino do dia, trocar o que não dá para fazer, a carga que existe lá, voltar, e a mesma coisa em Ajustes.
// SHAPE_TELAS=pasta guarda as telas do celular.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {monta} = require('./conta');
let srv, nav;
test.before(async () => { srv = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null, {fechadas: true}); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });
async function abre(largura, aba) {
  const ctx = await nav.newContext({viewport: {width: largura || 390, height: 844}, deviceScaleFactor: 2, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = []; ctx.setDefaultTimeout(10000);
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort()); await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')});      // segunda-feira
  await pag.goto(srv.url); await monta(pag); await pag.evaluate(a => { location.hash = a; }, aba || 'treino'); return {ctx, pag, erros};
}
const foto = async (pag, nome) => { if (!process.env.SHAPE_TELAS) return; await pag.evaluate(() => document.querySelector('#toast').classList.remove('on')); await pag.waitForTimeout(150); await pag.screenshot({path: path.join(process.env.SHAPE_TELAS, nome + '.png')}); };
const cabe = async (pag, onde) => assert.deepEqual(await pag.evaluate(() => (document.documentElement.scrollWidth > innerWidth + 1 ? ['passa da tela'] : []).concat(Array.from(document.querySelectorAll('[data-lg]')).filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.right > innerWidth + 1 || r.height < (b.matches('.btn.sm,.lkb') ? 24 : 43)); }).map(b => b.dataset.lg + ' ' + b.innerText + ' ' + b.getBoundingClientRect().height))), [], onde);
const noTreino = pag => pag.evaluate(() => { const t = __app.E.ui.trTela, s = t && N.por('tb_sessao', t.sid); return s ? T.exDaSessao(s.sessao_id).map(e => e.exercicio_id) : RT.rascunho(N.U.hoje(), T.treinoDoDia(N.U.hoje()).treino_id).itens.map(i => i.se.exercicio_id); });
const rotina = pag => pag.evaluate(() => JSON.stringify(N.linhas('tb_treino_exercicio')));

test('no treino do dia: treinar em casa troca o que não dá, usa o peso que existe, e voltar para a academia desfaz', async () => {
  const {ctx, pag, erros} = await abre(320); await pag.waitForSelector('.sr-p'); const era = await rotina(pag), antes = await noTreino(pag);
  await pag.click('[data-a="tr-escolha"]'); await cabe(pag, 'painel'); await pag.click('.lg-pn [data-lg="novo"][data-v="casa"]'); await pag.waitForSelector('.lg-ed'); await pag.click('.lg-ed [data-lg="peso"][data-v="5"]'); await pag.click('.lg-ed [data-lg="peso"][data-v="10"]'); await cabe(pag, 'editor'); await foto(pag, '10-casa');
  assert.equal(await pag.evaluate(() => document.activeElement.dataset.v), '10', 'o teclado continua onde estava'); await pag.click('.lg-ed [data-lg="fecha"]'); await pag.click('[data-a="tr-escolha"]');
  const casa = await noTreino(pag); assert.notDeepEqual(casa, antes); assert.ok(await pag.evaluate(xs => xs.every(id => LU.daPara(LU.atual(), id)), casa), 'tudo dá para fazer em casa'); assert.match(await pag.locator('.trn').innerText(), /No lugar de/i); assert.equal(await rotina(pag), era, 'a rotina não muda'); await foto(pag, '11-treino-em-casa');
  await pag.click('[data-a="tr-escolha"]'); await pag.locator('.lg-pn [data-lg="ir"]', {hasText: 'Academia'}).click(); assert.deepEqual(await noTreino(pag), antes); assert.equal(await rotina(pag), era); assert.deepEqual(erros, []); await ctx.close();
});
test('treino que passou da meia-noite: mudar de lugar vale para ele', async () => {
  const {ctx, pag, erros} = await abre(); await pag.waitForSelector('.sr-p'); await pag.clock.setFixedTime(new Date('2026-12-28T23:30:00-03:00')); await pag.evaluate(() => { LU.novo('casa'); const r = RT.rascunho(N.U.hoje(), T.treinoDoDia(N.U.hoje()).treino_id); r.sessao.iniciada_em = new Date().toISOString(); RT.gravaRascunho(r); N.grava('tb_serie', Object.assign({}, RT.monta(N.por('tb_sessao', r.sessao.sessao_id)).itens[0].series[0], {carga_kg: 20, repeticoes: 8, concluida_em: new Date().toISOString()})); __app.render(true); });
  await pag.clock.setFixedTime(new Date('2026-12-29T00:10:00-03:00')); await pag.evaluate(() => __app.render(true)); await pag.waitForSelector('.sr-p'); const sid = await pag.evaluate(() => __app.E.ui.trTela && __app.E.ui.trTela.sid); assert.ok(sid, 'o treino continua aberto'); await pag.click('[data-a="tr-escolha"]'); await pag.locator('.lg-pn [data-lg="ir"]', {hasText: 'Casa'}).click();
  assert.deepEqual(await pag.evaluate(s => [LU.por(N.por('tb_sessao', s).lugar_id).nome, LU.atual().nome, N.por('tb_sessao', s).data_sessao], sid), ['Casa', 'Casa', '2026-12-28']); assert.deepEqual(erros, []); await ctx.close();
});
test('em Ajustes: criar, dar nome, marcar equipamentos e tirar, só com o teclado', async () => {
  const {ctx, pag, erros} = await abre(390, 'ajustes'), tecla = async (s, k) => { await pag.locator(s).focus(); await pag.keyboard.press(k || 'Enter'); }; await pag.click('[data-sec="lugares"] summary'); await pag.waitForSelector('[data-aj="lugares"]');
  await tecla('[data-lg="novo"][data-v="viagem"]'); await pag.waitForSelector('.lg-ed'); assert.equal(await pag.evaluate(() => LU.atual().nome), 'Academia', 'criar não muda onde a pessoa está');
  await pag.fill('[data-lgc="nome"]', 'Hotel <b>'); await pag.press('[data-lgc="nome"]', 'Tab'); await pag.waitForFunction(() => LU.todos().some(l => l.nome === 'Hotel <b>') && document.querySelector('[data-lgc="nome"]').defaultValue === 'Hotel <b>');      // espera a tela se refazer com o nome: um redesenho entre apertar e soltar a tecla engole o toque
  assert.equal(await pag.locator('.lg-a b b').count(), 0, 'nome entra como texto');
  await tecla('.lg-ed [data-lg="equip"][data-v="kettlebell"]', 'Space'); assert.equal(await pag.getAttribute('.lg-ed [data-lg="equip"][data-v="kettlebell"]', 'aria-pressed'), 'true'); assert.equal(await pag.evaluate(() => document.activeElement.dataset.v), 'kettlebell', 'o foco fica no botão'); await cabe(pag, 'ajustes'); await foto(pag, '12-ajustes');
  assert.deepEqual(await pag.evaluate(() => Array.from(document.querySelectorAll('[data-aj="lugares"] button, [data-aj="lugares"] input')).filter(e => !(e.innerText || '').trim() && !e.getAttribute('aria-label') && !(e.labels && e.labels.length)).length), 0, 'todo campo tem nome'); assert.deepEqual(await pag.evaluate(() => Array.from(document.querySelectorAll('[data-aj="lugares"] [aria-labelledby]')).filter(e => !document.getElementById(e.getAttribute('aria-labelledby'))).length), 0);
  await tecla('.lg-ed [data-lg="tira"]'); await tecla('.lg-ed [data-lg="tira"]'); assert.deepEqual(await pag.evaluate(() => LU.todos().map(l => l.nome)), ['Academia']); assert.deepEqual(erros, []); await ctx.close();
});
test('banco sem a migração 020: nada de lugares aparece', async () => {
  const {ctx, pag, erros} = await abre(); await pag.waitForSelector('.sr-p'); await pag.evaluate(() => { const era = N.tem; N.tem = t => t !== 'tb_lugar' && era(t); __app.render(true); }); await pag.click('[data-a="tr-escolha"]'); assert.equal(await pag.locator('[data-lg]').count(), 0); await pag.evaluate(() => { location.hash = 'ajustes'; }); await pag.waitForSelector('[data-sec="anilhas"]'); assert.equal(await pag.locator('[data-sec="lugares"]').count(), 0); assert.deepEqual(erros, []); await ctx.close();
});
