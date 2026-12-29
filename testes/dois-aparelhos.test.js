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
// vínculos: "leva" apaga junto, "solta" esvazia o campo, e sem nada o banco recusa apagar a mãe
const MAES = {tb_exercicio: [['importacao_id', 'tb_importacao', 'solta']], tb_exercicio_musculo: [['exercicio_id', 'tb_exercicio', 'leva']], tb_sessao: [['treino_id', 'tb_treino'], ['importacao_id', 'tb_importacao', 'leva']],
  tb_sessao_exercicio: [['sessao_id', 'tb_sessao', 'leva'], ['exercicio_id', 'tb_exercicio'], ['treino_exercicio_id', 'tb_treino_exercicio', 'solta']], tb_serie: [['sessao_exercicio_id', 'tb_sessao_exercicio', 'leva']],
  tb_treino: [['plano_id', 'tb_plano', 'leva']], tb_treino_exercicio: [['treino_id', 'tb_treino', 'leva'], ['exercicio_id', 'tb_exercicio']], tb_medicao: [['importacao_id', 'tb_importacao', 'leva']]};
const DUAS_CASAS = {tb_medicao: 'valor', tb_serie: 'carga_kg'};      // o banco guarda com duas casas
const CONFERE = {tb_sessao: r => !(r.concluida_em && r.pausada_em) && !(r.concluida_em && r.iniciada_em && Date.parse(r.iniciada_em) > Date.parse(r.concluida_em))};
function banco() {
  const B = {tab: {}, falha: null, atraso: null, leituras: [], pk: null}, tab = t => B.tab[t] || (B.tab[t] = {}), ch = (t, r) => B.pk(t).map(c => r[c]).join('|');
  const erro = (code, message, status) => ({data: null, error: Object.assign({message: message || code}, code ? {code} : {}), status: status || 400});
  const bate = (a, b) => (a == null ? null : a) === b || (typeof a === 'string' && typeof b === 'string' && /^\d{4}-\d\d-\d\dT/.test(a) && Date.parse(a) === Date.parse(b));
  const ops = {
    le: (t, f) => { B.leituras.push(t); return {data: copia(Object.values(tab(t)).filter(r => !f || f[1].includes(r[f[0]]))), error: null, status: 200}; },
    // linha nova: quem já está lá não é coberto (ON CONFLICT DO NOTHING); devolve só as que entraram
    cria: (t, rs) => { const livres = rs.filter(r => !tab(t)[ch(t, r)]), e = ops.grava(t, livres); return e.error ? e : {data: copia(livres), error: null, status: 201}; },
    muda: (t, {onde, valores}) => { const k = Object.keys(tab(t)).find(x => onde.every(([c, v]) => bate(tab(t)[x][c], v))); if (!k) return {data: [], error: null, status: 200}; const e = ops.grava(t, [Object.assign({}, tab(t)[k], valores)]); return e.error ? e : {data: [copia(tab(t)[k])], error: null, status: 200}; },
    grava: (t, rs) => {
      const novo = Object.assign({}, tab(t));
      for (const r of rs) { for (const [c, m] of MAES[t] || []) if (r[c] != null && !tab(m)[r[c]]) return erro('23503', t + ' sem ' + m); const n = novo[ch(t, r)] = Object.assign({}, novo[ch(t, r)], r), c2 = DUAS_CASAS[t]; if (typeof n[c2] === 'number') n[c2] = Math.round(n[c2] * 100) / 100; if (CONFERE[t] && !CONFERE[t](novo[ch(t, r)])) return erro('23514', 'campos que não combinam em ' + t); }
      for (const u of UNICAS[t] || []) { const v = Object.values(novo).map(r => u.map(c => r[c]).join('|')); if (new Set(v).size < v.length) return erro('23505', 'repetido em ' + t, 409); }
      if (ABERTAS[t] && Object.values(novo).filter(r => r[ABERTAS[t]] == null).length > 1) return erro('23505', 'dois abertos em ' + t, 409);
      B.tab[t] = novo; return {data: null, error: null, status: 201};
    },
    apaga: (t, onde) => {
      const foi = [], antes = Object.assign({}, B.tab), dela = (t2, r, f) => f(Object.keys(MAES).flatMap(x => MAES[x].filter(m => m[1] === t2).flatMap(([c, , como]) => Object.keys(tab(x)).filter(k => tab(x)[k][c] === r[B.pk(t2)[0]]).map(k => [x, k, c, como])))), saiu = [];
      Object.keys(antes).forEach(x => { B.tab[x] = Object.assign({}, antes[x]); });
      const some = (t2, k) => { const r = tab(t2)[k]; if (!r) return; delete tab(t2)[k]; saiu.push([t2, r]); dela(t2, r, fs => fs.forEach(([x, k2, c, como]) => { if (como === 'leva') some(x, k2); else if (como === 'solta') tab(x)[k2] = Object.assign({}, tab(x)[k2], {[c]: null}); })); };
      Object.keys(tab(t)).forEach(k => { if (tab(t)[k] && Object.keys(onde).every(c => (tab(t)[k][c] == null ? null : tab(t)[k][c]) === onde[c])) { foi.push(copia(tab(t)[k])); some(t, k); } });
      if (saiu.some(([t2, r]) => dela(t2, r, fs => fs.length))) { B.tab = antes; return erro('23503', 'em uso: ' + t, 409); }
      return {data: foi, error: null, status: 204};
    }
  };
  // A resposta é o retrato do banco na hora em que o pedido chegou; "atraso" é o tempo que ela leva para voltar.
  B.chama = async (rede, op, t, x) => {
    await espera(1); if (rede.fora) return {data: null, error: {message: 'TypeError: Failed to fetch'}, status: 0}; if (B.antes) await B.antes(op, t, rede, x);
    if (rede.corta) { rede.corta = false; return {data: null, error: {message: 'TypeError: Failed to fetch'}, status: 0}; }      // o pedido não chegou ao banco
    const f = B.falha && B.falha(op, t); if (f) return f; const r = B.contas ? daConta(rede.conta(), op, t, x) : ops[op](t, x); if (B.depois) await B.depois(op, t, rede, x); const ms = B.atraso && B.atraso(op, t, rede, x); if (ms) await espera(ms);
    return rede.fora || (B.perde && B.perde(op, t, rede, x)) ? {data: null, error: {message: 'TypeError: Failed to fetch'}, status: 0} : r;
  };
  // Com B.contas, cada pedido vale pela conta aberta na hora em que ele chega, como nas regras do banco de verdade: só lê e só muda o que é dela.
  const daConta = (conta, op, t, x) => {
    const dela = r => !r.usuario_id || r.usuario_id === conta;
    if (op === 'le') { const r = ops.le(t, x); r.data = r.data.filter(dela); return r; }
    if (op === 'muda' || op === 'apaga') { const onde = op === 'muda' ? x.onde : Object.entries(x), alvo = Object.values(tab(t)).find(r => onde.every(([c, v]) => bate(r[c], v))); return alvo && !dela(alvo) ? {data: [], error: null, status: 200} : ops[op](t, x); }
    return x.every(dela) ? ops[op](t, x) : erro('42501', 'linha de outra conta em ' + t, 403);
  };
  B.erro = erro; B.linhas = t => Object.values(tab(t)); B.poe = (t, r) => { tab(t)[ch(t, r)] = Object.assign({usuario_id: UID}, r); };
  return B;
}
// O guardado como o Chromium faz com abas em processos diferentes: cada aba tem a própria cópia, o que ela grava chega ao aparelho e às outras "ms" depois, na ordem, e enquanto a gravação dela numa chave não assenta ela não vê a das outras.
function guardadoLento(ap, abas, guardado, ms) {
  const indo = {}, poe = (o, k, v) => { if (v === null) delete o[k]; else o[k] = v; }, grava = (k, v) => {
    if (ap.morta) return; poe(ap.vista, k, v); indo[k] = (indo[k] || 0) + 1;
    setTimeout(() => { poe(guardado, k, v); abas.forEach(a => setTimeout(() => { if (a === ap) { indo[k]--; return; } if (a.morta || !a.vista) return; if (!a.indo[k]) poe(a.vista, k, v); if (a.ouv.storage) a.ouv.storage({key: k, newValue: v}); }, ms).unref()); }, ms).unref(); };
  ap.vista = Object.assign({}, guardado); ap.indo = indo;
  return {getItem: k => (k in ap.vista ? ap.vista[k] : null), setItem: (k, v) => grava(k, String(v)), removeItem: k => { if (k in ap.vista) grava(k, null); }};
}
// Abas do mesmo aparelho dividem "guardado" e recebem o aviso de gravação uma da outra, como no navegador.
async function aparelho(B, o) {
  o = o || {}; const guardado = o.guardado || logado(), abas = guardado.__abas || Object.defineProperty(guardado, '__abas', {value: []}).__abas, ouv = {}, docOuv = {}, rede = {fora: !!o.fora, nome: o.nome}, cb = [];
  const g = {console: {warn() {}, error: console.error, log() {}}, URL, Promise, AbortController, clearTimeout, setTimeout: (f, ms) => setTimeout(f, ms / (o.pressa || 1)).unref(), crypto: globalThis.crypto, location: {hash: '', search: ''},
    // uma aba por vez envia, como no navegador; a aba fechada solta a trava
    navigator: o.trava ? {locks: {request: async (nome, op, f) => { if (abas.vez && !abas.vez.morta) return f(null); abas.vez = ap; try { return await f({}); } finally { if (abas.vez === ap) abas.vez = null; } }}} : {},
    localStorage: {getItem: k => (k in guardado ? guardado[k] : null), removeItem: k => { if (!(k in guardado) || ap.morta) return; delete guardado[k]; abas.forEach(a => { if (a !== ap && !a.morta) setTimeout(() => a.ouv.storage && a.ouv.storage({key: k}), 1).unref(); }); }, setItem: (k, v) => { if (ap.morta) return; guardado[k] = String(v); abas.forEach(a => { if (a !== ap && !a.morta) setTimeout(() => a.ouv.storage && a.ouv.storage({key: k}), 1).unref(); }); }},
    document: {visibilityState: 'visible', addEventListener: (t, f) => { docOuv[t] = f; }}, addEventListener: (t, f) => { ouv[t] = f; }};
  const de = t => ({upsert: (rs, op) => op && op.ignoreDuplicates ? {select: () => B.chama(rede, 'cria', t, copia(rs))} : B.chama(rede, 'grava', t, copia(rs)),
    update: valores => { const onde = [], q = {match: m => { onde.push(...Object.entries(m)); return q; }, eq: (c, v) => { onde.push([c, v]); return q; }, is: (c, v) => { onde.push([c, v]); return q; }, select: () => q, then: (ok, no) => B.chama(rede, 'muda', t, {onde, valores: copia(valores)}).then(ok, no)}; return q; }, delete: () => ({match: m => { const q = {is: (c, v) => { m = Object.assign({}, m, {[c]: v}); return q; }, select: () => q, then: (ok, no) => B.chama(rede, 'apaga', t, m).then(ok, no)}; return q; }}), select: () => { let f1 = null, corte = null; const q = {order: () => q, limit: () => q, in: (c, vs) => { f1 = [c, vs]; return q; }, gte: (c, v) => { corte = [c, v]; return q; }, range: (i, f) => q.vai().then(r => r.data ? Object.assign(r, {data: r.data.slice(i, f + 1)}) : r),
      vai: () => B.chama(rede, 'le', t, f1).then(r => r.data && corte ? Object.assign(r, {data: r.data.filter(x => x[corte[0]] >= corte[1])}) : r), then: (ok, no) => q.vai().then(ok, no)}; return q; }});
  g.supabase = {createClient: () => ({from: de, auth: {getSession: async () => ({data: {session: JSON.parse(guardado[K_LOGIN] || 'null')}}), onAuthStateChange: f => cb.push(f),
    signOut: async () => { await espera(1); if (rede.fora || B.semSaida) return {error: {message: 'Failed to fetch', status: 0}}; delete guardado[K_LOGIN]; cb.forEach(f => f('SIGNED_OUT', null)); return {error: null}; }}})};
  const ap = {g, guardado, rede, ouv, eventos: []}; abas.push(ap); if (o.lento) g.localStorage = guardadoLento(ap, abas, guardado, o.lento);
  rede.conta = () => { const l = JSON.parse(guardado[K_LOGIN] || 'null'); return l && l.user.id; };
  ap.entra = id => { const l = id && {access_token: 'a', refresh_token: 'r', expires_at: 1, user: {id, email: 'pessoa@exemplo.invalid'}}; if (l) guardado[K_LOGIN] = JSON.stringify(l); else delete guardado[K_LOGIN]; if (ouv.storage) ouv.storage({key: K_LOGIN}); cb.forEach(f => f(l ? 'SIGNED_IN' : 'SIGNED_OUT', l)); };      // null = sai da conta
  vm.createContext(g); vm.runInContext(ler('js/semente.js'), g); vm.runInContext(NUCLEO, g); const N = ap.N = g.N; B.pk = t => N.TAB[t] || [Object.keys(g.SEMENTE.DOMINIOS[t][0])[0]];
  N.ouvir(t => ap.eventos.push(t)); await N.iniciar(CFG); if (!o.semBaixar) await N.baixar();
  ap.volta = async () => { rede.fora = false; await ap.calmo(); };
  ap.calmo = async () => { for (let i = 0; i < 40; i++) { await N.baixar(); await N.enviar(); await espera(5); if (!N.pendentes()) return; } };
  ap.visivel = () => docOuv.visibilitychange({type: 'visibilitychange'}); ap.fecha = () => { ap.morta = true; rede.fora = true; };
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
const ate = async f => { for (let i = 0; i < 300 && !f(); i++) await espera(10); };      // espera acontecer, sem contar com o relógio de uma máquina ocupada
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
// Dois registros do mesmo treino são aceitáveis; série perdida, não. Nada no app junta nem apaga registro por conta própria.
const comTreino = a => { for (const f of ['calculos', 'treinador', 'treino-regras']) vm.runInContext(ler('js/' + f + '.js'), a.g); return a; };
test('mesma rotina em dois aparelhos: ficam dois treinos, e a série feita depois num deles não some', {timeout: 15000}, async () => {
  const DIA = '2026-12-28', B = banco(); base(B); delete B.tab.tb_sessao.s1; delete B.tab.tb_sessao_exercicio.x1; B.tab.tb_serie = {};
  B.poe('tb_plano', {plano_id: 'p1', nome: 'P', vigente_desde: '2026-12-01', vigente_ate: null}); B.poe('tb_treino', {treino_id: 't1', plano_id: 'p1', nome: 'Push', ordem: 1}); B.poe('tb_treino_exercicio', {treino_exercicio_id: 'te1', treino_id: 't1', exercicio_id: 'e1', ordem: 1, series_alvo: 3, repeticoes_min: 8, repeticoes_max: 12});
  const a = comTreino(await aparelho(B)), b = comTreino(await aparelho(B)), feitas = () => B.linhas('tb_serie').filter(r => r.concluida_em).map(r => r.serie_id).sort(), faz = (x, id, m) => x.N.grava('tb_serie', Object.assign({}, x.N.por('tb_serie', id), {carga_kg: 40, repeticoes: 10, concluida_em: DIA + 'T10:' + m + ':00.000Z'})); a.rede.fora = b.rede.fora = true;
  [[a, 'a', 1], [b, 'b', 2]].forEach(([x, n, q]) => { x.N.grava('tb_sessao', {sessao_id: 's' + n, treino_id: 't1', data_sessao: DIA, iniciada_em: DIA + 'T10:0' + q + ':00.000Z', concluida_em: null, observacao: null}); x.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: 'x' + n, sessao_id: 's' + n, exercicio_id: 'e1', treino_exercicio_id: 'te1', ordem: 1});
    [1, 2, 3].forEach(i => x.N.grava('tb_serie', {serie_id: n + i, sessao_exercicio_id: 'x' + n, ordem: i, tipo_serie_id: 'trabalho', carga_kg: null, repeticoes: null, concluida_em: null})); for (let i = 1; i <= q; i++) faz(x, n + i, '1' + i); });
  await a.volta(); await b.volta(); await a.calmo(); await a.N.baixar(); await b.N.baixar(); await a.calmo(); await b.calmo(); assert.deepEqual(feitas(), ['a1', 'b1', 'b2']);
  // B continua o treino que A começou, enquanto A está com dados velhos. Na versão que juntava, era aqui que as séries sumiam.
  a.rede.fora = true; faz(b, 'a2', 21); faz(b, 'a3', 22); await b.calmo(); assert.equal(feitas().length, 5); const {RT} = a.g, s = a.N.por('tb_sessao', 'sa'), o = RT.repetido && RT.repetido(s); if (o) RT.juntaTreinos(s, o);
  await a.volta(); for (let i = 0; i < 3; i++) for (const x of [a, b]) { await x.N.baixar(); await x.calmo(); if (x.g.RT.limpaJuntados) await x.g.RT.limpaJuntados(); }
  assert.deepEqual(feitas(), ['a1', 'a2', 'a3', 'b1', 'b2']); assert.equal(B.linhas('tb_sessao').length, 2); for (const x of [a, b]) { assert.equal(x.N.linhas('tb_serie').filter(r => r.concluida_em).length, 5); assert.equal(x.N.recusados().length, 0); assert.ok(x.g.T.sessaoDe('t1', DIA)); }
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
    const s = B.tab.tb_sessao.s1; assert.deepEqual([s.concluida_em, s.pausada_em || null, s.pausa_segundos, s.observacao, s.esforco_percebido], [fim, null, 60, 'de A', 7], primeiro);
    for (const x of [a, b]) { assert.equal(x.N.recusados().length, 0); assert.equal(x.N.pendentes(), 0); assert.equal(x.N.por('tb_sessao', 's1').pausada_em || null, null); }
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

// ---------- rodada 3: o banco grava, a resposta se perde e o outro aparelho muda no meio ----------
const ID = n => '00000000-0000-4000-9000-' + String(n).padStart(12, '0'), H0 = '2026-12-28T10:00:00.000Z', muda = (x, t, id, o) => x.N.grava(t, Object.assign({}, x.N.por(t, id), o));
// Um treino pronto no banco, com ids sorteados como os de verdade: 2 exercícios de 3 séries, tudo por fazer.
function comTreinoPronto() {
  const B = banco(); base(B); ['tb_sessao', 'tb_sessao_exercicio', 'tb_serie'].forEach(t => { B.tab[t] = {}; }); B.poe('tb_exercicio', {exercicio_id: 'e2', nome: 'Supino'});
  B.poe('tb_sessao', {sessao_id: ID(1), data_sessao: '2026-12-28', concluida_em: null, observacao: null});
  [1, 2].forEach(j => { B.poe('tb_sessao_exercicio', {sessao_exercicio_id: ID(10 + j), sessao_id: ID(1), exercicio_id: 'e' + j, ordem: j, observacao: null}); [1, 2, 3].forEach(k => B.poe('tb_serie', {serie_id: ID(10 * (10 + j) + k), sessao_exercicio_id: ID(10 + j), ordem: k, tipo_serie_id: 'trabalho', carga_kg: 30, repeticoes: null, concluida_em: null})); });
  return B;
}
const faz = (x, id, kg) => muda(x, 'tb_serie', id, {carga_kg: kg, repeticoes: 10, concluida_em: H0});
// Cada caso: o que A faz, o que B faz logo depois (já vendo o que chegou ao banco) e o que tem de estar no banco no fim. "chegou" diz se o que A mandou tinha entrado antes de B mexer.
const CASOS = {
  'criar treino': {vazio: true, A: a => { a.N.grava('tb_sessao', {sessao_id: ID(1), data_sessao: '2026-12-28', concluida_em: null, observacao: null}); a.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: ID(11), sessao_id: ID(1), exercicio_id: 'e1', ordem: 1, observacao: 'nota de A'});
      [1, 2, 3].forEach(k => a.N.grava('tb_serie', {serie_id: ID(110 + k), sessao_exercicio_id: ID(11), ordem: k, tipo_serie_id: 'trabalho', carga_kg: 30, repeticoes: null, concluida_em: null})); faz(a, ID(111), 40); },
    B: b => { const v = {}; if (b.N.por('tb_serie', ID(112))) { faz(b, ID(112), 50); faz(b, ID(113), 60); v.series = 1; } if (b.N.por('tb_sessao', ID(1))) { muda(b, 'tb_sessao', ID(1), {observacao: 'de B'}); v.obs = 1; } return v; },
    fim: (B, v) => { const s = i => B.tab.tb_serie[ID(110 + i)]; assert.equal(s(1).carga_kg, 40); assert.ok(s(1).concluida_em); assert.equal(B.tab.tb_sessao_exercicio[ID(11)].observacao, 'nota de A'); if (v.series) { assert.equal(s(2).carga_kg, 50); assert.ok(s(2).concluida_em, 'série de B'); assert.ok(s(3).concluida_em); } if (v.obs) assert.equal(B.tab.tb_sessao[ID(1)].observacao, 'de B'); }},
  'mudar': {A: a => { faz(a, ID(111), 40); muda(a, 'tb_sessao', ID(1), {observacao: 'de A'}); }, B: b => { const v = {viu: b.N.por('tb_serie', ID(111)).carga_kg === 40}; if (v.viu) muda(b, 'tb_serie', ID(111), {carga_kg: 45}); muda(b, 'tb_serie', ID(111), {rir: 1}); faz(b, ID(112), 50); muda(b, 'tb_sessao', ID(1), {esforco_percebido: 8}); return v; },
    fim: (B, v) => { const s = B.tab.tb_serie[ID(111)], x = B.tab.tb_sessao[ID(1)]; assert.equal(s.carga_kg, v.viu ? 45 : 40, 'carga'); assert.ok(s.concluida_em); assert.equal(s.rir, 1); assert.ok(B.tab.tb_serie[ID(112)].concluida_em); assert.deepEqual([x.observacao, x.esforco_percebido], ['de A', 8]); }},
  'mudar, sair e mudar de novo': {A: a => faz(a, ID(111), 40), A2: a => { muda(a, 'tb_serie', ID(111), {repeticoes: 12}); faz(a, ID(113), 20); }, B: b => { const v = {viu: b.N.por('tb_serie', ID(111)).carga_kg === 40}; if (v.viu) muda(b, 'tb_serie', ID(111), {carga_kg: 45}); return v; },
    fim: (B, v) => { const s = B.tab.tb_serie[ID(111)]; assert.deepEqual([s.carga_kg, s.repeticoes], [v.viu ? 45 : 40, 12]); assert.ok(B.tab.tb_serie[ID(113)].concluida_em); }},
  'apagar treino que o outro continuou': {A: a => a.N.apagaArvore('tb_sessao', a.N.por('tb_sessao', ID(1))), Bfora: true, B: b => { faz(b, ID(112), 50); return {}; }, chegou: (B, v) => { assert.ok(B.tab.tb_serie[ID(112)] && B.tab.tb_serie[ID(112)].concluida_em, 'o que B trouxe de volta fica'); assert.equal(B.linhas('tb_serie').length, 6); }},
  'apagar treino que ninguém mexeu': {A: a => a.N.apagaArvore('tb_sessao', a.N.por('tb_sessao', ID(1))), B: () => ({}), fim: B => { assert.equal(B.linhas('tb_sessao').length + B.linhas('tb_serie').length, 0); }},
  'apagar e criar de novo com a mesma chave': {A: a => { const m = Object.assign({}, a.N.por('tb_medicao', 'm1')); a.N.apaga('tb_medicao', m); a.N.grava('tb_medicao', Object.assign(m, {valor: 79})); }, B: b => { faz(b, ID(112), 50); return {}; }, fim: B => { assert.equal(B.tab.tb_medicao.m1.valor, 79); assert.ok(B.tab.tb_serie[ID(112)].concluida_em); }},
  'trocar ordem': {A: a => { muda(a, 'tb_sessao_exercicio', ID(11), {ordem: 2}); muda(a, 'tb_sessao_exercicio', ID(12), {ordem: 1}); }, B: b => { const v = {viu: b.N.por('tb_sessao_exercicio', ID(11)).ordem === 2}; muda(b, 'tb_sessao_exercicio', ID(11), {observacao: 'de B'}); faz(b, ID(112), 50); if (v.viu) muda(b, 'tb_sessao_exercicio', ID(11), {ordem: 5}); return v; },
    fim: (B, v) => { const x = i => B.tab.tb_sessao_exercicio[ID(i)]; assert.deepEqual([x(11).ordem, x(12).ordem], v.viu ? [5, 1] : [2, 1]); assert.equal(x(11).observacao, 'de B'); assert.ok(B.tab.tb_serie[ID(112)].concluida_em); }},
  'pôr exercício no meio': {A: a => { muda(a, 'tb_sessao_exercicio', ID(12), {ordem: 3}); a.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: ID(13), sessao_id: ID(1), exercicio_id: 'e1', ordem: 2}); a.N.grava('tb_serie', {serie_id: ID(131), sessao_exercicio_id: ID(13), ordem: 1, carga_kg: 10, concluida_em: H0}); }, B: b => { muda(b, 'tb_sessao_exercicio', ID(12), {observacao: 'de B'}); faz(b, ID(121), 50); return {}; },
    fim: B => { const x = i => B.tab.tb_sessao_exercicio[ID(i)]; assert.deepEqual([x(11).ordem, x(13).ordem, x(12).ordem], [1, 2, 3]); assert.equal(x(12).observacao, 'de B'); assert.ok(B.tab.tb_serie[ID(131)].concluida_em); assert.ok(B.tab.tb_serie[ID(121)].concluida_em); }}
};
const retrato = o => JSON.stringify(['tb_sessao', 'tb_sessao_exercicio', 'tb_serie', 'tb_medicao', 'tb_perfil'].map(t => o(t).map(r => JSON.stringify(Object.entries(r).filter(e => e[1] != null).sort())).sort()));
// modo "perde": o pedido n de A entra e a resposta não volta; A fica sem rede enquanto B mexe. modo "meio": B mexe logo antes de o pedido n de A chegar. modo "morre": como "perde", e o app é encerrado.
async function roda(caso, modo, n) {
  const c = CASOS[caso], B = c.vazio ? (() => { const x = comTreinoPronto(); ['tb_sessao', 'tb_sessao_exercicio', 'tb_serie'].forEach(t => { x.tab[t] = {}; }); return x; })() : comTreinoPronto();
  let a = await aparelho(B, {nome: 'A'}); const b = await aparelho(B, {nome: 'B'}); let conta = 0, foi = false, v = null, livre = false; const antesDeA = JSON.stringify(B.tab);
  const vezB = async () => { livre = true; const entrou = JSON.stringify(B.tab) !== antesDeA; if (c.Bfora) { b.rede.fora = true; v = c.B(b); b.rede.fora = false; } else { await b.N.baixar(); v = c.B(b); } await b.calmo(); if (entrou) v.chegou = true; livre = false; };
  B.antes = async (op, t, rede) => { if (livre || rede.nome !== 'A' || foi || modo !== 'meio' || ++conta !== n) return; foi = true; await vezB(); };
  B.perde = (op, t, rede) => { if (livre || rede.nome !== 'A' || foi || modo === 'meio' || ++conta !== n) return false; foi = true; rede.fora = true; return true; };
  c.A(a); await a.N.enviar(); await espera(5);
  if (modo !== 'meio' && foi) { if (c.A2) { c.A2(a); await a.N.enviar(); } if (modo === 'morre') { await espera(5); a.fecha(); a = await aparelho(B, {nome: 'A', guardado: a.guardado, fora: true, semBaixar: true}); } await vezB(); await a.volta(); } else if (c.A2) c.A2(a);
  await a.calmo(); if (!v) return false;
  await b.calmo(); await a.calmo(); await b.calmo(); const onde = `${caso}, ${modo}, pedido ${n}`;
  try { if (c.fim) c.fim(B, v); if (c.chegou && v.chegou) c.chegou(B, v); } catch (e) { e.message = onde + ': ' + e.message; throw e; }
  for (const x of [a, b]) { assert.equal(x.N.pendentes(), 0, onde + ': fila vazia'); assert.equal(x.N.recusados().length, 0, onde); assert.equal(retrato(t => x.N.linhas(t)), retrato(t => B.linhas(t)), onde + ': o aparelho mostra o que está no banco'); }
  return foi;
}
for (const caso of Object.keys(CASOS)) test('rodada 3, falha 1: ' + caso + ', com a resposta perdida ou o outro aparelho mexendo em cada pedido', {timeout: 60000}, async () => {
  for (const modo of ['perde', 'morre', 'meio']) { let n = 1; while (await roda(caso, modo, n)) n++; assert.ok(n > 1, 'nenhum pedido passou por aqui'); }
});

