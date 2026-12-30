// Baixar só o que mudou (fn_mudancas, migração 012): a conta inteira só desce na primeira vez, uma vez por semana e quando algo fica em dúvida.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict');
const {UID, copia, espera, aparelho, ate, cenario, marca, feitas} = require('./aparelhos');

const guardado = a => JSON.parse(a.guardado['ps2:c:' + UID]), mexeGuardado = (a, f) => { const o = guardado(a); f(o); a.guardado['ps2:c:' + UID] = JSON.stringify(o); };
const novo = async () => { const B = cenario(), a = await aparelho(B); B.leituras.length = B.perguntas.length = 0; return {B, a}; };
const chave = (N, t, r) => N.TAB[t].map(c => r[c]).join('|');
// O que está na tela é o que está no banco, linha por linha.
const igualAoBanco = (B, a, nome) => a.N.ORDEM.forEach(t => {
  const limpa = rs => rs.map(r => JSON.stringify(Object.keys(r).filter(c => r[c] != null).sort().map(c => [c, /^\d{4}-\d\d-\d\dT/.test(r[c]) ? Date.parse(r[c]) : r[c]]))).sort();
  assert.deepEqual(limpa(copia(a.N.linhas(t))), limpa(B.linhas(t)), (nome || '') + ' ' + t);
});

test('sem mudança: um pedido só, e nenhuma tabela é lida', async () => {
  const {B, a} = await novo(); assert.equal(await a.N.baixar(), true); assert.equal(await a.N.baixar(), true);
  assert.deepEqual(B.leituras, []); assert.equal(B.perguntas.length, 2); assert.ok(B.perguntas.every(p => !p.tudo)); igualAoBanco(B, a);
});

test('linha nova, corrigida e apagada em outro aparelho chegam sem baixar a conta inteira', async () => {
  const {B, a} = await novo(), b = await aparelho(B); B.leituras.length = 0;
  b.N.grava('tb_sessao', {sessao_id: 's2', treino_id: null, nome: 'Livre', data_sessao: '2026-12-29'}); marca(b, 'r2', 55); b.N.apaga('tb_medicao', b.N.por('tb_medicao', 'm1')); await b.calmo(); B.leituras.length = 0;
  await a.N.baixar(); assert.ok(a.N.por('tb_sessao', 's2')); assert.equal(a.N.por('tb_serie', 'r2').carga_kg, 55); assert.equal(a.N.por('tb_medicao', 'm1'), null); assert.deepEqual(B.leituras, []); igualAoBanco(B, a);
  b.N.apagaArvore('tb_sessao', b.N.por('tb_sessao', 's1')); await b.calmo(); B.leituras.length = 0; await a.N.baixar();
  assert.equal(a.N.linhas('tb_serie').length, 0); assert.deepEqual(B.leituras, []); igualAoBanco(B, a);
});

test('banco sem a função: baixa tudo como antes, e só pergunta de novo depois de uma hora', async () => {
  const B = cenario(); B.antigo = true; let pediu = 0; B.falha = (op, t) => { if (t === '*') pediu++; return null; };
  const a = await aparelho(B); B.leituras.length = 0; B.tab.tb_medicao.m1.valor = 70; await a.N.baixar(); await a.N.baixar();
  assert.equal(pediu, 1); assert.equal(B.leituras.filter(t => t === 'tb_serie').length, 2); assert.equal(a.N.por('tb_medicao', 'm1').valor, 70); assert.equal(guardado(a).sinc, undefined);
});

test('resposta que não é a esperada conta como banco sem a função', async () => {
  for (const data of [null, false, [{de: 1}], {}]) { const B = cenario(); B.falha = (op, t) => t === '*' ? {data, error: null, status: 200} : null; const a = await aparelho(B); B.tab.tb_medicao.m1.valor = 70; assert.equal(await a.N.baixar(), true); assert.equal(a.N.por('tb_medicao', 'm1').valor, 70); }
});

