// Registro do treino (funções 1 a 13) num navegador de verdade: do primeiro toque ao treino guardado no Histórico.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa');
const {PRIMEIRO, monta} = require('./conta');

const SEGUNDA = '2026-12-28T10:00:00-03:00';
let srv, nav; const abertos = [], servidores = [];
test.before(async () => { srv = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null); nav = await chromium.launch(); });
test.afterEach(async () => { for (const c of abertos.splice(0)) await c.close(); for (const s of servidores.splice(0)) await s.fechar(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(o) {
  o = o || {}; const ctx = await nav.newContext({viewport: o.tela || {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce'}); abertos.push(ctx);
  ctx.setDefaultTimeout(9000); let url = srv.url; if (o.nuvem) { const s = await iniciar(o.nuvem.troca); servidores.push(s); url = s.url; await o.nuvem.liga(ctx, 'conta-1'); }
  const pag = await ctx.newPage(), erros = []; pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error' && !/Failed to load|ERR_/.test(m.text())) erros.push(m.text()); });
  if (o.nuvem) await pag.clock.setFixedTime(new Date(SEGUNDA)); else await pag.clock.install({time: new Date(o.agora || SEGUNDA)});
  await pag.goto(url); await pag.waitForSelector(PRIMEIRO); await monta(pag, {peso_kg: 82.5, peso_meta_kg: 76, altura_cm: 178, data_nascimento: '1995-06-15'}); await pag.waitForSelector('#tabs:not([hidden])');
  if (o.antes) await pag.evaluate(o.antes, o.todos); await pag.evaluate(() => { location.hash = 'treino'; }); await pag.waitForSelector('.trn-nome, .col h2'); return {ctx, pag, erros, url};
}
// Uma semana atrás, os exercícios do primeiro treino (ou de todos) com 60 kg no máximo da faixa.
const passado = todos => { const U = N.U; T.treinos().slice(0, todos ? 9 : 1).forEach((tr, dia) => { const d = U.addDias(U.hoje(), dia - 7), sid = U.uuid(); N.grava('tb_sessao', {sessao_id: sid, treino_id: tr.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'});
  T.prescricao(tr.treino_id).forEach((te, i) => { const seid = U.uuid(); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: i + 1}); for (let k = 1; k <= te.series_alvo; k++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: k, tipo_serie_id: 'trabalho', carga_kg: 60, repeticoes: te.repeticoes_max, rir: 2, concluida_em: d + 'T10:30:00Z'}); }); }); };
const aviso = (pag, re) => pag.waitForFunction(r => new RegExp(r, 'i').test(document.querySelector('#toast').textContent), re.source);
const feita = pag => pag.click('[data-a=tr-feita]'), aberto = pag => pag.textContent('.exr.aberto .exr-t b'), mais = async pag => { if (!await pag.locator('.exr.aberto .exr-mais[open]').count()) await pag.click('.exr.aberto .exr-mais summary'); };
const painel = async (pag, k) => { const b = pag.locator(`.exr.aberto [data-a=tr-painel][data-v=${k}]`); if (await b.getAttribute('aria-expanded') !== 'true') await b.click(); };   // trocar ou anotar
const soma = async (pag, txt) => { await pag.click('[data-a=tr-extra]'); await pag.waitForSelector('.ex-pg .ex-p'); if (txt) { await pag.locator('.ex-pg input').first().fill(txt); await pag.clock.runFor(600).catch(() => {}); } const b = pag.locator('.ex-pg .ex-p').first(); await b.waitFor(); await b.click(); await aviso(pag, /entrou no treino/); await pag.waitForSelector('.ex-pg', {state: 'hidden'}); };
// Na última série o formulário do fim abre sozinho.
const conclui = async pag => { if (!await pag.locator('form[data-form="tr-fim"]').count()) await pag.click('[data-a=tr-concluir]'); await pag.click('form[data-form="tr-fim"] button[type=submit]'); await pag.waitForSelector('.trn-ok'); };
// O treino de hoje, na ordem, só com o que interessa conferir.
const hoje = pag => pag.evaluate(() => { const s = N.linhas('tb_sessao').filter(x => x.data_sessao === N.U.hoje()).pop(); if (!s) return null; const se = N.linhas('tb_sessao_exercicio').filter(x => x.sessao_id === s.sessao_id).sort((a, b) => a.ordem - b.ordem); return {s, itens: se.map(e => ({e, nome: N.por('tb_exercicio', e.exercicio_id).nome, series: N.linhas('tb_serie').filter(x => x.sessao_exercicio_id === e.sessao_exercicio_id).sort((a, b) => a.ordem - b.ordem)}))}; });

test('treino completo com supersérie, drop e exercício por tempo, do primeiro toque ao Histórico', async () => {
  const {pag, erros} = await abre({antes: passado}); const nomes = await pag.locator('.exr-t b').allTextContents();
  await mais(pag); await pag.click('[data-a=tr-junta]'); await aviso(pag, /Supersérie montada/);
  assert.equal(await aberto(pag), nomes[0]); await feita(pag); assert.equal(await aberto(pag), nomes[1], 'o par vem logo depois'); assert.equal(await pag.locator('#timer.on').count(), 0, 'sem descanso no meio da volta');
  await feita(pag); assert.equal(await aberto(pag), nomes[0], 'volta ao primeiro'); assert.equal(await pag.locator('#timer.on').count(), 1, 'descanso no fim da volta'); await pag.click('[data-a=tr-t-pular]');
  while ([nomes[0], nomes[1]].includes(await aberto(pag))) await feita(pag);
  assert.equal(await aberto(pag), nomes[2]); for (let i = 0; i < 2; i++) await feita(pag); await pag.click('[data-a=tr-drop]'); await feita(pag);
  assert.match(await pag.textContent('.sr-p .sr-rot'), /drop/i); assert.equal(await pag.locator('#timer.on').count(), 0, 'o drop vem sem descanso'); await feita(pag);
  await soma(pag, 'prancha'); const un = await pag.textContent('.sr-p'); assert.match(un, /segundos/i); await pag.fill('.sr-p [data-tr=t]', '45'); await feita(pag); await conclui(pag);
  const t = await hoje(pag); assert.ok(t.s.concluida_em); const [a, b, c] = t.itens, p = t.itens[t.itens.length - 1];
  assert.ok(a.e.grupo_superserie && a.e.grupo_superserie === b.e.grupo_superserie); assert.ok(a.series.every(s => s.concluida_em)); assert.ok(b.series.every(s => s.concluida_em));
  const d = c.series.find(s => s.tipo_serie_id === 'drop'), n = c.series.filter(s => s.tipo_serie_id === 'trabalho' && s.concluida_em).pop(); assert.ok(d && d.concluida_em && d.carga_kg < n.carga_kg, 'drop com menos carga');
  assert.match(p.nome, /prancha/i); assert.equal(p.series[0].tempo_segundos, 45); assert.equal(p.series[0].repeticoes, null);
  await pag.evaluate(() => { location.hash = 'historico'; }); await pag.waitForFunction(() => /Push/i.test(document.querySelector('#app').textContent)); assert.deepEqual(erros, []);
});

test('fechar o app no meio e voltar: séries, tipo escolhido, supersérie e exercício somado continuam', async () => {
  const {pag, erros} = await abre({antes: passado}); await mais(pag); await pag.click('[data-a=tr-junta]'); await feita(pag); await soma(pag, 'prancha'); const antes = await hoje(pag);
  await pag.reload(); await pag.waitForSelector('.trn-nome'); assert.deepEqual(await hoje(pag), antes); assert.equal(await pag.locator('.exr.sup, .exr.sup-fim').count(), 2); assert.match(await pag.textContent('#app'), /Prancha/); assert.match(await pag.textContent('.trn-sub'), /min/);
  await feita(pag); assert.equal((await hoje(pag)).itens.reduce((n, i) => n + i.series.filter(s => s.concluida_em).length, 0), 2); assert.deepEqual(erros, []);
});

test('concluir sem internet e sincronizar depois: nada se perde e nada se repete', async () => {
  const nuvem = criar(), {ctx, pag, erros} = await abre({nuvem}); await pag.waitForFunction(() => !N.pendentes()); nuvem.cai(ctx); await ctx.setOffline(true);
  await pag.fill('.sr-p [data-tr=c]', '50'); await pag.fill('.sr-p [data-tr=r]', '8'); await feita(pag); await feita(pag); await conclui(pag); assert.equal((nuvem.tab.tb_sessao || []).length, 0); assert.ok(await pag.evaluate(() => N.pendentes()) > 0);
  const t = await hoje(pag); nuvem.volta(ctx); await ctx.setOffline(false); await pag.evaluate(() => window.dispatchEvent(new Event('online'))); await pag.waitForFunction(() => !N.pendentes(), null, {timeout: 15000});
  assert.equal(nuvem.tab.tb_sessao.length, 1); assert.ok(nuvem.tab.tb_sessao[0].concluida_em); const feitas = nuvem.tab.tb_serie.filter(s => s.concluida_em); assert.deepEqual(feitas.map(s => [s.carga_kg, s.repeticoes]), [[50, 8], [50, 10]]);
  assert.equal(new Set(nuvem.tab.tb_serie.map(s => s.serie_id)).size, nuvem.tab.tb_serie.length); assert.equal(nuvem.tab.tb_sessao_exercicio.length, t.itens.length); assert.deepEqual(erros, []);
});

test('banco sem as tabelas novas: o treino de sempre funciona e nenhuma coluna nova é enviada', async () => {
  const nuvem = criar({faltam: ['tb_treino_serie', 'tb_tipo_registro', 'tb_preferencia_treino']}), {pag, erros} = await abre({nuvem}); assert.equal(await pag.locator('[data-a=tr-livre], [data-a=tr-drop], [data-a=tr-junta], [data-tr=medida], [data-tr=notadia]').count(), 0);
  await pag.click('[data-a=tr-tipo]'); assert.deepEqual(await pag.locator('[data-a=tr-tipo-v]').evaluateAll(l => l.map(b => b.dataset.v)), ['trabalho', 'aquecimento']); await pag.click('[data-a=tr-tipo]');
  await pag.fill('.sr-p [data-tr=c]', '50'); await pag.fill('.sr-p [data-tr=r]', '8'); await feita(pag); await conclui(pag); await pag.waitForFunction(() => !N.pendentes());
  for (const k of ['pausa_segundos', 'pausada_em', 'nome']) assert.ok(!(k in nuvem.tab.tb_sessao[0]), k); for (const k of ['tempo_segundos', 'distancia_m']) assert.ok(nuvem.tab.tb_serie.every(s => !(k in s)), k); assert.ok(nuvem.tab.tb_sessao_exercicio.every(s => !('grupo_superserie' in s) && !('observacao' in s))); assert.deepEqual(erros, []);
});

test('treino livre: começa sem rotina, soma exercício, conclui e aparece no Histórico com o nome dado', async () => {
  const {pag, erros} = await abre(); await pag.click('[data-a=tr-escolha]'); await pag.click('[data-a=tr-livre]'); assert.match(await pag.textContent('.trn-nome'), /Treino livre/i);
  await soma(pag, 'agachamento'); await pag.fill('.sr-p [data-tr=c]', '80'); await pag.fill('.sr-p [data-tr=r]', '5'); await feita(pag); await pag.click('[data-a=tr-escolha]'); await pag.fill('#tr-nome', 'Treino da viagem'); await pag.press('#tr-nome', 'Tab'); await conclui(pag);
  const t = await hoje(pag); assert.equal(t.s.treino_id, null); assert.equal(t.s.nome, 'Treino da viagem'); assert.ok(t.s.concluida_em); assert.equal(await pag.locator('[data-a=tr-rotina-sim]').count(), 0);
  await pag.evaluate(() => { location.hash = 'historico'; }); await pag.waitForFunction(() => /Treino da viagem/.test(document.querySelector('#app').textContent)); assert.deepEqual(erros, []);
});

test('tipo da série: tocar no número escolhe; aquecimento fica fora do volume e do recorde', async () => {
  const {pag, erros} = await abre({antes: passado}); await pag.click('[data-a=tr-tipo]'); await pag.click('[data-a=tr-tipo-v][data-v=aquecimento]'); await pag.fill('.sr-p [data-tr=c]', '200'); await feita(pag);
  let t = await hoje(pag); assert.equal(t.itens[0].series[0].tipo_serie_id, 'aquecimento'); assert.equal(await pag.evaluate(id => T.resumoSessao(N.por('tb_sessao', id)).volume, t.s.sessao_id), 0); assert.equal(await pag.evaluate(id => CL.recordesDoTreino(id).length, t.s.sessao_id), 0); assert.equal(await pag.locator('.sr-rec').count(), 0);
  await pag.click('[data-a=tr-tipo]'); await pag.click('[data-a=tr-tipo-v][data-v=falha]'); await feita(pag); t = await hoje(pag); assert.equal(t.itens[0].series[1].tipo_serie_id, 'falha'); assert.equal(t.itens[0].series[1].rir, 0); assert.ok(await pag.evaluate(id => T.resumoSessao(N.por('tb_sessao', id)).volume, t.s.sessao_id) > 0); assert.deepEqual(erros, []);
});

test('recorde: o aviso diz qual caiu, a série fica marcada e some se for corrigida para menos', async () => {
  const {pag, erros} = await abre({antes: passado}); await pag.fill('.sr-p [data-tr=c]', '70'); await pag.fill('.sr-p [data-tr=r]', '10'); await feita(pag); await aviso(pag, /Recorde! Maior carga: 70 kg/); assert.equal(await pag.locator('.sr-l .rc').count(), 1);
  await pag.locator('.sr-l.ok').first().click(); await pag.fill('.sr-p [data-tr=c]', '40'); await feita(pag); assert.equal(await pag.locator('.sr-l .rc').count(), 0); assert.deepEqual(erros, []);
});

test('trocar por qualquer exercício, tirar e desfazer, e mudar a ordem: série feita não se perde', async () => {
  const {pag, erros} = await abre({antes: passado}), nomes = await pag.locator('.exr-t b').allTextContents(); await feita(pag); await painel(pag, 'trocar'); await pag.click('[data-a=tr-trocar]'); await pag.waitForSelector('.ex-pg .ex-p'); await pag.locator('.ex-pg input').first().fill('crucifixo'); await pag.clock.runFor(600); await pag.locator('.ex-pg .ex-p').first().click(); await pag.waitForSelector('.ex-pg', {state: 'hidden'});
  let t = await hoje(pag); assert.equal(t.itens[0].nome, nomes[0]); assert.equal(t.itens[0].series.filter(s => s.concluida_em).length, 1); assert.match(t.itens[1].nome, /crucifixo/i); assert.equal(t.itens[1].series.length, 3, 'as séries que faltavam');
  await pag.locator('.exr-cab').first().click(); await mais(pag); await pag.click('.exr.aberto [data-a=tr-extra-rm]'); assert.equal((await hoje(pag)).itens.some(i => i.nome === nomes[0]), false); await pag.click('[data-a=tr-desfaz]'); t = await hoje(pag); assert.equal(t.itens[0].nome, nomes[0]); assert.equal(t.itens[0].series.filter(s => s.concluida_em).length, 1);
  if (await aberto(pag) !== nomes[0]) await pag.locator('.exr-cab').first().click(); await mais(pag); await pag.click('.exr.aberto [data-a=tr-desce]'); t = await hoje(pag); assert.equal(t.itens[1].nome, nomes[0]); assert.deepEqual(t.itens.map(i => i.e.ordem), t.itens.map((_, i) => i + 1)); assert.deepEqual(erros, []);
});

test('notas: a do dia fica no treino, a do exercício volta na próxima vez, e as duas saem escapadas', async () => {
  const {pag, erros} = await abre({antes: passado}); await feita(pag); await painel(pag, 'anotar'); await pag.fill('.exr.aberto [data-tr=notadia]', '<b>ombro</b> cansado'); await pag.press('.exr.aberto [data-tr=notadia]', 'Tab'); await mais(pag); await pag.fill('.exr.aberto [data-tr=anot]', 'banco no 4'); await pag.press('.exr.aberto [data-tr=anot]', 'Tab');
  const t = await hoje(pag); assert.equal(t.itens[0].e.observacao, '<b>ombro</b> cansado'); assert.equal(await pag.evaluate(id => N.por('tb_exercicio', id).anotacao, t.itens[0].e.exercicio_id), 'banco no 4');
  await pag.click('[data-a=tr-concluir]'); await pag.fill('form[data-form="tr-fim"] textarea, form[data-form="tr-fim"] input[type=text]', 'treino bom'); await pag.click('form[data-form="tr-fim"] button[type=submit]'); await pag.waitForSelector('.trn-ok'); assert.equal((await hoje(pag)).s.observacao, 'treino bom'); assert.equal(await pag.locator('#app b:text-is("ombro")').count(), 0); assert.deepEqual(erros, []);
});

test('pausa não conta na duração, e o horário errado se corrige depois', async () => {
  const {pag, erros} = await abre(); await pag.fill('.sr-p [data-tr=c]', '50'); await feita(pag); await pag.clock.runFor(20 * 60e3); await pag.click('[data-a=tr-pausa]'); await pag.waitForSelector('.trn-pausa'); await pag.clock.runFor(10 * 60e3); await pag.click('.trn-pausa [data-a=tr-pausa]'); await pag.clock.runFor(10 * 60e3); await conclui(pag);
  let t = await hoje(pag); assert.ok(Math.abs(t.s.pausa_segundos - 600) <= 2); assert.equal(await pag.evaluate(id => Math.round(T.resumoSessao(N.por('tb_sessao', id)).minutos), t.s.sessao_id), 30);
  await pag.click('[data-a=tr-hora]'); await pag.fill('form[data-form="tr-hora"] input[type=time]', '07:15'); await pag.locator('form[data-form="tr-hora"] input[inputmode=numeric]').first().fill('50'); await pag.click('form[data-form="tr-hora"] button[type=submit]'); await pag.waitForSelector('form[data-form="tr-hora"]', {state: 'detached'});
  t = await hoje(pag); assert.equal(new Date(t.s.iniciada_em).toISOString(), '2026-12-28T10:15:00.000Z'); assert.equal(await pag.evaluate(id => Math.round(T.resumoSessao(N.por('tb_sessao', id)).minutos), t.s.sessao_id), 50); assert.deepEqual(erros, []);
});

test('reabrir treino de outro dia, marcar uma série e concluir: a duração continua a de antes, mesmo recarregando no meio', async () => {
  const {pag, erros} = await abre({antes: passado}), dur = () => pag.evaluate(() => { const s = N.linhas('tb_sessao')[0]; return [s.concluida_em && new Date(s.concluida_em).toISOString(), T.resumoSessao(s).minutos, T.feitasDaSessao(s.sessao_id).length]; }), antes = await dur(); assert.equal(antes[1], 60);
  const reabre = async () => { await pag.evaluate(() => TR.abreSessao(N.linhas('tb_sessao')[0].sessao_id)); await pag.click('[data-a=tr-reabrir]'); await pag.locator('.exr-cab').first().click().catch(() => {}); };
  await reabre(); await pag.reload(); await pag.waitForSelector('.trn-nome'); await pag.evaluate(() => TR.abreSessao(N.linhas('tb_sessao')[0].sessao_id)); await pag.waitForSelector('[data-a=tr-concluir]'); if (!await pag.locator('.exr.aberto').count()) await pag.locator('.exr-cab').first().click();
  await pag.click('.exr.aberto [data-a=tr-mais-serie]'); await feita(pag); await conclui(pag); const d = await dur(); assert.deepEqual(d.slice(0, 2), antes.slice(0, 2)); assert.equal(d[2], antes[2] + 1); assert.deepEqual(erros, []);
});

test('rotina: igual ao plano não pergunta; mudou, pergunta; recusar não altera nada e aceitar atualiza', async () => {
  const plano = pag => pag.evaluate(() => T.prescricao(T.treinos()[0].treino_id).map(te => [N.por('tb_exercicio', te.exercicio_id).nome, te.series_alvo])), tudo = async pag => { while (await pag.locator('[data-a=tr-feita]').count()) { if (await pag.inputValue('.sr-p [data-tr=c]').catch(() => 'x') === '') await pag.fill('.sr-p [data-tr=c]', '20'); await feita(pag); } };
  const um = await abre({antes: passado}); await tudo(um.pag); await conclui(um.pag); assert.equal(await um.pag.locator('[data-a=tr-rotina-sim]').count(), 0); assert.deepEqual(um.erros, []);
  const dois = await abre({antes: passado}), a = await plano(dois.pag); await soma(dois.pag, 'prancha'); await feita(dois.pag); await conclui(dois.pag); await dois.pag.click('[data-a=tr-rotina-nao]'); assert.deepEqual(await plano(dois.pag), a); assert.equal(await dois.pag.locator('[data-a=tr-rotina-sim]').count(), 0); assert.deepEqual(dois.erros, []);
  const tres = await abre({antes: passado}), b = await plano(tres.pag); await soma(tres.pag, 'prancha'); await feita(tres.pag); await conclui(tres.pag); await tres.pag.click('[data-a=tr-rotina-sim]'); await aviso(tres.pag, /rotina/); const c = await plano(tres.pag); assert.equal(c.length, b.length + 1); assert.match(c[c.length - 1][0], /prancha/i); assert.deepEqual(c.slice(0, -1).map(x => x[0]), b.map(x => x[0])); assert.equal((await hoje(tres.pag)).itens.length, b.length + 1, 'o treino feito continua inteiro'); assert.deepEqual(tres.erros, []);
});

test('unidade em libras: a tela mostra e lê em lb, e o banco guarda em quilos', async () => {
  const {pag, erros} = await abre({antes: () => AJ.treino.definir({unidade: 'lb'})}); assert.match(await pag.textContent('.sr-p'), /lb/i); await pag.fill('.sr-p [data-tr=c]', '100'); await pag.fill('.sr-p [data-tr=r]', '8'); await feita(pag);
  assert.ok(Math.abs((await hoje(pag)).itens[0].series[0].carga_kg - 45.36) < .011); assert.match(await pag.textContent('.sr-l.ok'), /100/); assert.deepEqual(erros, []);
});

test('abreSessao: abre o segundo treino do dia, o sem rotina e o antigo, cada um com o seu conteúdo', async () => {
  const {pag, erros} = await abre({antes: passado}); await feita(pag); const ids = await pag.evaluate(() => { const U = N.U, m = {}, ex = N.linhas('tb_exercicio')[3]; for (const [k, d] of [['livre', U.hoje()], ['velho', U.addDias(U.hoje(), -40)]]) { const s = m[k] = U.uuid(), e = U.uuid(); N.grava('tb_sessao', {sessao_id: s, treino_id: null, nome: 'Avulso ' + k, data_sessao: d, iniciada_em: d + 'T21:00:00Z', concluida_em: d + 'T22:00:00Z'}); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: e, sessao_id: s, exercicio_id: ex.exercicio_id, treino_exercicio_id: null, ordem: 1}); N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: e, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: 33, repeticoes: 9, concluida_em: d + 'T21:10:00Z'}); } return m; });
  for (const k of ['livre', 'velho']) { await pag.evaluate(() => { location.hash = 'historico'; }); await pag.waitForSelector('.trn-nome', {state: 'detached'}); await pag.evaluate(id => TR.abreSessao(id), ids[k]); await pag.waitForFunction(n => document.querySelector('.trn-nome') && document.querySelector('.trn-nome').textContent.includes(n), 'Avulso ' + k); assert.equal(await pag.locator('.exr').count(), 1); }
  assert.deepEqual(erros, []);
});

test('virar a meia-noite treinando: o treino continua o mesmo', async () => {
  const {pag, erros} = await abre({agora: '2026-12-28T23:50:00-03:00'}); await pag.fill('.sr-p [data-tr=c]', '50'); await feita(pag); await pag.clock.runFor(20 * 60e3); await pag.reload(); await pag.waitForSelector('.trn-nome'); await pag.waitForSelector('.sr-l.ok'); await feita(pag);
  assert.deepEqual(await pag.evaluate(() => [N.linhas('tb_sessao').length, N.linhas('tb_sessao')[0].data_sessao, N.linhas('tb_serie').filter(s => s.concluida_em).length]), [1, '2026-12-28', 2]); assert.deepEqual(erros, []);
});

for (const w of [320, 360]) test(`em ${w} px nada vaza e todo controle novo tem 44 px de toque`, async () => {
  // As anilhas do topo (tr-ir) dividem a largura da barra; o mesmo toque existe inteiro no cabeçalho de cada exercício.
  const {pag, erros} = await abre({tela: {width: w, height: 740}, antes: passado}); const confere = async onde => { await new Promise(r => setTimeout(r, 450)); const r = await pag.evaluate(() => { const vis = e => e.offsetParent !== null; return {larg: document.documentElement.scrollWidth - innerWidth, pequenos: Array.from(document.querySelectorAll('.trn button, .trn select, .trn input:not([type=hidden])')).filter(vis).map(e => { const alvo = e.tagName === 'INPUT' && e.closest('label') ? e.closest('label') : e, b = alvo.getBoundingClientRect(); return [e.dataset.a || e.dataset.tr || e.id, Math.round(b.width), Math.round(b.height)]; }).filter(x => (x[1] < 44 && x[0] !== 'tr-ir') || x[2] < 44)}; }); assert.ok(r.larg <= 0, onde + ' vaza ' + r.larg); assert.deepEqual(r.pequenos, [], onde); };
  await pag.click('[data-a=tr-tipo]'); await mais(pag); await confere('tipos e opções'); for (const k of ['trocar', 'anotar']) { await painel(pag, k); await confere(k); } await pag.click('[data-a=tr-tipo]'); await pag.click('[data-a=tr-junta]'); await feita(pag); await confere('supersérie'); await pag.click('[data-a=tr-pausa]'); await confere('pausa'); await pag.click('.trn-pausa [data-a=tr-pausa]'); await pag.click('[data-a=tr-hora]'); await confere('horário'); await pag.click('form [data-a=tr-hora]'); await conclui(pag); await confere('fim'); await pag.click('[data-a=tr-escolha]'); await confere('trocar'); assert.deepEqual(erros, []);
});

test('celular baixo (360 × 740): "Série feita" da primeira série aparece inteira sem rolar, em qualquer treino, com e sem histórico', async () => {
  for (const antes of [null, passado]) { const {ctx, pag, erros} = await abre({tela: {width: 360, height: 740}, antes, todos: true});
    // A medida só vale com as fontes do app: com a de reserva o texto quebra em mais linhas.
    assert.ok(await pag.evaluate(() => Promise.all(Array.from(document.fonts, f => f.load())).then(fs => fs.length > 0 && fs.every(f => f.status === 'loaded'))), 'fontes do app');
    for (let i = 0; i < 3; i++) { await pag.evaluate(k => { Object.assign(__app.E.ui, {treinoSel: T.treinos()[k].treino_id, trDia: N.U.hoje(), trAberto: null}); __app.render(true); __app.main.scrollTop = 0; }, i); await pag.waitForSelector('.sr-ok');
      const [ok, abas, nome, menor] = await pag.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(); return [b('.sr-ok').bottom, b('#tabs').top, document.querySelector('.trn-nome').textContent, Math.min(...Array.from(document.querySelectorAll('.sr-p button')).map(x => x.getBoundingClientRect().height))]; });
      assert.ok(ok <= abas, nome + (antes ? ' com' : ' sem') + ' histórico: ' + ok + ' passa de ' + abas); assert.ok(menor >= 44, 'toque de ' + menor); }
    if (antes) assert.match(await pag.textContent('.exr.aberto .sr-cab'), /Última \d/); assert.deepEqual(erros, []); await ctx.close(); abertos.pop(); }
});

