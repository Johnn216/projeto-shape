// Treinador num navegador de verdade, no modo demonstração: programa por objetivo, ciclo com semana leve, dor, prontidão, variedade e progressão desligada.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa');
const {PRIMEIRO, monta} = require('./conta');

const SEGUNDA = '2026-12-28T10:00:00-03:00';
let srv, nav; const nuvens = [];
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); await Promise.all(nuvens.map(s => s.fechar())); });

async function abre(opc) {
  opc = opc || {};
  const ctx = await nav.newContext({viewport: opc.tela || {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', colorScheme: opc.tema || 'light', hasTouch: !!opc.toque, isMobile: !!opc.toque}), pag = await ctx.newPage(), erros = [], fora = [];
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === '127.0.0.1') return u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); fora.push(u.hostname); return r.abort(); });
  await pag.clock.install({time: new Date(SEGUNDA)});
  await pag.goto(srv.url); await pag.waitForSelector(PRIMEIRO);
  await monta(pag, {peso_kg: 82.5, peso_meta_kg: 76, altura_cm: 178, data_nascimento: '1995-06-15'}); await pag.waitForSelector('#tabs:not([hidden])');
  const c = (s, n) => pag.locator(s).nth(n || 0).click(), aba = async t => { await pag.click('#tabs a[href="#' + t + '"]'); await pag.waitForFunction(x => window.__app.E.tab === x, t); }, redesenha = () => pag.evaluate(() => { window.__app.E.virt = {}; window.__app.render(true); });
  const larga = () => pag.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  return {ctx, pag, erros, c, aba, redesenha, larga, fim: async () => { assert.deepEqual(erros, []); assert.deepEqual(fora, [], 'nada sai do aparelho'); await ctx.close(); }};
}
// Um treino completo da rotina de hoje, n dias atrás, tudo no topo da faixa.
const feito = (pag, atras) => pag.evaluate(atras => {
  const {N, T} = window, U = N.U, t = T.treinoDoDia(U.hoje()), dia = U.addDias(U.hoje(), -atras), sid = U.uuid();
  N.grava('tb_sessao', {sessao_id: sid, treino_id: t.treino_id, data_sessao: dia, iniciada_em: dia + 'T10:00:00Z', concluida_em: dia + 'T11:00:00Z'});
  T.prescricao(t.treino_id).forEach((te, i) => { const seid = U.uuid(); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: i + 1});
    for (let k = 1; k <= te.series_alvo; k++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: k, tipo_serie_id: 'trabalho', carga_kg: 40, repeticoes: te.repeticoes_max, rir: 2, concluida_em: dia + 'T10:30:00Z'}); });
}, atras);
const ombroDoi = (pag, nota) => pag.evaluate(nota => { const {N} = window, U = N.U; N.grava('tb_regiao_monitorada', {regiao_corporal_id: 'ombro_direito', ativo: true, observacao: null}); N.grava('tb_registro_dor', {registro_dor_id: U.uuid(), regiao_corporal_id: 'ombro_direito', momento_dor_id: 'dia_a_dia', data_registro: U.hoje(), intensidade: nota}); }, nota);

test('montar por objetivo: responde, abre no editor, e só vale depois de salvar', async () => {
  const {pag, c, aba, larga, fim} = await abre(), nome = () => pag.evaluate(() => window.T.plano().nome); await aba('plano'); const antes = await nome();
  await c('[data-a=ge-abre]'); await c('[data-k=objetivo][data-v=forca]'); await c('[data-k=nivel][data-v=intermediario]'); await c('[data-k=dias_semana][data-v="3"]'); await c('[data-k=minutos_treino][data-v="45"]'); await c('[data-k=lugar][data-v="1"]'); await c('[data-k=musculos_foco][data-v=costas]'); assert.equal(await larga(), 0);
  await c('[data-a=ge-monta]'); await pag.waitForSelector('#ed-nome'); assert.equal(await pag.inputValue('#ed-nome'), 'Ganhar força, 3 dias'); assert.equal(await nome(), antes, 'nada muda antes de salvar');
  await pag.locator('button', {hasText: 'Usar este plano'}).first().click(); await pag.waitForFunction(x => window.T.plano().nome !== x, antes);
  const r = await pag.evaluate(() => ({t: window.T.treinos().length, eq: Array.from(new Set(window.T.treinos().flatMap(t => window.T.prescricao(t.treino_id)).map(te => window.N.por('tb_exercicio', te.exercicio_id).tipo_equipamento_id))), p: window.N.pref('tb_preferencia_programa')}));
  assert.equal(r.t, 3); assert.ok(r.eq.every(x => x === 'halter' || x === 'peso_corporal'), r.eq.join()); assert.deepEqual([r.p.objetivo, r.p.dias_semana, r.p.minutos_treino, r.p.musculos_foco.join()], ['forca', 3, 45, 'costas']);
  await c('[data-a=ge-abre]'); assert.equal(await pag.getAttribute('[data-k=objetivo][data-v=forca]', 'aria-pressed'), 'true', 'da próxima vez vem com as respostas'); await fim();
});

test('ciclo: começa num toque, a semana leve corta as séries e dá para pular', async () => {
  const {pag, c, aba, redesenha, fim} = await abre(); await feito(pag, 7); await aba('plano'); await pag.selectOption('#ge-sem', '4'); await c('[data-a=ge-comeca]'); assert.match(await pag.textContent('#ge-ciclo'), /semana 1 de 4/);
  await aba('treino'); assert.match(await pag.textContent('.trn-pr'), /Semana 1 de 4.*3 de sobra/); const n = await pag.locator('.exr.aberto .sr > li').count();
  await pag.evaluate(() => { const {N, T} = window, x = T.cicloAberto(); N.grava('tb_ciclo', Object.assign({}, x, {data_inicio: N.U.addDias(x.data_inicio, -21)})); }); await redesenha();
  assert.match(await pag.textContent('.trn-pr'), /Semana leve/); assert.equal(await pag.locator('.exr.aberto .sr > li').count(), Math.ceil(n / 2)); assert.match(await pag.textContent('.exr.aberto .coach'), /metade das séries/);
  await c('[data-a=ge-pula]'); assert.match(await pag.textContent('.trn-pr'), /Semana 1 de 4/); assert.equal(await pag.locator('.exr.aberto .sr > li').count(), n); await fim();
});

