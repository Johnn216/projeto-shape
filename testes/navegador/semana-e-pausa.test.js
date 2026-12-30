// Semana única e pausa, na tela: anotar luta ou esporte com esforço, poupar a perna com um toque, parar por uns dias e voltar.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');

let srv, nav;
test.before(async () => { srv = await iniciar(null, {fechadas: true}); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

// Segunda, 28/12/2026. O plano da conta de teste treina perna na quarta.
async function abre(o) {
  o = Object.assign({w: 390, h: 844, dia: '2026-12-28'}, o); const ctx = await nav.newContext({viewport: {width: o.w, height: o.h}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = []; ctx.setDefaultTimeout(8000);
  pag.on('pageerror', e => erros.push(e.message));
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname !== '127.0.0.1' ? r.abort() : u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
  await pag.clock.install({time: new Date(o.dia + 'T10:00:00-03:00')}); await pag.goto(srv.url); await pag.waitForSelector(PRIMEIRO); await monta(pag);
  const vai = async t => { await pag.evaluate(x => { location.hash = x; }, t); await pag.waitForFunction(x => document.querySelector('main').dataset.tela === x, t); };
  const linhas = t => pag.evaluate(t => window.N.linhas(t), t), abreSec = id => pag.evaluate(id => { document.querySelector(`[data-sec="${id}"]`).open = true; }, id);
  const cabe = async () => assert.ok(await pag.evaluate(() => { const x = document.querySelector('main'); return x.scrollWidth - x.clientWidth; }) <= 0, 'vazou para o lado');
  return {pag, vai, linhas, abreSec, cabe, valor: id => pag.textContent(`[data-sec="${id}"] .sec-v`), fim: async () => { assert.deepEqual(erros, []); await ctx.close(); }};
}
const poe = (pag, tabela, o) => pag.evaluate(([t, o]) => { window.N.grava(t, o); window.__app.render(true); }, [tabela, o]);
const luta = (data, min, esforco) => ({cardio_id: crypto.randomUUID(), data_cardio: data, tipo_cardio_id: 'luta_em_pe', duracao_min: min, esforco, observacao: null, registrado_em: data + 'T22:00:00Z'});
const diaDePerna = pag => pag.evaluate(() => { const h = window.N.U.hoje(); for (let i = 0; i < 7; i++) { const d = window.N.U.addDias(h, i), t = window.T.treinoDoDia(d); if (t && window.T.prescricao(t.treino_id).some(x => window.T.ehPerna(x.exercicio_id))) return d; } });

test('anotar uma luta de ontem com esforço: entra na lista, na faixa da semana e na soma; Tirar pede confirmação', async () => {
  const {pag, linhas, abreSec, valor, cabe, fim} = await abre({w: 320, h: 640, dia: '2026-12-29'}); await abreSec('cardio');
  await pag.selectOption('#k-tipo', 'luta_em_pe'); await pag.fill('#k-min', '50'); await pag.selectOption('#k-dia', '2026-12-28'); await pag.selectOption('#k-esf', '8'); await pag.click('[data-form=cardio] button');
  const [c] = await linhas('tb_cardio'); assert.deepEqual([c.data_cardio, c.tipo_cardio_id, c.duracao_min, c.esforco], ['2026-12-28', 'luta_em_pe', 50, 8]);
  assert.match(await valor('cardio'), /^50 de 150 min na semana/); assert.match(await pag.textContent('.semana .dia >> nth=0'), /luta/); assert.match(await pag.textContent('.sm-soma'), /400/); await cabe();
  await pag.click('[data-a=sm-tira]'); assert.equal((await linhas('tb_cardio')).length, 1); await pag.click('[data-a=sm-tira-sim]'); assert.equal((await linhas('tb_cardio')).length, 0); await fim();
});

test('sem dizer o esforço, a linha vai ao banco sem a coluna nova', async () => {
  const {pag, linhas, abreSec, fim} = await abre(); await abreSec('cardio'); await pag.fill('#k-min', '30'); await pag.click('[data-form=cardio] button');
  assert.equal('esforco' in (await linhas('tb_cardio'))[0], false); await fim();
});

test('banco sem a 018: o formulário antigo continua e nada novo aparece', async () => {
  const {pag, vai, abreSec, linhas, fim} = await abre();
  await pag.evaluate(() => { const por = window.N.por, tem = window.N.tem; window.N.por = (t, ...x) => t === 'tb_tipo_cardio' && x[0] === 'luta_em_pe' ? null : por(t, ...x); window.N.tem = t => t !== 'tb_pausa' && tem(t); window.__app.render(true); });
  await abreSec('cardio'); assert.equal(await pag.locator('#k-esf, #k-dia').count(), 0); await pag.fill('#k-min', '20'); await pag.click('[data-form=cardio] button'); assert.equal((await linhas('tb_cardio')).length, 1);
  await vai('plano'); assert.equal(await pag.locator('[data-sec=pausa]').count(), 0); await fim();
});

test('luta forte ontem e perna hoje: um toque segura só a perna, e outro desfaz', async () => {
  const p = await abre(), d = await diaDePerna(p.pag); await p.fim(); const antes = new Date(d + 'T12:00:00Z'); antes.setUTCDate(antes.getUTCDate() - 1);
  const {pag, vai, linhas, cabe, fim} = await abre({w: 320, h: 640, dia: d}); assert.equal(await pag.locator('#sm-perna').count(), 0); await poe(pag, 'tb_cardio', luta(antes.toISOString().slice(0, 10), 60, 8));
  assert.match(await pag.textContent('#sm-perna'), /esforço 8/); await cabe(); await pag.click('#sm-perna [data-a=tr-perna]'); assert.equal((await linhas('tb_sessao'))[0].perna_poupada, true);
  await vai('treino'); assert.match(await pag.textContent('main'), /Perna poupada/); assert.match(await pag.textContent('main'), /Segure hoje|Primeira/); await pag.click('[data-a=tr-perna]'); assert.equal((await linhas('tb_sessao'))[0].perna_poupada, false); await fim();
});

test('Preciso parar: a pausa troca o Hoje, tira a cobrança e termina com Voltar hoje', async () => {
  const {pag, vai, linhas, abreSec, valor, cabe, fim} = await abre({w: 320, h: 640}); await vai('plano'); assert.equal(await valor('pausa'), 'Doença, viagem ou férias'); await abreSec('pausa');
  await pag.selectOption('#sm-motivo', 'viagem'); await pag.fill('#sm-de', '2026-12-26'); await pag.fill('#sm-volta', '2027-01-05'); await cabe(); await pag.click('[data-form=sm-pausa] button[type=submit]');
  const [x] = await linhas('tb_pausa'); assert.deepEqual([x.motivo, x.data_inicio, x.data_volta], ['viagem', '2026-12-26', '2027-01-05']); assert.match(await valor('pausa'), /^Em pausa até/);
  await vai('hoje'); assert.equal((await pag.textContent('.hero h1')).trim(), 'Pausa'); assert.match(await pag.textContent('.hero'), /volta/i); assert.match(await pag.textContent('.semana'), /pausa/); assert.equal(await pag.locator('text=/aderência/').count(), 0); await cabe();
  await pag.click('.hero [data-a=sm-voltar]'); assert.equal((await linhas('tb_pausa'))[0].data_volta, '2026-12-28'); assert.notEqual((await pag.textContent('.hero h1')).trim(), 'Pausa'); await fim();
});

test('Mudar a data, no Hoje, abre a pausa no Plano; quem sumiu também acha o caminho', async () => {
  const {pag, vai, linhas, fim} = await abre(); await poe(pag, 'tb_pausa', {pausa_id: crypto.randomUUID(), motivo: 'ferias', data_inicio: '2026-12-27', data_volta: '2027-01-02', criado_em: '2026-12-27T10:00:00Z'});
  await pag.click('.hero [data-a=sm-abre]'); await pag.waitForSelector('main[data-tela=plano] #sm-volta', {state: 'visible'}); await pag.fill('#sm-volta', '2027-01-08'); await pag.click('[data-form=sm-volta] button'); assert.equal((await linhas('tb_pausa'))[0].data_volta, '2027-01-08');
  await pag.evaluate(() => { const {N, T} = window, U = N.U, h = U.hoje(), d = U.addDias(h, -12), t = T.treinos()[0], te = T.prescricao(t.treino_id)[0], sid = U.uuid(), se = U.uuid(); N.apaga('tb_pausa', N.linhas('tb_pausa')[0]); N.grava('tb_fase', Object.assign({}, T.fase(), {data_inicio: U.addDias(h, -40)})); N.linhas('tb_meta').slice().forEach(m => N.grava('tb_meta', Object.assign({}, m, {vigente_desde: U.addDias(h, -40)}))); N.grava('tb_sessao', {sessao_id: sid, treino_id: t.treino_id, data_sessao: d, iniciada_em: d + 'T12:00:00Z', concluida_em: d + 'T13:00:00Z'}); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: te.exercicio_id, ordem: 1}); N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: 40, repeticoes: 10, rir: 2, concluida_em: d + 'T12:30:00Z'}); });
  await vai('hoje'); assert.match(await pag.textContent('.hero'), /Foi doença, viagem ou férias/); await pag.click('.hero [data-a=sm-abre]'); await pag.waitForSelector('main[data-tela=plano] #sm-de', {state: 'visible'}); await fim();
});

