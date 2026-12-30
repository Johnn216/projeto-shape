// Gera a marca do app em imagem, a partir dos dois desenhos que estão no topo do site/index.html:
//   #marca-g, a anilha cortada em S com o furo da barra, para tamanhos grandes; #marca-p, sem furo e com cortes mais largos, para tamanhos pequenos.
// Rodar depois de mudar o desenho ou as cores: node ferramentas/gera-marca.js
// Mudou o desenho? Troque também o nome dos arquivos aqui, no manifesto, no index.html, no sw.js e no avisos.js: o Chrome só troca o ícone de quem já instalou quando o endereço muda.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const SITE = path.join(__dirname, '..', 'site'), ICONES = path.join(SITE, 'icons');
const AMARELO = '#F5B91A', GRAFITE = '#131518';

const html = fs.readFileSync(path.join(SITE, 'index.html'), 'utf8');
const desenho = id => { const m = new RegExp('<path id="' + id + '"([^>]*?)/>').exec(html); if (!m) throw new Error('index.html sem o desenho #' + id); return '<path' + m[1] + '/>'; };
const G = desenho('marca-g'), P = desenho('marca-p');
// lado do quadro 512; o desenho ocupa "parte" dele, no centro; canto = raio do fundo; sem fundo, transparente
const svg = (d, parte, canto, fundo, tinta) => { const l = 512 * parte, x = (512 - l) / 2; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${fundo ? `<rect width="512" height="512" rx="${canto}" fill="${fundo}"/>` : ''}<g transform="translate(${+x.toFixed(2)} ${+x.toFixed(2)}) scale(${+(l / 100).toFixed(4)})" fill="${tinta}">${d}</g></svg>`; };
const SAIDAS = [
  ['marca-512.png', 512, svg(G, .7, 112, AMARELO, GRAFITE)],
  ['marca-192.png', 192, svg(G, .7, 112, AMARELO, GRAFITE)],
  ['marca-maskable.png', 512, svg(G, .58, 0, AMARELO, GRAFITE)],      // o Android corta em círculo, gota ou quadrado: o desenho fica dentro dos 80% do meio
  ['marca-apple.png', 180, svg(G, .66, 0, AMARELO, GRAFITE)],      // o iPhone arredonda sozinho e pinta de preto o que for transparente
  ['aviso-96.png', 96, svg(P, .92, 0, null, '#fff')],      // o Android usa só a silhueta
];

(async () => {
  fs.writeFileSync(path.join(ICONES, 'marca.svg'), svg(P, .8, 112, AMARELO, GRAFITE) + '\n');      // a aba do navegador
  const nav = await chromium.launch();
  try {
    for (const [nome, lado, s] of SAIDAS) {
      const pag = await nav.newPage({viewport: {width: lado, height: lado}});
      await pag.setContent(`<body style="margin:0;background:transparent">${s.replace('<svg ', `<svg width="${lado}" height="${lado}" style="display:block" `)}`);
      await pag.screenshot({path: path.join(ICONES, nome), omitBackground: true}); await pag.close();
    }
  } finally { await nav.close(); }
  console.log('marca gerada em site/icons');
})().catch(e => { console.error(e); process.exit(1); });
