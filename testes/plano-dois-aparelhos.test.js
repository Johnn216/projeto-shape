// Plano com dois aparelhos na mesma conta. Cada aparelho é um mundo separado (memória e código próprios) e os dois usam um banco só.
// O banco é de mentira, mas segue as regras do real que importam aqui: pedido inteiro ou nada, vínculos, exclusão em cascata,
// treino com sessão não pode ser apagado e só existe um plano aberto por conta.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), vm = require('node:vm'), {webcrypto} = require('node:crypto');
const {ler} = require('./apoio');

const UID = '00000000-0000-4000-8000-000000000001', DIA = 864e5;
const CODIGO = ['semente', 'nucleo', 'treinador', 'catalogo-itens', 'desenhos', 'catalogo', 'classificacao', 'programas', 'plano', 'gerador'].map(f => new vm.Script(ler('js/' + f + '.js'), {filename: 'site/js/' + f + '.js'}));
const MAES = {tb_exercicio_musculo: {exercicio_id: 'tb_exercicio'}, tb_treino: {plano_id: 'tb_plano'}, tb_plano_orientacao: {plano_id: 'tb_plano'}, tb_plano_dia: {plano_id: 'tb_plano', treino_id: 'tb_treino'},
  tb_treino_exercicio: {treino_id: 'tb_treino', exercicio_id: 'tb_exercicio'}, tb_treino_serie: {treino_exercicio_id: 'tb_treino_exercicio'}, tb_sessao: {treino_id: 'tb_treino'},
  tb_sessao_exercicio: {sessao_id: 'tb_sessao', exercicio_id: 'tb_exercicio', treino_exercicio_id: 'tb_treino_exercicio'}, tb_serie: {sessao_exercicio_id: 'tb_sessao_exercicio'}};
const LEVA = {tb_plano: [['tb_treino', 'plano_id'], ['tb_plano_dia', 'plano_id'], ['tb_plano_orientacao', 'plano_id']], tb_treino: [['tb_treino_exercicio', 'treino_id'], ['tb_plano_dia', 'treino_id']],
  tb_treino_exercicio: [['tb_treino_serie', 'treino_exercicio_id']], tb_sessao: [['tb_sessao_exercicio', 'sessao_id']], tb_sessao_exercicio: [['tb_serie', 'sessao_exercicio_id']]};
const UNICAS = {tb_treino: ['plano_id', 'ordem'], tb_treino_exercicio: ['treino_id', 'ordem'], tb_treino_serie: ['treino_exercicio_id', 'ordem'], tb_sessao_exercicio: ['sessao_id', 'ordem'], tb_serie: ['sessao_exercicio_id', 'ordem'], tb_exercicio: ['nome']};

const copia = x => JSON.parse(JSON.stringify(x)), erro = (code, message) => ({data: null, error: {code, message, details: null}});
let B, avanco = 0, criacao = 0;
const agoraReal = Date.now;
// Cada sincronização adianta o relógio alguns minutos. Começar ao meio-dia impede que o teste vire o dia no meio quando roda perto da meia-noite.
const meioDia = () => new Date(agoraReal()).setHours(12, 0, 0, 0) - agoraReal();
class Relogio extends Date { constructor(...a) { if (a.length) super(...a); else super(agoraReal() + avanco); } static now() { return agoraReal() + avanco; } }
const tab = t => B[t] || (B[t] = {}), linhasB = t => Object.values(tab(t));

