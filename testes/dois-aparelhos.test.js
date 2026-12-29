// Dois aparelhos, duas abas e rede lenta na mesma conta. Cada aparelho roda o núcleo de verdade; o banco é de mentira, mas segue as regras do real
// (chaves únicas, vínculos, exclusão em cascata, um plano aberto por conta) e fica entre eles. Para ver as falhas antigas: NUCLEO=caminho/do/nucleo.js node --test testes/dois-aparelhos.test.js
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), fs = require('node:fs');
const {ler} = require('./apoio');

const REF = 'abcxyz', CFG = {url: 'https://' + REF + '.supabase.co', chave: 'k'}, UID = '11111111-1111-4111-8111-111111111111', K_LOGIN = 'sb-' + REF + '-auth-token';
const NUCLEO = process.env.NUCLEO ? fs.readFileSync(process.env.NUCLEO, 'utf8') : ler('js/nucleo.js');
const copia = x => JSON.parse(JSON.stringify(x)), espera = ms => new Promise(ok => setTimeout(ok, ms).unref());
const vivo = setInterval(() => {}, 1000); test.after(() => clearInterval(vivo));      // os temporizadores do app não seguram o teste; este segura
const logado = () => ({[K_LOGIN]: JSON.stringify({access_token: 'a', refresh_token: 'r', expires_at: 1, user: {id: UID, email: 'pessoa@exemplo.invalid'}})});

const UNICAS = {tb_checkin_semanal: [['data_inicio_semana']], tb_medicao: [['indicador_id', 'data_medicao']], tb_meta: [['indicador_id', 'vigente_desde']], tb_exercicio: [['nome']], tb_serie: [['sessao_exercicio_id', 'ordem']], tb_sessao_exercicio: [['sessao_id', 'ordem']], tb_treino: [['plano_id', 'ordem']]};
const ABERTAS = {tb_plano: 'vigente_ate', tb_fase: 'data_fim', tb_ciclo: 'data_fim'};
const MAES = {tb_sessao: [['treino_id', 'tb_treino'], ['importacao_id', 'tb_importacao', 'leva']], tb_sessao_exercicio: [['sessao_id', 'tb_sessao', 'leva'], ['exercicio_id', 'tb_exercicio']], tb_serie: [['sessao_exercicio_id', 'tb_sessao_exercicio', 'leva']],
  tb_treino: [['plano_id', 'tb_plano', 'leva']], tb_treino_exercicio: [['treino_id', 'tb_treino', 'leva'], ['exercicio_id', 'tb_exercicio']], tb_medicao: [['importacao_id', 'tb_importacao', 'leva']]};
