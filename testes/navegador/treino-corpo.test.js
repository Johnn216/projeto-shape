// Telas de Treino e Corpo num navegador de verdade, em tela de celular e no modo demonstração (nada vai para o banco).
// O relógio do navegador é fixado numa segunda-feira (dia de Push no plano geral) para o teste não depender do dia em que roda.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');

const SEGUNDA = '2026-12-28T10:00:00-03:00', DOMINGO = '2027-01-03T10:00:00-03:00';
let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(opc) {
  opc = opc || {};
  const ctx = await nav.newContext({viewport: opc.tela || {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', colorScheme: opc.escuro ? 'dark' : 'light'}), pag = await ctx.newPage(), erros = [], fora = [];
  pag.on('pageerror', e => erros.push(e.message));
  pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1') return u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue();
    if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return r.fulfill({contentType: 'text/css', body: ''});
    fora.push(u.hostname); return r.abort();
  });
  await pag.clock.install({time: new Date(opc.agora || SEGUNDA)});
  await pag.goto(srv.url);
  await pag.waitForSelector(PRIMEIRO);
  await monta(pag, {peso_kg: 82.5, peso_meta_kg: 76, altura_cm: 178, data_nascimento: '1995-06-15'});
  await pag.waitForSelector('#tabs:not([hidden])');
  return {ctx, pag, erros, fora};
}
const aba = async (pag, nome) => { await pag.click('#tabs a[href="#' + nome + '"]'); await pag.waitForFunction(a => location.hash === '#' + a, nome); };
const aviso = (pag, re) => pag.waitForFunction(r => new RegExp(r).test(document.querySelector('#toast').textContent), re.source);
const contador = (pag, n) => pag.waitForFunction(v => (document.querySelector('.trn-ct b') || {}).textContent === String(v), n);
const semTransbordo = pag => pag.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const feitas = pag => pag.evaluate(() => window.N.linhas('tb_serie').filter(window.T.feita).sort((a, b) => a.concluida_em < b.concluida_em ? -1 : 1).map(x => ({carga: +x.carga_kg, reps: x.repeticoes, sobra: x.rir})));
// Uma sessão concluída, sete dias antes, com todos os exercícios do treino: é o histórico de onde o app tira a carga de hoje.
const historico = (pag, carga, reps) => pag.evaluate(([carga, reps]) => {
  const N = window.N, T = window.T, U = N.U, d = U.addDias(U.hoje(), -7), tr = T.treinos()[0], sid = U.uuid();
  N.grava('tb_sessao', {sessao_id: sid, treino_id: tr.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:00:00Z'});
  T.prescricao(tr.treino_id).forEach((te, i) => { const seid = U.uuid();
    N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: i + 1});
    for (let k = 1; k <= te.series_alvo; k++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: k, tipo_serie_id: 'trabalho', carga_kg: carga, repeticoes: reps == null ? te.repeticoes_max - 1 : reps, rir: 2, concluida_em: d + 'T10:30:00Z'}); });
  window.__app.render(true);
}, [carga, reps]);
// Dados do primeiro exercício do treino do dia, lidos do próprio app.
const primeiro = pag => pag.evaluate(() => { const T = window.T, N = window.N, te = T.prescricao(T.treinos()[0].treino_id)[0], ex = N.por('tb_exercicio', te.exercicio_id);
  return {nome: ex.nome, series: te.series_alvo, min: te.repeticoes_min, max: te.repeticoes_max, descanso: te.descanso_segundos, passo: +N.por('tb_tipo_equipamento', ex.tipo_equipamento_id).incremento_kg, total: T.prescricao(te.treino_id).reduce((n, x) => n + x.series_alvo, 0)}; });
const seg = t => { const m = /^(\d+):(\d\d)$/.exec(t.trim()); return m ? +m[1] * 60 + +m[2] : NaN; };

