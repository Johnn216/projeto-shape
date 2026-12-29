// Treinador num navegador de verdade, no modo demonstração: programa por objetivo, ciclo com semana leve, dor, prontidão, variedade e progressão desligada.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');

const SEGUNDA = '2026-12-28T10:00:00-03:00';
let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(opc) {
  opc = opc || {};
  const ctx = await nav.newContext({viewport: opc.tela || {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', colorScheme: opc.tema || 'light'}), pag = await ctx.newPage(), erros = [], fora = [];
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === '127.0.0.1') return u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); fora.push(u.hostname); return r.abort(); });
  await pag.clock.install({time: new Date(SEGUNDA)});
  await pag.goto(srv.url); await pag.waitForSelector('form[data-form="inicio"]');
  await pag.fill('#i-peso', '82.5'); await pag.fill('#i-meta', '76'); await pag.fill('#i-altura', '178'); await pag.fill('#i-nasc', '1995-06-15');
  await pag.locator('form[data-form="inicio"] button').first().click(); await pag.waitForSelector('#tabs:not([hidden])');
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
  await pag.locator('.exr.aberto .exr-mais .acoes button', {hasText: 'Execução'}).click(); await pag.waitForSelector('dialog [data-ge=prog]'); assert.equal(await pag.isChecked('dialog [data-ge=prog]'), false); await pag.check('dialog [data-ge=prog]'); await pag.check('dialog [data-ge=recusa]'); await c('dialog [data-x=volta]'); await pag.waitForSelector('dialog', {state: 'hidden'});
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

test('meta de peso atingida: vira manutenção, avisa na tela Hoje e a nova meta se define em Corpo', async () => {
  for (const tela of [{width: 360, height: 740}, {width: 390, height: 844}, {width: 1920, height: 1080}]) {
    const {pag, c, larga, redesenha, fim} = await abre({tela});
    await pag.evaluate(() => { const {N} = window, U = N.U, h = U.hoje(); for (let i = 9; i >= 1; i--) N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: U.addDias(h, -i), valor: 75.8, origem_medicao_id: 'manual'});
      [['tb_fase', 'data_inicio'], ['tb_meta', 'vigente_desde']].forEach(([t, k]) => N.linhas(t).slice().forEach(l => N.grava(t, Object.assign({}, l, {[k]: U.addDias(h, -40)})))); N.linhas('tb_medicao').filter(m => m.indicador_id === 'peso_kg' && m.data_medicao === h).forEach(m => N.grava('tb_medicao', Object.assign({}, m, {valor: 75.7}))); window.T.viraFase(h); }); await redesenha();
    await pag.goto(srv.url + '#hoje'); await pag.waitForSelector('[data-a=aplicar]'); assert.match(await pag.textContent('main'), /Meta de peso atingida: 76 kg/); const bt = pag.locator('[data-a=aplicar]', {hasText: 'Definir nova meta'}); assert.equal(await bt.count(), 1); if (process.env.FOTOS) await pag.screenshot({path: process.env.FOTOS + '/hoje-' + tela.width + '.png'});
    await bt.click(); await pag.waitForSelector('form[data-form=cp-meta]'); assert.equal(await pag.evaluate(() => document.activeElement.id), 'cp-meta');
    await pag.fill('#cp-meta', '72,5'); assert.match(await pag.textContent('#cp-meta-p'), /Emagrecer: [\d.]+ kcal por dia/); assert.ok(await larga() <= 0); if (process.env.FOTOS) await pag.screenshot({path: process.env.FOTOS + '/meta-' + tela.width + '.png'});
    const m = await pag.evaluate(() => ({f: parseFloat(getComputedStyle(document.querySelector('#cp-meta')).fontSize), h: Math.min(...Array.from(document.querySelectorAll('form[data-form=cp-meta] button')).map(b => b.getBoundingClientRect().height))})); assert.ok(m.f >= 16 && m.h >= 44, JSON.stringify(m));
    await pag.fill('#cp-meta', '5'); await c('form[data-form=cp-meta] [type=submit]'); assert.equal(await pag.locator('form[data-form=cp-meta]').count(), 1, 'número fora do limite não vale');
    await pag.fill('#cp-meta', '72,5'); await c('form[data-form=cp-meta] [type=submit]'); await pag.waitForSelector('[data-a=cp-meta]');
    assert.deepEqual(await pag.evaluate(() => { const f = window.T.fase(); return [f.tipo_fase_id, +f.peso_meta_kg, window.N.linhas('tb_fase').filter(x => !x.data_fim).length]; }), ['cutting', 72.5, 1]); assert.match(await pag.textContent('main'), /Começo da fase/); assert.match(await pag.textContent('main'), /72,5 kg · meta da fase/); if (process.env.FOTOS) await pag.screenshot({path: process.env.FOTOS + '/corpo-' + tela.width + '.png'});
    await fim();
  }
});
