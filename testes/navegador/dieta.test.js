// A dieta por alimento num navegador de verdade: montar o cardápio, marcar o que comeu, ajustar, trocar e guardar.
// Nada sai para a internet: no modo demonstração os dados ficam no navegador, e no modo nuvem o Supabase
// é trocado por um de mentira que só anota o que o app mandaria gravar.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');

let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

// Supabase de mentira com memória: guarda as linhas em localStorage (chave __bd) para sobreviver ao recarregar,
// e anota cada gravação em window.__LOG. Com localStorage.__antigo = '1' ele imita o banco de antes da migração 006:
// as tabelas novas não existem (PGRST205) e tb_refeicao recusa as colunas novas (PGRST204), como a API de verdade.
const FALSO = `(function () {
  const BD = JSON.parse(localStorage.getItem('__bd') || '{}'), LOG = window.__LOG = [], UID = '00000000-0000-4000-8000-0000000000aa';
  const salva = () => localStorage.setItem('__bd', JSON.stringify(BD)), copia = x => JSON.parse(JSON.stringify(x));
  const NOVAS = ['tb_cardapio_item', 'tb_preferencia_dieta'], antigo = () => localStorage.getItem('__antigo') === '1';
  const falta = (t, col) => { const e = col ? {code: 'PGRST204', message: "Could not find the '" + col + "' column of '" + t + "' in the schema cache"} : {code: 'PGRST205', message: "Could not find the table 'public." + t + "' in the schema cache"};
    LOG.push({op: 'erro', t, code: e.code}); const res = Promise.resolve({data: null, error: Object.assign({details: null, hint: null}, e)}); res.select = () => res; return res; };
  const from = t => { const linhas = () => BD[t] || (BD[t] = []), sem = () => antigo() && NOVAS.indexOf(t) >= 0; return {
    select() { let f = () => true; const e = n => { const a = f; f = x => a(x) && n(x); return q; }, q = {order: () => q, limit: () => q, in: (c, vs) => e(x => vs.includes(x[c])), gte: (c, v) => e(x => x[c] >= v), range: (a, b) => sem() ? falta(t) : Promise.resolve({data: copia(linhas().filter(f).slice(a, b + 1)), error: null}), then: (ok, no) => q.range(0, 999).then(ok, no)}; return q; },
    update(v) { const m = [], q = {match: o => { m.push(...Object.entries(o)); return q; }, eq: (c, x) => { m.push([c, x]); return q; }, is: (c, x) => { m.push([c, x]); return q; }, select: () => q, then: (ok, no) => { if (sem()) return falta(t).then(ok, no); if (antigo() && t === 'tb_refeicao' && 'alimento_id' in v) return falta(t, 'alimento_id').then(ok, no);
      const r = linhas().find(x => m.every(([c, y]) => (x[c] == null ? null : x[c]) === y)); if (r) { Object.assign(r, copia(v)); LOG.push({op: 'upsert', t, rs: [copia(r)]}); salva(); } return Promise.resolve({data: r ? [copia(r)] : [], error: null}).then(ok, no); }}; return q; },
    upsert(rs, o) { if (sem()) return falta(t); if (antigo() && t === 'tb_refeicao' && rs.some(r => 'alimento_id' in r)) return falta(t, 'alimento_id');
      const pk = o.onConflict.split(','); if (o.ignoreDuplicates) rs = rs.filter(r => !linhas().some(x => pk.every(c => x[c] === r[c]))); LOG.push({op: 'upsert', t, rs: copia(rs)});
      rs.forEach(r => { const i = linhas().findIndex(x => pk.every(c => x[c] === r[c])); if (i >= 0) Object.assign(linhas()[i], copia(r)); else linhas().push(copia(r)); }); salva(); const res = Promise.resolve({data: copia(rs), error: null}); res.select = () => res; return res; },
    delete() { return {match(m) { if (sem()) return falta(t); LOG.push({op: 'delete', t, m: copia(m)}); BD[t] = linhas().filter(x => !Object.keys(m).every(c => x[c] === m[c])); salva(); const q = Promise.resolve({error: null}); q.is = () => q; q.select = () => q; return q; }}; }
  }; };
  const sessao = {access_token: 'x', user: {id: UID, email: 'pessoa@exemplo.invalid'}};
  window.supabase = {createClient: () => ({from, rpc: () => Promise.resolve({data: false, error: null}),
    auth: {getSession: async () => ({data: {session: sessao}, error: null}), onAuthStateChange: () => ({data: {subscription: {unsubscribe() {}}}}), signOut: async () => ({error: null})}})};
})();`;

