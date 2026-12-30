// Frente visual no navegador: temas, tela de Ajustes, barra lateral e responsividade.
// Como os outros testes de navegador, roda no modo demonstração e barra qualquer pedido para fora da máquina.
// O index.html é entregue com a mesma política de segurança de site/_headers, para pegar qualquer bloqueio.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');
const {ler} = require('../apoio');
const {carregaTema} = require('../../ferramentas/gera-tema');

const {TEMA} = carregaTema(), {paleta, daCustom} = TEMA._;
const ABAS = ['hoje', 'treino', 'corpo', 'dieta', 'evolucao', 'plano', 'ajustes'];
const CSP = (/Content-Security-Policy:\s*(.+)/.exec(ler('_headers')) || [])[1];
const rgb = h => { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255})`; };
let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

// Abre o app no modo demonstração e passa pelo primeiro acesso (a menos que semPerfil seja pedido).
async function abre(o) {
  o = Object.assign({w: 390, h: 844, escuro: false, calmo: false, tema: null, semPerfil: false}, o);
  const ctx = await nav.newContext({viewport: {width: o.w, height: o.h}, colorScheme: o.escuro ? 'dark' : 'light', reducedMotion: o.calmo ? 'reduce' : 'no-preference', hasTouch: o.w < 900, locale: 'pt-BR'});
  const pag = await ctx.newPage(), erros = [];
  pag.on('pageerror', e => erros.push(e.message));
  pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', async r => {
    const u = new URL(r.request().url());
    if (u.hostname !== '127.0.0.1') return /^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname) ? r.fulfill({contentType: 'text/css', body: ''}) : r.abort();
    if (u.pathname === '/js/config.js') return r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'});
    if (u.pathname === '/' || u.pathname === '/index.html') { const resp = await r.fetch(); return r.fulfill({response: resp, headers: Object.assign({}, resp.headers(), {'content-security-policy': CSP})}); }
    return r.continue();
  });
  if (o.tema) await pag.addInitScript(t => { try { if (!sessionStorage.getItem('__ini')) { sessionStorage.setItem('__ini', '1'); localStorage.setItem('ps2:tema', t); } } catch (e) { /* segue */ } }, JSON.stringify(o.tema));
  await pag.goto(srv.url); await pag.waitForSelector(PRIMEIRO + ', #tabs:not([hidden])');
  if (!o.semPerfil && await pag.locator(PRIMEIRO).count()) {
    await monta(pag, {peso_kg: 90, peso_meta_kg: 82, altura_cm: 175, data_nascimento: '1995-03-15'}); await pag.waitForSelector('#tabs:not([hidden])');
  }
  return {ctx, pag, erros};
}
const vai = async (pag, aba) => { await pag.evaluate(t => { location.hash = t; }, aba); await pag.waitForFunction(t => document.querySelector('#app').dataset.tela === t, aba); };
// Espera a troca de tema assentar (o esmaecer entre temas e as transições de cor dos botões).
const assenta = pag => pag.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r, 320)))));
const toca = async (pag, sel) => { await pag.click(sel); await assenta(pag); };
// Nada pode vazar para os lados: nem a página, nem a área de conteúdo, nem um elemento solto.
// Ficam de fora as áreas que rolam de propósito e a anilha decorativa, que é cortada pelo cartão.
const semVazar = pag => pag.evaluate(() => {
  const d = document.documentElement, m = document.querySelector('#app'), esq = m.getBoundingClientRect().left;
  const fora = Array.from(m.querySelectorAll('*')).filter(el => { if (el.closest('.rolagem,.seg,.pk,.anilha,svg,.aj-mini')) return false; const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < esq - 1); }).slice(0, 3).map(el => el.tagName + '.' + el.className);
  return {pagina: d.scrollWidth - innerWidth, conteudo: m.scrollWidth - m.clientWidth, zoom: parseFloat(getComputedStyle(m).zoom) || 1, fora};
});

const TELAS = [[320, 568], [360, 740], [390, 844], [430, 932], [768, 1024], [820, 1180], [1024, 768], [1079, 800], [1080, 800], [1280, 720], [1366, 768], [1536, 864], [1920, 1080], [2560, 1440]];
test('moldura: navegação embaixo até 1079 px, barra lateral a partir de 1080 px, sem nada vazar em 14 tamanhos de tela', {timeout: 300000}, async () => {
  for (const [w, h] of TELAS) {
    const {ctx, pag, erros} = await abre({w, h});
    for (const aba of ABAS) {
      await vai(pag, aba); const v = await semVazar(pag);
      assert.ok(v.pagina <= 0, `${w}px ${aba}: a página rola para o lado (${v.pagina}px)`);
      assert.ok(v.conteudo <= 1, `${w}px ${aba}: o conteúdo rola para o lado (${v.conteudo}px)`);
      const b = await pag.evaluate(() => { const t = document.querySelector('#app[data-tela=hoje] .hero, #app .hero .in'), c = document.querySelector('#app .col > :first-child'); return t && c ? Math.abs(t.getBoundingClientRect().left - c.getBoundingClientRect().left) : 0; });
      assert.ok(b <= 1, `${w}px ${aba}: o título do topo e os cartões não começam na mesma linha (${b}px de diferença)`);
      assert.deepEqual(v.fora, [], `${w}px ${aba}: elementos fora da tela`);
    }
    const m = await pag.evaluate(() => {
      const r = s => { const el = document.querySelector(s), b = el.getBoundingClientRect(); return {x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), visivel: !!(b.width && b.height) && getComputedStyle(el).visibility !== 'hidden'}; };
      return {nav: r('#tabs'), eng: r('.topo .eng'), lado: r('#tabs a.so-lado'), app: r('#app'), marca: r('.marca'), nuvem: r('#nuvem'), ih: innerHeight,
        links: Array.from(document.querySelectorAll('#tabs a')).filter(a => a.getBoundingClientRect().width).map(a => { const b = a.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height), Math.round(b.bottom)]; })};
    });
    assert.ok(m.marca.visivel && m.nuvem.visivel, `${w}px: marca e estado da nuvem visíveis`);
    for (const [lw, lh, fim] of m.links) { assert.ok(lw >= 44 && lh >= 44, `${w}px: item da navegação com ${lw}×${lh}, mínimo 44`); assert.ok(fim <= m.ih + 1, `${w}px: item da navegação cortado embaixo`); }
    if (w < 1080) {
      assert.equal(m.nav.w, w, `${w}px: navegação ocupa a largura`); assert.ok(m.nav.y > h / 2, `${w}px: navegação fica embaixo`);
      assert.ok(m.eng.visivel && m.eng.w >= 44 && m.eng.h >= 44, `${w}px: botão de Ajustes no cabeçalho, com 44 px`);
      assert.ok(!m.lado.visivel, `${w}px: Ajustes fora da navegação de baixo`); assert.equal(m.links.length, 6, `${w}px: seis itens na navegação de baixo`); assert.equal(m.app.x, 0);
    } else {
      assert.deepEqual([m.nav.x, m.nav.y, m.nav.w, m.nav.h], [0, 0, 264, h], `${w}px: barra lateral inteira à esquerda`);
      assert.ok(!m.eng.visivel, `${w}px: sem botão de Ajustes no cabeçalho`); assert.ok(m.lado.visivel, `${w}px: Ajustes na barra lateral`);
      assert.equal(m.links.length, 7); assert.equal(m.app.x, 264, `${w}px: conteúdo começa depois da barra`);
      assert.ok(m.marca.x < 264 && m.nuvem.x < 264 && m.nuvem.y > h - 80, `${w}px: marca e nuvem dentro da barra`);
    }
    assert.deepEqual(erros, [], `${w}px: erros no console`); await ctx.close();
  }
});

// Colunas de cartões da tela: quantas posições diferentes à esquerda, e se algum cartão foi partido entre colunas.
const colunas = pag => pag.evaluate(() => {
  const c = document.querySelector('#app > .col'), xs = Array.from(c.children).filter(el => el.getBoundingClientRect().width > 0);
  return {n: new Set(xs.map(el => Math.round(el.getBoundingClientRect().left))).size, partidos: xs.filter(el => el.getClientRects().length > 1).length, esq: xs.map(el => Math.round(el.getBoundingClientRect().left))};
});
test('telas largas: duas colunas a partir de 900 px (Treino, a partir de 1360), numa só abaixo disso e no editor de plano', {timeout: 120000}, async () => {
  for (const [w, h, n] of [[820, 1180, 1], [899, 700, 1], [900, 700, 2], [1024, 768, 2], [1280, 720, 2], [1366, 768, 2], [1920, 1080, 2], [2560, 1440, 2]]) {
    const {ctx, pag, erros} = await abre({w, h});
    for (const aba of ['hoje', 'evolucao', 'plano']) {
      await vai(pag, aba); const c = await colunas(pag);
      assert.equal(c.n, n, `${w}px ${aba}: esperava ${n} coluna(s) de cartões`);
      assert.equal(c.partidos, 0, `${w}px ${aba}: um cartão foi partido entre as colunas`);
    }
    if (n === 2) {
      await vai(pag, 'hoje');
      const lado = await pag.evaluate(() => { const x = s => document.querySelector(s).getBoundingClientRect().left; return {semana: x('#app > .col > .card:has(.semana)'), registro: x('#app > .col > .tiles'), cardio: x('#app > .col > .secs')}; });
      assert.ok(lado.registro > lado.semana && lado.cardio === lado.registro, `${w}px hoje: o registro do dia fica na coluna da direita`);
      // Treino, Corpo e Dieta têm as próprias duas colunas (.col.grade); a do Treino só cabe a partir de 1360 px.
      for (const aba of ['treino', 'corpo', 'dieta'].slice(w < 1360 ? 1 : 0)) { await vai(pag, aba); const cg = await colunas(pag); assert.equal(cg.n, 2, `${w}px ${aba}: esperava 2 colunas de cartões`); assert.equal(cg.partidos, 0, `${w}px ${aba}: um cartão foi partido entre as colunas`); }
      await vai(pag, 'plano'); await pag.click('[data-a="ed-abrir"]'); await pag.waitForSelector('#app.editando');
      assert.equal(await pag.evaluate(() => getComputedStyle(document.querySelector('#app > .col')).columnCount), 'auto', `${w}px: o editor de plano fica numa coluna só`);
      const v = await semVazar(pag); assert.ok(v.pagina <= 0 && v.conteudo <= 1, `${w}px editor: algo rola para o lado`);
      await pag.click('[data-a="ed-cancelar"]'); await pag.waitForSelector('#app:not(.editando)');
      assert.equal((await colunas(pag)).n, 2, `${w}px plano: as duas colunas voltam ao sair do editor`);
    }
    assert.deepEqual(erros, [], `${w}px: erros no console`);
    await ctx.close();
  }
});

test('antes de entrar não há barra lateral nem botão de Ajustes', async () => {
  const {ctx, pag} = await abre({w: 1920, h: 1080, semPerfil: true});
  const m = await pag.evaluate(() => ({nav: document.querySelector('#tabs').hidden, eng: document.querySelector('.topo .eng').hidden, pad: getComputedStyle(document.body).paddingLeft, topo: Math.round(document.querySelector('header.topo').getBoundingClientRect().width), comNav: document.body.classList.contains('com-nav')}));
  assert.deepEqual(m, {nav: true, eng: true, pad: '0px', topo: 1920, comNav: false}); await ctx.close();
});

test('navegação: Ajustes abre pelo cabeçalho no celular, pela barra no computador e pelo endereço', async () => {
  let {ctx, pag, erros} = await abre({w: 390, h: 844});
  await pag.click('.topo .eng'); await pag.waitForFunction(() => location.hash === '#ajustes');
  assert.equal(await pag.getAttribute('.topo .eng', 'aria-current'), 'page'); assert.equal(await pag.textContent('#app h1'), 'Ajustes');
  assert.equal(await pag.locator('#tabs a[aria-current=page]:visible').count(), 0, 'nenhuma aba de baixo marcada enquanto se está nos Ajustes');
  await pag.click('#tabs a[href="#hoje"]'); await pag.waitForFunction(() => location.hash === '#hoje'); assert.equal(await pag.getAttribute('.topo .eng', 'aria-current'), null);
  await vai(pag, 'plano'); await pag.click('#app a[href="#ajustes"]'); await pag.waitForFunction(() => location.hash === '#ajustes');
  assert.deepEqual(erros, []); await ctx.close();
  ({ctx, pag, erros} = await abre({w: 1440, h: 900}));
  await pag.click('#tabs a[href="#ajustes"]'); await pag.waitForFunction(() => location.hash === '#ajustes');
  assert.equal(await pag.getAttribute('#tabs a[href="#ajustes"]', 'aria-current'), 'page');
  await pag.waitForTimeout(1300);                               // o cache local grava com um pequeno atraso
  await pag.reload(); await pag.waitForSelector('[data-aj=aparencia]'); assert.equal(await pag.textContent('#app h1'), 'Ajustes', 'o endereço #ajustes abre direto na tela');
  assert.deepEqual(erros, []); await ctx.close();
});

test('cores: cada uma muda o app na hora, fica guardada e volta depois de recarregar', {timeout: 120000}, async () => {
  const {ctx, pag, erros} = await abre({tema: {modo: 'claro', cor: 'azul'}});
  await vai(pag, 'ajustes');
  for (const c of TEMA.CORES) {
    await toca(pag, `[data-tema=cor][data-v=${c.id}]`);
    const p = paleta(Object.assign({}, c, {modo: 'claro'}));
    const v = await pag.evaluate(() => { const s = getComputedStyle(document.documentElement), b = getComputedStyle(document.querySelector('.btn.pri')); return {cor: document.documentElement.dataset.cor, accent: s.getPropertyValue('--accent').trim(), fundo: getComputedStyle(document.body).backgroundColor, botao: b.backgroundColor, texto: b.color, marcado: document.querySelector('[data-tema=cor][aria-checked=true]').dataset.v, guardado: JSON.parse(localStorage.getItem('ps2:tema')).cor, meta: document.querySelector('meta[name=theme-color]').content}; });
    assert.deepEqual(v, {cor: c.id, accent: p.accent, fundo: rgb(p.bg), botao: rgb(p.accent), texto: rgb(p['on-accent']), marcado: c.id, guardado: c.id, meta: p.surface}, 'cor ' + c.id);
  }
  await toca(pag, '[data-tema=cor][data-v=rosa]'); await toca(pag, '[data-tema=modo][data-v=escuro]');
  await pag.reload(); await pag.waitForSelector('#tabs:not([hidden])');
  const e = paleta(Object.assign({}, TEMA.CORES.find(c => c.id === 'rosa'), {modo: 'escuro'}));
  assert.deepEqual(await pag.evaluate(() => [document.documentElement.dataset.cor, document.documentElement.dataset.modo, getComputedStyle(document.body).backgroundColor, getComputedStyle(document.documentElement).colorScheme]), ['rosa', 'escuro', rgb(e.bg), 'dark']);
  await vai(pag, 'ajustes'); await toca(pag, '[data-tema=restaurar]');
  assert.deepEqual(await pag.evaluate(() => [document.documentElement.dataset.cor, JSON.parse(localStorage.getItem('ps2:tema')).modo]), ['verde', 'escuro']);
  assert.deepEqual(erros, []); await ctx.close();
});

test('o tema guardado vale desde a primeira pintura (sem piscar a cor antiga)', async () => {
  const {ctx, pag} = await abre({semPerfil: true});
  await pag.evaluate(() => localStorage.setItem('ps2:tema', JSON.stringify({cor: 'vermelho', modo: 'escuro'})));
  await pag.addInitScript(() => { new MutationObserver(() => { if (document.body && !window.__primeiro) window.__primeiro = [document.documentElement.dataset.cor, document.documentElement.dataset.modo]; }).observe(document, {childList: true, subtree: true}); });
  await pag.reload(); await pag.waitForSelector('main');
  assert.deepEqual(await pag.evaluate(() => window.__primeiro), ['vermelho', 'escuro'], 'o <html> já tem o tema quando o <body> aparece'); await ctx.close();
});

test('tema automático acompanha o aparelho, inclusive com o app aberto', async () => {
  const {ctx, pag} = await abre({escuro: true, tema: {modo: 'auto', cor: 'verde'}});
  assert.equal(await pag.evaluate(() => document.documentElement.dataset.modo), 'escuro');
  await pag.emulateMedia({colorScheme: 'light'}); await pag.waitForFunction(() => document.documentElement.dataset.modo === 'claro');
  await vai(pag, 'ajustes'); await toca(pag, '[data-tema=modo][data-v=escuro]'); await pag.emulateMedia({colorScheme: 'light'}); await assenta(pag);
  assert.equal(await pag.evaluate(() => document.documentElement.dataset.modo), 'escuro', 'escolha fixa não segue o aparelho'); await ctx.close();
});

test('preto total só aparece no escuro e deixa o fundo preto', async () => {
  const {ctx, pag} = await abre({tema: {modo: 'claro'}});
  await vai(pag, 'ajustes'); assert.equal(await pag.locator('[data-tema=preto]').isVisible(), false);
  await toca(pag, '[data-tema=modo][data-v=escuro]'); assert.equal(await pag.locator('[data-tema=preto]').isVisible(), true);
  await toca(pag, '[data-tema=preto]');
  assert.deepEqual(await pag.evaluate(() => [getComputedStyle(document.body).backgroundColor, document.querySelector('[data-tema=preto]').getAttribute('aria-checked')]), ['rgb(0, 0, 0)', 'true']);
  await toca(pag, '[data-tema=preto]'); assert.notEqual(await pag.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(0, 0, 0)'); await ctx.close();
});

test('cor livre: o seletor aplica qualquer cor e o botão principal continua legível', async () => {
  const {ctx, pag, erros} = await abre({tema: {modo: 'claro'}});
  await vai(pag, 'ajustes');
  for (const cor of ['#7c3aed', '#fff59d', '#000000', '#00c2a8']) {
    await pag.evaluate(c => { const el = document.querySelector('input[data-tema=custom]'); el.value = c; el.dispatchEvent(new Event('input', {bubbles: true})); }, cor); await assenta(pag);
    const p = paleta(Object.assign({}, daCustom(cor), {modo: 'claro'}));
    const v = await pag.evaluate(() => { const b = getComputedStyle(document.querySelector('.btn.pri')); return [document.documentElement.dataset.cor, b.backgroundColor, b.color, document.querySelector('.aj-livre').classList.contains('on'), document.querySelectorAll('[data-tema=cor][aria-checked=true]').length]; });
    assert.deepEqual(v, ['custom', rgb(p.accent), rgb(p['on-accent']), true, 0], 'cor livre ' + cor);
  }
  await toca(pag, '[data-tema=cor][data-v=azul]');
  assert.equal(await pag.evaluate(() => document.documentElement.style.getPropertyValue('--accent')), '', 'voltar a uma cor pronta limpa as variáveis da cor livre');
  assert.deepEqual(erros, []); await ctx.close();
});

test('tamanho: Grande e Maior ampliam o conteúdo sem vazar em nenhuma tela', {timeout: 180000}, async () => {
  for (const [w, h] of [[320, 568], [390, 844], [1280, 720]]) {
    const {ctx, pag} = await abre({w, h});
    for (const [t, z] of [['grande', 1.1], ['maior', 1.2]]) {
      await vai(pag, 'ajustes'); await toca(pag, `[data-tema=tamanho][data-v=${t}]`);
      for (const aba of ABAS) { await vai(pag, aba); const v = await semVazar(pag); assert.equal(v.zoom, z); assert.ok(v.pagina <= 0 && v.conteudo <= 1, `${w}px ${t} ${aba}: vazou ${v.pagina}/${v.conteudo}px`); assert.deepEqual(v.fora, [], `${w}px ${t} ${aba}: elementos fora da tela`); }
    }
    await ctx.close();
  }
});

test('teclado: setas trocam a opção, Tab passa uma vez por grupo e o foco aparece', async () => {
  const {ctx, pag} = await abre({w: 1280, h: 800, tema: {modo: 'claro'}});
  await vai(pag, 'ajustes'); await pag.focus('[data-tema=modo][aria-checked=true]');
  await pag.keyboard.press('ArrowRight'); await assenta(pag);
  assert.deepEqual(await pag.evaluate(() => [document.activeElement.dataset.v, document.activeElement.getAttribute('aria-checked'), document.documentElement.dataset.modo]), ['escuro', 'true', 'escuro']);
  await pag.keyboard.press('ArrowLeft'); await assenta(pag); assert.equal(await pag.evaluate(() => document.documentElement.dataset.modo), 'claro');
  assert.equal(await pag.evaluate(() => Array.from(document.querySelectorAll('.aj-modos')).map(x => x.querySelectorAll('[tabindex="0"]').length).join()), '1,1', 'um só ponto de Tab por grupo');
  await pag.keyboard.press('Tab'); assert.equal(await pag.evaluate(() => document.activeElement.dataset.tema), 'cor');
  assert.deepEqual(await pag.evaluate(() => { const s = getComputedStyle(document.activeElement); return [s.outlineStyle, parseFloat(s.outlineWidth) >= 2]; }), ['solid', true], 'foco visível');
  await pag.focus('[data-tema=movimento]'); await pag.keyboard.press('Space'); await assenta(pag);
  assert.deepEqual(await pag.evaluate(() => [document.documentElement.dataset.movimento, document.querySelector('[data-tema=movimento]').getAttribute('aria-checked')]), ['reduzido', 'true']); await ctx.close();
});

test('menos movimento: respeita o aparelho e avisa nos Ajustes', async () => {
  const {ctx, pag} = await abre({calmo: true});
  await vai(pag, 'ajustes');
  assert.deepEqual(await pag.evaluate(() => { const b = document.querySelector('[data-tema=movimento]'); return [b.disabled, b.getAttribute('aria-checked'), window.TEMA.ler().calmo]; }), [true, 'true', true]); await ctx.close();
});

test('toque: controles dos Ajustes têm área de pelo menos 44 px', async () => {
  const {ctx, pag} = await abre({w: 360, h: 740, tema: {modo: 'escuro'}});
  await vai(pag, 'ajustes');
  const pequenos = await pag.evaluate(() => Array.from(document.querySelectorAll('#app button, #app a.btn, #app input, #app select, #app label.aj-cor')).filter(el => el.getBoundingClientRect().width && el.type !== 'color').map(el => { const r = el.getBoundingClientRect(); let h = r.height, w = r.width; if (el.classList.contains('interruptor')) { const a = getComputedStyle(el, '::after'); h += -2 * parseFloat(a.top); w += -2 * parseFloat(a.left); } return [el.className || el.id || el.tagName, Math.round(w), Math.round(h)]; }).filter(x => x[1] < 44 || x[2] < 38));
  assert.deepEqual(pequenos, []);
  // O interruptor responde também um pouco acima do desenho (a área de toque é maior que ele).
  await pag.locator('[data-tema=preto]').evaluate(el => el.scrollIntoView({block: 'center'}));
  const b = await pag.locator('[data-tema=preto]').boundingBox(); await pag.mouse.click(b.x + b.width / 2, b.y - 6); await assenta(pag);
  assert.equal(await pag.getAttribute('[data-tema=preto]', 'aria-checked'), 'true'); await ctx.close();
});

test('o que saiu do Plano funciona nos Ajustes: perfil, som e dados', async () => {
  const {ctx, pag, erros} = await abre();
  await vai(pag, 'plano'); assert.equal(await pag.locator('#app [data-form=perfil], #app [data-a=backup]').count(), 0);
  await vai(pag, 'ajustes'); await pag.fill('#p-altura', '181'); await pag.click('[data-form=perfil] button[type=submit]');
  await pag.waitForFunction(() => /Perfil salvo/.test(document.querySelector('#toast').textContent)); assert.equal(await pag.inputValue('#p-altura'), '181');
  assert.equal(await pag.getAttribute('[data-a=t-som]', 'aria-checked'), 'true'); await pag.click('[data-a=t-som]');
  assert.equal(await pag.getAttribute('[data-a=t-som]', 'aria-checked'), 'false'); assert.equal(await pag.evaluate(() => JSON.parse(localStorage.getItem('ps2:prefs')).som), false);
  assert.equal(await pag.locator('#app [data-a=backup]').count(), 1); assert.equal(await pag.locator('#app [data-pwa=buscar]').count(), 1);
  assert.deepEqual(erros, []); await ctx.close();
});

// Contraste medido na tela: cada texto contra o fundo que está de fato atrás dele.
const auditoria = () => {
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }, lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const cor = s => { const k = /^color\(srgb ([^)]+)\)/.exec(s); if (k) { const p = k[1].split(/[\s/]+/).filter(Boolean).map(Number); return [p[0] * 255, p[1] * 255, p[2] * 255, p.length > 3 ? p[3] : 1]; } const m = /rgba?\(([^)]+)\)/.exec(s); if (!m) return null; const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const fundo = el => { const pilha = []; for (let e = el; e; e = e.parentElement) { const c = cor(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { pilha.push(c); if (c[3] >= 1) break; } } let b = [255, 255, 255]; for (const c of pilha.reverse()) b = [0, 1, 2].map(i => c[i] * c[3] + b[i] * (1 - c[3])); return b; };
  const ruins = new Map();
  for (const el of document.querySelectorAll('body *')) {
    if (!el.getClientRects().length || el.closest('svg,.anilha,.aj-mini,[hidden]')) continue;
    const temTexto = Array.from(el.childNodes).some(n => n.nodeType === 3 && n.textContent.trim()) || (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && !/^(color|range|checkbox)$/.test(el.type));
    if (!temTexto) continue; const s = getComputedStyle(el); if (s.visibility === 'hidden' || +s.opacity < 1 || el.disabled) continue;
    const f = cor(s.color), b = fundo(el), t = [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3])), c = (Math.max(lum(t), lum(b)) + 0.05) / (Math.min(lum(t), lum(b)) + 0.05);
    const px = parseFloat(s.fontSize), grande = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
    if (c < (grande ? 3 : 4.5)) ruins.set((el.className || el.tagName) + ' ' + s.color + ' sobre rgb(' + b.map(Math.round) + ')', c.toFixed(2));
  }
  return Array.from(ruins).map(x => x.join(' = '));
};

test('topo com o símbolo: cabe em celular estreito, também para quem atende, que tem o botão Alunos', async () => {
  for (const w of [320, 360, 390]) {
    const {pag, ctx} = await abre({w});
    for (const atende of [false, true]) for (const txt of ['Salvo', 'Sem internet', 'Enviando 12']) {
      const m = await pag.evaluate(([a, t]) => { document.body.classList.toggle('atende', a); document.querySelector('#nuvem').textContent = t; const r = s => document.querySelector(s).getBoundingClientRect(); return {simb: r('.simb'), marca: r('.marca').right, nuvem: r('#nuvem').left, eng: r('.topo .eng').right}; }, [atende, txt]);
      assert.ok(m.simb.width >= 20 && m.marca <= m.nuvem && m.eng <= w, `${w}px, ${txt}${atende ? ', quem atende' : ''}: ${JSON.stringify(m)}`);
    }
    await ctx.close();
  }
});

test('contraste na tela: todas as telas, em todas as cores, no claro, no escuro e no preto total', {timeout: 600000}, async () => {
  const {ctx, pag} = await abre(), falhas = [];
  // um pouco de conteúdo, para as telas mostrarem estados com cor (série feita)
  await vai(pag, 'treino'); const campos = pag.locator('.set input');
  if (await campos.count() >= 2) { await campos.nth(0).fill('40'); await campos.nth(1).fill('8'); await pag.locator('.set .check').first().click(); }
  await pag.evaluate(() => window.TEMA.definir({movimento: 'reduzido'}, true));
  const temas = TEMA.CORES.map(x => ({cor: x.id})).concat([{cor: 'custom', custom: '#12A594'}, {cor: 'custom', custom: '#FFE600'}]);
  for (const c of temas) for (const [modo, preto] of [['claro', false], ['escuro', false], ['escuro', true]]) {
    await pag.evaluate(o => window.TEMA.definir(o, true), Object.assign({}, c, {modo, preto}));
    for (const aba of ABAS) { await vai(pag, aba); for (const f of await pag.evaluate(auditoria)) falhas.push(`${c.custom || c.cor} ${modo}${preto ? ' preto' : ''} ${aba}: ${f}`); }
  }
  assert.deepEqual(falhas, []); await ctx.close();
});