test('duas pausas no mesmo dia, uma de cada aparelho: Voltar hoje encerra as duas', async () => {
  const {pag, linhas, fim} = await abre(); for (const [de, ate] of [['2026-12-20', '2027-01-05'], ['2026-12-26', '2027-01-02']]) await poe(pag, 'tb_pausa', {pausa_id: crypto.randomUUID(), motivo: 'viagem', data_inicio: de, data_volta: ate, criado_em: de + 'T10:00:00Z'});
  await pag.click('.hero [data-a=sm-voltar]'); assert.deepEqual((await linhas('tb_pausa')).map(p => p.data_volta), ['2026-12-28', '2026-12-28']); assert.notEqual((await pag.textContent('.hero h1')).trim(), 'Pausa'); await fim();
});

test('ciclo de semanas: a data da semana leve anda junto com a pausa', async () => {
  const {pag, vai, fim} = await abre(); const leve = async () => { await vai('hoje'); await vai('plano'); return pag.textContent('[data-sec=ciclo]'); };
  await poe(pag, 'tb_ciclo', {ciclo_id: crypto.randomUUID(), data_inicio: '2026-12-07', semanas: 6, rir_inicial: 3, rir_final: 1, semanas_adiadas: 0, deload_pulado: false, data_fim: null}); assert.match(await leve(), /11\/01/);
  await poe(pag, 'tb_pausa', {pausa_id: crypto.randomUUID(), motivo: 'viagem', data_inicio: '2026-12-14', data_volta: '2026-12-21', criado_em: '2026-12-14T10:00:00Z'}); assert.match(await leve(), /18\/01/); await fim();
});

