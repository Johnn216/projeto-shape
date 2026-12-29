// Troca de conta no mesmo aparelho com respostas atrasadas: o núcleo e a biblioteca do Supabase de verdade, contra um servidor de mentira.
// Cada pedido que o app e a biblioteca fazem com a conta 1 é segurado, um por vez, até a conta 2 já estar aberta e com um registro. Nenhuma resposta pode mudar a conta aberta, os dados na tela ou o dono do registro.
'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const ler = f => fs.readFileSync(path.join(__dirname, '..', 'site', f), 'utf8'), NUCLEO = process.env.NUCLEO ? fs.readFileSync(process.env.NUCLEO, 'utf8') : ler('js/nucleo.js');
const BIB = new vm.Script(ler('vendor/supabase.js'), {filename: 'supabase.js'}), SEM = new vm.Script(ler('js/semente.js'), {filename: 'semente.js'}), NUC = new vm.Script(NUCLEO, {filename: 'nucleo.js'});
// A versão que estava no ar antes da ligação por conta (main de 28/12/2026): na publicação, uma aba dela pode ficar aberta junto com a nova.
const antiga = f => new vm.Script(fs.readFileSync(path.join(__dirname, 'versoes', f + '-202612282222.js'), 'utf8'), {filename: f + '-antigo.js'}), SEMV = antiga('semente'), NUCV = antiga('nucleo');
const espera = ms => new Promise(r => setTimeout(r, ms)), CFG = {url: 'https://abcxyz.supabase.co', chave: 'k'}, K = 'sb-abcxyz-auth-token', PRESSA = 100;      // o relógio do app corre 100 vezes mais rápido
const U1 = '11111111-1111-4111-8111-111111111111', U2 = '22222222-2222-4222-8222-222222222222', CONTAS = {'um@exemplo.invalid': U1, 'dois@exemplo.invalid': U2}, HOJE = '2026-12-29';