test('ciclo: adiar com o treino já aberto devolve as séries e mantém as feitas', async () => {
  const {pag, c, aba, redesenha, fim} = await abre(); await feito(pag, 7); await pag.evaluate(() => { const {N, T} = window; T.deloadAgora(N.U.hoje()); }); await redesenha(); await aba('treino'); const n = await pag.locator('.exr.aberto .sr > li').count();
  await c('.sr-ok'); await pag.waitForFunction(() => window.N.linhas('tb_sessao').some(s => s.eh_deload)); await aba('plano'); await c('[data-a=ge-adia]'); await aba('treino');
  const r = await pag.evaluate(() => { const {N, T} = window, s = N.linhas('tb_sessao').find(x => x.data_sessao === N.U.hoje()), se = T.exDaSessao(s.sessao_id)[0]; return {leve: s.eh_deload, n: T.seriesDe(se.sessao_exercicio_id).length, f: T.feitasDaSessao(s.sessao_id).length}; }); assert.equal(r.leve, false); assert.ok(r.n > n); assert.equal(r.f, 1); await fim();
});

test('prontidão baixa: um toque segura a carga, outro desfaz, na tela Hoje e no treino', async () => {
  const {pag, c, aba, redesenha, fim} = await abre(); await feito(pag, 7); await ombroDoi(pag, 6); await pag.evaluate(() => { const {N} = window; N.grava('tb_medicao', {medicao_id: N.U.uuid(), indicador_id: 'sono_h', data_medicao: N.U.hoje(), valor: 5}); }); await redesenha();
  await c('[data-a=tr-segura]'); assert.match(await pag.textContent('.card [data-a=tr-segura]'), /Desfazer/); await aba('treino'); assert.match(await pag.textContent('.trn'), /Carga segurada/); assert.match(await pag.textContent('.exr.aberto .coach'), /Segure a carga hoje/);
  await c('.trn-pr [data-a=tr-segura]'); assert.match(await pag.textContent('.exr.aberto .coach'), /Suba a carga/); assert.match(await pag.textContent('.trn'), /Prontidão baixa/); await fim();
});

test('dor: troca todos de uma vez só hoje, a rotina não muda, e volta ao original num toque', async () => {
  const {pag, c, aba, redesenha, larga, fim} = await abre({tela: {width: 360, height: 740}}); await ombroDoi(pag, 6); await redesenha(); const rot = () => pag.evaluate(() => window.T.prescricao(window.T.treinoDoDia(window.N.U.hoje()).treino_id).map(x => x.exercicio_id).join()), antes = await rot();
  await aba('treino'); assert.equal(await larga(), 0); await c('[data-a=tr-trocas-dor]'); assert.equal(await rot(), antes); assert.match(await pag.textContent('.exr.aberto'), /No lugar de/); assert.ok(await pag.evaluate(() => { const {N, T, GE} = window, s = N.linhas('tb_sessao')[0]; return T.exDaSessao(s.sessao_id).filter(se => GE.exige(se.exercicio_id, 'ombro_direito') === false).length >= 2; }));
  await c('.exr.aberto [data-a=tr-original]'); assert.doesNotMatch(await pag.textContent('.exr.aberto'), /No lugar de/); assert.equal(await larga(), 0); await fim();
});

test('progressão desligada e "não sugerir": liga na página do exercício e desfaz no Plano', async () => {
  const {pag, c, aba, fim} = await abre(); await feito(pag, 7); await aba('treino'); await pag.locator('.exr.aberto .exr-mais summary').click(); await c('.exr.aberto [data-a=tr-prog]'); assert.match(await pag.textContent('.exr.aberto .coach'), /Última carga/);
  await pag.locator('.exr.aberto .exr-at button', {hasText: 'Como fazer'}).click(); await pag.waitForSelector('dialog [data-ge=prog]'); assert.equal(await pag.isChecked('dialog [data-ge=prog]'), false); await pag.check('dialog [data-ge=prog]'); await pag.check('dialog [data-ge=recusa]'); await c('dialog [data-x=volta]'); await pag.waitForSelector('dialog', {state: 'hidden'});
  assert.match(await pag.textContent('.exr.aberto .coach'), /Suba a carga/); await aba('plano'); await pag.locator('#ge-variar summary').click(); await c('[data-a=ge-volta]'); assert.equal(await pag.locator('#ge-variar summary').count(), 0); await fim();
});

test('variedade: a semana de troca muda só o isolado do dia e volta num toque', async () => {
  const {pag, c, aba, fim} = await abre(); await aba('plano'); await pag.selectOption('#ge-var', 'toda_semana');
  const semana = await pag.evaluate(() => { const {T, GE, N} = window, t = T.treinoDoDia(N.U.hoje()), v = d => T.prescricao(t.treino_id).findIndex(te => GE.variacao(te, d)); return [v(N.U.hoje()), v(N.U.addDias(N.U.hoje(), 7))]; }); assert.equal(semana.filter(x => x >= 0).length, 1);
  if (semana[0] < 0) await pag.clock.setFixedTime(new Date('2027-01-04T10:00:00-03:00')); const i = Math.max.apply(null, semana);
  await aba('treino'); await pag.evaluate(() => { window.__app.E.virt = {}; window.__app.render(true); }); await c('.exr-cab', i); assert.match(await pag.textContent('.exr.aberto'), /Variação/); await c('.exr.aberto [data-a=tr-original]'); assert.doesNotMatch(await pag.textContent('.exr.aberto'), /Variação/); await fim();
});

test('cabe na tela larga e no escuro, sem erro', async () => {
  const {pag, c, aba, larga, fim} = await abre({tela: {width: 1920, height: 1080}, tema: 'dark'}); await aba('plano'); assert.equal(await larga(), 0); await c('[data-a=ge-comeca]'); await c('[data-a=ge-abre]'); assert.equal(await larga(), 0); await c('[data-a=ge-fecha]'); await pag.waitForSelector('#ge-ciclo'); await fim();
});

test('montar por objetivo em 1920 px: título e formulário na mesma coluna; iniciante começa com 3 dias', async () => {
  const {pag, c, aba, larga, fim} = await abre({tela: {width: 1920, height: 1080}}); await aba('plano'); await c('[data-a=ge-abre]'); await pag.waitForSelector('.col.ge');
  const xs = await pag.evaluate(() => Array.from(document.querySelectorAll('.col.ge > *')).filter(e => e.offsetHeight).map(e => { const r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top)]; }));
  assert.ok(xs.length > 1); assert.equal(new Set(xs.map(x => x[0])).size, 1, JSON.stringify(xs)); xs.slice(1).forEach((x, i) => assert.ok(x[1] > xs[i][1]));
  assert.equal(await pag.getAttribute('[data-k=dias_semana][data-v="3"]', 'aria-pressed'), 'true'); assert.equal(await larga(), 0); await fim();
});

