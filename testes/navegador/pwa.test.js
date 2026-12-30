// PWA no navegador de verdade (Chromium): abrir e registrar sem internet com o service worker, versão nova,
// instalação guiada por aparelho, tela acesa, compartilhar e o cartão "Aplicativo" dos Ajustes.
// Nada sai da máquina: qualquer pedido para fora é barrado. ?sw=1 liga o service worker fora de https.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
const {PRIMEIRO, monta} = require('./conta');
const {ler, contaNova} = require('../apoio');

const VERSAO = /const VERSAO = '([^']+)'/.exec(ler('sw.js'))[1];
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1';
const ANDROID_FIREFOX = 'Mozilla/5.0 (Android 15; Mobile; rv:140.0) Gecko/140.0 Firefox/140.0';
let nav; const abertos = [];
test.before(async () => { nav = await chromium.launch(); });
test.afterEach(async () => { for (const f of abertos.splice(0)) await f(); });      // fecha página e servidor mesmo quando o teste falha
test.after(async () => { await nav.close(); });

// Modo demonstração (config vazio servido pelo próprio servidor, porque o service worker busca os arquivos por conta própria).
// `estado.sw` troca o sw.js no meio do teste, para simular uma publicação nova; `estado.arq` troca outros arquivos.
// Aqui na máquina o sw.js busca a rede primeiro; publicado(versao) é ele como no site, respondendo sempre da cópia guardada.
const publicado = v => ler('sw.js').replace(VERSAO, v).replace(/const REDE_PRIMEIRO = [^;]+;/, 'const REDE_PRIMEIRO = false;');
async function abre(o) {
  o = Object.assign({demo: true, sw: false, ua: undefined, antes: null, guardado: null}, o);
  const estado = {sw: o.publicado ? publicado(VERSAO) : null, arq: {}}, srv = await iniciar(p => p === '/js/config.js' && o.demo ? 'window.CONFIG = {};' : p === '/sw.js' ? estado.sw : estado.arq[p]);
  Object.assign(estado.arq, o.arq);
  const ctx = await nav.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR', userAgent: o.ua}), pag = await ctx.newPage(), fora = [], erros = [];
  pag.on('pageerror', e => erros.push(e.message));
  await ctx.route('**/*', r => { const u = new URL(r.request().url()); if (u.hostname === '127.0.0.1') return r.continue(); fora.push(u.hostname); return r.abort(); });
  if (o.guardado) await ctx.addInitScript(g => { for (const k in g) if (localStorage.getItem(k) == null) localStorage.setItem(k, g[k]); }, o.guardado);
  if (o.antes) await ctx.addInitScript(o.antes);
  const url = srv.url + (o.sw ? '?sw=1' : '');
  await pag.goto(url);
  abertos.push(async () => { await ctx.close(); await srv.fechar(); });
  return {ctx, pag, fora, erros, estado, url};
}
async function cadastra(pag) {
  await pag.waitForSelector(PRIMEIRO);
  await monta(pag, {peso_kg: 82.5, peso_meta_kg: 76, altura_cm: 178, data_nascimento: '1995-06-15'}); await pag.waitForFunction(() => window.T.perfil() && document.querySelector('#app .hero .titulo'));
}
const vai = async (pag, aba) => { await pag.evaluate(a => { location.hash = a; }, aba); await pag.waitForFunction(a => window.__app.E.tab === a, aba); };
const swPronto = pag => pag.waitForFunction(() => navigator.serviceWorker.controller && window.PWA._est.versao);

test('sem internet: o app instalado abre, mostra as fontes próprias e guarda o que for registrado', async () => {
  const t = await abre({sw: true}); await cadastra(t.pag); await swPronto(t.pag);
  await t.ctx.setOffline(true); await t.pag.reload();
  await t.pag.waitForSelector('#app .hero .titulo');
  assert.equal(await t.pag.evaluate(() => document.fonts.ready.then(() => document.fonts.check('600 40px "Barlow Semi Condensed"') && document.fonts.check('16px "Barlow"'))), true, 'as fontes vêm do próprio app');
  await t.pag.fill('#h-peso_kg', '81.9'); await t.pag.locator('#h-peso_kg').blur();
  await vai(t.pag, 'treino'); await t.pag.waitForSelector('#app .card');
  // bloqueou o celular logo depois de anotar (antes dos 0,9 s da gravação normal) e o sistema encerrou o app
  await t.pag.evaluate(() => { Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => 'hidden'}); document.dispatchEvent(new Event('visibilitychange')); });
  const outra = await t.ctx.newPage(); await outra.goto(t.url + '#corpo');      // abriu de novo, ainda sem rede
  await outra.waitForFunction(() => /81,9/.test(document.querySelector('#app').textContent));
  assert.deepEqual(t.fora, [], 'nenhum pedido para fora da máquina (nem fontes)'); assert.deepEqual(t.erros, []);
});