test('rodada 3, falha 1: a mesma linha criada nos dois aparelhos (catálogo, preferências, importação) junta, sem apagar nada', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B); b.rede.fora = true; const id = a.N.U.uuidDe('cat:x'), se = a.N.U.uuidDe('imp:1'), P = a.g.SEMENTE.PREFERENCIAS.tb_preferencia_treino; assert.equal(id, b.N.U.uuidDe('cat:x'));
  const cria = x => { x.N.grava('tb_exercicio', {exercicio_id: id, nome: 'Rosca', anotacao: null, progressao_desligada: false, ativo: true}); x.N.gravaLote([['tb_serie', [{serie_id: se, sessao_exercicio_id: 'x1', ordem: 9, carga_kg: 60, repeticoes: 10, concluida_em: H0}]]]); };
  cria(a); muda(a, 'tb_exercicio', id, {anotacao: 'banco no 4', progressao_desligada: true}); a.N.grava('tb_preferencia_treino', Object.assign({usuario_id: UID}, copia(P), {barra_kg: 15, descanso_padrao_segundos: 150})); await a.calmo(); muda(a, 'tb_serie', se, {carga_kg: 65}); await a.calmo();
  cria(b); b.N.grava('tb_preferencia_treino', Object.assign({usuario_id: UID}, copia(P), {unidade: 'lb'})); await espera(5); await b.volta(); await b.calmo(); await a.calmo();
  const e = B.tab.tb_exercicio[id], p = B.tab.tb_preferencia_treino[UID]; assert.deepEqual([e.anotacao, e.progressao_desligada], ['banco no 4', true]); assert.deepEqual([p.barra_kg, p.descanso_padrao_segundos, p.unidade], [15, 150, 'lb']); assert.equal(B.tab.tb_serie[se].carga_kg, 65);
  assert.equal(a.N.pendentes() + b.N.pendentes(), 0); assert.equal(b.N.por('tb_exercicio', id).anotacao, 'banco no 4');
});

