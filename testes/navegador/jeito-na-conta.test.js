// O jeito de cada um segue a conta: dois aparelhos ligados ao mesmo banco de mentira, com e sem a tabela da migração 019.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa'), {monta} = require('./conta');
const TAB = 'tb_preferencia_tela';
let nav; test.before(async () => { nav = await chromium.launch(); }); const abertos = []; test.after(async () => { await nav.close(); for (const s of abertos) await s.fechar().catch(() => {}); });

async function cena(faltam) {
  const nuvem = criar({faltam: faltam || []}), srv = await iniciar(nuvem.troca, {fechadas: true}), erros = [], ctxs = []; abertos.push(srv);
  return {nuvem, fim: async () => { for (const c of ctxs) await c.close(); await srv.fechar(); assert.deepEqual(erros, []); },
    aparelho: async novo => {
      const ctx = await nav.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}); ctxs.push(ctx); ctx.setDefaultTimeout(10000); await nuvem.liga(ctx, 'ana');
      await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort()); const p = await ctx.newPage(); p.on('pageerror', e => erros.push(e.message)); await p.goto(srv.url); if (novo) await monta(p); await p.waitForSelector('#tabs:not([hidden])'); return p;
    }};
}
const espera = async (f, o) => { for (let i = 0; i < 80; i++) { if (f()) return; await new Promise(ok => setTimeout(ok, 100)); } assert.fail(o); };

test('aparelho novo abre com a ordem, a aparência e o modo foco escolhidos no outro', async () => {
  const c = await cena(), a = await c.aparelho(true); await a.evaluate(() => { TEMA.definir({cor: 'lima', modo: 'escuro'}, true); JT.definir({hoje_ordem: ['calorias', 'semana', '-cardio'], treino_foco: true}); });
  const linha = () => (c.nuvem.tab[TAB] || [])[0] || {}; await espera(() => (linha().aparencia || {}).cor === 'lima' && linha().treino_foco && linha().hoje_ordem, 'as escolhas não subiram');
  const b = await c.aparelho(); await b.waitForFunction(() => TEMA.ler().cor === 'lima' && TEMA.ler().modo === 'escuro' && JT.foco() && JT.doHoje().vis[0] === 'calorias');
  assert.equal(await b.locator('[data-sec=cardio]').count(), 0); await b.evaluate(() => TEMA.definir({cor: 'rosa'}, true)); await espera(() => linha().aparencia.cor === 'rosa', 'a troca não subiu');
  await a.evaluate(() => N.baixarTudo()); assert.equal(await a.evaluate(() => TEMA.ler().cor), 'lima', 'quem já escolheu neste aparelho continua com a cor dele'); await c.fim();
});

test('sem a tabela no banco tudo funciona no aparelho, e sobe quando ela aparece', async () => {
  const c = await cena([TAB]), a = await c.aparelho(true); await a.evaluate(() => JT.definir({tom: 'direto', treino_foco: true})); await a.waitForTimeout(1500);
  assert.equal(await a.evaluate(() => N.pendentes()), 0, 'nada fica preso na fila'); await a.reload(); await a.waitForSelector('#tabs:not([hidden])'); assert.deepEqual(await a.evaluate(() => [JT.ler().tom, JT.foco()]), ['direto', true]);
  c.nuvem.o.faltam = []; await a.reload(); await a.waitForSelector('#tabs:not([hidden])'); await espera(() => ((c.nuvem.tab[TAB] || [])[0] || {}).tom === 'direto', 'a escolha não subiu');
  assert.deepEqual(await a.evaluate(() => [JT.ler().tom, JT.foco(), Object.keys(localStorage).filter(k => k.startsWith('ps2:jeito:')).length]), ['direto', true, 0]); await c.fim();
});

test('o que só este aparelho sabia sobe mesmo se outro já criou a linha com os valores de fábrica', async () => {
  const c = await cena([TAB]), b = await c.aparelho(true); await b.evaluate(() => JT.definir({tom: 'direto', treino_foco: true})); await b.waitForTimeout(800);
  c.nuvem.o.faltam = []; c.nuvem.tab[TAB] = [{usuario_id: 'ana', objetivo: 'forca', tom: 'parceiro', treino_foco: false, hoje_ordem: null, aparencia: null, criado_em: '2026-12-01T00:00:00Z', atualizado_em: '2026-12-01T00:00:00Z'}];
  await b.reload(); await b.waitForSelector('#tabs:not([hidden])'); const l = () => c.nuvem.tab[TAB][0]; await espera(() => l().tom === 'direto' && l().treino_foco, 'não subiu'); assert.equal(l().objetivo, 'forca'); await c.fim();
});
