// PWA sem navegador: manifesto, service worker (com rede e cache de mentira) e as duas garantias do uso offline no núcleo:
// abrir com o login vencido e sem rede, e não perder registro quando o app é fechado logo depois de anotar.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const {SITE, ler, existe} = require('./apoio');

const png = f => { const b = fs.readFileSync(path.join(SITE, f)); assert.equal(b.toString('latin1', 1, 4), 'PNG', f); return {l: b.readUInt32BE(16), a: b.readUInt32BE(20)}; };
const manifesto = JSON.parse(ler('manifest.webmanifest'));
const casca = vm.runInNewContext('(' + ler('sw.js').match(/const CASCA = (\[[^\]]*\]);/)[1] + ')');

// ---------- manifesto ----------
test('manifesto: identidade fixa, início e escopo dentro do site', () => {
  assert.equal(manifesto.id, '/');
  assert.equal(manifesto.start_url, './'); assert.equal(manifesto.scope, './');
  assert.ok(manifesto.name && manifesto.short_name.length <= 12, 'nome curto cabe embaixo do ícone');
  assert.ok(manifesto.description.length <= 300, 'a descrição aparece inteira no aviso de instalação');
  assert.ok(manifesto.icons.some(i => i.purpose === 'maskable') && manifesto.icons.some(i => i.sizes === '512x512' && i.purpose === 'any'));
});

test('manifesto: cada atalho do ícone abre uma aba ou um registro que existe e tem ícone do tamanho declarado', () => {
  const abas = Array.from(ler('index.html').matchAll(/<a href="#(\w+)"/g)).map(m => m[1]), registros = /#\?\((anotar\|[a-z|]+)\)/.exec(ler('js/registros.js'))[1].split('|');
  assert.ok(manifesto.shortcuts.length >= 3 && manifesto.shortcuts.length <= 4, 'o Android mostra até 4 atalhos');
  for (const a of manifesto.shortcuts) {
    const m = /^\.\/#(\w+)$/.exec(a.url); assert.ok(m && (abas.includes(m[1]) || registros.includes(m[1])), 'atalho para lugar que não existe: ' + a.url);
    for (const i of a.icons) { const t = png(i.src); assert.equal(t.l + 'x' + t.a, i.sizes, i.src); }
  }
});

test('marca: todo ícone citado existe, o do app está na casca, e o do iPhone e o do aviso têm o tamanho certo', () => {
  const usados = ['index.html', 'manifest.webmanifest', 'sw.js', 'js/avisos.js'].flatMap(f => Array.from(ler(f).matchAll(/icons\/[\w.-]+/g)).map(m => m[0]));
  assert.ok(usados.length > 8); for (const u of usados) assert.ok(existe(u), 'ícone que não existe: ' + u);
  assert.ok(manifesto.icons.some(i => casca.includes(i.src)), 'o ícone do app abre sem internet');
  const apple = /rel="apple-touch-icon" href="([^"]+)"/.exec(ler('index.html'))[1], t = png(apple), av = png('icons/aviso-96.png'); assert.deepEqual([t.l, t.a, av.l, av.a], [180, 180, 96, 96]);
  for (const id of ['marca-p', 'marca-g']) assert.match(ler('index.html'), new RegExp('<path id="' + id + '"'), 'o topo, a tela de entrada, a imagem do treino e ferramentas/gera-marca.js usam #' + id);
});

test('manifesto: telas do aviso de instalação existem, têm o tamanho declarado e seguem as regras do Chrome', () => {
  const porForma = {};
  for (const s of manifesto.screenshots) {
    const t = png(s.src); assert.equal(t.l + 'x' + t.a, s.sizes, s.src);
    assert.ok(Math.min(t.l, t.a) >= 320 && Math.max(t.l, t.a) <= 3840 && Math.max(t.l, t.a) / Math.min(t.l, t.a) <= 2.3, s.src + ' fora do tamanho aceito');
    assert.ok(s.label, 'tela sem descrição: ' + s.src);
    (porForma[s.form_factor] = porForma[s.form_factor] || new Set()).add((t.l / t.a).toFixed(3));
  }
  assert.ok(porForma.narrow && porForma.wide, 'precisa de tela de celular (narrow) e de computador (wide)');
  for (const f in porForma) assert.equal(porForma[f].size, 1, 'telas ' + f + ' com proporções diferentes');
});

