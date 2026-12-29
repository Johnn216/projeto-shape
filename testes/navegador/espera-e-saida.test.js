// Achados 8 e 11 da auditoria de dados: aparelho novo que não consegue buscar os dados tem saída, e sair da conta explica o que ainda não subiu.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa');

let nav; const servidores = [];
test.before(async () => { nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await Promise.all(servidores.map(s => s.fechar())); });

const PERFIL = {usuario_id: 'conta-1', nome_exibicao: null, altura_cm: 178, data_nascimento: '1995-06-15', sexo_biologico_id: null, criado_em: '2026-12-01T00:00:00Z', atualizado_em: '2026-12-01T00:00:00Z'};
async function abre(prepara, relogio) {
  const nuvem = criar(), s = await iniciar(nuvem.troca); servidores.push(s); nuvem.tab.tb_perfil = [PERFIL]; if (prepara) prepara(nuvem);
  const ctx = await nav.newContext({viewport: {width: 360, height: 740}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = [];
  ctx.setDefaultTimeout(9000); pag.on('pageerror', e => erros.push(e.message));
  await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  await nuvem.liga(ctx, 'conta-1'); if (relogio) await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')});
  await pag.goto(s.url);
  const texto = () => pag.locator('#app').textContent(), larga = () => pag.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  return {nuvem, ctx, pag, texto, fim: async () => { assert.equal(await larga(), 0); assert.deepEqual(erros, []); await ctx.close(); }};
}
const peso = pag => pag.evaluate(() => { window.N.grava('tb_medicao', {medicao_id: window.N.U.uuid(), indicador_id: 'peso_kg', data_medicao: window.N.U.hoje(), valor: 77, registrada_em: window.N.U.agora()}); });
const vaiAjustes = async pag => { await pag.waitForSelector('#h-peso_kg'); await pag.evaluate(() => { location.hash = 'ajustes'; }); await pag.waitForSelector('[data-a=sair]'); };

test('aparelho novo, uma leitura com erro: a tela explica e "Tentar de novo" resolve', async () => {
  const {nuvem, pag, texto, fim} = await abre(n => { n.quebra.tb_serie = 'erro'; });
  await pag.waitForSelector('[data-a=buscar]', {timeout: 60000}); assert.match(await texto(), /Não deu para buscar seus dados/); assert.match(await texto(), /continua guardado/);
  delete nuvem.quebra.tb_serie; await pag.click('[data-a=buscar]'); await pag.waitForSelector('#h-peso_kg'); assert.doesNotMatch(await texto(), /Buscando seus dados/); await fim();
});

test('aparelho novo, leitura que nunca responde: depois do prazo a tela oferece saída', async () => {
  const {pag, texto, fim} = await abre(n => { n.quebra.tb_serie = 'mudo'; }, true);
  await pag.waitForSelector('text=Buscando seus dados'); assert.equal(await pag.locator('[data-a=buscar]').count(), 0);
  await pag.clock.runFor(26000); await pag.waitForSelector('[data-a=buscar]'); assert.match(await texto(), /o servidor não respondeu/);
  await pag.click('[data-a=buscar]'); await pag.waitForSelector('text=Buscando seus dados'); await pag.clock.runFor(26000); await pag.waitForSelector('[data-a=buscar]'); await fim();
});

test('aparelho novo travado: dá para sair da conta e chegar ao login', async () => {
  const {pag, fim} = await abre(n => { n.quebra.tb_serie = 'erro'; }); await pag.waitForSelector('[data-a=buscar]', {timeout: 60000});
  await pag.click('[data-a=sair]'); await pag.click('[data-a=sair-sim]'); await pag.waitForSelector('form[data-form=login]'); await fim();
});

test('sair com tudo salvo e com internet: sai direto', async () => {
  const {pag, fim} = await abre(); await vaiAjustes(pag); await pag.waitForFunction(() => !window.N.pendentes()); await pag.click('[data-a=sair]'); await pag.waitForSelector('form[data-form=login]'); await fim();
});

test('sair logo depois de anotar: o registro sobe antes, sem pergunta', async () => {
  const {nuvem, pag, fim} = await abre(); await vaiAjustes(pag); await peso(pag); await pag.click('[data-a=sair]'); await pag.waitForSelector('form[data-form=login]');
  assert.deepEqual((nuvem.tab.tb_medicao || []).map(x => x.valor), [77]); await fim();
});

test('sair sem internet: avisa o que falta subir, "Ficar" volta, e o registro sobe na próxima entrada', async () => {
  const {nuvem, ctx, pag, texto, fim} = await abre(); await vaiAjustes(pag); await pag.waitForFunction(() => !window.N.pendentes()); nuvem.cai(ctx); await peso(pag); await pag.waitForFunction(() => window.N.estado.sinc === 'offline');
  await pag.click('[data-a=sair]'); await pag.waitForSelector('[role=alertdialog]'); const t = await texto();
  assert.match(t, /Sair sem internet\?/); assert.match(t, /1 registro ainda não subiu\. Ele fica guardado neste aparelho/); assert.match(t, /vai precisar de internet/);
  assert.equal(await pag.evaluate(() => document.activeElement.dataset.a), 'sair-nao', 'o foco cai na opção segura');
  await pag.click('[data-a=sair-nao]'); assert.equal(await pag.locator('[role=alertdialog]').count(), 0); assert.ok(await pag.evaluate(() => window.N.logado));
  await pag.click('[data-a=sair]'); await pag.click('[data-a=sair-sim]'); await pag.waitForSelector('form[data-form=login]'); assert.equal((nuvem.tab.tb_medicao || []).length, 0);
  nuvem.volta(ctx); await pag.evaluate(() => localStorage.setItem('falso:uid', 'conta-1')); await pag.reload(); await pag.waitForSelector('[data-a=sair]');
  await pag.waitForFunction(() => !window.N.pendentes()); assert.deepEqual(nuvem.tab.tb_medicao.map(x => x.valor), [77]); await fim();
});
