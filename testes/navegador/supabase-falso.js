// Supabase de mentira para os testes de navegador (convites.test.js): entra no lugar de vendor/supabase.js
// e nada sai para a internet. Imita só o que as telas de convite e de conta usam.
// O estado fica em window.__FALSO; o teste monta a situação em window.__CFG antes de a página abrir.
(function () {
  const cfg = window.__CFG || {};
  const F = window.__FALSO = Object.assign({
    logado: true, dono: true, uid: '00000000-0000-4000-8000-000000000001', email: 'dona@exemplo.invalid',
    convites: [], contas: ['dona@exemplo.invalid'], senhas: {}, falhaCadastro: null, erroReset: null, chamadas: [], clientes: []
  }, cfg);
  const ok = d => Promise.resolve({data: d === undefined ? null : d, error: null});
  const erro = (m, code) => Promise.resolve({data: null, error: {message: m, code: code || 'P0001', details: null, hint: null}});   // mesmo formato da API real
  const demora = () => new Promise(r => setTimeout(r, F.espera || 0));      // espera: ms até a resposta de entrar e de criar conta
  function tabela(t) {
    const resp = () => ({data: t === 'tb_perfil' ? [{usuario_id: F.uid, nome_exibicao: null, altura_cm: 177, data_nascimento: '1995-05-05', sexo_biologico_id: null, criado_em: '2026-12-28T00:00:00Z', atualizado_em: '2026-12-28T00:00:00Z'}] : [], error: null});
    const q = new Proxy(function () {}, {get: (_, k) => k === 'then' ? (a, b) => Promise.resolve(resp()).then(a, b) : () => q});
    return q;
  }
  function rpc(nome, args) {
    F.chamadas.push({tipo: 'rpc', nome, args});
    const em = args && args.p_email ? String(args.p_email).trim().toLowerCase() : '';
    if (nome === 'fn_sou_dono') return ok(!!F.dono);
    if (!F.dono) return erro('Só a conta dona do app pode convidar.', '42501');
    if (nome === 'fn_convites') return ok(F.convites.map(e => ({email: e, ja_entrou: F.contas.indexOf(e) >= 0, criado_em: '2026-12-28T00:00:00Z'})));
    if (nome === 'fn_convidar') { if (F.contas.indexOf(em) >= 0) return erro('Este e-mail já tem conta no app.'); if (F.convites.indexOf(em) < 0) F.convites.unshift(em); return ok(); }
    if (nome === 'fn_desconvidar') { F.convites = F.convites.filter(e => e !== em); return ok(); }
    if (nome === 'fn_redefinir_senha') { if (F.contas.indexOf(em) < 0) return erro('Não existe conta com este e-mail.'); F.senhas[em] = args.p_senha; return ok(); }
    return erro('função desconhecida: ' + nome, 'PGRST202');
  }
  window.supabase = {createClient(url, chave, opts) {
    const a = (opts && opts.auth) || {}, principal = !!(a.persistSession || a.detectSessionInUrl);      // o cliente da conta aberta, ou o que confere a sessão ao abrir o app
    F.clientes.push({principal, persistSession: !!a.persistSession, storageKey: a.storageKey || null});
    const sessao = () => principal && F.logado ? {access_token: 'x', refresh_token: 'r', user: {id: F.uid, email: F.email}} : null;
    return {
      auth: {
        getSession: async () => ({data: {session: sessao()}, error: null}),
        onAuthStateChange: () => ({data: {subscription: {unsubscribe() {}}}}),
        signUp: async ({email, password}) => {
          F.chamadas.push({tipo: 'signUp', principal, email, password}); await demora();
          if (F.calado && F.contas.indexOf(email) >= 0) return {data: {user: {id: 'x', email, identities: []}, session: null}, error: null};      // como o servidor de verdade: não diz que o e-mail já tem conta
          if (F.falhaCadastro) return {data: {user: null, session: null}, error: {message: F.falhaCadastro, status: 429}};
          if (F.convites.indexOf(email) < 0) return {data: {user: null, session: null}, error: {message: 'Database error saving new user', status: 500}};
          F.contas.push(email); F.senhas[email] = password;
          return {data: {user: {id: 'novo', email}, session: {access_token: 'y', refresh_token: 'r', user: {id: 'novo', email}}}, error: null};
        },
        signOut: async () => { F.chamadas.push({tipo: 'signOut', principal}); return {error: null}; },
        updateUser: async dados => { F.chamadas.push({tipo: 'updateUser', principal, dados}); return {data: {user: {}}, error: null}; },
        signInWithPassword: async () => { F.chamadas.push({tipo: 'signIn', principal}); await demora(); return {data: {session: null}, error: {message: 'Invalid login credentials', status: 400}}; },
        resetPasswordForEmail: async email => { F.chamadas.push({tipo: 'reset', email}); return F.erroReset ? {data: null, error: {message: F.erroReset, status: 400}} : {data: {}, error: null}; }
      },
      from: tabela, rpc
    };
  }};
})();