test('tipo de série escolhido: o texto pequeno tem contraste de pelo menos 4,5 em todas as cores, no claro e no escuro', async () => {
  const {pag, erros} = await abre({antes: passado}); await pag.click('[data-a=tr-tipo]'); const ruins = [], cores = await pag.evaluate(() => window.TEMA.CORES.map(c => c.id)); assert.ok(cores.length > 3);
  for (const [modo, preto] of [['claro', false], ['escuro', false], ['escuro', true]]) for (const cor of cores) { await pag.evaluate(([m, p, c]) => TEMA.definir({modo: m, preto: p, cor: c}), [modo, preto, cor]); await new Promise(r => setTimeout(r, 30));
    const r = await pag.evaluate(() => { const px = c => { const x = document.createElement('canvas').getContext('2d', {willReadFrequently: true}); return cs => { x.clearRect(0, 0, 1, 1); cs.forEach(k => { x.fillStyle = k; x.fillRect(0, 0, 1, 1); }); return Array.from(x.getImageData(0, 0, 1, 1).data).slice(0, 3); }; }, pinta = px(), lum = v => { const [a, b, c] = v.map(n => { n /= 255; return n <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }); return .2126 * a + .7152 * b + .0722 * c; };
      return Array.from(document.querySelectorAll('.sr-tp small')).map(e => { const fundos = []; for (let n = e; n; n = n.parentElement) fundos.unshift(getComputedStyle(n).backgroundColor); const f = lum(pinta(fundos)), t = lum(pinta(fundos.concat(getComputedStyle(e).color))); return (Math.max(f, t) + .05) / (Math.min(f, t) + .05); }); });
    r.forEach((c, i) => { if (c < 4.5) ruins.push([modo, preto, cor, i, +c.toFixed(2)]); }); }
  assert.deepEqual(ruins, []); assert.deepEqual(erros, []);
});
test('+ drop em cada série: a série normal seguinte volta à carga cheia, na tela e no que fica gravado', async () => {
  const {pag, erros} = await abre({antes: passado}), n = await pag.evaluate(() => T.prescricao(T.treinos()[0].treino_id)[0].series_alvo), feitas = () => pag.evaluate(() => { const s = N.linhas('tb_sessao').find(x => x.data_sessao === N.U.hoje()); return T.seriesDe(T.exDaSessao(s.sessao_id)[0].sessao_exercicio_id).filter(T.feita).map(x => [x.tipo_serie_id === 'drop', +x.carga_kg]); });
  for (let i = 0; i < n; i++) { if (i) await pag.click('[data-a=tr-drop]'); await feita(pag); if (i) await feita(pag); }
  const fs = await feitas(), cheia = fs[0][1]; assert.equal(fs.length, 2 * n - 1); assert.ok(cheia >= 60); fs.forEach(([drop, c], i) => assert.ok(drop ? c < cheia : c === cheia, 'série ' + (i + 1) + ': ' + JSON.stringify(fs))); assert.deepEqual(erros, []);
});
// Dois aparelhos sem internet: a mesma rotina começada em cada um. O app mostra os dois e não mexe em nenhum.
test('mesmo treino em dois registros: os dois abrem, com as séries de cada um, e nada junta nem apaga', async () => {
  const {pag, erros} = await abre({antes: () => { const U = N.U, t = T.treinoDoDia(U.hoje()) || T.treinos()[0]; [['2026-12-28T09:00:00Z', 2], ['2026-12-28T09:30:00Z', 3]].forEach(([ini, q]) => { const e = RT.gravaRascunho(RT.rascunho(U.hoje(), t.treino_id)); N.grava('tb_sessao', Object.assign({}, e.sessao, {iniciada_em: ini}));
    e.itens[0].series.slice(0, q).forEach((x, i) => N.grava('tb_serie', Object.assign({}, x, {carga_kg: 40 + q, repeticoes: 10, rir: 2, concluida_em: new Date(Date.parse(ini) + (i + 1) * 12e4).toISOString()}))); }); }});
  assert.doesNotMatch(await pag.textContent('#app'), /Juntar em um treino/); const vistos = [];
  for (const i of [0, 1]) { await pag.click('[data-a=tr-escolha]'); assert.equal(await pag.locator('[data-a=tr-abre]').count(), 2); await pag.locator('[data-a=tr-abre]').nth(i).click(); await pag.waitForSelector('.trn-ct'); vistos.push((await pag.textContent('.trn-ct')).split('/')[0].trim()); }
  assert.deepEqual(vistos.sort(), ['2', '3']); assert.deepEqual(await pag.evaluate(() => [N.linhas('tb_sessao').length, N.linhas('tb_serie').filter(T.feita).length]), [2, 5]); assert.deepEqual(erros, []);
});