test('a função dá erro no banco: baixa tudo; sem internet: fica como está e tenta de novo', async () => {
  const {B, a} = await novo(); B.tab.tb_medicao.m1.valor = 70; B.falha = (op, t) => t === '*' ? B.erro('P0001', 'quebrou') : null; assert.equal(await a.N.baixar(), true); assert.equal(a.N.por('tb_medicao', 'm1').valor, 70); assert.ok(B.leituras.includes('tb_serie'));
  B.falha = null; B.leituras.length = 0; a.rede.fora = true; assert.equal(await a.N.baixar(), false); assert.equal(a.N.estado.sinc, 'offline'); a.rede.fora = false; assert.equal(await a.N.baixar(), true); igualAoBanco(B, a);
});

test('gravação que começou antes e terminou depois da leitura vem na leitura seguinte', async () => {
  const {B, a} = await novo(), termina = B.demorada(() => { B.tab.tb_serie.r3 = Object.assign({}, B.tab.tb_serie.r3, {carga_kg: 77}); });
  B.tab.tb_medicao.m1.valor = 79; await a.N.baixar(); assert.equal(a.N.por('tb_medicao', 'm1').valor, 79); assert.equal(a.N.por('tb_serie', 'r3').carga_kg, null);
  termina(); await a.N.baixar(); assert.equal(a.N.por('tb_serie', 'r3').carga_kg, 77); assert.deepEqual(B.leituras, []);
});

test('mudança daqui na fila continua valendo quando chega a mudança do outro aparelho na mesma linha', async () => {
  const {B, a} = await novo(); a.rede.fora = true; a.N.grava('tb_sessao', {sessao_id: 's1', esforco_percebido: 7}); await espera(5); B.tab.tb_sessao.s1 = Object.assign({}, B.tab.tb_sessao.s1, {observacao: 'do outro'});
  B.falha = op => op === 'le' ? null : B.erro('57014'); a.rede.fora = false; await a.N.baixar(); const s = a.N.por('tb_sessao', 's1'); assert.deepEqual([s.esforco_percebido, s.observacao], [7, 'do outro']);
  B.falha = null; await a.calmo(); assert.deepEqual([B.tab.tb_sessao.s1.esforco_percebido, B.tab.tb_sessao.s1.observacao], [7, 'do outro']); igualAoBanco(B, a);
});

test('linha mexida e enviada enquanto a resposta vinha: o que o outro mudou nela chega na leitura seguinte', async () => {
  const {B, a} = await novo(); B.semContas = true; B.tab.tb_sessao.s1 = Object.assign({}, B.tab.tb_sessao.s1, {observacao: 'do outro'});
  // o envio daqui leu a linha antes de o outro mexer: na volta, a tela não tem a nota
  B.atraso = (op, t) => t === '*' ? 80 : 0; const d = a.N.baixar(); await espera(20); const le = B.chama; B.chama = async (r, op, t, x) => { const z = await le(r, op, t, x); if (op === 'le' && t === 'tb_sessao' && z.data) z.data.forEach(l => { delete l.observacao; }); return z; };
  a.N.grava('tb_sessao', {sessao_id: 's1', esforco_percebido: 8}); await a.N.enviar(); assert.equal(a.N.pendentes(), 0); await d; B.chama = le; B.atraso = null;
  await a.N.baixar(); assert.deepEqual([a.N.por('tb_sessao', 's1').esforco_percebido, a.N.por('tb_sessao', 's1').observacao], [8, 'do outro']); igualAoBanco(B, a);
});