test('manifesto: gira com o aparelho, e recebe arquivo pelo Compartilhar e pelo Abrir com', () => {
  assert.equal(manifesto.orientation, undefined, 'fixar a posição trava o tablet em pé');
  const s = manifesto.share_target; assert.deepEqual([s.action, s.method, s.enctype, s.params.files[0].name], ['./receber', 'POST', 'multipart/form-data', 'arquivo']);
  assert.ok(s.params.files[0].accept.includes('text/csv')); assert.equal(manifesto.file_handlers[0].action, './'); assert.ok(manifesto.file_handlers[0].accept['text/csv'].includes('.csv'));
});

test('iPhone e iPad: abre em tela cheia, com imagem de abertura do tamanho exato de cada tela', () => {
  const html = ler('index.html'); assert.match(html, /<meta name="apple-mobile-web-app-capable" content="yes">/, 'sem ela o iPhone ignora as imagens de abertura'); assert.match(html, /<meta name="apple-mobile-web-app-title" content="Shape">/);
  const l = Array.from(html.matchAll(/<link rel="apple-touch-startup-image" media="\(device-width: (\d+)px\) and \(device-height: (\d+)px\) and \(-webkit-device-pixel-ratio: (\d)\) and \(orientation: (portrait|landscape)\)" href="([^"]+)">/g)); assert.ok(l.length >= 25);
  for (const [, w, h, r, o, f] of l) { const t = png(f), em = [w * r, h * r]; assert.deepEqual([t.l, t.a], o === 'portrait' ? em : em.reverse(), f); }
  for (const t of ['375x667', '390x844', '393x852', '402x874', '430x932', '440x956', '820x1180', '1024x1366']) assert.ok(l.some(x => x[1] + 'x' + x[2] === t), 'sem imagem para ' + t);
});

test('o que mudou: poucas linhas curtas, da mais nova para a mais antiga', () => {
  const w = {}; vm.runInNewContext(ler('js/novidades.js'), {window: w}); assert.ok(w.NOVIDADES.length);
  w.NOVIDADES.forEach((n, i) => { assert.match(n.em, /^20\d{10}$/); assert.ok(!i || n.em < w.NOVIDADES[i - 1].em, 'a mais nova vem primeiro'); assert.ok(n.itens.length && n.itens.length <= 5); n.itens.forEach(t => assert.ok(t.length <= 110, t)); });
});

// ---------- o que precisa estar guardado para abrir sem internet ----------
test('casca offline cobre as fontes e tudo que os CSS puxam; nada do app vem de outro site', () => {
  const html = ler('index.html');
  assert.ok(!/https?:\/\//.test(html.replace(/<meta[^>]*>/g, '')), 'index.html puxa arquivo de outro site');
  for (const css of casca.filter(f => f.endsWith('.css'))) for (const m of ler(css).matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) {
    if (m[1].startsWith('data:')) continue;
    assert.ok(!/^https?:/.test(m[1]), css + ' puxa arquivo de outro site: ' + m[1]);
    assert.ok(existe(m[1]) && casca.includes(m[1]), css + ' usa ' + m[1] + ', que está fora da CASCA');
  }
  const cab = ler('_headers');
  assert.match(cab, /font-src 'self';/); assert.ok(!/googleapis|gstatic/.test(cab), 'a política de segurança ainda libera o Google Fonts');
  assert.match(cab, /\/manifest\.webmanifest\n\s+Content-Type: application\/manifest\+json/);
});

// ---------- service worker ----------
function montaSW(host, rede, mais, jaTinha) {      // mais: o que somar ao self do service worker; jaTinha: cópias que já estavam no aparelho, {nome: {arquivo: resposta}}
  const base = 'https://' + host + '/', ouv = {}, armazens = new Map(), feito = {pulou: false, assumiu: false, pedidos: []}, janelas = [];
  const chave = r => { const u = new URL(typeof r === 'string' ? r : r.url, base); return u.origin + u.pathname; };
  const busca = async r => { feito.pedidos.push(r); const resp = await rede(chave(r).slice(base.length - 1)); return Object.assign({ok: true, type: 'basic', redirected: false, clone() { return this; }, text: async () => String(resp.body)}, resp); };
  const cache = nome => { if (!armazens.has(nome)) armazens.set(nome, new Map()); const m = armazens.get(nome);
    return {match: async r => m.get(chave(r)), put: async (r, resp) => { m.set(chave(r), resp); },
      addAll: async reqs => { const rs = await Promise.all(reqs.map(busca)); if (rs.some(x => !x.ok)) throw new Error('um arquivo falhou'); reqs.forEach((q, i) => m.set(chave(q), rs[i])); }}; };
  for (const n in jaTinha || {}) armazens.set(n, new Map(Object.keys(jaTinha[n]).map(a => [base + a, jaTinha[n][a]])));
  const self = {location: new URL(base), addEventListener: (t, f) => { ouv[t] = f; }, skipWaiting: async () => { feito.pulou = true; }, clients: {claim: async () => { feito.assumiu = true; }, matchAll: async () => janelas.slice()}}; Object.assign(self, mais); if (mais) Object.assign(self.clients, mais.clientes);
  vm.runInNewContext(ler('sw.js'), {self, setTimeout: f => setTimeout(f, 0), URL, Response, Request: class { constructor(u, o) { this.url = new URL(u, base).href; Object.assign(this, o); } }, fetch: busca,
    caches: {open: async n => cache(n), keys: async () => Array.from(armazens.keys()), delete: async n => armazens.delete(n)}});
  const evento = async (tipo, extra) => { let p; await ouv[tipo](Object.assign({waitUntil: x => { p = x; }}, extra)); await p; };
  const pede = async (caminho, extra, ids) => { let resp; ouv.fetch({...ids, request: Object.assign({url: new URL(caminho, base).href, method: 'GET', mode: 'no-cors'}, extra), respondWith: p => { resp = p; }}); return resp; };
  return {base, janelas, ouv, armazens, feito, evento, pede, versao: /const VERSAO = '([^']+)'/.exec(ler('sw.js'))[1]};
}
const corpo = c => ({body: 'rede:' + c});

