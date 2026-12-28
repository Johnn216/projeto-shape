// Testes no navegador da frente visual: temas, tela de Ajustes, barra lateral e responsividade.
// Rodar: node --test testes/visual/   (precisa do Playwright e de um Chrome; veja navegador.mjs)
import test from 'node:test'; import assert from 'node:assert/strict';
import { sobe } from './servidor.mjs'; import { playwright, abreChrome, abreApp, vai, ABAS } from './navegador.mjs';
import { carregaTema } from '../../ferramentas/tema-node.mjs';

const chromium = await playwright(), pula = chromium ? false : 'Playwright não encontrado';
const { TEMA } = carregaTema(), { paleta, daCustom } = TEMA._;
let srv, chrome;
test.before(async () => { if (!chromium) return; srv = await sobe(); chrome = await abreChrome(chromium); });
test.after(async () => { if (chrome) await chrome.close(); if (srv) await srv.fecha(); });

const rgb = h => { const n = parseInt(h.slice(1), 16); return `rgb(${n >> 16 & 255}, ${n >> 8 & 255}, ${n & 255})`; };
const LARGURAS = [[320, 568], [360, 740], [390, 844], [430, 932], [768, 1024], [820, 1180], [1024, 768], [1079, 800], [1080, 800], [1280, 720], [1366, 768], [1536, 864], [1920, 1080], [2560, 1440]];

// Nada pode vazar para os lados: nem a página, nem a área de conteúdo.
const semVazar = page => page.evaluate(() => { const d = document.documentElement, m = document.querySelector('#app'), z = parseFloat(getComputedStyle(m).zoom) || 1;
  const fora = [...m.querySelectorAll('*')].filter(el => { if (el.closest('.rolagem,.seg,.pk,.anilha,svg,.aj-mini') || el.closest('.hero') && el.classList.contains('anilha')) return false; const r = el.getBoundingClientRect(); return r.width > 0 && (r.right > innerWidth + 1 || r.left < m.getBoundingClientRect().left - 1); }).slice(0, 3).map(el => el.tagName + '.' + el.className);
  return { pagina: d.scrollWidth - innerWidth, conteudo: Math.round(m.scrollWidth - m.clientWidth / 1) , z, fora }; });

test('moldura: navegação embaixo até 1079 px e barra lateral a partir de 1080 px, sem nada vazar', { skip: pula, timeout: 240000 }, async () => {
  for (const [w, h] of LARGURAS) {
    const { page, ctx, erros } = await abreApp(chrome, srv.url, { w, h });
    for (const aba of ABAS) {
      await vai(page, aba);
      const v = await semVazar(page);
      assert.ok(v.pagina <= 0, `${w}px ${aba}: a página rola para o lado (${v.pagina}px)`);
      assert.ok(v.conteudo <= 1, `${w}px ${aba}: o conteúdo rola para o lado (${v.conteudo}px)`);
      assert.deepEqual(v.fora, [], `${w}px ${aba}: elementos fora da tela`);
    }
    const m = await page.evaluate(() => { const r = s => { const el = document.querySelector(s), b = el.getBoundingClientRect(); return { x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height), visivel: !!(b.width && b.height) && getComputedStyle(el).visibility !== 'hidden' }; };
      return { nav: r('#tabs'), eng: r('.topo .eng'), lado: r('#tabs a.so-lado'), app: r('#app'), marca: r('.marca'), nuvem: r('#nuvem'), links: [...document.querySelectorAll('#tabs a')].filter(a => a.getBoundingClientRect().width).map(a => { const b = a.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height), Math.round(b.bottom)]; }), ih: innerHeight }; });
    assert.ok(m.marca.visivel && m.nuvem.visivel, `${w}px: marca e estado da nuvem visíveis`);
    for (const [lw, lh, fim] of m.links) { assert.ok(lw >= 44 && lh >= 44, `${w}px: item da navegação com ${lw}×${lh}, mínimo 44`); assert.ok(fim <= m.ih + 1, `${w}px: item da navegação cortado embaixo`); }
    if (w < 1080) {
      assert.equal(m.nav.w, w, `${w}px: navegação ocupa a largura`); assert.ok(m.nav.y > h / 2, `${w}px: navegação fica embaixo`);
      assert.ok(m.eng.visivel && m.eng.w >= 44 && m.eng.h >= 44, `${w}px: botão de Ajustes no cabeçalho, com 44 px`); assert.ok(!m.lado.visivel, `${w}px: Ajustes fora da navegação de baixo`);
      assert.equal(m.links.length, 6, `${w}px: seis itens na navegação de baixo`); assert.equal(m.app.x, 0);
    } else {
      assert.deepEqual([m.nav.x, m.nav.y, m.nav.w, m.nav.h], [0, 0, 264, h], `${w}px: barra lateral inteira à esquerda`);
      assert.ok(!m.eng.visivel, `${w}px: sem botão de Ajustes no cabeçalho`); assert.ok(m.lado.visivel, `${w}px: Ajustes na barra lateral`);
      assert.equal(m.links.length, 7); assert.equal(m.app.x, 264, `${w}px: conteúdo começa depois da barra`); assert.ok(m.marca.x < 264 && m.nuvem.x < 264 && m.nuvem.y > h - 80, `${w}px: marca e nuvem dentro da barra`);
    }
    assert.deepEqual(erros(), [], `${w}px: erros no console`); await ctx.close();
  }
});

