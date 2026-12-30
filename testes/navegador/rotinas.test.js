// Rotinas num navegador de verdade, no modo demonstração: programas prontos, planos guardados, duplicar, treino feito, alvo por série e arquivo.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');

const SEGUNDA = '2026-12-28T10:00:00-03:00';
let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(opc) {
  opc = opc || {};
  const ctx = await nav.newContext({viewport: opc.tela || {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', colorScheme: opc.tema || 'light', acceptDownloads: true}), pag = await ctx.newPage(), erros = [], fora = [];
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1') return u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue();
    fora.push(u.hostname); return r.abort();
  });
  await pag.clock.install({time: new Date(SEGUNDA)});
  await pag.goto(srv.url); await pag.waitForSelector(PRIMEIRO);
  await monta(pag, {peso_kg: 82.5, peso_meta_kg: 76, altura_cm: 178, data_nascimento: '1995-06-15'}); await pag.waitForSelector('#tabs:not([hidden])');
  await pag.click('#tabs a[href="#plano"]'); await pag.waitForSelector('#pt-plano');
  const c = (s, n) => pag.locator(s).nth(n || 0).click(), plano = () => pag.evaluate(() => window.T.plano().nome);
  return {ctx, pag, erros, c, plano, fim: async () => { assert.deepEqual(erros, []); assert.deepEqual(fora, [], 'nada sai do aparelho'); await ctx.close(); }};
}
// Um treino feito na semana passada, com aquecimento e cargas diferentes.
const treinoFeito = pag => pag.evaluate(() => {
  const {N, T} = window, U = N.U, t = T.treinos()[0], te = T.prescricao(t.treino_id)[0], dia = U.addDias(U.hoje(), -4), sid = U.uuid(), seid = U.uuid();
  N.grava('tb_sessao', {sessao_id: sid, treino_id: t.treino_id, data_sessao: dia, iniciada_em: dia + 'T10:00:00Z', concluida_em: dia + 'T11:00:00Z'});
  N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1});
  [['aquecimento', 20, 12], ['trabalho', 40, 10], ['trabalho', 45, 8]].forEach((x, i) => N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: i + 1, tipo_serie_id: x[0], carga_kg: x[1], repeticoes: x[2], rir: 2, concluida_em: dia + 'T10:30:00Z'}));
  return N.linhas('tb_serie').length;
});

test('programa pronto: filtra, mostra a prévia e entra em uso; o plano de antes fica guardado e volta com um toque', async () => {
  const {pag, c, plano, fim} = await abre(), antes = await plano(), n = await treinoFeito(pag);
  await c('[data-pt=programas]'); await c('[data-pt=objetivo][data-id=todos]'); assert.ok(await pag.locator('[data-pt=programa]').count() >= 70);
  await pag.selectOption('#pt-f-equip', 'halteres'); await pag.selectOption('#pt-f-dias', '4'); const nomes = await pag.locator('[data-pt=programa] b').allTextContents(); assert.ok(nomes.length > 0 && nomes.length < 70);
  await pag.selectOption('#pt-f-nivel', 'iniciante'); await pag.selectOption('#pt-f-equip', 'kettlebell'); await c('[data-pt=limpa]'); assert.ok(await pag.locator('[data-pt=programa]').count() >= 70);
  await pag.selectOption('#pt-f-equip', 'halteres'); await c('[data-pt=programa]'); const nome = await pag.textContent('.pt-topo h1'); assert.equal(await plano(), antes, 'a prévia não muda nada');
  await c('[data-pt=usar-este]'); await pag.waitForSelector('#pt-guardados'); assert.equal(await plano(), nome); assert.match(await pag.textContent('#pt-guardados'), new RegExp(antes));
  await c('#pt-guardados [data-pt=usar]'); await pag.waitForFunction(x => window.T.plano().nome === x, antes);
  assert.equal(await pag.evaluate(() => window.N.linhas('tb_serie').length), n, 'o histórico continua inteiro'); await fim();
});

