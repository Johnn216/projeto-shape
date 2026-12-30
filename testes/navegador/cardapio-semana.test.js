// Cardápio que muda ao longo da semana no navegador: escolhas, dias da frente, sobra do jantar, compras, marmitas e a troca de meta nos sete dias.
// SHAPE_TELAS=pasta guarda as telas do celular.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), path = require('node:path');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {monta} = require('./conta');
let srv, nav;
test.before(async () => { srv = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null, {fechadas: true}); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });
async function abre(largura, tema) {
  const ctx = await nav.newContext({viewport: {width: largura || 390, height: 844}, deviceScaleFactor: 2, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = []; ctx.setDefaultTimeout(10000);
  pag.on('pageerror', e => erros.push(e.message)); pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort()); await pag.clock.install({time: new Date('2026-12-28T10:00:00-03:00')});      // segunda-feira
  if (tema) await pag.addInitScript(t => localStorage.setItem('ps2:tema', t), tema);
  await pag.goto(srv.url); await monta(pag); await pag.click('#tabs a[href="#dieta"]'); await pag.waitForSelector('form[data-form="dt-montar"]'); return {ctx, pag, erros};
}
const foto = async (pag, nome, alvo) => { if (!process.env.SHAPE_TELAS) return; await pag.evaluate(a => { document.querySelector('#toast').classList.remove('on'); if (a) document.querySelector(a).scrollIntoView({block: 'start'}); }, alvo || null); await pag.waitForTimeout(150); await pag.screenshot({path: path.join(process.env.SHAPE_TELAS, nome + '.png')}); };
const cabe = async (pag, onde) => assert.deepEqual(await pag.evaluate(() => (document.documentElement.scrollWidth > innerWidth + 1 ? ['passa da tela'] : []).concat(Array.from(document.querySelectorAll('.dt button, .dt select')).filter(b => { const r = b.getBoundingClientRect(); return r.width && !b.closest('.dt-grupos') && (r.right > innerWidth + 1 || r.height < (b.matches(".btn.sm") ? 38 : 43)); }).map(b => b.dataset.a + ' ' + b.innerText))), [], onde);
const itens = pag => pag.evaluate(() => N.linhas('tb_cardapio_item').map(i => ({id: i.alimento_id, t: i.tipo_refeicao_id, d: i.dia_semana, q: +i.quantidade})));
const montar = pag => pag.locator('form[data-form="dt-montar"] button[type=submit]').click().then(() => pag.waitForSelector('.dt-ref'));
const foraDaMeta = pag => pag.evaluate(() => { const m = {kcal: T.meta('kcal', N.U.hoje()), proteina: T.meta('proteina_g', N.U.hoje())}; return [0, 1, 2, 3, 4, 5, 6].filter(d => !DIETA.dentro(DIETA.totais(N.linhas('tb_cardapio_item').filter(i => i.dia_semana === d)), m)); });

test('semana variada: sete dias, dias da frente sem registro, sobra do jantar, trocar e editar só um dia', async () => {
  const {ctx, pag, erros} = await abre(); assert.equal(await pag.getAttribute('[data-a="dt-var"][data-v="1"]', 'aria-pressed'), 'true'); await cabe(pag, 'preferências'); await foto(pag, '1-escolhas', '#dt-var-r'); await montar(pag);
  let xs = await itens(pag); assert.deepEqual(Array.from(new Set(xs.map(i => i.d))).sort(), [0, 1, 2, 3, 4, 5, 6]); assert.deepEqual(await foraDaMeta(pag), []);
  assert.equal(await pag.locator('.dt-ref').count(), 4, 'só as refeições de hoje'); assert.match(await pag.locator('.dt-ref[data-tipo="jantar"]').innerText(), /almoço do dia seguinte/); await foto(pag, '2-hoje', '.dt-ref[data-tipo="jantar"]');
  const jantar = await pag.locator('.dt-ref[data-tipo="jantar"] .dt-it b').allInnerTexts();
  await pag.click('[data-a="dieta-dia"][data-n="1"]'); assert.match(await pag.locator('.navdia').innerText(), /amanhã/i); assert.equal(await pag.locator('[data-a="dt-comi"], [data-a="dt-igual"], .dt-manual, .dt .tile').count(), 0, 'dia da frente não registra nada');
  const almoco = await pag.locator('.dt-ref[data-tipo="almoco"] .dt-it b').allInnerTexts(); assert.ok(almoco.slice(0, 3).every(x => jantar.includes(x)), almoco + ' | ' + jantar); assert.match(await pag.locator('.dt-ref[data-tipo="almoco"]').innerText(), /sobra do jantar/); await cabe(pag, 'amanhã'); await foto(pag, '3-amanha');
  await pag.locator('.dt-ref[data-tipo="almoco"] [data-a="dt-trocar"]').nth(2).click(); await pag.locator('[data-a="dt-troca"]').first().click();
  const ys = await itens(pag), so = d => l => l.filter(i => i.d === d).map(i => i.t + i.id).join(); assert.notEqual(so(2)(ys), so(2)(xs)); [0, 1, 3, 4, 5, 6].forEach(d => assert.equal(so(d)(ys), so(d)(xs), 'dia ' + d)); assert.doesNotMatch(await pag.locator('.dt-ref[data-tipo="almoco"]').innerText(), /sobra do jantar/, 'trocou, não é mais a sobra');
  for (let i = 0; i < 5; i++) await pag.click('[data-a="dieta-dia"][data-n="1"]'); assert.ok(await pag.locator('[data-a="dieta-dia"][data-n="1"]').isDisabled(), 'para no sétimo dia');
  await pag.click('.dt-sem summary'); assert.equal(await pag.locator('.dt-dias button').count(), 7); await cabe(pag, 'ver a semana'); await foto(pag, '4-ver-a-semana', '.dt-sem'); await pag.locator('.dt-dias button').nth(3).click(); assert.match(await pag.locator('.navdia').innerText(), /qui/i);
  await pag.click('[data-a="dt-editar"]'); assert.match(await pag.locator('.dt-aviso').last().innerText(), /quinta/i); await pag.click('[data-a="dt-pick"][data-tipo="cafe"]'); await pag.fill('#dt-busca', 'kiwi'); await pag.locator('[data-a="dt-add"][data-al="kiwi"]').click(); assert.deepEqual((await itens(pag)).filter(i => i.id === 'kiwi' && i.t === 'cafe' && i.d === 4).length, 1); await pag.click('[data-a="dt-pick-fechar"]'); await pag.click('[data-a="dt-editar"]');
  await pag.locator('.dt-dias button').first().click(); await pag.locator('[data-a="dt-comi"][data-tipo="cafe"]').click(); assert.equal(await pag.evaluate(() => T.refeicoes(N.U.hoje()).length), xs.filter(i => i.d === 1 && i.t === 'cafe').length, 'registra só o de hoje');
  assert.deepEqual(erros, []); await ctx.close();
});
test('compras e marmitas somam o cardápio de cada dia', async () => {
  const {ctx, pag, erros} = await abre(320, 'escuro'); await montar(pag); await pag.click('[data-a="dt-lc-abre"][data-modo="lista"]'); await pag.waitForSelector('.lc-i'); const sete = await pag.locator('.lc-i').count(); await cabe(pag, 'lista'); await foto(pag, '5-compras');
  await pag.click('[data-a="dt-lc-dias"][data-n="1"]'); const um = await pag.locator('.lc-i').count(); assert.ok(um < sete, um + ' e ' + sete);
  await pag.click('[data-a="dt-lc-abre"][data-modo="panela"]'); await pag.waitForSelector('.lc-p'); const t = await pag.locator('.lc').innerText(); assert.match(t, /Seg, almoço: /); assert.match(t, /Qua, jantar: /); assert.doesNotMatch(t, /Qui, /); await cabe(pag, 'marmitas'); await foto(pag, '6-marmitas'); assert.deepEqual(erros, []); await ctx.close();
});
test('vegano e gastar pouco: marcam as restrições, avisam da B12 e montam a semana na meta; igual todo dia continua existindo', async () => {
  const {ctx, pag, erros} = await abre(320); await pag.click('[data-a="dt-jeito"][data-j="vegano"]'); assert.equal(await pag.getAttribute('[data-a="dt-restr"][data-r="leite"]', 'aria-pressed'), 'true'); assert.match(await pag.locator('form[data-form="dt-montar"]').innerText(), /vitamina B12/);
  await pag.click('[data-a="dt-jeito"][data-j="vegetariano"]'); assert.equal(await pag.getAttribute('[data-a="dt-restr"][data-r="leite"]', 'aria-pressed'), 'false'); assert.equal(await pag.getAttribute('[data-a="dt-restr"][data-r="peixe"]', 'aria-pressed'), 'true'); await pag.click('[data-a="dt-jeito"][data-j="vegano"]'); await pag.click('[data-a="dt-gastar"]'); await cabe(pag, 'vegano'); await foto(pag, '7-vegano', '#dt-jeito-r'); await montar(pag);
  const xs = await itens(pag); assert.ok(!xs.some(i => /frango|patinho|carne|ovo|leite_integral|iogurte|queijo|azeite/.test(i.id)), xs.map(i => i.id).join()); assert.equal(await pag.evaluate(() => N.por('tb_preferencia_dieta', N.uid).gastar_pouco), true);
  // O limite por alimento não deixa a proteína fechar só com soja e feijão: o cartão diz até onde chega e o que fazer.
  assert.ok((await foraDaMeta(pag)).length); assert.match(await pag.locator('.dt-preso').innerText(), /(não fecham? a meta|não dá para fechar a meta)[\s\S]*Sem passar de 60 g de proteína de soja[\s\S]*a meta é \d+ g[\s\S]*proteína em pó/i); assert.equal(await pag.locator('.dt-muito').count(), 0); await cabe(pag, 'não fecha'); await foto(pag, '12-nao-fecha', '.dt-lado');
  await pag.click('[data-a="dt-prefs"]'); assert.equal(await pag.getAttribute('[data-a="dt-jeito"][data-j="vegano"]', 'aria-pressed'), 'true'); await pag.click('[data-a="dt-var"][data-v="0"]'); await montar(pag); const ys = await itens(pag); assert.ok(ys.length < 25 && ys.every(i => i.d == null)); assert.ok(await pag.locator('[data-a="dieta-dia"][data-n="1"]').isDisabled());
  await pag.click('[data-a="dt-variar"]'); assert.deepEqual(await itens(pag), ys, 'um toque só não troca o cardápio'); assert.equal(await pag.locator('[data-a="dt-variar"]').innerText(), 'Toque de novo para trocar tudo'); await cabe(pag, 'confirmar'); await pag.click('[data-a="dt-variar"]'); assert.equal(new Set((await itens(pag)).map(i => i.d)).size, 7); assert.deepEqual(erros, []); await ctx.close();
});
test('marcar a lista de compras em outra aba redesenha só a lista, e não apaga o que a pessoa escreve em outra tela', async () => {
  const {ctx, pag, erros} = await abre(); await montar(pag); await pag.click('[data-a="dt-lc-abre"][data-modo="lista"]'); await pag.waitForSelector('.lc-i');
  const marca = i => pag.evaluate(i => { const c = 'ps2:compras:' + N.uid, x = {dias: 7, em: N.U.hoje(), tem: {}}; COMPRAS.lista(DT.plano(), 7).flatMap(s => s.itens).slice(0, i).forEach(y => { x.tem[y.id] = 9999; }); localStorage.setItem(c, JSON.stringify(x)); dispatchEvent(new StorageEvent('storage', {key: c})); }, i), feitas = () => pag.locator('.lc-i[aria-checked="true"]').count();
  assert.equal(await feitas(), 0); await marca(1); assert.ok(await feitas() > 0, 'a lista aberta acompanha a outra aba');
  await pag.click('#tabs a[href="#corpo"]'); await pag.evaluate(() => { const i = document.createElement('textarea'); i.id = 'meu-texto'; document.querySelector('main').appendChild(i); }); await pag.fill('#meu-texto', 'escrevendo'); await pag.evaluate(() => document.activeElement.blur()); await marca(2);
  assert.equal(await pag.locator('#meu-texto').count() && await pag.inputValue('#meu-texto'), 'escrevendo'); assert.deepEqual(erros, []); await ctx.close();
});
test('cardápio de antes do limite: avisa que tem muito do mesmo alimento, diz o dia, e Montar outro resolve', async () => {
  for (const [largura, tema, semanal] of [[320, 'escuro', true], [390, 'claro', false]]) {
    const {ctx, pag, erros} = await abre(largura, tema); if (!semanal) await pag.click('[data-a="dt-var"][data-v="0"]'); await montar(pag); assert.equal(await pag.locator('.dt-muito').count(), 0);
    await pag.evaluate(s => { const d = s ? 3 : null, x = N.linhas('tb_cardapio_item').find(i => i.tipo_refeicao_id === 'cafe' && (d == null || i.dia_semana === d)), a = DIETA.alimento('ovo_cozido'); N.grava('tb_cardapio_item', Object.assign({}, x, {alimento_id: a.id, medida_id: a.m[0][0], quantidade: 12})); __app.render(true); }, semanal);
    const t = await pag.locator('.dt-muito').innerText(); assert.match(t, /muito do mesmo alimento/i); assert.match(t, /1\d ovos; o limite que eu uso é 4 por dia[\s\S]*Montar outro/); assert.equal(/quarta/i.test(t), semanal, t); assert.doesNotMatch(await pag.locator('.dt-lado').innerText(), /Fecha a meta/i); await cabe(pag, 'muito'); await foto(pag, '13-muito-do-mesmo-' + largura, '.dt-lado');
    const outro = pag.locator('[data-a="dt-outro"]'); await outro.click(); await outro.click(); assert.equal(await pag.locator('.dt-muito').count(), 0); assert.deepEqual(erros, []); await ctx.close();
  }
});
test('meta nova ajusta os sete dias juntos; "não como" tira de todos; sem a tabela no banco nada disso aparece', async () => {
  const {ctx, pag, erros} = await abre(); await montar(pag); const antes = await itens(pag);
  await pag.evaluate(() => { const h = N.U.hoje(); DT.aplicaMeta({tipo: 'meta', indicador: 'kcal', valor: Math.round(T.meta('kcal', h) * 0.9)}); __app.render(true); }); assert.deepEqual(await foraDaMeta(pag), []); await pag.evaluate(() => __app.render(true)); await pag.click('[data-a="dt-meta-volta"]'); assert.deepEqual(await itens(pag), antes, 'desfaz os sete');
  await pag.evaluate(() => { const h = N.U.hoje(), m = N.de('tb_meta', 'indicador_id', 'kcal').slice(-1)[0]; N.grava('tb_meta', Object.assign({}, m, {valor: Math.round(m.valor * 0.88)})); __app.render(true); }); assert.ok((await foraDaMeta(pag)).length); await foto(pag, '8-fora-da-meta', '.dt-lado'); await pag.click('[data-a="dt-ajustar"]'); assert.deepEqual(await foraDaMeta(pag), []);
  const prato = (await itens(pag)).find(i => i.d === 1 && i.t === 'almoco' && DIETApapel(i.id)).id; function DIETApapel(id) { return /frango|patinho|tilapia|carne|lombo|merluza|salmao/.test(id); }
  await pag.evaluate(id => { const it = N.linhas('tb_cardapio_item').find(i => i.alimento_id === id && i.dia_semana === 1); document.querySelector(`[data-a="dt-trocar"][data-id="${it.cardapio_item_id}"]`).click(); }, prato); await pag.click('[data-a="dt-nao-como"]'); assert.ok(!(await itens(pag)).some(i => i.id === prato)); assert.equal(new Set((await itens(pag)).map(i => i.d)).size, 7);
  await pag.evaluate(() => { const era = N.tem; N.tem = t => t !== 'tb_lugar' && era(t); N.linhas('tb_cardapio_item').slice().forEach(i => N.apaga('tb_cardapio_item', i)); __app.E.ui.dt = null; __app.render(true); }); assert.equal(await pag.locator('[data-a="dt-var"], [data-a="dt-gastar"]').count(), 0); assert.equal(await pag.locator('[data-a="dt-jeito"]').count(), 2); await montar(pag);
  assert.deepEqual(await pag.evaluate(() => [N.linhas('tb_cardapio_item').some(i => 'dia_semana' in i), N.linhas('tb_cardapio_item').length < 25]), [false, true]); assert.equal(await pag.locator('[data-a="dt-variar"]').count(), 0); assert.deepEqual(erros, []); await ctx.close();
});
test('desmarcar vegano não tira a alergia que a pessoa já tinha marcado, e avisa quando não dá para saber', async () => {
  const {ctx, pag, erros} = await abre(320), on = async r => (await pag.getAttribute(`[data-a="dt-restr"][data-r="${r}"]`, 'aria-pressed')) === 'true', jeito = j => pag.click(`[data-a="dt-jeito"][data-j="${j}"]`);
  await pag.click('[data-a="dt-restr"][data-r="leite"]'); await jeito('vegano'); assert.equal(await pag.evaluate(() => document.activeElement.dataset.j), 'vegano', 'o foco fica no botão'); assert.ok(await on('ovo')); await jeito('vegano'); assert.deepEqual([await on('leite'), await on('ovo'), await on('frango')], [true, false, false]);
  await jeito('vegano'); await jeito('vegetariano'); assert.deepEqual([await on('leite'), await on('ovo'), await on('frango')], [true, false, true]); await jeito('vegano'); await montar(pag);
  await pag.click('[data-a="dt-prefs"]'); await jeito('vegano'); assert.deepEqual([await on('leite'), await on('frango')], [false, false]); assert.match(await pag.locator('form[data-form="dt-montar"]').innerText(), /alergia/); assert.deepEqual(erros, []); await ctx.close();
});
