// Núcleo: utilitários, cache local por linha, fila de sincronização e login (Supabase). Sem dependência de tela.
(function (g) {
  'use strict';
  const S = g.SEMENTE;
  // tabela → colunas da PK, na ordem mãe → filha (a fila grava nessa ordem e apaga na ordem inversa)
  const TAB = {
    tb_perfil: ['usuario_id'], tb_fase: ['fase_id'], tb_meta: ['meta_id'], tb_medicao: ['medicao_id'],
    tb_exercicio: ['exercicio_id'], tb_exercicio_musculo: ['exercicio_id', 'grupo_muscular_id'], tb_exercicio_substituto: ['exercicio_id', 'substituto_exercicio_id'],
    tb_plano: ['plano_id'], tb_plano_orientacao: ['plano_orientacao_id'], tb_treino: ['treino_id'], tb_plano_dia: ['plano_id', 'dia_semana'], tb_treino_exercicio: ['treino_exercicio_id'],
    tb_sessao: ['sessao_id'], tb_sessao_exercicio: ['sessao_exercicio_id'], tb_serie: ['serie_id'],
    tb_refeicao: ['refeicao_id'], tb_cardapio_item: ['cardapio_item_id'], tb_preferencia_dieta: ['usuario_id'], tb_cardio: ['cardio_id'], tb_checkin_semanal: ['checkin_semanal_id'], tb_checkin_resposta: ['checkin_semanal_id', 'dimensao_bem_estar_id'],
    tb_regiao_monitorada: ['usuario_id', 'regiao_corporal_id'], tb_registro_dor: ['registro_dor_id'], tb_recado: ['recado_id'], tb_alerta_dispensado: ['usuario_id', 'regra_treinador_id', 'chave_contexto'],
    tb_batimento_sessao: ['sessao_id'], tb_aviso: ['usuario_id', 'tipo_aviso_id']
  };
  const ORDEM = Object.keys(TAB), DOM = Object.keys(S.DOMINIOS), SEP = '\u0001';
  const pkDom = t => Object.keys(S.DOMINIOS[t][0])[0];
  const pkDe = t => TAB[t] || [pkDom(t)];
  const chave = (t, r) => pkDe(t).map(c => r[c]).join('|');

  // ---------- utilitários de data e número ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const hoje = () => iso(new Date());
  const parse = s => { const p = String(s).split('-').map(Number); return new Date(p[0], (p[1] || 1) - 1, p[2] || 1); };
  const U = {
    pad, iso, hoje, parse,
    addDias: (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); },
    diasEntre: (a, b) => Math.round((parse(b) - parse(a)) / 864e5),
    segundaDe: s => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); },
    diaSemana: s => parse(s).getDay(),
    DIAS: ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'], DIAS3: ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'],
    fmtData: s => { const d = parse(s); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); },
    num: (v, c) => (v == null || isNaN(v)) ? '–' : Number(v).toLocaleString('pt-BR', {minimumFractionDigits: c == null ? 1 : c, maximumFractionDigits: c == null ? 1 : c}),
    kg: v => (v == null || isNaN(v)) ? '–' : Number(v).toLocaleString('pt-BR', {maximumFractionDigits: 2}),
    toNum: v => { const n = parseFloat(String(v == null ? '' : v).replace(',', '.')); return isFinite(n) ? n : null; },
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c])),
    media: xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null,
    soma: xs => xs.reduce((a, b) => a + b, 0),
    arred: (v, passo) => passo > 0 ? Math.round(v / passo) * passo : v,
    seg2: s => Math.floor(s / 60) + ':' + pad(Math.floor(s % 60)),
    uuid: () => (g.crypto && g.crypto.randomUUID) ? g.crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); }),
    agora: () => new Date().toISOString()
  };

  // ---------- estado ----------
  let C = {}, P = {}, V = {}, memo = {}, sb = null, sess = null, uid = null, modo = 'local', cfgN = null;
  let estado = {sinc: 'local', baixou: false, erro: null, rejeitados: 0};
  const ouvintes = [];
  const emite = (tipo, extra) => ouvintes.forEach(f => { try { f(tipo, extra); } catch (e) { console.error(e); } });
  const ls = {
    get: k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  const kC = () => 'ps2:c:' + uid, kP = () => 'ps2:p:' + uid;
  let tC = null;
  // "cheio": o aparelho recusou guardar (memória do navegador esgotada); a tela avisa para a pessoa conectar e enviar.
  const guardaCache = () => { clearTimeout(tC); tC = null; const o = {}; ORDEM.forEach(t => { o[t] = Object.values(C[t] || {}); }); if (!ls.set(kC(), o)) emite('cheio'); };
  const salvaCache = () => { clearTimeout(tC); tC = setTimeout(guardaCache, 900); };
  const salvaPend = () => { if (!ls.set(kP(), P)) emite('cheio'); };
  const toca = t => { V[t] = (V[t] || 0) + 1; delete memo[t]; };

  function carregaLocal() {
    C = {}; P = ls.get(kP()) || {}; V = {}; memo = {};
    const o = ls.get(kC()) || {};
    ORDEM.forEach(t => { C[t] = {}; (o[t] || []).forEach(r => { C[t][chave(t, r)] = r; }); });
    DOM.forEach(t => { C[t] = {}; S.DOMINIOS[t].forEach(r => { C[t][r[pkDom(t)]] = r; }); });
  }

  // ---------- leitura ----------
  const linhas = t => memo[t] && memo[t].__l || ((memo[t] = memo[t] || {}).__l = Object.values(C[t] || {}));
  const por = (t, ...ids) => (C[t] || {})[ids.join('|')] || null;
  // índice memoizado: N.idx('tb_serie', 'sessao_exercicio_id').get(id) → linhas
  function idx(t, campo) {
    const m = memo[t] = memo[t] || {};
    if (m[campo]) return m[campo];
    const mp = new Map();
    linhas(t).forEach(r => { const k = r[campo]; if (!mp.has(k)) mp.set(k, []); mp.get(k).push(r); });
    return m[campo] = mp;
  }
  const de = (t, campo, v) => idx(t, campo).get(v) || [];

  // ---------- escrita (otimista: grava no cache e entra na fila) ----------
  let seq = 0;
  const marca = () => (seq = Math.max(Date.now(), seq + 1));
  function grava(t, r) {
    if (TAB[t] && !r.usuario_id) r.usuario_id = uid;
    const k = chave(t, r); C[t][k] = Object.assign({}, C[t][k], r); toca(t);
    P[t + SEP + k] = {t: marca()}; salvaPend(); salvaCache(); agenda(700); emite('escrita', t);
    return C[t][k];
  }
  function apaga(t, r) {
    const k = chave(t, r); if (!C[t][k]) return;
    const pk = {}; pkDe(t).forEach(c => { pk[c] = C[t][k][c]; });
    delete C[t][k]; toca(t);
    P[t + SEP + k] = {t: marca(), del: pk}; salvaPend(); salvaCache(); agenda(300); emite('escrita', t);
  }
  const pendentes = () => Object.keys(P).length;

  // ---------- sincronização ----------
  let tE = null, ocupado = false;
  function agenda(ms) { if (modo !== 'nuvem') { if (modo === 'local') { P = {}; salvaPend(); } return; } clearTimeout(tE); tE = setTimeout(enviar, ms); }
  const ehRede = e => !e || (!e.code && !e.status) || /fetch|network|timeout|load failed/i.test(e.message || '');
  // O banco ainda não tem a tabela ou a coluna (o app chegou antes da migração): nada se perde, a fila espera.
  const ehEsquema = e => !!e && /^(PGRST204|PGRST205|42P01|42703)$/.test(e.code || '');
  let ausentes = new Set();
  // Recurso novo só aparece quando o banco já tem a tabela dele (visto na última descida); na demonstração, sempre.
  const K_TEM = 'ps2:tem', tem = t => modo === 'local' || (ls.get(K_TEM) || []).indexOf(t) >= 0;
  async function enviar() {
    if (modo !== 'nuvem' || !sb || !sess) return;
    if (ocupado) return agenda(900);
    ocupado = true; let denovo = 0;
    try {
      const ks = Object.keys(P);
      for (const t of ORDEM.slice().reverse()) {
        for (const k of ks.filter(x => P[x] && P[x].del && x.startsWith(t + SEP))) {
          const m = P[k].t, {error} = await sb.from(t).delete().match(P[k].del);
          if (error && ehRede(error)) { denovo = 6000; throw error; }
          if (P[k] && P[k].t === m) delete P[k];
        }
      }
      for (const t of ORDEM) {
        const meus = ks.filter(x => P[x] && !P[x].del && x.startsWith(t + SEP));
        if (!meus.length || ausentes.has(t)) continue;
        const lote = meus.map(k => ({k, m: P[k].t, r: C[t][k.slice(t.length + 1)]})).filter(x => x.r);
        const manda = async itens => sb.from(t).upsert(itens.map(x => x.r), {onConflict: pkDe(t).join(',')});
        let {error} = lote.length ? await manda(lote) : {error: null};
        if (error && ehRede(error)) { denovo = 6000; throw error; }
        if (ehEsquema(error)) { console.warn('o banco ainda não aceita', t, error.message); continue; }      // fica na fila até o banco ser atualizado
        if (error && lote.length > 1) {            // uma linha ruim não segura as outras
          for (const x of lote) { const r = await manda([x]); if (r.error && ehRede(r.error)) { denovo = 6000; throw r.error; } if (r.error) rejeita(t, x, r.error); else if (P[x.k] && P[x.k].t === x.m) delete P[x.k]; }
        } else if (error) rejeita(t, lote[0], error);
        else meus.forEach(k => { const x = lote.find(y => y.k === k); if (P[k] && (!x || P[k].t === x.m)) delete P[k]; else if (P[k]) denovo = denovo || 800; });
      }
      estado.erro = null; estado.sinc = 'ok';
    } catch (e) { estado.sinc = 'offline'; estado.erro = e && e.message; }
    finally { ocupado = false; salvaPend(); emite('sinc'); }
    if (denovo) agenda(denovo);
  }
  function rejeita(t, x, error) {
    console.warn('linha recusada pelo banco', t, error);
    x.tent = (P[x.k] && P[x.k].tent || 0) + 1;
    if (P[x.k]) { if (x.tent >= 3) { delete P[x.k]; estado.rejeitados++; emite('rejeitado', {tabela: t, erro: error.message}); } else P[x.k].tent = x.tent; }
  }
  async function pagina(t) {
    const out = []; let a = 0;
    for (;;) {
      let q = sb.from(t).select('*'); pkDe(t).forEach(c => { q = q.order(c); });
      const {data, error} = await q.range(a, a + 999);
      if (error) throw error;
      out.push.apply(out, data); if (data.length < 1000) return out; a += 1000;
    }
  }
  async function baixar() {
    if (modo !== 'nuvem' || !sess) return false;
    try {
      // tabela que o banco ainda não tem não derruba o resto: ela fica como está neste aparelho
      const todas = DOM.concat(ORDEM), res = await Promise.all(todas.map(t => pagina(t).catch(e => { if (ehEsquema(e)) return null; throw e; })));
      ausentes = new Set(todas.filter((t, i) => res[i] === null)); ls.set(K_TEM, ORDEM.filter(t => !ausentes.has(t)));
      if (ausentes.size) console.warn('tabelas que o banco ainda não tem:', Array.from(ausentes).join(', '));
      todas.forEach((t, i) => {
        if (res[i] === null) return;
        const novo = {}; res[i].forEach(r => { novo[chave(t, r)] = r; });
        if (TAB[t]) Object.keys(P).forEach(k => { if (!k.startsWith(t + SEP)) return; const id = k.slice(t.length + 1); if (P[k].del) delete novo[id]; else if (C[t][id]) novo[id] = C[t][id]; });
        else if (!res[i].length) return;      // domínio vazio no servidor: fica o da semente
        C[t] = novo; toca(t);
      });
      estado.baixou = true; estado.sinc = 'ok'; estado.erro = null; salvaCache(); emite('dados'); agenda(100);
      return true;
    } catch (e) { estado.sinc = 'offline'; estado.erro = e && e.message; emite('sinc'); return false; }
  }

  // ---------- login ----------
  async function iniciar(cfg) {
    if (cfg && cfg.url && cfg.chave && g.supabase) {
      modo = 'nuvem'; estado.sinc = 'ligando'; cfgN = cfg;
      sb = g.supabase.createClient(cfg.url, cfg.chave, {auth: {persistSession: true, autoRefreshToken: true, detectSessionInUrl: true}});
      // Com sessão guardada, abre na hora com os dados do aparelho e a biblioteca confirma ou renova o token por trás.
      // Esperar getSession() sem rede e com o token vencido (ele dura 1 h) leva ~25 s e devolve "sem sessão": a pessoa caía no login na academia.
      const guardada = sessaoGuardada(cfg), temLink = /[#?&](access_token|code|error|error_code|type)=/.test(g.location ? g.location.hash + g.location.search : '');
      if (guardada && !temLink) define(guardada);
      else { const {data} = await sb.auth.getSession(); define((data && data.session) || sessaoGuardada(cfg)); }
      // Sem rede a biblioteca avisa "sem sessão" sem ter apagado nada: só SIGNED_OUT (saiu ou o servidor recusou o token) derruba o login.
      sb.auth.onAuthStateChange((ev, s) => { if (!s && ev !== 'SIGNED_OUT' && sessaoGuardada(cfg)) return; const antes = uid; define(s); if (ev === 'PASSWORD_RECOVERY') emite('recuperacao'); else if (uid !== antes) emite('auth'); });
      g.addEventListener('online', () => { baixar(); });
    } else { modo = 'local'; uid = 'local'; estado.sinc = 'local'; estado.baixou = true; carregaLocal(); }
    return modo;
  }
  // A sessão que o Supabase guarda neste aparelho, lida direto da chave padrão da biblioteca (sb-<projeto>-auth-token).
  const sessaoGuardada = cfg => { try { const s = ls.get('sb-' + new URL(cfg.url).hostname.split('.')[0] + '-auth-token'); return s && s.refresh_token && s.user && s.user.id ? s : null; } catch (e) { return null; } };
  function define(s) { sess = s || null; const novo = sess ? sess.user.id : null; if (novo !== uid) { uid = novo; if (uid) carregaLocal(); else { C = {}; P = {}; memo = {}; } estado.baixou = false; } }
  const msgAuth = e => { const m = (e && e.message) || ''; if (/invalid login/i.test(m)) return 'E-mail ou senha incorretos.'; if (/cadastro fechado|database error saving new user/i.test(m)) return 'Cadastro fechado. Peça um convite ao dono do app.'; if (/already registered|already been registered/i.test(m)) return 'Este e-mail já tem conta. Use Entrar.'; if (/password/i.test(m) && /6|short|weak/i.test(m)) return 'A senha precisa de pelo menos 6 caracteres.'; if (/not confirmed/i.test(m)) return 'Confirme o e-mail pelo link que você recebeu e entre de novo.'; if (/not authorized/i.test(m)) return 'Este app não envia e-mail para a sua conta. Peça uma senha nova ao dono do app.'; if (/rate limit/i.test(m)) return 'Muitas tentativas. Espere um pouco e tente de novo.'; if (/different from the old/i.test(m)) return 'A senha nova precisa ser diferente da atual.'; if (ehRede(e)) return 'Sem conexão. Tente de novo.'; return m || 'Não foi possível concluir.'; };
  async function entrar(email, senha) { const {error} = await sb.auth.signInWithPassword({email, password: senha}); if (error) throw new Error(msgAuth(error)); }
  async function criarConta(email, senha) {
    const {data, error} = await sb.auth.signUp({email, password: senha});
    if (error) throw new Error(msgAuth(error));
    if (!data.session) await entrar(email, senha);
  }
  async function recuperar(email) { const {error} = await sb.auth.resetPasswordForEmail(email, {redirectTo: location.origin + location.pathname}); if (error) throw new Error(msgAuth(error)); }
  async function novaSenha(senha) { const {error} = await sb.auth.updateUser({password: senha}); if (error) throw new Error(msgAuth(error)); }
  async function rpc(nome, args) {
    if (modo !== 'nuvem' || !sb || !sess) throw new Error('Disponível só com a conta conectada.');
    const {data, error} = await sb.rpc(nome, args || {});
    if (error) throw new Error(ehRede(error) ? 'Sem conexão. Tente de novo.' : error.message || 'Não foi possível concluir.');
    return data;
  }
  // A conta dona cria a conta de outra pessoa sem sair da própria: libera o e-mail e cadastra por um
  // cliente à parte, que não guarda sessão neste aparelho. Nenhum e-mail é enviado.
  async function criarContaPara(email, senha) {
    await rpc('fn_convidar', {p_email: email});
    const outro = g.supabase.createClient(cfgN.url, cfgN.chave, {auth: {persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: 'ps2-conta-nova'}});
    const {data, error} = await outro.auth.signUp({email, password: senha});
    if (error) throw new Error(msgAuth(error));
    if (data && data.session) { try { await outro.auth.signOut(); } catch (e) { /* a sessão provisória expira sozinha */ } }
  }
  const despedidas = [];      // o que precisa acontecer ainda com a conta aberta (ex.: desligar os avisos deste aparelho); no máximo 4 s
  async function sair() { clearTimeout(tE); await Promise.race([Promise.allSettled(despedidas.map(f => f())), new Promise(ok => setTimeout(ok, 4000))]); if (sb) await sb.auth.signOut(); }

  // ---------- semente do usuário: catálogo, plano, metas e fase ----------
  function semear(p) {
    const d = hoje(), id = U.uuid, PLN = p.plano || S.PLANO;
    grava('tb_perfil', {usuario_id: uid, nome_exibicao: p.nome || null, altura_cm: p.altura_cm || null, data_nascimento: p.data_nascimento || null, sexo_biologico_id: p.sexo_biologico_id || null});
    grava('tb_fase', Object.assign({fase_id: id(), data_inicio: d, data_fim: null, peso_inicial_kg: p.peso_kg, peso_meta_kg: p.peso_meta_kg}, p.fase || S.PADRAO.fase));
    Object.entries(Object.assign({}, S.PADRAO.metas, p.metas || {})).forEach(([k, v]) => grava('tb_meta', {meta_id: id(), indicador_id: k, valor: v, vigente_desde: d, origem_meta_id: 'inicial', motivo: null}));
    grava('tb_medicao', {medicao_id: id(), indicador_id: 'peso_kg', data_medicao: d, valor: p.peso_kg, registrada_em: U.agora()});
    const ex = {};
    S.EXERCICIOS.forEach(e => { const eid = ex[e.nome] = id(); grava('tb_exercicio', {exercicio_id: eid, nome: e.nome, tipo_equipamento_id: e.tipo_equipamento_id, eh_composto: e.eh_composto, dica_execucao: e.dica_execucao, anotacao: null, ativo: true});
      e.musculos.forEach(m => grava('tb_exercicio_musculo', {exercicio_id: eid, grupo_muscular_id: m[0], fator_volume: m[1]})); });
    Object.entries(S.SUBSTITUTOS).forEach(([n, subs]) => subs.forEach(s2 => grava('tb_exercicio_substituto', {exercicio_id: ex[n], substituto_exercicio_id: ex[s2]})));
    const plano = id();
    grava('tb_plano', {plano_id: plano, nome: PLN.nome, vigente_desde: d, vigente_ate: null, aquecimento: PLN.aquecimento, orientacao_cardio: PLN.orientacao_cardio});
    Object.entries(PLN.orientacoes).forEach(([cat, txts]) => txts.forEach((t, i) => grava('tb_plano_orientacao', {plano_orientacao_id: id(), plano_id: plano, categoria_orientacao_id: cat, ordem: i + 1, texto: t})));
    S.TREINOS.forEach((t, i) => { const tid = id(); grava('tb_treino', {treino_id: tid, plano_id: plano, nome: t.nome, foco: t.foco, ordem: i + 1});
      t.dias.forEach(dia => grava('tb_plano_dia', {plano_id: plano, dia_semana: dia, treino_id: tid}));
      t.ex.forEach((e, j) => grava('tb_treino_exercicio', {treino_exercicio_id: id(), treino_id: tid, exercicio_id: ex[e[0]], ordem: j + 1, series_alvo: e[1], repeticoes_min: e[2], repeticoes_max: e[3], descanso_segundos: e[4], rir_alvo: e[5]})); });
    (p.regioes || S.PADRAO.regioes).forEach(r => grava('tb_regiao_monitorada', {usuario_id: uid, regiao_corporal_id: r[0], observacao: r[1], ativo: true}));
    grava('tb_recado', {recado_id: id(), texto: 'Semana 1: o objetivo é descobrir suas cargas. Registre carga, repetições e quantas sobraram em cada série. A partir da segunda sessão eu passo a dizer a carga de cada exercício.', criado_em: U.agora(), lido_em: null});
  }

  // ---------- dados gravados neste aparelho antes de existir conta (modo demonstração) ----------
  const K_LOCAL = 'ps2:c:local';
  const localGuardado = () => { const o = ls.get(K_LOCAL); return o && (o.tb_perfil || []).length ? o : null; };
  function resumoLocal() {
    if (modo !== 'nuvem' || !uid) return null;
    const o = localGuardado(); if (!o) return null;
    return {series: (o.tb_serie || []).filter(r => r.concluida_em).length, sessoes: (o.tb_sessao || []).length, medicoes: (o.tb_medicao || []).length, refeicoes: (o.tb_refeicao || []).length};
  }
  function importarLocal() {
    const o = localGuardado(); if (modo !== 'nuvem' || !uid || !o) return 0;
    let n = 0;
    ORDEM.forEach(t => (o[t] || []).forEach(r => { grava(t, Object.assign({}, r, {usuario_id: uid})); n++; }));
    ls.set(K_LOCAL + ':importado', o); try { localStorage.removeItem(K_LOCAL); localStorage.removeItem('ps2:p:local'); } catch (e) { /* segue */ }
    return n;
  }

  // Em segundo plano o navegador congela os temporizadores e pode encerrar o app: ao sair de vista grava na hora e tenta enviar; ao voltar, retoma a fila.
  function aoMudarVista(ev) {
    const oculto = (ev && ev.type === 'pagehide') || g.document.visibilityState === 'hidden';
    if (oculto && uid && tC) guardaCache();
    if (modo === 'nuvem' && sess && pendentes()) enviar();
  }
  if (g.addEventListener && g.document) { g.addEventListener('pagehide', aoMudarVista); g.document.addEventListener('visibilitychange', aoMudarVista); }

  g.N = {U, TAB, ORDEM, linhas, por, idx, de, grava, apaga, pendentes, iniciar, baixar, enviar, entrar, criarConta, criarContaPara, recuperar, novaSenha, sair, rpc, tem, semear, resumoLocal, importarLocal,
    ouvir: f => ouvintes.push(f), antesDeSair: f => despedidas.push(f), get modo() { return modo; }, get uid() { return uid; }, get logado() { return modo === 'local' || !!sess; }, get email() { return sess ? sess.user.email : null; }, estado,
    _teste: {zera: () => { C = {}; ORDEM.concat(DOM).forEach(t => { C[t] = {}; }); DOM.forEach(t => S.DOMINIOS[t].forEach(r => { C[t][r[pkDom(t)]] = r; })); P = {}; memo = {}; uid = 'local'; modo = 'local'; }}};
})(typeof window !== 'undefined' ? window : globalThis);