test('corrida: a prévia mostra os passos, o treino traz o passo do dia e o tempo feito vira cardio', async () => {
  const {pag, c, fim} = await abre({tela: {width: 360, height: 740}}); await c('[data-pt=programas]'); await c('[data-pt=objetivo][data-id=corrida]'); await c('#pt-lista [data-pt=programa] >> text=Começar a correr do zero');
  assert.match(await pag.textContent('#pt-seguir'), /7 × 1 min, 6 × 1:30 min, .*, 30 min\. Sobe a cada 3 treinos completos\./);
  await c('[data-pt=usar-este]'); await pag.waitForSelector('#pt-guardados');
  // Uma semana já feita, pelas mesmas regras da tela.
  await pag.evaluate(() => { const {N, T, RT} = window, U = N.U, t = T.treinos()[0]; [7, 5, 2].forEach(n => { const d = U.addDias(U.hoje(), -n), e = RT.gravaRascunho(RT.rascunho(d, t.treino_id));
    e.itens.forEach(it => { const px = RT.dica(it, d, t.treino_id); it.series.forEach((x, j) => { const v = RT.previsto(it, j, px); N.grava('tb_serie', Object.assign({}, x, {repeticoes: v.r || null, tempo_segundos: v.t || null, concluida_em: d + 'T10:00:00Z'})); }); });
    N.grava('tb_sessao', Object.assign({}, N.por('tb_sessao', e.sessao.sessao_id), {iniciada_em: d + 'T09:30:00Z', concluida_em: d + 'T10:10:00Z'})); }); });
  await c('#tabs a[href="#treino"]'); await pag.locator('.exr-cab', {hasText: 'Corrida com pausas andando'}).click(); const card = pag.locator('.exr.aberto');
  assert.match(await card.locator('.exr-cab small').textContent(), /6 × 1:30 min · descanso 2:00/); assert.match(await card.locator('.coach').textContent(), /Subiu: passo 2 de 9.*Hoje: 6 × 1:30 min/); assert.equal(await card.locator('.sr > li:not(.sr-v)').count(), 6);
  assert.ok(await pag.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'nada sai da tela');
  assert.equal(await pag.evaluate(() => window.T.cardioMin(window.N.U.addDias(window.N.U.hoje(), -7), window.N.U.hoje())), 63); await fim();
});
test('programas por objetivo: escolhe o objetivo, vê o que mais combina, lê como seguir e volta para o mesmo ponto', async () => {
  const {pag, c, fim} = await abre(); await c('[data-pt=programas]');
  assert.equal(await pag.locator('[data-pt=objetivo]:not([data-id=todos])').count(), 9); assert.equal(await pag.locator('[data-pt=objetivo] .mov').count(), 9, 'cada objetivo tem o seu desenho'); assert.equal(await pag.locator('[data-pt=programa]').count(), 0);
  await c('[data-pt=objetivo][data-id=corrida]'); assert.equal(await pag.textContent('.pt-topo h1'), 'Correr melhor'); assert.equal(await pag.locator('#pt-combina').count(), 0, 'sem respostas não há sugestão');
  const total = await pag.locator('[data-pt=programa]').count(); assert.ok(total >= 7 && total < 20); assert.match(await pag.textContent('[data-pt=programa] b'), /Começar a correr do zero|Força para quem corre/);
  await pag.selectOption('#pt-f-nivel', 'intermediario'); await c('#pt-lista [data-pt=programa] >> text=10 km'); assert.equal(await pag.textContent('.pt-topo h1'), '10 km: corrida e força juntas');
  assert.equal(await pag.locator('.pt-sem .tem').count(), 5); const seg = await pag.textContent('#pt-seguir'); for (const x of ['Para avançar', 'Cardio', 'Não foi revisado por um profissional']) assert.ok(seg.includes(x), x);
  assert.ok(await pag.locator('.pt-fontes a[href^="https://"]').count() >= 2);
  await c('[data-pt=programas]'); assert.equal(await pag.inputValue('#pt-f-nivel'), 'intermediario', 'o filtro fica'); await c('[data-pt=limpa]'); assert.equal(await pag.locator('[data-pt=programa]').count(), total);
  await pag.evaluate(() => { document.querySelector('main').scrollTop = 500; }); const y = await pag.evaluate(() => document.querySelector('main').scrollTop); await pag.evaluate(() => Array.from(document.querySelectorAll('[data-pt=programa]')).pop().click()); await c('[data-pt=programas]'); assert.equal(await pag.evaluate(() => document.querySelector('main').scrollTop), y, 'volta para o mesmo ponto');
  await c('[data-pt=objetivos]'); assert.equal(await pag.locator('[data-pt=objetivo]').count(), 10); await c('[data-pt=fecha]'); await pag.waitForSelector('#pt-plano');
  await pag.evaluate(() => window.N.grava('tb_preferencia_programa', Object.assign({}, window.N.linhas('tb_preferencia_programa')[0] || {}, {nivel: 'iniciante', dias_semana: 3, equipamentos: ['peso_corporal']})));
  await c('[data-pt=programas]'); await c('[data-pt=objetivo][data-id=luta]'); assert.match(await pag.textContent('#pt-combina'), /Preparação de luta em casa.*Feito para lutar melhor/s); await fim();
});

