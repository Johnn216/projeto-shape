// Falha 8D1 da auditoria: com duas abas abertas, o que uma marca não pode ser coberto pela fila atrasada da outra.
// Precisa do navegador de verdade: é ele que leva a gravação de uma aba à outra com atraso. O sorteio de testes/dois-aparelhos.test.js imita esse atraso.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa');

let nav; const servidores = [];
test.before(async () => { nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await Promise.all(servidores.map(s => s.fechar())); });

const PERFIL = {usuario_id: 'conta-1', nome_exibicao: null, altura_cm: 178, data_nascimento: '1995-06-15', sexo_biologico_id: null, criado_em: '2026-12-01T00:00:00Z', atualizado_em: '2026-12-01T00:00:00Z'};
async function duasAbas() {
  const nuvem = criar(), s = await iniciar(nuvem.troca); servidores.push(s); nuvem.tab.tb_perfil = [PERFIL];
  const ctx = await nav.newContext({viewport: {width: 360, height: 740}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), erros = []; ctx.setDefaultTimeout(20000);
  await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort()); await nuvem.liga(ctx, 'conta-1');
  const abre = async () => { const p = await ctx.newPage(); p.on('pageerror', e => erros.push(e.message)); await p.goto(s.url); await p.waitForFunction(() => window.N && window.N.estado.baixou && !window.N.pendentes()); return p; };
  const a = await abre(), b = await abre();
  const la = () => (nuvem.tab.tb_medicao || []).map(x => x.valor).sort((x, y) => x - y);
  // espera tudo subir e confere que as duas abas e o banco têm as mesmas linhas
  const confere = async valores => {
    nuvem.volta(ctx); for (let i = 0; i < 3; i++) for (const p of [a, b]) await p.evaluate(async () => { await window.N.enviar(); await window.N.baixar(); });
    await Promise.all([a, b].map(p => p.waitForFunction(() => !window.N.pendentes()))); assert.deepEqual(la(), valores, 'no banco');
    for (const p of [a, b]) assert.deepEqual(await p.evaluate(() => window.N.linhas('tb_medicao').map(x => x.valor).sort((x, y) => x - y)), valores, 'na tela'); assert.deepEqual(erros, []); await ctx.close(); };
  return {nuvem, ctx, a, b, confere};
}
// Anota medidas de peso, uma por dia, e segura a aba ocupada por "trava" ms na mesma tarefa: a gravação dela só chega às outras depois.
const anota = (p, valores, trava, pausa) => p.evaluate(async ([vs, ms, pausa]) => {
  for (const v of vs) { window.N.grava('tb_medicao', {medicao_id: window.N.U.uuid(), indicador_id: 'peso_kg', data_medicao: window.N.U.addDias('2026-12-20', -v), valor: v, registrada_em: window.N.U.agora()}); if (pausa) await new Promise(ok => setTimeout(ok, pausa)); }
  await null; await null; const ate = performance.now() + ms; while (performance.now() < ate) { /* ocupada */ }
}, [valores, trava || 0, pausa || 0]);

test('aba travada logo depois de anotar sem internet não apaga o que a outra anotou, nem perde o seu', async () => {
  const {nuvem, ctx, a, b, confere} = await duasAbas(); nuvem.cai(ctx);
  for (let i = 0; i < 3; i++) { const v = i * 10; await Promise.all([anota(a, [v + 1, v + 2], 1200), (async () => { await new Promise(ok => setTimeout(ok, 200)); await anota(b, [v + 3, v + 4, v + 5], 0, 150); })()]); }
  await confere([0, 10, 20].flatMap(v => [1, 2, 3, 4, 5].map(i => v + i)));
});

test('as duas anotando enquanto a internet volta e as duas enviam e baixam: nada some', async () => {
  const {nuvem, ctx, a, b, confere} = await duasAbas(), todos = []; nuvem.demora = () => Math.random() * 40;
  for (let i = 0; i < 6; i++) { const v = 1 + i * 10; nuvem.cai(ctx); await anota(a, [v], 0); await anota(b, [v + 1], 0); nuvem.volta(ctx);
    const sinc = p => p.evaluate(async () => { window.dispatchEvent(new Event('online')); await Promise.all([window.N.enviar(), window.N.baixar()]); });
    await Promise.all([sinc(a), sinc(b), anota(a, [v + 2, v + 3, v + 4], 0, 25), anota(b, [v + 5, v + 6, v + 7], 0, 25)]); for (let j = 0; j < 8; j++) todos.push(v + j); }
  await confere(todos);
});