// modo 'local' troca o config.js por um vazio (demonstração); modo 'nuvem' mantém o config e troca o Supabase pelo de mentira.
async function abre(modo, tela, bancoAntigo) {
  const ctx = await nav.newContext({viewport: tela || {width: 390, height: 844}, locale: 'pt-BR', serviceWorkers: 'block'}), pag = await ctx.newPage(), erros = [], fora = [];
  pag.on('pageerror', e => erros.push(e.message));
  pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1') {
      if (modo === 'local' && u.pathname === '/js/config.js') return r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'});
      if (modo === 'nuvem' && u.pathname === '/vendor/supabase.js') return r.fulfill({contentType: 'application/javascript', body: FALSO});
      return r.continue();
    }
    if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return r.fulfill({contentType: 'text/css', body: ''});
    fora.push(u.hostname); return r.abort();
  });
  if (bancoAntigo) await pag.addInitScript(() => { if (localStorage.getItem('__antigo') === null) localStorage.setItem('__antigo', '1'); });
  await pag.goto(srv.url);
  return {ctx, pag, erros, fora};
}
// semana: deixa o cardápio de dias diferentes, que é a escolha inicial. Sem ela, o de sempre, igual todo dia (cardapio-semana.test.js cuida do outro).
async function cadastra(pag, semana) {
  await pag.waitForSelector(PRIMEIRO);
  await monta(pag, {peso_kg: 82.5, peso_meta_kg: 76, altura_cm: 178, data_nascimento: '1995-06-15'});
  await pag.waitForSelector('#tabs:not([hidden])');
  await pag.click('#tabs a[href="#dieta"]');
  await pag.waitForSelector('form[data-form="dt-montar"]');
  if (!semana) await pag.click('[data-a="dt-var"][data-v="0"]');
}
const semTransbordo = pag => pag.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const aviso = (pag, re) => pag.waitForFunction(r => new RegExp(r, 'i').test(document.querySelector('#toast').textContent), re.source);
// O estado visto pelo próprio app: cardápio, refeições de hoje, totais e metas.
const estado = pag => pag.evaluate(() => {
  const {N, T, DIETA: D} = window, hoje = N.U.hoje(), pl = N.linhas('tb_cardapio_item'), rs = N.linhas('tb_refeicao').filter(r => r.data_refeicao === hoje);
  return {plano: pl.map(i => ({tipo: i.tipo_refeicao_id, id: i.alimento_id, q: +i.quantidade})), refeicoes: rs.map(r => ({tipo: r.tipo_refeicao_id || null, id: r.alimento_id || null, q: r.quantidade == null ? null : +r.quantidade, kcal: +r.kcal, descricao: r.descricao})),
    nut: T.nutricao(hoje), total: D.totais(pl), meta: {kcal: T.meta('kcal', hoje), proteina: T.meta('proteina_g', hoje)}, prefs: N.por('tb_preferencia_dieta', N.uid) || null,
    fecha: D.dentro(D.totais(pl), {kcal: T.meta('kcal', hoje), proteina: T.meta('proteina_g', hoje)}), comLeite: pl.filter(i => (D.alimento(i.alimento_id).x || []).includes('leite')).length};
});

