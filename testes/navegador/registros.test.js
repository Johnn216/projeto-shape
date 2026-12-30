// Cartão "Seu dia": água num toque, sono, frase, dias anteriores, desfazer, endereços de atalho e os botões dos lembretes.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {criar} = require('./nuvem-falsa');
const {PRIMEIRO, monta} = require('./conta');
const UID = '11111111-1111-4111-8111-111111111111'; let srv, nav; const soltos = [];
test.before(async () => { srv = await iniciar(null, {fechadas: true}); nav = await chromium.launch(); });
test.after(async () => { for (const s of soltos) await s.fechar(); await nav.close(); await srv.fechar(); });

async function abre(o) {
  o = Object.assign({w: 390, hora: '2026-12-28T15:00:00-03:00'}, o); const ctx = await nav.newContext({viewport: {width: o.w, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block', colorScheme: o.tema || 'light'}), pag = await ctx.newPage(), erros = []; ctx.setDefaultTimeout(8000); pag.on('pageerror', e => erros.push(e.message));
  let s = srv, nuvem = null; if (o.nuvem) { nuvem = criar({}); s = await iniciar(nuvem.troca, {fechadas: true}); soltos.push(s); await nuvem.liga(ctx, UID); }
  else await ctx.route('**/*', r => { const u = new URL(r.request().url()); return u.hostname !== '127.0.0.1' ? r.abort() : u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
  if (!o.nuvem) await pag.clock.install({time: new Date(o.hora)}); await pag.goto(s.url); await pag.waitForSelector(PRIMEIRO); await monta(pag);
  const v = (ind, atras) => pag.evaluate(([i, n]) => { const U = window.N.U, m = window.T.medicao(i, U.addDias(U.hoje(), -(n || 0))); return m ? +m.valor : null; }, [ind, atras]);
  return {pag, ctx, nuvem, v, url: s.url, agua: ml => pag.click(`[data-a=rd-agua][data-v="${ml}"]`), frase: async t => { await pag.fill('#rd-txt', t); await pag.press('#rd-txt', 'Enter'); }, ajeita: h => pag.clock.setFixedTime(new Date(h)), fim: async () => { assert.deepEqual(erros, []); await ctx.close(); }};
}
const espera = async (fn, oque) => { for (let i = 0; i < 120; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 50)); } assert.fail('não aconteceu: ' + oque); };

test('água: cada toque soma, o último se desfaz, e os copos são os da pessoa', async () => {
  const {pag, v, agua, fim} = await abre(); await agua(200); await agua(500); assert.equal(await v('agua_l'), 0.7); assert.equal(await pag.inputValue('#h-agua_l'), '0.7');
  await pag.click('[data-a=rd-desfaz]'); assert.equal(await v('agua_l'), 0.2); assert.equal(await pag.locator('[data-a=rd-desfaz]').count(), 0);
  await pag.click('[data-a=rd-copos]'); await pag.fill('#rd-c0', '250'); await pag.fill('#rd-c1', '10'); await pag.click('[data-form=rd-copos] button'); assert.equal(await pag.locator('#rd-c1').count(), 1, 'copo fora da faixa não é aceito'); await pag.fill('#rd-c1', '1000'); await pag.click('[data-form=rd-copos] button');
  await agua(250); assert.equal(await v('agua_l'), 0.45); await pag.reload(); await pag.waitForSelector('[data-a=rd-agua][data-v="1000"]'); assert.equal(await v('agua_l'), 0.45);
  await pag.fill('#h-agua_l', '3'); await pag.press('#h-agua_l', 'Tab'); await pag.clock.runFor(400); assert.match(await pag.textContent('.rd-agua'), /Meta de 3,0 L batida/); await fim();
});
test('frase: mostra o que entendeu antes de gravar, grava tudo de uma vez e desfaz tudo de uma vez', async () => {
  const {pag, v, frase, fim} = await abre(); const antes = await v('peso_kg'); await pag.fill('#rd-txt', 'peso 81,9, dormi das 23h às 6h30, 8 mil passos, 2 copos e corri 30 min'); assert.equal(await pag.locator('#rd-previa .pill').count(), 5); assert.equal(await v('passos'), null, 'nada grava sem o toque');
  await pag.press('#rd-txt', 'Enter'); assert.deepEqual([await v('peso_kg'), await v('sono_h'), await v('deitou_min'), await v('acordou_min'), await v('passos'), await v('agua_l')], [81.9, 7.5, 660, 1110, 8000, 0.4]); assert.equal(await pag.evaluate(() => window.N.linhas('tb_cardio').length), 1); assert.equal(await pag.inputValue('#rd-txt'), '');
  await pag.click('[data-a=rd-desfaz]'); assert.deepEqual([await v('peso_kg'), await v('sono_h'), await v('deitou_min'), await v('passos'), await v('agua_l')], [antes, null, null, null, null]); assert.equal(await pag.evaluate(() => window.N.linhas('tb_cardio').length), 0);
  await frase('supino 80'); assert.match(await pag.textContent('#rd-previa'), /Não entendi: supino 80/); await frase('ontem 3 copos'); assert.equal(await v('agua_l', 1), 0.6); assert.equal(await v('agua_l'), null); assert.match(await pag.textContent('.rd-nav'), /Ontem/);
  await pag.fill('#rd-txt', '<img src=x onerror=alert(1)>'); assert.equal(await pag.locator('#rd-previa img').count(), 0); await fim();
});
test('sono: vou dormir e acordei contam a noite; menos de uma hora não vira sono, e cochilo soma', async () => {
  const {pag, v, ajeita, fim} = await abre({hora: '2026-12-28T23:10:00-03:00'}); await pag.click('[data-a=rd-deitei]'); assert.match(await pag.textContent('#rd-dia'), /Na cama desde 23:10/);
  await ajeita('2026-12-29T06:40:00-03:00'); await pag.reload(); await pag.click('[data-a=rd-acordei]'); assert.deepEqual([await v('sono_h'), await v('deitou_min'), await v('acordou_min')], [7.5, 670, 1120]); assert.match(await pag.textContent('#rd-dia'), /7 h 30, das 23:10 às 6:40/);
  await pag.fill('#h-sono_h', '8'); await pag.press('#h-sono_h', 'Tab'); await pag.clock.runFor(400); assert.deepEqual([await v('sono_h'), await v('deitou_min')], [8, null], 'horas corrigidas à mão soltam os horários');
  await ajeita('2026-12-29T19:00:00-03:00'); await pag.evaluate(() => window.__app.render(true)); await pag.click('[data-a=rd-deitei]'); await ajeita('2026-12-29T19:30:00-03:00'); await pag.click('[data-a=rd-acordei]'); assert.equal(await v('sono_h'), 8);
  await pag.click('[data-a=rd-deitei]'); await ajeita('2026-12-29T21:00:00-03:00'); await pag.click('[data-a=rd-acordei]'); assert.equal(await v('sono_h'), 9.5); await fim();
});
test('sono: pelos horários, e no dia seguinte o de costume sai num toque', async () => {
  const {pag, v, fim} = await abre(); for (let i = 1; i <= 3; i++) { await pag.click('[data-a=rd-dia][data-n="-1"]'); await pag.click('[data-a=rd-horas]'); await pag.fill('#rd-de', '23:30'); await pag.fill('#rd-ate', '07:00'); await pag.click('[data-form=rd-horas] button'); assert.equal(await v('sono_h', i), 7.5); }
  for (let i = 0; i < 3; i++) await pag.click('[data-a=rd-dia][data-n="1"]'); assert.equal(await pag.locator('[data-a=rd-dia][data-n="1"]').isDisabled(), true); await pag.click('[data-a=rd-costume]'); assert.deepEqual([await v('sono_h'), await v('deitou_min')], [7.5, 690]);
  await pag.click('[data-sec=semana7] > summary'); assert.match(await pag.textContent('[data-sec=semana7]'), /dormiu em média 7 h 30/); await pag.locator('.rd-sem [data-a=rd-ver]').first().click(); assert.match(await pag.textContent('.rd-nav'), /22\/12/); await fim();
});
test('endereços de atalho: água grava na hora, frase espera o toque, recarregar não repete, e valor absurdo é recusado', async () => {
  const {pag, v, fim} = await abre(); const vai = async h => { await pag.evaluate(x => { location.hash = x; }, h); await pag.clock.runFor(100); await pag.waitForFunction(() => location.hash === '#hoje'); };
  await vai('agua=300'); await espera(async () => await v('agua_l') === 0.3, 'a água do atalho'); await pag.clock.runFor(1500); await pag.reload(); await pag.waitForSelector('#rd-dia'); assert.equal(await v('agua_l'), 0.3); await vai('agua=99999'); assert.equal(await v('agua_l'), 0.3); await vai('agua'); await espera(async () => await v('agua_l') === 0.5, 'o copo de sempre');
  await vai('anotar=9000%20passos'); await pag.waitForFunction(() => document.querySelector('#rd-txt').value === '9000 passos'); assert.equal(await v('passos'), null); await pag.click('[data-form=rd-frase] button'); assert.equal(await v('passos'), 9000); await vai('deitar'); await pag.waitForSelector('[data-a=rd-acordei]'); await vai('dia'); await fim();
});
test('desfazer tira só o que o toque pôs: o que veio depois fica', async () => {
  const {pag, v, agua, frase, fim} = await abre(); await pag.evaluate(() => { window.__app.registra('agua_l', window.N.U.hoje(), 1); window.__app.render(true); }); await agua(200); await pag.evaluate(() => { window.__app.registra('agua_l', window.N.U.hoje(), 1.7); window.__app.render(true); });
  await pag.click('[data-a=rd-desfaz]'); assert.equal(await v('agua_l'), 1.5); await frase('8 mil passos'); await pag.evaluate(() => { window.__app.registra('passos', window.N.U.hoje(), 9000); window.__app.render(true); }); await pag.click('[data-a=rd-desfaz]'); assert.equal(await v('passos'), 9000); await fim();
});
test('frase aceita pela metade: grava o que vale, deixa escrito só o que faltou, e registro recusado não diz que anotou', async () => {
  const {pag, v, frase, fim} = await abre(); await frase('2 copos, peso 820, supino 80'); assert.equal(await v('agua_l'), 0.4); assert.equal(await pag.inputValue('#rd-txt'), 'peso 820, supino 80'); await frase('peso 820, 2 copos'); assert.equal(await v('agua_l'), 0.8); assert.equal(await pag.inputValue('#rd-txt'), 'peso 820');
  await pag.evaluate(() => { window.__app.registra('agua_l', window.N.U.hoje(), 14.8); window.__app.render(true); }); await frase('bebi 500 ml'); assert.equal(await v('agua_l'), 14.8); assert.doesNotMatch(await pag.textContent('#toast'), /Anotado/); assert.doesNotMatch(await pag.textContent('.rd-des'), /500/, 'o Desfazer continua sendo o do registro anterior');
  await pag.evaluate(() => { location.hash = 'agua=500'; }); await pag.clock.runFor(200); assert.doesNotMatch(await pag.textContent('#toast'), /^\+/); assert.equal(await v('agua_l'), 14.8); await fim();
});
test('sono: anotar de outro jeito encerra o "na cama"; desfazer um Acordei sem querer devolve a hora de deitar', async () => {
  const {pag, v, frase, ajeita, fim} = await abre({hora: '2026-12-28T23:00:00-03:00'}); await pag.click('[data-a=rd-deitei]'); await ajeita('2026-12-29T03:00:00-03:00'); await pag.evaluate(() => window.__app.render(true)); await pag.click('[data-a=rd-acordei]'); assert.equal(await v('sono_h'), 4);
  await pag.click('[data-a=rd-desfaz]'); assert.equal(await v('sono_h'), null); assert.match(await pag.textContent('#rd-dia'), /Na cama desde 23:00/); await ajeita('2026-12-29T07:00:00-03:00'); await pag.evaluate(() => window.__app.render(true)); await frase('dormi das 23h às 6h30'); assert.equal(await pag.locator('[data-a=rd-acordei]').count(), 0); assert.equal(await v('sono_h'), 7.5);
  await ajeita('2026-12-29T22:00:00-03:00'); await pag.evaluate(() => window.__app.render(true)); await pag.click('[data-a=rd-deitei]'); await pag.fill('#h-sono_h', '7'); await pag.press('#h-sono_h', 'Tab'); await pag.clock.runFor(400); assert.equal(await pag.locator('[data-a=rd-acordei]').count(), 1, 'quem acabou de deitar e corrige a noite passada continua na cama'); await fim();
});
test('cochilo sem a noite anotada não vira a noite: fica guardado, não baixa a prontidão e soma quando a noite entra', async () => {
  const {pag, v, frase, ajeita, fim} = await abre({hora: '2026-12-29T13:00:00-03:00'}), dorme = async (de, ate) => { await ajeita(`2026-12-29T${de}:00-03:00`); await pag.evaluate(() => { location.hash = '#deitar'; }); await pag.waitForSelector('[data-a=rd-acordei]'); await ajeita(`2026-12-29T${ate}:00-03:00`); await pag.evaluate(() => window.__app.render(true)); await pag.click('[data-a=rd-acordei]'); };
  await dorme('14:00', '15:30'); assert.deepEqual([await v('sono_h'), await v('deitou_min'), await v('acordou_min')], [null, null, null]); assert.deepEqual(await pag.evaluate(() => window.T.prontidao(window.N.U.hoje()).motivos), []); assert.match(await pag.textContent('#rd-dia'), /Cochilo de 1 h 30/); assert.equal(await pag.locator('[data-a=rd-cochilo]').count(), 0);
  await pag.click('[data-a=rd-desfaz]'); assert.match(await pag.textContent('#rd-dia'), /Na cama desde 14:00/); await pag.click('[data-a=rd-acordei]'); await pag.reload(); await pag.waitForSelector('#rd-dia');
  await frase('dormi das 23h às 6h30'); assert.equal(await v('sono_h'), 7.5, 'a noite entra como foi escrita');
  await pag.setViewportSize({width: 320, height: 844}); await ajeita('2026-12-29T19:30:00-03:00'); await pag.evaluate(() => window.__app.render(true)); assert.ok(await pag.evaluate(() => { const c = document.querySelector('#h-sono_h').getBoundingClientRect(); return [...document.querySelector('#h-sono_h').closest('.rd-l').querySelectorAll('.rd-b .btn')].every(b => { const r = b.getBoundingClientRect(); return r.left >= c.right || r.top >= c.bottom || r.bottom <= c.top; }); }), 'nenhum botão cobre o número a 320 px');
  await pag.click('[data-a=rd-cochilo]'); assert.equal(await v('sono_h'), 9); assert.equal(await pag.locator('[data-a=rd-cochilo]').count(), 0);
  await pag.click('[data-a=rd-desfaz]'); assert.equal(await v('sono_h'), 7.5); assert.equal(await pag.locator('[data-a=rd-cochilo]').count(), 1, 'desfazer a soma devolve o cochilo guardado'); await fim();
});
test('sono de dia que é a noite da pessoa continua valendo: madrugada, manhã, muitas horas, ou a hora de costume', async () => {
  for (const [de, ate, horas, costume] of [['00:30', '03:00', 2.5], ['08:00', '11:00', 3], ['13:00', '19:00', 6], ['14:00', '17:00', 3, 1]]) {
    const {pag, v, fim} = await abre({hora: `2026-12-29T${ate}:00-03:00`}); if (costume) await pag.evaluate(() => { const U = window.N.U; for (let i = 1; i < 5; i++) { const d = U.addDias(U.hoje(), -i); window.__app.registra('sono_h', d, 7); window.__app.registra('deitou_min', d, 1575); window.__app.registra('acordou_min', d, 1995); } });
    await pag.evaluate(x => { localStorage.setItem('ps2:cama:' + window.N.uid, JSON.stringify({em: new Date(x).toISOString()})); window.__app.render(true); }, `2026-12-29T${de}:00-03:00`); await pag.click('[data-a=rd-acordei]'); assert.equal(await v('sono_h'), horas, de + ' às ' + ate); await fim();
  }
});
test('o que está sendo digitado nos horários e nos copos resiste a outro toque; copo e garrafa não trocam de lugar', async () => {
  const {pag, v, agua, frase, fim} = await abre(); await pag.click('[data-a=rd-horas]'); await pag.fill('#rd-de', '21:40'); await pag.click('[data-a=rd-copos]'); await pag.fill('#rd-c0', '500'); await pag.fill('#rd-c2', '750'); await agua(200); assert.deepEqual([await pag.inputValue('#rd-de'), await pag.inputValue('#rd-c0'), await pag.inputValue('#rd-c2')], ['21:40', '500', '750']);
  await pag.click('[data-form=rd-copos] button'); assert.equal(await pag.locator('[data-a=rd-agua]').count(), 2, 'tamanho repetido vira um botão só'); await frase('1 garrafa'); assert.equal(await v('agua_l'), 0.7); await fim();
});
test('gole dado antes de a conta chegar sobrevive a fechar o app, e o total corrigido à mão não soma de novo', async () => {
  const {pag, v, fim} = await abre({nuvem: true}); const semConta = x => pag.evaluate(x => { window.N.estado.baixou = !x; window.N.estado.sinc = 'enviando'; }, x);
  await semConta(true); await pag.click('[data-a=rd-agua][data-v="500"]'); await pag.reload(); await espera(async () => await pag.evaluate(() => !!(window.N && window.N.uid && window.T.perfil())) && await v('agua_l') === 0.5, 'o gole guardado entrar');
  await semConta(true); await pag.click('[data-a=rd-agua][data-v="500"]'); await pag.fill('#h-agua_l', '2'); await pag.press('#h-agua_l', 'Tab'); await pag.waitForTimeout(6500); assert.equal(await v('agua_l'), 2); await fim();
});
test('o cartão cabe em 320 px, com alvos de 44 px e letra de 16 px nos campos, no claro e no escuro', async () => {
  await Promise.all([[320, 'light'], [360, 'dark'], [390, 'light'], [1280, 'dark']].map(async ([w, tema]) => {
    const {pag, agua, fim} = await abre({w, tema}); await agua(500); await pag.click('[data-a=rd-copos]'); await pag.click('[data-a=rd-horas]'); await pag.fill('#rd-txt', 'peso 82,4, dormi das 23h às 6h30, 8 mil passos, corri 30 min');
    const r = await pag.evaluate(() => { const c = document.querySelector('#rd-dia'), x = document.querySelector('main'); return {lado: x.scrollWidth - x.clientWidth, vaza: Array.from(c.querySelectorAll('*')).filter(e => e.getBoundingClientRect().right > c.getBoundingClientRect().right + 1).length, baixos: Array.from(c.querySelectorAll('button, input')).filter(e => { const q = e.getBoundingClientRect(); return q.height < 44 || q.width < 44; }).map(e => e.id || e.textContent), letra: Array.from(c.querySelectorAll('input')).filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).length, mudos: Array.from(c.querySelectorAll('button, input')).filter(e => !(e.getAttribute('aria-label') || e.textContent.trim() || (e.labels && e.labels.length))).length}; });
    assert.deepEqual(r, {lado: 0, vaza: 0, baixos: [], letra: 0, mudos: 0}, w + ' ' + tema); await fim();
  }));
});
test('botões dos lembretes: o app recolhe o que é desta conta, no dia certo e uma vez só', async () => {
  const {pag, v, nuvem, url, ctx, fim} = await abre({nuvem: true}); await pag.evaluate(uid => localStorage.setItem('ps2:avisos', JSON.stringify({uid, endereco: 'x', em: Date.now()})), UID);
  await pag.evaluate(() => window.RD.recolhe()); const poe = xs => pag.evaluate(xs => new Promise(ok => { const r = indexedDB.open('shape-registros', 1); r.onsuccess = () => { const t = r.result.transaction(['fila', 'ajustes'], 'readwrite'), a = t.objectStore('ajustes').get('uid'); xs.forEach(x => t.objectStore('fila').add(Object.assign({em: Date.now()}, x))); t.oncomplete = () => { r.result.close(); ok(a.result); }; }; }), xs);
  assert.equal(await poe([{tipo: 'agua', ml: 500, uid: UID}, {tipo: 'agua', ml: 200, uid: UID}, {tipo: 'agua', ml: 900, uid: 'outra'}, {tipo: 'agua', ml: 99999, uid: UID}, {tipo: 'agua', ml: 300, uid: UID, em: Date.now() - 864e5}]), UID);
  await Promise.all([pag.evaluate(() => window.RD.recolhe()), pag.evaluate(() => window.RD.recolhe())]); await espera(async () => await v('agua_l') === 0.7, 'a água dos avisos'); assert.equal(await v('agua_l', 1), 0.3); await pag.evaluate(() => window.RD.recolhe()); assert.equal(await v('agua_l'), 0.7);
  await espera(() => (nuvem.tab.tb_medicao || []).some(m => m.indicador_id === 'agua_l' && +m.valor === 0.7), 'a água subir'); await fim();
});

// Dois aparelhos na mesma conta. A água é a soma do que foi tocado nos dois, e não o total de quem gravou por último.
async function dois(o) {
  const nuvem = criar(Object.assign({}, o)), s = await iniciar(nuvem.troca, {fechadas: true}), erros = [], ctxs = []; soltos.push(s);
  const abre1 = async monte => { const ctx = await nav.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), pag = await ctx.newPage(); ctxs.push(ctx); ctx.setDefaultTimeout(10000); pag.on('pageerror', e => erros.push(e.message)); await nuvem.liga(ctx, UID); await pag.goto(s.url); if (monte) await monta(pag);
    await pag.waitForFunction(() => window.N && window.N.estado.baixou && window.T.perfil() && !window.N.pendentes()); if (!nuvem.o.faltam.length) await pag.waitForFunction(() => window.T.temAgua()); await pag.waitForSelector('#rd-dia');
    return {pag, ctx, agua: ml => pag.click(`[data-a=rd-agua][data-v="${ml}"]`), frase: async t => { await pag.fill('#rd-txt', t); await pag.press('#rd-txt', 'Enter'); }, v: ind => pag.evaluate(i => { const m = window.T.medicao(i || 'agua_l', window.N.U.hoje()); return m ? +m.valor : null; }, ind), baixa: () => pag.evaluate(() => window.N.baixarNova()),
      calmo: () => pag.waitForFunction(async () => { if (window.N.pendentes()) await window.N.enviar(); return !window.N.pendentes(); }), volta: async () => { nuvem.volta(ctx); await pag.evaluate(async () => { await window.N.baixar(); await window.N.enviar(); }); }}; };
  const a = await abre1(true), b = await abre1(), noBanco = ind => { const m = (nuvem.tab.tb_medicao || []).find(x => x.indicador_id === (ind || 'agua_l')); return m ? +m.valor : null; };
  return {a, b, nuvem, noBanco, igual: async v => { for (const x of [a, b]) { await x.calmo(); } for (const x of [a, b]) await x.baixa(); assert.deepEqual([noBanco(), await a.v(), await b.v()], [v, v, v]); }, fim: async () => { assert.deepEqual(erros, []); for (const c of ctxs) await c.close(); }};
}
test('água em dois aparelhos: o toque do que estava parado soma ao que o outro anotou', async () => {
  const {a, b, igual, fim} = await dois(); await a.agua(500); await a.agua(500); await a.calmo(); assert.equal(await b.v(), null, 'o segundo ainda não sabe'); await b.agua(200); await igual(1.2);
  await b.frase('bebi 300 ml'); await a.agua(200); await igual(1.7); await fim();
});
test('água em dois aparelhos sem internet: soma tudo quando a rede volta, e o envio repetido não conta duas vezes', async () => {
  const {a, b, nuvem, igual, fim} = await dois(); nuvem.cai(a.ctx); nuvem.cai(b.ctx); await a.agua(500); await a.agua(500); await b.agua(200); let perdeu = 0; nuvem.perde = op => op === 'cria' && perdeu++ < 2; await a.volta(); await b.volta(); await espera(() => perdeu >= 2, 'a resposta perdida'); nuvem.perde = null; await igual(1.2); await fim();
});
test('água em dois aparelhos: desfazer tira só o próprio toque, e o total escrito à mão vale dali em diante', async () => {
  const {a, b, igual, fim} = await dois(); await a.agua(500); await a.calmo(); await b.agua(200); await b.calmo(); await a.pag.click('[data-a=rd-desfaz]'); await igual(0.2);
  await b.pag.fill('#h-agua_l', '1'); await b.pag.press('#h-agua_l', 'Tab'); await b.pag.waitForFunction(() => +window.T.medicao('agua_l', window.N.U.hoje()).valor === 1); await b.calmo(); await a.agua(200); await igual(1.2);
  await b.pag.evaluate(() => { window.__app.registra('agua_l', window.N.U.hoje(), null); }); await igual(null); await fim();
});
test('água: a frase escrita logo ao abrir entra, sem esperar a conta', async () => {
  const {a, b, nuvem, igual, fim} = await dois(); await a.agua(500); await a.agua(500); await a.calmo(); nuvem.demora = (op, x, ctx) => ctx === b.ctx && op === 'le' ? 1500 : 0; await b.pag.reload(); await b.pag.waitForSelector('#rd-txt'); await b.frase('bebi 200 ml'); nuvem.demora = null; await espera(async () => await b.pag.inputValue('#rd-txt') === '', 'a frase ser aceita'); await b.pag.waitForFunction(() => window.N.estado.baixou); await igual(1.2); await fim();
});
test('água: o aparelho parado mostra sozinho o que o outro anotou', async () => {
  const {a, b, fim} = await dois(); await a.agua(500); await a.calmo(); for (let i = 0; i < 40 && await b.v() !== 0.5; i++) await new Promise(r => setTimeout(r, 500)); assert.equal(await b.v(), 0.5); await fim();
});
test('água com o banco ainda sem a tabela dos goles: grava o total, como antes', async () => {
  const {a, b, nuvem, igual, fim} = await dois({faltam: ['tb_agua']}); await a.agua(500); await a.calmo(); await b.baixa(); await b.agua(200); await igual(0.7); await b.pag.click('[data-a=rd-desfaz]'); await igual(0.5); assert.equal(nuvem.tab.tb_agua, undefined); await fim();
});
test('cochilo num aparelho que não sabia da noite anotada no outro soma, e não apaga a noite', async () => {
  const {a, b, noBanco, fim} = await dois(); await a.pag.fill('#h-sono_h', '7.5'); await a.pag.press('#h-sono_h', 'Tab'); await a.pag.waitForFunction(() => window.T.medicao('sono_h', window.N.U.hoje())); await a.calmo(); assert.equal(await b.v('sono_h'), null);
  await b.pag.evaluate(() => { const U = window.N.U, D = Date, h = U.hoje(); const agora = new D(h + 'T15:30:00').getTime(), ini = D.now(); window.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(agora + D.now() - ini); } static now() { return agora + D.now() - ini; } }; localStorage.setItem('ps2:cama:' + window.N.uid, JSON.stringify({em: new D(h + 'T14:00:00').toISOString()})); window.__app.render(true); });
  await b.pag.click('[data-a=rd-acordei]'); await espera(() => noBanco('sono_h') === 9, 'a noite de 7,5 mais o cochilo de 1,5'); await fim();
});
test('água: o que subiu pelo total antes de o banco guardar os goles aparece, e a planilha importada também', async () => {
  const {a, b, nuvem, noBanco, fim} = await dois({faltam: ['tb_agua']}); await a.agua(500); await a.calmo(); nuvem.cai(a.ctx); await a.agua(200); assert.equal(await a.v(), 0.7); nuvem.o.faltam.length = 0; nuvem.volta(a.ctx); await a.pag.reload(); await a.pag.waitForFunction(() => window.T && window.T.temAgua());
  assert.equal(await a.v(), 0.7); await a.agua(200); await a.calmo(); assert.equal(noBanco(), 0.9);
  await a.pag.evaluate(() => { const N = window.N; N.grava('tb_medicao', {medicao_id: N.U.uuid(), indicador_id: 'agua_l', data_medicao: N.U.addDias(N.U.hoje(), -3), valor: 1.5, registrada_em: N.U.agora()}); }); await a.pag.waitForFunction(() => { const m = window.T.medicao('agua_l', window.N.U.addDias(window.N.U.hoje(), -3)); return m && +m.valor === 1.5; }); await fim();
});