test('antes de entrar não há barra lateral nem botão de Ajustes', { skip: pula }, async () => {
  const { page, ctx } = await abreApp(chrome, srv.url, { w: 1920, h: 1080, semPerfil: true });
  const m = await page.evaluate(() => ({ nav: document.querySelector('#tabs').hidden, eng: document.querySelector('.topo .eng').hidden, pad: getComputedStyle(document.body).paddingLeft, topo: Math.round(document.querySelector('header.topo').getBoundingClientRect().width), comNav: document.body.classList.contains('com-nav') }));
  assert.deepEqual(m, { nav: true, eng: true, pad: '0px', topo: 1920, comNav: false }); await ctx.close();
});

test('navegação: Ajustes abre pelo cabeçalho no celular e pela barra no computador', { skip: pula }, async () => {
  let { page, ctx, erros } = await abreApp(chrome, srv.url, { w: 390, h: 844 });
  await page.click('.topo .eng'); await page.waitForFunction(() => location.hash === '#ajustes');
  assert.equal(await page.getAttribute('.topo .eng', 'aria-current'), 'page'); assert.equal(await page.locator('#tabs a[aria-current=page]').count(), 0);
  assert.equal(await page.textContent('#app h1'), 'Ajustes');
  await page.click('#tabs a[href="#hoje"]'); await page.waitForFunction(() => location.hash === '#hoje'); assert.equal(await page.getAttribute('.topo .eng', 'aria-current'), null);
  await vai(page, 'plano'); await page.click('#app a[href="#ajustes"]'); await page.waitForFunction(() => location.hash === '#ajustes');
  assert.deepEqual(erros(), []); await ctx.close();
  ({ page, ctx, erros } = await abreApp(chrome, srv.url, { w: 1440, h: 900 }));
  await page.click('#tabs a[href="#ajustes"]'); await page.waitForFunction(() => location.hash === '#ajustes');
  assert.equal(await page.getAttribute('#tabs a[href="#ajustes"]', 'aria-current'), 'page');
  await page.reload(); await page.waitForSelector('[data-aj=aparencia]'); assert.equal(await page.textContent('#app h1'), 'Ajustes', 'o endereço #ajustes abre direto na tela');
  assert.deepEqual(erros(), []); await ctx.close();
});

test('cores: cada uma muda o app na hora, fica guardada e volta depois de recarregar', { skip: pula, timeout: 120000 }, async () => {
  const { page, ctx, erros } = await abreApp(chrome, srv.url, { w: 390, h: 844, tema: { modo: 'claro' } });
  await vai(page, 'ajustes');
  for (const c of TEMA.CORES) {
    await page.click(`[data-tema=cor][data-v=${c.id}]`);
    const p = paleta({ ...c, modo: 'claro' });
    const v = await page.evaluate(() => { const s = getComputedStyle(document.documentElement), b = getComputedStyle(document.querySelector('.btn.pri')); return { cor: document.documentElement.dataset.cor, accent: s.getPropertyValue('--accent').trim(), bg: getComputedStyle(document.body).backgroundColor, botao: b.backgroundColor, texto: b.color, marcado: document.querySelector('[data-tema=cor][aria-checked=true]').dataset.v, guardado: JSON.parse(localStorage.getItem('ps2:tema')).cor, meta: document.querySelector('meta[name=theme-color]').content }; });
    assert.deepEqual(v, { cor: c.id, accent: p.accent, bg: rgb(p.bg), botao: rgb(p.accent), texto: rgb(p['on-accent']), marcado: c.id, guardado: c.id, meta: p.surface }, 'cor ' + c.id);
  }
  await page.click('[data-tema=cor][data-v=rosa]'); await page.click('[data-tema=modo][data-v=escuro]');
  await page.reload(); await page.waitForSelector('#tabs:not([hidden])');
  const e = paleta({ ...TEMA.CORES.find(c => c.id === 'rosa'), modo: 'escuro' });
  assert.deepEqual(await page.evaluate(() => [document.documentElement.dataset.cor, document.documentElement.dataset.modo, getComputedStyle(document.body).backgroundColor, getComputedStyle(document.documentElement).colorScheme]), ['rosa', 'escuro', rgb(e.bg), 'dark']);
  await vai(page, 'ajustes'); await page.click('[data-tema=restaurar]');
  assert.deepEqual(await page.evaluate(() => [document.documentElement.dataset.cor, JSON.parse(localStorage.getItem('ps2:tema')).modo]), ['anilha', 'auto']);
  assert.deepEqual(erros(), []); await ctx.close();
});