test('dieta no celular: monta o cardápio, marca o que comeu, ajusta, troca, desfaz e guarda tudo', async () => {
  const {ctx, pag, erros, fora} = await abre('local');
  await cadastra(pag);
  assert.match(await pag.locator('form[data-form="dt-montar"]').innerText(), /não precisa saber caloria/i);
  assert.ok(await semTransbordo(pag), 'o formulário passa da largura da tela');

  // 5 refeições, sem leite
  await pag.click('[data-a="dt-nref"][data-n="5"]');
  await pag.click('[data-a="dt-restr"][data-r="leite"]');
  assert.equal(await pag.getAttribute('[data-a="dt-restr"][data-r="leite"]', 'aria-pressed'), 'true');
  await pag.locator('form[data-form="dt-montar"] button[type=submit]').click();
  await pag.waitForSelector('.dt-ref');
  let e = await estado(pag);
  assert.equal(await pag.locator('.dt-ref').count(), 5, 'cinco refeições na tela');
  assert.equal(new Set(e.plano.map(i => i.tipo)).size, 5);
  assert.equal(e.fecha, true, 'o cardápio montado fecha a meta: ' + JSON.stringify([e.total.kcal, e.total.p, e.meta]));
  assert.equal(e.comLeite, 0, 'cardápio sem leite e derivados');
  assert.deepEqual(e.prefs.alimentos_excluidos.slice().sort(), ['#leite', '#whey']);
  assert.match(await pag.locator('.pill', {hasText: 'Fecha a meta'}).innerText(), /Fecha a meta/);
  assert.equal(await pag.locator('.btn.pri').count(), 1, 'um botão principal por tela');
  assert.ok(await semTransbordo(pag), 'o cardápio passa da largura da tela');

  // "Comi isso" no café da manhã: vira refeição registrada, com as calorias na conta
  const cafe = e.plano.filter(i => i.tipo === 'cafe');
  await pag.click('.dt-ref[data-tipo="cafe"] [data-a="dt-comi"]');
  await pag.waitForSelector('.dt-ref.feito[data-tipo="cafe"]');
  e = await estado(pag);
  assert.equal(e.refeicoes.length, cafe.length);
  assert.deepEqual(e.refeicoes.map(r => r.id).sort(), cafe.map(i => i.id).sort());
  assert.ok(e.nut.kcal > 200 && e.nut.prot > 5 && Math.abs(e.nut.kcal - e.refeicoes.reduce((s, r) => s + r.kcal, 0)) < 1, 'o total do dia soma o café');
  assert.equal(await pag.locator('.dt-ref.vez').getAttribute('data-tipo'), 'almoco', 'a vez passa para o almoço');
  assert.equal(await pag.locator('.btn.pri').count(), 1);

  // Ajustar: adicionar banana pela busca, aumentar, trocar a medida para gramas e apagar
  await pag.click('.dt-ref[data-tipo="cafe"] [data-a="dt-ajuste"]');
  await pag.click('.dt-ref[data-tipo="cafe"] [data-a="dt-pick"]');
  await pag.fill('#dt-busca', 'banan');
  await pag.waitForFunction(() => /Banana/.test(document.querySelector('#dt-pk').textContent));
  assert.equal(await pag.evaluate(() => document.activeElement && document.activeElement.id), 'dt-busca', 'a busca não perde o foco ao digitar');
  await pag.fill('#dt-busca', 'zzzz');
  await pag.waitForFunction(() => /Nenhum alimento/.test(document.querySelector('#dt-pk').textContent));
  await pag.fill('#dt-busca', 'banana prata');
  await pag.waitForSelector('#dt-pk .pk-i[data-al="banana_prata"]');
  assert.ok(await semTransbordo(pag), 'a busca passa da largura da tela');
  const jaTinha = cafe.some(i => i.id === 'banana_prata');
  await pag.click('#dt-pk .pk-i[data-al="banana_prata"]');
  await aviso(pag, /Banana-prata/);
  await pag.click('[data-a="dt-pick-fechar"]');                 // "Pronto" fecha a busca e o modo de ajuste
  e = await estado(pag);
  assert.equal(e.refeicoes.filter(r => r.id === 'banana_prata').length, jaTinha ? 2 : 1);
  assert.equal(await pag.locator('.dt-ref[data-tipo="cafe"] [data-a="dt-mais"]').count(), 0);
  await pag.click('.dt-ref[data-tipo="cafe"] [data-a="dt-ajuste"]');
  const kcalAntes = e.nut.kcal, linha = pag.locator('.dt-ref[data-tipo="cafe"] .dt-it', {has: pag.locator('b', {hasText: 'Banana-prata'})}).last();
  await linha.locator('[data-a="dt-mais"]').click();
  await pag.waitForFunction(k => window.T.nutricao(window.N.U.hoje()).kcal > k + 50, kcalAntes);
  await pag.locator('.dt-ref[data-tipo="cafe"] .dt-it', {has: pag.locator('b', {hasText: 'Banana-prata'})}).last().locator('select.dt-med').selectOption('g');
  await pag.waitForFunction(() => window.N.linhas('tb_refeicao').some(r => r.alimento_id === 'banana_prata' && r.medida_id === 'g' && +r.quantidade === 140 && r.descricao === 'Banana-prata · 140 g'));
  await pag.locator('.dt-ref[data-tipo="cafe"] .dt-it', {has: pag.locator('b', {hasText: 'Banana-prata'})}).last().locator('[data-a="dt-rm"]').click();
  await pag.waitForFunction(n => window.N.linhas('tb_refeicao').filter(r => r.alimento_id === 'banana_prata').length === n, jaTinha ? 1 : 0);
  await pag.click('.dt-ref[data-tipo="cafe"] [data-a="dt-ajuste"]');

  // Trocar o primeiro alimento do almoço por um equivalente
  const antes = (await estado(pag)).plano.filter(i => i.tipo === 'almoco').map(i => i.id);
  await pag.locator('.dt-ref[data-tipo="almoco"] [data-a="dt-trocar"]').first().click();
  await pag.waitForSelector('.dt-troca .pk-i');
  assert.ok(await semTransbordo(pag), 'a troca passa da largura da tela');
  const novo = await pag.locator('.dt-troca .pk-i').first().getAttribute('data-al');
  await pag.locator('.dt-troca .pk-i').first().click();
  await pag.waitForFunction(() => !document.querySelector('.dt-troca'));
  e = await estado(pag);
  const depois = e.plano.filter(i => i.tipo === 'almoco').map(i => i.id);
  assert.ok(depois.includes(novo) && !depois.includes(antes[0]) && depois.length === antes.length, 'trocou ' + antes[0] + ' por ' + novo);

  // "Não achei o alimento": registro escrito à mão continua existindo
  await pag.click('details.dt-manual summary');
  await pag.fill('#d-nome', 'Barra de proteína <b>x</b>'); await pag.fill('#d-kcal', '190'); await pag.fill('#d-prot', '15');
  await pag.locator('form[data-form="dt-manual"] button[type=submit]').click();
  await aviso(pag, /Refeição adicionada/);
  assert.match(await pag.locator('section.card', {has: pag.locator('h2', {hasText: 'Outros registros'})}).innerText(), /Barra de proteína <b>x<\/b>/, 'o nome digitado aparece como texto, sem virar marcação');

  // Editar cardápio: tirar um item e ver o aviso de "fora da meta" com o conserto
  await pag.click('[data-a="dt-editar"]');
  const nPlano = (await estado(pag)).plano.length;
  await pag.locator('.dt-ref[data-tipo="jantar"] [data-a="dt-prm"]').first().click();
  await pag.waitForFunction(n => window.N.linhas('tb_cardapio_item').length === n - 1, nPlano);
  await pag.locator('.dt-ref[data-tipo="jantar"] [data-a="dt-pmais"]').first().click();
  await pag.click('[data-a="dt-editar"]');
  if (!(await estado(pag)).fecha) {
    await pag.click('[data-a="dt-ajustar"]');
    await pag.waitForFunction(() => /Fecha a meta|Não deu/.test(document.querySelector('#app').textContent + document.querySelector('#toast').textContent));
  }

  // Desfazer pede dois toques
  await pag.click('.dt-ref[data-tipo="cafe"] [data-a="dt-desfazer"]');
  assert.equal(await pag.locator('.dt-ref.feito[data-tipo="cafe"]').count(), 1, 'um toque só não apaga');
  await pag.click('.dt-ref[data-tipo="cafe"] [data-a="dt-desfazer"]');
  await pag.waitForFunction(() => !document.querySelector('.dt-ref.feito[data-tipo="cafe"]'));
  e = await estado(pag);
  assert.deepEqual(e.refeicoes.map(r => r.descricao), ['Barra de proteína <b>x</b>']);
  await pag.click('.dt-ref[data-tipo="cafe"] [data-a="dt-comi"]');
  await pag.waitForSelector('.dt-ref.feito[data-tipo="cafe"]');

  // Guardado: depois de recarregar, o cardápio e as refeições continuam lá
  const guardado = await estado(pag);
  await pag.waitForTimeout(1200);
  await pag.reload();
  await pag.waitForSelector('#tabs:not([hidden])');
  await pag.click('#tabs a[href="#dieta"]');
  await pag.waitForSelector('.dt-ref.feito[data-tipo="cafe"]');
  e = await estado(pag);
  assert.deepEqual(e.plano, guardado.plano); assert.deepEqual(e.refeicoes, guardado.refeicoes); assert.deepEqual(e.prefs.alimentos_excluidos, guardado.prefs.alimentos_excluidos);
  assert.equal(await pag.locator('form[data-form="dt-montar"]').count(), 0, 'com cardápio montado o formulário inicial não volta');

  // Dia anterior: vazio, sem botão principal perdido e sem quebrar
  await pag.click('[data-a="dieta-dia"][data-n="-1"]');
  await pag.waitForFunction(() => !/Hoje/.test(document.querySelector('.navdia b').textContent));
  assert.equal(await pag.locator('.dt-ref.feito').count(), 0);
  assert.ok(await semTransbordo(pag));
  assert.deepEqual(erros, [], 'erros no console');
  assert.deepEqual(fora, [], 'pedidos para fora no modo demonstração');
  await ctx.close();
});