// ---------- duas pessoas no mesmo aparelho ----------
const naTela = pag => pag.evaluate(() => document.body.innerText + document.querySelector('#timer').textContent), marca123 = async pag => { await pag.fill('.sr-p [data-tr=c]', '123'); await pag.fill('.sr-p [data-tr=r]', '10'); await feita(pag); await pag.waitForSelector('#timer.on'); assert.match(await pag.textContent('#timer'), /123 kg/); };
const outraConta = pag => pag.evaluate(() => { localStorage.removeItem('sb-falso-auth-token'); localStorage.setItem('falso:uid', 'conta-2'); });
test('sair com o descanso correndo: a próxima série não fica no login nem aparece para a outra conta', async () => {
  const nuvem = criar(), {pag, erros} = await abre({nuvem}); await marca123(pag); await pag.waitForFunction(() => !N.pendentes());
  await pag.evaluate(() => N.sair()); await pag.waitForSelector('form[data-form=login]'); assert.equal(await pag.locator('#timer.on').count(), 0); assert.doesNotMatch(await naTela(pag), /123/); assert.equal(await pag.evaluate(() => sessionStorage.getItem('ps2:descanso')), null);
  await outraConta(pag); await pag.reload(); await pag.waitForSelector(PRIMEIRO); assert.equal(await pag.locator('#timer.on').count(), 0); assert.doesNotMatch(await naTela(pag), /123/); assert.deepEqual(erros, []);
});
test('descanso guardado: volta para a mesma conta ao recarregar, e nunca para outra', async () => {
  const nuvem = criar(), {pag, erros} = await abre({nuvem}); await marca123(pag); await pag.waitForFunction(() => !N.pendentes());
  await pag.reload(); await pag.waitForSelector('#timer.on'); assert.match(await pag.textContent('#timer'), /123 kg/);
  await outraConta(pag); await pag.reload(); await pag.waitForSelector(PRIMEIRO); await pag.waitForTimeout(400); assert.equal(await pag.locator('#timer.on').count(), 0); assert.doesNotMatch(await naTela(pag), /123/); assert.equal(await pag.evaluate(() => sessionStorage.getItem('ps2:descanso')), null); assert.deepEqual(erros, []);
});
test('conta encerrada com a página do exercício aberta: ela fecha, e a anotação não vai para ninguém', async () => {
  const nuvem = criar(), {pag, erros} = await abre({nuvem}); await marca123(pag); await pag.waitForFunction(() => !N.pendentes()); await mais(pag);
  await pag.locator('.exr.aberto [data-x=abre]').first().click(); await pag.waitForSelector('.ex-pg[open]'); await pag.fill('.ex-pg [data-xf=anot]', 'segredo');
  await pag.evaluate(() => N.sair()); await pag.waitForSelector('form[data-form=login]'); assert.equal(await pag.locator('dialog[open]').count(), 0); assert.doesNotMatch(await naTela(pag), /123/); assert.ok(!JSON.stringify(nuvem.tab).includes('segredo'));
  await pag.waitForTimeout(200); assert.ok(await pag.locator('form[data-form=login]').isVisible()); assert.deepEqual(erros, []);
});
test('lembretes do treino no aparelho ficam separados por conta', async () => {
  const nuvem = criar(), {pag} = await abre({nuvem}); await marca123(pag); const chaves = await pag.evaluate(() => { const s = N.linhas('tb_sessao')[0]; N.grava('tb_sessao', Object.assign({}, s, {concluida_em: N.U.agora()})); RT.reabre(N.por('tb_sessao', s.sessao_id)); return Object.keys(localStorage).filter(k => /reabertos|variacoes/.test(k)); });
  assert.deepEqual(chaves, ['ps2:reabertos:conta-1']);
});