test('planos guardados: guardar, pôr em pasta, copiar, editar sem usar e excluir', async () => {
  const {pag, c, plano, fim} = await abre(), nome = await plano();
  await c('[data-pt=guardar-uso]'); await c('#pt-guardados [data-pt=ver]'); await pag.fill('#pt-pasta', 'Academia'); await pag.press('#pt-pasta', 'Tab');
  await c('[data-pt=duplicar]'); assert.equal(await pag.textContent('.pt-topo h1'), nome + ' (2)'); await c('[data-pt=ajustar]'); await pag.fill('#ed-nome', 'Plano de viagem'); await c('[data-a=ed-guarda]');
  await pag.waitForSelector('#pt-guardados'); assert.equal(await plano(), nome, 'editar um plano guardado não troca o plano em uso');
  const txt = await pag.textContent('#pt-guardados'); assert.match(txt, /Academia/); assert.match(txt, /Plano de viagem/); assert.match(txt, /em uso/);
  await pag.locator('#pt-guardados [data-pt=ver]', {hasText: 'Plano de viagem'}).click(); await c('[data-pt=excluir]'); assert.equal(await pag.evaluate(() => window.PL.guardados().length), 2, 'o primeiro toque só pergunta'); await c('[data-pt=excluir]');
  await pag.waitForSelector('#pt-guardados'); assert.equal(await pag.evaluate(() => window.PL.guardados().length), 1); await fim();
});

test('alvo por série, nota e supersérie: escreve no editor, salva e reabre igual', async () => {
  const {pag, c, fim} = await abre(); await c('[data-a=ed-abrir]');
  await c('[data-a=ed-x-mais]'); await c('[data-a=ed-l-abre]'); await pag.selectOption('#ed-l-0-0-0-tipo_serie_id', 'aquecimento'); await pag.fill('#ed-l-0-0-0-carga_kg', '22,5');
  await pag.fill('#ed-l-0-0-1-carga_kg', '40'); await pag.fill('#ed-l-0-0-1-repeticoes_min', '6'); await pag.click('#ed-l-0-0-1-repeticoes_max'); assert.equal(await pag.evaluate(() => document.activeElement.id), 'ed-l-0-0-1-repeticoes_max', 'passar de um campo para o outro não perde o toque');
  await pag.fill('#ed-l-0-0-1-repeticoes_max', '4'); await pag.press('#ed-l-0-0-1-repeticoes_max', 'Tab'); assert.match(await pag.textContent('#ed-av'), /série 2: repetições/); assert.ok(await pag.isDisabled('[data-a=ed-salvar]'));
  await pag.fill('#ed-l-0-0-1-repeticoes_max', '8'); await pag.press('#ed-l-0-0-1-repeticoes_max', 'Tab'); assert.ok(!await pag.isDisabled('[data-a=ed-salvar]'));
  await c('[data-a=ed-l-add]'); await pag.fill('#ed-o-0-0', 'Banco no 4'); await c('[data-a=ed-x-junta]'); assert.equal(await pag.locator('#ed-t-0 .edx.ss').count(), 2); await c('[data-a=ed-salvar]'); await pag.waitForSelector('#pt-plano');
  assert.match(await pag.textContent('#pt-plano .pt-ss'), /Banco no 4/); await c('[data-a=ed-abrir]'); assert.match(await pag.textContent('#ed-rx-0-0'), /aquecimento.*com nota/); await c('[data-a=ed-x-mais]');
  assert.equal(await pag.inputValue('#ed-l-0-0-0-carga_kg'), '22,5'); assert.equal(await pag.inputValue('#ed-l-0-0-0-tipo_serie_id'), 'aquecimento'); assert.equal(await pag.inputValue('#ed-l-0-0-1-repeticoes_max'), '8'); assert.equal(await pag.inputValue('#ed-o-0-0'), 'Banco no 4');
  await c('[data-a=ed-l-unico]'); assert.ok(await pag.isVisible('#ed-s-0-0')); await c('[data-a=ed-cancelar]'); await fim();
});

