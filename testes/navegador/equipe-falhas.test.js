// Aluno e profissional quando algo dá errado no meio: banco que falha por um instante, resposta velha que chega depois, conta trocada, app fechado à força.
// Usa o banco de mentira de banco-equipe.js. "instante" é a falha que passa sozinha: o banco respondeu com erro, e não é falta de internet.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), {chromium} = require('playwright'), {iniciar} = require('./servidor'), {falso} = require('./banco-equipe');
let nav; test.before(async () => { nav = await chromium.launch(); }); test.after(async () => { await nav.close(); });
const abertos = []; test.afterEach(async () => { for (const f of abertos.splice(0).reverse()) await f(); });
const instante = {data: null, error: {code: '53300', message: 'sorry, too many clients already'}}, espera = ms => new Promise(ok => setTimeout(ok, ms));
const ate = async (f, oque) => { for (let i = 0; i < 80; i++) { if (await f()) return; await espera(50); } assert.fail('não aconteceu: ' + oque); };
// Troca a resposta de uma função do banco; devolve quem põe a de antes no lugar.
const falha = (b, nome, f) => { const antes = b.nuvem.o.rpc[nome]; b.nuvem.o.rpc[nome] = (a, u) => (f || (() => instante))(a, u, antes); return () => { b.nuvem.o.rpc[nome] = antes; }; };
const vezes = (b, nome) => b.nuvem.chamadas.filter(c => c[0] === nome).length, guardado = (p, k) => p.evaluate(x => JSON.parse(localStorage.getItem(x) || 'null'), k);
async function app(b, uid, o) {
  o = o || {}; const srv = await iniciar(b.nuvem.troca), ctx = await nav.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', serviceWorkers: 'block'}), erros = []; await b.nuvem.liga(ctx, uid);
  const abre = async hash => { const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept().catch(() => {})); await p.goto(srv.url + (hash || '')); return p; }, p = await abre(o.hash);
  abertos.push(async () => { await ctx.close(); await srv.fechar(); assert.deepEqual(erros, []); }); return {b, p, ctx, uid, abre};
}
const convida = async (b, prof, papel, nome) => (await b.chama(prof, 'fn_prof_convidar', {p_papel: papel, p_nome: nome || 'Lia Teste'})).data;
const aceita = async p => { await p.waitForSelector('#al-perms'); await p.click('[data-a="al-perms-todas"]'); await p.check('#al-leu'); await p.check('#al-idade'); await p.click('[data-a="al-aceita"]'); };
const quieto = p => p.waitForFunction(() => !N.pendentes() && N.estado.baixou);
const recarrega = async a => { await quieto(a.p); await a.p.reload(); await a.p.waitForSelector('#tabs:not([hidden])'); await a.p.waitForFunction(() => AL.conta().sabe && N.estado.baixou); };
// Aluno que já aceitou, já deu os números e pulou a ficha.
async function aluno(papel) {
  const b = falso(), prof = b.profissional(papel, 'Paula Nunes'), al = b.pessoa(), a = await app(b, al, {hash: '#convite-' + await convida(b, prof, papel)}), p = a.p; await aceita(p); await p.waitForSelector('#i-peso'); await p.fill('#i-peso', '70'); await p.fill('#i-altura', '168'); await p.fill('#i-nasc', '1994-05-10'); await p.selectOption('#i-sexo', 'feminino'); await p.click('form[data-form="inicio"] [type=submit]'); await p.waitForSelector('.al-ficha');
  while (!await p.locator('[data-a="al-hoje"]').count()) { await p.locator('[data-a="al-ficha-pula"]').click().catch(() => {}); await espera(60); } await p.click('[data-a="al-hoje"]'); await p.waitForSelector('#tabs:not([hidden])'); await quieto(p); return Object.assign(a, {prof, al});
}
const equipe = async p => { await p.evaluate(() => { location.hash = 'hoje'; }); await p.waitForFunction(() => __app.E.tab === 'hoje'); await p.evaluate(() => { location.hash = 'equipe'; }); await p.waitForFunction(() => __app.E.tab === 'equipe'); };
const naPessoa = async p => { await equipe(p); await p.click('[data-a="al-prof"]'); await p.waitForSelector('[data-a="al-perm"]'); }, ligado = (p, x) => p.getAttribute(`[data-a="al-perm"][data-p="${x}"]`, 'aria-checked'), toca = (p, x) => p.click(`[data-a="al-perm"][data-p="${x}"]`);
const entra = async (p, uid) => { await p.evaluate(() => N.sair()); await p.waitForFunction(() => !N.logado); await p.evaluate(u => N.entrar(u + '@exemplo.com', 'senha-de-teste'), uid); await p.waitForFunction(u => N.logado && N.uid === u, uid); };
const DIETA = {itens: [{tipo_refeicao_id: 'cafe', alimento_id: 'ovo_cozido', medida_id: 'g', quantidade: 100, ordem: 1}], metas: {kcal: 1900, proteina_g: 130}};
const publica = async (b, prof, al, titulo, kcal) => { const r = await b.chama(prof, 'fn_prescricao_salvar', {p_aluno: al, p_tipo: 'dieta', p_titulo: titulo, p_conteudo: Object.assign({}, DIETA, {metas: {kcal, proteina_g: 130}})}); await b.chama(prof, 'fn_prescricao_publicar', {p_id: r.data}); return r.data; };
const GUARDADA = {geral: {objetivo: 'hipertrofia'}, saude: {conte: 'Joelho operado'}};