test('Evolução em pausa e logo depois da volta: sem cobrança e sem nota vazia', async () => {
  const {pag, vai, cabe, fim} = await abre({w: 320, h: 640});
  await pag.evaluate(() => { const {N, T} = window, U = N.U, h = U.hoje(), t = T.treinos()[0], te = T.prescricao(t.treino_id)[0];
    [-37, -30, -23, -16].forEach(n => { const d = U.addDias(h, n), sid = U.uuid(), se = U.uuid(); N.grava('tb_sessao', {sessao_id: sid, treino_id: t.treino_id, data_sessao: d, iniciada_em: d + 'T12:00:00Z', concluida_em: d + 'T13:00:00Z'}); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1}); N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: 40, repeticoes: 10, rir: 2, concluida_em: d + 'T12:30:00Z'}); }); });
  await vai('evolucao'); assert.match(await pag.textContent('[data-ev=resposta]'), /Nenhum treino em 7 dias/, 'sem pausa, a tela cobra'); await vai('hoje');
  const id = await pag.evaluate(() => { const {N} = window, U = N.U, h = U.hoje(), id = U.uuid(); N.grava('tb_pausa', {pausa_id: id, motivo: 'doenca', data_inicio: U.addDias(h, -14), data_volta: U.addDias(h, 3), criado_em: U.agora()}); return id; });
  await vai('evolucao'); let r = await pag.textContent('[data-ev=resposta]'); assert.match(r, /Em pausa/); assert.doesNotMatch(r, /Nenhum treino|Falt/); assert.doesNotMatch(await pag.textContent('main'), /null/); await cabe();
  await vai('hoje'); await pag.evaluate(id => { const {N} = window; N.grava('tb_pausa', Object.assign({}, N.por('tb_pausa', id), {data_volta: N.U.hoje()})); }, id);
  await vai('evolucao'); r = await pag.textContent('[data-ev=resposta]'); assert.match(r, /De volta/); assert.doesNotMatch(r, /Nenhum treino|Falt| de \d+treinos/); assert.doesNotMatch(await pag.textContent('main'), /null/); await fim();
});