const CONFERE = {tb_sessao: r => !(r.concluida_em && r.pausada_em) && !(r.concluida_em && r.iniciada_em && Date.parse(r.iniciada_em) > Date.parse(r.concluida_em))};
function banco() {
  const B = {tab: {}, falha: null, atraso: null, leituras: [], pk: null}, tab = t => B.tab[t] || (B.tab[t] = {}), ch = (t, r) => B.pk(t).map(c => r[c]).join('|');
  const erro = (code, message, status) => ({data: null, error: Object.assign({message: message || code}, code ? {code} : {}), status: status || 400});
  const ops = {
    le: (t, f) => { B.leituras.push(t); return {data: copia(Object.values(tab(t)).filter(r => !f || f[1].includes(r[f[0]]))), error: null, status: 200}; },
    grava: (t, rs) => {
      const novo = Object.assign({}, tab(t));
      for (const r of rs) { for (const [c, m] of MAES[t] || []) if (r[c] != null && !tab(m)[r[c]]) return erro('23503', t + ' sem ' + m); novo[ch(t, r)] = Object.assign({}, novo[ch(t, r)], r); if (CONFERE[t] && !CONFERE[t](novo[ch(t, r)])) return erro('23514', 'campos que não combinam em ' + t); }
      for (const u of UNICAS[t] || []) { const v = Object.values(novo).map(r => u.map(c => r[c]).join('|')); if (new Set(v).size < v.length) return erro('23505', 'repetido em ' + t, 409); }
      if (ABERTAS[t] && Object.values(novo).filter(r => r[ABERTAS[t]] == null).length > 1) return erro('23505', 'dois abertos em ' + t, 409);
      B.tab[t] = novo; return {data: null, error: null, status: 201};
    },
    apaga: (t, onde) => {
      const foi = [], some = (t2, k) => { const r = tab(t2)[k]; delete B.tab[t2][k]; Object.keys(MAES).forEach(f => MAES[f].forEach(([c, m, leva]) => { if (m === t2 && leva) Object.keys(tab(f)).forEach(k2 => { if (tab(f)[k2] && tab(f)[k2][c] === r[B.pk(t2)[0]]) some(f, k2); }); })); };
      Object.keys(tab(t)).forEach(k => { if (tab(t)[k] && Object.keys(onde).every(c => (tab(t)[k][c] == null ? null : tab(t)[k][c]) === onde[c])) { foi.push(copia(tab(t)[k])); some(t, k); } });
      return {data: foi, error: null, status: 204};
    }
  };
  // A resposta é o retrato do banco na hora em que o pedido chegou; "atraso" é o tempo que ela leva para voltar.
  B.chama = async (rede, op, t, x) => {
    await espera(1); if (rede.fora) return {data: null, error: {message: 'TypeError: Failed to fetch'}, status: 0};
    const f = B.falha && B.falha(op, t); if (f) return f; const r = ops[op](t, x), ms = B.atraso && B.atraso(op, t, rede, x); if (ms) await espera(ms);
    return rede.fora ? {data: null, error: {message: 'TypeError: Failed to fetch'}, status: 0} : r;
  };
  B.erro = erro; B.linhas = t => Object.values(tab(t)); B.poe = (t, r) => { tab(t)[ch(t, r)] = Object.assign({usuario_id: UID}, r); };
  return B;
}
// Abas do mesmo aparelho dividem "guardado" e recebem o aviso de gravação uma da outra, como no navegador.
async function aparelho(B, o) {
  o = o || {}; const guardado = o.guardado || logado(), abas = guardado.__abas || Object.defineProperty(guardado, '__abas', {value: []}).__abas, ouv = {}, docOuv = {}, rede = {fora: !!o.fora, nome: o.nome}, cb = [];
  const g = {console: {warn() {}, error: console.error, log() {}}, URL, Promise, AbortController, clearTimeout, setTimeout: (f, ms) => setTimeout(f, ms / (o.pressa || 1)).unref(), crypto: globalThis.crypto, location: {hash: '', search: ''}, navigator: {},
    localStorage: {getItem: k => (k in guardado ? guardado[k] : null), removeItem: k => { if (!(k in guardado)) return; delete guardado[k]; abas.forEach(a => { if (a !== ap && !a.morta) setTimeout(() => a.ouv.storage && a.ouv.storage({key: k}), 1).unref(); }); }, setItem: (k, v) => { guardado[k] = String(v); abas.forEach(a => { if (a !== ap && !a.morta) setTimeout(() => a.ouv.storage && a.ouv.storage({key: k}), 1).unref(); }); }},
    document: {visibilityState: 'visible', addEventListener: (t, f) => { docOuv[t] = f; }}, addEventListener: (t, f) => { ouv[t] = f; }};
  const de = t => ({upsert: rs => B.chama(rede, 'grava', t, copia(rs)), delete: () => ({match: m => { const q = {is: (c, v) => { m = Object.assign({}, m, {[c]: v}); return q; }, select: () => q, then: (ok, no) => B.chama(rede, 'apaga', t, m).then(ok, no)}; return q; }}), select: () => { const q = {order: () => q, in: (c, vs) => B.chama(rede, 'le', t, [c, vs]), range: (i, f) => B.chama(rede, 'le', t).then(r => r.data ? Object.assign(r, {data: r.data.slice(i, f + 1)}) : r)}; return q; }});
  g.supabase = {createClient: () => ({from: de, auth: {getSession: async () => ({data: {session: JSON.parse(guardado[K_LOGIN] || 'null')}}), onAuthStateChange: f => cb.push(f),
    signOut: async () => { await espera(1); if (rede.fora || B.semSaida) return {error: {message: 'Failed to fetch', status: 0}}; delete guardado[K_LOGIN]; cb.forEach(f => f('SIGNED_OUT', null)); return {error: null}; }}})};
  const ap = {g, guardado, rede, ouv, eventos: []}; abas.push(ap);
  vm.createContext(g); vm.runInContext(ler('js/semente.js'), g); vm.runInContext(NUCLEO, g); const N = ap.N = g.N; B.pk = t => N.TAB[t] || [Object.keys(g.SEMENTE.DOMINIOS[t][0])[0]];
  N.ouvir(t => ap.eventos.push(t)); await N.iniciar(CFG); if (!o.semBaixar) await N.baixar();
  ap.volta = async () => { rede.fora = false; await ap.calmo(); };
  ap.calmo = async () => { for (let i = 0; i < 40; i++) { await N.baixar(); await N.enviar(); await espera(5); if (!N.pendentes()) return; } };
  ap.visivel = () => docOuv.visibilitychange({type: 'visibilitychange'}); ap.fecha = () => { ap.morta = true; };
  return ap;
}
const SE = {sessao_id: 's1', treino_id: null, data_sessao: '2026-12-28', concluida_em: null};
function base(B) {
  B.pk = B.pk || (t => [{tb_sessao_exercicio: 'sessao_exercicio_id'}[t] || t.replace('tb_', '') + '_id']);
  B.poe('tb_perfil', {perfil_id: 1, altura_cm: 180}); B.tab.tb_perfil = {[UID]: {usuario_id: UID, altura_cm: 180, atualizado_em: '2026-12-01T00:00:00+00:00'}};
  B.poe('tb_exercicio', {exercicio_id: 'e1', nome: 'Remada'}); B.poe('tb_sessao', SE); B.poe('tb_sessao_exercicio', {sessao_exercicio_id: 'x1', sessao_id: 's1', exercicio_id: 'e1', ordem: 1});
  [1, 2, 3].forEach(i => B.poe('tb_serie', {serie_id: 'r' + i, sessao_exercicio_id: 'x1', ordem: i, carga_kg: null, concluida_em: i === 1 ? '2026-12-28T10:00:00+00:00' : null}));
  B.poe('tb_medicao', {medicao_id: 'm1', indicador_id: 'peso_kg', data_medicao: '2026-12-28', valor: 80, registrada_em: '2026-12-28T08:00:00+00:00'});
}
const cenario = () => { const B = banco(); base(B); return B; };
const marca = (a, id, kg) => a.N.grava('tb_serie', Object.assign({}, a.N.por('tb_serie', id), {carga_kg: kg || 40, concluida_em: new Date().toISOString()}));
const feitas = a => a.N.linhas('tb_serie').filter(r => r.concluida_em).length, feitasNoBanco = B => B.linhas('tb_serie').filter(r => r.concluida_em).length;

test('falha 1: série marcada durante uma descida lenta não some, mesmo depois de já ter subido', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B);
  B.atraso = op => op === 'le' ? 60 : 0; const d = a.N.baixar(); await espera(10); B.atraso = null;
  marca(a, 'r2'); marca(a, 'r3'); a.N.apaga('tb_medicao', a.N.por('tb_medicao', 'm1')); await a.N.enviar(); assert.equal(a.N.pendentes(), 0, 'subiu antes de a descida acabar');
  await d; assert.equal(feitas(a), 3); assert.equal(a.N.por('tb_medicao', 'm1'), null, 'o que foi apagado não volta'); assert.equal(feitasNoBanco(B), 3);
});

test('falha 1: o primeiro treino do dia aberto durante a descida continua na tela', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B);
  B.atraso = op => op === 'le' ? 60 : 0; const d = a.N.baixar(); await espera(10); B.atraso = null;
  a.N.grava('tb_sessao', {sessao_id: 's2', data_sessao: '2026-12-29'}); a.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: 'x2', sessao_id: 's2', exercicio_id: 'e1', ordem: 1}); await a.N.enviar();
  await d; assert.ok(a.N.por('tb_sessao', 's2')); assert.ok(a.N.por('tb_sessao_exercicio', 'x2'));
});

test('falha 1: treino apagado na fila não deixa exercício e série órfãos quando a descida chega', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B);
  B.falha = op => op === 'apaga' ? B.erro('57014') : null; a.N.apagaArvore('tb_sessao', a.N.por('tb_sessao', 's1')); await a.N.baixar();
  assert.equal(a.N.linhas('tb_serie').length, 0); assert.equal(a.N.linhas('tb_sessao_exercicio').length, 0);
});