test('service worker: instala a casca inteira sem usar cópia velha do navegador, assume e apaga só as versões antigas do app', async () => {
  const sw = montaSW('projeto-shape.netlify.app', async c => corpo(c));
  sw.armazens.set('shape-antiga', new Map()); sw.armazens.set('fotos-da-pessoa', new Map());
  await sw.evento('install');
  const dela = sw.feito.pedidos.filter(r => typeof r !== 'string'); assert.equal(dela.length, casca.length); assert.ok(dela.every(r => r.cache === 'no-cache'), 'pergunta ao servidor por todo arquivo; o que não mudou não baixa de novo');
  assert.equal(sw.armazens.get(sw.versao).size, casca.length); assert.ok(sw.feito.pulou);
  await sw.evento('activate');
  assert.deepEqual(Array.from(sw.armazens.keys()).sort(), ['fotos-da-pessoa', sw.versao].sort()); assert.ok(sw.feito.assumiu);
});

test('service worker: a versão nova só recarrega abas da versão anterior, uma vez, e quando o app abre nela', async () => {
  const sw = montaSW('projeto-shape.netlify.app', async c => corpo(c)), foi = [], janela = (id, url) => ({id, url, navigate: async u => { foi.push(id + ' ' + u); }}); sw.armazens.set('shape-antiga', new Map());
  sw.janelas.push(janela('velha', sw.base + '?origem=atalho#treino')); await sw.evento('install'); await sw.evento('activate'); assert.deepEqual(foi, [], 'sozinha, a aba antiga continua');
  sw.janelas.push(janela('nova', sw.base)); await sw.evento('message', {data: {tipo: 'abri'}}); await sw.evento('message', {data: {tipo: 'abri'}});
  assert.deepEqual(foi, ['velha ' + sw.base + '?origem=atalho&versao=' + sw.versao + '#treino']);
  const primeira = montaSW('projeto-shape.netlify.app', async c => corpo(c)); primeira.janelas.push(janela('unica', primeira.base)); await primeira.evento('install'); await primeira.evento('activate'); await primeira.evento('message', {data: {tipo: 'abri'}});
  assert.equal(foi.length, 1, 'na primeira instalação ninguém recarrega');
});

test('service worker: quem abriu na versão nova só recebe a resposta depois que a aba antiga recarregou, mesmo que ela não deixe', async () => {
  const sw = montaSW('projeto-shape.netlify.app', async c => corpo(c)), passos = []; sw.armazens.set('shape-antiga', new Map()); const pede = () => sw.evento('message', {data: {tipo: 'abri'}, ports: [{postMessage: () => passos.push('resposta')}]});
  sw.janelas.push({id: 'velha', url: sw.base, navigate: () => new Promise(ok => setTimeout(() => { passos.push('recarregou'); ok(); }, 30))}, {id: 'presa', url: sw.base, navigate: async () => { throw new Error('não deixa'); }});
  await sw.evento('install'); await sw.evento('activate'); await pede(); assert.deepEqual(passos, ['recarregou', 'resposta']); await pede(); assert.equal(passos.length, 3, 'sem aba antiga responde na hora');
});