function insere(N, t, rs, soNovas) {
  const novo = Object.assign({}, tab(t)), pk = r => (N.TAB[t] || [Object.keys(r)[0]]).map(c => r[c]).join('|'); if (soNovas) rs = rs.filter(r => !novo[pk(r)]);
  for (const r of rs) {
    const k = pk(r); novo[k] = Object.assign({criado_em: new Date(agoraReal() + avanco + ++criacao).toISOString()}, novo[k], r); const l = novo[k];
    if (t === 'tb_plano' && !l.vigente_ate && Object.values(novo).filter(p => !p.vigente_ate).length > 1) return erro('23505', 'uq_plano_vigente');
    if (t === 'tb_sessao' && !l.treino_id && !l.nome) return erro('23514', 'sessão sem treino precisa de nome');
    for (const c of Object.keys(MAES[t] || {})) if (l[c] != null && !tab(MAES[t][c])[l[c]]) return erro('23503', t + ' sem ' + MAES[t][c]);
  }
  if (UNICAS[t]) { const v = Object.values(novo).map(r => UNICAS[t].map(c => r[c]).join('|')); if (new Set(v).size < v.length) return erro('23505', 'repetido em ' + t); }
  B[t] = novo; return {data: soNovas ? rs : null, error: null};
}
function muda(N, t, onde, valores) { const l = linhasB(t).find(r => onde.every(([c, v]) => (r[c] == null ? null : r[c]) === v)); if (!l) return {data: [], error: null}; const r = insere(N, t, [Object.assign({}, l, valores)]); return r.error ? r : {data: [l], error: null}; }
function remove(t, onde) {
  const antes = B; B = Object.fromEntries(Object.entries(B).map(([k, v]) => [k, Object.assign({}, v)])); let presa = false;
  (function some(t2, cond) { Object.entries(tab(t2)).forEach(([k, r]) => { if (!Object.keys(cond).every(c => r[c] === cond[c])) return; delete B[t2][k];
    if (t2 === 'tb_treino' && linhasB('tb_sessao').some(s => s.treino_id === r.treino_id)) presa = true;
    if (t2 === 'tb_treino_exercicio') Object.entries(tab('tb_sessao_exercicio')).forEach(([q, se]) => { if (se.treino_exercicio_id === r.treino_exercicio_id) B.tb_sessao_exercicio[q] = Object.assign({}, se, {treino_exercicio_id: null}); });
    (LEVA[t2] || []).forEach(([f, c]) => some(f, {[c]: r[c]})); }); })(t, onde);
  if (presa) { B = antes; return erro('23503', 'treino com sessão'); }
  return {data: null, error: null};
}

const espera = async () => { for (let i = 0; i < 80; i++) await new Promise(ok => setImmediate(ok)); };
async function aparelho() {
  const a = {rede: true}, guardado = {}, fora = {data: null, error: {message: 'Failed to fetch'}};
  const g = vm.createContext({console: {log() {}, warn() {}, error: console.error}, URL, crypto: webcrypto, Date: Relogio, setTimeout: () => 0, clearTimeout() {}, addEventListener() {},
    localStorage: {getItem: k => k in guardado ? guardado[k] : null, setItem: (k, v) => { guardado[k] = String(v); }, removeItem: k => { delete guardado[k]; }}});
  CODIGO.forEach(s => s.runInContext(g)); const {N} = g;
  g.supabase = {createClient: () => ({
    auth: {getSession: async () => ({data: {session: {access_token: 'x', user: {id: UID, email: 'a@exemplo.invalid'}}}}), onAuthStateChange() {}},
    from: t => ({
      upsert: (rs, op) => { const vai = async so => a.rede ? insere(N, t, copia(rs), so) : fora; return op && op.ignoreDuplicates ? {select: () => vai(true)} : vai(); },
      update: v => { const onde = [], q = {match: m => { onde.push(...Object.entries(m)); return q; }, eq: (c, x) => { onde.push([c, x]); return q; }, is: (c, x) => { onde.push([c, x]); return q; }, select: () => q, then: (ok, no) => Promise.resolve(a.rede ? muda(N, t, onde, copia(v)) : fora).then(ok, no)}; return q; },
      delete: () => ({match: m => { const q = {is: (c, v) => { m = Object.assign({}, m, {[c]: v}); return q; }, select: () => q, then: (ok, no) => Promise.resolve(a.rede ? remove(t, copia(m)) : fora).then(ok, no)}; return q; }}),
      select: () => { let f1 = () => true; const q = {order: () => q, in: (c, vs) => { f1 = r => vs.includes(r[c]); return q; }, range: async (i, f) => a.rede ? {data: copia(linhasB(t).filter(f1).slice(i, f + 1)), error: null} : fora}; return q; }
    })})};
  N.ouvir(tipo => { if (tipo === 'dados') g.PL.limparVazios(); });      // o que o app.js faz a cada descida
  await N.iniciar({url: 'https://x.exemplo.invalid', chave: 'k'});
  return Object.assign(a, {g, N, T: g.T, PL: g.PL,
    async sinc() { for (let i = 0; i < 4; i++) { avanco += 61000; await N.baixar(); await espera(); await N.enviar(); await espera(); } },
    treina(nome, series, data) {
      const U = N.U, t = g.T.treinos().find(x => x.nome === nome), te = g.T.prescricao(t.treino_id)[0], sid = U.uuid(), seid = U.uuid();
      N.grava('tb_sessao', {sessao_id: sid, treino_id: t.treino_id, data_sessao: data || U.hoje(), iniciada_em: U.agora(), concluida_em: null});
      N.grava('tb_sessao_exercicio', {sessao_exercicio_id: seid, sessao_id: sid, exercicio_id: te.exercicio_id, treino_exercicio_id: te.treino_exercicio_id, ordem: 1});
      for (let i = 1; i <= series; i++) N.grava('tb_serie', {serie_id: U.uuid(), sessao_exercicio_id: seid, ordem: i, tipo_serie_id: 'trabalho', carga_kg: 20, repeticoes: 10, concluida_em: U.agora()});
      return sid;
    },
    edita(muda) { const d = g.PL.rascunho(); (muda || (x => { x.treinos[0].ex[0].series_alvo = 5; }))(d); return g.PL.salvar(d); },
    resumo: () => g.T.treinos().map(t => t.nome + ':' + g.T.prescricao(t.treino_id).length).join(' ')});
}
// Dois aparelhos abertos, com o plano da conta já baixado nos dois.
async function dupla() {
  B = {}; avanco = meioDia(); const a = await aparelho(), S = a.g.SEMENTE;
  a.N.semear({nome: 'Teste', peso_kg: 80, peso_meta_kg: 75, altura_cm: 175, regioes: [], plano: S.PLANO_GERAL}); await a.sinc();
  const b = await aparelho(); await b.sinc();
  assert.equal(a.N.pendentes(), 0); assert.equal(b.N.pendentes(), 0); assert.ok(b.T.treinos().length > 1);
  return [a, b];
}
// Nada preso em nenhum aparelho, os dois veem o mesmo plano e o banco tem um plano aberto só.
async function emPaz(a, b, series) {
  for (let i = 0; i < 2; i++) { await a.sinc(); await b.sinc(); }
  assert.equal(linhasB('tb_serie').length, series, 'séries no banco');
  for (const [nome, x] of [['A', a], ['B', b]]) {
    assert.equal(x.N.pendentes(), 0, nome + ' com linha presa: ' + JSON.stringify(x.N.recusados().map(r => r.tabela + ' ' + r.erro)));
    assert.equal(x.N.linhas('tb_serie').length, series, 'séries no aparelho ' + nome);
    assert.equal(x.N.linhas('tb_plano').filter(p => !p.vigente_ate).length, 1, 'plano aberto no aparelho ' + nome);
  }
  assert.equal(a.resumo(), b.resumo());
}