test('dieta em tela grande (1920 x 1080): cardápio, busca e preferências sem estourar a largura', async () => {
  const {ctx, pag, erros} = await abre('local', {width: 1920, height: 1080});
  await cadastra(pag);
  await pag.locator('form[data-form="dt-montar"] button[type=submit]').click();
  await pag.waitForSelector('.dt-ref');
  assert.equal(await pag.locator('.dt-ref').count(), 4, 'quatro refeições por padrão');
  assert.ok(await semTransbordo(pag));
  await pag.click('.dt-ref[data-tipo="almoco"] [data-a="dt-pick"]');
  await pag.waitForSelector('#dt-pk .pk-i');
  await pag.click('[data-a="dt-grupo"][data-gr="frutas"]');
  await pag.waitForFunction(() => document.querySelector('[data-a="dt-grupo"][data-gr="frutas"]').getAttribute('aria-pressed') === 'true');
  assert.ok((await pag.locator('#dt-pk .pk-i').count()) >= 10);
  assert.ok(await semTransbordo(pag));
  await pag.click('[data-a="dt-pick-fechar"]');
  await pag.click('[data-a="dt-prefs"]');
  await pag.waitForSelector('form[data-form="dt-montar"]');
  await pag.click('[data-a="dt-nref"][data-n="3"]');
  await pag.locator('form[data-form="dt-montar"] button[type=submit]').click();
  await pag.waitForFunction(() => document.querySelectorAll('.dt-ref').length === 3);
  assert.equal((await estado(pag)).fecha, true);
  // "Montar outro" pede dois toques e muda os alimentos
  const a = (await estado(pag)).plano.map(i => i.id).join(',');
  await pag.click('[data-a="dt-outro"]'); await pag.click('[data-a="dt-outro"]');
  await pag.waitForFunction(x => window.N.linhas('tb_cardapio_item').length > 0 && window.N.linhas('tb_cardapio_item').map(i => i.alimento_id).join(',') !== x, a);
  assert.equal((await estado(pag)).fecha, true);
  assert.ok(await semTransbordo(pag));
  assert.deepEqual(erros, [], 'erros no console');
  await ctx.close();
});

