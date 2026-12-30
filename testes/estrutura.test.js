// Estrutura do site: o que quebra a abertura do app, o modo offline ou a segurança sem que nenhuma regra mude.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {SITE, ler, existe, carregar} = require('./apoio');

const html = ler('index.html'), sw = ler('sw.js');
const refs = Array.from(html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"]+)"/g)).map(m => m[1]).filter(u => !/^https?:/.test(u));
const scripts = Array.from(html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)).map(m => m[1]);
const casca = vm.runInNewContext('(' + sw.match(/const CASCA = (\[[^\]]*\]);/)[1] + ')');
const arquivos = (dir, lista = []) => { for (const e of fs.readdirSync(path.join(SITE, dir), {withFileTypes: true})) { const p = path.posix.join(dir, e.name); e.isDirectory() ? arquivos(p, lista) : lista.push(p); } return lista; };
const textos = arquivos('.').filter(f => /\.(js|html|css|webmanifest)$/.test(f) || f === '_headers');

test('index.html só aponta para arquivos que existem', () => {
  assert.ok(refs.length >= 10);
  for (const r of refs) assert.ok(existe(r), 'falta ' + r);
});

test('os scripts entram na ordem em que um depende do outro', () => {
  const ordem = ['vendor/supabase.js', 'js/config.js', 'js/semente.js', 'js/nucleo.js', 'js/treinador.js', 'js/catalogo.js', 'js/plano.js', 'js/editor.js', 'js/app.js'];
  const pos = ordem.map(f => scripts.indexOf(f));
  assert.ok(pos.every(p => p >= 0), 'script fora do index.html: ' + ordem.filter((f, i) => pos[i] < 0));
  assert.deepEqual(pos, pos.slice().sort((a, b) => a - b));
});

test('app.js confere todas as peças que o index.html carrega: peça nova fora da lista deixaria a tela parada na troca de versão', () => {
  const lista = /const PECAS_DO_APP = '([^']+)'/.exec(ler('js/app.js'))[1].split(' '), pecas = scripts.filter(f => /^js\//.test(f) && !/(config|app)\.js$/.test(f)).map(f => [f, Array.from(ler(f).matchAll(/(?:window|g)\.([A-Z]+) = /g)).map(m => m[1])]);
  for (const [f, nomes] of pecas) assert.ok(nomes.length && nomes.every(n => lista.includes(n)), 'inclua em PECAS_DO_APP (js/app.js) o que ' + f + ' cria: ' + nomes);
  const todas = pecas.flatMap(x => x[1]); assert.deepEqual(lista.filter(n => !todas.includes(n)), [], 'nome que nenhum arquivo cria faria o app recarregar à toa');
});

test('todo JavaScript do site é sintaticamente válido', () => {
  for (const f of arquivos('js').concat('sw.js')) assert.doesNotThrow(() => new vm.Script(ler(f), {filename: f}), f);
});

test('a casca offline (sw.js) lista arquivos que existem e cobre tudo que o index.html carrega', () => {
  for (const f of casca) assert.ok(f === './' || existe(f), 'CASCA aponta para arquivo que não existe: ' + f);
  for (const r of refs.filter(r => !r.startsWith('icons/'))) assert.ok(casca.includes(r), 'arquivo novo fora da CASCA do sw.js: ' + r);
});

test('sw.js tem versão no formato shape-...', () => {
  assert.match(sw, /const VERSAO = 'shape-[\w.-]+';/);
});

test('manifesto é JSON válido e os ícones têm o tamanho declarado', () => {
  const m = JSON.parse(ler('manifest.webmanifest'));
  assert.equal(m.display, 'standalone');
  for (const i of m.icons) {
    const b = fs.readFileSync(path.join(SITE, i.src));
    assert.equal(b.toString('latin1', 1, 4), 'PNG', i.src);
    assert.equal(b.readUInt32BE(16) + 'x' + b.readUInt32BE(20), i.sizes, i.src);
  }
});

test('nenhum script ou evento embutido no HTML (a política de segurança bloquearia)', () => {
  assert.equal((html.match(/<script\b(?![^>]*\bsrc=)/g) || []).length, 0, 'script embutido');
  assert.equal((html.match(/\son[a-z]+\s*=/gi) || []).length, 0, 'evento embutido (onclick e parecidos)');
  const cab = ler('_headers');
  assert.match(cab, /Content-Security-Policy:.*script-src 'self';/);
  assert.match(cab, /\/sw\.js\n\s+Cache-Control: no-cache/);
});

test('nenhum segredo no código publicado', () => {
  const proibido = [/sb_secret_[A-Za-z0-9]{8,}/, /service_role/i, /eyJ[A-Za-z0-9_-]{20,}\.[A-Za-z0-9_-]{20,}/, /-----BEGIN [A-Z ]*PRIVATE KEY/, /\b(sk|rk)_(live|test)_[A-Za-z0-9]{8,}/, /\bgh[pousr]_[A-Za-z0-9]{20,}/, /\bnfp_[A-Za-z0-9]{20,}/];
  for (const f of textos) { const t = ler(f); for (const re of proibido) assert.ok(!re.test(t), f + ' contém algo com cara de segredo: ' + re); }
  const g = {}; vm.runInNewContext(ler('js/config.js'), {window: g});
  assert.match(g.CONFIG.chave, /^sb_publishable_/, 'a chave do site tem de ser a publicável');
  assert.match(g.CONFIG.url, /^https:\/\/[a-z0-9]+\.supabase\.co$/);
  const k = Buffer.from(g.CONFIG.avisos || '', 'base64url');
  assert.ok(k.length === 65 && k[0] === 4, 'a chave dos avisos tem de ser a pública (65 bytes): a privada tem 32 e nunca entra aqui');
});

test('nenhum dado pessoal no código: o repositório é público', () => {
  const S = carregar().SEMENTE;
  assert.deepEqual(S.PADRAO.regioes, [], 'regiões de uma pessoa ficam no banco, não na semente');
  assert.equal(S.PLANO, S.PLANO_GERAL, 'o plano padrão do código é o genérico');
  for (const f of textos.filter(f => !f.startsWith('vendor/'))) assert.ok(!/[a-z0-9._%+-]+@[a-z0-9-]+\.[a-z]{2,}/i.test(ler(f)), 'e-mail em ' + f);
});