test('ficha na entrada: se o banco falha ao abrir, o app não abre em branco nem apaga a guardada', async () => {
  const a = await aluno('treino'), {b, p, al} = a, n = b.profissional('dieta', 'Nina Reis'); b.B.fichas[al] = GUARDADA; const volta = falha(b, 'fn_ficha');
  await p.goto(p.url().split('#')[0] + '#convite-' + await convida(b, n, 'dieta')); await p.reload(); await aceita(p); await p.waitForSelector('[data-a="al-ficha-rele"]'); assert.equal(await p.locator('.al-ficha').count(), 0);
  volta(); await p.click('[data-a="al-ficha-rele"]'); await p.fill('#fi-comida-alergias', 'Leite'); await p.click('[data-a="al-ficha-segue"]'); await ate(() => (b.B.fichas[al].comida || {}).alergias === 'Leite', 'gravar a comida'); assert.equal(b.B.fichas[al].saude.conte, 'Joelho operado');
});
test('ficha em Minha equipe: sem resposta do banco não há o que salvar, e a guardada continua', async () => {
  const a = await aluno('treino'), {b, p, al} = a; b.B.fichas[al] = GUARDADA; const volta = falha(b, 'fn_ficha'); await recarrega(a); await equipe(p); await p.waitForSelector('#al-fi [data-a="al-rele"]'); assert.equal(await p.locator('[data-a="al-ficha"]').count(), 0);
  volta(); await p.click('#al-fi [data-a="al-rele"]'); await p.click('#al-fi [data-a="al-ficha"]'); assert.equal(await p.inputValue('#fi-saude-conte'), 'Joelho operado'); assert.deepEqual(b.B.fichas[al], GUARDADA);
});
test('ficha salva sem internet: ao reabrir vale a do aparelho, não a antiga do banco', async () => {
  const a = await aluno('treino'), {b, p, al} = a; b.B.fichas[al] = GUARDADA; await recarrega(a); await equipe(p); await p.click('#al-fi [data-a="al-ficha"]'); const volta = falha(b, 'fn_ficha_salvar'); await p.fill('#fi-saude-conte', 'Ombro'); await p.click('[data-a="al-ficha-salva"]');
  await recarrega(a); await equipe(p); await p.click('#al-fi [data-a="al-ficha"]'); assert.equal(await p.inputValue('#fi-saude-conte'), 'Ombro'); volta();
});
test('permissão desligada: uma leitura antiga que chega depois não religa, na tela nem no banco', async () => {
  const a = await aluno('treino'), {b, p} = a; await naPessoa(p); await p.waitForFunction(() => !__app.E.ui.al.lendo); let segura = true; b.nuvem.demora = (op, x) => segura && x[0] === 'fn_meus_profissionais' ? 1200 : 0;
  await p.evaluate(() => { AL.conta().em = 0; document.dispatchEvent(new Event('visibilitychange')); }); await ate(() => vezes(b, 'fn_meus_profissionais') > 1, 'leitura no ar'); segura = false; await toca(p, 'saude.ver'); await ate(() => !b.B.vinc[0].perms.includes('saude.ver'), 'desligar no banco'); await espera(1500);
  assert.equal(await ligado(p, 'saude.ver'), 'false'); await toca(p, 'corpo.ver'); await ate(() => !b.B.vinc[0].perms.includes('corpo.ver'), 'desligar o segundo'); assert.ok(!b.B.vinc[0].perms.includes('saude.ver'), 'o banco religou a saúde');
});
test('permissão: dois toques seguidos sem o banco responder voltam os dois ao que vale', async () => {
  const a = await aluno('treino'), {b, p, ctx} = a; await naPessoa(p); await p.waitForFunction(() => !__app.E.ui.al.lendo); b.nuvem.cai(ctx); await p.evaluate(() => { ['saude.ver', 'corpo.ver'].forEach(x => document.querySelector(`[data-a="al-perm"][data-p="${x}"]`).click()); }); await p.waitForSelector('text=a mudança não valeu'); await espera(300);
  assert.deepEqual([await ligado(p, 'saude.ver'), await ligado(p, 'corpo.ver')], ['true', 'true']);
});
test('permissão: trocar de conta no meio de um pedido não prende os próximos', async () => {
  const a = await aluno('treino'), {b, p, al} = a, outro = b.pessoa(); await naPessoa(p); await p.waitForFunction(() => !__app.E.ui.al.lendo); b.nuvem.demora = (op, x) => x[0] === 'fn_vinculo_permissoes' ? 600 : 0; await toca(p, 'saude.ver'); await ate(() => vezes(b, 'fn_vinculo_permissoes') === 1, 'pedido no ar');
  await entra(p, outro); await espera(700); await entra(p, al); await p.waitForFunction(() => AL.existe()); await naPessoa(p); await toca(p, 'corpo.ver'); await ate(() => !b.B.vinc[0].perms.includes('corpo.ver'), 'a mudança seguinte chegar ao banco');
});
test('resposta que espera: a falha de um instante não joga fora, e ela sai depois', async () => {
  const a = await aluno('dieta'), {b, p, prof, al} = a; await publica(b, prof, al, 'Dieta 1', 1900); await recarrega(a); const volta = falha(b, 'fn_prescricao_responder'); await p.click('[data-a="al-presc"]'); await p.click('[data-a="al-recusa"]'); await ate(() => vezes(b, 'fn_prescricao_responder') === 1, 'primeiro envio'); await espera(200);
  assert.equal((await guardado(p, 'ps2:equipe:saida:' + al) || []).length, 1); volta(); await p.evaluate(() => AL.escoa()); await ate(() => b.B.presc[0].resposta === 'recusada', 'a resposta chegar');
});
test('resposta que espera: trocar de conta não apaga a fila da anterior nem segura a da seguinte', async () => {
  const a = await aluno('dieta'), {b, p, prof, al} = a, outro = b.pessoa(); await publica(b, prof, al, 'Dieta 1', 1900); await recarrega(a); b.nuvem.demora = (op, x) => x[0] === 'fn_prescricao_responder' ? 700 : 0; const volta = falha(b, 'fn_prescricao_responder'); await p.click('[data-a="al-presc"]'); await p.click('[data-a="al-recusa"]'); await ate(() => vezes(b, 'fn_prescricao_responder') === 1, 'envio no ar');
  await entra(p, outro); await espera(900); assert.equal((await guardado(p, 'ps2:equipe:saida:' + al) || []).length, 1); volta(); b.nuvem.demora = null; await entra(p, al); await ate(() => b.B.presc[0].resposta === 'recusada', 'a resposta sair ao voltar');
});
test('falha de um instante ao abrir: o aluno continua com a equipe, e o profissional com os alunos', async () => {
  const a = await aluno('treino'), {b, p, al, prof} = a; const v1 = falha(b, 'fn_meus_profissionais'); await recarrega(a); await espera(200); assert.equal(await p.evaluate(() => AL.existe()), true); assert.equal((await guardado(p, 'ps2:equipe:' + al) || []).length, 1); v1();
  const P = await app(b, prof); await P.p.waitForSelector('.pf-al'); falha(b, 'fn_meus_papeis'); await P.p.reload(); await P.p.waitForSelector('.pf-al'); await espera(300); assert.equal(await P.p.evaluate(() => PF.ativo()), true); assert.deepEqual(await guardado(P.p, 'ps2:papeis:' + prof), ['treino']);
});
test('voltar ao cardápio de antes: deixa de ser a dieta do profissional, e continua assim ao reabrir', async () => {
  const a = await aluno('dieta'), {b, p, prof, al} = a, aplica = async () => { await p.click('[data-a="al-presc"]'); await p.click('[data-a="al-aplica"]'); await p.waitForSelector('text=/Dieta em uso/i'); await quieto(p); }, dono = () => p.evaluate(() => AL.dietaDe());
  await p.evaluate(() => { N.grava('tb_cardapio_item', {cardapio_item_id: N.U.uuid(), tipo_refeicao_id: 'cafe', alimento_id: 'pao_frances', medida_id: 'g', quantidade: 50, ordem: 1, criado_em: new Date().toISOString()}); }); await publica(b, prof, al, 'Dieta 1', 1900); await recarrega(a); await aplica(); assert.equal(await dono(), 'Paula Nunes');
  const usa = async i => { await equipe(p); await p.evaluate(() => AL.volta()); const x = p.locator('[data-a="al-cardapio"]').nth(i); await x.click(); await x.click(); await p.waitForSelector('text=/Dieta em uso/i'); await quieto(p); };
  await usa(0); assert.equal(await dono(), null); await recarrega(a); await ate(async () => vezes(b, 'fn_aluno_novidades') > 2, 'ler de novo'); await espera(300); assert.equal(await dono(), null);
  // o cardápio que saiu agora é o da profissional: voltar a ele volta a ser dela
  await usa(0); assert.equal(await dono(), 'Paula Nunes'); await recarrega(a); await espera(300); assert.equal(await dono(), 'Paula Nunes');
});

