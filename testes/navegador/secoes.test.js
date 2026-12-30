// Hoje, Plano e Ajustes em seções que abrem no toque: o app como vai ao ar, com tudo fechado (nos outros testes o servidor entrega as seções abertas).
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');

let srv, nav;
test.before(async () => { srv = await iniciar(null, {fechadas: true}); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

async function abre(o) {
  o = Object.assign({w: 390, h: 844}, o); const ctx = await nav.newContext({viewport: {width: o.w, height: o.h}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = []; ctx.setDefaultTimeout(8000);
  pag.on('pageerror', e => erros.push(e.message));
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname !== '127.0.0.1' ? r.abort() : u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
  await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')}); await pag.goto(srv.url); await pag.waitForSelector(PRIMEIRO); await monta(pag);
  const vai = async t => { await pag.evaluate(x => { location.hash = x; }, t); await pag.waitForFunction(x => document.querySelector('main').dataset.tela === x, t); };
  return {pag, ctx, vai, aberta: id => pag.locator(`[data-sec="${id}"]`).evaluate(x => x.open), toca: id => pag.locator(`[data-sec="${id}"] > summary`).click(), redesenha: () => pag.evaluate(() => window.__app.render(true)), fim: async () => { assert.deepEqual(erros, []); await ctx.close(); }};
}
// Um treino feito há n dias, e a conta aberta há 40.
const treinou = (pag, n) => pag.evaluate(n => {
  const {N, T} = window, U = N.U, h = U.hoje(), d = U.addDias(h, -n), t = T.treinos()[0], te = T.prescricao(t.treino_id)[0], sid = U.uuid(), se = U.uuid();
  N.linhas('tb_meta').slice().forEach(m => N.grava('tb_meta', Object.assign({}, m, {vigente_desde: U.addDias(h, -40)}))); N.grava('tb_fase', Object.assign({}, T.fase(), {data_inicio: U.addDias(h, -40)}));
  N.grava('tb_sessao', {sessao_id: sid, treino_id: t.treino_id, data_sessao: d, iniciada_em: d + 'T12:00:00Z', concluida_em: d + 'T13:00:00Z'}); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1});
  N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: 1, tipo_serie_id: 'trabalho', carga_kg: 40, repeticoes: 10, rir: 2, concluida_em: d + 'T12:30:00Z'}); window.__app.render(true);
}, n);

test('Hoje, Plano e Ajustes abrem curtos, com tudo fechado, e nada vaza em 320 px', async () => {
  const {pag, vai, fim} = await abre({w: 320, h: 640});
  // Hoje: o cartão "Seu dia" troca uma linha fechada por anotar num toque, e a frase e "Arrumar o Hoje" somam 120 px na tela mais estreita. Ajustes: uma linha fechada a mais, a dos lugares de treino
  for (const [t, max] of [['hoje', 1800], ['plano', 1700], ['ajustes', 1300]]) {
    await vai(t); assert.equal(await pag.locator('details.sec[open]').count(), 0, t);
    const m = await pag.evaluate(() => { const x = document.querySelector('main'); return {alto: x.scrollHeight, lado: x.scrollWidth - x.clientWidth, baixas: Array.from(document.querySelectorAll('.sec > summary')).filter(s => s.getBoundingClientRect().height < 44).length}; });
    assert.ok(m.alto <= max, `${t}: ${m.alto} px`); assert.ok(m.lado <= 0, t); assert.equal(m.baixas, 0, t);
    await pag.evaluate(() => document.querySelectorAll('details.sec').forEach(x => { x.open = true; })); assert.ok(await pag.evaluate(() => { const x = document.querySelector('main'); return x.scrollWidth - x.clientWidth; }) <= 0, t + ' aberto');
  }
  await fim();
});