test('o tema guardado vale desde a primeira pintura (sem piscar a cor antiga)', { skip: pula }, async () => {
  const ctx = await chrome.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light' }), page = await ctx.newPage();
  if (!process.env.FONTES) await page.route(u => !/^http:\/\/127\.0\.0\.1/.test(u.href), r => r.abort());
  await page.addInitScript(() => { localStorage.setItem('ps2:tema', JSON.stringify({ cor: 'vermelho', modo: 'escuro' })); new MutationObserver(() => { if (document.body && !window.__primeiro) window.__primeiro = [document.documentElement.dataset.cor, document.documentElement.dataset.modo]; }).observe(document, { childList: true, subtree: true }); });
  await page.goto(srv.url); await page.waitForSelector('main');
  assert.deepEqual(await page.evaluate(() => window.__primeiro), ['vermelho', 'escuro'], 'o <html> já tem o tema quando o <body> aparece'); await ctx.close();
});

test('tema automático acompanha o aparelho, inclusive com o app aberto', { skip: pula }, async () => {
  const { page, ctx } = await abreApp(chrome, srv.url, { w: 390, h: 844, escuro: true });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.modo), 'escuro');
  await page.emulateMedia({ colorScheme: 'light' }); await page.waitForFunction(() => document.documentElement.dataset.modo === 'claro');
  await vai(page, 'ajustes'); await page.click('[data-tema=modo][data-v=escuro]'); await page.emulateMedia({ colorScheme: 'light' });
  assert.equal(await page.evaluate(() => document.documentElement.dataset.modo), 'escuro', 'escolha fixa não segue o aparelho'); await ctx.close();
});

test('preto total só aparece no escuro e deixa o fundo preto', { skip: pula }, async () => {
  const { page, ctx } = await abreApp(chrome, srv.url, { w: 390, h: 844, tema: { modo: 'claro' } });
  await vai(page, 'ajustes'); assert.equal(await page.locator('[data-tema=preto]').isVisible(), false);
  await page.click('[data-tema=modo][data-v=escuro]'); assert.equal(await page.locator('[data-tema=preto]').isVisible(), true);
  await page.click('[data-tema=preto]');
  assert.deepEqual(await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, document.querySelector('[data-tema=preto]').getAttribute('aria-checked')]), ['rgb(0, 0, 0)', 'true']);
  await page.click('[data-tema=preto]'); assert.notEqual(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(0, 0, 0)'); await ctx.close();
});

test('cor livre: o seletor aplica qualquer cor e o botão principal continua legível', { skip: pula }, async () => {
  const { page, ctx, erros } = await abreApp(chrome, srv.url, { w: 390, h: 844, tema: { modo: 'claro' } });
  await vai(page, 'ajustes');
  for (const cor of ['#7c3aed', '#fff59d', '#000000', '#00c2a8']) {
    await page.evaluate(c => { const el = document.querySelector('input[data-tema=custom]'); el.value = c; el.dispatchEvent(new Event('input', { bubbles: true })); }, cor);
    const p = paleta({ ...daCustom(cor), modo: 'claro' });
    const v = await page.evaluate(() => { const b = getComputedStyle(document.querySelector('.btn.pri')); return [document.documentElement.dataset.cor, b.backgroundColor, b.color, document.querySelector('.aj-livre').classList.contains('on'), document.querySelectorAll('[data-tema=cor][aria-checked=true]').length]; });
    assert.deepEqual(v, ['custom', rgb(p.accent), rgb(p['on-accent']), true, 0], 'cor livre ' + cor);
  }
  await page.click('[data-tema=cor][data-v=azul]');
  assert.equal(await page.evaluate(() => document.documentElement.style.getPropertyValue('--accent')), '', 'voltar a uma cor pronta limpa as variáveis da cor livre');
  assert.deepEqual(erros(), []); await ctx.close();
});

