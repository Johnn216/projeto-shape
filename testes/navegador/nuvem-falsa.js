// Supabase de mentira para os testes: o "servidor" vive no Node e é dividido entre os aparelhos (contextos) do teste.
// Uso: const nuvem = criar(); iniciar(nuvem.troca) no servidor; await nuvem.liga(ctx, 'id-da-conta').
'use strict';
const cliente = () => {
  const srv = (...a) => window.__nuvem(...a).then(r => { if (r && r.rede) throw new TypeError('Failed to fetch'); return r; }), rede = e => ({data: null, error: {message: e.message}}), b64 = async b => { let s = ''; new Uint8Array(await b.arrayBuffer()).forEach(x => { s += String.fromCharCode(x); }); return btoa(s); };
  window.supabase = {createClient: () => { const ouve = [], uid = localStorage.getItem('falso:uid'); let sess = uid ? {user: {id: uid, email: 'pessoa@exemplo.com'}} : null; return {
    auth: {getSession: async () => ({data: {session: sess}}), onAuthStateChange: f => { ouve.push(f); }, signOut: async () => { localStorage.removeItem('falso:uid'); sess = null; ouve.forEach(f => f('SIGNED_OUT', null)); }},
    rpc: (nome, args) => srv('rpc', nome, args).catch(rede),
    from: t => ({select: () => { const q = {order: () => q, range: () => srv('le', t, sess.user.id).catch(rede)}; return q; }, upsert: r => srv('grava', t, sess.user.id, r).catch(rede), delete: () => ({match: m => srv('apaga', t, sess.user.id, m).catch(rede)})}),
    storage: {from: b => ({upload: async (c, blob) => srv('sobe', b, sess.user.id, c, await b64(blob), blob.type).catch(rede), remove: cs => srv('tira', b, sess.user.id, cs).catch(rede),
      download: async c => { try { const r = await srv('desce', b, sess.user.id, c); return r.error ? r : {data: await (await fetch('data:image/jpeg;base64,' + r.data)).blob(), error: null}; } catch (e) { return rede(e); } }})}
  }; }};
};
function criar(o) {
  o = Object.assign({faltam: []}, o); const tab = {}, arq = new Map(), chamadas = [], fora = new Set(); const nao = {error: {message: 'new row violates row-level security policy', statusCode: '403'}};
  const casa = (r, m) => Object.keys(m).every(k => r[k] === m[k]), ops = {
    le: (t, uid) => o.faltam.includes(t) ? {data: null, error: {code: 'PGRST205', message: 'tabela ausente'}} : {data: (tab[t] || []).filter(r => r.usuario_id === uid), error: null},
    grava: (t, uid, rs) => { if (o.faltam.includes(t)) return {error: {code: 'PGRST205', message: 'tabela ausente'}}; const l = tab[t] = tab[t] || []; for (const r of rs) { const pk = o.pk && o.pk[t] || [Object.keys(r).find(k => k === t.replace('tb_', '') + '_id') || Object.keys(r).find(k => /_id$/.test(k) && k !== 'usuario_id') || 'usuario_id'], i = l.findIndex(x => pk.every(k => x[k] === r[k]) && x.usuario_id === uid && (pk.length > 1 || x[pk[0]] === r[pk[0]])); if (i >= 0) l[i] = r; else l.push(r); } return {error: null}; },
    apaga: (t, uid, m) => { tab[t] = (tab[t] || []).filter(r => !(r.usuario_id === uid && casa(r, m))); return {error: null}; },
    sobe: (b, uid, c, dados, tipo) => { if (c.split('/')[0] !== uid) return nao; if (arq.has(b + ':' + c)) return {error: {message: 'The resource already exists', statusCode: '409'}}; arq.set(b + ':' + c, {dados: Buffer.from(dados, 'base64'), tipo}); return {data: {path: c}, error: null}; },
    tira: (b, uid, cs) => { cs.forEach(c => { if (c.split('/')[0] === uid) arq.delete(b + ':' + c); }); return {data: [], error: null}; },
    desce: (b, uid, c) => c.split('/')[0] === uid && arq.has(b + ':' + c) ? {data: arq.get(b + ':' + c).dados.toString('base64'), error: null} : {data: null, error: {message: 'Object not found', statusCode: '404'}},
    rpc: (nome, args) => { chamadas.push([nome, args]); return o.rpc && o.rpc[nome] ? o.rpc[nome](args) : {data: null, error: null}; }
  };
  return {tab, arq, chamadas, troca: p => p === '/vendor/supabase.js' ? '(' + cliente + ')();' : p === '/js/config.js' ? "window.CONFIG = {url: 'https://falso.supabase.co', chave: 'publica'};" : null,
    liga: async (ctx, uid) => { await ctx.exposeFunction('__nuvem', async (op, ...a) => fora.has(ctx) ? {rede: true} : ops[op](...a)); await ctx.addInitScript(u => { if (!sessionStorage.getItem('falso')) { sessionStorage.setItem('falso', '1'); if (!localStorage.getItem('falso:saiu')) localStorage.setItem('falso:uid', u); } }, uid); },
    cai: ctx => fora.add(ctx), volta: ctx => fora.delete(ctx)};
}
module.exports = {criar};
