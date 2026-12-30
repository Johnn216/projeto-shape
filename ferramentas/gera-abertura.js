// Imagens de abertura do iPhone e do iPad (site/icons/abertura/*.png) e as linhas delas no site/index.html. O iPhone não monta a tela de abertura pelo manifesto, como o Android:
// sem uma imagem do tamanho EXATO da tela, o app instalado abre num clarão branco. Tamanhos em pontos, com a densidade da tela.
// Aparelho novo com tela de tamanho novo: acrescente em TELAS e rode   node ferramentas/gera-abertura.js
'use strict';
const fs = require('node:fs'), path = require('node:path'), zlib = require('node:zlib');
const {chromium} = require('playwright');
const SITE = path.join(__dirname, '..', 'site'), PASTA = path.join(SITE, 'icons', 'abertura'), INDEX = path.join(SITE, 'index.html');
const FUNDO = JSON.parse(fs.readFileSync(path.join(SITE, 'manifest.webmanifest'), 'utf8')).background_color;      // a mesma cor da abertura no Android: mudou lá, rode de novo
const IPHONES = [[320, 568, 2], [375, 667, 2], [414, 736, 3], [375, 812, 3], [414, 896, 2], [414, 896, 3], [390, 844, 3], [393, 852, 3], [402, 874, 3], [420, 912, 3], [428, 926, 3], [430, 932, 3], [440, 956, 3]];
const IPADS = [[744, 1133, 2], [768, 1024, 2], [810, 1080, 2], [820, 1180, 2], [834, 1112, 2], [834, 1194, 2], [834, 1210, 2], [1024, 1366, 2], [1032, 1376, 2]];
const TELAS = IPHONES.map(t => [...t, 'portrait']).concat(IPADS.flatMap(t => [[...t, 'portrait'], [...t, 'landscape']]));

// O navegador grava o PNG com pressa; comprimir de novo o mesmo conteúdo deixa o arquivo bem menor.
function aperta(b) {
  const partes = [b.subarray(0, 8)], dados = []; let i = 8;
  const bloco = (tipo, corpo) => { const x = Buffer.concat([Buffer.from(tipo, 'latin1'), corpo]), n = Buffer.alloc(4), c = Buffer.alloc(4); n.writeUInt32BE(corpo.length); c.writeUInt32BE(zlib.crc32(x)); partes.push(n, x, c); };
  while (i < b.length) { const n = b.readUInt32BE(i), tipo = b.toString('latin1', i + 4, i + 8), corpo = b.subarray(i + 8, i + 8 + n); if (tipo === 'IDAT') dados.push(corpo); else if (tipo === 'IHDR') bloco(tipo, corpo); i += 12 + n; }
  bloco('IDAT', zlib.deflateSync(zlib.inflateSync(Buffer.concat(dados)), {level: 9, memLevel: 9})); bloco('IEND', Buffer.alloc(0)); return Buffer.concat(partes);
}

(async () => {
  fs.rmSync(PASTA, {recursive: true, force: true}); fs.mkdirSync(PASTA, {recursive: true});
  const nav = await chromium.launch(), marca = fs.readFileSync(path.join(SITE, 'icons', 'marca-512.png')).toString('base64'), linhas = [];
  try {
    for (const [w, h, r, o] of TELAS) {
      const [l, a] = o === 'portrait' ? [w, h] : [h, w], nome = `${l * r}x${a * r}.png`, pag = await nav.newPage({viewport: {width: l, height: a}, deviceScaleFactor: r});
      await pag.setContent(`<body style="margin:0;height:100vh;background:${FUNDO};display:grid;place-items:center"><img width="112" height="112" src="data:image/png;base64,${marca}"></body>`);
      fs.writeFileSync(path.join(PASTA, nome), aperta(await pag.screenshot())); await pag.close();
      linhas.push(`<link rel="apple-touch-startup-image" media="(device-width: ${w}px) and (device-height: ${h}px) and (-webkit-device-pixel-ratio: ${r}) and (orientation: ${o})" href="icons/abertura/${nome}">\n`);
    }
  } finally { await nav.close(); }
  const html = fs.readFileSync(INDEX, 'utf8').replace(/<link rel="apple-touch-startup-image"[^>]*>\n/g, ''), depois = /<link rel="apple-touch-icon"[^>]*>\n/.exec(html); if (!depois) throw new Error('index.html sem o ícone do iPhone');
  const i = depois.index + depois[0].length; fs.writeFileSync(INDEX, html.slice(0, i) + linhas.join('') + html.slice(i));
  console.log(TELAS.length + ' imagens de abertura em site/icons/abertura');
})().catch(e => { console.error(e); process.exit(1); });
