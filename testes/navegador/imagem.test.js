// Imagem do treino para compartilhar: conteúdo, formatos, envio pelo menu do aparelho e salvar onde ele não existe.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs');
const {chromium} = require('playwright');
const {iniciar} = require('./servidor');
let nav, srv; const abertos = [];
test.before(async () => { nav = await chromium.launch(); srv = await iniciar(p => p === '/js/config.js' ? 'window.CONFIG = {};' : null); });
test.afterEach(async () => { for (const c of abertos.splice(0)) await c.close(); });
test.after(async () => { await nav.close(); await srv.fechar(); });

// Conta de demonstração com dois treinos iguais, o de hoje com mais carga (recorde). `envia` finge o menu de compartilhar do celular.
async function abre(o) {
  o = Object.assign({envia: false, w: 390, h: 844}, o);
  const ctx = await nav.newContext({viewport: {width: o.w, height: o.h}, locale: 'pt-BR', acceptDownloads: true}), pag = await ctx.newPage(), erros = []; abertos.push(ctx);
  pag.on('pageerror', e => erros.push(e.message));
  await ctx.route('**/*', r => new URL(r.request().url()).hostname === '127.0.0.1' ? r.continue() : r.abort());
  await ctx.addInitScript(e => { const def = (k, v) => Object.defineProperty(navigator, k, {configurable: true, value: v}); if (e) { def('canShare', x => !!x.files); def('share', async x => { window.__env = {nome: x.files[0].name, tipo: x.files[0].type, bytes: x.files[0].size, texto: x.text, toque: navigator.userActivation.isActive}; }); } else { def('canShare', undefined); def('share', undefined); } }, o.envia);
  await pag.goto(srv.url); await pag.waitForSelector('form[data-form="inicio"]');
  await pag.fill('#i-peso', '82.5'); await pag.fill('#i-meta', '76'); await pag.fill('#i-altura', '178'); await pag.fill('#i-nasc', '1995-06-15');
  await pag.locator('form[data-form="inicio"] button').first().click(); await pag.waitForFunction(() => window.T.perfil());
  const sid = await pag.evaluate(() => {
    const U = N.U, h = U.hoje(), t = T.treinos()[0], faz = (dia, mais) => {
      const sid = U.uuid(); N.grava('tb_sessao', {sessao_id: sid, treino_id: t.treino_id, data_sessao: dia, iniciada_em: dia + 'T10:00:00Z', concluida_em: dia + 'T10:52:00Z', observacao: 'nota-secreta'});
      T.prescricao(t.treino_id).forEach((te, i) => { const se = U.uuid(); N.grava('tb_sessao_exercicio', {sessao_exercicio_id: se, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: i + 1});
        for (let k = 1; k <= 3; k++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: se, ordem: k, tipo_serie_id: 'trabalho', carga_kg: i === 5 ? 0 : 20 + (i ? 0 : mais), repeticoes: 10, rir: 2, concluida_em: dia + 'T10:30:00Z'}); });
      return sid; };
    faz(U.addDias(h, -7), 0); return faz(h, 5);
  });
  await pag.evaluate(() => { window.__app.render(true); location.hash = 'treino'; }); await pag.waitForSelector('[data-img-treino]');
  return {ctx, pag, erros, sid};
}
const pronta = pag => pag.waitForSelector('#img-treino [data-img=salvar]:not([disabled])');

test('imagem do treino: os números batem com o treino e nada pessoal entra', async () => {
  const t = await abre(), x = await t.pag.evaluate(s => IMG.dados(s), t.sid);
  assert.deepEqual(x.numeros, [['18', 'séries'], ['3.150', 'kg de volume'], ['52', 'minutos']]);      // 5 exercícios × 3 × 10 × 20 kg + 150 kg do primeiro
  assert.equal(x.exercicios.length, 6); assert.equal(x.exercicios[0].melhor, '25 kg × 10');
  assert.deepEqual(x.exercicios.map(e => e.recorde), [true, false, false, false, false, false]); assert.equal(x.exercicios[5].melhor, '10 repetições', 'sem carga mostra as repetições');
  assert.ok(!/nota-secreta|82[.,]5/.test(JSON.stringify(x)), 'nota e peso ficam de fora');
});