test('treino feito sem internet entra mesmo que o plano mude em outro aparelho', async () => {
  const [a, b] = await dupla(), nome = a.T.treinos()[0].nome;
  b.rede = false; b.treina(nome, 3);
  a.edita(); await a.sinc(); await a.sinc();
  b.rede = true; await emPaz(a, b, 3);
  assert.equal(b.T.prescricao(b.T.treinos()[0].treino_id)[0].series_alvo, 5, 'a mudança feita no outro aparelho vale');
});

test('o mesmo quando o plano já vem de uma versão com treino feito', async () => {
  const [a, b] = await dupla(), [t1, t2] = a.T.treinos();
  a.treina(t2.nome, 1, a.N.U.addDias(a.N.U.hoje(), -2)); a.edita(); await a.sinc(); await b.sinc();
  b.rede = false; b.treina(t1.nome, 3);
  a.edita(d => { d.treinos[0].ex[0].series_alvo = 4; }); await a.sinc(); await a.sinc();
  b.rede = true; await emPaz(a, b, 4);
});

test('o treino de hoje feito em outro aparelho aparece feito no plano novo', async () => {
  const [a, b] = await dupla(), nome = a.T.treinos()[0].nome;
  b.rede = false; const sid = b.treina(nome, 3);
  a.edita(); await a.sinc(); b.rede = true; await emPaz(a, b, 3);
  for (const x of [a, b]) {
    const t = x.T.treinos().find(y => y.nome === nome), s = x.T.sessaoDe(t.treino_id, x.N.U.hoje()); assert.ok(s, 'sessão ligada ao plano em uso'); assert.equal(s.sessao_id, sid);
    assert.equal(x.T.exDaSessao(sid)[0].treino_exercicio_id, x.T.prescricao(t.treino_id)[0].treino_exercicio_id);
  }
});

