// Telas de convite e de conta num navegador de verdade, com o Supabase trocado por um de mentira
// (supabase-falso.js): o teste nunca fala com o banco real nem cria conta de verdade.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');

const FALSO = fs.readFileSync(path.join(__dirname, 'supabase-falso.js'), 'utf8');
let srv, nav;
test.before(async () => { srv = await iniciar(); nav = await chromium.launch(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

// cfg monta a situação: {dono, logado, email, convites, contas, erroReset...} (ver supabase-falso.js).
async function abre(cfg, aba) {
  const ctx = await nav.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR', serviceWorkers: 'block'});
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], {origin: srv.url.slice(0, -1)});
  const pag = await ctx.newPage(), erros = [], fora = [];
  pag.on('pageerror', e => erros.push(e.message));
  pag.on('console', m => { if (m.type() === 'error') erros.push(m.text()); });
  await ctx.route('**/*', r => {
    const u = new URL(r.request().url());
    if (u.hostname === '127.0.0.1') return u.pathname === '/vendor/supabase.js' ? r.fulfill({contentType: 'application/javascript', body: FALSO}) : r.continue();
    if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return r.fulfill({contentType: 'text/css', body: ''});
    fora.push(u.hostname); return r.abort();
  });
  await pag.addInitScript(c => { window.__CFG = c; }, cfg || {});
  await pag.goto(srv.url + '#' + (aba || 'ajustes'));
  return {ctx, pag, erros, fora};
}
const falso = pag => pag.evaluate(() => ({chamadas: window.__FALSO.chamadas, clientes: window.__FALSO.clientes}));
const rpcs = async (pag, nome) => (await falso(pag)).chamadas.filter(c => c.tipo === 'rpc' && c.nome === nome);
const cadastros = async pag => (await falso(pag)).chamadas.filter(c => c.tipo === 'signUp');
const cartao = pag => pag.locator('section.card', {has: pag.locator('h2', {hasText: 'Convidar pessoas'})});
const aviso = (pag, re) => pag.waitForFunction(r => new RegExp(r, 'i').test(document.querySelector('#toast').textContent), re.source);
const criar = pag => pag.click('form[data-form="convidar"] button[type="submit"]');
const semTransbordo = pag => pag.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test('conta dona cria a conta de outra pessoa sem e-mail e sem sair da própria', async () => {
  const {ctx, pag, erros, fora} = await abre({});
  await cartao(pag).waitFor();
  assert.match(await cartao(pag).textContent(), /Ninguém convidado ainda/);

  await pag.fill('#cv-email', 'Ana@Exemplo.Invalid');
  await criar(pag);
  await aviso(pag, /senha provisória/);
  assert.equal((await rpcs(pag, 'fn_convidar')).length, 0, 'sem senha, nada vai para o banco');

  await pag.fill('#cv-senha', 'treino123');
  await criar(pag);
  const linha = cartao(pag).locator('.lista .item', {hasText: 'ana@exemplo.invalid'});
  await linha.waitFor();
  const {chamadas, clientes} = await falso(pag), su = chamadas.filter(c => c.tipo === 'signUp');
  assert.equal((await rpcs(pag, 'fn_convidar')).length, 1, 'o e-mail é liberado antes do cadastro');
  assert.deepEqual(su.map(c => [c.email, c.password, c.principal]), [['ana@exemplo.invalid', 'treino123', false]], 'cadastro com a senha digitada, por um cliente à parte');
  const cad = clientes.pop(); assert.equal(clientes.filter(c => c.persistSession).length, 1, 'só o cliente da conta aberta guarda sessão');
  assert.equal(cad.persistSession, false, 'o cliente do cadastro não guarda sessão no aparelho');
  assert.ok(cad.storageKey && clientes.every(c => c.storageKey !== cad.storageKey), 'o cliente do cadastro usa outra chave de armazenamento');
  assert.ok(chamadas.some(c => c.tipo === 'signOut' && !c.principal), 'a sessão provisória da conta nova é encerrada');
  assert.ok(!chamadas.some(c => c.tipo === 'signOut' && c.principal), 'a conta dona continua logada');
  assert.match(await linha.textContent(), /já entrou/);
  assert.equal(await linha.locator('button', {hasText: 'Nova senha'}).count(), 1);

  await cartao(pag).locator('button', {hasText: 'Copiar acesso'}).click();
  const copiado = await pag.evaluate(() => navigator.clipboard.readText());
  for (const parte of [srv.url, 'ana@exemplo.invalid', 'treino123']) assert.ok(copiado.includes(parte), 'o acesso copiado leva ' + parte);

  await pag.fill('#cv-email', 'ana@exemplo.invalid'); await pag.fill('#cv-senha', 'outra123');
  await criar(pag);
  await aviso(pag, /já tem conta/);
  assert.equal((await cadastros(pag)).length, 1, 'e-mail que já tem conta não é cadastrado de novo');

  await pag.evaluate(() => { window.__FALSO.falhaCadastro = 'email rate limit exceeded'; });
  await pag.fill('#cv-email', 'bia@exemplo.invalid'); await pag.fill('#cv-senha', 'bia12345');
  await criar(pag);
  await aviso(pag, /Muitas tentativas/);
  assert.equal(await pag.inputValue('#cv-email'), 'bia@exemplo.invalid', 'se o cadastro falhar, o formulário fica como estava');
  assert.equal(await pag.inputValue('#cv-senha'), 'bia12345');

  await pag.click('#tabs a[href="#hoje"]');
  await pag.waitForFunction(() => location.hash === '#hoje');
  await pag.click('.topo .eng');
  await cartao(pag).waitFor();
  assert.equal(await cartao(pag).locator('button', {hasText: 'Copiar acesso'}).count(), 0, 'ao sair da aba, a senha provisória some da tela');
  assert.ok(!(await pag.locator('#app').textContent()).includes('treino123'));
  assert.ok(await semTransbordo(pag), 'a tela de Ajustes passa da largura da tela do celular');
  assert.deepEqual(erros, [], 'erros no console');
  assert.deepEqual(fora, [], 'pedidos para fora');
  await ctx.close();
});

test('conta dona libera e-mail, tira convite, define senha nova e troca a própria senha', async () => {
  const {ctx, pag, erros} = await abre({convites: ['ana@exemplo.invalid'], contas: ['dona@exemplo.invalid', 'ana@exemplo.invalid']});
  await cartao(pag).waitFor();

  await pag.fill('#cv-email', 'Caio@Exemplo.Invalid');
  await cartao(pag).locator('button', {hasText: 'Só liberar o e-mail'}).click();
  const caio = cartao(pag).locator('.lista .item', {hasText: 'caio@exemplo.invalid'});
  await caio.waitFor();
  assert.match(await caio.textContent(), /aguardando/);
  assert.equal((await cadastros(pag)).length, 0, 'só liberar não cadastra ninguém');
  await caio.locator('button', {hasText: 'Tirar'}).click();
  await caio.waitFor({state: 'detached'});
  assert.deepEqual((await rpcs(pag, 'fn_desconvidar')).map(c => c.args), [{p_email: 'caio@exemplo.invalid'}]);

  const ana = cartao(pag).locator('.lista .item', {hasText: 'ana@exemplo.invalid'});
  assert.equal(await ana.locator('button', {hasText: 'Tirar'}).count(), 0, 'quem já entrou não tem botão Tirar');
  await ana.locator('button', {hasText: 'Nova senha'}).click();
  await pag.fill('#cv-nova', 'volta123');
  await pag.click('form[data-form="cv-senha"] button[type="submit"]');
  await aviso(pag, /Senha nova salva/);
  assert.deepEqual((await rpcs(pag, 'fn_redefinir_senha')).map(c => c.args), [{p_email: 'ana@exemplo.invalid', p_senha: 'volta123'}]);
  assert.equal(await pag.locator('form[data-form="cv-senha"]').count(), 0, 'o formulário de senha fecha depois de salvar');

  await pag.fill('#ct-senha', 'minha-nova-1');
  await pag.click('form[data-form="trocar-senha"] button[type="submit"]');
  await aviso(pag, /Senha alterada/);
  const up = (await falso(pag)).chamadas.filter(c => c.tipo === 'updateUser');
  assert.deepEqual(up.map(c => [c.principal, c.dados.password]), [[true, 'minha-nova-1']], 'a troca vale para quem está logado');
  assert.ok(await semTransbordo(pag));
  assert.deepEqual(erros, [], 'erros no console');
  await ctx.close();
});

test('conta convidada não vê o cartão de convites, mas troca a própria senha', async () => {
  const {ctx, pag, erros} = await abre({dono: false, uid: '00000000-0000-4000-8000-000000000002', email: 'ana@exemplo.invalid'});
  await pag.waitForSelector('form[data-form="trocar-senha"]');
  await pag.waitForFunction(() => window.__FALSO.chamadas.some(c => c.nome === 'fn_sou_dono'));
  await pag.waitForTimeout(300);
  assert.equal(await cartao(pag).count(), 0);
  assert.equal((await rpcs(pag, 'fn_convites')).length, 0, 'quem não é dona nem pede a lista');
  assert.deepEqual(erros, [], 'erros no console');
  await ctx.close();
});

test('esqueci a senha, quando o e-mail não pode ser enviado, manda pedir uma senha nova à conta dona', async () => {
  const {ctx, pag, erros} = await abre({logado: false, erroReset: 'Email address not authorized'}, 'hoje');
  await pag.waitForSelector('form[data-form="login"]');
  await pag.fill('#l-email', 'ana@exemplo.invalid');
  await pag.locator('button', {hasText: 'Esqueci a senha'}).click();
  await pag.waitForFunction(() => /Peça uma senha nova ao dono do app/.test(document.querySelector('#l-msg').textContent));
  assert.deepEqual(erros, [], 'erros no console');
  await ctx.close();
});

// 31/12/2026: uma pessoa clicou dezenas de vezes em Entrar e Criar conta. Nada mostrava a espera, e o segundo erro saía igual ao primeiro.
const entrada = pag => pag.evaluate(() => ({msg: document.querySelector('#l-msg').textContent, presos: [...document.querySelectorAll('form[data-form="login"] .acoes button')].map(b => b.disabled)}));
const tentativas = async pag => (await falso(pag)).chamadas.filter(c => c.tipo === 'signIn' || c.tipo === 'signUp').map(c => c.tipo);
async function naEntrada(cfg, email) {
  const t = await abre(Object.assign({logado: false, espera: 400}, cfg), 'hoje');
  await t.pag.waitForSelector('form[data-form="login"]'); await t.pag.fill('#l-email', email || 'dona@exemplo.invalid'); await t.pag.fill('#l-senha', 'senha-errada');
  return t;
}

test('entrar mostra que está esperando, faz um pedido só e devolve os botões com o erro', async () => {
  const {ctx, pag, erros} = await naEntrada();
  for (let vez = 1; vez <= 2; vez++) {      // na segunda vez o erro anterior precisa sair da tela durante a espera
    await pag.press('#l-senha', 'Enter');
    assert.deepEqual(await entrada(pag), {msg: 'Entrando…', presos: [true, true, true]}, 'espera, vez ' + vez);
    await pag.press('#l-senha', 'Enter');
    await pag.waitForFunction(() => /incorretos/.test(document.querySelector('#l-msg').textContent));
    assert.deepEqual((await entrada(pag)).presos, [false, false, false], 'botões de volta, vez ' + vez);
    assert.equal((await tentativas(pag)).length, vez, 'Enter repetido na espera não manda outro pedido');
  }
  assert.ok(await pag.evaluate(() => { const m = document.querySelector('#l-msg'); return getComputedStyle(m).color !== getComputedStyle(document.querySelector('form[data-form="login"] .nota:not(#l-msg)')).color; }), 'o erro não tem a cor de uma nota comum');
  assert.deepEqual(erros, [], 'erros no console');
  await ctx.close();
});

test('criar conta com e-mail que já é usado manda entrar ou pedir a senha', async () => {
  const {ctx, pag, erros} = await naEntrada({calado: true});
  await pag.click('[data-a="criar-conta"]');
  assert.deepEqual(await entrada(pag), {msg: 'Criando a conta…', presos: [true, true, true]});
  await pag.waitForFunction(() => /Se você já tem conta, use Entrar com a sua senha/.test(document.querySelector('#l-msg').textContent));
  assert.deepEqual(await tentativas(pag), ['signUp', 'signIn']);
  assert.deepEqual((await entrada(pag)).presos, [false, false, false]);
  assert.deepEqual(erros, [], 'erros no console');
  await ctx.close();
});