const ordem = (pag, ti) => pag.evaluate(i => window.__app.E.ui.ed.d.treinos[i || 0].ex.map(x => window.N.por('tb_exercicio', x.exercicio_id).nome), ti);
test('editor: cada exercício é uma linha, abre um por vez sem a tela pular, e a linha acompanha o que se digita', async () => {
  const {pag, c, fim} = await abre(); await c('[data-a=ed-abrir]'); assert.equal(await pag.locator('.edx-c').count(), 0); assert.ok(await pag.locator('.edx').count() > 12); assert.ok(await pag.evaluate(() => document.querySelector('#app').scrollHeight) < 3300);
  await c('[data-a=ed-x-mais]'); const alvo = pag.locator('#ed-t-0 [data-a=ed-x-mais]').nth(3); await alvo.scrollIntoViewIfNeeded(); const y = (await alvo.boundingBox()).y; await alvo.click();
  assert.equal(await pag.locator('.edx-c').count(), 1, 'abrir um fecha o outro'); assert.ok(Math.abs((await alvo.boundingBox()).y - y) <= 2, 'a linha tocada fica no lugar'); assert.equal(await alvo.getAttribute('aria-expanded'), 'true');
  await pag.fill('#ed-a-0-3', '5'); await pag.press('#ed-a-0-3', 'Tab'); assert.match(await pag.textContent('#ed-rx-0-3'), /× 5–/); assert.equal(await pag.evaluate(() => document.activeElement.id), 'ed-b-0-3');
  await c('[data-a=ed-vol]'); assert.equal(await pag.locator('#ed-av .vol .item').count(), 10); await pag.fill('#ed-a-0-3', '6'); await pag.press('#ed-a-0-3', 'Tab'); assert.equal(await pag.locator('#ed-av .vol .item').count(), 10, 'digitar não fecha a lista'); await fim();
});

test('editor: muda a ordem arrastando, pelos botões e pelo teclado; Esc e soltar no lugar não mudam nada', async () => {
  const {pag, c, fim} = await abre({tela: {width: 360, height: 740}}); await c('[data-a=ed-abrir]'); const antes = await ordem(pag), alca = i => pag.locator('#ed-t-0 .edx-h').nth(i);
  await pag.evaluate(() => document.querySelector('#ed-t-0 .edx').scrollIntoView({block: 'center'}));
  const leva = async (de, para, solta) => { const a = await alca(de).boundingBox(), b = await alca(para).boundingBox(), x = a.x + a.width / 2; await pag.mouse.move(x, a.y + a.height / 2); await pag.mouse.down(); await pag.mouse.move(x, a.y + a.height / 2 + 12 * Math.sign(para - de), {steps: 3}); await pag.mouse.move(x, b.y + b.height / 2 + 6 * Math.sign(para - de), {steps: 8}); await pag.clock.runFor(60); if (solta) await solta(); await pag.mouse.up(); };
  await leva(0, 2); assert.deepEqual(await ordem(pag), [antes[1], antes[2], antes[0]].concat(antes.slice(3)), 'desceu duas'); await leva(2, 0); assert.deepEqual(await ordem(pag), antes, 'voltou');
  await leva(0, 2, () => pag.keyboard.press('Escape')); assert.deepEqual(await ordem(pag), antes, 'Esc desiste'); assert.equal(await pag.locator('.edx.leva,.edx.pre,.edx.pos').count(), 0);
  await alca(0).focus(); await pag.keyboard.press('ArrowDown'); await pag.keyboard.press('ArrowDown'); assert.deepEqual(await ordem(pag), [antes[1], antes[2], antes[0]].concat(antes.slice(3)), 'o foco segue o exercício'); await pag.keyboard.press('ArrowUp'); await pag.keyboard.press('ArrowUp'); assert.deepEqual(await ordem(pag), antes);
  await alca(0).click(); assert.equal(await pag.locator('.edx-c').count(), 1, 'tocar na alça sem arrastar abre'); await c('[data-a=ed-x-desce]'); await c('[data-a=ed-x-desce]'); assert.deepEqual(await ordem(pag), [antes[1], antes[2], antes[0]].concat(antes.slice(3)));
  await c('[data-a=ed-x-sobe]'); await c('[data-a=ed-x-sobe]'); await c('[data-a=ed-x-junta]'); await c('[data-a=ed-x-mais]'); await pag.evaluate(() => document.querySelector('#ed-t-0 .edx').scrollIntoView({block: 'center'})); await leva(0, 3); assert.deepEqual((await ordem(pag)).slice(0, 4), [antes[2], antes[3], antes[1], antes[0]], 'a supersérie anda junta'); assert.equal(await pag.locator('#ed-t-0 .edx.ss').count(), 2); await fim();
});