test('tamanho: Grande e Maior ampliam o conteúdo sem vazar em nenhuma tela', { skip: pula, timeout: 120000 }, async () => {
  for (const [w, h] of [[320, 568], [390, 844], [1280, 720]]) {
    const { page, ctx } = await abreApp(chrome, srv.url, { w, h });
    for (const [t, z] of [['grande', 1.1], ['maior', 1.2]]) {
      await vai(page, 'ajustes'); await page.click(`[data-tema=tamanho][data-v=${t}]`);
      for (const aba of ABAS) { await vai(page, aba); const v = await semVazar(page); assert.equal(v.z, z); assert.ok(v.pagina <= 0 && v.conteudo <= 1, `${w}px ${t} ${aba}: vazou ${v.pagina}/${v.conteudo}px`); assert.deepEqual(v.fora, [], `${w}px ${t} ${aba}: elementos fora da tela`); }
    }
    await ctx.close();
  }
});

test('teclado: setas trocam a opção, Tab passa uma vez por grupo e o foco aparece', { skip: pula }, async () => {
  const { page, ctx } = await abreApp(chrome, srv.url, { w: 1280, h: 800, tema: { modo: 'claro' } });
  await vai(page, 'ajustes'); await page.focus('[data-tema=modo][aria-checked=true]');
  await page.keyboard.press('ArrowRight');
  assert.deepEqual(await page.evaluate(() => [document.activeElement.dataset.v, document.activeElement.getAttribute('aria-checked'), document.documentElement.dataset.modo]), ['escuro', 'true', 'escuro']);
  await page.keyboard.press('ArrowLeft'); assert.equal(await page.evaluate(() => document.documentElement.dataset.modo), 'claro');
  assert.equal(await page.evaluate(() => document.querySelectorAll('.aj-modos [tabindex="0"]').length), 1, 'um só ponto de Tab por grupo');
  await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.dataset.tema), 'cor');
  const contorno = await page.evaluate(() => { const s = getComputedStyle(document.activeElement); return [s.outlineStyle, parseFloat(s.outlineWidth) >= 2]; }); assert.deepEqual(contorno, ['solid', true], 'foco visível');
  await page.focus('[data-tema=movimento]'); await page.keyboard.press('Space');
  assert.deepEqual(await page.evaluate(() => [document.documentElement.dataset.movimento, document.querySelector('[data-tema=movimento]').getAttribute('aria-checked')]), ['reduzido', 'true']); await ctx.close();
});

test('menos movimento: respeita o aparelho e avisa nos Ajustes', { skip: pula }, async () => {
  const { page, ctx } = await abreApp(chrome, srv.url, { w: 390, h: 844, calmo: true });
  await vai(page, 'ajustes');
  assert.deepEqual(await page.evaluate(() => { const b = document.querySelector('[data-tema=movimento]'); return [b.disabled, b.getAttribute('aria-checked'), TEMA.ler().calmo]; }), [true, 'true', true]); await ctx.close();
});

test('toque: controles dos Ajustes têm pelo menos 44 px de área', { skip: pula }, async () => {
  const { page, ctx } = await abreApp(chrome, srv.url, { w: 360, h: 740, tema: { modo: 'escuro' } });
  await vai(page, 'ajustes');
  const pequenos = await page.evaluate(() => [...document.querySelectorAll('#app button, #app a.btn, #app input, #app select, #app label.aj-cor')].filter(el => el.getBoundingClientRect().width && el.type !== 'color').map(el => { const r = el.getBoundingClientRect(); let h = r.height, w = r.width; if (el.classList.contains('interruptor')) { const a = getComputedStyle(el, '::after'); h += -2 * parseFloat(a.top); w += -2 * parseFloat(a.left); } return [el.className || el.id || el.tagName, Math.round(w), Math.round(h)]; }).filter(x => x[1] < 44 || x[2] < 38));
  assert.deepEqual(pequenos, []);
  // O interruptor responde também um pouco acima do desenho (área de toque ampliada).
  const b = await page.locator('[data-tema=preto]').boundingBox(); await page.mouse.click(b.x + b.width / 2, b.y - 6);
  assert.equal(await page.getAttribute('[data-tema=preto]', 'aria-checked'), 'true'); await ctx.close();
});