test('sem internet com conta: login guardado e vencido abre o app com os dados do aparelho, e o registro entra na fila', async () => {
  const g = contaNova(), uid = '22222222-2222-4222-8222-222222222222', ref = /https:\/\/([a-z0-9]+)\./.exec(ler('js/config.js'))[1], cache = {};
  g.N.ORDEM.forEach(tb => { cache[tb] = g.N.linhas(tb).map(r => Object.assign({}, r, 'usuario_id' in r ? {usuario_id: uid} : {})); });
  const guardado = {['sb-' + ref + '-auth-token']: JSON.stringify({access_token: 'vencido', refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 1, user: {id: uid, email: 'pessoa@exemplo.invalid', aud: 'authenticated', role: 'authenticated'}}), ['ps2:c:' + uid]: JSON.stringify(cache)};
  const t = await abre({demo: false, sw: true, guardado});
  await t.pag.waitForSelector('#app .hero .titulo', {timeout: 5000});        // antes: ~25 s parado e depois a tela de login
  assert.equal(await t.pag.locator('#l-email').count(), 0, 'não caiu na tela de login');
  await t.pag.fill('#h-peso_kg', '79.5'); await t.pag.locator('#h-peso_kg').blur();
  await t.pag.waitForFunction(u => Object.keys(JSON.parse(localStorage.getItem('ps2:p:' + u) || '{}')).length >= 1, uid);
  await vai(t.pag, 'ajustes');
  assert.match(await t.pag.locator('#pwa-cartao').textContent(), /1 registro aguardando envio/);
  assert.ok(t.fora.length && t.fora.every(h => h.endsWith('.supabase.co')), 'só o banco é procurado lá fora, e o teste barra');
});

test('versão nova: no meio do uso aparece a faixa e a pessoa escolhe a hora; Ajustes mostra a versão', async () => {
  const t = await abre({sw: true}); await cadastra(t.pag); await swPronto(t.pag);
  await vai(t.pag, 'ajustes');
  assert.match(await t.pag.locator('#pwa-cartao').textContent(), /Uso sem internet.*Pronto/s);
  assert.match(await t.pag.locator('#pwa-cartao').textContent(), /Publicada em \d\d\/\d\d\/\d{4}/);
  await t.pag.click('[data-pwa="buscar"]'); await t.pag.waitForFunction(() => /já está na versão mais recente/.test(document.querySelector('#toast').textContent));
  assert.equal(await t.pag.locator('#novo').isHidden(), true);
  t.estado.sw = ler('sw.js').replace(VERSAO, 'shape-209901010000');           // saiu uma publicação
  await t.pag.click('[data-pwa="buscar"]');
  await t.pag.waitForSelector('#novo:not([hidden])'); await t.pag.waitForSelector('#pwa-cartao [data-pwa="atualizar"]');
  await t.pag.evaluate(() => { window.__mesmaPagina = true; });
  await t.pag.click('#novo [data-pwa="atualizar"]');
  await t.pag.waitForFunction(() => !window.__mesmaPagina && window.PWA && window.PWA._est.versao === 'shape-209901010000');
  assert.equal(await t.pag.locator('#novo [data-pwa="atualizar"]').count(), 0);
  assert.deepEqual(await t.pag.evaluate(() => caches.keys()), ['shape-209901010000'], 'a cópia da versão antiga foi apagada');
});

test('versão nova: quem acabou de abrir o app e ainda não tocou em nada recebe a versão nova sem precisar fazer nada', async () => {
  const t = await abre({sw: true}); await cadastra(t.pag); await swPronto(t.pag);
  t.estado.sw = ler('sw.js').replace(VERSAO, 'shape-209901020000');
  await t.pag.reload();                       // abre o app: o navegador confere o sw.js e baixa a versão nova por trás
  await t.pag.waitForFunction(() => window.PWA && window.PWA._est.versao === 'shape-209901020000', null, {timeout: 15000});
  assert.equal(await t.pag.locator('#novo [data-pwa="atualizar"]').count(), 0, 'já está na versão nova: nada a pedir');
});

test('troca de versão como no site: a página aberta na versão anterior segue recebendo os arquivos dela, e a nova só os novos (rodada 13)', async () => {
  const t = await abre({sw: true, publicado: true, arq: {'/tema.css': '/* antiga */'}}); await cadastra(t.pag); await swPronto(t.pag); const tema = p => p.evaluate(() => fetch('tema.css').then(r => r.text()));
  assert.equal(await tema(t.pag), '/* antiga */'); t.estado.arq['/tema.css'] = '/* nova */'; t.estado.sw = publicado('shape-209901050000');
  await vai(t.pag, 'ajustes'); await t.pag.click('[data-pwa="buscar"]'); await t.pag.waitForSelector('#novo:not([hidden])');
  for (let i = 0; i < 100 && (await t.pag.evaluate(() => caches.keys())).length > 1; i++) await t.pag.waitForTimeout(50);
  assert.deepEqual(await t.pag.evaluate(() => caches.keys()), ['shape-209901050000'], 'a cópia antiga já saiu do aparelho'); assert.equal(await tema(t.pag), '/* antiga */');
  const nova = await t.ctx.newPage(); await nova.goto(t.url); await nova.waitForFunction(() => window.PWA && window.PWA._est.versao === 'shape-209901050000'); assert.equal(await tema(nova), '/* nova */'); assert.deepEqual(t.erros, []);
});

// A página da versão anterior com o app.js novo: aqui, o index.html sem um dos arquivos.
const MISTURA = ler('index.html').replace('<script src="js/aluno.js"></script>', '');
const guardadoDe = p => p.evaluate(() => JSON.stringify(Object.keys(localStorage).filter(k => /^ps2:[cp]/.test(k)).sort().map(k => [k, localStorage.getItem(k)])));
test('página de uma versão com arquivos de outra: abre de novo sozinha, uma vez, na mesma tela e com tudo o que foi anotado', async () => {
  const t = await abre(); await cadastra(t.pag); await t.pag.evaluate(() => { N.grava('tb_medicao', {medicao_id: N.U.uuid(), indicador_id: 'peso_kg', data_medicao: N.U.addDias(N.U.hoje(), -3), valor: 81.3, registrada_em: N.U.agora()}); });
  await vai(t.pag, 'corpo'); await t.pag.waitForTimeout(1200); let n = 0; Object.defineProperty(t.estado.arq, '/index.html', {get: () => (++n === 1 ? MISTURA : null)});
  await t.pag.reload(); await t.pag.waitForFunction(() => window.__app && window.T.perfil()); assert.equal(n, 2, 'recarregou uma vez');
  assert.equal(await t.pag.evaluate(() => __app.E.tab), 'corpo'); assert.ok(await t.pag.evaluate(() => N.linhas('tb_medicao').some(r => r.valor === 81.3)));
  assert.equal(await t.pag.evaluate(() => sessionStorage.getItem('ps2:meio')), null, 'numa próxima troca pode abrir de novo'); assert.deepEqual(t.erros, []);
});