test('rodada 3, falha 1: conferir de novo com a linha já na conta não muda nada, e linha que não aparece para a conta vira recusa em vez de rodar para sempre', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), id = ID(900); B.poe('tb_medicao', {medicao_id: id, indicador_id: 'cintura_cm', data_medicao: '2026-12-20', valor: 90});
  B.falha = null; const le = B.chama; B.chama = async (r, op, t, x) => { const z = await le(r, op, t, x); return op === 'le' && t === 'tb_medicao' && z.data ? Object.assign(z, {data: z.data.filter(m => m.medicao_id !== id)}) : z; };
  a.N.grava('tb_medicao', {medicao_id: id, indicador_id: 'cintura_cm', data_medicao: '2026-12-20', valor: 80}); for (let i = 0; i < 4; i++) await a.N.enviar();
  assert.equal(B.tab.tb_medicao[id].valor, 90, 'não cobre'); assert.equal(a.N.pendentes(), 1); const n = B.leituras.length; await a.N.enviar(); assert.equal(B.leituras.length, n, 'espera a hora de tentar de novo');
});

test('rodada 3, falha 3: com os dois abertos, o treino começado num aparece no outro sem sair da tela; sem mudança, não baixa de novo', {timeout: 60000}, async () => {
  const hoje = (d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'))(new Date()), B = cenario(), a = await aparelho(B), b = await aparelho(B, {pressa: 100}), baixou = () => b.eventos.filter(e => e === 'dados').length;      // 15 s viram 150 ms
  a.N.grava('tb_sessao', {sessao_id: ID(1), data_sessao: hoje, concluida_em: null}); a.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: ID(11), sessao_id: ID(1), exercicio_id: 'e1', ordem: 1}); a.N.grava('tb_serie', {serie_id: ID(111), sessao_exercicio_id: ID(11), ordem: 1, concluida_em: null}); await a.calmo();
  // com a máquina ocupada tudo demora mais: espera acontecer, com prazo, em vez de contar tempo
  const ate = async (f, oque) => { for (let i = 0; i < 400; i++) { if (f()) return; await espera(25); } assert.fail(oque); };
  await ate(() => b.N.por('tb_sessao', ID(1)) && b.N.por('tb_serie', ID(111)), 'viu o treino'); faz(a, ID(111), 40); await a.calmo(); await ate(() => b.N.por('tb_serie', ID(111)).carga_kg === 40, 'viu a série');
  let n = -1; await ate(() => { const igual = n === baixou() && !b.N.pendentes(); n = baixou(); return igual; }, 'sossegou'); await espera(300); n = baixou(); await espera(500); assert.equal(baixou(), n, 'nada mudou, nada baixa');
  a.N.apagaArvore('tb_sessao', a.N.por('tb_sessao', ID(1))); await a.calmo(); await ate(() => !b.N.por('tb_sessao', ID(1)), 'viu que foi apagado');
  b.g.document.visibilityState = 'hidden'; await espera(300); const lidas = B.leituras.length; await espera(400); assert.equal(B.leituras.length, lidas, 'fora da tela não pergunta');
});