test('falha 4: plano trocado nos dois aparelhos sem internet: tudo entra, um plano fica aberto e o treino feito não se perde', {timeout: 15000}, async () => {
  const B = cenario(); B.poe('tb_plano', {plano_id: 'p0', nome: 'Antigo', vigente_desde: '2026-12-01', vigente_ate: null});
  const a = await aparelho(B), b = await aparelho(B); a.rede.fora = b.rede.fora = true;
  for (const [x, p] of [[a, 'pa'], [b, 'pb']]) {
    x.N.grava('tb_plano', Object.assign({}, x.N.por('tb_plano', 'p0'), {vigente_ate: '2026-12-27'})); x.N.grava('tb_plano', {plano_id: p, nome: p, vigente_desde: '2026-12-28', vigente_ate: null}); x.N.grava('tb_treino', {treino_id: 't' + p, plano_id: p, nome: 'A', ordem: 1});
    x.N.grava('tb_sessao', {sessao_id: 's' + p, treino_id: 't' + p, data_sessao: '2026-12-28'}); await espera(5);
  }
  await a.volta(); await b.volta(); await a.calmo();
  assert.equal(b.N.recusados().length, 0); assert.equal(b.N.pendentes(), 0);
  assert.deepEqual(B.linhas('tb_plano').filter(p => !p.vigente_ate).map(p => p.plano_id), ['pb']); assert.equal(B.linhas('tb_plano').length, 3); assert.ok(B.tab.tb_sessao.spa && B.tab.tb_sessao.spb);
  assert.ok(B.tab.tb_plano.pa.vigente_ate >= B.tab.tb_plano.pa.vigente_desde); assert.equal(a.N.linhas('tb_plano').filter(p => !p.vigente_ate).length, 1);
});

test('falha 4: primeiro acesso feito nos dois aparelhos: uma fase e um plano abertos, sem recusa', {timeout: 15000}, async () => {
  const B = banco(), a = await aparelho(B), b = await aparelho(B), p = {peso_kg: 80, peso_meta_kg: 75, altura_cm: 175};
  a.N.semear(Object.assign({plano: a.g.SEMENTE.PLANO_GERAL}, p)); await a.calmo(); b.N.semear(Object.assign({plano: b.g.SEMENTE.PLANO_GERAL}, p, {peso_kg: 81})); await b.calmo(); await a.calmo();
  assert.equal(b.N.pendentes(), 0); assert.equal(b.N.recusados().length, 0);
  for (const t of ['tb_plano', 'tb_fase']) assert.equal(B.linhas(t).filter(r => !r[ABERTAS[t]]).length, 1, t);
  assert.equal(new Set(B.linhas('tb_exercicio').map(e => e.nome)).size, B.linhas('tb_exercicio').length); assert.equal(B.linhas('tb_medicao')[0].valor, 81, 'vale o peso anotado por último');
});

test('falha 5: série somada ao mesmo exercício nos dois aparelhos: a segunda vai para o próximo lugar', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B); b.rede.fora = true;
  a.N.grava('tb_serie', {serie_id: 'da', sessao_exercicio_id: 'x1', ordem: 4, carga_kg: 50}); await a.calmo();
  b.N.grava('tb_serie', {serie_id: 'db', sessao_exercicio_id: 'x1', ordem: 4, carga_kg: 60}); b.N.grava('tb_serie', {serie_id: 'dc', sessao_exercicio_id: 'x1', ordem: 5, carga_kg: 61});
  b.rede.fora = false; await b.N.enviar(); await b.calmo();
  assert.deepEqual(['da', 'db', 'dc'].map(i => [B.tab.tb_serie[i].ordem, B.tab.tb_serie[i].carga_kg]), [[4, 50], [5, 60], [6, 61]]); assert.equal(b.N.pendentes(), 0);
});

test('falha 6: duas abas sem internet: a fila e os registros das duas ficam no aparelho', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B, {guardado: a.guardado}); a.rede.fora = b.rede.fora = true;
  marca(a, 'r2'); marca(a, 'r3'); await espera(20); b.N.grava('tb_medicao', Object.assign({}, b.N.por('tb_medicao', 'm1'), {valor: 79})); await espera(1000);
  assert.equal(feitas(b), 3, 'uma aba vê o que a outra marcou'); a.fecha(); b.fecha();
  const c = await aparelho(B, {guardado: a.guardado, fora: true, semBaixar: true}); assert.equal(feitas(c), 3); assert.equal(c.N.por('tb_medicao', 'm1').valor, 79); assert.equal(c.N.pendentes(), 3);
  await c.volta(); assert.equal(feitasNoBanco(B), 3); assert.equal(B.tab.tb_medicao.m1.valor, 79);
});

test('falha 6: o que uma aba envia sai da fila da outra, e a descida de uma não apaga o que a outra acabou de marcar', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B, {guardado: a.guardado});
  B.atraso = op => op === 'le' ? 60 : 0; const d = b.N.baixar(); await espera(10); B.atraso = null; marca(a, 'r2'); await a.N.enviar(); await espera(5); await d; await espera(20);
  assert.equal(feitas(b), 2); assert.equal(feitas(a), 2); assert.equal(b.N.pendentes(), 0); assert.equal(feitasNoBanco(B), 2);
});

test('falha 7: aparelho com a linha velha muda um campo e não desfaz os outros', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B);
  b.N.grava('tb_sessao', Object.assign({}, b.N.por('tb_sessao', 's1'), {concluida_em: '2026-12-28T11:00:00Z', esforco_percebido: 8, observacao: 'nota'})); await b.N.enviar();
  a.N.grava('tb_sessao', Object.assign({}, a.N.por('tb_sessao', 's1'), {prontidao_aplicada: true})); await a.N.enviar();
  const s = B.tab.tb_sessao.s1; assert.deepEqual([s.concluida_em, s.esforco_percebido, s.observacao, s.prontidao_aplicada], ['2026-12-28T11:00:00Z', 8, 'nota', true]);
  assert.equal(a.N.por('tb_sessao', 's1').esforco_percebido, 8, 'e passa a mostrar o que o outro mudou');
});