test('dor 8: o treino diz para não fazer e manda procurar um profissional', async () => {
  const {pag, aba, redesenha, fim} = await abre(); await ombroDoi(pag, 8); await aba('treino'); await redesenha();
  const txt = await pag.textContent('#app'); assert.match(txt, /Não faça hoje/); assert.match(txt, /carregam? a região: não faça\. Procure um médico ou fisioterapeuta/);
  const fechados = await pag.locator('.exr:not(.aberto) .exr-cab .pill').allTextContents(); assert.ok(fechados.length > 0); assert.ok(fechados.every(x => x === 'Não faça'), 'o cartão fechado diz o mesmo que o aberto: ' + fechados);
  assert.ok(await pag.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); await fim();
});

test('14M3: concluir o treino ou salvar o check-in sem mexer na dor não apaga a nota de antes; mexer vale, até para o mesmo número', async () => {
  const {pag, aba, redesenha, fim} = await abre(), agora = () => pag.evaluate(() => window.T.dor(window.N.U.hoje()).find(d => d.id === 'ombro_direito').agora), notas = () => pag.evaluate(() => window.N.linhas('tb_registro_dor').map(r => r.momento_dor_id + ' ' + r.data_registro + ' ' + r.intensidade).sort());
  const conclui = async mexe => { await aba('treino'); await pag.evaluate(() => { const e = window.__app.materializa(window.N.U.hoje(), window.T.treinoDoDia(window.N.U.hoje()).treino_id), se = window.T.exDaSessao(e.sessao.sessao_id)[0], x = window.T.seriesDe(se.sessao_exercicio_id)[0]; window.N.grava('tb_serie', Object.assign({}, x, {carga_kg: 20, repeticoes: 10, concluida_em: window.N.U.agora()})); window.__app.render(true); }); await pag.click('[data-a=tr-concluir]'); const f = await pag.innerText('[data-form="tr-fim"]'); if (mexe) await mexe(); await pag.click('[data-form="tr-fim"] [type=submit]'); return f; };
  await ombroDoi(pag, 8); await pag.clock.setFixedTime(new Date('2026-12-29T18:00:00-03:00')); await redesenha();
  const f = await conclui(); assert.match(f, /dor – de 10/i); assert.match(f, /última nota: 8, em 28\/12/); assert.deepEqual(await notas(), ['dia_a_dia 2026-12-28 8']); assert.equal(await agora(), 8); assert.ok(await pag.evaluate(() => window.T.alertas(window.N.U.hoje()).some(a => /Não faça os exercícios/.test(a.texto))));
  // Tocar no número em que o controle já está é dar a nota; arrastar até 0 também.
  await pag.clock.setFixedTime(new Date('2026-12-30T18:00:00-03:00')); await redesenha();
  await conclui(async () => { const b = await pag.locator('#f-d-ombro_direito').boundingBox(); await pag.mouse.click(b.x + 8 + (b.width - 16) * 0.8, b.y + b.height / 2); assert.equal(await pag.innerText('#f-d-ombro_direito-o'), '8'); }); assert.ok((await notas()).includes('pos_treino 2026-12-30 8'), (await notas()).join());
  await pag.clock.setFixedTime(new Date('2026-12-31T18:00:00-03:00')); await redesenha(); await conclui(() => pag.locator('#f-d-ombro_direito').fill('0')); assert.equal(await agora(), 0);
  // Check-in da semana seguinte: a dor de domingo não some na segunda.
  await pag.evaluate(() => { const U = window.N.U; window.N.grava('tb_registro_dor', {registro_dor_id: U.uuid(), regiao_corporal_id: 'ombro_direito', momento_dor_id: 'pos_treino', data_registro: '2027-01-03', intensidade: 8}); }); await pag.clock.setFixedTime(new Date('2027-01-04T09:00:00-03:00')); await redesenha(); await aba('evolucao');
  if (!await pag.locator('[data-form="checkin"]').count()) await pag.click('[data-a="ev-sec"][data-v="checkin"]'); await pag.click('[data-form="checkin"] [type=submit]'); assert.equal(await agora(), 8); assert.equal((await notas()).filter(x => /2027-01-04/.test(x)).length, 0);
  await pag.locator('#ck-d-ombro_direito').fill('2'); await pag.click('[data-a="ev-sec"][data-v="aderencia"]'); assert.equal(await pag.innerText('#ck-d-ombro_direito-o'), '2', 'redesenhar mantém o que a pessoa mexeu'); await pag.click('[data-form="checkin"] [type=submit]'); assert.equal(await agora(), 2);
  await fim();
});
test('variedade: abrir as rotinas não põe exercício na conta', async () => {
  const {pag, aba, redesenha, fim} = await abre(), total = () => pag.evaluate(() => window.N.linhas('tb_exercicio').length), antes = await total();
  await pag.evaluate(() => { const {N} = window, U = N.U; N.grava('tb_preferencia_programa', {variedade: 'toda_semana'}); for (const d of [0, 7]) window.T.treinos().forEach(t => window.TR.estrutura(U.addDias(U.hoje(), d), t.treino_id)); });
  await aba('treino'); await redesenha(); assert.doesNotMatch(await pag.textContent('#app'), /undefined/); assert.equal(await total(), antes); await fim();
});

test('variedade: começar o treino e excluir não deixa exercício na conta', async () => {
  const {pag, aba, redesenha, fim} = await abre(), total = () => pag.evaluate(() => window.N.linhas('tb_exercicio').length), antes = await total();
  await pag.evaluate(() => { const {N} = window; N.grava('tb_preferencia_programa', {variedade: 'toda_semana'}); });
  const r = await pag.evaluate(() => { const U = window.N.U, h = U.hoje(); for (const d of [0, 7]) for (const t of window.T.treinos()) { const m = window.RT.rascunho(U.addDias(h, d), t.treino_id); if (m.itens.some(i => !window.N.por('tb_exercicio', i.se.exercicio_id))) return window.RT.gravaRascunho(m).sessao.sessao_id; } return null; });
  assert.ok(r); assert.ok(await total() > antes); assert.equal(await pag.evaluate(id => window.HT.excluir(id), r), true); assert.equal(await total(), antes); await aba('treino'); await redesenha(); await fim();
});