test('rodada 3, falhas 5 a 7: trazer os dados do aparelho é uma gravação só, não deixa cópia e o histórico fica guardado', {timeout: 30000}, async () => {
  const B = cenario(), S = 500, guardado = logado(), linhas = {tb_perfil: [{usuario_id: 'local', altura_cm: 178}], tb_exercicio: [{exercicio_id: ID(1), usuario_id: 'local', nome: 'Rosca'}], tb_sessao: [], tb_sessao_exercicio: [], tb_serie: []};
  for (let i = 0; i < S; i++) { linhas.tb_sessao.push({sessao_id: ID(1e4 + i), usuario_id: 'local', data_sessao: '2026-01-01', concluida_em: H0}); linhas.tb_sessao_exercicio.push({sessao_exercicio_id: ID(2e4 + i), usuario_id: 'local', sessao_id: ID(1e4 + i), exercicio_id: ID(1), ordem: 1}); for (let k = 1; k < 13; k++) linhas.tb_serie.push({serie_id: ID(1e5 + i * 20 + k), usuario_id: 'local', sessao_exercicio_id: ID(2e4 + i), ordem: k, carga_kg: 40, repeticoes: 10, concluida_em: H0}); }
  guardado['ps2:c:local'] = JSON.stringify(linhas); guardado['ps2:c:local:importado'] = 'x'.repeat(5e5);
  const a = await aparelho(B, {guardado}); lotado(a); a.eventos.length = 0; assert.ok(a.N.importarLocal() > S * 13); assert.ok(a.eventos.filter(e => e === 'escrita').length <= 1); assert.equal(guardado['ps2:c:local'], undefined);
  await a.calmo(); assert.equal(B.linhas('tb_serie').length, S * 12 + 3); assert.deepEqual(Object.keys(guardado).filter(k => /local/.test(k)), []); assert.equal(a.eventos.includes('cheio'), false);
  const b = await aparelho(B, {guardado, fora: true, semBaixar: true}); assert.equal(b.N.linhas('tb_serie').length, S * 12 + 3, 'abre sem internet com tudo');
});