test('falha 7: mesmo campo mudado nos dois: vale a mudança mais nova, chegue quando chegar', {timeout: 15000}, async () => {
  for (const primeiro of ['longe', 'perto']) {
    const B = cenario(), a = await aparelho(B), b = await aparelho(B), peso = (x, v) => x.N.grava('tb_medicao', Object.assign({}, x.N.por('tb_medicao', 'm1'), {valor: v})); b.rede.fora = true;
    if (primeiro === 'longe') { peso(b, 78); await espera(15); peso(a, 77); await a.N.enviar(); } else { peso(a, 78); await a.N.enviar(); await espera(15); peso(b, 77); }
    await b.volta(); await a.calmo(); assert.deepEqual([B.tab.tb_medicao.m1.valor, a.N.por('tb_medicao', 'm1').valor, b.N.por('tb_medicao', 'm1').valor], [77, 77, 77], primeiro);
  }
});

test('falha 7: mudou de novo enquanto a primeira mudança subia: as duas chegam', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B); B.atraso = op => op === 'grava' ? 40 : 0;
  a.N.grava('tb_sessao', {sessao_id: 's1', observacao: 'um'}); const e = a.N.enviar(); await espera(15); a.N.grava('tb_sessao', {sessao_id: 's1', esforco_percebido: 7}); await e; assert.equal(a.N.pendentes(), 1); await a.N.enviar();
  assert.equal(B.tab.tb_sessao.s1.observacao, 'um'); assert.equal(B.tab.tb_sessao.s1.esforco_percebido, 7); assert.equal(a.N.pendentes(), 0);
});

test('falha 8: leitura com erro 500 ou sem resposta tenta de novo sozinha; se o erro continua, a descida termina e avisa', {timeout: 15000}, async () => {
  const B = cenario(); let n = 0; B.falha = (op, t) => t === 'tb_serie' && !n++ ? B.erro('', 'x', 500) : null;
  let a = await aparelho(B, {pressa: 20}); assert.equal(a.N.estado.baixou, true); assert.equal(feitas(a), 1);
  n = 0; B.falha = null; B.atraso = (op, t) => t === 'tb_serie' && !n++ ? 9e5 : 0; a = await aparelho(B, {pressa: 20}); assert.equal(a.N.estado.baixou, true);
  B.atraso = null; B.falha = (op, t) => t === 'tb_serie' ? B.erro('', 'x', 500) : null; a = await aparelho(B, {pressa: 20, semBaixar: true});
  assert.equal(await a.N.baixar(), false); assert.equal(a.N.estado.baixou, false); assert.equal(a.N.estado.sinc, 'offline'); assert.ok(a.N.estado.erro); assert.ok(a.eventos.includes('sinc'));
  B.falha = null; await espera(700); assert.equal(a.N.estado.baixou, true, 'tenta de novo sem ninguém tocar em nada');
});

test('falha 8: envio que nunca recebe resposta não trava a fila', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B, {pressa: 300}); let n = 0; B.atraso = op => op === 'grava' && !n++ ? 9e5 : 0;
  marca(a, 'r2'); await a.N.enviar(); marca(a, 'r3'); await espera(400); assert.equal(feitasNoBanco(B), 3); assert.equal(a.N.pendentes(), 0);
});

test('falha 9: gravar e sair na mesma hora não perde o registro', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B); a.rede.fora = true;
  a.N.grava('tb_medicao', {medicao_id: 'm1', valor: 77}); a.N.grava('tb_medicao', {medicao_id: 'm2', indicador_id: 'peso_kg', data_medicao: '2026-12-29', valor: 76}); await a.N.sair(); assert.equal(a.N.logado, false); await espera(1000);
  const b = await aparelho(B, {guardado: Object.defineProperty(Object.assign({}, a.guardado, logado()), '__abas', {value: []})}); await b.calmo();
  assert.equal(B.tab.tb_medicao.m1.valor, 77); assert.equal(B.tab.tb_medicao.m2.valor, 76); assert.ok(!Object.keys(a.guardado).some(k => /null$/.test(k)));
});

test('falha 9: app encerrado logo depois de gravar, sem aviso: a fila sozinha guarda a linha', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B); a.rede.fora = true; a.N.grava('tb_serie', {serie_id: 'nova', sessao_exercicio_id: 'x1', ordem: 4, carga_kg: 30}); await espera(1); a.fecha();
  const b = await aparelho(B, {guardado: Object.assign({}, a.guardado)}); await b.calmo(); assert.equal(B.tab.tb_serie.nova.carga_kg, 30);
});

test('falha 10: treino apagado em um aparelho e continuado no outro volta inteiro, sem linha presa', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B); b.rede.fora = true; marca(b, 'r2'); b.N.grava('tb_serie', {serie_id: 'r4', sessao_exercicio_id: 'x1', ordem: 4, concluida_em: '2026-12-28T10:20:00Z'});
  a.N.apagaArvore('tb_sessao', a.N.por('tb_sessao', 's1')); await a.calmo(); assert.equal(B.linhas('tb_serie').length, 0);
  await b.volta(); assert.equal(b.N.pendentes(), 0); assert.equal(b.N.recusados().length, 0); assert.ok(B.tab.tb_sessao.s1); assert.deepEqual(Object.keys(B.tab.tb_serie).sort(), ['r1', 'r2', 'r3', 'r4']); assert.equal(feitas(b), 3);
});

test('falha 10: treino apagado em um aparelho e não mexido no outro some dos dois', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B); a.N.apagaArvore('tb_sessao', a.N.por('tb_sessao', 's1')); await a.calmo(); await b.calmo();
  assert.equal(b.N.linhas('tb_sessao').length, 0); assert.equal(b.N.linhas('tb_serie').length, 0); assert.equal(B.linhas('tb_sessao').length, 0);
});

test('falha 10: exercício apagado em um aparelho e usado no outro volta com o treino', {timeout: 15000}, async () => {
  const B = cenario(); B.poe('tb_exercicio', {exercicio_id: 'e2', nome: 'Rosca'}); const a = await aparelho(B), b = await aparelho(B); b.rede.fora = true;
  b.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: 'x2', sessao_id: 's1', exercicio_id: 'e2', ordem: 2}); a.N.apagaArvore('tb_exercicio', a.N.por('tb_exercicio', 'e2')); await a.calmo(); await b.volta();
  assert.ok(B.tab.tb_exercicio.e2 && B.tab.tb_sessao_exercicio.x2); assert.equal(b.N.pendentes(), 0);
});

