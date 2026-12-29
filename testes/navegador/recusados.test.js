// Achado 10 da auditoria de dados: o que o banco recusa aparece em palavras, e a pessoa decide se descarta.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa');

let nav; const servidores = [];
test.before(async () => { nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await Promise.all(servidores.map(s => s.fechar())); });

const PERFIL = {usuario_id: 'conta-1', nome_exibicao: null, altura_cm: 178, data_nascimento: '1995-06-15', sexo_biologico_id: null, criado_em: '2026-12-01T00:00:00Z', atualizado_em: '2026-12-01T00:00:00Z'};
// Conta em que o banco recusa toda medida nova (n medidas de peso).
async function abre(n) {
  const nuvem = criar({recusa: t => t === 'tb_medicao' && nuvem.recusando}), s = await iniciar(nuvem.troca); servidores.push(s); nuvem.recusando = true; nuvem.tab.tb_perfil = [PERFIL];
  const ctx = await nav.newContext({viewport: {width: 360, height: 740}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = [];
  ctx.setDefaultTimeout(15000); pag.on('pageerror', e => erros.push(e.message));
  await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  await nuvem.liga(ctx, 'conta-1'); await pag.goto(s.url); await pag.waitForSelector('#h-peso_kg'); await pag.waitForFunction(() => window.N.estado.baixou && !window.N.pendentes());
  await pag.evaluate(q => { for (let i = 0; i < q; i++) window.N.grava('tb_medicao', {medicao_id: window.N.U.uuid(), indicador_id: 'peso_kg', data_medicao: window.N.U.addDias('2026-12-20', -i), valor: 77 + i, registrada_em: window.N.U.agora()}); }, n);
  // duas tentativas: a primeira recusa por vínculo ainda pode se resolver sozinha
  await pag.waitForFunction(async q => { await window.N.enviar(); await window.N.baixar(); return window.N.estado.rejeitados === q; }, n, {polling: 300});
  const cartao = () => pag.locator('#recusados').textContent();
  return {nuvem, pag, cartao, fim: async () => { assert.equal(await pag.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0); assert.deepEqual(erros, []); await ctx.close(); }};
}

test('"Ver" na faixa leva à lista, com o registro em palavras e nada técnico', async () => {
  const {pag, cartao, fim} = await abre(1); await pag.click('[data-a=recus-ver]'); await pag.waitForSelector('#recusados'); const t = await cartao();
  assert.match(t, /1 registro não entrou/); assert.match(t, /Peso.*77.*kg.*20/); assert.doesNotMatch(t, /tb_|23503|undefined|null|vínculo/);
  assert.ok(await pag.evaluate(() => document.activeElement.closest('#recusados') !== null), 'o foco vai para a lista'); await fim();
});

test('descartar pede confirmação, "Voltar" não perde nada e confirmar limpa só o recusado', async () => {
  const {nuvem, pag, fim} = await abre(2); await pag.click('[data-a=recus-ver]'); await pag.click('[data-a=recus-descartar]');
  assert.match(await pag.locator('#recusados [role=alertdialog]').textContent(), /Descartar os 2 registros\?.*Não dá para desfazer/); assert.equal(await pag.evaluate(() => document.activeElement.dataset.a), 'recus-nao', 'o foco cai na opção segura');
  await pag.click('[data-a=recus-nao]'); assert.equal(await pag.evaluate(() => window.N.pendentes()), 2);
  await pag.click('[data-a=recus-descartar]'); await pag.click('[data-a=recus-sim]'); await pag.waitForFunction(() => !window.N.pendentes());
  assert.equal(await pag.locator('#recusados').count(), 0); assert.equal(await pag.locator('[data-a=recus-ver]').count(), 0); assert.equal(await pag.evaluate(() => window.N.linhas('tb_medicao').length), 0);
  assert.equal(nuvem.tab.tb_perfil.length, 1); await fim();
});

test('"Tentar de novo" com o banco aceitando: sobe tudo e a lista some', async () => {
  const {nuvem, pag, fim} = await abre(1); await pag.click('[data-a=recus-ver]'); nuvem.recusando = false; await pag.click('#recusados [data-a=sincronizar]');
  await pag.waitForFunction(() => !window.N.pendentes()); assert.deepEqual(nuvem.tab.tb_medicao.map(x => x.valor), [77]); await pag.waitForSelector('#recusados', {state: 'detached'}); await fim();
});

test('lista longa mostra oito e diz quantos faltam', async () => {
  const {pag, cartao, fim} = await abre(11); await pag.click('[data-a=recus-ver]'); await pag.waitForSelector('#recusados');
  assert.equal(await pag.locator('#recusados li').count(), 9); assert.match(await cartao(), /e mais 3/); await fim();
});