test('treino: primeira vez pede a carga; depois é um toque por série e o descanso começa sozinho', async () => {
  const {ctx, pag, erros, fora} = await abre();
  await aba(pag, 'treino'); await pag.waitForSelector('.sr-p');
  const ex = await primeiro(pag);
  assert.equal((await pag.locator('.trn-nome').textContent()).trim(), 'Push');
  assert.equal(await pag.locator('.exr.aberto').count(), 1, 'só um exercício aberto por vez');
  assert.equal(await pag.locator('.sr-p').count(), 1, 'só uma série com os botões grandes');
  assert.match(await pag.locator('.exr.aberto .exr-t b').textContent(), new RegExp(ex.nome));
  assert.equal(await pag.inputValue('.sr-p [data-tr=c]'), '', 'sem histórico não há carga sugerida');
  assert.equal(await pag.inputValue('.sr-p [data-tr=r]'), String(ex.max));

  await pag.click('[data-a=tr-feita]'); await aviso(pag, /Informe a carga/);
  assert.deepEqual(await feitas(pag), [], 'sem carga a série não é gravada como 0 kg');

  await pag.fill('.sr-p [data-tr=c]', '20'); await pag.click('[data-a=tr-feita]'); await contador(pag, 1);
  assert.deepEqual(await feitas(pag), [{carga: 20, reps: ex.max, sobra: null}]);
  assert.equal(await pag.inputValue('.sr-p [data-tr=c]'), '20', 'a série seguinte já vem com a carga que a pessoa usou');
  assert.match(await pag.locator('.sr-p .sr-rot').textContent(), /Série 2 de/);
  assert.equal(await pag.locator('.sr-l.ok').count(), 1);

  assert.equal(await pag.locator('#timer.on').count(), 1, 'o descanso começa sem ninguém pedir');
  const resto = seg(await pag.locator('#timer b').textContent());
  assert.ok(resto <= ex.descanso && resto >= ex.descanso - 5, 'descanso do exercício: ' + resto);
  assert.match(await pag.locator('#timer .t-n').textContent(), /A seguir: série 2 · 20 kg × \d+/);

  await pag.click('[data-a=tr-feita]'); await contador(pag, 2);              // um toque, sem digitar nada
  assert.equal((await feitas(pag)).length, 2);
  assert.ok(await semTransbordo(pag));
  assert.deepEqual(erros, []); assert.deepEqual(fora, []);
  await ctx.close();
});