test('falha 10: recusa sem conserto aparece com a linha e pode ser descartada', {timeout: 15000}, async () => {
  const B = cenario(); const guardado = logado(); guardado['ps2:c:' + UID] = JSON.stringify({tb_serie: [{serie_id: 'orfa', usuario_id: UID, sessao_exercicio_id: 'sumiu', ordem: 1}]}); guardado['ps2:p:' + UID] = JSON.stringify({'tb_serie\u0001orfa': {t: 5}});
  const a = await aparelho(B, {guardado}); await a.N.enviar(); await espera(20); const r = a.N.recusados(); assert.equal(r.length, 1); assert.equal(r[0].linha.serie_id, 'orfa');
  await a.N.descarta(r); assert.equal(a.N.pendentes(), 0); assert.equal(a.N.estado.rejeitados, 0); assert.equal(a.N.por('tb_serie', 'orfa'), null); assert.equal(feitas(a), 1);
  assert.equal(JSON.parse(guardado['ps2:p:' + UID])['tb_serie\u0001orfa'], undefined);
});

test('falha 11: sair sem internet, ou com o serviço de contas fora, sai de verdade e guarda a fila', {timeout: 15000}, async () => {
  for (const caso of ['fora', 'semSaida']) {
    const B = cenario(), a = await aparelho(B); if (caso === 'fora') a.rede.fora = true; else { B.semSaida = true; B.falha = op => op === 'grava' ? B.erro('57014') : null; }
    marca(a, 'r2'); await a.N.sair(); assert.equal(a.N.logado, false, caso); assert.ok(a.eventos.includes('auth')); assert.equal(a.guardado[K_LOGIN], undefined); assert.equal(a.N.linhas('tb_serie').length, 0);
    const outra = await aparelho(B, {guardado: a.guardado, semBaixar: true}); assert.equal(outra.N.logado, false, 'reabrir não entra sozinho');
    B.falha = null; a.guardado[K_LOGIN] = logado()[K_LOGIN]; const c = await aparelho(B, {guardado: a.guardado}); assert.equal(c.N.pendentes(), 1); await c.calmo(); assert.equal(feitasNoBanco(B), 2);
  }
});

test('voltar para a tela baixa o que o outro aparelho fez', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B, {pressa: 200}), b = await aparelho(B); marca(b, 'r2'); await b.calmo(); a.visivel(); await espera(150); assert.equal(feitas(a), 2);
});

test('tabela de lista fixa que o banco tem conta como existente', {timeout: 15000}, async () => {
  const B = cenario(); let sem = 'tb_tipo_registro'; B.falha = (op, t) => t === sem ? B.erro('PGRST205', 'sem tabela', 404) : null; const a = await aparelho(B); assert.equal(a.N.tem('tb_tipo_registro'), false); assert.equal(a.N.tem('tb_tipo_serie'), true);
  B.leituras.length = 0; let pediu = 0; B.falha = (op, t) => { if (t === sem) pediu++; return null; }; await a.N.baixar(); assert.equal(pediu, 0, 'não pede de novo a cada descida'); const b = await aparelho(B); assert.equal(b.N.tem('tb_tipo_registro'), true);
});

test('atualização do app: guardado e fila da versão no ar continuam valendo', {timeout: 15000}, async () => {
  const B = cenario(), p = (t, k, x) => [t + '\u0001' + k, Object.assign({t: 1000}, x)], guardado = logado(), agora = '2026-12-28T10:30:00Z';
  B.poe('tb_medicao', {medicao_id: 'm0', indicador_id: 'peso_kg', data_medicao: '2026-12-01', valor: 82});
  const serie = i => Object.assign({}, B.tab.tb_serie['r' + i], i > 1 ? {concluida_em: agora, carga_kg: 40} : {});
  guardado['ps2:c:' + UID] = JSON.stringify({tb_perfil: B.linhas('tb_perfil'), tb_exercicio: B.linhas('tb_exercicio'), tb_sessao: [Object.assign({}, B.tab.tb_sessao.s1, {concluida_em: agora}), {sessao_id: 's9', usuario_id: UID, treino_id: null, data_sessao: '2026-12-29'}], tb_sessao_exercicio: B.linhas('tb_sessao_exercicio'),
    tb_serie: [serie(1), serie(2), serie(3)], tb_medicao: [Object.assign({}, B.tab.tb_medicao.m1, {valor: 79})]});
  guardado['ps2:p:' + UID] = JSON.stringify(Object.fromEntries([p('tb_sessao', 's1'), p('tb_sessao', 's9', {tent: 2}), p('tb_serie', 'r2'), p('tb_serie', 'r3', {erro: {cod: '23505', msg: 'x'}, n: 2, prox: 9e15, desde: 5}), p('tb_medicao', 'm1'), p('tb_medicao', 'm0', {del: {medicao_id: 'm0'}})]));
  const a = await aparelho(B, {guardado, fora: true, semBaixar: true}); assert.equal(a.N.pendentes(), 6); assert.equal(feitas(a), 3); marca(a, 'r2', 45); await espera(5);
  const b = await aparelho(B, {guardado, fora: true, semBaixar: true}); assert.equal(b.N.por('tb_serie', 'r2').carga_kg, 45); await b.volta();
  assert.equal(b.N.pendentes(), 0); assert.equal(feitasNoBanco(B), 3); assert.equal(B.tab.tb_serie.r2.carga_kg, 45); assert.equal(B.tab.tb_sessao.s1.concluida_em, agora); assert.ok(B.tab.tb_sessao.s9); assert.equal(B.tab.tb_medicao.m1.valor, 79); assert.equal(B.tab.tb_medicao.m0, undefined);
});