test('imagem do treino: compartilha o PNG pelo menu do aparelho, direto do toque, em Story e Post', async () => {
  const t = await abre({envia: true}); await t.pag.click('[data-img-treino]'); await pronta(t.pag);
  const tam = () => t.pag.evaluate(() => { const c = document.querySelector('#img-treino canvas'); return [c.width, c.height]; });
  assert.deepEqual(await tam(), [1080, 1920]);
  await t.pag.click('[data-img=enviar]'); const e = await t.pag.evaluate(() => window.__env);
  assert.match(e.nome, /^treino-[a-z0-9-]+\.png$/); assert.equal(e.tipo, 'image/png'); assert.ok(e.bytes > 20000); assert.equal(e.toque, true); assert.match(e.texto, /18 séries.*1 recorde/);
  await t.pag.click('[data-img=formato][data-f=post]'); await t.pag.waitForFunction(() => document.querySelector('#img-treino canvas').height === 1350);
  assert.equal(await t.pag.getAttribute('[data-img=formato][data-f=post]', 'aria-pressed'), 'true');
  await t.pag.keyboard.press('Escape'); assert.equal(await t.pag.evaluate(() => document.querySelector('#img-treino').open), false);
  assert.deepEqual(t.erros, []);
});

test('imagem do treino: sem menu de compartilhar, salva o arquivo; a janela cabe em telas pequenas e grandes', async () => {
  for (const [w, h] of [[320, 568], [390, 844], [844, 390], [1920, 1080]]) {
    const t = await abre({w, h}); await t.pag.click('[data-img-treino]'); await pronta(t.pag);
    assert.equal(await t.pag.locator('[data-img=enviar]').isHidden(), true);
    const r = await t.pag.evaluate(() => { const x = document.querySelector('#img-treino'), b = x.getBoundingClientRect(), s = x.querySelector('[data-img=salvar]').getBoundingClientRect(); return {dentro: b.left >= 0 && b.top >= 0 && b.right <= innerWidth && b.bottom <= innerHeight, botao: s.bottom <= b.bottom, lado: x.scrollWidth <= x.clientWidth}; });
    assert.deepEqual(r, {dentro: true, botao: true, lado: true}, w + '×' + h);
    if (w === 390) { const [dl] = await Promise.all([t.pag.waitForEvent('download'), t.pag.click('[data-img=salvar]')]); const b = fs.readFileSync(await dl.path()); assert.match(dl.suggestedFilename(), /\.png$/); assert.equal(b.toString('latin1', 1, 4), 'PNG'); assert.equal(b.readUInt32BE(20), 1920); }
    assert.deepEqual(t.erros, []);
  }
});

test('imagem do treino: nome comprido e muitos exercícios não passam da margem', async () => {
  const t = await abre();
  const r = await t.pag.evaluate(() => { const cv = document.createElement('canvas'), res = {};
    const x = {nome: 'Superior completo com braços e abdômen no fim', foco: 'Peito, costas, ombro, bíceps, tríceps e abdômen', cor: 'pull', quando: 'Quarta-feira, 30/12', numeros: [['48', 'séries'], ['112.480', 'kg de volume'], ['138', 'minutos']], recordes: 9, exercicios: Array.from({length: 14}, () => ({nome: 'Desenvolvimento com halteres sentado no banco inclinado', series: 4, melhor: '102,5 kg × 12', recorde: true}))};
    for (const f of ['story', 'post']) { IMG.desenha(cv, x, f); const c = cv.getContext('2d'), F = IMG.FORMATOS[f], y0 = Math.round(F.a * 0.62), p = c.getImageData(0, y0, F.l, F.a - y0).data, fundo = p.slice(0, 3).join(); let fora = 0; for (let i = 0; i < p.length; i += 4) { const px = (i / 4) % F.l; if ((px < 80 || px > 1000) && p.slice(i, i + 3).join() !== fundo) fora++; } res[f] = fora; } return res; });
  assert.deepEqual(r, {story: 0, post: 0});
});
