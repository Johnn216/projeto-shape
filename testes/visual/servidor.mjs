// Servidor de teste: entrega a pasta site/ com os mesmos cabeçalhos de segurança do site no ar (_headers)
// e troca js/config.js por uma configuração vazia, que põe o app em modo demonstração (sem banco, dados só no navegador).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
export const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../site');
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.json': 'application/json' };
function csp() { const m = /Content-Security-Policy:\s*(.+)/.exec(fs.readFileSync(path.join(SITE, '_headers'), 'utf8')); return m ? m[1].trim() : ''; }
export function sobe(porta = 0) {
  const politica = csp();
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname); if (p.endsWith('/')) p += 'index.html';
    const f = path.join(SITE, p); if (!f.startsWith(SITE)) { res.writeHead(403); return res.end(); }
    if (p === '/js/config.js') { res.writeHead(200, { 'content-type': TIPOS['.js'] }); return res.end('window.CONFIG = {url: "", chave: ""};'); }
    fs.readFile(f, (e, b) => { if (e) { res.writeHead(404); return res.end('404'); } res.writeHead(200, { 'content-type': TIPOS[path.extname(f)] || 'application/octet-stream', 'content-security-policy': politica, 'cache-control': 'no-store' }); res.end(b); });
  });
  return new Promise(ok => srv.listen(porta, '127.0.0.1', () => ok({ url: `http://127.0.0.1:${srv.address().port}/`, fecha: () => new Promise(r => srv.close(r)) })));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) sobe(+process.argv[2] || 8765).then(s => console.log('Projeto Shape em modo demonstração: ' + s.url));