// ---------- a mesma rotina começada nos dois aparelhos sem internet ----------
// Aqui entram também as regras do treino, para juntar os dois de verdade e olhar o que ficou no banco.
const comRegras = a => { for (const f of ['calculos', 'treinador', 'treino-regras']) vm.runInContext(ler('js/' + f + '.js'), a.g); a.N.ouvir(t => { if ((t === 'dados' || t === 'sinc') && a.N.estado.sinc === 'ok') a.g.RT.limpaJuntados(); }); return a; };
const DIA = '2026-12-28';
async function mesmaRotina() {
  const B = banco(); base(B); delete B.tab.tb_sessao.s1; delete B.tab.tb_sessao_exercicio.x1; B.tab.tb_serie = {};
  B.poe('tb_plano', {plano_id: 'p1', nome: 'P', vigente_desde: '2026-12-01', vigente_ate: null}); B.poe('tb_treino', {treino_id: 't1', plano_id: 'p1', nome: 'Push', ordem: 1}); B.poe('tb_treino_exercicio', {treino_exercicio_id: 'te1', treino_id: 't1', exercicio_id: 'e1', ordem: 1, series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12});
  const a = comRegras(await aparelho(B)), b = comRegras(await aparelho(B)); a.rede.fora = b.rede.fora = true;
  [[a, 'a', 1], [b, 'b', 2]].forEach(([x, n, q]) => { x.N.grava('tb_sessao', {sessao_id: 's' + n, treino_id: 't1', data_sessao: DIA, iniciada_em: DIA + 'T10:0' + q + ':00.000Z', concluida_em: null, observacao: null}); x.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: 'x' + n, sessao_id: 's' + n, exercicio_id: 'e1', treino_exercicio_id: 'te1', ordem: 1});
    [1, 2, 3].forEach(i => x.N.grava('tb_serie', {serie_id: n + i, sessao_exercicio_id: 'x' + n, ordem: i, tipo_serie_id: 'trabalho', carga_kg: i <= q ? 40 + q : null, repeticoes: i <= q ? 10 : null, concluida_em: i <= q ? DIA + 'T10:1' + i + ':0' + q + '.000Z' : null})); });
  await a.volta(); await b.volta(); await a.calmo(); return {B, a, b};
}
const junta = x => { const s = x.N.por('tb_sessao', 'sa'), o = x.g.RT.repetido(s); assert.ok(o); return x.g.RT.juntaTreinos(s, o); };
const assenta = async (...xs) => { for (let i = 0; i < 4; i++) for (const x of xs) { await x.calmo(); await x.g.RT.limpaJuntados(); await x.calmo(); } };
const certo = (B, ...xs) => { assert.deepEqual(B.linhas('tb_sessao').map(s => s.sessao_id), ['sa']); assert.deepEqual(B.linhas('tb_serie').filter(r => r.concluida_em).map(r => r.serie_id).sort(), ['a1', 'b1', 'b2']);
  assert.ok(B.linhas('tb_serie').every(r => r.sessao_exercicio_id === 'xa')); xs.forEach(x => { assert.equal(x.N.recusados().length, 0); assert.equal(x.N.pendentes(), 0); assert.deepEqual(copia(x.N.linhas('tb_sessao').map(s => s.sessao_id)), ['sa']); assert.equal(feitas(x), 3); }); };

test('mesma rotina em dois aparelhos: juntar num deles deixa um treino só no banco e nos dois, com todas as séries', {timeout: 15000}, async () => {
  const {B, a, b} = await mesmaRotina(); assert.equal(B.linhas('tb_sessao').length, 2); assert.equal(feitasNoBanco(B), 3); const minimo = {n: 9}, apaga = B.falha;
  B.falha = () => { minimo.n = Math.min(minimo.n, feitasNoBanco(B)); return null; }; junta(a); await assenta(a, b); B.falha = apaga; certo(B, a, b); assert.equal(minimo.n, 3, 'em nenhum momento o banco ficou sem uma série');
});
test('mesma rotina: juntar sem internet, ou nos dois aparelhos ao mesmo tempo, chega no mesmo lugar', {timeout: 15000}, async () => {
  const {B, a, b} = await mesmaRotina(); a.rede.fora = b.rede.fora = true; junta(a); junta(b); await a.volta(); await b.volta(); await assenta(a, b); certo(B, a, b);
});
test('mesma rotina: série marcada no treino que ia sair não se perde, e o app volta a oferecer', {timeout: 15000}, async () => {
  const {B, a, b} = await mesmaRotina(); await b.calmo(); b.rede.fora = true; b.N.grava('tb_serie', Object.assign({}, b.N.por('tb_serie', 'b3'), {carga_kg: 50, repeticoes: 8, concluida_em: DIA + 'T10:20:00.000Z'}));
  junta(a); await assenta(a); assert.equal(B.linhas('tb_sessao').length, 1); await b.volta(); await assenta(b, a);
  assert.equal(feitasNoBanco(B), 4); assert.equal(b.N.recusados().length, 0); junta(a); await assenta(a, b); assert.equal(feitasNoBanco(B), 4); assert.deepEqual(B.linhas('tb_sessao').map(s => s.sessao_id), ['sa']);
});

// ---------- rodada 2 da auditoria ----------
const TETO = 5e6;      // letras que o navegador deixa guardar
const lotado = a => { const cheio = (k, v) => Object.keys(a.guardado).reduce((n, x) => n + (x === k ? 0 : x.length + String(a.guardado[x]).length), k.length + v.length) > TETO, poe = a.g.localStorage.setItem; a.g.localStorage.setItem = (k, v) => { if (cheio(k, String(v))) throw new Error('QuotaExceededError'); poe(k, v); }; };
const sessao = (a, o) => a.N.grava('tb_sessao', Object.assign({}, a.N.por('tb_sessao', 's1'), o)), pesa = (a, kg) => a.N.grava('tb_medicao', Object.assign({}, a.N.por('tb_medicao', 'm1'), {valor: kg}));

test('rodada 2, falha 2: correção feita numa aba durante o envio da outra não se perde', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B, {guardado: a.guardado}); B.atraso = (op, t) => op === 'grava' && t === 'tb_sessao' ? 120 : 0;
  pesa(a, 81); sessao(a, {observacao: 'x'}); const e = a.N.enviar(); while (B.tab.tb_medicao.m1.valor !== 81) await espera(2); await espera(10);
  pesa(b, 82); await e; await espera(30); assert.equal(b.N.por('tb_medicao', 'm1').valor, 82); assert.equal(a.N.por('tb_medicao', 'm1').valor, 82); assert.equal(a.N.pendentes(), 1, 'a correção continua na fila');
  B.atraso = null; await a.calmo(); assert.equal(B.tab.tb_medicao.m1.valor, 82); assert.equal(b.N.por('tb_medicao', 'm1').valor, 82);
});

