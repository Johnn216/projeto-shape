// Todas as telas em todos os tamanhos de aparelho, em pé e deitado: nada rola para o lado, nada se corta, todo botão cabe no dedo e nada fica embaixo da câmera do iPhone.
// Os tamanhos e as regras estão em tamanhos-aparelhos.js. Cada tela é aberta uma vez e a janela muda de tamanho em volta dela, como ao virar o celular.
// TAMANHOS=todos passa pelos 41 tamanhos (sem isso, só pelos essenciais). TELAS=pasta guarda uma imagem de cada tela em cada tamanho. RELATO=1 mostra todos os defeitos de uma vez, sem parar.
'use strict';
const test = require('node:test'), {describe} = test, assert = require('node:assert/strict'), fs = require('node:fs'), path = require('node:path');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor'), {PRIMEIRO, monta} = require('./conta'), {falso} = require('./banco-equipe'), comDesafios = require('./banco-desafios'), {TAMANHOS, varre} = require('./tamanhos-aparelhos');
const USA = process.env.TAMANHOS === 'todos' ? TAMANHOS : TAMANHOS.filter(t => t.essencial), PASTA = process.env.TELAS, RELATO = process.env.RELATO;
const AGORA = '2026-12-28T10:00:00-03:00';      // uma segunda-feira
let srv, nav;
test.before(async () => { srv = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null); nav = await chromium.launch({args: ['--font-render-hinting=full']}); });   // desenha a letra como no GitHub, onde uma linha no limite quebra
const fecha = []; test.after(async () => { for (const f of fecha.reverse()) await f().catch(() => {}); await nav.close(); await srv.fechar(); });

// Uma página e o que se anota dela. `tela(nome)` mede a tela aberta em todos os tamanhos.
async function pagina(url, o) {
  o = o || {}; const ctx = await nav.newContext({viewport: {width: 390, height: 844}, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo', reducedMotion: 'reduce', colorScheme: o.escuro ? 'dark' : 'light', hasTouch: true, isMobile: true, serviceWorkers: 'block'}), erros = [], achados = [];
  ctx.setDefaultTimeout(8000); if (o.nuvem) await o.nuvem.liga(ctx, o.uid); else await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.on('pageerror', e => erros.push(e.message)); p.on('dialog', d => d.accept().catch(() => {})); if (o.relogio !== false) await p.clock.install({time: new Date(AGORA)}); await p.goto(url);
  fecha.push(() => ctx.close());
  const tela = async nome => {
    await p.evaluate(async () => { await document.fonts.ready; document.querySelector('#toast').classList.remove('on'); });
    const foto = PASTA && (async t => { fs.mkdirSync(PASTA, {recursive: true}); await p.screenshot({path: path.join(PASTA, nome.replace(/[^\p{L}\d]+/gu, '-') + '_' + t.w + 'x' + t.h + '.png')}); });
    for (const [k, v] of Object.entries(await varre(p, USA, {foto}))) achados.push(nome + ': ' + k + ' [' + v.join(' ') + ']');
  };
  const fim = () => { if (RELATO) { if (achados.length) console.log(achados.join('\n')); } else assert.deepEqual(achados, []); assert.deepEqual(erros, []); };
  const c = async (s, n) => { const l = p.locator(s).nth(n || 0); if (RELATO) { try { await l.click({timeout: 2500}); } catch (e) { console.log('NAO ABRIU ' + s); } } else await l.click(); };
  const vai = async a => { await p.evaluate(x => { __app.E.ui = {}; location.hash = x; }, a); await p.waitForFunction(x => document.querySelector('#app').dataset.tela === x, a); await p.evaluate(() => { __app.render(true); __app.main.scrollTop = 0; }); };
  return {p, c, tela, fim, vai, erros};
}
// Conta com meses de treino, nomes compridos e números de três casas: o pior caso para caber.
const semeia = p => p.evaluate(() => {
  const U = N.U, ts = T.treinos(), H = U.hoje(); let i = 0; N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: H, valor: 102.5});
  for (let d = U.addDias(H, -63); d < H; d = U.addDias(d, 1)) {
    N.grava('tb_medicao', {medicao_id: U.uuid(), indicador_id: 'peso_kg', data_medicao: d, valor: 104 + (i % 5) / 10}); if (++i % 3 === 0) continue;
    const tr = ts[i % ts.length], sid = U.uuid(); N.grava('tb_sessao', {sessao_id: sid, treino_id: tr.treino_id, data_sessao: d, iniciada_em: d + 'T10:00:00Z', concluida_em: d + 'T11:12:00Z', esforco_percebido: 8, observacao: 'Ombro direito reclamou na última.'});
    T.prescricao(tr.treino_id).forEach((te, x) => { const se = U.uuid(); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: x + 1});
      for (let y = 1; y <= 3; y++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: y, tipo_serie_id: 'trabalho', carga_kg: 100 + i / 2, repeticoes: 12 - y, rir: 2, concluida_em: d + 'T10:30:00Z'}); });
  }
  __app.render(true);
});
async function conta(o) { const x = await pagina(srv.url, o); await x.p.waitForSelector(PRIMEIRO); await monta(x.p, {peso_kg: 102.5, peso_meta_kg: 90}); await semeia(x.p); if (o && o.tamanho) await x.p.evaluate(t => TEMA.definir({tamanho: t}, true), o.tamanho); return x; }
const LONGO = {timeout: 600000};