test('treino: mais e menos, sobra opcional, corrigir e desmarcar uma série', async () => {
  const {ctx, pag, erros} = await abre();
  await aba(pag, 'treino'); await pag.waitForSelector('.sr-p'); await historico(pag, 20, 8);
  const ex = await primeiro(pag);
  assert.equal(await pag.inputValue('.sr-p [data-tr=c]'), '20', 'carga do treinador já preenchida');
  assert.equal(await pag.inputValue('.sr-p [data-tr=r]'), '9', 'mesma carga: uma repetição a mais que a última vez');
  assert.match(await pag.locator('.exr.aberto .sr-cab').textContent(), /Última \d/);

  // encostar o dedo e rolar a tela (o navegador cancela o toque) não pode mudar o número
  await pag.evaluate(() => { const b = document.querySelector('.stp[data-f=c] .stp-b[data-stp="1"]'); b.dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); b.dispatchEvent(new PointerEvent('pointercancel', {bubbles: true})); });
  assert.equal(await pag.inputValue('.sr-p [data-tr=c]'), '20');

  await pag.click('.stp[data-f=c] .stp-b[data-stp="1"]');
  assert.equal(await pag.inputValue('.sr-p [data-tr=c]'), String(20 + ex.passo).replace('.', ','));
  await pag.click('.stp[data-f=r] .stp-b[data-stp="-1"]');
  assert.equal(await pag.inputValue('.sr-p [data-tr=r]'), '8');
  await pag.click('[data-a=tr-rir][data-v="2"]');
  assert.equal(await pag.getAttribute('[data-a=tr-rir][data-v="2"]', 'aria-pressed'), 'true');
  await pag.click('[data-a=tr-feita]'); await contador(pag, 1);
  assert.deepEqual(await feitas(pag).then(l => l.slice(-1)), [{carga: 20 + ex.passo, reps: 8, sobra: 2}]);

  // segurar o botão repete o passo, e soltar não soma mais um
  const mais = pag.locator('.stp[data-f=r] .stp-b[data-stp="1"]'), antes = +(await pag.inputValue('.sr-p [data-tr=r]'));
  await mais.hover(); await pag.mouse.down(); await pag.clock.runFor(800); const durante = +(await pag.inputValue('.sr-p [data-tr=r]')); await pag.mouse.up();
  assert.ok(durante >= antes + 3, 'segurando: ' + antes + ' -> ' + durante);
  assert.equal(+(await pag.inputValue('.sr-p [data-tr=r]')), durante);
  // vale também com um campo focado, e para quando a janela perde o foco
  await pag.focus('.sr-p [data-tr=r]'); await mais.hover(); await pag.mouse.down(); await pag.clock.runFor(800); const comFoco = +(await pag.inputValue('.sr-p [data-tr=r]'));
  assert.ok(comFoco >= durante + 3, 'segurando com o campo focado: ' + durante + ' -> ' + comFoco);
  await pag.evaluate(() => window.dispatchEvent(new Event('blur'))); await pag.clock.runFor(400); assert.equal(+(await pag.inputValue('.sr-p [data-tr=r]')), comFoco, 'a janela perdeu o foco: para de somar'); await pag.mouse.up();
  for (let i = comFoco; i > durante; i--) await pag.click('.stp[data-f=r] .stp-b[data-stp="-1"]');
  assert.equal(+(await pag.inputValue('.sr-p [data-tr=r]')), durante);

  // corrigir a série já feita: tocar nela, mudar e salvar
  await pag.click('.sr-l.ok'); await pag.waitForFunction(() => /corrigindo/.test(document.querySelector('.sr-p .sr-rot').textContent));
  await pag.fill('.sr-p [data-tr=r]', '7'); await pag.click('[data-a=tr-feita]');
  await pag.waitForFunction(() => window.N.linhas('tb_serie').some(x => x.repeticoes === 7 && x.concluida_em));
  await contador(pag, 1);

  await pag.click('.sr-l.ok'); await pag.click('[data-a=tr-desmarca]'); await contador(pag, 0);
  assert.equal(await pag.evaluate(() => window.N.linhas('tb_serie').filter(x => window.T.feita(x) && x.concluida_em.slice(0, 10) >= window.N.U.hoje()).length), 0);
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('treino: terminar as séries abre o "Como foi", conclui, mostra o resumo; reabrir e excluir funcionam', async () => {
  const {ctx, pag, erros} = await abre();
  await aba(pag, 'treino'); await pag.waitForSelector('.sr-p'); await historico(pag, 10, null);
  const ex = await primeiro(pag);
  assert.equal(await pag.locator('[data-a=tr-concluir]').isDisabled(), true, 'sem série feita não dá para concluir');
  for (let i = 0; i < ex.total; i++) { await pag.click('[data-a=tr-feita]'); await contador(pag, i + 1); }
  await pag.waitForSelector('form[data-form="tr-fim"]'); await aviso(pag, /Todas as séries feitas/);
  assert.equal(await pag.locator('#timer.on').count(), 0, 'depois da última série não há descanso');
  assert.equal(await pag.locator('.exr.aberto').count(), 0);

  await pag.click('[data-a=tr-esf][data-v="8"]'); await pag.fill('#tr-nota', 'Ombro tranquilo');
  await pag.click('form[data-form="tr-fim"] button[type=submit]'); await pag.waitForSelector('.trn-ok');
  const s = await pag.evaluate(() => window.T.sessoesDoDia(window.N.U.hoje())[0]);
  assert.ok(s.concluida_em); assert.equal(s.esforco_percebido, 8); assert.equal(s.observacao, 'Ombro tranquilo');
  assert.match(await pag.locator('.trn-ok').textContent(), new RegExp('Treino concluído\\D*' + ex.total + '\\s*séries feitas'));
  assert.equal(await pag.locator('.sr-p').count(), 0, 'treino concluído não deixa série aberta');

  await pag.click('[data-a=tr-reabrir]'); await pag.waitForSelector('[data-a=tr-concluir]');
  assert.equal(await pag.evaluate(() => window.T.sessoesDoDia(window.N.U.hoje())[0].concluida_em), null);

  await pag.click('[data-a=tr-excluir]'); await pag.waitForFunction(() => /Toque de novo/.test(document.querySelector('[data-a=tr-excluir]').textContent));
  assert.equal(await pag.evaluate(() => window.T.sessoesDoDia(window.N.U.hoje()).length), 1, 'um toque só não apaga');
  await pag.click('[data-a=tr-excluir]'); await aviso(pag, /Treino excluído/); await contador(pag, 0);
  assert.equal(await pag.evaluate(() => window.T.sessoesDoDia(window.N.U.hoje()).length), 0);
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('treino: descanso com +30 s e pular, e o treino continua de onde parou depois de recarregar', async () => {
  const {ctx, pag, erros} = await abre();
  await aba(pag, 'treino'); await pag.waitForSelector('.sr-p'); await historico(pag, 20, 8);
  const ex = await primeiro(pag);
  await pag.click('[data-a=tr-feita]'); await contador(pag, 1); await pag.waitForSelector('#timer.on');
  const t0 = seg(await pag.locator('#timer b').textContent());
  await pag.click('[data-a=tr-t-mais]');
  const t1 = seg(await pag.locator('#timer b').textContent());
  assert.ok(t1 >= t0 + 28 && t1 <= t0 + 30, '+30 s: ' + t0 + ' -> ' + t1);
  assert.equal(await pag.getAttribute('.t-som', 'aria-pressed'), 'true');
  await pag.click("[data-a=t-som]");
  assert.equal(await pag.getAttribute('.t-som', 'aria-pressed'), 'false');

  await pag.clock.runFor(1500);                                           // o cache local grava com um pequeno atraso
  await pag.reload(); await pag.waitForSelector('.sr-p');
  assert.equal((await pag.locator('.trn-ct b').textContent()).trim(), '1', 'a série feita continua feita');
  assert.match(await pag.locator('.sr-p .sr-rot').textContent(), /Série 2 de/);
  await pag.waitForSelector('#timer.on');                                 // o descanso continua contando depois de recarregar
  assert.ok(seg(await pag.locator('#timer b').textContent()) > ex.descanso - 5);

  await pag.clock.fastForward((ex.descanso + 35) * 1000);                 // passou do fim: avisa que é hora da série
  await pag.waitForSelector('#timer.fim');
  assert.equal((await pag.locator('#timer b').textContent()).trim(), 'Vai!');
  await pag.click('[data-a=tr-t-pular]');
  assert.equal(await pag.locator('#timer.on').count(), 0);
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('treino: trocar o exercício, mais e menos série, exercício fora do plano e anotação', async () => {
  const {ctx, pag, erros} = await abre();
  await aba(pag, 'treino'); await pag.waitForSelector('.sr-p');
  const ex = await primeiro(pag), chips = () => pag.locator('.exr.aberto .sr > li:not(.sr-v)').count();
  assert.equal(await chips(), ex.series);
  await pag.click('[data-a=tr-mais-serie]'); await pag.waitForFunction(n => document.querySelectorAll('.exr.aberto .sr > li:not(.sr-v)').length === n, ex.series + 1);
  await pag.click('[data-a=tr-menos-serie]'); await pag.waitForFunction(n => document.querySelectorAll('.exr.aberto .sr > li:not(.sr-v)').length === n, ex.series);

  await pag.click('.exr.aberto [data-a=tr-painel][data-v=anotar]');
  await pag.fill('.exr.aberto [data-tr=anot]', 'banco no 4'); await pag.locator('.exr.aberto [data-tr=anot]').blur();
  assert.equal(await pag.evaluate(n => window.N.linhas('tb_exercicio').find(x => x.nome === n).anotacao, ex.nome), 'banco no 4');
  await pag.click('.exr.aberto [data-a=tr-painel][data-v=trocar]'); const troca = pag.locator('.exr.aberto [data-a=tr-sub]');
  if (await troca.count()) {
    const novo = await troca.first().textContent();
    await troca.first().click();
    await pag.waitForFunction(n => document.querySelector('.exr.aberto .exr-t b').textContent === n, novo);
    assert.equal(await pag.evaluate(() => { const N = window.N, se = N.linhas('tb_sessao_exercicio').sort((a, b) => a.ordem - b.ordem)[0]; return N.por('tb_exercicio', se.exercicio_id).nome; }), novo, 'a troca vale só para a sessão de hoje');
  }

  const cartoes = await pag.locator('.exr').count();
  await pag.click('[data-a=tr-extra]'); await pag.locator('.ex-pg .ex-p').first().click(); await aviso(pag, /entrou no treino/);
  assert.equal(await pag.locator('.exr').count(), cartoes + 1);
  assert.equal(await pag.locator('.exr.aberto .sr > li:not(.sr-v)').count(), 3, 'exercício fora do plano entra aberto, com 3 séries');
  await pag.click('.exr.aberto .exr-mais summary'); await pag.click('[data-a=tr-extra-rm]');
  await pag.waitForFunction(n => document.querySelectorAll('.exr').length === n, cartoes);
  assert.ok(await semTransbordo(pag));
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('treino: dia de descanso mostra a escolha de treino e deixa treinar mesmo assim', async () => {
  const {ctx, pag, erros} = await abre({agora: DOMINGO});
  await aba(pag, 'treino'); await pag.waitForSelector('.trn-nome');
  assert.equal((await pag.locator('.trn-nome').textContent()).trim(), 'Descanso');
  assert.equal(await pag.locator('.sr-p').count(), 0);
  await pag.locator('[data-a=tr-sel]').nth(1).click(); await pag.waitForSelector('.sr-p');
  assert.equal((await pag.locator('.trn-nome').textContent()).trim(), 'Pull');
  await pag.click('[data-a=tr-escolha]'); await pag.waitForSelector('#tr-data');   // registrar um treino de outro dia
  await pag.fill('#tr-data', '2026-12-30'); await pag.locator('#tr-data').blur();
  await pag.waitForFunction(() => /Registrando/.test(document.querySelector('.trn-topo').textContent));
  assert.equal((await pag.locator('.trn-nome').textContent()).trim(), 'Pernas', 'quarta-feira é dia de Pernas');
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('treino: os valores previstos seguem a carga do dia e a última sessão', async () => {
  const {ctx, pag} = await abre();
  const r = await pag.evaluate(() => {
    const te = {repeticoes_min: 6, repeticoes_max: 10}, vazia = () => ({serie_id: 's', carga_kg: null, repeticoes: null, concluida_em: null});
    const it = n => ({te, series: Array.from({length: n}, vazia)}), ult = (c, reps) => ({series: reps.map(x => ({carga_kg: c, repeticoes: x}))}), P = window.TR.previsto;
    const comFeita = it(3); comFeita.series[0] = {serie_id: 'a', carga_kg: 24, repeticoes: 8, concluida_em: '2026-12-28T10:00:00Z'};
    return {
      primeira: P(it(3), 0, {carga: null, ultima: null, tipo: 'primeira'}),
      subiu: P(it(3), 0, {carga: 22, ultima: ult(20, [10, 10, 10]), tipo: 'subir'}),
      manter: P(it(4), 1, {carga: 20, ultima: ult(20, [10, 9, 8, 7]), tipo: 'manter'}),
      reduzir: P(it(3), 0, {carga: 18, ultima: ult(20, [5, 5, 4]), tipo: 'reduzir'}),
      semDegrau: P(it(3), 0, {carga: 0, ultima: ult(0, [10, 10, 10]), tipo: 'subir'}),
      cargaDeHoje: P(comFeita, 1, {carga: 20, ultima: ult(20, [9, 9, 9]), tipo: 'manter'})
    };
  });
  assert.deepEqual(r.primeira, {c: null, r: 10}, 'primeira vez: topo da faixa, sem carga');
  assert.deepEqual(r.subiu, {c: 22, r: 8}, 'carga subiu: menos repetições, dentro da faixa');
  assert.deepEqual(r.manter, {c: 20, r: 9}, 'mesma carga: pelo menos o que fez nessa série');
  assert.deepEqual(r.reduzir, {c: 18, r: 8}, 'carga desceu: meio da faixa');
  assert.deepEqual(r.semDegrau, {c: 0, r: 11}, 'peso do corpo no topo: uma repetição a mais');
  assert.deepEqual(r.cargaDeHoje, {c: 24, r: 7}, 'a carga que a pessoa usou hoje vale mais que a sugerida');
  await ctx.close();
});

test('corpo: peso com um campo e um botão, outro dia, apagar com desfazer e medidas opcionais', async () => {
  const {ctx, pag, erros, fora} = await abre();
  await aba(pag, 'corpo'); await pag.waitForSelector('form[data-form="cp-peso"] #cp-peso');
  const pesagens = () => pag.evaluate(() => window.T.medicoes('peso_kg').map(m => [m.data_medicao, +m.valor]));
  assert.equal(await pag.locator('#app form').first().getAttribute('data-form'), 'cp-peso', 'o peso é a primeira coisa da tela');
  assert.equal(await pag.inputValue('#cp-peso'), '82,5', 'o campo já vem com o último peso');
  assert.equal(await pag.locator('form[data-form="cp-medidas"]').count(), 0, 'medidas com fita ficam recolhidas');
  assert.match(await pag.locator('[data-a=cp-med]').textContent(), /Opcional/);

  for (let i = 0; i < 3; i++) await pag.click('.crp-stp .stp-b[data-stp="1"]');
  assert.equal(await pag.inputValue('#cp-peso'), '82,8');
  await pag.click('form[data-form="cp-peso"] button[type=submit]'); await aviso(pag, /Peso de hoje salvo/);
  assert.deepEqual(await pesagens(), [['2026-12-28', 82.8]], 'salvar de novo no mesmo dia troca o valor, não duplica');

  await pag.click('[data-a=cp-dia]'); await pag.fill('#cp-data', '2026-12-26'); await pag.locator('#cp-data').blur();
  await pag.fill('#cp-peso', '83,4'); await pag.click('form[data-form="cp-peso"] button[type=submit]'); await aviso(pag, /Peso de 26\/12 salvo/);
  assert.deepEqual(await pesagens(), [['2026-12-26', 83.4], ['2026-12-28', 82.8]]);
  assert.equal(await pag.locator('svg.graf').count(), 1, 'com duas pesagens aparece a curva');
  assert.match(await pag.locator('.crp').textContent(), /média de 7 dias/);

  await pag.locator('[data-a=cp-rm]').first().click(); await pag.waitForSelector('[data-a=cp-desfaz]');
  assert.equal((await pesagens()).length, 1);
  await pag.click('[data-a=cp-desfaz]'); await pag.waitForFunction(() => !document.querySelector('[data-a=cp-desfaz]'));
  assert.deepEqual(await pesagens(), [['2026-12-26', 83.4], ['2026-12-28', 82.8]], 'desfazer devolve a pesagem');

  await pag.fill('#cp-peso', ''); await pag.click('form[data-form="cp-peso"] button[type=submit]'); await aviso(pag, /Digite o peso/);

  await pag.click('[data-a=cp-med]'); await pag.waitForSelector('form[data-form="cp-medidas"]');
  await pag.click('form[data-form="cp-medidas"] button[type=submit]'); await aviso(pag, /Preencha pelo menos uma medida/);
  await pag.fill('#cp-m-cintura_cm', '88'); await pag.click('form[data-form="cp-medidas"] button[type=submit]'); await aviso(pag, /Medidas salvas/);
  assert.deepEqual(await pag.evaluate(() => window.T.medicoes('cintura_cm').map(m => +m.valor)), [88]);
  assert.match(await pag.locator('[data-a=cp-med]').textContent(), /Cintura 88,0 cm/);
  assert.ok(await semTransbordo(pag));
  assert.deepEqual(erros, []); assert.deepEqual(fora, []);
  await ctx.close();
});

test('treino e corpo em tela estreita (360 px), no escuro: nada passa da largura e os botões têm tamanho de dedo', async () => {
  const {ctx, pag, erros} = await abre({tela: {width: 360, height: 740}, escuro: true});
  // Alvo de toque: 44 px nos dois sentidos. A exceção são os trechos da barra de progresso (um por exercício), que são um atalho: 44 de altura, 24 de largura no mínimo.
  const pequenos = () => pag.evaluate(() => Array.from(document.querySelectorAll('#app button, #app select, #app summary, #app input:not([type=range]), #timer button')).filter(el => el.offsetParent)
    .map(el => { const r = el.getBoundingClientRect(), alvo = el.matches('input') && el.closest('label') ? el.closest('label').getBoundingClientRect() : r; return {q: (el.dataset.a || el.className || el.tagName) + ' ' + Math.round(alvo.width) + 'x' + Math.round(alvo.height), ok: alvo.height >= 43.5 && alvo.width >= (el.dataset.a === 'tr-ir' ? 24 : 43.5), nome: (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || el.id || '').trim()}; }));
  await aba(pag, 'treino'); await pag.waitForSelector('.sr-p'); await historico(pag, 20, 8);
  await pag.click('[data-a=tr-feita]'); await pag.waitForSelector('#timer.on'); await pag.click('.exr.aberto .exr-mais summary'); await pag.click('[data-a=tr-escolha]');
  let l = await pequenos();
  assert.deepEqual(l.filter(x => !x.ok).map(x => x.q), [], 'alvo de toque menor que 44 px no treino');
  assert.deepEqual(l.filter(x => !x.nome).map(x => x.q), [], 'controle sem nome para leitor de tela no treino');
  assert.ok(await semTransbordo(pag), 'treino passa da largura');
  await pag.click('[data-a=tr-escolha]'); await pag.click('[data-a=tr-concluir]'); await pag.waitForSelector('form[data-form="tr-fim"]');
  l = await pequenos();
  assert.deepEqual(l.filter(x => !x.ok).map(x => x.q), [], 'alvo de toque menor que 44 px no fim do treino');
  assert.ok(await semTransbordo(pag), 'fim do treino passa da largura');
  await aba(pag, 'corpo'); await pag.waitForSelector('#cp-peso'); await pag.click('[data-a=cp-med]'); await pag.click('[data-a=cp-dia]');
  l = await pequenos();
  assert.deepEqual(l.filter(x => !x.ok).map(x => x.q), [], 'alvo de toque menor que 44 px no corpo');
  assert.deepEqual(l.filter(x => !x.nome).map(x => x.q), [], 'controle sem nome para leitor de tela no corpo');
  assert.ok(await semTransbordo(pag), 'corpo passa da largura');
  assert.deepEqual(erros, []);
  await ctx.close();
});

test('meta de peso abaixo do saudável: avisa sem impedir, no primeiro acesso e em Corpo', async () => {
  const {ctx, pag, erros} = await abre({tela: {width: 360, height: 740}}), av = id => pag.locator('#' + id), RE = /abaixo do peso saudável para a sua altura.*médico ou nutricionista/;
  await aba(pag, 'corpo'); assert.equal((await av('cp-meta-b').textContent()), '', 'meta de 76 kg com 1,78 m não tem aviso');
  await pag.click('[data-a=cp-meta]'); await pag.fill('#cp-meta', '70'); assert.equal(await av('cp-meta-b').isVisible(), false); assert.match(await pag.textContent('#cp-meta-p'), /Emagrecer/);
  await pag.fill('#cp-meta', '50'); assert.match(await av('cp-meta-b').textContent(), RE); assert.ok(await av('cp-meta-b').isVisible()); assert.match(await pag.textContent('#cp-meta-p'), /Manter o peso: [\d.]+ kcal por dia/); assert.doesNotMatch(await pag.textContent('#cp-meta-p'), /Emagrecer|por semana/);
  assert.ok(await semTransbordo(pag)); if (process.env.FOTOS) await pag.locator('form[data-form=cp-meta]').screenshot({path: process.env.FOTOS + '/meta-baixa.png'});
  await pag.fill('#cp-meta', '3'); assert.equal(await av('cp-meta-b').textContent(), '', 'número pela metade não assusta');
  const kcal = await pag.evaluate(() => window.T.gasto(window.N.U.hoje()).tdee || window.T.gasto(window.N.U.hoje()).formula);
  await pag.fill('#cp-meta', '50'); await pag.click('form[data-form=cp-meta] [type=submit]'); await pag.waitForSelector('[data-a=cp-meta]');
  const r = await pag.evaluate(() => [+window.T.fase().peso_meta_kg, window.T.meta('kcal', window.N.U.hoje())]); assert.equal(r[0], 50, 'a escolha é da pessoa'); assert.ok(r[1] >= kcal - 50, 'sem déficit: ' + r[1] + ' de ' + kcal);
  assert.match(await av('cp-meta-b').textContent(), RE, 'o cartão segue avisando');
  // Meta baixa salva por uma versão antiga: fase de emagrecer no banco, sem contagem até a meta na tela.
  await pag.evaluate(() => { const {N} = window, U = N.U, f = window.T.fase(); N.grava('tb_fase', Object.assign({}, f, {tipo_fase_id: 'cutting', data_inicio: U.addDias(U.hoje(), -30)})); for (let i = 9; i >= 1; i--) N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: U.addDias(U.hoje(), -i), valor: 82.5, origem_medicao_id: 'manual'}); window.__app.render(true); });
  const tend = pag.locator('section.card', {has: pag.locator('h2', {hasText: 'Tendência'})}), tt = await tend.textContent(); assert.match(tt, /Manutenção/); assert.doesNotMatch(tt, /No ritmo|meta/); assert.equal(await tend.locator('.regua').count(), 0); await aba(pag, 'hoje'); assert.match(await pag.textContent('main'), /Meta de 50 kg/); assert.equal(await pag.locator('main .regua').count(), 0, 'Hoje também não conta o caminho'); await aba(pag, 'corpo'); if (process.env.FOTOS) await pag.screenshot({path: process.env.FOTOS + '/corpo-baixa.png', fullPage: true}); assert.deepEqual(erros, []); await ctx.close();
  const c2 = await nav.newContext({viewport: {width: 360, height: 740}, locale: 'pt-BR'}), p2 = await c2.newPage(); await c2.route('**/js/config.js', x => x.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'})); await c2.route(/fonts\./, x => x.fulfill({contentType: 'text/css', body: ''}));
  await p2.goto(srv.url); await p2.waitForSelector(PRIMEIRO); await p2.click('[data-a="in-pula"]'); await p2.fill('#i-peso', '60'); await p2.fill('#i-meta', '48'); assert.equal(await p2.locator('#i-meta-b').textContent(), '', 'sem altura não há como saber');
  await p2.fill('#i-altura', '170'); assert.match(await p2.locator('#i-meta-b').textContent(), RE); if (process.env.FOTOS) await p2.screenshot({path: process.env.FOTOS + '/inicio-baixa.png', fullPage: true});
  await p2.fill('#i-meta', '58'); assert.equal(await p2.locator('#i-meta-b').isVisible(), false);
  await p2.fill('#i-meta', '48'); await p2.fill('#i-nasc', '1995-06-15'); await p2.selectOption('#i-sexo', 'feminino'); await p2.locator('form[data-form=inicio] [type=submit]').click(); await p2.waitForSelector('#tabs:not([hidden])'); assert.equal(await p2.evaluate(() => +window.T.fase().peso_meta_kg), 48); await c2.close();
});