test('página de uma versão com arquivos de outra que não se resolve: nunca recarrega em laço, mostra o botão e não mexe no guardado', async () => {
  const t = await abre(); await cadastra(t.pag); await t.pag.waitForTimeout(1200); const antes = await guardadoDe(t.pag); let n = 0, ruim = true; Object.defineProperty(t.estado.arq, '/index.html', {get: () => { n++; return ruim ? MISTURA : null; }});
  await t.pag.reload(); await t.pag.waitForSelector('#app .btn'); await t.pag.waitForTimeout(1500); assert.equal(n, 2, 'uma recarga só'); assert.equal(await guardadoDe(t.pag), antes); assert.match(await t.pag.locator('#app').textContent(), /O que você anotou está guardado/);
  await t.pag.click('#app .btn'); await t.pag.waitForSelector('#app .btn'); await t.pag.waitForTimeout(800); assert.equal(n, 3, 'o toque abre uma vez, sem voltar a recarregar sozinho');
  ruim = false; await t.pag.click('#app .btn'); await t.pag.waitForFunction(() => window.__app && window.T.perfil()); assert.deepEqual(t.erros, []);
});

test('página de uma versão com arquivos de outra, sem internet: a cópia guardada abre de novo com o registro que ainda não subiu', async () => {
  const t = await abre({sw: true, publicado: true}); await cadastra(t.pag); await swPronto(t.pag); await t.ctx.setOffline(true);
  await t.pag.evaluate(() => { N.grava('tb_medicao', {medicao_id: N.U.uuid(), indicador_id: 'peso_kg', data_medicao: N.U.addDias(N.U.hoje(), -3), valor: 81.3, registrada_em: N.U.agora()}); }); await t.pag.waitForTimeout(1200);
  // a página misturada devolve a certa à cópia guardada, como a troca que termina logo depois
  await t.pag.evaluate(async ruim => { const c = await caches.open(window.PWA._est.versao), boa = await (await c.match('./')).text(), tipo = {headers: {'Content-Type': 'text/html; charset=utf-8'}}; localStorage.setItem('teste:boa', boa); await c.put('./', new Response(ruim, tipo)); },
    MISTURA.replace('<body>', '<body><script>sessionStorage.setItem("teste:vezes", +(sessionStorage.getItem("teste:vezes") || 0) + 1); caches.keys().then(async k => (await caches.open(k[0])).put("./", new Response(localStorage.getItem("teste:boa"), {headers: {"Content-Type": "text/html; charset=utf-8"}})));</script>'));
  await t.pag.reload(); await t.pag.waitForFunction(() => window.__app && window.T.perfil()); assert.equal(await t.pag.evaluate(() => sessionStorage.getItem('teste:vezes')), '1', 'passou pela mistura');
  assert.ok(await t.pag.evaluate(() => N.linhas('tb_medicao').some(r => r.valor === 81.3))); assert.deepEqual(t.erros, []);
});

test('versão nova aberta em outra aba: a que ficou na anterior recarrega sem perder o que foi anotado, e só uma vez', async () => {
  const t = await abre({sw: true}); await cadastra(t.pag); await swPronto(t.pag); await t.pag.evaluate(() => { window.__mesmaPagina = true; });
  t.estado.sw = ler('sw.js').replace(VERSAO, 'shape-209901030000'); await vai(t.pag, 'ajustes'); await t.pag.click('[data-pwa="buscar"]'); await t.pag.waitForSelector('#novo:not([hidden])');
  await t.pag.waitForTimeout(500); assert.equal(await t.pag.evaluate(() => window.__mesmaPagina), true, 'sozinha, a aba espera a pessoa escolher a hora');
  await t.ctx.setOffline(true); await vai(t.pag, 'corpo'); await t.pag.evaluate(() => { N.grava('tb_medicao', {medicao_id: N.U.uuid(), indicador_id: 'peso_kg', data_medicao: N.U.addDias(N.U.hoje(), -3), valor: 81.3, registrada_em: N.U.agora()}); });
  const nova = await t.ctx.newPage(); await nova.goto(t.url); await nova.waitForFunction(() => window.PWA && window.PWA._est.versao === 'shape-209901030000');
  await t.pag.waitForFunction(() => !window.__mesmaPagina && window.PWA && window.PWA._est.versao === 'shape-209901030000' && N.linhas('tb_medicao').some(r => r.valor === 81.3)); assert.equal(await t.pag.locator('#novo [data-pwa="atualizar"]').count(), 0);
  await t.pag.evaluate(() => { window.__mesmaPagina = true; }); await nova.evaluate(() => { window.__mesmaPagina = true; }); const outra = await t.ctx.newPage(); await outra.goto(t.url); await outra.waitForFunction(() => window.PWA && window.PWA._est.versao); await outra.waitForTimeout(500);
  for (const p of [t.pag, nova]) assert.equal(await p.evaluate(() => window.__mesmaPagina), true, 'abas da mesma versão não recarregam'); assert.deepEqual(t.erros, []);
});

