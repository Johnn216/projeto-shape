// Supabase de mentira para os testes: o "servidor" vive no Node e é dividido entre os aparelhos (contextos) do teste.
// Uso: const nuvem = criar(); iniciar(nuvem.troca) no servidor; await nuvem.liga(ctx, 'id-da-conta').
'use strict';
const cliente = () => {
  const srv = (...a) => window.__nuvem(...a).then(r => { if (r && r.rede) throw new TypeError('Failed to fetch'); return r; }), rede = e => ({data: null, error: {message: e.message}});
  window.supabase = {createClient: () => { const ouve = [], uid = localStorage.getItem('falso:uid'); const nova = (id, email) => ({access_token: 'x', refresh_token: 'r', user: {id, email}}); let sess = uid ? nova(uid, 'pessoa@exemplo.com') : null; return {
    auth: {signInWithPassword: async ({email}) => { const id = email.split('@')[0]; localStorage.setItem('falso:uid', id); sess = nova(id, email); ouve.forEach(f => f('SIGNED_IN', sess)); return {data: {session: sess}, error: null}; }, getSession: async () => ({data: {session: sess}}), onAuthStateChange: f => { ouve.push(f); }, signOut: async () => { localStorage.removeItem('falso:uid'); sess = null; ouve.forEach(f => f('SIGNED_OUT', null)); }},
    rpc: (nome, args) => srv('rpc', nome, args, sess && sess.user.id).catch(rede),
    from: t => ({select: () => { let f = () => true; const e = n => { const a = f; f = x => a(x) && n(x); return q; }, q = {order: () => q, limit: () => q, in: (c, vs) => e(x => vs.includes(x[c])), gte: (c, v) => e(x => x[c] >= v), range: () => srv('le', t, sess.user.id).then(r => r.data ? Object.assign(r, {data: r.data.filter(f)}) : r).catch(rede), then: (ok, no) => q.range().then(ok, no)}; return q; },
      upsert: (r, op) => op && op.ignoreDuplicates ? {select: () => srv('cria', t, sess.user.id, r).catch(rede)} : srv('grava', t, sess.user.id, r).catch(rede),
      update: v => { const m = [], q = {match: o => { m.push(...Object.entries(o)); return q; }, eq: (c, x) => { m.push([c, x]); return q; }, is: (c, x) => { m.push([c, x]); return q; }, select: () => q, then: (ok, no) => srv('muda', t, sess.user.id, m, v).catch(rede).then(ok, no)}; return q; }, delete: () => ({match: m => { const q = {is: (c, v) => { m = Object.assign({}, m, {[c]: v}); return q; }, select: () => q, then: (ok, no) => srv('apaga', t, sess.user.id, m).catch(rede).then(ok, no)}; return q; }})})
  }; }};
};
function criar(o) {
  o = Object.assign({faltam: [], recusa: null}, o); const tab = {}, quebra = {}, chamadas = [], fora = new Set();
  const casa = (r, m) => Object.keys(m).every(k => (r[k] == null ? null : r[k]) === m[k]), ops = {
    le: (t, uid) => quebra[t] === 'mudo' ? new Promise(() => {}) : quebra[t] ? {data: null, error: {code: '500', message: 'erro interno'}} : o.faltam.includes(t) ? {data: null, error: {code: 'PGRST205', message: 'tabela ausente'}} : {data: (tab[t] || []).filter(r => r.usuario_id === uid), error: null},
    cria: (t, uid, rs) => { const la = tab[t] || [], cs = o.pk && o.pk[t] || Object.keys(rs[0]).filter(k => k === t.replace('tb_', '') + '_id'), tem = r => cs.length && la.some(x => x.usuario_id === uid && cs.every(k => x[k] === r[k])), novas = rs.filter(r => !tem(r)), e = ops.grava(t, uid, novas); return e.error ? {data: null, error: e.error} : {data: novas, error: null}; },
    muda: (t, uid, m, v) => { const r = (tab[t] || []).find(x => x.usuario_id === uid && m.every(([c, y]) => (x[c] == null ? null : x[c]) === y)); if (!r) return {data: [], error: null}; const e = ops.grava(t, uid, [Object.assign({}, r, v)]); return e.error ? {data: null, error: e.error} : {data: [r], error: null}; },
    grava: (t, uid, rs) => { if (o.faltam.includes(t)) return {error: {code: 'PGRST205', message: 'tabela ausente'}}; if (o.recusa && o.recusa(t, rs)) return {error: {code: '23503', message: 'vínculo ausente'}}; const l = tab[t] = tab[t] || []; for (const r of rs) { const pk = o.pk && o.pk[t] || [Object.keys(r).find(k => k === t.replace('tb_', '') + '_id') || Object.keys(r).find(k => /_id$/.test(k) && k !== 'usuario_id') || 'usuario_id'], i = l.findIndex(x => pk.every(k => x[k] === r[k]) && x.usuario_id === uid && (pk.length > 1 || x[pk[0]] === r[pk[0]])); if (i >= 0) l[i] = r; else l.push(r); } return {error: null}; },
    apaga: (t, uid, m) => { tab[t] = (tab[t] || []).filter(r => !(r.usuario_id === uid && casa(r, m))); return {error: null}; },
    rpc: (nome, args, uid) => { chamadas.push([nome, args]); return o.rpc && o.rpc[nome] ? o.rpc[nome](args, uid) : {data: null, error: null}; }
  };
  // Como os gatilhos da 021: a água do dia em tb_medicao é a conta das linhas de tb_agua; o total que o app antigo escreve vira uma linha "eh_total", e apagar o total apaga as linhas do dia.
  const agua = () => {
    if (o.faltam.includes('tb_agua')) return; const l = tab.tb_agua = tab.tb_agua || [], ms = tab.tb_medicao = tab.tb_medicao || [], era = agua.era || (agua.era = new Map()), ch = (u, d) => u + '|' + d, dias = new Set(l.map(r => ch(r.usuario_id, r.data_agua)).concat(ms.filter(m => m.indicador_id === 'agua_l').map(m => ch(m.usuario_id, m.data_medicao)), Array.from(era.keys())));
    dias.forEach(k => { const [u, d] = k.split('|'), m = ms.find(x => x.usuario_id === u && x.indicador_id === 'agua_l' && x.data_medicao === d), v = m ? +m.valor : null, dele = () => tab.tb_agua.filter(r => r.usuario_id === u && r.data_agua === d);
      if (v !== (era.has(k) ? era.get(k) : null)) { if (v == null) tab.tb_agua = tab.tb_agua.filter(r => !(r.usuario_id === u && r.data_agua === d)); else tab.tb_agua.push({agua_id: crypto.randomUUID(), usuario_id: u, data_agua: d, ml: Math.round(v * 1000), eh_total: true, registrado_em: new Date(Math.max(Date.now(), ...dele().map(r => Date.parse(r.registrado_em) + 1))).toISOString()}); }
      const xs = dele().sort((a, b) => Date.parse(a.registrado_em) - Date.parse(b.registrado_em)), i = xs.map(r => r.eh_total).lastIndexOf(true), soma = xs.length ? Math.round(Math.min(15000, xs.slice(Math.max(0, i)).reduce((t, r) => t + r.ml, 0)) / 10) / 100 : null;
      if (soma == null) { if (m) tab.tb_medicao = tab.tb_medicao.filter(x => x !== m); era.delete(k); } else { if (!m) ms.push({medicao_id: crypto.randomUUID(), usuario_id: u, indicador_id: 'agua_l', data_medicao: d, valor: soma, registrada_em: new Date().toISOString(), importacao_id: null}); else if (+m.valor !== soma) { m.valor = soma; m.registrada_em = new Date().toISOString(); } era.set(k, soma); } });
  };
  ['grava', 'apaga'].forEach(k => { const f = ops[k]; ops[k] = (t, ...a) => { const r = f(t, ...a); if (!r.error && (t === 'tb_agua' || t === 'tb_medicao')) agua(); return r; }; });
  Object.assign(ops, o.ops);      // ops: outro banco atende os pedidos (banco-equipe.js liga um Postgres de verdade)
  const nuvem = {tab, quebra, o, chamadas, demora: null, perde: null, troca: p => p === '/vendor/supabase.js' ? '(' + cliente + ')();' : p === '/js/config.js' ? "window.CONFIG = {url: 'https://falso.supabase.co', chave: 'publica'};" : null,
    liga: async (ctx, uid) => { await ctx.exposeFunction('__nuvem', async (op, ...a) => { if (fora.has(ctx)) return {rede: true}; const r = await ops[op](...a); if (nuvem.perde && nuvem.perde(op, a, ctx)) return {rede: true}; const ms = nuvem.demora && nuvem.demora(op, a, ctx); if (ms) await new Promise(ok => setTimeout(ok, ms)); return r; });      // perde: o banco gravou, mas a resposta não voltou; demora: a resposta sai do banco na hora e chega ms depois
      await ctx.addInitScript(u => { if (!sessionStorage.getItem('falso')) { sessionStorage.setItem('falso', '1'); if (!localStorage.getItem('falso:saiu')) localStorage.setItem('falso:uid', u); } }, uid); },
    cai: ctx => fora.add(ctx), volta: ctx => fora.delete(ctx)};
  return nuvem;
}
module.exports = {criar};