test('duplicar pelo plano e criar rotina pelo histórico e pelo editor', async () => {
  const {pag, c, fim} = await abre(); await treinoFeito(pag); const n = await pag.evaluate(() => window.T.treinos().length);
  await c('[data-pt=dup-treino]'); await pag.waitForSelector('#ed-t-' + n); await c(`#ed-t-${n} [data-a=ed-dia][data-dia="0"]`); await c('[data-a=ed-salvar]'); await pag.waitForSelector('#pt-plano'); assert.equal(await pag.evaluate(() => window.T.treinos().length), n + 1);
  await pag.evaluate(() => { location.hash = 'historico'; }); await pag.waitForSelector('.ht-l'); await c('.ht-l'); await c('[data-pt=da-sessao]'); await pag.waitForSelector('#ed-t-' + (n + 1)); assert.equal(await pag.evaluate(() => location.hash), '#plano');
  await c(`#ed-t-${n + 1} [data-a=ed-x-mais]`); assert.equal(await pag.inputValue(`#ed-l-${n + 1}-0-2-carga_kg`), '45', 'as cargas de cada série vieram do treino feito');
  await c('[data-a=ed-feitos]'); await c('[data-a=ed-feito]'); await pag.waitForSelector('#ed-t-' + (n + 2)); await c('[data-a=ed-t-mais]'); await c('[data-a=ed-t-dup]'); await pag.waitForSelector('#ed-t-' + (n + 3)); await c('[data-a=ed-salvar]'); await pag.waitForSelector('#pt-plano'); assert.equal(await pag.evaluate(() => window.T.treinos().length), n + 4); await fim();
});

test('arquivo: um manda, o outro vê a prévia e usa; arquivo inválido é recusado com o motivo na tela', async () => {
  const a = await abre(); const [baixa] = await Promise.all([a.pag.waitForEvent('download'), a.c('#pt-plano .sec [data-pt=enviar]')]), um = fs.readFileSync(await baixa.path(), 'utf8'), [todo] = await Promise.all([a.pag.waitForEvent('download'), a.c('[data-sec=enviar-plano] [data-pt=enviar]')]), plano = fs.readFileSync(await todo.path(), 'utf8'); assert.match(baixa.suggestedFilename(), /^treino-.+\.json$/); await a.fim();
  const {pag, c, plano: emUso, fim} = await abre({tela: {width: 360, height: 740}}), antes = await emUso(), n = await pag.evaluate(() => window.T.treinos().length);
  const manda = async (nome, txt) => { const [f] = await Promise.all([pag.waitForEvent('filechooser'), c('[data-pt=arquivo]')]); await f.setFiles({name: nome, mimeType: 'application/octet-stream', buffer: Buffer.from(txt)}); };
  await manda('foto.jpg', '\u00ff\u00d8 nada a ver'); await pag.waitForSelector('#pt-plano [role=alert]'); assert.match(await pag.textContent('#pt-plano [role=alert]'), /não é um treino do Projeto Shape.*Nada mudou/); assert.equal(await emUso(), antes);
  await manda('cortado.json', plano.slice(0, plano.length / 2)); await pag.waitForFunction(() => /cortado/.test((document.querySelector('#pt-plano [role=alert]') || {}).textContent || ''));
  await manda('treino.txt', um); await pag.waitForSelector('[data-pt=somar]'); assert.equal(await pag.locator('#pt-plano').count(), 0); await c('[data-pt=somar]'); await pag.waitForSelector('#ed-t-' + n); await c('[data-a=ed-cancelar]'); assert.equal(await pag.evaluate(() => window.T.treinos().length), n);
  await manda('plano.json', plano); await pag.waitForSelector('[data-pt=usar-este]'); assert.equal(await pag.locator('[data-pt=somar]').count(), 0); await c('[data-pt=ajustar]'); await pag.fill('#ed-nome', 'Plano recebido'); await c('[data-a=ed-salvar]'); await pag.waitForSelector('#pt-plano'); assert.equal(await emUso(), 'Plano recebido'); await fim();
});