// ---------- profissional ----------
async function montando(o) { const b = falso(), prof = b.profissional('treino', 'Paula Nunes'), al = b.pessoa(), c = await convida(b, prof, 'treino'); await b.chama(al, 'fn_convite_aceitar', {p_codigo: c, p_permissoes: ['treino.ver', 'treino.prescrever'], p_termo: 'x', p_maior_de_idade: true}); const a = await app(b, prof), p = a.p; await p.waitForSelector('.pf-al'); await monta(p); return Object.assign(a, {prof, al}); }
const monta = async p => { await p.click('.pf-al'); await p.click('[data-a="pf-comeca"][data-t="treino"]'); await p.locator('[data-de="programa"]').first().click(); await p.waitForSelector('[data-a="pf-publicar"]'); }, nomeia = (p, t) => p.evaluate(x => { __app.E.ui.edAluno.d.nome = x; PF.mudou(); }, t), salvo = p => p.waitForFunction(() => /Rascunho salvo/.test((document.querySelector('#pf-salvo') || {}).textContent || ''));
test('rascunho: trocar de conta no meio de uma gravação não prende as próximas, nem grava na conta errada', async () => {
  const a = await montando(), {b, p, prof} = a, outro = b.profissional('treino', 'Rui Lima'); await salvo(p); b.nuvem.demora = (op, x) => x[0] === 'fn_prescricao_salvar' ? 700 : 0; const n = vezes(b, 'fn_prescricao_salvar'); await nomeia(p, 'Edição 1'); await p.click('[data-a="pf-sai"]'); await ate(() => vezes(b, 'fn_prescricao_salvar') === n + 1, 'gravação no ar');
  await entra(p, outro); await espera(800); b.nuvem.demora = null; assert.equal(await p.locator('.pf-al').count(), 0); await entra(p, prof); await p.click('.pf-al'); await p.click('[data-a="pf-continua"]'); await p.waitForSelector('[data-a="pf-publicar"]'); await nomeia(p, 'Edição 2'); await ate(() => b.B.presc[0].titulo === 'Edição 2', 'o rascunho seguinte chegar ao banco'); assert.equal(b.B.presc.length, 1);
});
test('sair com duas gravações na fila: espera a última, e avisa se ela falhar', async () => {
  const a = await montando(), {b, p} = a; await salvo(p); let n = 0; b.nuvem.demora = (op, x) => x[0] === 'fn_prescricao_salvar' ? (++n === 1 ? 500 : 1200) : 0; let i = 0; falha(b, 'fn_prescricao_salvar', (x, u, f) => ++i === 1 ? f(x, u) : instante);
  const esconde = () => p.evaluate(() => { Object.defineProperty(document, 'visibilityState', {value: 'hidden', configurable: true}); document.dispatchEvent(new Event('visibilitychange')); delete document.visibilityState; });
  await nomeia(p, 'Edição 1'); await esconde(); await nomeia(p, 'Edição 2'); await esconde(); await ate(() => i === 2, 'a segunda gravação sair'); await p.click('[data-a="pf-sai"]'); await p.waitForSelector('text=O rascunho não foi salvo'); await p.click('[data-a="pf-perde-nao"]'); assert.equal(await p.evaluate(() => __app.E.ui.edAluno.d.nome), 'Edição 2');
});
test('app fechado à força no editor do aluno: os exercícios emprestados saem da conta ao reabrir', async () => {
  const a = await montando(), {b, p, prof, abre} = a, meus = () => b.linhas('tb_exercicio', prof).length; await salvo(p); await quieto(p); assert.ok(meus() > 0); const p2 = await abre(); await p2.waitForSelector('.pf-al'); await quieto(p2); await espera(500); assert.ok(meus() > 0, 'outra aba não pode tirar o que está em uso no editor');
  await p2.close(); await p.close(); const p3 = await abre(); await p3.waitForSelector('.pf-al'); await ate(() => meus() === 0, 'a biblioteca voltar ao que era'); assert.equal(await p3.evaluate(() => Object.keys(localStorage).filter(k => /emprest/.test(k)).length), 0);
});
test('sair da conta com o editor do aluno aberto: ao entrar de novo, os exercícios emprestados saem', async () => {
  const a = await montando(), {b, p, prof} = a, meus = () => b.linhas('tb_exercicio', prof).length; await salvo(p); await quieto(p); assert.ok(meus() > 0); await entra(p, prof); await p.waitForSelector('.pf-al'); await ate(() => meus() === 0, 'a biblioteca voltar ao que era');
});