test('rodada 2, falha 2: exclusão, linha nova e correção durante o próprio pedido, com a outra aba enviando', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B, {guardado: a.guardado}); B.atraso = (op, t) => op === 'grava' ? 60 : 0;
  a.N.grava('tb_cardio', {cardio_id: 'c1', duracao_min: 20}); a.N.grava('tb_cardio', {cardio_id: 'c2', duracao_min: 20}); pesa(a, 81); sessao(a, {observacao: 'x'}); await espera(5);
  const e = a.N.enviar(); while (B.tab.tb_medicao.m1.valor !== 81) await espera(2); pesa(b, 82);      // o pedido do 81 ainda não voltou
  while (!(B.tab.tb_cardio || {}).c1) await espera(2); await espera(1); b.N.apaga('tb_cardio', b.N.por('tb_cardio', 'c1')); b.N.grava('tb_cardio', Object.assign({}, b.N.por('tb_cardio', 'c2'), {duracao_min: 35}));
  await e; B.atraso = null; await a.calmo(); await b.calmo(); assert.equal(B.tab.tb_medicao.m1.valor, 82); assert.equal(B.tab.tb_cardio.c1, undefined); assert.equal(B.tab.tb_cardio.c2.duracao_min, 35); assert.equal(a.N.por('tb_cardio', 'c1'), null);
});

test('rodada 2, falha 2: as duas abas mudam a mesma linha em seguida: vale a última', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B, {guardado: a.guardado}); a.rede.fora = b.rede.fora = true;
  pesa(a, 81); await espera(10); pesa(b, 82); await espera(1200); assert.equal(a.N.por('tb_medicao', 'm1').valor, 82); assert.equal(b.N.por('tb_medicao', 'm1').valor, 82);
  b.fecha(); await a.volta(); assert.equal(B.tab.tb_medicao.m1.valor, 82);
});

test('rodada 2, falha 4: pedido que saiu sem login não perde a exclusão nem vira recusa', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B); B.falha = () => ({data: null, error: {code: '42501', message: 'permission denied'}, status: 401});
  a.N.apagaArvore('tb_sessao', a.N.por('tb_sessao', 's1')); await a.N.enviar(); pesa(a, 81); await a.N.enviar();
  assert.equal(a.N.pendentes(), 2); assert.equal(a.N.recusados().length, 0); assert.equal(a.N.estado.sinc, 'offline');
  B.falha = null; await a.calmo(); assert.equal(B.linhas('tb_sessao').length, 0); assert.equal(a.N.linhas('tb_sessao').length, 0); assert.equal(B.tab.tb_medicao.m1.valor, 81);
  B.falha = op => op === 'apaga' ? {data: null, error: {code: '42501', message: 'negado'}, status: 403} : null; a.N.apaga('tb_medicao', a.N.por('tb_medicao', 'm1')); await a.N.enviar(); assert.equal(a.N.pendentes(), 0, 'com login, recusa de verdade sai da fila');
});

test('rodada 2, falha 6: pausar num aparelho e concluir no outro: fica concluído, sem recusa', {timeout: 15000}, async () => {
  for (const primeiro of ['pausa', 'conclui']) {
    const B = cenario(), a = await aparelho(B), b = await aparelho(B), fim = '2026-12-28T11:00:00.000Z'; a.rede.fora = b.rede.fora = true;
    sessao(a, {pausada_em: '2026-12-28T10:30:00.000Z', observacao: 'de A'}); sessao(b, {concluida_em: fim, pausa_segundos: 60, esforco_percebido: 7});
    for (const x of primeiro === 'pausa' ? [a, b] : [b, a]) await x.volta(); await a.calmo(); await b.calmo();
    const s = B.tab.tb_sessao.s1; assert.deepEqual([s.concluida_em, s.pausada_em, s.pausa_segundos, s.observacao, s.esforco_percebido], [fim, null, 60, 'de A', 7], primeiro);
    for (const x of [a, b]) { assert.equal(x.N.recusados().length, 0); assert.equal(x.N.pendentes(), 0); assert.equal(x.N.por('tb_sessao', 's1').pausada_em, null); }
  }
});

test('rodada 2, falha 6: início corrigido num aparelho e término no outro: valem os dois do lado que concluiu', {timeout: 15000}, async () => {
  for (const primeiro of ['inicio', 'fim']) {
    const B = cenario(); B.tab.tb_sessao.s1.iniciada_em = '2026-12-28T10:00:00.000Z'; const a = await aparelho(B), b = await aparelho(B); a.rede.fora = b.rede.fora = true;
    sessao(a, {iniciada_em: '2026-12-28T12:00:00.000Z'}); sessao(b, {concluida_em: '2026-12-28T11:00:00.000Z'});
    for (const x of primeiro === 'inicio' ? [a, b] : [b, a]) await x.volta(); await a.calmo(); await b.calmo();
    const s = B.tab.tb_sessao.s1; assert.deepEqual([s.iniciada_em, s.concluida_em], ['2026-12-28T10:00:00.000Z', '2026-12-28T11:00:00.000Z'], primeiro); assert.equal(a.N.pendentes() + b.N.pendentes(), 0);
  }
});

test('rodada 2, falha 7: histórico de 27 mil séries cabe no aparelho e abre sem internet, com a fila', {timeout: 60000}, async () => {
  const B = cenario(), id = () => globalThis.crypto.randomUUID(), T = 9000;
  for (let i = 0; i < T; i++) { const x = id(); B.poe('tb_sessao_exercicio', {sessao_exercicio_id: x, sessao_id: 's1', exercicio_id: 'e1', ordem: i + 2, observacao: null, treino_exercicio_id: null, grupo_superserie: null});
    for (let k = 1; k < 4; k++) { const r = id(); B.poe('tb_serie', {serie_id: r, sessao_exercicio_id: x, ordem: k, tipo_serie_id: 'normal', carga_kg: 40 + (i % 60), repeticoes: 8 + k, repeticoes_reserva: null, tempo_segundos: null, distancia_m: null, concluida_em: new Date(1.7e12 + i * 6e5 + k).toISOString()}); } }
  const a = await aparelho(B, {semBaixar: true}); lotado(a); await a.N.baixar(); assert.equal(a.N.linhas('tb_serie').length, T * 3 + 3); assert.equal(a.eventos.includes('cheio'), false);
  a.rede.fora = true; marca(a, 'r2'); await espera(1500); a.fecha(); const antes = JSON.stringify(a.N.linhas('tb_serie').map(r => JSON.stringify(Object.entries(r).sort())).sort());
  const c = await aparelho(B, {guardado: a.guardado, fora: true, semBaixar: true}); assert.equal(c.N.linhas('tb_serie').length, T * 3 + 3); assert.equal(c.N.pendentes(), 1);
  assert.equal(JSON.stringify(c.N.linhas('tb_serie').map(r => JSON.stringify(Object.entries(r).sort())).sort()), antes, 'cada campo volta igual'); assert.ok(a.guardado['ps2:z:' + UID].length < 3.5e6, 'sobra espaço: ' + a.guardado['ps2:z:' + UID].length); assert.equal(a.guardado['ps2:c:' + UID], undefined);
  const d = await aparelho(B, {guardado: a.guardado, fora: true, semBaixar: true}); marca(c, 'r3'); await espera(1500); assert.equal(d.N.por('tb_serie', 'r3').carga_kg, 40, 'a outra aba acompanha');
});