// ---------- séries em tabela: o que foi feito e o que falta à vista ----------
const linhas = pag => pag.locator('.exr.aberto .sr > li:not(.sr-v)').evaluateAll(l => l.map(e => e.classList.contains('sr-p') ? 'agora' : e.classList.contains('ok') && e.querySelector('.sr-ck').getAttribute('aria-pressed') !== 'false' ? 'feita' : 'falta'));
test('séries em tabela: feita, a da vez e as que faltam; o ✓ da linha marca com os números dela e desmarca sem perder', async () => {
  const {pag, erros} = await abre({antes: passado}); assert.deepEqual(await linhas(pag), ['agora', 'falta', 'falta', 'falta']); assert.match(await pag.textContent('.exr.aberto .exr-ct'), /0 de 4/);
  await feita(pag); assert.deepEqual(await linhas(pag), ['feita', 'agora', 'falta', 'falta']); assert.equal(await pag.locator('#timer.on').count(), 1);
  const ultima = pag.locator('.exr.aberto .sr-i').last(), prevista = await ultima.locator('.v').textContent(); await ultima.locator('.sr-ck').click();
  assert.deepEqual(await linhas(pag), ['feita', 'agora', 'falta', 'feita'], 'fora de ordem também vale'); let s = (await hoje(pag)).itens[0].series; assert.equal(s[3].carga_kg + '×' + s[3].repeticoes, prevista); assert.equal(await pag.textContent('.trn-ct b'), '2');
  await new Promise(r => setTimeout(r, 650));   // antes disso seria toque dobrado
  await ultima.locator('.sr-ck').click(); assert.deepEqual(await linhas(pag), ['feita', 'agora', 'falta', 'falta']); s = (await hoje(pag)).itens[0].series; assert.equal(s[3].concluida_em, null); assert.equal(s[3].carga_kg + '×' + s[3].repeticoes, prevista, 'os números ficam');
  // Número digitado numa série e não marcado: a linha mostra o digitado, e o ✓ grava o que está na linha.
  await pag.fill('.sr-p [data-tr=c]', '55'); await pag.locator('.exr.aberto .sr-l').last().click(); const segunda = pag.locator('.exr.aberto .sr-i').nth(1); assert.match(await segunda.locator('.v').textContent(), /^55×/); await segunda.locator('.sr-ck').click(); assert.equal((await hoje(pag)).itens[0].series[1].carga_kg, 55);
  assert.deepEqual(erros, []);
});
test('✓ numa série sem carga conhecida: abre a linha e pede a carga; treino concluído não desmarca pelo ✓', async () => {
  const {pag, erros} = await abre(); await pag.locator('.exr.aberto .sr-i .sr-ck').last().click(); await aviso(pag, /Informe a carga/); assert.equal((await linhas(pag)).pop(), 'agora'); assert.equal(await pag.evaluate(() => document.activeElement.dataset.tr), 'c');
  await pag.fill('.sr-p [data-tr=c]', '40'); await feita(pag); assert.equal((await linhas(pag)).pop(), 'feita'); await conclui(pag); await pag.locator('.exr-cab').first().click();
  assert.equal(await pag.locator('.exr.aberto [data-a=tr-marca]').count(), 0); assert.equal(await pag.locator('.exr.aberto .sr-i.ok span.sr-ck').count(), 1); assert.deepEqual(erros, []);
});
for (const [w, h] of [[390, 844], [360, 740]]) test(`em ${w} × ${h}, com o descanso correndo, a tabela inteira do exercício fica à vista`, async () => {
  const {pag, erros} = await abre({tela: {width: w, height: h}, antes: passado}); for (let i = 1; i < 4; i++) { await feita(pag); await pag.waitForSelector('#timer.on'); await new Promise(r => setTimeout(r, 120));
    const [topo, fim, barra, timer] = await pag.evaluate(() => { const b = s => document.querySelector(s).getBoundingClientRect(); return [b('.exr.aberto .sr-t').top, b('.exr.aberto .sr-t').bottom, b('.trn-fixo').bottom, b('#timer').top]; }); assert.ok(topo >= barra - 1 && fim <= timer + 1, `série ${i + 1}: ${topo} a ${fim}, entre ${barra} e ${timer}`); }
  assert.deepEqual(erros, []);
});
test('linha feita: "última vez" e número com contraste de pelo menos 4,5 em todas as cores', async () => {
  const {pag, erros} = await abre({antes: passado}); await feita(pag); const ruins = [], cores = await pag.evaluate(() => window.TEMA.CORES.map(c => c.id));
  for (const [modo, preto] of [['claro', false], ['escuro', false], ['escuro', true]]) for (const cor of cores) { await pag.evaluate(([m, p, c]) => TEMA.definir({modo: m, preto: p, cor: c}), [modo, preto, cor]); await new Promise(r => setTimeout(r, 30));
    const r = await pag.evaluate(() => { const x = document.createElement('canvas').getContext('2d', {willReadFrequently: true}), pinta = cs => { x.clearRect(0, 0, 1, 1); cs.forEach(k => { x.fillStyle = k; x.fillRect(0, 0, 1, 1); }); return Array.from(x.getImageData(0, 0, 1, 1).data).slice(0, 3); }, lum = v => { const [a, b, c] = v.map(n => { n /= 255; return n <= .03928 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4; }); return .2126 * a + .7152 * b + .0722 * c; };
      return Array.from(document.querySelectorAll('.sr-i .v, .sr-i .u, .sr-i .n')).map(e => { const fundos = []; for (let n = e; n; n = n.parentElement) fundos.unshift(getComputedStyle(n).backgroundColor); const f = lum(pinta(fundos)), t = lum(pinta(fundos.concat(getComputedStyle(e).color))); return [e.className, (Math.max(f, t) + .05) / (Math.min(f, t) + .05)]; }); });
    r.forEach(([k, c]) => { if (c < 4.5) ruins.push([modo, preto, cor, k, +c.toFixed(2)]); }); }
  assert.deepEqual(ruins, []); assert.deepEqual(erros, []);
});
test('desenho do corpo: fechado antes do treino, fora do caminho durante e aberto no resumo', async () => {
  const {pag, erros} = await abre({antes: passado}); await pag.evaluate(() => { window.MC = {cartaoTreino: id => '<p class="teste-corpo">treino ' + id + '</p>', cartaoSessao: id => '<p class="teste-corpo">sessao ' + id + '</p>'}; __app.render(true); });
  assert.equal(await pag.locator('.trn-mus').count(), 1); assert.equal(await pag.isVisible('.teste-corpo'), false); await pag.click('.trn-mus summary'); assert.match(await pag.textContent('.teste-corpo'), /^treino /);
  await feita(pag); assert.equal(await pag.locator('.trn-mus').count(), 0); await conclui(pag); assert.equal(await pag.isVisible('.trn-ok .teste-corpo'), true); assert.equal(await pag.textContent('.trn-ok .teste-corpo'), 'sessao ' + (await hoje(pag)).s.sessao_id);
  await pag.evaluate(() => { delete window.MC; __app.render(true); }); assert.equal(await pag.locator('.trn-mus').count(), 0); assert.deepEqual(erros, []);
});