test('meta de peso atingida: a tela Hoje oferece manter ou nova meta, e nada muda até o toque', async () => {
  for (const tela of [{width: 360, height: 740}, {width: 390, height: 844}, {width: 1920, height: 1080}]) {
    const {pag, c, larga, redesenha, fim} = await abre({tela});
    await pag.evaluate(() => { const {N} = window, U = N.U, h = U.hoje(); for (let i = 9; i >= 1; i--) N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: U.addDias(h, -i), valor: 75.8, origem_medicao_id: 'manual'});
      [['tb_fase', 'data_inicio'], ['tb_meta', 'vigente_desde']].forEach(([t, k]) => N.linhas(t).slice().forEach(l => N.grava(t, Object.assign({}, l, {[k]: U.addDias(h, -40)})))); N.linhas('tb_medicao').filter(m => m.indicador_id === 'peso_kg' && m.data_medicao === h).forEach(m => N.grava('tb_medicao', Object.assign({}, m, {valor: 75.7}))); }); await redesenha();
    await pag.goto(srv.url + '#hoje'); await pag.waitForSelector('[data-a=aplicar]'); assert.match(await pag.textContent('main'), /Meta de peso atingida: 76 kg/); const bt = pag.locator('[data-a=aplicar]', {hasText: 'Definir nova meta'}); assert.equal(await bt.count(), 1); assert.equal(await pag.locator('[data-a=aplicar]', {hasText: 'Passar para manutenção'}).count(), 1); assert.equal(await larga(), 0); assert.deepEqual(await pag.evaluate(() => [window.T.fase().tipo_fase_id, window.N.linhas('tb_fase').length]), ['cutting', 1], 'nada muda sozinho'); if (process.env.FOTOS) await pag.screenshot({path: process.env.FOTOS + '/hoje-' + tela.width + '.png'});
    await bt.click(); await pag.waitForSelector('form[data-form=cp-meta]'); assert.equal(await pag.evaluate(() => document.activeElement.id), 'cp-meta');
    await pag.fill('#cp-meta', '72,5'); assert.match(await pag.textContent('#cp-meta-p'), /Emagrecer: [\d.]+ kcal por dia/); assert.ok(await larga() <= 0); if (process.env.FOTOS) await pag.screenshot({path: process.env.FOTOS + '/meta-' + tela.width + '.png'});
    const m = await pag.evaluate(() => ({f: parseFloat(getComputedStyle(document.querySelector('#cp-meta')).fontSize), h: Math.min(...Array.from(document.querySelectorAll('form[data-form=cp-meta] button')).map(b => b.getBoundingClientRect().height))})); assert.ok(m.f >= 16 && m.h >= 44, JSON.stringify(m));
    await pag.fill('#cp-meta', '5'); await c('form[data-form=cp-meta] [type=submit]'); assert.equal(await pag.locator('form[data-form=cp-meta]').count(), 1, 'número fora do limite não vale');
    await pag.fill('#cp-meta', '72,5'); await c('form[data-form=cp-meta] [type=submit]'); await pag.waitForSelector('[data-a=cp-meta]');
    assert.deepEqual(await pag.evaluate(() => { const f = window.T.fase(); return [f.tipo_fase_id, +f.peso_meta_kg, window.N.linhas('tb_fase').filter(x => !x.data_fim).length]; }), ['cutting', 72.5, 1]); assert.match(await pag.textContent('main'), /Começo da fase/); assert.match(await pag.textContent('main'), /72,5 kg · meta da fase/); if (process.env.FOTOS) await pag.screenshot({path: process.env.FOTOS + '/corpo-' + tela.width + '.png'});
    await fim();
  }
});

test('meta batida sem toque: Hoje, Dieta, Corpo e Plano mostram manutenção, e salvar o Plano não grava nada', async () => {
  const {pag, c, larga, redesenha, fim} = await abre({tela: {width: 360, height: 740}});
  await pag.evaluate(() => { const {N} = window, U = N.U, h = U.hoje(); N.grava('tb_perfil', Object.assign({}, N.linhas('tb_perfil')[0], {altura_cm: 205})); for (let i = 20; i >= 0; i--) N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: U.addDias(h, -i), valor: 75.7, origem_medicao_id: 'manual'});
    [['tb_fase', 'data_inicio'], ['tb_meta', 'vigente_desde']].forEach(([t, k]) => N.linhas(t).slice().forEach(l => N.grava(t, Object.assign({}, l, {[k]: U.addDias(h, -40)})))); }); await redesenha();
  const e = await pag.evaluate(() => { const T = window.T, h = window.N.U.hoje(); return {vale: T.meta('kcal', h), gravada: +T.metaLinha('kcal', h).valor, metas: JSON.stringify(window.N.linhas('tb_meta')), abaixo: !!T.peso(h).abaixo}; }); assert.ok(e.vale > e.gravada && e.abaixo, JSON.stringify(e)); const txt = e.vale.toLocaleString('pt-BR');
  for (const [tela, re] of [['hoje', /Peso abaixo do saudável para a sua altura[^]*médico ou nutricionista/], ['dieta', null], ['corpo', /Abaixo do saudável[^]*As calorias já não pedem déficit/], ['plano', /Hoje valem [\d.]+ kcal, sem déficit/]]) {
    await pag.goto(srv.url + '#' + tela); await pag.waitForTimeout(300); const x = await pag.textContent('main'); if (tela !== 'corpo') assert.ok(x.includes(txt), tela + ' mostra ' + txt); if (re) assert.match(x, re, tela); assert.ok(await larga() <= 0, tela); if (process.env.FOTOS) await pag.screenshot({path: process.env.FOTOS + '/baixo-' + tela + '.png', fullPage: true});
  }
  await c('form[data-form=metas] [type=submit]'); assert.equal(await pag.evaluate(() => JSON.stringify(window.N.linhas('tb_meta'))), e.metas, 'nada mudou no formulário, nada grava');
  // 5L2 da rodada 5: digitar de novo o mesmo número é escolher ficar com ele
  await pag.fill('#g-kcal', String(e.gravada)); await c('form[data-form=metas] [type=submit]'); assert.match(await pag.textContent('#toast'), /Metas salvas/);
  assert.deepEqual(await pag.evaluate(() => { const T = window.T, h = window.N.U.hoje(), m = T.metaLinha('kcal', h); return [T.meta('kcal', h), m.origem_meta_id, m.vigente_desde === h]; }), [e.gravada, 'usuario', true]); assert.doesNotMatch(await pag.textContent('main'), /Hoje valem/);
  const n = await pag.evaluate(() => window.N.linhas('tb_meta').length); await pag.fill('#g-kcal', String(e.gravada)); await c('form[data-form=metas] [type=submit]'); assert.match(await pag.textContent('#toast'), /Nada mudou/); assert.equal(await pag.evaluate(() => window.N.linhas('tb_meta').length), n); await fim();
});