test('service worker: duas janelas novas abrindo juntas esperam a mesma recarga da aba antiga (rodada 8)', async () => {
  const sw = montaSW('projeto-shape.netlify.app', async c => corpo(c)), passos = []; sw.armazens.set('shape-antiga', new Map()); const pede = n => sw.evento('message', {data: {tipo: 'abri'}, ports: [{postMessage: () => passos.push('resposta ' + n)}]});
  sw.janelas.push({id: 'velha', url: sw.base, navigate: () => new Promise(ok => setTimeout(() => { passos.push('recarregou'); ok(); }, 30))});
  await sw.evento('install'); await sw.evento('activate'); await Promise.all([pede(1), pede(2)]); assert.equal(passos[0], 'recarregou', 'nenhuma abre antes de a antiga recarregar'); assert.equal(passos.length, 3);
});

// 13D1: quem reabria o app no instante da troca recebia a página da versão anterior e os arquivos da nova, e a tela parava em "Abrindo seu diário".
const VELHA = 'shape-202601010000', copiaVelha = () => ({[VELHA]: {'': {body: 'velha:/'}, 'js/app.js': {body: 'velha:/js/app.js'}}});
test('service worker: na troca de versão, cada página recebe só arquivos da versão dela (rodada 13)', async () => {
  const sw = montaSW('projeto-shape.netlify.app', async c => corpo(c), null, copiaVelha()); await sw.evento('install');
  const app = async id => (await sw.pede('js/app.js', {}, {clientId: id})).body;
  assert.equal(await app('velha'), 'velha:/js/app.js', 'o navegador manda pedidos à versão nova antes mesmo do activate');
  await sw.evento('activate'); assert.deepEqual(Array.from(sw.armazens.keys()), [sw.versao], 'a cópia velha sai do aparelho');
  assert.equal(await app('velha'), 'velha:/js/app.js', 'e a página que nasceu dela continua inteira');
  assert.equal((await sw.pede('js/novo.js', {}, {clientId: 'velha'})).body, 'rede:/js/novo.js', 'o que a versão velha não tinha segue o caminho de sempre');
  assert.equal((await sw.pede('', {mode: 'navigate'}, {clientId: '', resultingClientId: 'nova'})).body, 'rede:/'); assert.equal(await app('nova'), 'rede:/js/app.js');
  assert.equal(await app(''), 'rede:/js/app.js', 'pedido sem página conhecida: versão nova');
});

test('service worker: a página que abriu inteira na versão anterior durante a troca vai para a nova, uma vez só (rodada 13)', async () => {
  const sw = montaSW('projeto-shape.netlify.app', async c => corpo(c), null, copiaVelha()), foi = [], j = (id, url) => ({id, url, navigate: async u => { foi.push(id + ' ' + u); }}), abri = source => sw.evento('message', {data: {tipo: 'abri'}, source});
  await sw.evento('install'); await abri(j('velha', sw.base)); assert.deepEqual(foi, ['velha ' + sw.base + '?versao=' + sw.versao]);
  await abri(j('velha', sw.base + '?versao=' + sw.versao)); assert.equal(foi.length, 1, 'endereço já marcado não recarrega de novo');
  await sw.pede('', {mode: 'navigate'}, {resultingClientId: 'nova'}); await abri(j('nova', sw.base)); assert.equal(foi.length, 1, 'página da própria versão fica');
});

test('service worker: sem troca em curso, em prévia, com cópia mais nova ou em navegador que não diz qual página nasceu, tudo como antes (rodada 13)', async () => {
  const dela = async (host, tinha, antes) => { const sw = montaSW(host, async c => corpo(c), null, tinha); await sw.evento('install'); if (antes) await antes(sw); return (await sw.pede('js/app.js', {}, {clientId: 'x'})).body; }, site = 'projeto-shape.netlify.app';
  assert.equal(await dela(site), 'rede:/js/app.js'); assert.equal(await dela('deploy-preview-7--' + site, copiaVelha()), 'rede:/js/app.js');
  assert.equal(await dela(site, {'shape-209901010000': {'js/app.js': {body: 'futura'}}}), 'rede:/js/app.js', 'a versão em uso nunca entrega arquivo da que ainda está baixando');
  assert.equal(await dela(site, copiaVelha(), sw => sw.pede('', {mode: 'navigate'})), 'rede:/js/app.js', 'iPhone antes do iOS 16');
});