test('versão nova aberta em outra aba no meio do treino: ela só lê o guardado depois que a antiga saiu, e a antiga volta para o treino', async () => {
  const t = await abre({sw: true}); await cadastra(t.pag); await swPronto(t.pag); await vai(t.pag, 'treino');
  await t.pag.evaluate(() => { const m = __app.materializa(N.U.hoje(), T.treinos()[0].treino_id), h = new Date().toISOString(); N.grava('tb_sessao', Object.assign({}, m.sessao, {iniciada_em: h})); N.grava('tb_serie', Object.assign({}, m.itens[0].series[0], {carga_kg: 20, repeticoes: 10, concluida_em: h})); });
  t.estado.sw = ler('sw.js').replace(VERSAO, 'shape-209901040000'); await t.pag.evaluate(async () => { await (await navigator.serviceWorker.getRegistration()).update(); }); await t.pag.waitForFunction(() => window.PWA._est.versao === 'shape-209901040000');
  await t.pag.evaluate(() => { window.__mesmaPagina = true; addEventListener('pagehide', () => localStorage.setItem('teste:saiu', '1')); });
  const nova = await t.ctx.newPage(); await nova.addInitScript(() => { const le = Storage.prototype.getItem; Storage.prototype.getItem = function (k) { if (/^ps2:c:/.test(k) && window.__depois == null) window.__depois = le.call(this, 'teste:saiu') === '1'; return le.call(this, k); }; });
  await nova.goto(t.url); await nova.waitForFunction(() => window.T && window.T.perfil()); assert.equal(await nova.evaluate(() => window.__depois), true, 'leu depois que a aba antiga guardou tudo');
  await t.pag.waitForFunction(() => !window.__mesmaPagina && window.T && window.T.perfil()); assert.equal(await t.pag.evaluate(() => __app.E.tab), 'treino'); assert.equal(await t.pag.evaluate(() => location.search + location.hash), '?sw=1#treino');
  assert.equal(await t.pag.evaluate(() => N.linhas('tb_serie').filter(x => x.concluida_em).length), 1); assert.deepEqual(t.erros, []);
});

test('instalar no Android e no computador: o botão aparece quando o navegador oferece e some depois de instalar', async () => {
  const t = await abre(); await cadastra(t.pag);
  assert.equal(await t.pag.locator('#pwa-convite').isHidden(), true, 'sem oferta do navegador não há convite na tela Hoje');
  await vai(t.pag, 'ajustes'); assert.match(await t.pag.locator('#pwa-cartao .pwa-passos').textContent(), /ícone de instalar/);
  await vai(t.pag, 'hoje');
  await t.pag.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__pediu = (window.__pediu || 0) + 1; }; e.userChoice = Promise.resolve({outcome: 'accepted'}); window.dispatchEvent(e); });
  await t.pag.waitForSelector('#pwa-convite [data-pwa="instalar"]');
  await vai(t.pag, 'ajustes'); assert.equal(await t.pag.locator('#pwa-cartao [data-pwa="instalar"]').count(), 1);
  await t.pag.click('#pwa-cartao [data-pwa="instalar"]'); assert.equal(await t.pag.evaluate(() => window.__pediu), 1);
  await t.pag.evaluate(() => window.dispatchEvent(new Event('appinstalled')));
  await t.pag.waitForFunction(() => /Instalado/.test(document.querySelector('#pwa-cartao .pill').textContent));
  await vai(t.pag, 'hoje'); assert.equal(await t.pag.locator('#pwa-convite').isHidden(), true);
  assert.deepEqual(t.erros, []);
});

test('o estado da instalação muda sem apagar o que a pessoa está digitando', async () => {
  const t = await abre(); await t.pag.waitForSelector(PRIMEIRO); await t.pag.click('[data-a="in-pula"]');
  await t.pag.fill('#i-peso', '82.5'); await t.pag.fill('#i-meta', '76');
  await t.pag.evaluate(() => { const e = new Event('beforeinstallprompt'); e.prompt = () => {}; e.userChoice = new Promise(() => {}); window.dispatchEvent(e); window.dispatchEvent(new Event('appinstalled')); });
  await t.pag.locator('#i-meta').blur(); await t.pag.waitForTimeout(200);
  assert.equal(await t.pag.inputValue('#i-peso'), '82.5'); assert.equal(await t.pag.inputValue('#i-meta'), '76');
});

test('instalar no iPhone: passo a passo do Safari na tela Hoje, e "Entendi" não volta a mostrar', async () => {
  const t = await abre({ua: IPHONE}); await cadastra(t.pag);
  const txt = await t.pag.locator('#pwa-convite').textContent();
  assert.match(txt, /Compartilhar/); assert.match(txt, /Adicionar à Tela de Início/); assert.equal(await t.pag.locator('#pwa-convite [data-pwa="instalar"]').count(), 0);
  assert.ok(await t.pag.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), 'o passo a passo cabe na tela');
  await t.pag.click('#pwa-convite [data-pwa="depois"]'); assert.equal(await t.pag.locator('#pwa-convite').isHidden(), true);
  await t.pag.reload(); await t.pag.waitForFunction(() => window.T && window.T.perfil() && document.querySelector('#pwa-convite')); assert.equal(await t.pag.locator('#pwa-convite').isHidden(), true);
  await vai(t.pag, 'ajustes'); assert.match(await t.pag.locator('#pwa-cartao .pwa-passos').textContent(), /Adicionar à Tela de Início/, 'nos Ajustes o passo a passo continua à mão');
});