test('ganho com a meta batida não fala em déficit; peso que voltou depois da meta não é comemorado, e manter vale para o peso de agora', async () => {
  const {pag, c, larga, redesenha, fim} = await abre({tela: {width: 360, height: 740}});
  const vive = (tipo, ini, meta, vs) => pag.evaluate(([tipo, ini, meta, vs]) => { const {N} = window, U = N.U, h = U.hoje(), n = vs.length; N.linhas('tb_medicao').slice().forEach(m => N.apaga('tb_medicao', m)); N.linhas('tb_meta').slice().forEach(l => N.grava('tb_meta', Object.assign({}, l, {vigente_desde: U.addDias(h, -n)})));
    N.linhas('tb_fase').slice().forEach(l => N.grava('tb_fase', Object.assign({}, l, {tipo_fase_id: tipo, peso_inicial_kg: ini, peso_meta_kg: meta, data_inicio: U.addDias(h, -n)}))); vs.forEach((v, i) => N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: U.addDias(h, i + 1 - n), valor: Math.round(v * 10) / 10, origem_medicao_id: 'manual'})); }, [tipo, ini, meta, vs]);
  const ve = async tela => { await pag.goto(srv.url + '#' + tela); await redesenha(); await pag.waitForTimeout(200); assert.ok(await larga() <= 0, tela); if (process.env.FOTOS) await pag.screenshot({path: process.env.FOTOS + '/r5-' + tela + '-' + (ve.n = (ve.n || 0) + 1) + '.png', fullPage: true}); return pag.textContent('main'); };
  await vive('bulking', 74, 78, Array.from({length: 40}, (_, i) => Math.min(78.3, 74 + i * 0.15))); let x = await ve('corpo'); assert.match(x, /Você chegou à meta\. A fase e as calorias só mudam quando você escolher/); assert.doesNotMatch(x, /déficit/);
  await vive('cutting', 82, 76, Array.from({length: 100}, (_, i) => i < 45 ? 82 - i * 0.15 : Math.min(81, 75.4 + (i - 45) * 0.12))); x = await ve('hoje'); assert.match(x, /Peso 5(,0)? kg acima da meta que você atingiu/); assert.doesNotMatch(x, /Meta de peso atingida/); x = await ve('corpo'); assert.match(x, /Longe da meta/); assert.match(x, /voltou para 81(,0)? kg/);
  await c('[data-a=cp-manter]'); await pag.waitForFunction(() => window.T.fase().tipo_fase_id === 'manutencao'); assert.equal(await pag.evaluate(() => +window.T.fase().peso_meta_kg), 81); await fim();
});

test('6G1, 6M1 e 6L2 na tela: ganho anotando 70% não pede para comer menos, avisa do peso baixo, e a pesagem absurda pede conferência', async () => {
  const {pag, larga, redesenha, fim} = await abre({tela: {width: 360, height: 740}});
  await pag.evaluate(() => { const {N, T} = window, U = N.U, h = U.hoje(), de = U.addDias(h, -45); N.grava('tb_perfil', Object.assign({}, N.linhas('tb_perfil')[0], {altura_cm: 175})); N.linhas('tb_medicao').slice().forEach(m => N.apaga('tb_medicao', m)); N.linhas('tb_meta').slice().forEach(l => N.grava('tb_meta', Object.assign({}, l, {vigente_desde: de}, l.indicador_id === 'kcal' ? {valor: 2300, origem_meta_id: 'algoritmo'} : null)));
    N.linhas('tb_fase').slice().forEach(l => N.grava('tb_fase', Object.assign({}, l, {tipo_fase_id: 'bulking', peso_inicial_kg: 50, peso_meta_kg: 56, ritmo_min_pct_semana: 0.25, ritmo_max_pct_semana: 0.5, data_inicio: de})));
    for (let i = 45; i >= 0; i--) { const d = U.addDias(h, -i); if (i) N.grava('tb_refeicao', {refeicao_id: U.uuid(), data_refeicao: d, tipo_refeicao_id: 'almoco', descricao: 'x', kcal: 1610, proteina_g: 90, carboidrato_g: 0, gordura_g: 0}); N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: i ? 50 + (i % 3) * 0.1 : 5 * 7, origem_medicao_id: 'manual'}); } });
  const aj = await pag.evaluate(() => { const a = window.T.ajusteCalorias(window.N.U.hoje()); return a && a.sugerida - a.atual; }); assert.ok(aj === null || aj > 0, 'ajuste ' + aj);
  for (const [tela, res] of [['hoje', [/Peso abaixo do saudável para a sua altura[^]*ainda não está subindo/]], ['corpo', [/Confira o número: 35(,0)? kg está muito longe das suas outras pesagens/, /Abaixo do saudável/, /Só pela anotação seriam/]]]) { await pag.goto(srv.url + '#' + tela); await redesenha(); await pag.waitForTimeout(200); const x = await pag.textContent('main'); res.forEach(re => assert.match(x, re, tela)); assert.doesNotMatch(x, /undefined|NaN/); assert.ok(await larga() <= 0, tela); if (process.env.FOTOS) await pag.screenshot({path: process.env.FOTOS + '/r6-' + tela + '.png', fullPage: true}); }
  await fim();
});