test('dieta com conta na nuvem: o que o app manda gravar cabe nas tabelas, e volta igual ao baixar de novo', async () => {
  const {ctx, pag, erros, fora} = await abre('nuvem');
  await cadastra(pag, true);
  await pag.locator('form[data-form="dt-montar"] button[type=submit]').click();
  await pag.waitForSelector('.dt-ref');
  await pag.click('.dt-ref[data-tipo="cafe"] [data-a="dt-comi"]');
  await pag.waitForSelector('.dt-ref.feito[data-tipo="cafe"]');
  await pag.click('details.dt-manual summary');
  await pag.fill('#d-nome', 'Marmita'); await pag.fill('#d-kcal', '650.5'); await pag.fill('#d-prot', '42');
  await pag.locator('form[data-form="dt-manual"] button[type=submit]').click();
  await pag.waitForFunction(() => window.N.pendentes() === 0 && window.__LOG.some(l => l.t === 'tb_refeicao'), null, {timeout: 15000});

  const log = await pag.evaluate(() => window.__LOG), UID = '00000000-0000-4000-8000-0000000000aa';
  const linhas = t => log.filter(l => l.op === 'upsert' && l.t === t).flatMap(l => l.rs), chaves = r => Object.keys(r).sort().join(',');
  const itens = linhas('tb_cardapio_item'), prefs = linhas('tb_preferencia_dieta'), refs = linhas('tb_refeicao');
  assert.ok(itens.length >= 10 && prefs.length >= 1 && refs.length >= 4);
  // as colunas são exatamente as das migrações 006 e 020
  itens.forEach(r => assert.equal(chaves(r), 'alimento_id,cardapio_item_id,criado_em,dia_semana,medida_id,ordem,quantidade,tipo_refeicao_id,usuario_id'));
  prefs.forEach(r => assert.equal(chaves(r), 'alimentos_excluidos,atualizado_em,gastar_pouco,refeicoes_dia,usuario_id,variacao'));
  refs.forEach(r => assert.equal(chaves(r), 'alimento_id,carboidrato_g,data_refeicao,descricao,gordura_g,gramas,kcal,medida_id,proteina_g,quantidade,refeicao_id,registrada_em,tipo_refeicao_id,usuario_id'));
  const tipos = ['cafe', 'lanche_manha', 'almoco', 'lanche_tarde', 'jantar', 'ceia'], uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  for (const r of itens) {
    assert.ok(r.usuario_id === UID && uuid.test(r.cardapio_item_id) && tipos.includes(r.tipo_refeicao_id), JSON.stringify(r));
    assert.ok(/^[a-z0-9_]{1,40}$/.test(r.alimento_id) && /^[a-z0-9_]{1,20}$/.test(r.medida_id) && r.quantidade > 0 && r.quantidade <= 5000 && Number.isInteger(r.ordem) && r.ordem >= 1 && r.ordem <= 99, JSON.stringify(r));
  }
  for (const r of prefs) assert.ok(r.usuario_id === UID && r.refeicoes_dia >= 3 && r.refeicoes_dia <= 6 && Array.isArray(r.alimentos_excluidos) && r.alimentos_excluidos.length <= 200 && Number.isInteger(r.variacao) && r.variacao >= 0 && r.variacao <= 999, JSON.stringify(r));
  for (const r of refs) {
    assert.ok(r.usuario_id === UID && uuid.test(r.refeicao_id) && r.descricao.length >= 1 && r.descricao.length <= 80 && r.kcal >= 0 && r.kcal <= 9999 && r.proteina_g >= 0 && r.proteina_g <= 999, JSON.stringify(r));
    const comAlimento = r.alimento_id != null;
    assert.ok([r.medida_id, r.quantidade, r.gramas].every(v => (v != null) === comAlimento), 'alimento, medida, quantidade e gramas vêm juntos ou não vêm: ' + JSON.stringify(r));
    if (comAlimento) assert.ok(tipos.includes(r.tipo_refeicao_id) && r.quantidade > 0 && r.gramas > 0 && r.gramas <= 5000, JSON.stringify(r));
  }
  assert.ok(refs.some(r => r.descricao === 'Marmita' && r.kcal === 650.5 && r.alimento_id === null && r.tipo_refeicao_id === null));

  // aparelho novo: sem nada guardado no navegador além do "banco", o app baixa tudo e mostra o mesmo cardápio
  const guardado = await estado(pag);
  await pag.evaluate(() => { Object.keys(localStorage).filter(k => k !== '__bd').forEach(k => localStorage.removeItem(k)); });
  await pag.reload();
  await pag.waitForSelector('#tabs:not([hidden])');
  await pag.click('#tabs a[href="#dieta"]');
  await pag.waitForSelector('.dt-ref.feito[data-tipo="cafe"]');
  const e = await estado(pag), ord = l => l.map(x => JSON.stringify(x)).sort();
  assert.deepEqual(ord(e.plano), ord(guardado.plano)); assert.deepEqual(ord(e.refeicoes), ord(guardado.refeicoes));
  assert.equal(await pag.locator(PRIMEIRO).count(), 0);

  // montar outro apaga o cardápio antigo no banco antes de gravar o novo
  await pag.evaluate(() => { window.__LOG.length = 0; });
  await pag.click('[data-a="dt-outro"]'); await pag.click('[data-a="dt-outro"]');
  const bd = await pag.evaluate(() => JSON.parse(localStorage.getItem('__bd')).tb_cardapio_item.length), agora = await estado(pag);
  assert.equal(bd, agora.plano.length, 'no banco fica só o cardápio novo');
  assert.deepEqual(erros, [], 'erros no console');
  assert.deepEqual(fora, [], 'pedidos para fora');
  await ctx.close();
});