test('instalar em navegador sem botão próprio (Firefox no Android): os Ajustes ensinam pelo menu', async () => {
  const t = await abre({ua: ANDROID_FIREFOX}); await cadastra(t.pag);
  assert.equal(await t.pag.locator('#pwa-convite').isHidden(), true);
  await vai(t.pag, 'ajustes'); assert.match(await t.pag.locator('#pwa-cartao .pwa-passos').textContent(), /três pontinhos.*Adicionar à tela inicial/s);
});

test('tela acesa: o interruptor dos Ajustes liga e desliga a preferência que o treino respeita', async () => {
  const t = await abre({antes: () => { Object.defineProperty(navigator, 'wakeLock', {configurable: true, value: {request: async () => { const x = new EventTarget(); x.release = async () => {}; return x; }}}); }}); await cadastra(t.pag);
  await vai(t.pag, 'ajustes');
  assert.equal(await t.pag.getAttribute('[data-pwa="tela"]', 'aria-checked'), 'true'); await t.pag.click('[data-pwa="tela"]');
  assert.equal(await t.pag.getAttribute('[data-pwa="tela"]', 'aria-checked'), 'false');
  assert.equal(await t.pag.evaluate(() => JSON.parse(localStorage.getItem('ps2:prefs')).telaAcesa), false);
  await t.pag.reload(); await t.pag.waitForSelector('[data-pwa="tela"]');
  assert.equal(await t.pag.getAttribute('[data-pwa="tela"]', 'aria-checked'), 'false', 'a escolha fica guardada');
  await t.pag.click('[data-pwa="tela"]'); assert.equal(await t.pag.evaluate(() => window.__app.prefs.telaAcesa), true);
  assert.deepEqual(t.erros, []);
  const s = await abre({antes: () => { delete Navigator.prototype.wakeLock; }}); await cadastra(s.pag);
  await vai(s.pag, 'ajustes'); assert.equal(await s.pag.locator('[data-pwa="tela"]').count(), 0, 'aparelho sem o recurso não mostra o interruptor');
});

test('compartilhar: o relatório sai pelo menu do aparelho; onde não há menu, o botão nem aparece', async () => {
  const t = await abre({antes: () => { Object.defineProperty(navigator, 'share', {configurable: true, value: async d => { window.__enviado = d; }}); }}); await cadastra(t.pag);
  await vai(t.pag, 'evolucao'); await t.pag.click('[data-a="ev-sec"][data-v="relatorio"]'); await t.pag.click('#app [data-pwa="compartilhar"]');
  const d = await t.pag.evaluate(() => window.__enviado);
  assert.match(d.title, /Relatório/); assert.ok(d.text.length > 80, 'o texto do relatório foi junto');
  const s = await abre({antes: () => { Object.defineProperty(navigator, 'share', {configurable: true, value: undefined}); }}); await cadastra(s.pag);
  await vai(s.pag, 'evolucao'); await s.pag.click('[data-a="ev-sec"][data-v="relatorio"]'); assert.equal(await s.pag.locator('#app [data-pwa="compartilhar"]').count(), 0); assert.equal(await s.pag.locator('#app [data-a="copiar"]').count(), 1);
});

test('atalhos do ícone: cada endereço do manifesto abre direto na aba certa', async () => {
  const t = await abre(); await cadastra(t.pag);
  for (const a of JSON.parse(ler('manifest.webmanifest')).shortcuts) {
    const pag = await t.ctx.newPage(); await pag.goto(new URL(a.url, t.url).href); const aba = {agua: 'hoje', anotar: 'hoje'}[a.url.split('#')[1]] || a.url.split('#')[1];
    await pag.waitForFunction(x => window.__app && window.__app.E.tab === x && document.querySelector('#app .hero, #app .col'), aba);
    await pag.close();
  }
});

// ---------- atualização: a versão nova entra antes de a antiga agir, na volta ao app e sem atrapalhar ----------
const SEIS_H = 6 * 3600000;
// Anota, em cada abertura, a versão dos arquivos que chegou a ligar o núcleo (ler e gravar os dados).
const ANOTA_LIGADAS = () => { let n; Object.defineProperty(window, 'N', {configurable: true, get: () => n, set: v => { n = v; const i = v.iniciar; v.iniciar = function () { const l = JSON.parse(sessionStorage.getItem('ligadas') || '[]'); l.push(window.LOTE || 'antiga'); sessionStorage.setItem('ligadas', JSON.stringify(l)); return i.apply(this, arguments); }; }}); };
const ligadas = p => p.evaluate(() => JSON.parse(sessionStorage.getItem('ligadas')));
const publica = (t, v, mais) => { t.estado.arq['/js/semente.js'] = ler('js/semente.js') + '\nwindow.LOTE = "nova";'; t.estado.sw = publicado(v) + (mais || ''); };
const envelhece = p => p.evaluate(h => { const x = JSON.parse(localStorage.getItem('ps2:pwa') || '{}'); x.conferiu = Date.now() - h; localStorage.setItem('ps2:pwa', JSON.stringify(x)); }, SEIS_H + 1000);
const some = (p, ms) => p.evaluate(async ms => { const v = x => { Object.defineProperty(document, 'visibilityState', {configurable: true, get: () => x}); document.dispatchEvent(new Event('visibilitychange')); }; v('hidden'); window.PWA._est.saiu = Date.now() - ms; v('visible'); }, ms).catch(() => {});      // a página pode recarregar no meio
async function comNova(v) { const t = await abre({sw: true, publicado: true}); await cadastra(t.pag); await swPronto(t.pag); publica(t, v); await vai(t.pag, 'ajustes'); await t.pag.click('[data-pwa="buscar"]'); await t.pag.waitForSelector('#novo:not([hidden])'); await t.pag.evaluate(() => { window.__mesmaPagina = true; }); return t; }
const mesma = p => p.evaluate(() => !!window.__mesmaPagina);