function servidor() {
  let n = 0; const S = {tab: {}, pedidos: [], segura: null, presos: []}, t = x => S.tab[x] = S.tab[x] || [];
  S.sessao = (uid, vencida) => ({access_token: 'tok|' + uid + '|' + ++n, refresh_token: 'ref|' + uid + '|' + n, token_type: 'bearer', expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + (vencida ? -10 : 3600), user: {id: uid, email: Object.keys(CONTAS).find(e => CONTAS[e] === uid), aud: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: '2026-01-01T00:00:00Z'}});
  const json = (x, s) => new Response(x === null ? null : JSON.stringify(x), {status: s || 200, headers: {'content-type': 'application/json'}});
  const passa = (r, q) => [...q.entries()].every(([c, v]) => { if (['select', 'order', 'offset', 'limit', 'on_conflict', 'columns'].includes(c)) return true; const [, op, x] = /^(\w+)\.(.*)$/s.exec(v), a = r[c] == null ? null : String(r[c]); return op === 'eq' ? a === x : op === 'is' ? a === null : op === 'gte' ? a >= x : op === 'in' ? x.slice(1, -1).split(',').map(y => y.replace(/^"|"$/g, '')).includes(a) : true; });
  const responde = (u, o) => {
    const h = new Headers(o.headers), conta = ((h.get('authorization') || '').split('|')[1]) || null, corpo = o.body ? JSON.parse(o.body) : null, m = o.method || 'GET', fim = u.pathname.split('/').pop();
    if (u.pathname.startsWith('/auth/v1')) {
      if (fim === 'token') { const uid = corpo.refresh_token ? corpo.refresh_token.split('|')[1] : CONTAS[corpo.email]; return json(S.sessao(uid)); }
      if (fim === 'user') return conta ? json(S.sessao(conta).user) : json({msg: 'sem login'}, 401);
      return new Response(null, {status: 204});
    }
    if (u.pathname.includes('/rpc/')) return json([{de: conta}]);
    if (m === 'GET') return json(t(fim).filter(r => conta && r.usuario_id === conta && passa(r, u.searchParams)));
    if (!conta) return json({code: '42501', message: 'sem login'}, 401);
    if (m === 'POST') { const pk = (u.searchParams.get('on_conflict') || '').split(','), foi = []; for (const r of [].concat(corpo)) { if (r.usuario_id && r.usuario_id !== conta) return json({code: '42501', message: 'linha de outra conta'}, 403); const ha = t(fim).find(x => pk.every(c => x[c] === r[c])); if (!ha) { t(fim).push(Object.assign({usuario_id: conta}, r)); foi.push(r); } else if (!/ignore/.test(h.get('prefer'))) Object.assign(ha, r); } return json(foi, 201); }
    const alvo = t(fim).filter(r => r.usuario_id === conta && passa(r, u.searchParams)); if (m === 'PATCH') alvo.forEach(r => Object.assign(r, corpo)); else S.tab[fim] = t(fim).filter(r => !alvo.includes(r)); return json(alvo);
  };
  // segura(número, texto) → 'ida' (só chega ao servidor depois) ou 'volta' (o servidor já fez, a resposta é que demora)
  S.fetch = async (url, o) => {
    const u = new URL(String(url)); o = o || {}; const nome = (o.method || 'GET') + ' ' + u.pathname.replace(/^\/(rest|auth)\/v1\//, '') + (u.searchParams.get('grant_type') ? '?' + u.searchParams.get('grant_type') : ''), i = S.pedidos.push(nome), modo = S.segura && !S.passe && S.segura(i, nome), solta = () => new Promise(ok => S.presos.push(ok));
    await espera(1); if (modo === 'ida') await solta(); const r = responde(u, o); if (modo === 'volta') await solta(); return r;
  };
  S.libera = () => { S.segura = null; S.presos.splice(0).forEach(f => f()); };
  return S;
}
function aparelho(S) { return {S, g: {}, abas: [], canais: []}; }
async function aba(ap, o) {
  const ouv = {}, x = {eventos: [], morta: false}, avisa = k => ap.abas.forEach(a => { if (a !== x && !a.morta) setTimeout(() => (a.ouv.storage || []).forEach(f => f({key: k})), 1); });
  class Canal { constructor(n) { this.n = n; this.l = []; ap.canais.push(this); } addEventListener(t, f) { this.l.push(f); } postMessage(d) { const c = structuredClone(d); ap.canais.forEach(k => { if (k !== this && k.n === this.n) setTimeout(() => k.l.forEach(f => f({data: c})), 0); }); } close() { ap.canais.splice(ap.canais.indexOf(this) >>> 0, 1); } }
  const loc = {hash: (o && o.hash) || '', search: '', pathname: '/', origin: 'https://app.invalid', get href() { return 'https://app.invalid/' + this.hash; }};
  const g = {console: {log() {}, warn() {}, error() {}, trace() {}}, URL, URLSearchParams, Headers, Request, Response, AbortController, TextEncoder, TextDecoder, structuredClone, queueMicrotask, atob, btoa, WebSocket, BroadcastChannel: Canal, crypto: globalThis.crypto, clearTimeout, clearInterval,
    setTimeout: (f, ms) => setTimeout(() => { if (!x.morta) f(); }, (ms || 0) / PRESSA).unref(), setInterval: (f, ms) => setInterval(() => { if (!x.morta) f(); }, (ms || 0) / PRESSA).unref(), fetch: (u, op) => ap.S.fetch(u, op), location: loc, history: {state: null, replaceState() {}}, navigator: {onLine: true},
    localStorage: {getItem: k => (k in ap.g ? ap.g[k] : null), setItem: (k, v) => { if (x.morta) return; ap.g[k] = String(v); avisa(k); }, removeItem: k => { if (x.morta || !(k in ap.g)) return; delete ap.g[k]; avisa(k); }},
    addEventListener: (t, f) => { (ouv[t] = ouv[t] || []).push(f); }, removeEventListener() {}, document: {visibilityState: 'visible', addEventListener() {}, removeEventListener() {}}};
  g.window = g.self = g; vm.createContext(g); (o && o.antiga ? [BIB, SEMV, NUCV] : [BIB, SEM, NUC]).forEach(s => s.runInContext(g)); x.ouv = ouv; x.g = g; const N = x.N = g.N; ap.abas.push(x);
  N.ouvir(t => { x.eventos.push(t); if (t === 'auth' && N.logado) N.baixar(); if (N.uid) Array.from(N.ORDEM).forEach(tb => N.linhas(tb).forEach(r => { if (r.usuario_id && r.usuario_id !== N.uid) x.alheia = tb; })); });
  await N.iniciar(CFG); if (N.logado) N.baixar(); return x;
}
// Além do tempo, exige um número mínimo de olhadas: se a máquina engasga, o relógio vence sem o app ter tido a vez dele.
const ate = async (f, ms) => { const t = Date.now(); ms = ms || 1500; for (let n = 0; n < ms / 4 || Date.now() - t < ms; n++) { if (f()) return true; await espera(2); } return !!f(); };
const peso = (N, id, valor) => N.grava('tb_medicao', {medicao_id: id, indicador_id: 'peso_kg', data_medicao: HOJE, valor, registrada_em: '2026-12-29T08:00:00+00:00'});
const semEsperar = (p, ms) => Promise.race([Promise.resolve(p).catch(() => {}), espera(ms || 25)]);      // a pessoa não espera a resposta
// Depois de uma parada da máquina, o Node pode disparar o relógio de 400 ms daqui antes do de 50 ms do app, então a saída é conferida até acontecer.
const saida = async N => { await semEsperar(N.sair(), 400); await ate(() => !N.logado); };
const abertaNoAparelho = ap => { const s = JSON.parse(ap.g[K] || 'null'); return s && s.user.id; };

// A história: conta 1 com o login vencendo, usa tudo, sai, tenta entrar de novo, desiste e a conta 2 entra. "volta": depois a conta 1 entra outra vez.
async function historia(segura, o) {
  const S = servidor(), ap = aparelho(S), falhas = []; S.tab.tb_perfil = [U1, U2].map(u => ({usuario_id: u, altura_cm: u === U1 ? 180 : 160, atualizado_em: '2026-12-01T00:00:00+00:00'})); S.tab.tb_exercicio = [{exercicio_id: 'e1', nome: 'Remada', usuario_id: U1}, {exercicio_id: 'e2', nome: 'Supino', usuario_id: U2}];
  ap.g[K] = JSON.stringify(S.sessao(U1, true)); S.segura = segura; const a = await aba(ap), b = o.abas === 2 ? await aba(ap) : null, N = a.N, entra = async e => { S.passe = true; const p = N.entrar(e, 'x'); await espera(0); S.passe = false; await p; };      // a entrada que a pessoa espera não é segurada
  await ate(() => N.estado.baixou, 60); peso(N, 'm1', 80); await semEsperar(N.enviar()); await semEsperar(N.rpc('fn_convites')); await semEsperar(N.novaSenha('senha456'));
  await saida(N); if (N.logado) falhas.push('não saiu');
  N.entrar('um@exemplo.invalid', 'x').catch(() => {}); await espera(0); await entra('dois@exemplo.invalid'); if (!(await ate(() => N.uid === U2))) falhas.push('a conta 2 não entrou');
  const feitos = S.pedidos.length; if (N.uid) peso(N, 'm2', 99); N.enviar(); await espera(15); let dono = U2;
  if (o.volta) { await saida(N); await entra('um@exemplo.invalid'); dono = U1; if (!(await ate(() => N.uid === U1))) falhas.push('a conta 1 não voltou'); }
  a.eventos.length = 0; const presos = S.presos.length; S.libera(); await espera(20); if (N.uid) peso(N, o.volta ? 'm1' : 'm2', o.volta ? 81 : 98);
  for (let i = 0; i < 30; i++) { await N.baixar(); await N.enviar(); if (!N.pendentes()) break; await espera(5); }
  if (N.uid !== dono) falhas.push('conta aberta: ' + N.uid); if (a.eventos.includes('auth')) falhas.push('a conta mudou sozinha'); if (abertaNoAparelho(ap) !== dono) falhas.push('no aparelho ficou ' + abertaNoAparelho(ap));
  if (a.alheia || (b && b.alheia)) falhas.push('linha alheia em ' + (a.alheia || b.alheia)); if (b && !(await ate(() => b.N.uid === dono, 200))) falhas.push('a outra aba ficou em ' + b.N.uid);
  const m = (S.tab.tb_medicao || []).map(r => r.usuario_id[0] + ':' + r.medicao_id + '=' + r.valor).sort().join(' '), certo = o.volta ? ['1:m1=81 2:m2=99', '1:m1=81'] : ['1:m1=80 2:m2=98', '2:m2=98']; if (!certo.includes(m)) falhas.push('banco: ' + m);
  if (m !== certo[0] && !Object.keys(ap.g).some(k => k.includes(o.volta ? U2 : U1) && /m[12]/.test(ap.g[k]))) falhas.push('registro perdido: ' + m);      // o que não subiu espera na fila da própria conta
  const c = await aba(ap); if (c.N.uid !== dono) falhas.push('reabrindo: ' + c.N.uid); [a, b, c].forEach(x => { if (x) x.morta = true; }); return {falhas, presos, pedidos: S.pedidos, feitos};
}

for (const o of [{nome: 'uma aba'}, {nome: 'duas abas', abas: 2}, {nome: 'a conta 1 volta depois', volta: true}, {nome: 'a conta 1 volta depois, com duas abas', volta: true, abas: 2}]) {
  test('segurar cada pedido do app e da biblioteca durante a troca de conta, ' + o.nome, {timeout: 60000}, async () => {
    const livre = await historia(null, o); assert.deepEqual(livre.falhas, []); const nomes = new Set(livre.pedidos.map(p => p.replace(/tb_\w+/, 'tabela')));
    for (const n of ['POST token?refresh_token', 'POST token?password', 'PUT user', 'POST logout', 'POST rpc/fn_convites', 'GET tabela', 'POST tabela']) assert.ok(nomes.has(n), 'a história passa por ' + n);
    const ruins = [], casos = [], tipo = p => p.replace(/tb_\w+/, 'tabela'), leituras = process.env.TUDO ? 1 : 9;
    for (const modo of ['volta', 'ida']) {
      livre.pedidos.forEach((p, k) => { if (!/^GET tb/.test(p) || k % leituras === 0) casos.push([modo + ' ' + (k + 1) + ' ' + p, i => i === k + 1 ? modo : null]); });
      nomes.forEach(n => casos.push([modo + ' de todo ' + n, (_, p) => tipo(p) === n ? modo : null]));
    }
    let presos = 0; const um = async ([nome, segura]) => { const r = await historia(segura, o); presos += r.presos; if (r.falhas.length) ruins.push(nome + ': ' + r.falhas.join('; ')); };
    while (casos.length) await Promise.all(casos.splice(0, 8).map(um));
    assert.ok(presos > 20, 'as respostas foram mesmo seguradas'); assert.deepEqual(ruins, []);
  });
}

// Uma aba na versão antiga e outra na nova, na mesma conta. O treino segue numa delas e a conta sai, ou troca, em qualquer das duas.
async function duasVersoes({treina, muda, troca, semRede, primeiro}) {
  const S = servidor(), ap = aparelho(S), falhas = [], f0 = S.fetch; let fora = false; S.fetch = (u, o) => fora ? Promise.reject(new TypeError('Failed to fetch')) : f0(u, o);
  S.tab.tb_perfil = [U1, U2].map(u => ({usuario_id: u, altura_cm: 170, atualizado_em: '2026-12-01T00:00:00+00:00'})); ap.g[K] = JSON.stringify(S.sessao(U1));
  const abas = {}; for (const v of primeiro === 'nova' ? ['nova', 'antiga'] : ['antiga', 'nova']) abas[v] = await aba(ap, {antiga: v === 'antiga'}); const t = abas[treina], m = abas[muda], outra = abas[muda === 'nova' ? 'antiga' : 'nova'];
  await ate(() => t.N.estado.baixou && m.N.estado.baixou); const linha = fora => { fora.forEach(x => { x.g.navigator.onLine = !semRede; }); };
  const serie = (x, n, kg) => x.N.grava('tb_serie', {serie_id: 's' + n, sessao_exercicio_id: 'x1', ordem: n, tipo_serie_id: 'trabalho', carga_kg: kg, repeticoes: 8, concluida: true, registrada_em: '2026-12-29T08:00:00+00:00'});
  t.N.grava('tb_sessao', {sessao_id: 'x', treino_id: null, data_sessao: HOJE, iniciada_em: '2026-12-29T08:00:00+00:00'}); t.N.grava('tb_sessao_exercicio', {sessao_exercicio_id: 'x1', sessao_id: 'x', exercicio_id: 'e1', ordem: 1}); serie(t, 1, 80); await ate(() => !t.N.pendentes());
  if (semRede) { fora = true; linha([t, m]); } serie(t, 2, 80); serie(t, 3, 80); await espera(30);
  await m.N.sair().catch(() => {}); await espera(30); const saiu = !m.N.uid;
  if (!saiu && !(muda === 'antiga' && semRede)) falhas.push('não saiu');      // sem internet a versão antiga não saía da conta: as duas continuam nela
  if ((outra.N.uid || null) !== (m.N.uid || null)) falhas.push('depois da saída a outra aba ficou em ' + outra.N.uid);
  if (fora) { fora = false; [t, m].forEach(x => { x.g.navigator.onLine = true; }); } if (!saiu) { await m.N.sair(); await espera(30); if (m.N.uid || outra.N.uid) falhas.push('não saiu com internet'); }
  if (troca) { await m.N.entrar('dois@exemplo.invalid', 'x'); if (!(await ate(() => outra.N.uid === U2, 300))) falhas.push('a outra aba ficou em ' + outra.N.uid); for (const x of [m, outra]) if (x.N.uid) { peso(x.N, 'm2', 62); await ate(() => !x.N.pendentes(), 300); } await m.N.sair(); await espera(30); }
  await m.N.entrar('um@exemplo.invalid', 'x'); await ate(() => outra.N.uid === U1 && m.N.uid === U1, 300); for (let i = 0; i < 40 && (S.tab.tb_serie || []).length < 3; i++) { for (const x of [m, outra]) await x.N.enviar(); await espera(5); }
  const series = (S.tab.tb_serie || []).map(r => r.usuario_id[0] + ':' + r.serie_id).sort().join(' '), pesos = (S.tab.tb_medicao || []).map(r => r.usuario_id[0] + ':' + r.medicao_id).join(' ');
  if (series !== '1:s1 1:s2 1:s3') falhas.push('séries no banco: ' + series); if (pesos !== (troca ? '2:m2' : '')) falhas.push('pesos no banco: ' + pesos); for (const v in abas) { if (abas[v].alheia) falhas.push('linha alheia na ' + v + ' em ' + abas[v].alheia); abas[v].morta = true; }
  return falhas;
}
test('versão antiga aberta em outra aba: sair ou trocar de conta numa vale na outra, com treino em andamento, com e sem internet', {timeout: 60000}, async () => {
  const ruins = []; for (const treina of ['antiga', 'nova']) for (const muda of ['nova', 'antiga']) for (const troca of [false, true]) for (const semRede of [false, true]) for (const primeiro of ['antiga', 'nova']) {
    const o = {treina, muda, troca, semRede, primeiro}, f = await duasVersoes(o); if (f.length) ruins.push(JSON.stringify(o) + ' ' + f.join('; ')); }
  assert.deepEqual(ruins, []);
});

test('sair da conta vale só para este aparelho: o pedido chega ao servidor e o outro continua na conta', async () => {
  const S = servidor(), f0 = S.fetch, saidas = []; S.fetch = (u, o) => { const x = new URL(String(u)); if (x.pathname.endsWith('/logout')) saidas.push([x.searchParams.get('scope'), new Headers(o.headers).get('authorization').split('|')[1]]); return f0(u, o); };
  const ap = aparelho(S); ap.g[K] = JSON.stringify(S.sessao(U1)); const a = await aba(ap); await ate(() => a.N.estado.baixou); await a.N.sair(); await espera(20);
  assert.equal(a.N.uid, null); assert.equal(ap.g[K], undefined); assert.deepEqual(saidas, [['local', U1]]); a.morta = true;
});