// ---------- rodada 4: a pessoa muda, cria, apaga e recria linhas enquanto o próprio aparelho envia ----------
// Com um aparelho só, a regra é uma: o que está na tela depois do último toque é o que fica no banco e na tela.
const existe = (a, t, id) => !!a.N.por(t, id), feita = (a, id, kg) => { if (existe(a, 'tb_serie', id)) faz(a, id, kg); };
// Importação com 2 treinos, 2 exercícios (um novo, um que já existia) e 3 séries cada; "kg" muda a carga e "so" traz só o primeiro treino. Como na de verdade, o id da importação é sorteado e os das outras linhas saem do arquivo: importar de novo dá as mesmas linhas debaixo de outra importação.
function importa(a, kg, so) {
  const N = a.N, u = x => N.U.uuidDe('imp:' + x), I = N.U.uuid(), ex = u('e'); if (N.linhas('tb_importacao').length) return;
  const dias = so ? [1] : [1, 2]; N.gravaLote([['tb_importacao', [{importacao_id: I, origem: 'strong', treinos: dias.length}]], ['tb_exercicio', [{exercicio_id: ex, nome: 'Zercher', importacao_id: I, anotacao: null}]], ['tb_exercicio_musculo', [1, 2].map(m => ({exercicio_id: ex, grupo_muscular_id: 'g' + m, fator_volume: 1}))],
    ['tb_sessao', dias.map(d => ({sessao_id: u('s' + d), importacao_id: I, data_sessao: '2026-11-0' + d, concluida_em: H0}))], ['tb_sessao_exercicio', dias.flatMap(d => [1, 2].map(j => ({sessao_exercicio_id: u('x' + d + j), sessao_id: u('s' + d), exercicio_id: j === 1 ? ex : 'e1', ordem: j})))],
    ['tb_serie', dias.flatMap(d => [1, 2].flatMap(j => [1, 2, 3].map(k => ({serie_id: u('r' + d + j + k), sessao_exercicio_id: u('x' + d + j), ordem: k, carga_kg: kg + k, repeticoes: 10, concluida_em: H0}))))]]);
  muda(a, 'tb_exercicio', 'e2', {importacao_id: I});
}
function desfaz(a) {
  const N = a.N, i = N.linhas('tb_importacao')[0]; if (!i) return; const exs = N.de('tb_exercicio', 'importacao_id', i.importacao_id).map(e => e.exercicio_id); N.apagaArvore('tb_importacao', i);
  exs.forEach(x => { if (x !== 'e2' && !N.de('tb_sessao_exercicio', 'exercicio_id', x).length) N.apagaArvore('tb_exercicio', N.por('tb_exercicio', x)); });
}
const treino = (a, kg) => { a.N.grava('tb_sessao', {sessao_id: ID(1), data_sessao: '2026-12-28', concluida_em: null, observacao: 'de novo'}); a.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: ID(11), sessao_id: ID(1), exercicio_id: 'e2', ordem: 1, treino_exercicio_id: null}); [1, 2].forEach(k => a.N.grava('tb_serie', {serie_id: ID(110 + k), sessao_exercicio_id: ID(11), ordem: k, carga_kg: kg, repeticoes: 10, concluida_em: k === 1 ? H0 : null})); };
const apagaTreino = a => { const s = a.N.por('tb_sessao', ID(1)); if (s) a.N.apagaArvore('tb_sessao', s); }, daImp = (a, x) => a.N.U.uuidDe('imp:' + x);
const PASSOS = {
  'marca': (a, r) => { [111, 112, 114].forEach((i, n) => feita(a, ID(i), 40 + n + r)); feita(a, daImp(a, 'r111'), 70 + r); feita(a, daImp(a, 'r223'), 71 + r); },
  'corrige': (a, r) => { if (existe(a, 'tb_serie', ID(111))) muda(a, 'tb_serie', ID(111), {carga_kg: 90 + r, rir: 2}); if (existe(a, 'tb_sessao', ID(1))) muda(a, 'tb_sessao', ID(1), {observacao: 'nota ' + r}); muda(a, 'tb_medicao', existe(a, 'tb_medicao', 'm1') ? 'm1' : 'm2', {valor: 80.4567 + r}); },
  'desmarca': a => { [111, 114].forEach(i => { if (existe(a, 'tb_serie', ID(i))) muda(a, 'tb_serie', ID(i), {concluida_em: null}); }); },
  'mais série': (a, r) => { if (!existe(a, 'tb_sessao_exercicio', ID(11))) return; const n = a.N.de('tb_serie', 'sessao_exercicio_id', ID(11)).reduce((m, x) => Math.max(m, x.ordem), 0) + 1; a.N.grava('tb_serie', {serie_id: existe(a, 'tb_serie', ID(114)) ? a.N.U.uuid() : ID(114), sessao_exercicio_id: ID(11), ordem: n, carga_kg: 30 + r, repeticoes: 9, concluida_em: r % 2 ? H0 : null}); },
  'tira série': a => { [114, 112].forEach(i => { const x = a.N.por('tb_serie', ID(i)); if (x) a.N.apaga('tb_serie', x); }); },
  'troca ordem': a => { const [x, y] = [ID(11), ID(12)].map(i => a.N.por('tb_sessao_exercicio', i)); if (x && y) { muda(a, 'tb_sessao_exercicio', ID(11), {ordem: y.ordem}); muda(a, 'tb_sessao_exercicio', ID(12), {ordem: x.ordem}); } },
  'apaga treino': apagaTreino, 'apaga e recria treino': (a, r) => { apagaTreino(a); treino(a, 55 + r); }, 'cria treino': (a, r) => { if (!existe(a, 'tb_sessao', ID(1))) treino(a, 65 + r); },
  'tira da rotina e apaga': a => { const te = a.N.por('tb_treino_exercicio', 'te1'); if (te) a.N.apaga('tb_treino_exercicio', te); apagaTreino(a); },
  'importa': (a, r) => importa(a, 100 + r), 'desfaz': desfaz, 'desfaz e importa': (a, r) => { desfaz(a); importa(a, 200 + r); }, 'desfaz e importa menos': (a, r) => { desfaz(a); importa(a, 300 + r, true); },
  'apaga e recria peso': (a, r) => { const m = a.N.linhas('tb_medicao')[0]; a.N.apaga('tb_medicao', m); a.N.grava('tb_medicao', Object.assign({}, m, {valor: 70 + r})); }
};
// Com o atraso entre abas: nada do que a pessoa anotou pode sumir. Cada aba mexe no próprio exercício (e = 11 ou 12).
// Limites declarados em banco/CONTRATO.md, todos dentro de milésimos de segundo: as duas na MESMA linha; desmarcar ou tirar enquanto a outra envia (a série feita volta); fechar as duas antes de a dona repor o que foi coberto.
const kMais = e => ID(e * 10 + 4), PASSOS_ABA = {
  'marca': (a, r, e) => [1, 2, 4].forEach((i, n) => feita(a, ID(e * 10 + i), 40 + n + r)),
  'corrige': (a, r, e) => muda(a, 'tb_serie', ID(e * 10 + 1), {carga_kg: 90 + r, rir: 2}),
  'mais série': (a, r, e) => { const n = a.N.de('tb_serie', 'sessao_exercicio_id', ID(e)).reduce((m, x) => Math.max(m, x.ordem), 0) + 1; a.N.grava('tb_serie', {serie_id: existe(a, 'tb_serie', kMais(e)) ? a.N.U.uuid() : kMais(e), sessao_exercicio_id: ID(e), ordem: n, carga_kg: 30 + r, repeticoes: 9, concluida_em: r % 2 ? H0 : null}); },
  'nota': (a, r, e) => muda(a, 'tb_sessao_exercicio', ID(e), {observacao: 'nota ' + r}),
  'peso': (a, r, e) => a.N.grava('tb_medicao', {medicao_id: 'm' + e + r, indicador_id: 'peso_kg', data_medicao: '2026-' + (e - 1) + '-' + r, valor: 70 + r, registrada_em: H0})
};
const TELA = ['tb_importacao', 'tb_exercicio', 'tb_exercicio_musculo', 'tb_treino_exercicio', 'tb_sessao', 'tb_sessao_exercicio', 'tb_serie', 'tb_medicao'];
const foto = o => TELA.flatMap(t => o(t).map(r => t + ' ' + JSON.stringify(Object.entries(r).filter(e => e[1] != null && !/registrada_em/.test(e[0])).sort()))).sort();
const difere = (x, y) => x.filter(l => !y.includes(l)).slice(0, +process.env.LINHAS || 4).join('\n');
function bancoCheio() {
  const B = comTreinoPronto(); B.poe('tb_plano', {plano_id: 'p1', nome: 'P', vigente_desde: '2026-12-01', vigente_ate: null}); B.poe('tb_treino', {treino_id: 't1', plano_id: 'p1', nome: 'A', ordem: 1}); B.poe('tb_treino_exercicio', {treino_exercicio_id: 'te1', treino_id: 't1', exercicio_id: 'e1', ordem: 1});
  B.tab.tb_sessao_exercicio[ID(11)].treino_exercicio_id = 'te1'; B.tab.tb_sessao_exercicio[ID(12)].treino_exercicio_id = null; return B;
}
// Começa com "antes" já na conta, envia "primeiro" e, no pedido n desse envio, faz "segundo". quando: antes ou depois de o banco atender o pedido. fim: a resposta chega, se perde, ou o app é encerrado sem ela; "não chega": o pedido saiu e nem chegou ao banco; "perde a seguinte": esta chega e a da próxima gravação, que já leva a mudança, se perde.
async function duranteEnvio({antes, primeiro, segundo, n, quando, fim, abas}) {
  const B = bancoCheio(); let a = await aparelho(B, {nome: 'A'}); if (antes) { antes.forEach(p => PASSOS[p](a, 1)); await a.calmo(); }
  const b = abas ? await aparelho(B, {nome: 'A', guardado: a.guardado}) : a; let conta = 0, foi = false, tela = null;
  const mexe = async () => { foi = true; if (abas) await espera(4); segundo.forEach((p, i) => PASSOS[p](b, 10 + i)); tela = foto(t => b.N.linhas(t)); if (abas) await espera(4); };
  B.antes = async (op, t, rede) => { if (!foi && quando === 'antes' && ++conta === n) { await mexe(); if (fim === 'perde a seguinte') rede.falta = 2; else if (fim === 'não chega') { rede.cai = fim; rede.corta = rede.fora = true; } else if (fim !== 'chega') rede.cai = fim; } };
  B.atraso = () => 0; B.depois = async (op, t, rede) => { if (!foi && quando === 'depois' && ++conta === n) { await mexe(); if (fim === 'perde a seguinte') rede.falta = 2; else if (fim !== 'chega') rede.cai = fim; } };
  B.perde = (op, t, rede) => { if (rede.falta && (rede.falta === 2 || op !== 'le') && !--rede.falta) rede.cai = 'perde'; if (!rede.cai) return false; rede.fora = true; return true; };
  primeiro.forEach(p => PASSOS[p](a, 5)); await a.N.enviar(); if (!foi) return false; B.antes = B.depois = null; for (let i = 0; i < 3 && a.rede.falta; i++) await a.N.enviar(); a.rede.falta = 0;
  if (a.rede.cai) { const morre = a.rede.cai === 'morre'; a.rede.cai = b.rede.cai = null; if (morre) { await espera(3); a.fecha(); b.fecha(); a = await aparelho(B, {nome: 'A', guardado: a.guardado, fora: true, semBaixar: true}); } a.rede.fora = b.rede.fora = false; }
  await a.calmo(); if (abas) { await b.calmo(); await a.calmo(); } await a.N.baixar(); const la = foto(t => B.linhas(t).map(r => Object.assign({}, r))), aqui = foto(t => a.N.linhas(t)), onde = JSON.stringify({antes, primeiro, segundo, n, quando, fim, abas});
  assert.equal(difere(tela, la) + '\n>>\n' + difere(la, tela), '\n>>\n', onde + ': o banco ficou diferente da tela'); assert.equal(difere(aqui, la) + difere(la, aqui), '', onde + ': a tela ficou diferente do banco'); assert.equal(a.N.pendentes(), 0, onde); return true;
}
const PRIMEIROS = [[null, ['marca', 'mais série', 'corrige']], [null, ['importa']], [['importa'], ['desfaz']], [['importa'], ['desfaz e importa']], [null, ['tira da rotina e apaga']], [['mais série'], ['troca ordem', 'tira série']], [null, ['apaga e recria treino', 'apaga e recria peso']], [null, ['tira série', 'apaga e recria treino', 'tira série', 'apaga treino']]];
// Roda um quarto das combinações, um quarto diferente por caso, e todas nos começos que tiram algo antes de apagar o treino; TUDO=1 roda todas.
for (const [antes, primeiro] of PRIMEIROS) test('rodada 4: ' + primeiro.join(', ') + ', com cada mudança em cada ponto de espera do envio', {timeout: 120000}, async () => {
  const falhas = []; let quantos = 0, i = PRIMEIROS.findIndex(x => x[1] === primeiro);
  await Promise.all(Object.keys(PASSOS).flatMap(p => ['antes', 'depois'].flatMap(quando => ['chega', 'perde', 'morre', 'perde a seguinte', 'não chega'].map(async fim => {
    if (fim === 'não chega' && quando === 'depois') return;
    if (i++ % 4 && !/^tira/.test(primeiro[0]) && !process.env.TUDO) return;
    for (let n = 1; n < 60; n++) { try { if (!await duranteEnvio({antes, primeiro, segundo: [p], n, quando, fim})) break; quantos++; } catch (e) { falhas.push(e.message.slice(0, 1200)); quantos++; } }
  }))));
  assert.equal(falhas.length, 0, falhas.length + ' de ' + quantos + ' falharam:\n' + falhas.slice(0, +process.env.MOSTRA || 3).join('\n\n')); assert.ok(quantos > 10);
});