test('abrir depois de horas: a versão nova entra antes de a antiga ler ou gravar qualquer coisa', async () => {
  const t = await abre({sw: true, publicado: true, antes: ANOTA_LIGADAS}); await cadastra(t.pag); await swPronto(t.pag);
  publica(t, 'shape-209901060000'); await envelhece(t.pag); await t.pag.evaluate(() => sessionStorage.removeItem('ligadas'));
  await t.pag.goto('about:blank'); await t.pag.goto(t.url + '#corpo'); await t.pag.waitForFunction(() => window.LOTE === 'nova' && window.__app && window.__app.E.tab === 'corpo' && window.T.perfil());
  assert.deepEqual(await ligadas(t.pag), ['nova'], 'as regras da versão antiga nem ligaram'); assert.deepEqual(t.erros, []);
});

test('abrir depois de horas com a descida lenta: diz que está atualizando, e dá para abrir assim mesmo', async () => {
  const t = await abre({sw: true, publicado: true}); await cadastra(t.pag); await swPronto(t.pag);
  publica(t, 'shape-209901070000', "\nself.addEventListener('install', e => e.waitUntil(new Promise(ok => setTimeout(ok, 5000))));"); await envelhece(t.pag); await t.pag.reload();
  await t.pag.waitForSelector('[data-pwa="abrir-ja"]'); assert.match(await t.pag.locator('#app').textContent(), /Atualizando o app/);
  await t.pag.click('[data-pwa="abrir-ja"]'); await t.pag.waitForFunction(() => window.T.perfil() && document.querySelector('#app .hero .titulo')); assert.equal(await t.pag.evaluate(() => window.LOTE), undefined);
  await t.pag.evaluate(() => { window.__mesmaPagina = true; }); await t.pag.waitForFunction(() => window.PWA && (window.PWA._est.nova || !window.__mesmaPagina), null, {timeout: 15000});
  await t.pag.waitForTimeout(1500); assert.equal(await mesma(t.pag), true, 'quem escolheu abrir não é recarregado no meio do uso'); assert.equal(await t.pag.locator('#novo [data-pwa="atualizar"]').isVisible(), true, 'a faixa oferece a troca');
});

test('abrir depois de horas com a rede travada: espera pouco e abre', async () => {
  const t = await abre({sw: true, publicado: true}); await cadastra(t.pag); await swPronto(t.pag); await envelhece(t.pag);
  await t.ctx.addInitScript(() => { ServiceWorkerRegistration.prototype.update = () => new Promise(() => {}); });
  const ini = Date.now(); await t.pag.reload(); await t.pag.waitForFunction(() => window.T.perfil() && document.querySelector('#app .hero .titulo')); assert.ok(Date.now() - ini < 5000, 'levou ' + (Date.now() - ini));
  const outra = Date.now(); await t.pag.reload(); await t.pag.waitForFunction(() => window.T.perfil() && document.querySelector('#app .hero .titulo')); assert.ok(Date.now() - outra < 1900, 'a abertura seguinte não espera de novo: ' + (Date.now() - outra));
});

test('versão nova pronta: quem sai do app e volta já encontra a nova, na mesma tela', async () => {
  const t = await comNova('shape-209901080000'); await some(t.pag, 5000); await t.pag.waitForTimeout(300); assert.equal(await mesma(t.pag), true, 'uma olhada rápida em outro app não recarrega');
  await some(t.pag, 61000); await t.pag.waitForFunction(() => !window.__mesmaPagina && window.LOTE === 'nova' && window.__app && window.__app.E.tab === 'ajustes');
});

test('versão nova pronta: não recarrega sozinha com treino em andamento nem com campo por salvar, e "Depois" tira a faixa', async () => {
  const t = await comNova('shape-209901090000');
  await t.pag.evaluate(() => { const i = document.createElement('input'); i.id = 'rascunho'; document.querySelector('#app').append(i); i.value = 'digitado'; }); await some(t.pag, 61000); await t.pag.waitForTimeout(300); assert.equal(await mesma(t.pag), true, 'campo digitado');
  await t.pag.evaluate(() => { document.querySelector('#rascunho').remove(); window.T.sessoesDoDia = () => [{iniciada_em: 'x', concluida_em: null}]; }); await some(t.pag, 61000); await t.pag.waitForTimeout(300); assert.equal(await mesma(t.pag), true, 'treino em andamento');
  await t.pag.click('#novo [data-pwa="adiar"]'); assert.equal(await t.pag.locator('#novo').isHidden(), true); assert.equal(await t.pag.locator('#pwa-cartao [data-pwa="atualizar"]').count(), 1, 'nos Ajustes continua à mão');
});