test('aparelho aberto com dados velhos edita o plano sem estragar nada', async () => {
  const [pc, cel] = await dupla(), antes = pc.resumo();
  cel.treina(cel.T.treinos()[0].nome, 3); await cel.sinc();
  pc.edita(); await pc.N.enviar(); await espera();      // o computador não baixou nada desde que abriu
  await emPaz(pc, cel, 3);
  assert.equal(pc.resumo(), antes, 'mesmos treinos, com os mesmos exercícios');
  assert.equal(cel.T.prescricao(cel.T.treinos()[0].treino_id)[0].series_alvo, 5);
});

test('plano mudado nos dois aparelhos: vale um só, inteiro, e nada fica preso', async () => {
  const [a, b] = await dupla(), n = a.T.treinos().length;
  b.rede = false; b.treina(b.T.treinos()[0].nome, 2); b.edita(d => { d.treinos[0].ex[0].series_alvo = 2; });
  a.edita(); await a.sinc(); b.rede = true; await emPaz(a, b, 2);
  assert.equal(a.T.treinos().length, n);
  assert.equal(a.T.prescricao(a.T.treinos()[0].treino_id)[0].series_alvo, 2, 'vale a mudança que chegou por último');
});

test('treino que já ficou preso porque a rotina foi apagada do banco se solta', async () => {
  const [a, b] = await dupla(), t = a.T.treinos()[0];
  b.rede = false; const sid = b.treina(t.nome, 3);
  // a versão antiga do app, em outro aparelho, trocou a rotina no lugar: a de antes não existe mais
  const nova = Object.assign({}, tab('tb_treino')[t.treino_id], {treino_id: a.N.U.uuid()}), ex = linhasB('tb_treino_exercicio').filter(e => e.treino_id === t.treino_id), dias = linhasB('tb_plano_dia').filter(d => d.treino_id === t.treino_id);
  assert.equal(remove('tb_treino', {treino_id: t.treino_id}).error, null);
  insere(a.N, 'tb_treino', [nova]); insere(a.N, 'tb_treino_exercicio', ex.map(e => Object.assign({}, e, {treino_id: nova.treino_id, treino_exercicio_id: a.N.U.uuid()}))); insere(a.N, 'tb_plano_dia', dias.map(d => Object.assign({}, d, {treino_id: nova.treino_id})));
  b.rede = true; await emPaz(a, b, 3);
  assert.equal(b.N.por('tb_sessao', sid).treino_id, nova.treino_id, 'a rotina com os mesmos exercícios assume o treino');
});

test('rotina apagada sem outra parecida: o treino fica guardado como treino livre', async () => {
  const [a, b] = await dupla(), t = a.T.treinos()[0];
  b.rede = false; const sid = b.treina(t.nome, 3);
  const exs = new Set(linhasB('tb_treino_exercicio').filter(e => e.treino_id === t.treino_id).map(e => e.exercicio_id));
  linhasB('tb_treino').filter(x => linhasB('tb_treino_exercicio').some(e => e.treino_id === x.treino_id && exs.has(e.exercicio_id))).forEach(x => remove('tb_treino', {treino_id: x.treino_id}));
  b.rede = true; await emPaz(a, b, 3);
  const s = a.N.por('tb_sessao', sid); assert.equal(s.treino_id, null); assert.ok(s.nome);
});

test('versão fechada e sem treino só some depois do prazo, e a em uso nunca', async () => {
  const [a, b] = await dupla();
  a.edita(); await emPaz(a, b, 0);
  assert.equal(linhasB('tb_plano').length, 2, 'a versão fechada espera por um aparelho sem internet');
  avanco += 31 * DIA; await emPaz(a, b, 0);
  assert.equal(linhasB('tb_plano').length, 1); assert.equal(a.T.treinos().length, b.T.treinos().length); assert.ok(a.T.treinos().length > 1);
});

test('mudar o plano muitas vezes no mesmo dia não acumula versões sem fim', async () => {
  const [a, b] = await dupla();
  for (let i = 0; i < 14; i++) { a.edita(d => { d.treinos[0].ex[0].series_alvo = 1 + i % 5; }); await a.sinc(); }
  await emPaz(a, b, 0);
  assert.ok(linhasB('tb_plano').length <= 9, linhasB('tb_plano').length + ' versões');
});