describe('tamanhos', {concurrency: 4}, () => {
test('entrada e primeiro treino', LONGO, async () => {
  const x = await pagina(srv.url), {p, c, tela} = x, h1 = t => p.waitForFunction(y => (document.querySelector('.in-tit h1') || {}).textContent === y, t); await p.waitForSelector(PRIMEIRO); await tela('primeiro, objetivo');
  await c('[data-v="hipertrofia"]'); await h1('Há quanto treina?'); await tela('primeiro, experiência'); await c('[data-v="iniciante"]'); await h1('Em que dias dá?'); await tela('primeiro, dias'); await c('[data-a="in-dias"]'); await h1('Onde vai treinar?'); await tela('primeiro, lugar');
  await c('[data-v="academia"]'); await h1('Combina com você'); await tela('primeiro, programas'); await c('.in-um [data-a="in-ver"]'); await tela('primeiro, programa aberto'); await c('[data-a="in-escolhe"]'); await p.waitForSelector('#i-peso'); await tela('primeiro, números');
  await p.fill('#i-peso', '102.5'); await p.fill('#i-altura', '178'); await p.fill('#i-nasc', '1995-06-15'); await p.selectOption('#i-sexo', 'masculino'); await c('form[data-form="inicio"] [type=submit]'); await h1('Tudo pronto'); await tela('primeiro, pronto'); x.fim();
});
test('login', LONGO, async () => {
  const b = falso(), s = await iniciar(b.nuvem.troca), x = await pagina(s.url, {nuvem: b.nuvem, uid: 'x', relogio: false}), {p, tela} = x; fecha.push(() => s.fechar());
  await p.waitForSelector(PRIMEIRO + ', #tabs:not([hidden])'); await p.evaluate(() => N.sair()); await p.waitForSelector('#l-email'); await tela('login'); x.fim();
});
for (const [q, o] of [['', {}], [', com a letra maior', {tamanho: 'maior'}], [', no escuro', {escuro: true}]]) test('as sete telas principais' + q, LONGO, async () => {
  const x = await conta(o); for (const a of ['hoje', 'treino', 'corpo', 'dieta', 'evolucao', 'plano', 'ajustes']) { await x.vai(a); await x.tela(a + q); } x.fim();
});
test('dentro de Hoje, Corpo e Evolução', LONGO, async () => {
  const x = await conta(), {p, c, tela, vai} = x;
  await vai('hoje'); await c('[data-a=jt-arruma]'); await tela('hoje, arrumar'); await vai('hoje'); await c('[data-a=rd-horas]'); await tela('hoje, horas de sono'); await c('[data-a=rd-copos]'); await tela('hoje, copos'); await vai('hoje'); await p.evaluate(() => { __app.E.ui = {}; }); await vai('plano'); await tela('plano, com a pausa');
  await vai('hoje'); await c('.termo'); await tela('explicação de palavra'); await p.keyboard.press('Escape');
  await vai('corpo'); for (const b of await p.locator('#app [data-a=cp-mais]').all()) await b.click().catch(() => {}); await c('[data-a=cp-meta]'); await tela('corpo, meta e medidas'); 
  await vai('evolucao'); for (const id of ['musculos', 'treinos', 'exercicio', 'exercicios', 'checkin', 'semana', 'relatorio']) { const b = p.locator(`[data-a="ev-sec"][data-v="${id}"]`); if (await b.count() && await b.getAttribute('aria-expanded') === 'false') await b.click(); } await tela('evolução aberta');
  await vai('historico').catch(() => {}); await tela('histórico'); await c('[data-a=ht-aba][data-v=mes]'); await tela('histórico, mês'); await c('[data-a=ht-aba][data-v=ano]'); await tela('histórico, ano'); await c('[data-a=ht-aba]'); await c('[data-a=ht-abrir]'); await tela('histórico, treino aberto'); await c('[data-a=ht-editar]'); await tela('histórico, corrigir'); x.fim();
});
test('dentro de Treino', LONGO, async () => {
  const x = await conta(), {p, c, tela, vai} = x;
  await vai('treino'); await c('[data-a=tr-escolha]'); await tela('treino, escolher'); await c('[data-a=tr-escolha]'); await c('.trn-sub [data-a=tr-dc]'); await tela('treino, tempo do dia'); await vai('treino');
  await c('[data-a=tr-tipo]'); await tela('treino, tipo da série'); await vai('treino'); await p.fill('.sr-p [data-tr=c]', '102.5'); await c('[data-a=tr-feita]'); await p.waitForSelector('#timer.on'); await tela('treino, descanso contando'); await c('[data-a=tr-painel][data-v=trocar]'); await tela('treino, trocar'); await c('[data-a=tr-trocar]'); await p.waitForSelector('dialog.ex-pg[open]'); await tela('treino, escolher na lista'); await p.keyboard.press('Escape'); await c('[data-a=tr-painel][data-v=anotar]'); await tela('treino, anotar');
  await vai('treino'); await c('[data-a=tr-foco]'); await p.waitForSelector('.trn-fc'); await tela('modo foco'); await c('.fc-mais > summary'); await tela('modo foco, mais'); await p.evaluate(() => JT.definir({treino_foco: false})); await vai('treino'); await c('[data-a=tr-concluir]'); await tela('treino, faltou série'); await c('form[data-form="tr-fim"] button[type=submit]'); await p.waitForSelector('[data-img-treino]'); await tela('treino concluído'); await c('[data-a=tr-hora]'); await tela('treino, horário'); await vai('treino');
  await c('[data-img-treino]'); await p.waitForSelector('dialog[open]'); await tela('imagem do treino'); await p.keyboard.press('Escape'); x.fim();
});
test('treino guiado e rounds', LONGO, async () => {
  const x = await conta(), {p, c, tela, vai} = x; await p.evaluate(() => { PL.usaConteudo(PL.programa('correr10').conteudo); __app.E.virt = {}; }); await vai('treino'); await tela('treino de corrida'); await c('.gu-ent'); await tela('guiado, antes'); await c('[data-gu=comeca]'); await tela('guiado, prepare-se'); for (let i = 0; i < 4; i++) await p.clock.fastForward(4000); await tela('guiado, valendo'); await c('[data-gu=pausa]'); await tela('guiado, em pausa');
  await c('[data-gu=sair]'); await tela('guiado, parar'); await c('[data-gu=para]'); await vai('treino'); if (await p.locator('[data-gu=rounds]').count()) { await c('[data-gu=rounds]'); await tela('rounds'); await c('[data-gu=comeca]'); await tela('rounds, valendo'); } x.fim();
});
test('dentro de Dieta', LONGO, async () => {
  const x = await conta(), {p, c, tela, vai} = x; await vai('dieta'); await tela('dieta, começo'); if (await p.locator('form[data-form="dt-montar"] [type=submit]').count()) { await c('form[data-form="dt-montar"] [type=submit]'); await p.evaluate(() => { __app.main.scrollTop = 0; }); await tela('dieta montada'); }
  await c('[data-a="dt-comi"]'); await c('[data-a="dt-ajuste"]'); await tela('dieta, ajustar refeição'); await vai('dieta'); await c('[data-a="dt-editar"]'); await tela('dieta, editar'); await c('[data-a="dt-pick"]'); await tela('dieta, escolher alimento'); await vai('dieta'); await c('[data-a="dt-outro"]'); await tela('dieta, comi outra coisa'); await vai('dieta'); await c('[data-a="dt-prefs"]'); await tela('dieta, preferências'); await vai('dieta'); await c('[data-a="dt-lc-abre"][data-modo="lista"]'); await tela('lista de compras'); await vai('dieta'); await c('[data-a="dt-lc-abre"]:not([data-modo="lista"])'); await tela('preparo da semana'); x.fim();
});
test('dentro de Plano e Ajustes', LONGO, async () => {
  const x = await conta(), {p, c, tela, vai} = x; await vai('plano'); await c('[data-a=ed-abrir]'); await tela('editor'); await c('[data-a=ed-x-mais]'); await tela('editor, exercício aberto'); await c('[data-a=ed-t-mais]'); await tela('editor, opções do treino'); await c('[data-a=ed-add]'); await tela('editor, escolher exercício'); await c('[data-a=ed-vol]'); await tela('editor, volume'); await vai('plano');
  await c('[data-pt=programas]'); await tela('programas prontos'); await c('[data-pt=objetivo][data-id=todos]'); await c('[data-pt=programa]'); await tela('programa aberto'); await vai('plano'); await p.evaluate(() => EX.abre(T.prescricao(T.treinos()[0].treino_id)[0].exercicio_id)).catch(() => {}); await p.waitForSelector('.ex-pg[open]'); await tela('página do exercício'); await p.keyboard.press('Escape');
  await vai('ajustes'); await c('[data-lg="novo"][data-v="casa"]'); await tela('lugar de treino'); await vai('ajustes'); await c('[data-tema=estilo][data-v=ferro]'); await tela('ajustes, estilo ferro'); x.fim();
});

// ---------- quem atende, o aluno e os amigos: contas no banco de mentira ----------
const TODAS = ['treino.ver', 'treino.prescrever', 'execucao.ver', 'corpo.ver', 'saude.ver', 'dieta.ver', 'dieta.prescrever', 'refeicao.ver', 'equipe.conversar'], NOME = 'Maria Fernanda de Albuquerque Figueiredo', certo = r => { assert.equal(r.error, null); return r.data; }, dia = n => new Intl.DateTimeFormat('en-CA', {timeZone: 'America/Sao_Paulo'}).format(new Date(Date.now() + n * 864e5));
const TREINO = {nome: 'Base da Maria Fernanda', treinos: [{nome: 'Treino A', foco: '', dias: [0, 1, 2, 3, 4, 5, 6], ex: ['supino-reto-com-barra'].map(id => ({catalogo_id: id, nome: 'Supino reto com barra', series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12, descanso_segundos: 90, rir_alvo: 2}))}]}, DIETA = {itens: [{tipo_refeicao_id: 'cafe', alimento_id: 'ovo_cozido', medida_id: 'g', quantidade: 100, ordem: 1}, {tipo_refeicao_id: 'cafe', alimento_id: 'pao_frances', medida_id: 'g', quantidade: 50, ordem: 2}], metas: {kcal: 1900, proteina_g: 130}};
const abreConta = async (b, uid, hash) => { const s = await iniciar(b.nuvem.troca), x = await pagina(s.url + (hash || ''), {nuvem: b.nuvem, uid, relogio: false}); fecha.push(() => s.fechar()); return x; };
const publica = async (b, prof, al, tipo, c) => { const id = certo(await b.chama(prof, 'fn_prescricao_salvar', {p_aluno: al, p_tipo: tipo, p_titulo: c.nome || 'Dieta de 1.900 kcal', p_conteudo: c})); certo(await b.chama(prof, 'fn_prescricao_publicar', {p_id: id, p_valida_ate: dia(2), p_recado: 'Comece leve.'})); };
test('quem atende: painel, alunos, convite, aluno, editores, modelos e prazos', LONGO, async () => {
  const b = falso(), prof = b.profissional('consultoria', 'Paula Nunes'), al = b.pessoa(), cod = certo(await b.chama(prof, 'fn_prof_convidar', {p_papel: 'consultoria', p_nome: NOME})); certo(await b.chama(al, 'fn_convite_aceitar', {p_codigo: cod, p_permissoes: TODAS, p_termo: 'v1', p_maior_de_idade: true})); await publica(b, prof, al, 'treino', TREINO); await publica(b, prof, al, 'dieta', DIETA);
  const x = await abreConta(b, prof), {p, c, tela} = x; await p.waitForSelector('.pf-abas'); for (const a of await p.locator('.pf-abas [data-p]').evaluateAll(xs => xs.map(e => e.dataset.p))) { await c(`.pf-abas [data-p="${a}"]`); await p.waitForTimeout(150); await tela('atende, ' + a); }
  await c('.pf-abas [data-p="alunos"]'); await c('[data-a="pf-convidar"]'); await tela('atende, convidar'); await p.fill('#pf-nome', NOME); await c('form[data-form="pf-convite"] [type="submit"]'); await p.waitForSelector('a[href^="https://wa.me"]'); await tela('atende, convite pronto'); await p.evaluate(() => { __app.E.ui.pf = null; __app.render(true); });
  await c('.pf-abas [data-p="alunos"]'); await c('.pf-al:has-text("Maria")'); await p.waitForSelector('.pf-aluno [data-tipo] .btn'); await tela('atende, página do aluno'); await c('[data-tipo="treino"] .btn'); await p.waitForTimeout(200); await tela('atende, editor de treino'); await p.evaluate(() => { __app.E.ui.pf = null; __app.render(true); }); await c('.pf-abas [data-p="alunos"]'); await c('.pf-al:has-text("Maria")'); await c('[data-tipo="dieta"] .btn'); await p.waitForTimeout(200); await tela('atende, editor de dieta'); x.fim();
});
test('aluno: convite, ficha, recados e profissional', LONGO, async () => {
  const b = falso(), prof = b.profissional('consultoria', 'Paula Nunes de Albuquerque Figueiredo', 'Treino e dieta para quem trabalha muito'), al = b.pessoa(), cod = certo(await b.chama(prof, 'fn_prof_convidar', {p_papel: 'consultoria', p_nome: 'Lia'})), x = await abreConta(b, al, '#convite-' + cod), {p, c, tela} = x;
  await p.waitForSelector('#al-perms'); await tela('aluno, convite e termo'); await c('[data-a="al-perms-todas"]'); await p.check('#al-leu'); await p.check('#al-idade'); await c('[data-a="al-aceita"]'); await p.waitForSelector('#i-peso'); await p.fill('#i-peso', '70'); await p.fill('#i-altura', '168'); await p.fill('#i-nasc', '1994-05-10'); await p.selectOption('#i-sexo', 'feminino'); await c('form[data-form="inicio"] [type=submit]');
  await p.waitForSelector('.al-ficha'); for (const n of [1, 2, 3]) { await tela('aluno, ficha ' + n); await c('[data-a="al-ficha-pula"]'); } await p.waitForSelector('[data-a="al-hoje"]'); await tela('aluno, pronto'); await c('[data-a="al-hoje"]'); await publica(b, prof, al, 'treino', TREINO); await publica(b, prof, al, 'dieta', DIETA); await p.waitForFunction(() => !N.pendentes()); await p.reload(); await p.waitForSelector('.al-novo'); await tela('aluno, chegou treino novo');
  await c('.hero [data-a="al-presc"], [data-a="al-presc"]'); await p.waitForSelector('[data-a="al-aplica"]'); await tela('aluno, treino do profissional'); await p.evaluate(() => { location.hash = 'equipe'; }); await p.waitForTimeout(200); await tela('aluno, minha equipe'); await c('.al .pt-v'); await c('[data-a="al-recados"]'); await tela('aluno, recados'); await p.evaluate(() => { location.hash = 'hoje'; location.hash = 'equipe'; }); await p.waitForTimeout(200); await c('.al .pt-v'); await c('[data-a="al-prof"]'); await tela('aluno, o que o profissional vê'); x.fim();
});
test('desafios: lista, criar, placar e convite', LONGO, async () => {
  const b = comDesafios(falso()), x = await abreConta(b, b.pessoa()), {p, c, tela} = x; await monta(p); await p.waitForFunction(() => !N.pendentes() && N.estado.baixou); await c('.topo .des'); await p.waitForSelector('.ds h1'); await tela('desafios, vazio'); await c('[data-a="ds-novo"]'); await tela('desafios, criar'); await p.fill('#ds-n-nome', 'Janeiro sem falta da turma'); if (await p.locator('[data-k="quando"][data-v="hoje"]').count()) await c('[data-k="quando"][data-v="hoje"]'); await p.fill('#ds-eu-nome', 'Maria Fernanda de Albuq');
  await c('[data-a="ds-cria"]'); await p.waitForSelector('#ds-chamar'); await tela('desafios, placar'); const cod = (await p.locator('#ds-chamar .pf-cod').innerText()).replace('-', '').trim(); await c('.ds .pt-v'); await tela('desafios, lista'); await p.evaluate(() => { location.hash = 'hoje'; }); await tela('hoje, com desafio');
  const y = await abreConta(b, b.pessoa(), '#desafio-' + cod); await monta(y.p); await y.p.waitForSelector('[data-a="ds-pendente"], [data-a="ds-entra"]'); if (await y.p.locator('[data-a="ds-pendente"]').count()) await y.c('[data-a="ds-pendente"]'); await y.p.waitForSelector('[data-a="ds-entra"]'); await y.tela('desafios, convite'); x.fim(); y.fim();
});
});