test('versão nova pronta: quem monta um plano ou escolhe opções sem salvar volta ao app e encontra tudo como deixou (rodada 17)', async () => {
  const t = await comNova('shape-209901120000'), volta = async o => { await some(t.pag, 61000); await t.pag.waitForTimeout(300); assert.equal(await mesma(t.pag), true, o); };
  await vai(t.pag, 'plano'); await t.pag.evaluate(() => { window.ED.abrir(); window.__app.render(true); }); await t.pag.waitForSelector('#ed-n-0'); const n = await t.pag.evaluate(() => window.__app.E.ui.ed.d.treinos.length);
  await t.pag.locator('[data-a="ed-t-add"]').first().click(); await volta('plano no editor'); assert.equal(await t.pag.evaluate(() => window.__app.E.ui.ed.d.treinos.length), n + 1);
  await t.pag.evaluate(() => { window.ED.fecha(); window.__app.render(true); });
  for (const [html, muda] of [['<select id="x17"><option>a<option>b</select>', 'selectedIndex=1'], ['<input type="radio" id="x17">', 'checked=true'], ['<input type="range" id="x17" max="10" value="0">', 'value=7'], ['<textarea id="x17">já redesenhado com o texto</textarea>', 'dispatchEvent(new Event("input",{bubbles:true}))']]) {
    await t.pag.evaluate(([h, m]) => { document.querySelector('#app').insertAdjacentHTML('beforeend', h); new Function('document.querySelector("#x17").' + m)(); }, [html, muda]); await volta(html); await t.pag.evaluate(() => document.querySelector('#x17').remove());
  }
  await t.pag.evaluate(() => document.querySelector('#app').insertAdjacentHTML('beforeend', '<select><option>a<option>b</select><select><option>a<option selected>b</select>'));
  await some(t.pag, 61000); await t.pag.waitForFunction(() => !window.__mesmaPagina && window.LOTE === 'nova');      // sem nada por salvar, a troca segue sozinha
});

test('versão nova pronta: conta nova no meio das perguntas não volta para a primeira; sem resposta nenhuma, atualiza (rodada 17)', async () => {
  for (const responde of [true, false]) {
    const t = await abre({sw: true, publicado: true}); await t.pag.waitForSelector(PRIMEIRO); await swPronto(t.pag);
    await t.pag.locator('.in-topo').click(); if (responde) await t.pag.locator('[data-a="in-r"]').first().click();
    publica(t, responde ? 'shape-209901130000' : 'shape-209901140000'); await t.pag.evaluate(() => { window.__mesmaPagina = true; return navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => {}); }); await t.pag.waitForFunction(() => window.PWA._est.nova);
    await some(t.pag, 61000);
    if (responde) { await t.pag.waitForTimeout(300); assert.equal(await mesma(t.pag), true); assert.equal(await t.pag.evaluate(() => window.__app.E.ui.ini.passo), 'nivel'); }
    else await t.pag.waitForFunction(() => !window.__mesmaPagina && window.LOTE === 'nova');
  }
});

test('depois de atualizar: a faixa conta o que mudou, uma vez; quem acabou de chegar não vê', async () => {
  const t = await abre({sw: true, publicado: true}); await cadastra(t.pag); await swPronto(t.pag); await t.pag.waitForFunction(() => JSON.parse(localStorage.getItem('ps2:pwa')).vista); assert.equal(await t.pag.locator('#novo').isHidden(), true);
  t.estado.arq['/js/novidades.js'] = 'window.NOVIDADES = [{em: "209901100000", itens: ["Coisa nova <1>"]}, {em: "202001010000", itens: ["Coisa velha"]}];'; publica(t, 'shape-209901100000');
  await envelhece(t.pag); await t.pag.reload(); await t.pag.waitForSelector('#novo [data-pwa="novidades"]'); await t.pag.click('#novo [data-pwa="novidades"]');
  const txt = await t.pag.locator('#pwa-nov').textContent(); assert.match(txt, /Coisa nova <1>/); assert.equal(await t.pag.evaluate(() => document.activeElement.id), 'pwa-nov-t', 'a janela abre no começo da lista, não no botão do fim'); assert.ok(!/Coisa velha/.test(txt)); await t.pag.click('#pwa-nov [data-pwa="fechar"]'); assert.equal(await t.pag.locator('#novo').isHidden(), true);
  await t.pag.reload(); await swPronto(t.pag); await t.pag.waitForTimeout(1200); assert.equal(await t.pag.locator('#novo').isHidden(), true, 'não volta');
  await vai(t.pag, 'ajustes'); await t.pag.click('#pwa-cartao [data-pwa="novidades"]'); assert.match(await t.pag.locator('#pwa-nov').textContent(), /Coisa velha/, 'nos Ajustes ficam as anteriores também'); assert.deepEqual(t.erros, []);
});

test('depois de atualizar com treino em andamento: a faixa do que mudou espera a próxima abertura', async () => {
  const t = await abre({sw: true, publicado: true}); await cadastra(t.pag); await swPronto(t.pag); await t.pag.waitForFunction(() => JSON.parse(localStorage.getItem('ps2:pwa')).vista);
  await t.pag.evaluate(() => { const h = N.U.hoje(); window.TR.materializa(h, N.linhas('tb_treino')[0].treino_id); N.grava('tb_sessao', Object.assign({}, N.linhas('tb_sessao').find(x => x.data_sessao === h), {iniciada_em: N.U.agora()})); }); await t.pag.waitForTimeout(1200);
  t.estado.arq['/js/novidades.js'] = 'window.NOVIDADES = [{em: "209901110000", itens: ["Coisa nova"]}];'; publica(t, 'shape-209901110000'); await envelhece(t.pag); await t.pag.reload(); await t.pag.waitForFunction(() => window.LOTE === 'nova' && window.__app && window.T.perfil());
  await t.pag.waitForTimeout(1500); assert.equal(await t.pag.locator('#novo').isHidden(), true); assert.notEqual(await t.pag.evaluate(() => JSON.parse(localStorage.getItem('ps2:pwa')).vista), 'shape-209901110000', 'fica para depois');
});