// Sorteio: vários toques em pontos quaisquer do envio e da descida, com respostas perdidas, app encerrado e, às vezes, duas abas. SEMENTES=2000 roda mais; SEMENTE=n começa em n; TRACO=1 mostra os pedidos.
async function sorteio(semente, abas, lento) {
  const folga = lento ? lento * 2 + 8 : 4;
  let z = semente * 7919; const R = () => { z |= 0; z = z + 0x6D2B79F5 | 0; let t = Math.imul(z ^ z >>> 15, 1 | z); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }, passos = lento ? PASSOS_ABA : PASSOS, nomes = Object.keys(passos), pega = xs => xs[Math.floor(R() * xs.length)];
  const B = bancoCheio(), hist = []; let a = await aparelho(B, {nome: 'A', trava: abas, lento}), b = abas ? await aparelho(B, {nome: 'A', guardado: a.guardado, trava: true, lento}) : a, tela = null, restam = 8 + Math.floor(R() * 6), solto = false, passo = 0;
  // Com atraso, uma aba pode mostrar por um instante algo que a outra já mudou: em vez da tela do último toque, confere o que cada toque mudou.
  const pediu = new Map(), retrato = x => new Map(TELA.flatMap(t => x.N.linhas(t).map(l => [t + ' ' + B.pk(t).map(c => l[c]).join('|'), Object.assign({}, l)])));
  const anota = (era, ficou) => { new Set([...era.keys(), ...ficou.keys()]).forEach(k => { const x = era.get(k), y = ficou.get(k); if (!y) return pediu.set(k, null); const o = Object.keys(Object.assign({}, x, y)).filter(c => !x || JSON.stringify(x[c]) !== JSON.stringify(y[c])); if (o.length) pediu.set(k, Object.assign({}, x && pediu.get(k), ...o.map(c => ({[c]: y[c]})))); }); };
  const faltou = () => { const la = new Map(TELA.flatMap(t => B.linhas(t).map(l => [t + ' ' + B.pk(t).map(c => l[c]).join('|'), l]))), f = []; pediu.forEach((v, k) => { const l = la.get(k); if (!v ? l : !l) f.push(k + (v ? ' sumiu' : ' voltou')); else if (v) Object.keys(v).forEach(c => { if ((v[c] == null ? null : v[c]) !== (l[c] == null ? null : l[c])) f.push(k + ' ' + c + ': ' + l[c] + ' em vez de ' + v[c]); }); }); return f; };
  const assenta = async () => { for (let i = 0, iguais = 0; i < 200 && iguais < 5; i++) { await espera(folga); const f = a.guardado['ps2:v:' + UID]; iguais = a.vista['ps2:v:' + UID] === f && b.vista['ps2:v:' + UID] === f ? iguais + 1 : 0; } };
  let vez = Promise.resolve(); const toca = () => (vez = vez.then(toque)), toque = async () => { if (solto || restam <= 0) return; restam--; const x = abas && R() < .5 ? b : a, p = pega(nomes); if (abas) await espera(folga); if (solto || x.morta) return; hist.push((x === a ? '' : 'b:') + p); const era = lento && retrato(x); passos[p](x, 10 + passo++, x === a ? 11 : 12); tela = foto(t => x.N.linhas(t)); if (lento) anota(era, retrato(x)); if (abas) await espera(folga); };
  B.antes = async (op, t, rede) => { if (R() < .22) await toca(); if (!solto && op !== 'le' && R() < .06) { rede.corta = true; hist.push('não chegou ' + op + ' ' + t.slice(3)); } }; B.depois = async () => { if (R() < .22) await toca(); }; B.atraso = () => solto ? 0 : Math.floor(R() * 4);
  if (process.env.TRACO) { const ch0 = B.chama; B.chama = async (r, op, t, x) => { const z = await ch0(r, op, t, x); if (op !== 'le' || x) hist.push('[' + op + ' ' + t.slice(3) + ' ' + (op === 'le' ? x[1].length : op === 'cria' ? x.length : JSON.stringify(x).slice(0, 80)) + (z.error ? ' ERRO ' + z.error.message : ' ' + (z.data || []).length) + ']'); return z; }; }
  B.perde = (op, t, rede) => { if (solto || R() > .12) return false; hist.push('perdeu ' + op + ' ' + t.slice(3)); return true; };
  for (let i = 0; i < 40 && restam > 0; i++) {
    if (R() < .4) await toca(); const vai = [a.N.enviar()]; if (R() < .4) vai.push((abas && R() < .5 ? b : a).N.baixar()); if (abas && R() < .5) vai.push(b.N.enviar()); await Promise.all(vai);
    if (R() < .12) { if (lento) await assenta(); else await espera(3); a.fecha(); b.fecha(); hist.push('fechou'); if (lento) await espera(folga); a = await aparelho(B, {nome: 'A', guardado: a.guardado, semBaixar: true, trava: abas, lento}); b = abas ? await aparelho(B, {nome: 'A', guardado: a.guardado, semBaixar: true, trava: true, lento}) : a; }
  }
  solto = true; await espera(5 + folga); await a.calmo(); if (abas) { await espera(folga); await b.calmo(); await espera(folga); await a.calmo(); } await a.N.baixar(); const la = foto(t => B.linhas(t)), aqui = foto(t => a.N.linhas(t)), t0 = tela || la, onde = 'semente ' + semente + ': ' + hist.join(' > ');
  if (lento) assert.equal(faltou().slice(0, +process.env.LINHAS || 6).join('\n'), '', onde + ': o que a pessoa fez não ficou no banco'); else assert.equal(difere(t0, la) + '\n>>\n' + difere(la, t0), '\n>>\n', onde + ': o banco ficou diferente da tela'); assert.equal(difere(aqui, la) + difere(la, aqui), '', onde + ': a tela ficou diferente do banco'); assert.equal(a.N.pendentes(), 0, onde + ': fila');
}
for (const [abas, lento] of [[false], [true], [true, 3]]) test('rodada 4: sorteio de toques durante o envio e a descida' + (abas ? ', com duas abas' : '') + (lento ? ' que enxergam a gravação uma da outra com atraso (rodada 8)' : ''), {timeout: 300000}, async () => {
  const ini = +process.env.SEMENTE || 1, quantas = +process.env.SEMENTES || 60, falhas = [];
  for (let i = ini; i < ini + quantas; i += 20) await Promise.all(Array.from({length: Math.min(20, ini + quantas - i)}, (_, j) => sorteio(i + j, abas, lento).catch(e => falhas.push(e.message.slice(0, 1500)))));
  // Com atraso, depende do relógio de cada execução, e duas correções do mesmo campo em milésimos ainda podem trocar de ordem: 1 em 2.700 sorteios em 29/12/2026. O núcleo de antes falha em 1 de cada 4.
  const aceita = lento ? Math.ceil(quantas / 60) : 0;
  assert.ok(falhas.length <= aceita, falhas.length + ' de ' + quantas + ' falharam:\n' + falhas.slice(0, +process.env.MOSTRA || 3).join('\n\n'));
});