test('o banco recusa apagar: a linha volta para a tela, mesmo sem ter mudado no banco', async () => {
  for (const fecha of [false, true]) {
    const {B, a} = await novo(); B.falha = op => op === 'apaga' ? B.erro('23503', 'em uso', 409) : null; if (fecha) B.atraso = (op, t) => op === 'le' ? 300 : 0;
    a.N.apaga('tb_medicao', a.N.por('tb_medicao', 'm1')); assert.equal(a.N.por('tb_medicao', 'm1'), null); await a.N.enviar(); let c = a;
    if (fecha) { a.fecha(); B.atraso = null; c = await aparelho(B, {guardado: a.guardado}); }      // o app fecha antes de a linha voltar
    await ate(() => c.N.por('tb_medicao', 'm1')); assert.ok(c.N.por('tb_medicao', 'm1'), 'fecha ' + fecha); igualAoBanco(B, c);
  }
});

test('em dúvida, o banco manda baixar tudo, e a marca volta a valer depois', async () => {
  for (const como of ['epoca', 'piso', 'tudo']) {
    const {B, a} = await novo(); B.tab.tb_medicao.m1.valor = 71; if (como === 'epoca') B.epoca = 'ep2'; else if (como === 'piso') { B.anota(); B.piso = B.tx; B.tx++; } else { let n = 0; B.tudo = () => !n++; }
    await a.N.baixar(); assert.ok(B.leituras.includes('tb_serie'), como); assert.equal(a.N.por('tb_medicao', 'm1').valor, 71); B.leituras.length = 0; B.tab.tb_medicao.m1.valor = 72; await a.N.baixar(); assert.deepEqual(B.leituras, [], como); igualAoBanco(B, a, como);
  }
});

test('tabela que o banco não anota: o app não confia na lista e baixa tudo', async () => {
  const B = cenario(); B.poe('tb_recado', {recado_id: 'c1', texto: 'um'}); const probe = await aparelho(B); B.tabelas = B.ordem.filter(t => t !== 'tb_recado');
  const a = await aparelho(B); B.tab.tb_recado.c1.texto = 'dois'; await a.N.baixar(); assert.equal(a.N.por('tb_recado', 'c1').texto, 'dois'); await probe.N.baixar(); assert.equal(probe.N.por('tb_recado', 'c1').texto, 'dois');
});

test('tabela que o banco ganhou depois entra sem reabrir o app', async () => {
  const B = cenario(), falta = (op, t) => t === 'tb_aviso' && op === 'le' ? B.erro('PGRST205') : null; B.falha = falta; await aparelho(B); B.tabelas = B.ordem.filter(t => t !== 'tb_aviso'); const a = await aparelho(B); assert.equal(a.N.tem('tb_aviso'), false);
  B.leituras.length = 0; await a.N.baixar(); assert.deepEqual(B.leituras, [], 'sem a tabela, a lista ainda vale'); B.falha = null; B.tabelas = null; await a.N.baixar(); assert.equal(a.N.tem('tb_aviso'), true);
});

test('uma vez por semana, e com o relógio atrasado, baixa tudo', async () => {
  for (const [ms, tudo] of [[6 * 864e5, false], [8 * 864e5, true], [-864e5, true]]) {
    const {B, a} = await novo(); await espera(20); a.fecha(); mexeGuardado(a, o => { o.sinc[0].em = Date.now() - ms; }); const b = await aparelho(B, {guardado: a.guardado}); assert.equal(B.leituras.includes('tb_serie'), tudo, String(ms)); igualAoBanco(B, b);
  }
});

test('a marca fica junto com as linhas: guardado velho volta com a marca velha, e nada falta', async () => {
  const {B, a} = await novo(); await espera(20); const velho = a.guardado['ps2:c:' + UID]; B.semContas = true;
  marca(a, 'r2', 60); await a.calmo(); B.tab.tb_medicao.m1 = Object.assign({}, B.tab.tb_medicao.m1, {valor: 75}); await a.N.baixar(); await espera(950); a.fecha(); a.guardado['ps2:c:' + UID] = velho;
  B.leituras.length = 0; const b = await aparelho(B, {guardado: a.guardado}); assert.ok(!B.leituras.includes('tb_serie')); igualAoBanco(B, b);
});

