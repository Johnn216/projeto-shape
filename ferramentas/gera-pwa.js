// A marca (ícone do app, aba e aviso) sai de gera-marca.js. Aqui: ícones dos atalhos (site/icons/atalho-*.png) e as telas do aviso de instalação (site/telas/*.png).
// Rodar depois de mudança visual grande: node ferramentas/gera-pwa.js   (usa o app em modo demonstração; nada sai da máquina)
'use strict';
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const {iniciar} = require('../testes/navegador/servidor'), {monta} = require('../testes/navegador/conta');
const SITE = path.join(__dirname, '..', 'site');
const FUNDO = '#131518', TRACO = '#F5B91A';

(async () => {
  const srv = await iniciar(), nav = await chromium.launch();
  try {
    // ---- ícones dos atalhos: o mesmo desenho das abas, no amarelo de anilha sobre o fundo do ícone do app
    const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
    const pi = await (await nav.newContext({viewport: {width: 192, height: 192}})).newPage();
    // água e anotar não são abas: abrem o cartão "Seu dia" do Hoje (js/registros.js)
    const PROPRIOS = {agua: '<svg viewBox="0 0 24 24"><path d="M12 3.2c3.6 4 6 7 6 10.2a6 6 0 0 1-12 0c0-3.2 2.4-6.2 6-10.2z"/><path d="M9 14a3 3 0 0 0 3 3"/></svg>', anotar: '<svg viewBox="0 0 24 24"><path d="M4.5 19.5l1-4.2L16 4.8a1.7 1.7 0 0 1 2.4 0l.8.8a1.7 1.7 0 0 1 0 2.4L8.7 18.5z"/><path d="M14 6.8l3.2 3.2"/></svg>'};
    for (const aba of ['treino', 'dieta', 'agua', 'anotar']) {
      const m = PROPRIOS[aba] ? [null, PROPRIOS[aba]] : new RegExp('<a href="#' + aba + '">(<svg[\\s\\S]*?</svg>)').exec(html);
      if (!m) throw new Error('aba sem desenho no index.html: ' + aba);
      await pi.setContent(`<body style="margin:0;width:192px;height:192px;background:${FUNDO};display:grid;place-items:center">${m[1].replace('<svg ', `<svg width="96" height="96" fill="none" stroke="${TRACO}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" color="${TRACO}" `)}</body>`);
      await pi.screenshot({path: path.join(SITE, 'icons', 'atalho-' + aba + '.png'), clip: {x: 0, y: 0, width: 192, height: 192}});
    }

    // ---- telas: conta de demonstração recém-criada, tema escuro
    const abre = async (viewport, deviceScaleFactor) => {
      const ctx = await nav.newContext({viewport, deviceScaleFactor, locale: 'pt-BR', colorScheme: 'dark', reducedMotion: 'reduce'}), pag = await ctx.newPage();
      await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname !== '127.0.0.1') return r.abort(); return u.pathname === '/js/config.js' ? r.fulfill({contentType: 'application/javascript', body: 'window.CONFIG = {};'}) : r.continue(); });
      await pag.goto(srv.url); await monta(pag);
      await pag.evaluate(() => document.fonts.ready);
      return pag;
    };
    const foto = async (pag, aba, nome) => {
      await pag.evaluate(a => { location.hash = a; }, aba);
      await pag.waitForFunction(a => window.__app.E.tab === a, aba);
      // a foto mostra o app de quem tem conta: sem o aviso de modo demonstração, sem avisos passageiros e sem convite de instalar
      await pag.evaluate(() => { document.querySelectorAll('#toast, .faixa, #pwa-convite').forEach(e => e.remove()); const n = document.querySelector('#nuvem'); n.className = 'nuvem ok'; n.textContent = 'Salvo'; document.querySelector('#app').scrollTop = 0; });
      await pag.mouse.move(0, 0);      // o ponteiro parado sobre um link deixaria o nome sublinhado
      await pag.screenshot({path: path.join(SITE, 'telas', nome + '.png')});
    };
    const cel = await abre({width: 360, height: 780}, 3);
    await foto(cel, 'hoje', 'celular-hoje'); await foto(cel, 'treino', 'celular-treino'); await foto(cel, 'corpo', 'celular-corpo');
    const pc = await abre({width: 1280, height: 800}, 1.5);
    await foto(pc, 'hoje', 'computador-hoje');
  } finally { await nav.close(); await srv.fechar(); }
  console.log('imagens do manifesto geradas em site/icons e site/telas');
})().catch(e => { console.error(e); process.exit(1); });