test('a seção aberta continua aberta quando a tela se refaz; no Hoje, vale também na próxima visita', async () => {
  const {pag, vai, aberta, toca, redesenha, fim} = await abre();
  // três dias com água anotada: a linha dos últimos 7 dias existe e conta o que faltou
  await pag.evaluate(() => { const U = window.N.U; [1, 2, 3].forEach(i => window.__app.registra('agua_l', U.addDias(U.hoje(), -i), 2)); window.__app.render(true); });
  await toca('semana7'); await pag.click('[data-a=rd-agua][data-v="500"]'); assert.equal(await aberta('semana7'), true); await redesenha(); assert.equal(await aberta('semana7'), true);
  await toca('cardio'); await pag.fill('#k-min', '20'); await pag.click('[data-form=cardio] button'); assert.match(await pag.textContent('[data-sec=cardio] .sec-v'), /20 min hoje · 20 de 150/); assert.equal(await aberta('cardio'), true);
  await toca('cardio'); await vai('plano'); await toca('metas'); await pag.fill('#g-passos', '9000'); await pag.click('[data-form=metas] button[type=submit]'); assert.equal(await aberta('metas'), true); assert.equal(await pag.inputValue('#g-passos'), '9000');
  await pag.clock.runFor(1500); await pag.reload(); await pag.waitForSelector('#tabs:not([hidden])'); assert.equal(await aberta('metas'), false);
  await vai('hoje'); assert.equal(await aberta('semana7'), true); assert.equal(await aberta('cardio'), false); await fim();
});

test('Plano: semana e treinos primeiro; os exercícios abrem na linha do treino', async () => {
  const {pag, vai, toca, fim} = await abre(); await vai('plano');
  assert.equal(await pag.locator('main .col > :first-child').getAttribute('id'), 'pt-plano'); assert.equal(await pag.locator('#pt-plano .dia').count(), 7);
  const l = pag.locator('#pt-plano .sec').first(); assert.match(await l.locator('.sec-v').textContent(), /^seg, qui · 6 exercícios$/); assert.equal(await l.locator('table').isVisible(), false); await l.locator('summary').first().click(); assert.equal(await l.locator('table').isVisible(), true);
  await toca('guardados'); await pag.click('[data-pt=guardar-uso]'); assert.match(await pag.textContent('[data-sec=guardados] .sec-v'), /^1 plano$/);
  await toca('outro-plano'); await pag.click('#in-plano [data-a="in-abre"]'); await pag.waitForSelector(PRIMEIRO); await fim();
});

test('Ajustes: a linha fechada mostra o valor de agora', async () => {
  const {pag, vai, toca, fim} = await abre(), v = id => pag.textContent(`[data-sec=${id}] .sec-v`); await vai('ajustes');
  assert.equal(await v('perfil'), '178 cm · 31 anos'); assert.equal(await v('treino'), 'Quilos · descanso de 1:30'); assert.equal(await v('aparencia'), 'Automático · Anilha');
  await toca('treino'); await pag.click('[data-pt=unidade][data-v=lb]'); assert.equal(await v('treino'), 'Libras · descanso de 1:30'); assert.match(await v('anilhas'), /^Barra de 45 lb/);
  await pag.selectOption('#pt-descanso', '120'); assert.equal(await v('treino'), 'Libras · descanso de 2:00');
  await toca('aparencia'); await pag.click('[data-tema=modo][data-v=escuro]'); assert.equal(await v('aparencia'), 'Escuro · Anilha'); await fim();
});