test('service worker: se um arquivo da casca falha, a versão nova não instala (a anterior continua valendo)', async () => {
  const sw = montaSW('projeto-shape.netlify.app', async c => c === '/js/app.js' ? {ok: false} : corpo(c));
  await assert.rejects(sw.evento('install')); assert.equal(sw.feito.pulou, false);
});

test('service worker: um tropeço da rede no meio da descida não joga a versão nova fora', async () => {
  let caiu = 0; const sw = montaSW('projeto-shape.netlify.app', async c => { if (c === '/js/app.js' && caiu++ < 2) throw new Error('rede'); return corpo(c); });
  await sw.evento('install'); assert.ok(sw.feito.pulou); assert.equal(sw.armazens.get(sw.versao).size, casca.length);
});

test('service worker: se outra versão foi publicada durante a descida, esta não assume com arquivos das duas', async () => {
  const sw = montaSW('projeto-shape.netlify.app', async c => c === '/sw.js' ? {body: "const VERSAO = 'shape-209901010000'; const CASCA = [];"} : corpo(c), null, copiaVelha());
  await assert.rejects(sw.evento('install')); assert.equal(sw.feito.pulou, false); assert.deepEqual(Array.from(sw.armazens.keys()), [VELHA], 'a cópia pela metade não fica no aparelho');
  const pagina = montaSW('projeto-shape.netlify.app', async c => c === '/sw.js' ? {body: '<html>entre na rede do hotel'} : corpo(c)); await pagina.evento('install'); assert.ok(pagina.feito.pulou, 'resposta que não é o sw.js não conta');
  assert.equal(ler('sw.js').split("const VERSAO = '").length, 2, 'a VERSAO aparece uma vez só: quem publica troca por ela e não pode acertar outra linha');
  const igual = montaSW('projeto-shape.netlify.app', async c => c === '/sw.js' ? {body: ler('sw.js')} : corpo(c)); await igual.evento('install'); assert.ok(igual.feito.pulou);
  const semResposta = montaSW('projeto-shape.netlify.app', async c => { if (c === '/sw.js') throw new Error('rede'); return corpo(c); }); await semResposta.evento('install'); assert.ok(semResposta.feito.pulou, 'sem resposta, vale o que já desceu');
});

test('service worker: com o app fechado, o lembrete que chega e a conferência periódica procuram versão nova', async () => {
  let buscas = 0; const sw = montaSW('projeto-shape.netlify.app', async c => corpo(c), {registration: {showNotification: async () => {}, update: async () => { buscas++; throw new Error('sem rede'); }}});
  await sw.evento('push', {data: {json: () => ({tipo: 'treino_do_dia', titulo: 'x'})}}); assert.equal(buscas, 1); await sw.evento('periodicsync', {tag: 'versao'}); assert.equal(buscas, 2, 'e a falha não derruba nada');
});

test('service worker: arquivo ou texto vindo do menu Compartilhar abre o app no lugar certo', async () => {
  const sw = montaSW('projeto-shape.netlify.app', async c => corpo(c)), manda = async campos => { let r; const f = new FormData(); for (const k in campos) f.append(k, campos[k]); sw.ouv.fetch({request: {url: sw.base + 'receber', method: 'POST', formData: async () => f}, respondWith: p => { r = p; }}); return (await r).headers.get('location'); };
  assert.equal(await manda({arquivo: new File(['Date,Weight'], 'treinos é.csv', {type: 'text/csv'})}), sw.base + '#recebido');
  const guardado = Array.from(sw.armazens.get('recebidos').values())[0]; assert.equal(await guardado.text(), 'Date,Weight'); assert.equal(decodeURIComponent(guardado.headers.get('X-Nome')), 'treinos é.csv');
  assert.equal(await manda({texto: 'peso 82,5'}), sw.base + '#anotar=peso%2082%2C5'); assert.equal(await manda({}), sw.base);
});

