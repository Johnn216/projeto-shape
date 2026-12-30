// Tamanhos de tela dos aparelhos (em px de CSS) e a medição de cada tela, para tamanhos.test.js.
// `seg` são as áreas que o aparelho reserva (câmera, cantos redondos, barra de gestos): o Chromium finge as de um iPhone.
'use strict';
const EM_PE = {top: 0, left: 0, right: 0, bottom: 34}, DEITADO = {top: 0, left: 62, right: 62, bottom: 21};
const T = (nome, w, h, essencial, seg) => ({nome, w, h, essencial: !!essencial, seg: seg || null});
const TAMANHOS = [
  // celular em pé
  T('iPhone SE de 2016', 320, 568, 1), T('Galaxy Z Fold fechado', 344, 882), T('Galaxy S24 e Redmi', 360, 640, 1), T('Galaxy S25', 360, 780), T('iPhone SE', 375, 667), T('iPhone mini', 375, 812, 0, EM_PE),
  T('Galaxy S25 Ultra', 384, 824), T('iPhone 14', 390, 844, 1, EM_PE), T('Xiaomi 14', 393, 873), T('iPhone 17', 402, 874, 0, EM_PE), T('Pixel e Galaxy A', 412, 915, 1), T('iPhone 17 Pro Max', 440, 956, 0, EM_PE),
  // celular deitado
  T('iPhone SE de 2016 deitado', 568, 320, 1), T('Redmi deitado', 640, 360), T('iPhone SE deitado', 667, 375), T('Galaxy S25 deitado', 780, 360, 1), T('iPhone 14 deitado', 844, 390, 1, DEITADO), T('Pixel deitado', 915, 412), T('iPhone 17 Pro Max deitado', 956, 440, 0, DEITADO),
  // dobrável aberto, tela dividida e tablet
  T('iPad com a tela dividida', 507, 1024), T('tablet de 7 polegadas', 600, 960, 1), T('iPad dividido ao meio', 678, 1024), T('Galaxy Z Fold aberto', 690, 829), T('iPad mini', 744, 1133), T('iPad', 768, 1024, 1), T('Galaxy Tab e Redmi Pad', 800, 1280, 1), T('iPad Air', 820, 1180), T('iPad Pro 11', 834, 1194), T('iPad Pro 13', 1024, 1366, 1),
  T('tablet de 7 polegadas deitado', 960, 600, 1), T('iPad deitado', 1024, 768, 1), T('iPad mini deitado', 1133, 744), T('iPad Air deitado', 1180, 820, 1), T('Galaxy Tab deitado', 1280, 800), T('iPad Pro 13 deitado', 1366, 1024),
  // computador
  T('janela baixa', 1093, 500), T('notebook', 1366, 650, 1), T('Full HD com zoom de 125%', 1536, 730), T('Full HD', 1920, 1080, 1), T('Quad HD', 2560, 1440), T('ultralargo', 3440, 1440)
];