test('Hoje: o recado das boas-vindas some depois de uma semana, e uma nota que não coube continua guardada', async () => {
  const {pag, toca, redesenha, fim} = await abre(), velho = dias => pag.evaluate(n => { const {N} = window, U = N.U; N.linhas('tb_recado').slice().forEach(r => N.grava('tb_recado', Object.assign({}, r, {criado_em: U.addDias(U.hoje(), -n) + 'T12:00:00Z'}))); }, dias);
  assert.match(await pag.textContent('.recado .txt'), /^Semana 1/); await velho(6); await redesenha(); assert.equal(await pag.locator('.recado').count(), 1);
  await velho(7); await redesenha(); assert.equal(await pag.locator('.recado').count(), 0);
  await pag.evaluate(() => { const {N} = window, U = N.U; N.grava('tb_recado', {recado_id: U.uuid(), texto: 'Nota que não coube em Supino: banco no 4', criado_em: U.addDias(U.hoje(), -20) + 'T12:00:00Z', lido_em: null}); window.__app.render(true); });
  assert.equal(await pag.textContent('[data-sec=recados] .sec-v'), '1 recado'); await toca('recados'); assert.equal(await pag.getByText('banco no 4').isVisible(), true); await fim();
});

test('Hoje: aderência só depois de uma semana de uso, e quem sumiu é chamado de volta sem cobrança', async () => {
  const {pag, vai, redesenha, fim} = await abre(); assert.doesNotMatch(await pag.textContent('main'), /aderência/);
  await treinou(pag, 3); assert.match(await pag.textContent('main'), /aderência \d+ de 100/); assert.match(await pag.textContent('.hero .foco'), /exercícios/);
  await pag.clock.setSystemTime(new Date('2027-01-07T10:00:00-03:00')); await redesenha();
  const t = await pag.textContent('main'); assert.match(t, /Faz 13 dias desde o último treino\. Volte com um treino curto/); assert.doesNotMatch(t, /Faltam \d+ treinos|aderência|treinos na semana passada|Poucas pesagens|sem treino/); assert.match(t, /Comece por um treino curto/);
  await pag.clock.setSystemTime(new Date('2027-01-10T10:00:00-03:00')); await redesenha(); assert.match(await pag.textContent('.hero'), /dia livre no plano, mas cabe um treino curto/); await pag.click('.hero a.btn.pri'); await pag.waitForSelector('.trn-esc'); await fim();
});

test('Hoje: um aviso por vez, e os outros a um toque', async () => {
  const {pag, toca, fim} = await abre(); await treinou(pag, 3);
  await pag.evaluate(() => { const {N, T} = window; T.alertas = () => [['a', 'atencao', 'Primeiro'], ['b', 'atencao', 'Segundo'], ['c', 'info', 'Terceiro']].map(x => ({regra: x[0], chave: 'k', grav: x[1], titulo: x[2], texto: 'texto', acao: null})).filter(a => !N.por('tb_alerta_dispensado', N.uid, a.regra, 'k')); window.__app.render(true); });
  assert.deepEqual(await pag.locator('.alerta h3:visible').allTextContents(), ['Primeiro']); assert.equal(await pag.textContent('[data-sec=avisos] summary b'), 'Mais 2 avisos do treinador'); assert.equal(await pag.textContent('[data-sec=avisos] .sec-v'), '1 pede atenção');
  await toca('avisos'); assert.equal(await pag.locator('.alerta h3:visible').count(), 3); await pag.locator('.alerta [data-a=dispensar]').first().click(); assert.deepEqual(await pag.locator('.alerta h3:visible').allTextContents(), ['Segundo', 'Terceiro']); await fim();
});

test('quem só corre não ouve falar de carga nem de barra', async () => {
  const {pag, fim} = await abre();
  const r = await pag.evaluate(() => { const {N, PL, IN, T, __app} = window, q = PL.programas().find(p => p.objetivo === 'corrida' && p.conteudo.treinos.every(t => t.ex.every(e => !e.carga_kg))); PL.usaConteudo(q.conteudo); __app.render(true); return {nome: q.nome, carga: IN.comCarga(), treinos: T.treinos().length}; });
  assert.equal(r.carga, false, r.nome); assert.ok(r.treinos); assert.match(await pag.textContent('[data-sec=prontidao]'), /fazer o treino inteiro/); assert.doesNotMatch(await pag.textContent('[data-sec=prontidao]'), /carga|progressão/); await fim();
});