// ---------- instalar e receber ----------
const TEL = 'Mozilla/5.0 (Linux; Android 15; SM-S921B) AppleWebKit/537.36 (KHTML, like Gecko) ';
test('instalar: link aberto dentro do WhatsApp ou do Instagram manda para o navegador; Samsung e iPhone têm o passo deles', async () => {
  const w = await abre({ua: TEL.replace('SM-S921B', 'SM-S921B; wv') + 'Version/4.0 Chrome/143.0.0.0 Mobile Safari/537.36 Instagram 400.0'}); await cadastra(w.pag); assert.match(await w.pag.locator('#pwa-convite').textContent(), /Abrir no Chrome/);
  const s = await abre({ua: TEL + 'SamsungBrowser/29.0 Chrome/140.0.0.0 Mobile Safari/537.36'}); await cadastra(s.pag); await s.pag.waitForSelector('#pwa-convite:not([hidden])'); assert.match(await s.pag.locator('#pwa-convite').textContent(), /Tela inicial/);
  const i = await abre({ua: IPHONE}); await cadastra(i.pag); assert.match(await i.pag.locator('#pwa-convite').textContent(), /entre com a sua conta/);
});

const compartilha = (p, nome, val) => p.evaluate(([nome, val]) => { const f = document.createElement('form'), i = document.createElement('input'); f.method = 'post'; f.action = 'receber'; f.enctype = 'multipart/form-data'; i.name = nome; f.append(i); if (nome === 'arquivo') { i.type = 'file'; const d = new DataTransfer(); d.items.add(new File([val], 'strong.csv', {type: 'text/csv'})); i.files = d.files; } else i.value = val; document.body.append(f); f.submit(); }, [nome, val]);
const PLANILHA = 'Date,Workout Name,Duration,Exercise Name,Set Order,Weight,Reps,Distance,Seconds,Notes,Workout Notes,RPE\n2026-12-01 18:00:00,Peito,1h,Bench Press (Barbell),1,60,8,0,0,,,\n';
test('Compartilhar para o Shape: planilha abre a prévia da importação e texto vai para a anotação do dia', async () => {
  const t = await abre({sw: true}); await cadastra(t.pag); await swPronto(t.pag);
  await compartilha(t.pag, 'arquivo', PLANILHA);
  await t.pag.waitForSelector('#dd-janela[open]'); assert.match(await t.pag.locator('#dd-janela').textContent(), /Importar do Strong/);
  assert.equal(await t.pag.evaluate(async () => (await (await caches.open('recebidos')).keys()).length), 0, 'o arquivo não fica guardado');
  await compartilha(t.pag, 'texto', 'peso 82,1'); await t.pag.waitForFunction(() => { const e = document.querySelector('#rd-txt'); return e && e.value === 'peso 82,1'; }); assert.deepEqual(t.erros, []);
});

test('Compartilhar para o Shape: a versão nova que chega em seguida, sem toque nenhum, não leva embora a planilha nem a frase (rodada 17)', async () => {
  const chega = async (t, v) => { publica(t, v); comSw(t); await t.pag.evaluate(() => { window.__mesmaPagina = true; return navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => {}); }).catch(() => {}); await t.pag.waitForFunction(() => window.PWA && (window.PWA._est.nova || window.LOTE === 'nova'), null, {timeout: 15000}); await t.pag.waitForTimeout(500); };
  const comSw = t => { t.estado.sw = t.estado.sw.replace(/'\.\/#/g, "'./?sw=1#"); };      // aqui na máquina a página só acompanha a versão com ?sw=1
  const t = await abre({sw: true, publicado: true}); comSw(t); await cadastra(t.pag); await t.pag.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => {})); await t.pag.waitForTimeout(1500); await t.pag.reload(); await swPronto(t.pag);
  await compartilha(t.pag, 'arquivo', PLANILHA); await t.pag.waitForSelector('#dd-janela[open]'); await swPronto(t.pag); await chega(t, 'shape-209901150000');
  assert.equal(await t.pag.locator('#dd-janela[open]').count(), 1, 'a prévia continua aberta'); assert.equal(await mesma(t.pag), true);
  await compartilha(t.pag, 'texto', 'peso 82,1'); await t.pag.waitForFunction(() => (document.querySelector('#rd-txt') || {}).value === 'peso 82,1'); await swPronto(t.pag); await chega(t, 'shape-209901160000');
  assert.equal(await t.pag.inputValue('#rd-txt'), 'peso 82,1'); assert.equal(await mesma(t.pag), true); assert.deepEqual(t.erros, []);
});

test('Compartilhar para o Shape: app fechado antes da prévia não deixa a planilha guardada no aparelho (rodada 17)', async () => {
  const t = await abre({sw: true}); await cadastra(t.pag); await swPronto(t.pag);
  await t.pag.evaluate(async v => { const f = new FormData(); f.append('arquivo', new File([v], 'strong.csv')); await fetch('receber', {method: 'POST', body: f}); }, PLANILHA); assert.equal(await t.pag.evaluate(() => caches.has('recebidos')), true);
  await t.pag.goto('about:blank'); await t.pag.goto(t.url); await t.pag.waitForFunction(() => window.T && window.T.perfil() && document.querySelector('#app .hero .titulo'));
  await t.pag.waitForTimeout(700); assert.equal(await t.pag.evaluate(() => caches.has('recebidos')), false); assert.equal(await t.pag.locator('#dd-janela[open]').count(), 0); assert.deepEqual(t.erros, []);
});