test('pausa com data trocada ou por cima de outra não entra e diz o que fazer', async () => {
  const {pag, vai, linhas, abreSec, fim} = await abre(); await vai('plano'); await abreSec('pausa');
  await pag.fill('#sm-de', '2027-01-10'); await pag.fill('#sm-volta', '2027-01-10'); await pag.click('[data-form=sm-pausa] button[type=submit]'); assert.match(await pag.textContent('#sm-erro'), /depois/); assert.equal((await linhas('tb_pausa')).length, 0);
  await pag.fill('#sm-volta', '2027-01-15'); await pag.click('[data-form=sm-pausa] button[type=submit]'); assert.equal((await linhas('tb_pausa')).length, 1); assert.match(await pag.textContent('[data-sec=pausa] .sec-v'), /^Começa em/);
  await pag.fill('#sm-de', '2027-01-12'); await pag.fill('#sm-volta', '2027-01-20'); await pag.click('[data-form=sm-pausa] button[type=submit]'); assert.match(await pag.textContent('#sm-erro'), /[Jj]á existe/); assert.equal((await linhas('tb_pausa')).length, 1);
  await pag.click('[data-a=sm-apaga]'); await pag.click('[data-a=sm-apaga-sim]'); assert.equal((await linhas('tb_pausa')).length, 0); await fim();
});

test('Histórico: a semana de luta conta, a pausa não quebra a sequência e o mês mostra os dois', async () => {
  const {pag, vai, cabe, fim} = await abre({w: 320, h: 640});
  await pag.evaluate(() => { const {N, T} = window, U = N.U, h = U.hoje(), t = T.treinos()[0], te = T.prescricao(t.treino_id)[0];
    [-28, -21].forEach(n => { const d = U.addDias(h, n), sid = U.uuid(), se = U.uuid(); N.grava('tb_sessao', {sessao_id: sid, treino_id: t.treino_id, data_sessao: d, iniciada_em: d + 'T12:00:00Z', concluida_em: d + 'T13:00:00Z'}); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1}); N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: 40, repeticoes: 10, rir: 2, concluida_em: d + 'T12:30:00Z'}); });
    N.grava('tb_pausa', {pausa_id: U.uuid(), motivo: 'doenca', data_inicio: U.addDias(h, -14), data_volta: U.addDias(h, -8), criado_em: U.agora()}); });
  await poe(pag, 'tb_cardio', luta('2026-12-22', 60, 7)); await vai('historico'); assert.equal((await pag.textContent('.ht-seq .big')).trim(), '3');
  await pag.click('[data-a=ht-aba][data-v=mes]'); assert.match(await pag.textContent('.ht-leg'), /Pausa/); assert.match(await pag.textContent('#ht-ativ'), /60 min/); await cabe(); await fim();
});

test('o mostrador Treino cobra o mesmo que o cartão Semana: meta mudada em Ajustes, dias de pausa e durante a pausa', async () => {
  const {pag, fim} = await abre({dia: '2026-12-31'});
  const poeMeta = v => pag.evaluate(v => { const {N, T} = window; N.grava('tb_meta', Object.assign({}, T.metaLinha('treinos_semana', N.U.hoje()), {valor: v})); window.__app.render(true); }, v);
  const ve = () => pag.evaluate(() => { const m = document.querySelectorAll('.painel .mst')[1], t = window.T.fecharSemana(window.N.U.hoje()).treinos; return {centro: m.querySelector('b').textContent, rotulo: m.getAttribute('aria-label'), igual: m.querySelector('b').textContent === t.feitos + ' de ' + t.meta, meta: t.meta}; });
  let r = await ve(); assert.ok(r.igual, r.centro); assert.equal(r.meta, 6); await poeMeta(3); r = await ve(); assert.equal(r.centro, '0 de 3'); await poeMeta(6);
  // de 29/12 a 01/01 parado, volta no sábado: sobram 3 dos 7 dias
  await poe(pag, 'tb_pausa', {pausa_id: crypto.randomUUID(), motivo: 'viagem', data_inicio: '2026-12-29', data_volta: '2027-01-02', criado_em: '2026-12-29T10:00:00Z'});
  r = await ve(); assert.equal(r.centro, '0', 'na pausa nada é cobrado'); assert.match(r.rotulo, /em pausa/);
  await pag.clock.setFixedTime(new Date('2027-01-02T10:00:00-03:00')); await pag.evaluate(() => window.__app.render(true)); r = await ve(); assert.ok(r.igual, r.centro); assert.equal(r.meta, 3); await fim();
});
