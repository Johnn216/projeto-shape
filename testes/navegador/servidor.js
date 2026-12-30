// Servidor de arquivos mínimo para os testes de navegador: serve a pasta site/ numa porta livre.
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const SITE = path.join(__dirname, '..', '..', 'site');
const TIPO = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.woff2': 'font/woff2'};

// troca(caminho) é opcional: devolve o texto a servir no lugar do arquivo (ou nada, para servir o arquivo como está).
// Serve para os testes do service worker, que busca os arquivos por conta própria, fora do alcance das rotas do navegador.
// As seções de Hoje, Plano e Ajustes nascem fechadas. Para os testes do que mora dentro delas, o servidor entrega o app com todas abertas;
// quem testa a própria seção pede iniciar(troca, {fechadas: true}), que é o app como vai ao ar.
const ABRE = "\n;(() => { const abre = () => document.querySelectorAll('details.sec:not([open])').forEach(x => { x.open = true; }); new MutationObserver(abre).observe(document, {childList: true, subtree: true}); })();\n";
function iniciar(troca, o) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const outro = troca && troca(p);
    if (outro != null) { res.writeHead(200, {'Content-Type': TIPO[path.extname(p)] || 'application/octet-stream', 'Cache-Control': 'no-store'}); return res.end(outro); }
    const f = path.join(SITE, path.normalize(p));
    if (p === '/js/ajustes.js' && !(o && o.fechadas)) { res.writeHead(200, {'Content-Type': TIPO['.js'], 'Cache-Control': 'no-store'}); return res.end(fs.readFileSync(f, 'utf8') + ABRE); }
    if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('não encontrado'); }
    res.writeHead(200, {'Content-Type': TIPO[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({url: 'http://127.0.0.1:' + srv.address().port + '/', fechar: () => new Promise(f => srv.close(f))})));
}
module.exports = {iniciar};
