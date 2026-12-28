// Servidor de arquivos mínimo para os testes de navegador: serve a pasta site/ numa porta livre.
'use strict';
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const SITE = path.join(__dirname, '..', '..', 'site');
const TIPO = {'.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json'};

function iniciar() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(SITE, path.normalize(p));
    if (!f.startsWith(SITE) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('não encontrado'); }
    res.writeHead(200, {'Content-Type': TIPO[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store'});
    fs.createReadStream(f).pipe(res);
  });
  return new Promise(ok => srv.listen(0, '127.0.0.1', () => ok({url: 'http://127.0.0.1:' + srv.address().port + '/', fechar: () => new Promise(f => srv.close(f))})));
}
module.exports = {iniciar};