test('guardado de uma versão do app sem a marca: baixa tudo uma vez', async () => {
  const {B, a} = await novo(); await espera(20); a.fecha(); mexeGuardado(a, o => { delete o.sinc; }); B.tab.tb_medicao.m1.valor = 66; const b = await aparelho(B, {guardado: a.guardado}); assert.ok(B.leituras.includes('tb_serie')); igualAoBanco(B, b);
});

test('linha que sumiu do aparelho, ou que sobrou nele, aparece na conferência e ele baixa tudo sozinho', async () => {
  for (const como of ['falta', 'sobra']) {
    const {B, a} = await novo(); await espera(20); a.fecha(); mexeGuardado(a, o => { if (como === 'falta') o.tb_serie.pop(); else o.tb_serie.push(Object.assign({}, o.tb_serie[0], {serie_id: 'zumbi', ordem: 9})); });
    const b = await aparelho(B, {guardado: a.guardado}); igualAoBanco(B, b, como); B.leituras.length = 0; await b.N.baixar(); assert.deepEqual(B.leituras, [], como);
  }
});

test('duas abas: a que ficou para trás não leva a marca da outra para as linhas velhas dela', async () => {
  const {B, a} = await novo(), b = await aparelho(B, {guardado: a.guardado}); B.semContas = true; b.g.document.visibilityState = 'hidden';
  b.rede.fora = true; b.N.grava('tb_sessao', {sessao_id: 's1', observacao: 'aba b'}); await espera(5); B.tab.tb_serie.r3 = Object.assign({}, B.tab.tb_serie.r3, {carga_kg: 33}); B.tab.tb_sessao.s1 = Object.assign({}, B.tab.tb_sessao.s1, {esforco_percebido: 6});
  await a.N.baixar(); await espera(1000); b.rede.fora = false; await b.calmo(); await a.calmo(); await espera(20); await a.N.baixar(); await b.N.baixar(); igualAoBanco(B, a, 'a'); igualAoBanco(B, b, 'b');
});

test('histórico que não cabe por extenso guarda a marca no formato compacto', async () => {
  const {B, a} = await novo(), cheia = a.g.localStorage.setItem; a.g.localStorage.setItem = (k, v) => { if (k.startsWith('ps2:c:')) throw new Error('cheio'); cheia(k, v); };
  B.tab.tb_medicao.m1.valor = 70; await a.N.baixar(); await espera(20); assert.ok(a.guardado['ps2:z:' + UID]); assert.equal(a.guardado['ps2:c:' + UID], undefined); a.fecha(); B.leituras.length = 0;
  const b = await aparelho(B, {guardado: a.guardado}); assert.ok(!B.leituras.includes('tb_serie')); igualAoBanco(B, b);
});

test('trocar de conta: a marca é de cada conta', async () => {
  const OUTRA = '22222222-2222-4222-8222-222222222222', B = cenario(); B.contas = true; B.poe('tb_medicao', {medicao_id: 'n1', usuario_id: OUTRA, indicador_id: 'peso_kg', data_medicao: '2026-12-01', valor: 60}); const a = await aparelho(B); a.entra(OUTRA); await a.N.baixar();
  assert.equal(a.N.linhas('tb_medicao').map(m => m.medicao_id).join(), 'n1'); B.tab.tb_medicao.m1.valor = 83; a.entra(UID); B.leituras.length = 0; await a.N.baixar(); assert.equal(a.N.linhas('tb_medicao').map(m => m.valor).join(), '83'); assert.ok(!B.leituras.includes('tb_serie'), 'a volta também baixa só o que mudou');
});

test('sincronizar pelo botão baixa a conta inteira', async () => { const {B, a} = await novo(); assert.equal(await a.N.baixarTudo(), true); assert.ok(B.leituras.includes('tb_serie')); });