test('rodada 2: em rede lenta os pedidos diminuem até caber no prazo e a fila anda', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B, {pressa: 200}); B.atraso = (op, t, rede, x) => op === 'grava' ? x.length * .4 : 0;      // o prazo aqui é de 150 ms: 500 linhas não chegam a tempo
  for (let i = 0; i < 600; i++) a.N.grava('tb_serie', {serie_id: 'n' + i, sessao_exercicio_id: 'x1', ordem: 10 + i, carga_kg: 1});
  for (let i = 0; i < 300; i++) a.N.grava('tb_cardio', {cardio_id: 'c' + i, duracao_min: 1});
  a.N.linhas('tb_serie').filter(r => r.carga_kg === 1).forEach((r, i) => { const x = 'y' + (i % 100); if (!a.N.por('tb_sessao_exercicio', x)) a.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: x, sessao_id: 's1', exercicio_id: 'e1', ordem: 100 + (i % 100)}); a.N.grava('tb_serie', Object.assign({}, r, {sessao_exercicio_id: x})); });
  for (let i = 0; i < 300 && a.N.pendentes(); i++) { await a.N.enviar(); await espera(10); } assert.equal(a.N.pendentes(), 0); assert.equal(B.linhas('tb_serie').length, 603); assert.equal(B.linhas('tb_cardio').length, 300);
});

test('rodada 2: sair sem internet numa aba fecha a outra, e o que não subiu fica guardado', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B, {guardado: a.guardado}); a.rede.fora = b.rede.fora = true; marca(b, 'r2'); await espera(10);
  await a.N.sair(); await espera(20); assert.equal(b.N.logado, false); assert.equal(b.N.linhas('tb_serie').length, 0); assert.ok(b.eventos.includes('auth'));
  a.guardado[K_LOGIN] = logado()[K_LOGIN]; const c = await aparelho(B, {guardado: a.guardado}); await c.calmo(); assert.equal(feitasNoBanco(B), 2);
});

test('rodada 2: exercício criado nos dois aparelhos: nenhuma nota se perde', {timeout: 15000}, async () => {
  const longa = 'x'.repeat(200), casos = [['pino 4', null, 'pino 4'], [null, 'banco 3', 'banco 3'], ['pino 4', 'banco 3', 'pino 4 / banco 3'], ['pino 4', 'pino 4', 'pino 4'], [longa, 'y'.repeat(200), longa]];
  for (const [deA, deB, fica] of casos) {
    const B = cenario(), a = await aparelho(B), b = await aparelho(B); a.rede.fora = b.rede.fora = true;
    for (const [x, id, nota] of [[a, 'ea', deA], [b, 'eb', deB]]) { x.N.grava('tb_exercicio', {exercicio_id: id, nome: 'Zercher', anotacao: nota, ativo: true}); x.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: 'x' + id, sessao_id: 's1', exercicio_id: id, ordem: id === 'ea' ? 2 : 3}); }
    await a.volta(); await b.volta(); await a.calmo(); const ex = B.linhas('tb_exercicio').filter(e => e.nome === 'Zercher');
    assert.deepEqual(ex.map(e => [e.exercicio_id, e.anotacao]), [['ea', fica]]); assert.equal(B.tab.tb_sessao_exercicio.xeb.exercicio_id, 'ea'); assert.equal(a.N.por('tb_exercicio', 'ea').anotacao, fica); assert.equal(b.N.pendentes(), 0);
    assert.deepEqual(B.linhas('tb_recado').map(r => r.texto), fica === longa ? ['Nota que não coube em Zercher: ' + deB] : []);
  }
  const B = cenario(), a = await aparelho(B), b = await aparelho(B); a.rede.fora = b.rede.fora = true;
  a.N.grava('tb_checkin_semanal', {checkin_semanal_id: 'ca', data_inicio_semana: '2026-12-28', observacao: 'dormi mal'}); b.N.grava('tb_checkin_semanal', {checkin_semanal_id: 'cb', data_inicio_semana: '2026-12-28', observacao: null});
  await a.volta(); await b.volta(); assert.deepEqual(B.linhas('tb_checkin_semanal').map(r => r.observacao), ['dormi mal']);
});

test('rodada 2: série por fazer apagada num aparelho não leva a que o outro já fez', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B); a.rede.fora = true;
  marca(b, 'r3'); await b.calmo(); a.N.apaga('tb_serie', a.N.por('tb_serie', 'r3')); a.N.apaga('tb_serie', a.N.por('tb_serie', 'r2')); assert.equal(a.N.linhas('tb_serie').length, 1);
  await a.volta(); await a.N.baixar(); assert.equal(B.tab.tb_serie.r3.carga_kg, 40); assert.ok(a.N.por('tb_serie', 'r3').concluida_em, 'volta para a tela'); assert.equal(B.tab.tb_serie.r2, undefined, 'a que ninguém fez sai');
  // a que a pessoa viu feita, ou desmarcou antes de apagar, sai
  a.rede.fora = true; a.N.apaga('tb_serie', a.N.por('tb_serie', 'r1')); a.N.grava('tb_serie', Object.assign({}, a.N.por('tb_serie', 'r3'), {concluida_em: null})); a.N.apaga('tb_serie', a.N.por('tb_serie', 'r3'));
  await a.volta(); assert.equal(B.linhas('tb_serie').length, 0); await b.calmo(); assert.equal(b.N.linhas('tb_serie').length, 0);
});