test('app publicado antes da migração 006: o resto sincroniza, a dieta espera na fila e sobe quando o banco é atualizado', async () => {
  const {ctx, pag, erros, fora} = await abre('nuvem', null, true);
  await cadastra(pag);
  await pag.locator('form[data-form="dt-montar"] button[type=submit]').click();
  await pag.waitForSelector('.dt-ref');
  await pag.click('.dt-ref[data-tipo="cafe"] [data-a="dt-comi"]');
  await pag.waitForSelector('.dt-ref.feito[data-tipo="cafe"]');
  await pag.click('details.dt-manual summary');
  await pag.fill('#d-nome', 'Marmita'); await pag.fill('#d-kcal', '650'); await pag.fill('#d-prot', '42');
  await pag.locator('form[data-form="dt-manual"] button[type=submit]').click();
  // o banco recusou a dieta (tabela e coluna que ainda não existem), mas o cadastro e o peso subiram
  await pag.waitForFunction(() => window.__LOG.some(l => l.op === 'erro' && l.t === 'tb_refeicao') && window.__LOG.some(l => l.op === 'upsert' && l.t === 'tb_medicao'), null, {timeout: 15000});
  const antes = await estado(pag), nDieta = antes.plano.length + antes.refeicoes.length + 1;
  // mais gravações e mais tentativas de envio: nada pode ser descartado por "tentou três vezes"
  for (let i = 0; i < 4; i++) { await pag.click('[data-a="dt-editar"]'); await pag.locator('[data-a="dt-pmais"]').first().click(); await pag.click('[data-a="dt-editar"]'); await pag.evaluate(() => window.N.enviar()); }
  let s = await pag.evaluate(() => ({pend: window.N.pendentes(), rej: window.N.estado.rejeitados, bd: JSON.parse(localStorage.getItem('__bd'))}));
  assert.equal(s.rej, 0, 'nenhuma linha da dieta foi descartada');
  assert.equal(s.pend, nDieta, 'cardápio, preferências e refeições ficam na fila');
  assert.ok((s.bd.tb_perfil || []).length === 1 && (s.bd.tb_medicao || []).length >= 1 && (s.bd.tb_treino || []).length >= 1, 'o resto do app sincroniza normalmente');
  assert.ok(!(s.bd.tb_cardapio_item || []).length && !(s.bd.tb_refeicao || []).length);

  // abrir de novo com o banco ainda antigo: o app entra, baixa o resto e a dieta continua na tela
  await pag.waitForTimeout(1200);
  await pag.reload();
  await pag.waitForSelector('#tabs:not([hidden])');
  await pag.click('#tabs a[href="#dieta"]');
  await pag.waitForSelector('.dt-ref.feito[data-tipo="cafe"]');
  await pag.waitForFunction(() => window.N.estado.baixou === true);
  const meio = await estado(pag), ord = l => l.map(x => JSON.stringify(x)).sort();
  assert.equal(meio.plano.length, antes.plano.length); assert.deepEqual(ord(meio.refeicoes), ord(antes.refeicoes));
  assert.equal(await pag.evaluate(() => window.N.pendentes()), nDieta);
  assert.equal(await pag.locator(PRIMEIRO).count(), 0, 'o cadastro não volta');

  // a migração entra no banco: na próxima abertura a fila sobe inteira
  await pag.evaluate(() => localStorage.setItem('__antigo', '0'));
  await pag.reload();
  await pag.waitForSelector('#tabs:not([hidden])');
  await pag.waitForFunction(() => window.N.estado.baixou === true && window.N.pendentes() === 0, null, {timeout: 15000});
  s = await pag.evaluate(() => ({rej: window.N.estado.rejeitados, bd: JSON.parse(localStorage.getItem('__bd'))}));
  assert.equal(s.rej, 0);
  assert.equal(s.bd.tb_cardapio_item.length, meio.plano.length); assert.equal(s.bd.tb_preferencia_dieta.length, 1); assert.equal(s.bd.tb_refeicao.length, meio.refeicoes.length);
  assert.ok(s.bd.tb_refeicao.some(r => r.descricao === 'Marmita') && s.bd.tb_refeicao.some(r => r.alimento_id));
  assert.deepEqual(erros, [], 'erros no console');
  assert.deepEqual(fora, [], 'pedidos para fora');
  await ctx.close();
});