test('service worker no site publicado: responde da cópia guardada, sem rede, inclusive navegação e atalhos', async () => {
  let fora = false; const sw = montaSW('projeto-shape.netlify.app', async c => { if (fora) throw new Error('sem rede'); return corpo(c); });
  await sw.evento('install'); const n = sw.feito.pedidos.length; fora = true;
  assert.equal((await sw.pede('js/app.js')).body, 'rede:/js/app.js');
  assert.equal((await sw.pede('?origem=atalho#treino', {mode: 'navigate'})).body, 'rede:/');
  assert.equal((await sw.pede('qualquer/caminho', {mode: 'navigate'})).body, 'rede:/', 'navegação sempre recebe a página do app');
  assert.equal(sw.feito.pedidos.length, n, 'nada foi à rede');
  await assert.rejects(sw.pede('telas/celular-hoje.png'), 'arquivo fora da casca e sem rede falha, em vez de devolver a página no lugar');
  assert.equal(await sw.pede('js/app.js', {method: 'POST'}), undefined, 'só GET passa pelo service worker');
  assert.equal(await sw.pede('https://abc.supabase.co/rest/v1/tb_serie'), undefined, 'o banco nunca passa pelo service worker');
});

test('service worker em prévia de pull request: a rede vem primeiro e a cópia guardada vale quando ela cai', async () => {
  let fora = false, v = 1; const sw = montaSW('deploy-preview-7--projeto-shape.netlify.app', async c => { if (fora) throw new Error('sem rede'); return {body: 'v' + v + c}; });
  await sw.evento('install'); v = 2;
  assert.equal((await sw.pede('js/app.js')).body, 'v2/js/app.js', 'envio novo na mesma prévia aparece sem trocar a VERSAO');
  fora = true;
  assert.equal((await sw.pede('js/app.js')).body, 'v2/js/app.js'); assert.equal((await sw.pede('', {mode: 'navigate'})).body, 'v1/');
});

test('service worker: informa a versão quando a página pergunta', () => {
  const sw = montaSW('projeto-shape.netlify.app', async c => corpo(c)); let resp;
  sw.ouv.message({data: {tipo: 'versao'}, ports: [{postMessage: m => { resp = m; }}]});
  assert.equal(resp.versao, sw.versao);
  assert.doesNotThrow(() => sw.ouv.message({data: null, ports: []}));
});

// ---------- núcleo: um "aparelho" de mentira (memória do navegador, documento e Supabase) ----------
const REF = 'abcxyz', CFG = {url: 'https://' + REF + '.supabase.co', chave: 'sb_publishable_teste'}, UID = '11111111-1111-4111-8111-111111111111';
const sessao = () => ({access_token: 'a', refresh_token: 'r', expires_at: 1, user: {id: UID, email: 'pessoa@exemplo.invalid'}});
function aparelho(guardado, o) {
  o = o || {};
  const ouv = {}, docOuv = {}, auth = {cb: null, pendurado: null, envios: []};
  const g = {console, URL, setTimeout: (f, ms) => setTimeout(f, ms).unref(), clearTimeout, crypto: globalThis.crypto,      // unref: a fila tenta de novo para sempre e não pode segurar o teste
    location: {hash: o.hash || '', search: ''},
    localStorage: {getItem: k => (k in guardado ? guardado[k] : null), setItem: (k, v) => { if (o.cheio) throw new Error('QuotaExceededError'); guardado[k] = String(v); }, removeItem: k => { delete guardado[k]; }},
    document: {visibilityState: 'visible', addEventListener: (t, f) => { docOuv[t] = f; }}, addEventListener: (t, f) => { ouv[t] = f; }};
  const tabela = t => ({upsert: linhas => ({select: async () => { if (o.semRede) return {error: {message: 'Failed to fetch'}}; auth.envios.push({t, linhas}); return {data: linhas, error: null}; }}), select: () => { const q = {in: () => q, order: () => q, range: async () => o.semRede ? {error: {message: 'Failed to fetch'}} : {data: [], error: null}}; return q; }, delete: () => ({match: async () => ({error: null})})});
  g.supabase = {createClient: () => ({from: tabela, auth: {
    getSession: () => o.getSession ? o.getSession() : new Promise(ok => { auth.pendurado = ok; }),   // por padrão fica pendurado, como sem rede e com o token vencido
    onAuthStateChange: f => { auth.cb = f; }, signOut: async () => {}}})};
  vm.createContext(g);
  for (const f of ['semente', 'nucleo']) vm.runInContext(ler('js/' + f + '.js'), g, {filename: 'site/js/' + f + '.js'});
  return {g, N: g.N, auth, some: () => { g.document.visibilityState = 'hidden'; docOuv.visibilitychange({type: 'visibilitychange'}); }, fecha: () => ouv.pagehide({type: 'pagehide'})};
}
const comPrazo = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('demorou mais de ' + ms + ' ms')), ms).unref())]);

