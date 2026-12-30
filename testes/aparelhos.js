// Aparelhos e banco de mentira para os testes de sincronização: cada aparelho roda o núcleo de verdade; o banco segue as regras do real (chaves únicas, vínculos, exclusão em cascata,
// um plano aberto por conta) e fica entre eles. Responde também a fn_mudancas (migração 012); com BANCO_ANTIGO=1, ou B.antigo = true, faz de conta que ela ainda não existe.
'use strict';
const test = require('node:test'), vm = require('node:vm'), fs = require('node:fs');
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
  const B = {tab: {}, falha: null, atraso: null, leituras: [], pk: null, antigo: !!process.env.BANCO_ANTIGO, tx: 0, epoca: 'ep1', piso: 0, abertas: [], perguntas: []}, tab = t => B.tab[t] || (B.tab[t] = {}), ch = (t, r) => B.pk(t).map(c => r[c]).join('|');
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
  // Como os gatilhos da 012: o que está diferente desde a última olhada ganha uma anotação com o número da transação. Vale também para o que o teste muda direto no banco.
  const anotou = {}, notas = [];
  B.anota = () => {
    const mudou = []; new Set(Object.keys(B.tab).concat(Object.keys(anotou))).forEach(t => { const v = anotou[t] || (anotou[t] = {}), a = tab(t); new Set(Object.keys(v).concat(Object.keys(a))).forEach(k => { const j = a[k] && JSON.stringify(a[k]); if (j === (v[k] && v[k][0])) return; mudou.push([t, k, (a[k] || {}).usuario_id || (v[k] || [])[1]]); if (j) v[k] = [j, a[k].usuario_id]; else delete v[k]; }); });
    if (mudou.length) { const tx = ++B.tx; mudou.forEach(([t, k, u]) => notas.push([tx, t, k, u])); }
  };
  // Gravação que pega o número agora e só termina quando a função devolvida é chamada: as que vierem no meio terminam antes dela.
  B.demorada = grava => { B.anota(); const tx = ++B.tx; B.abertas.push(tx); return () => { B.anota(); const n = notas.length; grava(); B.anota(); notas.slice(n).forEach(x => { x[0] = tx; }); B.abertas.splice(B.abertas.indexOf(tx), 1); }; };
  const mudancas = ({p_desde: desde, p_epoca: ep}, conta) => {
    if (B.antigo) return {data: null, error: {code: 'PGRST202', message: 'Could not find the function public.fn_mudancas'}, status: 404};
    B.anota(); const ate = Math.min(B.tx + 1, ...B.abertas), tabelas = B.tabelas || B.ordem, tudo = desde == null || ep !== B.epoca || desde <= B.piso || desde > ate || (B.tudo && B.tudo()); B.perguntas.push({desde, tudo});
    if (tudo) return {data: {epoca: B.epoca, ate, tudo: true, tabelas}, error: null, status: 200};
    const chaves = {}, linhas = {}, contas = {}, dela = (t, r) => tabelas.includes(t) && (!r.usuario_id || r.usuario_id === conta);
    notas.forEach(([tx, t, k, u]) => { if (tx < desde || !tabelas.includes(t) || (u && u !== conta)) return; const c = chaves[t] = chaves[t] || []; if (c.includes(k)) return; c.push(k); const r = tab(t)[k]; if (r && dela(t, r)) (linhas[t] = linhas[t] || []).push(copia(r)); });
    tabelas.forEach(t => { if (!B.semContas) contas[t] = Object.values(tab(t)).filter(r => dela(t, r)).length; });
    return {data: {epoca: B.epoca, ate, tudo: false, tabelas: tabelas.slice(), chaves, linhas, contas}, error: null, status: 200};
  };
  // A resposta é o retrato do banco na hora em que o pedido chegou; "atraso" é o tempo que ela leva para voltar.
  B.chama = async (rede, op, t, x) => {
    await espera(1); if (rede.fora) return {data: null, error: {message: 'TypeError: Failed to fetch'}, status: 0}; if (B.antes) await B.antes(op, t, rede, x);
    if (rede.corta) { rede.corta = false; return {data: null, error: {message: 'TypeError: Failed to fetch'}, status: 0}; }      // o pedido não chegou ao banco
    const f = B.falha && B.falha(op, t); if (f) return f; const r = t === '*' ? mudancas(x || {}, rede.conta()) : B.contas ? daConta(rede.conta(), op, t, x) : ops[op](t, x); if (!B.antigo && t !== '*' && op !== 'le') B.anota(); if (B.depois) await B.depois(op, t, rede, x); const ms = B.atraso && B.atraso(op, t, rede, x); if (ms) await espera(ms);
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
  g.supabase = {createClient: () => ({from: de, rpc: (nome, x) => B.chama(rede, 'le', '*', x), auth: {getSession: async () => ({data: {session: JSON.parse(guardado[K_LOGIN] || 'null')}}), onAuthStateChange: f => cb.push(f),
    signOut: async () => { await espera(1); if (rede.fora || B.semSaida) return {error: {message: 'Failed to fetch', status: 0}}; delete guardado[K_LOGIN]; cb.forEach(f => f('SIGNED_OUT', null)); return {error: null}; }}})};
  const ap = {g, guardado, rede, ouv, eventos: []}; abas.push(ap); if (o.lento) g.localStorage = guardadoLento(ap, abas, guardado, o.lento);
  rede.conta = () => { const l = JSON.parse(guardado[K_LOGIN] || 'null'); return l && l.user.id; };
  ap.entra = id => { const l = id && {access_token: 'a', refresh_token: 'r', expires_at: 1, user: {id, email: 'pessoa@exemplo.invalid'}}; if (l) guardado[K_LOGIN] = JSON.stringify(l); else delete guardado[K_LOGIN]; if (ouv.storage) ouv.storage({key: K_LOGIN}); cb.forEach(f => f(l ? 'SIGNED_IN' : 'SIGNED_OUT', l)); };      // null = sai da conta
  vm.createContext(g); vm.runInContext(ler('js/semente.js'), g); vm.runInContext(NUCLEO, g); const N = ap.N = g.N; B.ordem = Array.from(N.ORDEM); B.pk = t => N.TAB[t] || [Object.keys(g.SEMENTE.DOMINIOS[t][0])[0]];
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

module.exports = {UID, K_LOGIN, copia, espera, logado, ABERTAS, banco, aparelho, base, ate, cenario, marca, feitas, feitasNoBanco};