// Dois aparelhos na mesma conta. O celular ficou aberto com dados antigos; o computador criou outra meta.
async function doisAparelhos() {
  const nuvem = criar(), s = await iniciar(nuvem.troca), dia = d => new Date(Date.parse('2026-12-28T12:00:00Z') - d * 864e5).toISOString().slice(0, 10), u = {usuario_id: 'conta-1'};
  nuvens.push(s); nuvem.tab.tb_perfil = [Object.assign({nome_exibicao: null, altura_cm: 178, data_nascimento: '1995-06-15', sexo_biologico_id: 'masculino', criado_em: '2026-10-01T00:00:00Z', atualizado_em: '2026-10-01T00:00:00Z'}, u)];
  nuvem.tab.tb_fase = [Object.assign({fase_id: 'f0000000-0000-4000-8000-000000000001', tipo_fase_id: 'cutting', data_inicio: dia(60), data_fim: null, peso_inicial_kg: 82, peso_meta_kg: 76, ritmo_min_pct_semana: 0.5, ritmo_max_pct_semana: 1}, u)];
  nuvem.tab.tb_meta = [['kcal', 1950], ['proteina_g', 150]].map(([indicador_id, valor], i) => Object.assign({meta_id: 'a0000000-0000-4000-8000-00000000000' + i, indicador_id, valor, vigente_desde: dia(60), origem_meta_id: 'algoritmo', motivo: null, criado_em: '2026-10-29T00:00:00Z'}, u));
  nuvem.tab.tb_medicao = [9, 7, 5, 3, 1].map(i => Object.assign({medicao_id: 'b0000000-0000-4000-8000-00000000000' + i, indicador_id: 'peso_kg', data_medicao: dia(i), valor: 75.6, registrada_em: dia(i) + 'T10:00:00Z'}, u));
  const abreUm = async tela => { const ctx = await nav.newContext({viewport: tela, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = []; ctx.setDefaultTimeout(9000); pag.on('pageerror', e => erros.push(e.message));
    await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort()); await nuvem.liga(ctx, 'conta-1'); await pag.clock.install({time: new Date(SEGUNDA)}); await pag.goto(s.url); await pag.waitForSelector('#h-peso_kg'); await pag.waitForFunction(() => window.N.estado.baixou && !window.N.pendentes()); return {ctx, pag, erros}; };
  const cel = await abreUm({width: 360, height: 740}), pc = await abreUm({width: 1280, height: 800});
  const abertas = () => nuvem.tab.tb_fase.filter(f => !f.data_fim).map(f => f.tipo_fase_id + ' ' + +f.peso_meta_kg), kcal = () => nuvem.tab.tb_meta.filter(m => m.indicador_id === 'kcal').sort((a, b) => a.vigente_desde < b.vigente_desde ? 1 : -1)[0].valor;
  const calmo = async p => { await p.waitForFunction(async () => { await window.N.enviar(); return !window.N.pendentes(); }); };
  return {nuvem, cel, pc, abertas, kcal, calmo, fim: async () => { assert.deepEqual(cel.erros.concat(pc.erros), []); await cel.ctx.close(); await pc.ctx.close(); }};
}
const manter = pag => pag.locator('[data-a=aplicar]', {hasText: 'Passar para manutenção'}), aviso = (pag, re) => pag.waitForFunction(x => new RegExp(x).test(document.body.textContent), re.source);
test('dois aparelhos: o celular com dados antigos não desfaz a meta criada no computador', async () => {
  const {nuvem, cel, pc, abertas, kcal, calmo, fim} = await doisAparelhos(); await manter(cel.pag).waitFor();
  await pc.pag.evaluate(() => { window.T.novaMeta(70, window.N.U.hoje()); }); await calmo(pc.pag); assert.deepEqual(abertas(), ['cutting 70']); const k = kcal();
  await cel.pag.fill('#h-peso_kg', '75.4'); await cel.pag.evaluate(() => document.activeElement.blur()); await calmo(cel.pag); assert.deepEqual(abertas(), ['cutting 70'], 'pesar não troca a fase'); assert.equal(kcal(), k);
  nuvem.cai(cel.ctx); await manter(cel.pag).click(); await aviso(cel.pag, /Sem internet para conferir/); assert.equal(await cel.pag.evaluate(() => window.N.pendentes()), 0, 'sem conferir, nada é gravado');
  nuvem.volta(cel.ctx); await manter(cel.pag).click(); await aviso(cel.pag, /já tinha mudado em outro aparelho: agora é 70 kg/); await calmo(cel.pag); assert.deepEqual(abertas(), ['cutting 70']); assert.equal(kcal(), k); assert.equal(nuvem.tab.tb_fase.length, 2);
  assert.equal(await cel.pag.evaluate(() => +window.T.fase().peso_meta_kg), 70); assert.equal(await manter(cel.pag).count(), 0); await fim();
});
test('dois aparelhos: sem meta nova, um toque passa a conta para manutenção e o outro acompanha', async () => {
  const {cel, pc, abertas, kcal, calmo, fim} = await doisAparelhos(); await manter(cel.pag).waitFor(); assert.deepEqual(abertas(), ['cutting 76'], 'abrir o app não troca a fase');
  await manter(cel.pag).click(); await aviso(cel.pag, /Manutenção valendo, com [\d.]+ kcal por dia/); await calmo(cel.pag); assert.deepEqual(abertas(), ['manutencao 76']); assert.ok(kcal() > 1950);
  await pc.pag.evaluate(() => window.N.baixar()); assert.equal(await pc.pag.evaluate(() => window.T.fase().tipo_fase_id), 'manutencao'); assert.equal(await manter(pc.pag).count(), 0); await fim();
});
const novaMeta = async (pag, v) => { await pag.goto(pag.url().split('#')[0] + '#corpo'); await pag.click('[data-a=cp-meta]'); await pag.fill('#cp-meta', String(v)); await pag.click('form[data-form=cp-meta] [type=submit]'); };
test('4 e 5 da rodada 4: a meta digitada é gravada no toque, sem esperar a internet; fechar o app logo depois não perde', async () => {
  const {nuvem, cel, abertas, calmo, fim} = await doisAparelhos(); nuvem.demora = (op, a, ctx) => op === 'le' && ctx === cel.ctx ? 4000 : 0;
  await novaMeta(cel.pag, 70); assert.equal(await cel.pag.locator('[data-a=cp-meta-nao]').count(), 0, 'o formulário fecha na hora: não há meta em conferência para cancelar'); assert.equal(await cel.pag.evaluate(() => +window.T.fase().peso_meta_kg), 70);
  await cel.pag.reload(); await cel.pag.waitForFunction(() => window.T.fase()); assert.equal(await cel.pag.evaluate(() => +window.T.fase().peso_meta_kg), 70, 'reaberto'); nuvem.demora = null; await calmo(cel.pag); assert.deepEqual(abertas(), ['cutting 70']); await fim();
});
test('4 da rodada 4: Cancelar no formulário não muda nada', async () => {
  const {cel, abertas, fim} = await doisAparelhos(); await cel.pag.goto(cel.pag.url().split('#')[0] + '#corpo'); await cel.pag.click('[data-a=cp-meta]'); await cel.pag.fill('#cp-meta', '70'); await cel.pag.click('[data-a=cp-meta-nao]'); await cel.pag.waitForSelector('[data-a=cp-meta]'); assert.equal(await cel.pag.evaluate(() => window.N.pendentes()), 0); assert.deepEqual(abertas(), ['cutting 76']); await fim();
});
test('6 da rodada 4: a conferência não aceita uma leitura que começou antes do toque', async () => {
  const {nuvem, cel, pc, abertas, kcal, calmo, fim} = await doisAparelhos(); await manter(cel.pag).waitFor(); nuvem.demora = (op, a, ctx) => op === 'le' && ctx === cel.ctx ? 1500 : 0;
  await cel.pag.evaluate(() => { window.N.baixar(); }); await new Promise(ok => setTimeout(ok, 500)); await novaMeta(pc.pag, 70); await calmo(pc.pag); const k = kcal();
  await manter(cel.pag).click(); await aviso(cel.pag, /já tinha mudado em outro aparelho: agora é 70 kg/); nuvem.demora = null; await calmo(cel.pag); assert.deepEqual(abertas(), ['cutting 70']); assert.equal(kcal(), k); await fim();
});
test('meta nova digitada enquanto a manutenção é conferida: vale a digitada, e o toque anterior não faz mais nada', async () => {
  const {nuvem, cel, abertas, calmo, fim} = await doisAparelhos(); await manter(cel.pag).waitFor(); nuvem.demora = op => op === 'le' ? 1200 : 0;
  await manter(cel.pag).click(); await novaMeta(cel.pag, 70); await aviso(cel.pag, /Meta de 70 kg valendo/); await cel.pag.waitForTimeout(2000); nuvem.demora = null; await calmo(cel.pag); assert.deepEqual(abertas(), ['cutting 70']); assert.doesNotMatch(await cel.pag.textContent('body'), /já tinha mudado|Manutenção valendo/); await fim();
});

// Outra pessoa entra no mesmo celular enquanto um pedido da primeira ainda espera a internet.
test('3 da rodada 4: trocar de conta durante a conferência não leva a meta de uma pessoa para a outra', async () => {
  for (const toque of ['meta', 'manter']) {
    const {nuvem, cel, fim} = await doisAparelhos(), da = u => JSON.stringify(['tb_fase', 'tb_meta'].map(t => nuvem.tab[t].filter(r => r.usuario_id === u)));
    ['tb_perfil', 'tb_fase', 'tb_meta', 'tb_medicao'].forEach(t => { nuvem.tab[t].push(...nuvem.tab[t].map(r => Object.assign({}, r, {usuario_id: 'conta-2'}, ...['fase_id', 'meta_id', 'medicao_id'].filter(k => r[k]).map(k => ({[k]: 'c' + r[k].slice(1)})), r.peso_meta_kg ? {peso_meta_kg: 74} : null))); });
    const dois = da('conta-2'), um = da('conta-1'); await manter(cel.pag).waitFor(); nuvem.demora = (op, a) => op === 'le' && a[1] === 'conta-1' && a[0] === 'tb_recado' ? 2500 : 0;
    if (toque === 'meta') await novaMeta(cel.pag, 55); else await manter(cel.pag).click();
    await cel.pag.evaluate(async () => { await window.N.sair(); await window.N.entrar('conta-2@exemplo.com', 'x'); }); await cel.pag.waitForFunction(() => window.N.uid === 'conta-2' && window.N.estado.baixou); await cel.pag.waitForTimeout(3000); await cel.pag.waitForFunction(() => !window.N.pendentes());
    assert.equal(da('conta-2'), dois, toque + ': a conta 2 fica como estava'); assert.equal(await cel.pag.evaluate(() => +window.T.fase().peso_meta_kg), 74); assert.doesNotMatch(await cel.pag.textContent('body'), /Meta de 55 kg|Manutenção valendo/);
    if (toque === 'manter') assert.equal(da('conta-1'), um); else { await cel.pag.evaluate(async () => { await window.N.sair(); await window.N.entrar('conta-1@exemplo.com', 'x'); }); nuvem.demora = null; await cel.pag.waitForFunction(() => window.N.uid === 'conta-1' && window.N.estado.baixou && !window.N.pendentes()); assert.equal(await cel.pag.evaluate(() => +window.T.fase().peso_meta_kg), 55, 'a meta fica com quem a digitou'); }
    await fim();
  }
});
test('rodada 5: Cancelar interrompe "Passar para manutenção" que ainda espera a conferência; o toque seguinte vale', async () => {
  const {nuvem, cel, abertas, calmo, fim} = await doisAparelhos(), p = cel.pag; await p.goto(p.url().split('#')[0] + '#corpo'); await p.waitForSelector('[data-a=cp-manter]'); nuvem.demora = (op, a, ctx) => op === 'le' && ctx === cel.ctx ? 1500 : 0;
  await p.evaluate(() => { const T = window.T, f = T.confereFase; T.confereFase = async () => { const r = await f(); window.conferiu = r; return r; }; });
  await p.click('[data-a=cp-manter]'); await p.click('[data-a=cp-meta]'); await p.click('[data-a=cp-meta-nao]'); await aviso(p, /Cancelado: a sua meta continua 76 kg/); await p.waitForFunction(() => window.conferiu === 'igual'); await p.waitForTimeout(200);
  assert.equal(await p.evaluate(() => window.T.fase().tipo_fase_id), 'cutting'); assert.equal(await p.evaluate(() => window.N.pendentes()), 0); assert.deepEqual(abertas(), ['cutting 76']);
  nuvem.demora = null; await p.click('[data-a=cp-manter]'); await aviso(p, /Manutenção valendo/); await calmo(p); assert.deepEqual(abertas(), ['manutencao 76']); await fim();
});

test('13L2: na coluna "Última", a série que não foi feita naquele dia fica vazia, sem a carga de um treino mais antigo', async () => {
  const {pag, aba, redesenha, fim} = await abre(); await feito(pag, 14); await feito(pag, 7);
  await pag.evaluate(() => { const {N, T} = window, velho = N.U.addDias(N.U.hoje(), -14); N.linhas('tb_sessao').forEach(s => T.exDaSessao(s.sessao_id).forEach(se => { const xs = T.seriesDe(se.sessao_exercicio_id); xs.forEach((x, k) => N.grava('tb_serie', Object.assign({}, x, s.data_sessao === velho || k < xs.length - 1 ? {carga_kg: 30 + 10 * k} : {carga_kg: null, repeticoes: null, rir: null, concluida_em: null}))); })); });
  await redesenha(); await aba('treino'); const linhas = await pag.locator('.exr.aberto .sr-l .u').allTextContents(), n = linhas.length; assert.ok(n >= 2, linhas.join('|'));
  linhas.slice(0, -1).forEach(x => assert.notEqual(x.trim(), '')); assert.equal(linhas[n - 1].trim(), '', 'a última não foi feita naquele dia'); await fim();
});

test('dor anotada no check-in de domingo vale no treino de segunda: a nota leva o dia em que foi dada', async () => {
  const {pag, aba, redesenha, fim} = await abre(); await ombroDoi(pag, 2); const quando = async t => { await pag.clock.setFixedTime(new Date(t)); await redesenha(); };
  await quando('2027-01-03T20:00:00-03:00'); await aba('evolucao'); if (!await pag.locator('[data-form="checkin"]').count()) await pag.click('[data-a="ev-sec"][data-v="checkin"]');
  await pag.locator('#ck-d-ombro_direito').fill('8'); await pag.click('[data-form="checkin"] [type=submit]');
  assert.ok((await pag.evaluate(() => window.N.linhas('tb_registro_dor').map(r => r.data_registro + ' ' + r.intensidade))).includes('2027-01-03 8')); assert.equal(await pag.innerText('#ck-d-ombro_direito-o'), '8', 'reaberto no mesmo dia, mostra a nota');
  await quando('2027-01-04T10:00:00-03:00'); assert.ok(await pag.evaluate(() => window.T.alertas(window.N.U.hoje()).some(a => /Não faça os exercícios/.test(a.texto))), 'na segunda o app ainda manda não fazer'); await fim();
});

test('rolar a tela com o dedo sobre o controle de dor não dá nota; tocar e arrastar de lado, sim', async () => {
  const {pag, aba, fim} = await abre({toque: true}); await ombroDoi(pag, 6); await pag.clock.setFixedTime(new Date('2026-12-29T18:00:00-03:00')); await aba('evolucao'); if (!await pag.locator('[data-form="checkin"]').count()) await pag.click('[data-a="ev-sec"][data-v="checkin"]');
  const cdp = await pag.context().newCDPSession(pag), sel = '#ck-d-ombro_direito', el = pag.locator(sel), estado = () => el.evaluate(e => [e.value, document.querySelector('#' + e.id + '-o').textContent, e.dataset.mexeu || '']), topo = () => el.evaluate(e => e.getBoundingClientRect().top);
  const dedo = async (de, para) => { const b = await el.boundingBox(), p = ([fx, dy]) => [{x: b.x + 8 + (b.width - 16) * fx, y: b.y + b.height / 2 + dy}]; await cdp.send('Input.dispatchTouchEvent', {type: 'touchStart', touchPoints: p(de)}); for (let i = 1; i <= 10; i++) { await cdp.send('Input.dispatchTouchEvent', {type: 'touchMove', touchPoints: p([de[0] + (para[0] - de[0]) * i / 10, de[1] + (para[1] - de[1]) * i / 10])}); await new Promise(r => setTimeout(r, 16)); } await cdp.send('Input.dispatchTouchEvent', {type: 'touchEnd', touchPoints: []}); await new Promise(r => setTimeout(r, 200)); };
  assert.deepEqual(await estado(), ['6', '–', '']);
  // No fim da página (o último caso) não há mais o que rolar, mas o gesto continua sendo de rolar.
  for (const [x, dy, onde, rola] of [[0.1, -150, 'end', true], [0.9, -150, 'end', true], [0.1, 150, 'center', true], [0.9, -150, 'center', false]]) { await el.evaluate((e, onde) => e.scrollIntoView({block: onde}), onde); const t = await topo(); await dedo([x, 0], [x + 0.02, dy]); assert.equal(Math.abs(await topo() - t) > 40, rola, 'rolagem a partir de ' + onde); assert.deepEqual(await estado(), ['6', '–', ''], 'rolou a partir de ' + x); }
  await dedo([0.6, 0], [0.9, 0]); assert.deepEqual(await estado(), ['9', '9', '1'], 'arrastar de lado dá a nota'); await dedo([0.2, 0], [0.22, -150]); assert.deepEqual(await estado(), ['9', '9', '1'], 'rolar depois mantém a nota dada');
  await dedo([0.3, 0], [0.3, 0]); assert.deepEqual(await estado(), ['3', '3', '1'], 'tocar dá a nota'); await fim();
});

test('15L10: em dia de prontidão moderada, o Hoje não manda ir perto da falha ao lado de "sem ir à falha"', async () => {
  const {pag, redesenha, fim} = await abre(), frases = async () => { const xs = []; for (const tom of ['parceiro', 'direto']) for (let i = 0; i < 28; i++) { await pag.clock.setFixedTime(new Date(Date.UTC(2026, 11, 28 + i, 13))); xs.push(...await pag.evaluate(tom => { const {N, T, JT} = window, h = N.U.hoje(); if (!T.treinoDoDia(h)) return []; JT.definir({tom}); window.__app.E.virt = {}; if (window.__dor) window.__app.registraDor('ombro_direito', 'dia_a_dia', h, 9); window.__app.render(true); const f = document.querySelector('.fala'); return [T.prontidao(h).nivel + ': ' + (f ? f.textContent.trim() : '')]; }, tom)); } return xs; };
  await pag.evaluate(() => { const {N} = window; N.grava('tb_fase', Object.assign({}, window.T.fase(), {})); window.JT.definir({objetivo: 'hipertrofia'}); }); await redesenha();
  const boa = await frases(); assert.ok(boa.some(x => /Perto da falha/.test(x)), 'sem dor a frase existe: ' + boa.join(' | '));
  await ombroDoi(pag, 9); await pag.evaluate(() => { window.__dor = 1; }); const dor = await frases(); assert.ok(dor.length > 10 && dor.every(x => /^(moderada|baixa)/.test(x)), dor.join(' | ')); assert.deepEqual(dor.filter(x => /falha|últimas repetições|Execução/i.test(x)), []); await fim();
});