test('offline: com login guardado o app abre na hora, sem esperar o Supabase, e continua aberto quando a rede não confirma', async () => {
  const guardado = {['sb-' + REF + '-auth-token']: JSON.stringify(sessao()), ['ps2:c:' + UID]: JSON.stringify({tb_perfil: [{usuario_id: UID, altura_cm: 180}]})};
  const a = aparelho(guardado);
  await comPrazo(a.N.iniciar(CFG), 500);
  assert.equal(a.N.logado, true); assert.equal(a.N.uid, UID); assert.equal(a.N.email, 'pessoa@exemplo.invalid');
  assert.equal(a.N.linhas('tb_perfil')[0].altura_cm, 180, 'os dados guardados no aparelho estão à mão');
  a.auth.cb('INITIAL_SESSION', null);      // é o que a biblioteca avisa depois de ~25 s tentando renovar o token sem rede
  assert.equal(a.N.logado, true, 'falha de rede não derruba o login');
  a.auth.cb('TOKEN_REFRESHED', Object.assign(sessao(), {access_token: 'novo'}));
  assert.equal(a.N.logado, true); assert.equal(a.N.linhas('tb_perfil').length, 1);
});

test('offline: saída de verdade (SIGNED_OUT) derruba o login; sem login guardado o app espera o Supabase', async () => {
  const guardado = {['sb-' + REF + '-auth-token']: JSON.stringify(sessao())};
  const a = aparelho(guardado); await a.N.iniciar(CFG);
  let avisos = 0; a.N.ouvir(t => { if (t === 'auth') avisos++; });
  delete guardado['sb-' + REF + '-auth-token']; a.auth.cb('SIGNED_OUT', null);
  assert.equal(a.N.logado, false); assert.equal(avisos, 1);

  const b = aparelho({}, {getSession: async () => ({data: {session: null}, error: null})}); await b.N.iniciar(CFG);
  assert.equal(b.N.logado, false);
  const c = aparelho({}, {getSession: async () => ({data: {session: sessao()}, error: null})}); await c.N.iniciar(CFG);
  assert.equal(c.N.uid, UID);
});

test('offline: link de redefinição de senha no endereço não é atropelado pelo login guardado', async () => {
  let chamou = false;
  const a = aparelho({['sb-' + REF + '-auth-token']: JSON.stringify(sessao())}, {hash: '#access_token=x&type=recovery', getSession: async () => { chamou = true; return {data: {session: sessao()}, error: null}; }});
  await a.N.iniciar(CFG); assert.ok(chamou, 'com link no endereço, quem decide a sessão é o Supabase');
});

test('offline: registro feito e app fechado em seguida continua lá ao reabrir, na fila para subir', async () => {
  const guardado = {['sb-' + REF + '-auth-token']: JSON.stringify(sessao())};
  const a = aparelho(guardado, {semRede: true}); await a.N.iniciar(CFG);
  a.N.grava('tb_medicao', {medicao_id: 'm1', indicador_id: 'peso_kg', data_medicao: '2026-12-28', valor: 81.4, registrada_em: '2026-12-28T10:00:00Z'});
  assert.equal(JSON.parse(guardado['ps2:c:' + UID] || '{}').tb_medicao, undefined, 'a gravação normal espera 0,9 s (por isso o teste)');
  a.some();                                 // a pessoa bloqueia o celular ou troca de app logo depois de anotar
  assert.equal(JSON.parse(guardado['ps2:c:' + UID]).tb_medicao[0].valor, 81.4, 'ao sair de vista grava na hora');

  const b = aparelho(guardado, {semRede: true}); await b.N.iniciar(CFG);      // o sistema encerrou o app; a pessoa abre de novo, ainda sem rede
  assert.equal(b.N.linhas('tb_medicao')[0].valor, 81.4); assert.equal(b.N.pendentes(), 1);
  b.N.grava('tb_medicao', {medicao_id: 'm2', indicador_id: 'peso_kg', data_medicao: '2026-12-29', valor: 81.1, registrada_em: '2026-12-29T10:00:00Z'});
  b.fecha();                                // fechar a aba também grava
  assert.equal(JSON.parse(guardado['ps2:c:' + UID]).tb_medicao.length, 2);

  const c = aparelho(guardado); await c.N.iniciar(CFG);                        // a rede voltou
  assert.equal(c.N.pendentes(), 2); await c.N.enviar();
  assert.equal(c.N.pendentes(), 0); assert.deepEqual(c.auth.envios.map(e => e.linhas.length), [2]);
});