test('baixarNova: com uma descida em curso, faz outra que começa depois do pedido', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B); B.atraso = op => op === 'le' ? 60 : 0; const velha = a.N.baixar(); await espera(20); B.poe('tb_medicao', {medicao_id: 'm2', indicador_id: 'peso_kg', data_medicao: '2026-12-27', valor: 81});
  assert.equal(a.N.baixar(), velha, 'sem o pedido, espera a que está em curso'); const nova = a.N.baixarNova(); await velha; assert.equal(a.N.por('tb_medicao', 'm2'), null); assert.equal(await nova, true); assert.ok(a.N.por('tb_medicao', 'm2'));
  B.atraso = null; a.rede.fora = true; assert.equal(await a.N.baixarNova(), false);
});

// ---------- rodada 5: sair, entrar em outra conta e voltar no mesmo aparelho, com a internet lenta ----------
const OUTRA = '22222222-2222-4222-8222-222222222222';
function duasContas() {
  const B = cenario(); B.contas = true; B.tab.tb_perfil[OUTRA] = {usuario_id: OUTRA, altura_cm: 160, atualizado_em: '2026-12-01T00:00:00+00:00'};
  B.poe('tb_treino', {treino_id: 't1', nome: 'Treino A', ordem: 1}); B.poe('tb_treino_exercicio', {treino_exercicio_id: 'te1', treino_id: 't1', exercicio_id: 'e1', ordem: 1});
  B.poe('tb_medicao', {medicao_id: 'm9', indicador_id: 'peso_kg', data_medicao: '2026-12-20', valor: 61.5, registrada_em: '2026-12-20T08:00:00+00:00', usuario_id: OUTRA}); B.poe('tb_exercicio', {exercicio_id: 'e9', nome: 'Remada da outra', usuario_id: OUTRA});
  return B;
}
const alheias = a => Array.from(a.N.ORDEM).flatMap(t => a.N.linhas(t).filter(r => r.usuario_id && r.usuario_id !== a.N.uid).map(r => t));
const vigiaContas = a => { const viu = new Set(); a.N.ouvir(() => { if (a.N.uid) alheias(a).forEach(t => viu.add(t)); }); return viu; };

test('rodada 5, falha 1: a conta que volta não recebe o que foi lido com o login da outra, e o treino da fila continua ligado à rotina', {timeout: 15000}, async () => {
  const B = duasContas(), a = await aparelho(B, {pressa: 50}), viu = vigiaContas(a);      // com pressa 50, o prazo de 10 s da leitura acaba em 200 ms
  B.falha = op => op === 'le' ? null : B.erro('57014');
  a.N.grava('tb_sessao', {sessao_id: 's2', treino_id: 't1', data_sessao: '2026-12-29'}); a.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: 'x2', sessao_id: 's2', exercicio_id: 'e1', treino_exercicio_id: 'te1', ordem: 1}); a.N.grava('tb_serie', {serie_id: 'n1', sessao_exercicio_id: 'x2', ordem: 1, carga_kg: 40, concluida_em: '2026-12-29T10:00:00+00:00'});
  B.atraso = op => op === 'le' ? 1000 : 0; const velha = a.N.baixar(); await espera(100); a.entra(null); a.entra(OUTRA);
  B.atraso = (op, t) => op === 'le' && t === 'tb_serie' ? 150 : 0; await espera(170); a.entra(UID);      // a segunda tentativa leu com o login da outra, e a última resposta chega já com a primeira de volta
  assert.equal(await velha, false, 'a descida de antes da troca desiste'); assert.deepEqual([...viu], []); assert.deepEqual(alheias(a), []);
  B.atraso = B.falha = null; await a.calmo(); assert.deepEqual([...viu], []); assert.equal(a.N.por('tb_medicao', 'm1').valor, 80); assert.equal(a.N.por('tb_medicao', 'm9'), null);
  assert.equal(B.tab.tb_sessao_exercicio.x2.treino_exercicio_id, 'te1'); assert.ok(B.tab.tb_serie.n1); assert.equal(B.tab.tb_medicao.m9.valor, 61.5);
});

test('rodada 5: trocar de conta e voltar em cada ponto de espera do envio e da descida não perde nem mistura nada', {timeout: 60000}, async () => {
  const falhas = [];
  for (const quando of ['antes', 'depois', 'perde']) for (const mexe of [false, true]) for (let ponto = 1 + (mexe ? 2 : 0); ponto <= 90; ponto += process.env.TUDO ? 1 : 4) {
    const B = duasContas(), a = await aparelho(B), viu = vigiaContas(a); let n = 0, trocou = false;
    const troca = async rede => {
      if (trocou || ++n < ponto) return; trocou = true; a.entra(null); a.entra(OUTRA); a.N.grava('tb_medicao', {medicao_id: 'o1', indicador_id: 'peso_kg', data_medicao: '2026-12-29', valor: 62, registrada_em: '2026-12-29T08:00:00+00:00'}); a.N.baixar(); await espera(2); a.entra(UID); a.N.baixar();
      if (mexe) { marca(a, 'r2', 55); a.N.grava('tb_exercicio', Object.assign({}, a.N.por('tb_exercicio', 'e1'), {anotacao: 'banco no 5'})); }
      if (quando === 'perde') rede.perdeu = true;
    };
    if (quando === 'antes') B.antes = (op, t, rede) => troca(rede); else B.depois = (op, t, rede) => troca(rede);
    B.perde = (op, t, rede) => { const p = rede.perdeu; rede.perdeu = false; return p; };
    marca(a, 'r2', 40); a.N.apaga('tb_serie', a.N.por('tb_serie', 'r3')); a.N.grava('tb_exercicio', Object.assign({}, a.N.por('tb_exercicio', 'e1'), {anotacao: 'banco no 4'}));
    a.N.grava('tb_sessao', {sessao_id: 's2', treino_id: 't1', data_sessao: '2026-12-29'}); a.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: 'x2', sessao_id: 's2', exercicio_id: 'e1', treino_exercicio_id: 'te1', ordem: 1}); a.N.grava('tb_serie', {serie_id: 'n1', sessao_exercicio_id: 'x2', ordem: 1, carga_kg: 40});
    await Promise.all([a.N.enviar(), a.N.baixar()]); await a.calmo(); if (!trocou) { a.fecha(); break; }
    a.entra(null); a.entra(OUTRA); await a.calmo(); const daOutra = a.N.linhas('tb_medicao').map(r => r.medicao_id).sort().join(); a.entra(null); a.entra(UID); await a.calmo();
    const s = B.tab.tb_serie, e = [];
    if (viu.size) e.push('misturou ' + [...viu]); if (daOutra !== 'm9,o1') e.push('outra conta: ' + daOutra);
    if (!s.r2.concluida_em || s.r2.carga_kg !== (mexe ? 55 : 40)) e.push('r2 ' + s.r2.carga_kg); if (s.r3) e.push('r3 voltou'); if (!s.n1) e.push('n1 sumiu');
    if (B.tab.tb_exercicio.e1.anotacao !== (mexe ? 'banco no 5' : 'banco no 4')) e.push('nota ' + B.tab.tb_exercicio.e1.anotacao); if ((B.tab.tb_sessao_exercicio.x2 || {}).treino_exercicio_id !== 'te1') e.push('vínculo');
    ['tb_serie', 'tb_sessao', 'tb_sessao_exercicio', 'tb_exercicio', 'tb_medicao'].forEach(t => { const la = B.linhas(t).filter(r => r.usuario_id === UID).length, ca = a.N.linhas(t).length; if (la !== ca) e.push(t + ' banco ' + la + ' tela ' + ca); });
    if (e.length) falhas.push([quando, mexe ? 'mexe' : '', ponto, e.join('; ')].join(' ')); a.fecha();
  }
  assert.deepEqual(falhas, []);
});

test('rodada 6, falha 2: o que uma aba envia enquanto a outra baixa não some da tela nem volta ao valor antigo', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), b = await aparelho(B, {guardado: a.guardado}); a.rede.fora = true; marca(a, 'r2', 42);
  a.N.grava('tb_importacao', {importacao_id: 'i1', origem: 'strong', importada_em: '2026-12-28T11:00:00+00:00'}); a.N.grava('tb_sessao', Object.assign({}, a.N.por('tb_sessao', 's1'), {importacao_id: 'i1'})); await espera(20); assert.equal(feitas(b), 2, 'a outra aba já mostra');
  B.atraso = (op, t, rede) => op === 'le' && rede === b.rede ? 80 : 0; const d = b.N.baixar(); await espera(20); a.rede.fora = false; await a.N.enviar(); assert.equal(a.N.pendentes(), 0, 'subiu antes de a descida acabar'); assert.equal(B.tab.tb_serie.r2.carga_kg, 42);
  await d; assert.equal(feitas(b), 2); assert.equal(b.N.por('tb_serie', 'r2').carga_kg, 42); assert.equal(b.N.linhas('tb_importacao').length, 1); assert.equal(b.N.por('tb_sessao', 's1').importacao_id, 'i1');
  B.atraso = null; await b.calmo(); await a.calmo(); assert.equal(B.tab.tb_sessao.s1.importacao_id, 'i1', 'o vínculo com a importação continua no banco');
});

test('rodada 6, falha 6: série marcada num treino que a outra aba acabou de apagar sai junto, sem ficar presa na fila', {timeout: 15000}, async () => {
  for (const aviso of ['atrasado', 'já chegou']) {
    const B = cenario(), a = await aparelho(B), b = await aparelho(B, {guardado: a.guardado}), ouve = b.ouv.storage, velha = b.N.por('tb_serie', 'r2'); if (aviso === 'atrasado') b.ouv.storage = () => {};
    a.N.apagaArvore('tb_sessao', a.N.por('tb_sessao', 's1')); await a.N.enviar(); await a.calmo(); await espera(5); assert.equal(B.linhas('tb_sessao').length, 0);
    b.N.grava('tb_serie', Object.assign({}, velha, {carga_kg: 40, concluida_em: new Date().toISOString()})); await espera(5); b.ouv.storage = ouve; await b.calmo(); await a.calmo();
    for (const x of [a, b]) { assert.equal(x.N.pendentes(), 0, aviso); assert.equal(x.N.recusados().length, 0); assert.equal(x.N.linhas('tb_serie').length, 0); }
    assert.equal(B.linhas('tb_serie').length, 0); a.fecha(); b.fecha();
  }
});