test('palavra explicada: tocar em Sobra abre a explicação, e o nome comprido do treino não parte ao meio', async () => {
  const {pag, vai, fim} = await abre({w: 360, h: 740}); await vai('treino'); await pag.click('[data-termo=sobra]'); await pag.waitForSelector('#termo[open]'); assert.match(await pag.textContent('#termo'), /conseguiria fazer/); await pag.click('#termo button'); assert.equal(await pag.locator('#termo[open]').count(), 0);
  for (const nome of ['Caminhada', 'Condicionamento', 'Push']) for (const indo of [false, true]) {
    await pag.evaluate(n => { const {N, T, __app} = window; N.grava('tb_treino', Object.assign({}, T.treinoDoDia(N.U.hoje()), {nome: n})); __app.render(true); }, nome);
    const r = await pag.evaluate(i => { const h = document.querySelector('.trn-nome'), m = document.querySelector('main'); h.closest('.trn').classList.toggle('indo', i); const g = document.createRange(); g.selectNodeContents(h); return {linhas: g.getClientRects().length, vaza: m.scrollWidth - m.clientWidth}; }, indo);
    assert.deepEqual(r, {linhas: 1, vaza: 0}, nome + (indo ? ' em andamento' : ''));
  }
  await fim();
});

test('a tela que se refaz sozinha não tira o foco do botão de quem usa teclado ou leitor de tela', async () => {
  const {pag, vai, fim} = await abre(); await vai('plano');
  const foco = () => pag.evaluate(() => { const a = document.activeElement; return a.closest('[data-sec]') ? a.closest('[data-sec]').dataset.sec + ' ' + a.tagName : a.tagName + ' ' + a.textContent.trim(); });
  for (const s of ['[data-sec="ciclo"] > summary', 'main .card button:visible >> nth=1']) {
    await pag.locator(s).focus(); const antes = await foco(); assert.match(antes, /SUMMARY|BUTTON/);
    await pag.evaluate(() => window.__app.render()); assert.equal(await foco(), antes, s);
  }
  // campo de texto é outra história: a tela espera a pessoa sair dele, e ao sair o foco segue para onde ela foi
  await vai('ajustes'); await pag.click('[data-sec="lugares"] > summary'); await pag.click('[data-lg="novo"][data-v="viagem"]'); await pag.fill('[data-lgc="nome"]', 'Academia do bairro'); await pag.press('[data-lgc="nome"]', 'Tab');
  const foi = await pag.evaluate(() => document.activeElement.tagName); await pag.waitForTimeout(250); assert.equal(foi, 'BUTTON'); assert.equal(await pag.evaluate(() => document.activeElement.tagName), 'BUTTON');
  await fim();
});

test('a tela que se refaz logo depois do toque não desfaz o abrir nem o fechar', async () => {
  const {pag, vai, fim} = await abre();
  // o navegador só avisa que a seção abriu um instante depois do toque; aqui a tela se refaz antes do aviso
  const toca = s => pag.evaluate(s => { document.querySelector(s + ' > summary').click(); window.__app.render(); return document.querySelector(s).open; }, s);
  for (const [tela, s] of [['ajustes', '[data-sec="aparencia"]'], ['plano', '[data-sec="ciclo"]'], ['treino', '.exr-mais']]) {
    await vai(tela); await pag.waitForSelector(s, {state: 'attached'});
    assert.equal(await toca(s), true, tela + ': abriu'); await pag.waitForTimeout(100); assert.equal(await pag.evaluate(s => document.querySelector(s).open, s), true, tela + ': continua aberta');
    assert.equal(await toca(s), false, tela + ': fechou'); await pag.waitForTimeout(100); assert.equal(await pag.evaluate(s => document.querySelector(s).open, s), false, tela + ': continua fechada');
  }
  await fim();
});