// Roda dentro da página. Devolve os defeitos da tela que está aberta, em frases curtas.
function mede() {
  // Muitos botões numa linha só (sete dias, notas de 1 a 10, um por exercício, um por semana no gráfico): ficam mais estreitos, nunca mais baixos.
  const FILA = '.ani,.dia,.in-dias button,.sm-dias button,.seg button,.nota10 button,.ht-dia,.ev-cols button,.sr-rg button,.rd-sem button,[data-d]';
  const out = new Set(), ih = innerHeight, d = document.documentElement, app = document.querySelector('#app');
  const dlg = [...document.querySelectorAll('dialog[open]')].pop() || document.querySelector('#guiado:not([hidden])'), raiz = dlg || document.body;
  const nome = el => (el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + [...el.classList].slice(0, 2).map(c => '.' + c).join('') + ' "' + (el.getAttribute('aria-label') || el.innerText || el.value || '').trim().replace(/\s+/g, ' ').slice(0, 26) + '"');
  const px = n => Math.round(n), cs = (el, p) => getComputedStyle(el, p), seg = n => parseFloat(cs(d).getPropertyValue('--seg-' + n)) || 0;
  const vis = el => el.checkVisibility({opacityProperty: true, visibilityProperty: true}) && el.getClientRects().length > 0;
  const rola = el => el.closest('.rolagem,.seg,.pk,.graf,.ev-sc-x,[data-rola]') || (() => { for (let p = el.parentElement; p && p !== raiz && p !== app; p = p.parentElement) if (/auto|scroll/.test(cs(p).overflowX) && p.scrollWidth > p.clientWidth + 1) return p; return null; })();
  const voz = el => { const s = cs(el); return s.position === 'absolute' && (el.offsetWidth <= 2 || /inset\(50%/.test(s.clipPath)); };
  if (d.scrollWidth > innerWidth + 1) out.add('a página rola para o lado: ' + (d.scrollWidth - innerWidth) + ' px');
  const c = dlg || app; if (c.scrollWidth > c.clientWidth + 1) out.add('o conteúdo rola para o lado: ' + (c.scrollWidth - c.clientWidth) + ' px');
  if (!dlg && app.clientHeight < ih * .6) out.add('sobra pouca altura para o conteúdo: ' + app.clientHeight + ' de ' + ih);
  const tabs = document.querySelector('#tabs'), base = tabs && vis(tabs) && !dlg ? tabs.getBoundingClientRect().bottom : ih; if (Math.abs(base - ih) > 1) out.add('a navegação não chega ao pé da tela: ' + px(ih - base) + ' px');
  if (dlg) { const r = dlg.getBoundingClientRect(); if (r.top < -1 || r.bottom > ih + 1 || r.left < -1 || r.right > innerWidth + 1) out.add('a janela passa da tela: ' + nome(dlg)); if (dlg.scrollHeight > dlg.clientHeight + 1 && !/auto|scroll/.test(cs(dlg).overflowY)) out.add('a janela corta o conteúdo: ' + nome(dlg)); }
  const esq = seg('esq'), dir = innerWidth - seg('dir'), toques = [];
  for (const el of raiz.querySelectorAll('*')) {
    if (el.closest('svg,canvas,.anilha,.simbolo,.aj-mini') || !vis(el) || voz(el)) continue;
    const r = el.getBoundingClientRect(), s = cs(el); if (!r.width || !r.height) continue;
    const rolando = rola(el), alvo = el.matches('button,a[href],input:not([type=hidden]),select,textarea,summary,[role=button]');
    if (!rolando && (r.right > innerWidth + 1 || r.left < -1)) out.add('fora da tela: ' + nome(el));
    if (alvo && !el.disabled) {
      toques.push([el, r, rolando]);
      if (!rolando && (r.left < esq - 1 || r.right > dir + 1) && r.width < innerWidth - 2) out.add('embaixo da câmera: ' + nome(el));
      if (el.matches('input:not([type=checkbox],[type=radio],[type=range],[type=color],[type=date],[type=time],[type=file])') && el.scrollWidth > el.clientWidth + 1 && /^[\d.,:\/-]+$/.test(el.value)) out.add('número cortado no campo: ' + nome(el) + ' ' + el.value);
    }
    for (const n of el.childNodes) {
      if (n.nodeType !== 3 || !n.data.trim()) continue;
      const g = document.createRange(); g.selectNodeContents(n); const rs = [...g.getClientRects()].filter(x => x.width > .5); if (!rs.length) continue;
      // na barra do descanso, a carga e as repetições vêm antes: só o nome do exercício pode acabar em reticências
      if (!el.matches('#timer .t-n') && /hidden|clip/.test(s.overflowX) && el.scrollWidth > el.clientWidth + 1) out.add((s.textOverflow === 'ellipsis' ? 'texto com reticências: ' : 'texto cortado: ') + nome(el));
      const caixa = el.closest('button,a,.card,.tile,li,summary,label,dialog') || el, b = caixa.getBoundingClientRect(), dd = Math.max(...rs.map(x => x.right)), ee = Math.min(...rs.map(x => x.left));
      if (!/hidden|clip/.test(s.overflowX) && !rolando && !el.closest('.ev-cols') && (dd > b.right + 1.5 || ee < b.left - 1.5)) out.add('texto passa da caixa: ' + nome(el));
      // palavra partida no meio (sem hífen de verdade)
      for (const m of n.data.matchAll(/[\p{L}\d.,%]{3,}/gu)) { g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const l = [...g.getClientRects()].filter(x => x.width > .5); if (l.length > 1 && Math.abs(l[0].top - l[l.length - 1].top) > 4) out.add('palavra partida: ' + m[0].slice(0, 24) + ' em ' + nome(el)); }
    }
  }
  // dedo: a área que responde ao toque tem 44 px, contando o rótulo em volta e o que o ::after aumenta
  for (const [el, r] of toques) {
    const lab = el.matches('input,select,textarea') && el.closest('label'), q = lab ? lab.getBoundingClientRect() : r; let w = q.width, h = q.height;
    if (el.matches('p a,li a,.nota a,p button,.termo,.ht-ano button')) continue;                       // palavra dentro de frase; no ano inteiro, o dia abre também pelo mês
    const a = cs(el, '::after'); if (a.content !== 'none' && a.position === 'absolute') { const t = parseFloat(a.top), l = parseFloat(a.left); if (t < 0) h += -2 * t; if (l < 0) w += -2 * l; }
    const fila = el.matches(FILA);
    if (w < (fila ? 23.5 : 43.5) && !el.closest('.ev-cols') || h < 39.5) out.add('botão pequeno (' + px(w) + ' x ' + px(h) + '): ' + nome(el));
  }
  for (let i = 0; i < toques.length; i++) for (let j = i + 1; j < toques.length; j++) {
    const [a, x, ra] = toques[i], [b, y, rb] = toques[j]; if (a.contains(b) || b.contains(a) || ra || rb || a.matches('.sr-l') && b.matches('.sr-ck')) continue;   // no bloco da série, o ✓ fica por cima de propósito
    if (cs(a).position === 'sticky' || cs(b).position === 'sticky' || a.closest('.trn-fixo,.gu-pe,#tabs,#timer,header') || b.closest('.trn-fixo,.gu-pe,#tabs,#timer,header')) continue;
    const w = Math.min(x.right, y.right) - Math.max(x.left, y.left), h = Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top); if (w > 6 && h > 6) out.add('um botão em cima do outro: ' + nome(a) + ' e ' + nome(b));
  }
  return [...out];
}

// Passa a tela aberta por cada tamanho e devolve {defeito: [tamanhos]}. No fim volta ao tamanho em que estava.
async function varre(pag, tamanhos, o) {
  o = o || {}; const era = pag.viewportSize(), achados = {}, cdp = pag.__cdp || (pag.__cdp = await pag.context().newCDPSession(pag));
  for (const t of tamanhos) {
    await pag.setViewportSize({width: t.w, height: t.h}); await cdp.send('Emulation.setSafeAreaInsetsOverride', {insets: t.seg || {top: 0, left: 0, right: 0, bottom: 0}});
    await pag.evaluate(s => { for (const [k, v] of [['esq', s.left], ['dir', s.right]]) document.documentElement.style.setProperty('--seg-' + k, v + 'px'); return new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))); }, t.seg || {left: 0, right: 0});
    for (const x of await pag.evaluate(mede)) (achados[x] = achados[x] || []).push(t.w + 'x' + t.h);
    if (o.foto) await o.foto(t);
  }
  await cdp.send('Emulation.setSafeAreaInsetsOverride', {insets: {top: 0, left: 0, right: 0, bottom: 0}}); await pag.setViewportSize(era);
  return achados;
}
module.exports = {TAMANHOS, mede, varre};