// Sorteios 84014 e 84108 da auditoria: treino concluído que reabria. O pedido preso de antes chega ao banco entre a leitura e o reenvio, e a resposta do reenvio também se perde.
for (const nova of [true, false]) for (const depois of [false, true]) test('rodada 8: pedido antigo que chega no meio do reenvio sem resposta não desfaz o que a pessoa mudou depois: ' + (nova ? 'linha nova' : 'linha do banco') + (depois ? ', mudada mais uma vez' : ''), {timeout: 15000}, async () => {
  const B = comTreinoPronto(), id = nova ? ID(7) : ID(1); let a = await aparelho(B, {nome: 'A'}), solta, n = 0; const preso = new Promise(ok => { solta = ok; });
  B.antes = async (op, t) => { if (op === 'le' || t !== 'tb_sessao') return; const eu = ++n; if (eu === 1) await preso; if (eu === 2) { solta(); await espera(10); } }; B.perde = (op, t) => op !== 'le' && t === 'tb_sessao' && n === 2;
  a.N.grava('tb_sessao', nova ? {sessao_id: id, data_sessao: '2026-12-27', concluida_em: null, observacao: 'a'} : Object.assign({}, a.N.por('tb_sessao', id), {observacao: 'a'})); a.N.enviar(); await ate(() => n === 1); assert.equal(n, 1, 'o primeiro pedido saiu e está preso');
  a.fecha(); a = await aparelho(B, {nome: 'A', guardado: a.guardado, semBaixar: true}); muda(a, 'tb_sessao', id, {concluida_em: H0, observacao: 'b'}); await a.N.enviar(); assert.equal(n >= 2, true);
  if (depois) muda(a, 'tb_sessao', id, {observacao: 'c'}); await a.calmo(); await a.N.baixar();
  for (const [onde, l] of [['banco', B.tab.tb_sessao[id]], ['tela', a.N.por('tb_sessao', id)]]) { assert.equal(Date.parse(l.concluida_em), Date.parse(H0), onde); assert.equal(l.observacao, depois ? 'c' : 'b', onde); } assert.equal(a.N.pendentes(), 0); a.fecha();
});

test('rodada 8: reenvio que entrou sem resposta, com a linha mudada de novo depois, fica com a última mudança', {timeout: 15000}, async () => {
  const B = comTreinoPronto(), a = await aparelho(B, {nome: 'A'}); let n = 0;
  B.antes = async (op, t, rede) => { if (op !== 'le' && t === 'tb_sessao' && ++n === 1) rede.corta = true; }; B.perde = (op, t) => op !== 'le' && t === 'tb_sessao' && n === 2;
  a.N.grava('tb_sessao', {sessao_id: ID(7), data_sessao: '2026-12-27', concluida_em: null, observacao: 'a'}); await a.N.enviar(); muda(a, 'tb_sessao', ID(7), {observacao: 'b'}); await a.N.enviar(); assert.equal(B.tab.tb_sessao[ID(7)].observacao, 'b');
  muda(a, 'tb_sessao', ID(7), {observacao: 'c'}); await a.calmo(); assert.equal(B.tab.tb_sessao[ID(7)].observacao, 'c'); assert.equal(a.N.por('tb_sessao', ID(7)).observacao, 'c'); a.fecha();
});

// ---------- rodada 9: fila com mais de 300 linhas, em que a linha fica só no cache ----------
// A outra aba tem uma marcação ainda por guardar no cache e grava o dela sem ter visto o desta. "esta" mexe em muitas linhas de uma vez.
async function cobreCache(prepara, mexe) {
  const B = cenario(); if (prepara) prepara(B); const g = logado(), a = await aparelho(B, {guardado: g, lento: 3, trava: true}), b = await aparelho(B, {guardado: g, lento: 3, trava: true}); await espera(30); a.rede.fora = b.rede.fora = true;
  marca(b, 'r2', 42); await espera(30); assert.ok(mexe(a), 'coube no aparelho'); b.g.document.visibilityState = 'hidden'; b.visivel(); b.g.document.visibilityState = 'visible'; await espera(40);
  return {B, a, b, fim: async () => { a.rede.fora = b.rede.fora = false; for (let i = 0; i < 3; i++) for (const x of [b, a]) { await x.N.enviar(); await x.calmo(); await espera(15); } assert.equal(B.tab.tb_serie.r2.carga_kg, 42, 'a marcação da outra aba'); assert.equal(a.N.pendentes() + b.N.pendentes(), 0); }};
}
const MUITAS = 420, dia = i => new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10);
test('rodada 9, falha 1: importação grande não some quando a outra aba grava o cache por cima', {timeout: 30000}, async () => {
  const {B, a, b, fim} = await cobreCache(null, a => a.N.gravaLote([['tb_importacao', [{importacao_id: 'i1', origem: 'strong', importada_em: '2026-12-28T11:00:00+00:00'}]], ['tb_sessao', Array.from({length: MUITAS}, (_, i) => ({sessao_id: 'n' + i, data_sessao: dia(i), concluida_em: H0, importacao_id: 'i1'}))]]));
  // quem repõe guarda no cache até 0,9 s depois, e aí a outra aba também vê
  for (const x of [a, b]) { await ate(() => x.N.linhas('tb_sessao').length === MUITAS + 1); assert.equal(x.N.linhas('tb_sessao').length, MUITAS + 1, 'na tela, ainda sem internet, aba ' + (x === a ? 'daqui' : 'de lá')); }
  await fim(); assert.equal(B.linhas('tb_sessao').length, MUITAS + 1); for (const x of [a, b]) { assert.equal(x.N.linhas('tb_sessao').length, MUITAS + 1); assert.equal(x.N.linhas('tb_importacao').length, 1); x.fecha(); }
});
test('rodada 9, falha 1: muitas linhas do banco mudadas sem internet ficam com o valor novo quando a outra aba grava o cache por cima', {timeout: 30000}, async () => {
  const {B, a, b, fim} = await cobreCache(B => { for (let i = 0; i < MUITAS; i++) B.poe('tb_sessao', {sessao_id: 'n' + i, data_sessao: dia(i), concluida_em: H0, observacao: 'velha'}); }, a => a.N.gravaLote([['tb_sessao', Array.from({length: MUITAS}, (_, i) => ({sessao_id: 'n' + i, observacao: 'nova ' + i}))]]));
  const novas = ls => ls.filter(r => r.observacao === 'nova ' + r.sessao_id.slice(1)).length;
  for (const x of [a, b]) { await ate(() => novas(x.N.linhas('tb_sessao')) === MUITAS); assert.equal(novas(x.N.linhas('tb_sessao')), MUITAS, 'na tela, ainda sem internet, aba ' + (x === a ? 'daqui' : 'de lá')); }
  await fim(); assert.equal(novas(B.linhas('tb_sessao')), MUITAS); for (const x of [a, b]) { assert.equal(novas(x.N.linhas('tb_sessao')), MUITAS); x.fecha(); }
});
test('rodada 9: item da fila sem a linha espera a aba que a tem, e só sai depois de um minuto', {timeout: 15000}, async () => {
  const B = cenario(), a = await aparelho(B), kP = 'ps2:p:' + UID, kp = 'tb_medicao\u0001m7'; a.fecha(); const P = JSON.parse(a.guardado[kP] || '{}'); P[kp] = {t: 5, i: {}}; a.guardado[kP] = JSON.stringify(P);
  const b = await aparelho(B, {guardado: a.guardado}); await b.N.enviar(); await b.N.enviar(); assert.equal(b.N.pendentes(), 1, 'ainda espera');
  const D = vm.runInContext('Date', b.g), agora = D.now; D.now = () => agora() + 61000; await b.N.enviar(); assert.equal(b.N.pendentes(), 0); b.fecha();
});
test('rodada 9, falha 2: o que veio do outro aparelho continua na tela ao reabrir sem internet, com o envio ainda na fila', {timeout: 15000}, async () => {
  const B = cenario(); let a = await aparelho(B); const b = await aparelho(B);
  a.rede.fora = true; marca(a, 'r2', 35); b.N.grava('tb_serie', Object.assign({}, b.N.por('tb_serie', 'r2'), {repeticoes: 12})); await b.calmo();
  a.rede.fora = false; B.falha = op => op === 'le' ? null : B.erro('57014'); await a.N.enviar(); await a.N.baixar(); assert.equal(a.N.por('tb_serie', 'r2').repeticoes, 12); await espera(5);
  a.fecha(); a = await aparelho(B, {guardado: a.guardado, fora: true}); const l = a.N.por('tb_serie', 'r2'); assert.equal(l.repeticoes, 12, 'o do outro aparelho'); assert.equal(l.carga_kg, 35, 'o daqui');
  B.falha = null; await a.volta(); assert.equal(B.tab.tb_serie.r2.repeticoes, 12); assert.equal(B.tab.tb_serie.r2.carga_kg, 35); assert.ok(B.tab.tb_serie.r2.concluida_em); a.fecha(); b.fecha();
});