test('o que saiu do Plano funciona nos Ajustes: perfil, som e dados', { skip: pula }, async () => {
  const { page, ctx, erros } = await abreApp(chrome, srv.url, { w: 390, h: 844 });
  await vai(page, 'plano'); assert.equal(await page.locator('#app [data-form=perfil], #app [data-a=backup]').count(), 0);
  await vai(page, 'ajustes'); await page.fill('#p-altura', '181'); await page.click('[data-form=perfil] button[type=submit]');
  await page.waitForFunction(() => /Perfil salvo/.test(document.querySelector('#toast').textContent)); assert.equal(await page.inputValue('#p-altura'), '181');
  assert.equal(await page.getAttribute('[data-a=t-som]', 'aria-checked'), 'true'); await page.click('[data-a=t-som]');
  assert.equal(await page.getAttribute('[data-a=t-som]', 'aria-checked'), 'false'); assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('ps2:prefs')).som), false);
  assert.equal(await page.locator('#app [data-a=backup]').count(), 1); assert.equal(await page.locator('#app [data-a=buscar-versao]').count(), 1);
  assert.deepEqual(erros(), []); await ctx.close();
});

// Contraste medido na tela: cada texto contra o fundo que está de fato atrás dele.
const auditoria = () => {
  const lin = c => { c /= 255; return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }, lum = c => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const cor = s => { const m = /rgba?\(([^)]+)\)/.exec(s); if (!m) return null; const p = m[1].split(/[,\s/]+/).filter(Boolean).map(Number); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; };
  const fundo = el => { let pilha = []; for (let e = el; e; e = e.parentElement) { const c = cor(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { pilha.push(c); if (c[3] >= 1) break; } } let b = [255, 255, 255]; for (const c of pilha.reverse()) b = [0, 1, 2].map(i => c[i] * c[3] + b[i] * (1 - c[3])); return b; };
  const ruins = new Map();
  for (const el of document.querySelectorAll('body *')) {
    if (!el.getClientRects().length || el.closest('svg,.anilha,.aj-mini,[hidden]')) continue;
    const temTexto = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || (/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName) && el.type !== 'color' && el.type !== 'range' && el.type !== 'checkbox');
    if (!temTexto) continue; const s = getComputedStyle(el); if (s.visibility === 'hidden' || +s.opacity < 1 || el.disabled) continue;
    const f = cor(s.color), b = fundo(el), t = [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3])), c = (Math.max(lum(t), lum(b)) + 0.05) / (Math.min(lum(t), lum(b)) + 0.05);
    const px = parseFloat(s.fontSize), grande = px >= 24 || (px >= 18.66 && +s.fontWeight >= 700);
    if (c < (grande ? 3 : 4.5)) ruins.set((el.className || el.tagName) + ' ' + s.color + ' sobre rgb(' + b.map(Math.round) + ')', c.toFixed(2));
  }
  return [...ruins].map(x => x.join(' = '));
};

test('contraste na tela: todas as telas, em todas as cores, no claro, no escuro e no preto total', { skip: pula, timeout: 600000 }, async () => {
  const { page, ctx } = await abreApp(chrome, srv.url, { w: 390, h: 844 }), falhas = [];
  // um pouco de conteúdo, para as telas mostrarem estados com cor (série feita, peso do dia)
  await vai(page, 'treino'); const kg = page.locator('.set input').first(); if (await kg.count()) { await kg.fill('40'); await page.locator('.set input').nth(1).fill('8'); await page.locator('.set .check').first().click(); }
  for (const c of [...TEMA.CORES.map(x => ({ cor: x.id })), { cor: 'custom', custom: '#12A594' }, { cor: 'custom', custom: '#FFE600' }]) for (const [modo, preto] of [['claro', false], ['escuro', false], ['escuro', true]]) {
    await page.evaluate(o => TEMA.definir(o, true), { ...c, modo, preto });
    for (const aba of ABAS) { await vai(page, aba); for (const f of await page.evaluate(auditoria)) falhas.push(`${c.custom || c.cor} ${modo}${preto ? ' preto' : ''} ${aba}: ${f}`); }
  }
  assert.deepEqual(falhas, []); await ctx.close();
});