// ---------- círculo da série: o toque faz o que a pessoa vê, e toque dobrado vale um (auditoria, rodada 10) ----------
const marcadas = pag => pag.evaluate(() => { const s = N.linhas('tb_sessao').find(x => x.data_sessao === N.U.hoje()); return s ? T.exDaSessao(s.sessao_id).flatMap(e => T.seriesDe(e.sessao_exercicio_id)).filter(T.feita).length : 0; });
const bola = (pag, k) => pag.locator('.exr.aberto .sr > li:not(.sr-v)').nth(k).locator('button.sr-ck');
// O que chega de fora entra no dado e pede o redesenho, que não acontece com um campo em foco.
const deFora = (pag, k, novo) => pag.evaluate(([k, novo]) => { const s = N.linhas('tb_sessao').find(x => x.data_sessao === N.U.hoje()), x = T.seriesDe(T.exDaSessao(s.sessao_id)[0].sessao_exercicio_id)[k]; N.grava('tb_serie', Object.assign({}, x, novo)); __app.render(); }, [k, novo]);
test('círculo atrasado: série feita em outro aparelho não é desmarcada por quem toca para marcar, e o contrário também', async () => {
  const {pag, erros} = await abre({antes: passado}); await feita(pag); await pag.focus('.sr-p [data-tr=c]');
  await deFora(pag, 2, {carga_kg: 62, repeticoes: 7, concluida_em: '2026-12-28T13:05:00Z'}); assert.equal(await bola(pag, 2).getAttribute('aria-pressed'), 'false', 'a tela ainda não se refez');
  await bola(pag, 2).click(); let s = (await hoje(pag)).itens[0].series[2]; assert.deepEqual([s.carga_kg, s.repeticoes, s.concluida_em], [62, 7, '2026-12-28T13:05:00Z'], 'fica o que o outro aparelho registrou'); assert.equal(await bola(pag, 2).getAttribute('aria-pressed'), 'true');
  await pag.focus('.sr-p [data-tr=c]'); await deFora(pag, 2, {concluida_em: null}); assert.equal(await bola(pag, 2).getAttribute('aria-pressed'), 'true'); await new Promise(r => setTimeout(r, 650));
  await bola(pag, 2).click(); assert.equal((await hoje(pag)).itens[0].series[2].concluida_em, null); assert.equal(await bola(pag, 2).getAttribute('aria-pressed'), 'false');
  // Na série da vez, com número digitado aqui, vale o que a pessoa digitou.
  await pag.fill('.sr-p [data-tr=c]', '55'); await deFora(pag, 1, {carga_kg: 62, repeticoes: 7, concluida_em: '2026-12-28T13:06:00Z'}); await bola(pag, 1).click(); s = (await hoje(pag)).itens[0].series[1]; assert.equal(s.carga_kg, 55); assert.ok(s.concluida_em); assert.deepEqual(erros, []);
});
for (const ms of [80, 300, 500]) test(`dois toques no mesmo ponto do círculo em ${ms} ms marcam uma série só, e um toque depois desmarca`, async () => {
  const {pag, erros} = await abre({antes: passado}), dobra = async k => { await bola(pag, k).scrollIntoViewIfNeeded(); const q = await bola(pag, k).boundingBox(), x = q.x + q.width / 2, y = q.y + q.height / 2, a = await marcadas(pag); await pag.mouse.click(x, y); await new Promise(r => setTimeout(r, ms)); await pag.mouse.click(x, y); await new Promise(r => setTimeout(r, 700)); return await marcadas(pag) - a; };
  const ganhos = []; for (const k of [0, 2, 1, 3]) ganhos.push(await dobra(k)); assert.deepEqual(ganhos, [1, 1, 1, 1], 'a da vez, uma linha, a da vez de novo e a última do exercício');
  await pag.locator('.exr-cab').first().click(); await bola(pag, 1).click(); assert.equal(await marcadas(pag), 3); await new Promise(r => setTimeout(r, 700)); await bola(pag, 1).click(); assert.equal(await marcadas(pag), 4); assert.deepEqual(erros, []);
});
test('marcar linhas diferentes em seguida, sem esperar, vale para cada uma', async () => {
  const {pag, erros} = await abre({antes: passado}); await pag.evaluate(() => [1, 2, 3].forEach(k => document.querySelectorAll('.exr.aberto .sr > li:not(.sr-v)')[k].querySelector('.sr-ck').click())); assert.equal(await marcadas(pag), 3); assert.deepEqual(erros, []);
});