test('offline: memória do aparelho cheia vira aviso, não silêncio', async () => {
  const a = aparelho({}, {cheio: true}); await a.N.iniciar({});
  let cheio = 0; a.N.ouvir(t => { if (t === 'cheio') cheio++; });
  a.N.grava('tb_medicao', {medicao_id: 'm1', indicador_id: 'peso_kg', data_medicao: '2026-12-28', valor: 80, registrada_em: '2026-12-28T10:00:00Z'});
  a.some(); assert.ok(cheio >= 1);
});

// ---------- botões dos lembretes de água e de dormir ----------
// Guardado do navegador, só com o que o service worker usa: duas gavetas e uma transação que termina quando os pedidos acabam.
function guardadoFalso(gavetas) {
  const pedido = (v, fim) => { const r = {}; queueMicrotask(() => { if (r.onsuccess) r.onsuccess({target: {result: v}}); fim(); }); return r; };
  return {open: () => { const r = {}; queueMicrotask(() => { r.result = {close() {}, transaction() { const t = {}; let abertos = 0; const fim = () => { if (!--abertos) setTimeout(() => t.oncomplete(), 0); }, p = v => { abertos++; return pedido(v, fim); };
    t.objectStore = n => ({get: k => p(gavetas[n][k]), add: v => { gavetas[n].push(v); return p(); }}); return t; }}; r.onsuccess(); }); return r; }};
}
async function comAvisos(ajustes) {
  const mostrados = [], recados = [], abertas = [], g = {fila: [], ajustes}, sw = montaSW('shape.exemplo', async () => ({}), {indexedDB: ajustes && guardadoFalso(g), registration: {showNotification: async (t, o) => { mostrados.push(Object.assign({titulo: t}, o)); }}, clientes: {openWindow: async u => { abertas.push(u); }}});
  const toca = action => sw.evento('notificationclick', {action, notification: {tag: 'agua_tarde', data: {tela: 'dia'}, close() {}}}), chega = a => sw.evento('push', {data: {json: () => a}}); return {sw, mostrados, recados, abertas, g, toca, chega};
}
test('lembrete de água: os botões usam os copos da pessoa e anotam com o app fechado, na conta certa', async () => {
  const a = await comAvisos({uid: 'conta-a', copos: [300, 750, 1000]}); await a.chega({tipo: 'agua_tarde', titulo: 'Hora da água', corpo: 'x', tela: 'dia'});
  assert.deepEqual(a.mostrados[0].actions.map(x => [x.action, x.title]), [['agua:300', '+300 ml'], ['agua:750', '+750 ml']]);
  await a.toca('agua:750'); assert.equal(a.g.fila.length, 1); const x = a.g.fila[0]; assert.deepEqual([x.tipo, x.ml, x.uid], ['agua', 750, 'conta-a']); assert.ok(Math.abs(Date.now() - x.em) < 2000); assert.equal(a.abertas.length, 0, 'o app não abre'); assert.match(a.mostrados[1].titulo, /Anotado: \+750 ml/); assert.equal(a.mostrados[1].silent, true); assert.equal(a.mostrados[1].tag, 'agua_tarde');
  await a.toca(''); assert.deepEqual(a.abertas, ['./#dia'], 'tocar no aviso, fora dos botões, abre o dia');
});
test('lembrete de dormir tem um botão só; os outros avisos, nenhum', async () => {
  const a = await comAvisos({uid: 'conta-a'}); await a.chega({tipo: 'dormir', titulo: 'x'}); assert.deepEqual(Array.from(a.mostrados[0].actions, x => x.action), ['deitar']); await a.toca('deitar'); assert.equal(a.g.fila[0].tipo, 'deitar');
  await a.chega({tipo: 'treino_do_dia', titulo: 'x'}); assert.equal(a.mostrados.at(-1).actions, undefined); await a.chega({tipo: 'agua_manha', titulo: 'x'}); assert.deepEqual(Array.from(a.mostrados.at(-1).actions, x => x.action), ['agua:200', 'agua:500']);
});
test('lembrete sem conta anotada ou sem guardado sai sem botões, e botão que não consegue gravar abre o app', async () => {
  for (const aj of [{}, null]) { const a = await comAvisos(aj); await a.chega({tipo: 'agua_manha', titulo: 'Hora da água'}); assert.equal(a.mostrados.length, 1); assert.equal(a.mostrados[0].actions, undefined); await a.toca('agua:200'); assert.deepEqual(a.abertas, ['./#dia']); assert.equal(a.g.fila.length, 0); }
});