test('o treinador abre um programa montado no editor antes de valer', async () => {
  const {pag, c, plano, fim} = await abre(), antes = await plano(), conta = () => pag.evaluate(() => window.N.linhas('tb_exercicio').length), n = await conta();
  await pag.evaluate(() => { location.hash = 'hoje'; }); await pag.waitForFunction(() => window.__app.E.tab === 'hoje');
  const monta = () => pag.evaluate(() => window.ED.abreRascunho({nome: 'Montado', treinos: [{nome: 'A', foco: '', dias: [1, 4], ex: [{catalogo_id: 'balanco-com-kettlebell', series_alvo: 3, repeticoes_min: 12, repeticoes_max: 15, descanso_segundos: 60, rir_alvo: 2}]}]}, {aviso: 'Montado para 2 dias.'}));
  await monta(); await pag.waitForSelector('#ed-t-0'); assert.match(await pag.textContent('#app'), /Montado para 2 dias/); assert.equal(await plano(), antes);
  await monta(); await pag.waitForSelector('#ed-t-0 .edx-t'); assert.match(await pag.textContent('#ed-t-0'), /kettlebell/i, 'abrir de novo não perde o exercício'); await c('[data-a=ed-cancelar]'); assert.equal(await conta(), n, 'cancelar tira da conta o que só o rascunho usava'); await fim();
});

test('telas de planos cabem em 360, 390 e 1920, no claro e no escuro, com alvo de toque grande', {timeout: 120000}, async () => {
  for (const [w, h, tema] of [[360, 740, 'light'], [390, 844, 'dark'], [1920, 1080, 'dark']]) {
    const {pag, c, fim} = await abre({tela: {width: w, height: h}, tema});
    const cabe = async onde => { const v = await pag.evaluate(() => ({w: document.documentElement.scrollWidth - document.documentElement.clientWidth, fora: Array.from(document.querySelectorAll('#app .card *')).filter(e => { const r = e.getBoundingClientRect(), k = e.closest('.card').getBoundingClientRect(); return r.width && !e.closest('.rolagem') && r.right > k.right + 1; }).map(e => e.className || e.tagName).slice(0, 3), baixo: Array.from(document.querySelectorAll('#app [data-pt], #app .ed-l input, #app .ed-l select, #app .edx-h, #app .edx-t, #app .ed-ab')).filter(e => { const r = e.getBoundingClientRect(); return r.width && r.height < 38; }).map(e => e.textContent.slice(0, 20))})); assert.deepEqual(v, {w: 0, fora: [], baixo: []}, `${w}px ${tema}, ${onde}`); };
    await c('[data-pt=guardar-uso]'); await cabe('plano'); await c('[data-pt=programas]'); await cabe('objetivos'); await c('[data-pt=objetivo][data-id=luta]'); await cabe('programas'); await c('[data-pt=programa]', 3); await cabe('prévia'); await c('[data-pt=ajustar]'); await c('[data-a=ed-x-mais]'); if (await pag.locator('[data-a=ed-l-abre]').count()) await c('[data-a=ed-l-abre]'); await c('[data-a=ed-x-junta]'); await cabe('editor'); await c('[data-a=ed-cancelar]'); await fim();
  }
});
