// Núcleo: utilitários, cache local por linha, fila de sincronização e login (Supabase). Sem dependência de tela.
(function (g) {
  'use strict';
  const S = g.SEMENTE;
  // tabela → colunas da PK, na ordem mãe → filha (a fila grava nessa ordem e apaga na ordem inversa)
  const TAB = {
    tb_perfil: ['usuario_id'], tb_preferencia_treino: ['usuario_id'], tb_preferencia_programa: ['usuario_id'], tb_fase: ['fase_id'], tb_meta: ['meta_id'], tb_importacao: ['importacao_id'], tb_medicao: ['medicao_id'],
    tb_exercicio: ['exercicio_id'], tb_exercicio_musculo: ['exercicio_id', 'grupo_muscular_id'], tb_exercicio_substituto: ['exercicio_id', 'substituto_exercicio_id'],
    tb_plano_guardado: ['plano_guardado_id'], tb_plano: ['plano_id'], tb_plano_orientacao: ['plano_orientacao_id'], tb_treino: ['treino_id'], tb_plano_dia: ['plano_id', 'dia_semana'], tb_treino_exercicio: ['treino_exercicio_id'],
    tb_treino_serie: ['treino_serie_id'], tb_ciclo: ['ciclo_id'], tb_sessao: ['sessao_id'], tb_sessao_exercicio: ['sessao_exercicio_id'], tb_serie: ['serie_id'], tb_batimento_sessao: ['sessao_id'],
    tb_refeicao: ['refeicao_id'], tb_cardapio_item: ['cardapio_item_id'], tb_preferencia_dieta: ['usuario_id'], tb_cardio: ['cardio_id'], tb_checkin_semanal: ['checkin_semanal_id'], tb_checkin_resposta: ['checkin_semanal_id', 'dimensao_bem_estar_id'],
    tb_regiao_monitorada: ['usuario_id', 'regiao_corporal_id'], tb_registro_dor: ['registro_dor_id'], tb_recado: ['recado_id'], tb_alerta_dispensado: ['usuario_id', 'regra_treinador_id', 'chave_contexto'], tb_aviso: ['usuario_id', 'tipo_aviso_id']
  };
  // O que o banco faz sozinho ao apagar uma linha. LEVA: apaga junto. SOLTA: esvazia o vínculo. PRESA: recusa enquanto houver uso.
  const LEVA = {tb_importacao: ['tb_sessao', 'tb_medicao'], tb_exercicio: ['tb_exercicio_musculo', 'tb_exercicio_substituto'], tb_plano: ['tb_plano_orientacao', 'tb_plano_dia', 'tb_treino'], tb_treino: ['tb_plano_dia', 'tb_treino_exercicio'],
    tb_treino_exercicio: ['tb_treino_serie'], tb_sessao: ['tb_sessao_exercicio', 'tb_batimento_sessao'], tb_sessao_exercicio: ['tb_serie'], tb_checkin_semanal: ['tb_checkin_resposta']};
  const SOLTA = {tb_importacao: 'tb_exercicio', tb_treino_exercicio: 'tb_sessao_exercicio', tb_plano_guardado: 'tb_plano'};
  const PRESA = {tb_exercicio: ['tb_treino_exercicio', 'tb_sessao_exercicio'], tb_treino: ['tb_sessao']};
  // Uma linha só por conta com estes valores: dois aparelhos sem internet podem criar a mesma com ids diferentes.
  const UNICA = {tb_medicao: ['indicador_id', 'data_medicao'], tb_meta: ['indicador_id', 'vigente_desde'], tb_exercicio: ['nome'], tb_checkin_semanal: ['data_inicio_semana'], tb_registro_dor: ['regiao_corporal_id', 'momento_dor_id', 'data_registro']};
  // Linhas irmãs têm ordem única entre si: trocar o 1 com o 2 só passa se as duas forem no mesmo pedido.
  const MAE = {tb_treino: 'plano_id', tb_treino_exercicio: 'treino_id', tb_treino_serie: 'treino_exercicio_id', tb_sessao_exercicio: 'sessao_id', tb_serie: 'sessao_exercicio_id'};
  const ORDEM = Object.keys(TAB), DOM = Object.keys(S.DOMINIOS), SEP = '\u0001';
  const pkDom = t => Object.keys(S.DOMINIOS[t][0])[0];
  const pkDe = t => TAB[t] || [pkDom(t)];
  const chave = (t, r) => pkDe(t).map(c => r[c]).join('|');

  // resumo de 128 bits de um texto (cyrb128), em 32 letras; não é para segurança, só para gerar ids estáveis
  function mistura(txt) {
    let a = 1779033703, b = 3144134277, c = 1013904242, d = 2773480762;
    for (let i = 0; i < txt.length; i++) { const k = txt.charCodeAt(i);
      a = b ^ Math.imul(a ^ k, 597399067); b = c ^ Math.imul(b ^ k, 2869860233); c = d ^ Math.imul(c ^ k, 951274213); d = a ^ Math.imul(d ^ k, 2716044179); }
    a = Math.imul(c ^ (a >>> 18), 597399067); b = Math.imul(d ^ (b >>> 22), 2869860233); c = Math.imul(a ^ (c >>> 17), 951274213); d = Math.imul(b ^ (d >>> 19), 2716044179);
    a ^= b ^ c ^ d; b ^= a; c ^= a; d ^= a;
    return [a, b, c, d].map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  // Na demonstração não há conta: vale um sorteio guardado no aparelho, para duas pessoas que depois criem conta não terem os mesmos ids.
  function donoDosIds() { if (uid && uid !== 'local') return uid; let s = ls.get('ps2:sal'); if (!s) { s = U.uuid(); ls.set('ps2:sal', s); } return s; }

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
    agora: () => new Date().toISOString(),
    // uuid sempre igual para o mesmo texto na mesma conta: dois aparelhos sem internet criam a mesma linha em vez de duas.
    uuidDe: texto => { const h = mistura(donoDosIds() + SEP + texto); return h.slice(0, 8) + '-' + h.slice(8, 12) + '-8' + h.slice(13, 16) + '-' + '89ab'[parseInt(h[16], 16) & 3] + h.slice(17, 20) + '-' + h.slice(20, 32); }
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
  const poeCache = () => { clearTimeout(tC); tC = null; const o = {}; ORDEM.forEach(t => { o[t] = Object.values(C[t] || {}); }); return ls.set(kC(), o); };
  const guardaCache = () => { if (!poeCache()) emite('cheio'); };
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
  // Preferências da conta por cima dos padrões do app: campo que a pessoa nunca mudou vem com o padrão.
  const pref = t => { const o = Object.assign({}, S.PREFERENCIAS[t]), r = linhas(t)[0] || {}; Object.keys(r).forEach(c => { if (r[c] != null) o[c] = r[c]; }); return o; };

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
    delete C[t][k]; toca(t); solta(t, pk);
    P[t + SEP + k] = {t: marca(), del: pk}; salvaPend(); salvaCache(); agenda(300); emite('escrita', t);
  }
  // Quem apontava para a linha apagada fica sem o vínculo, como o banco faz: sem isso, a próxima gravação dela seria recusada.
  function solta(t, pk) {
    const f = SOLTA[t], c = pkDe(t)[0]; if (!f) return;
    de(f, c, pk[c]).slice().forEach(r => { C[f][chave(f, r)] = Object.assign({}, r, {[c]: null}); toca(f); });
  }
  // Apaga a linha e tudo que depende dela com um pedido só: o banco leva o resto junto. Devolve quantas linhas saíram, ou false se algo em uso impede.
  function apagaArvore(t, r) {
    const fora = []; let presa = false;
    (function desce(t2, r2) {
      const c = pkDe(t2)[0], id = r2[c];
      if ((PRESA[t2] || []).some(f => de(f, c, id).length)) presa = true;
      (LEVA[t2] || []).forEach(f => { let fs = de(f, c, id); if (f === 'tb_exercicio_substituto') fs = fs.concat(de(f, 'substituto_exercicio_id', id)); fs.forEach(x => { fora.push([f, x]); desce(f, x); }); });
    })(t, r);
    if (presa || !C[t][chave(t, r)]) return false;
    fora.forEach(([f, x]) => { const k = chave(f, x); delete C[f][k]; delete P[f + SEP + k]; toca(f); });
    fora.forEach(([f, x]) => solta(f, x));
    apaga(t, r);
    return fora.length + 1;
  }
  // Muitas linhas de uma vez, de várias tabelas: [[tabela, linhas], ...]. Tudo ou nada: se não couber no aparelho, desfaz e devolve false.
  function gravaLote(partes) {
    const antes = [], cabe = () => poeCache() && (modo === 'local' || ls.set(kP(), P));
    partes.forEach(([t, rs]) => { rs.forEach(r => {
      if (TAB[t] && !r.usuario_id) r.usuario_id = uid;
      const k = chave(t, r), kp = t + SEP + k; antes.push([t, k, C[t][k], P[kp]]);
      C[t][k] = Object.assign({}, C[t][k], r); P[kp] = {t: marca()}; }); toca(t); });
    const coube = cabe();
    if (!coube) { antes.reverse().forEach(([t, k, r, p]) => { if (r) C[t][k] = r; else delete C[t][k]; if (p) P[t + SEP + k] = p; else delete P[t + SEP + k]; toca(t); }); cabe(); }
    else { agenda(300); emite('escrita', partes.length ? partes[0][0] : null); }
    return coube;
  }
  const pendentes = () => Object.keys(P).length;

  // ---------- sincronização ----------
  let tE = null, ocupado = false;
  function agenda(ms) { if (modo !== 'nuvem') { if (modo === 'local') { P = {}; salvaPend(); } return; } clearTimeout(tE); tE = setTimeout(enviar, ms); }
  const ehRede = e => !e || (!e.code && !e.status) || /fetch|network|timeout|load failed/i.test(e.message || '');
  // O banco ainda não tem a tabela ou a coluna (o app chegou antes da migração): nada se perde, a fila espera.
  const ehEsquema = e => !!e && /^(PGRST204|PGRST205|42P01|42703)$/.test(e.code || '');
  // Falha que passa sozinha (banco fora do ar, login vencido, disputa de gravação): espera como se fosse falta de rede.
  const passageiro = e => ehRede(e) || /^(PGRST00|PGRST3|08|40|53|57|58|XX)/.test(e.code || '');
  let ausentes = new Set();
  // Recurso novo só aparece quando o banco já tem a tabela dele (visto na última descida); na demonstração, sempre.
  const K_TEM = 'ps2:tem', tem = t => modo === 'local' || (ls.get(K_TEM) || []).indexOf(t) >= 0;
  const BLOCO = 500, MAX_RECUSAS = 40, ESPERA = [1, 5, 30, 120, 720];      // linhas por pedido; recusas seguidas antes de parar de testar uma a uma; minutos até tentar de novo
  const presas = () => Object.keys(P).filter(k => P[k].erro);
  async function enviar() {
    if (modo !== 'nuvem' || !sb || !sess) return;
    if (ocupado) return agenda(900);
    ocupado = true; let denovo = 0, conferir = false, passou = false;
    try {
      const ks = Object.keys(P), agora = Date.now();
      for (const t of ORDEM.slice().reverse()) {
        for (const k of ks.filter(x => P[x] && P[x].del && x.startsWith(t + SEP))) {
          const m = P[k].t, {error} = await sb.from(t).delete().match(P[k].del);
          if (error && passageiro(error)) { denovo = ehRede(error) ? 6000 : 30000; throw error; }
          if (error) console.warn('o banco não deixou apagar', t, error);      // a linha continua lá e volta na próxima descida: nada se perde
          if (P[k] && P[k].t === m) delete P[k];
        }
      }
      for (const t of ORDEM) {
        const meus = ks.filter(x => P[x] && !P[x].del && x.startsWith(t + SEP)); let recusas = 0;
        if (!meus.length || ausentes.has(t)) continue;
        const lote = []; meus.forEach(k => { const r = C[t][k.slice(t.length + 1)]; if (r) lote.push({k, m: P[k].t, r, vez: !P[k].erro || P[k].prox <= agora}); else delete P[k]; });
        const mae = x => MAE[t] ? x.r[MAE[t]] : '';
        if (lote.length > BLOCO && MAE[t]) lote.sort((a, b) => mae(a) < mae(b) ? -1 : mae(a) > mae(b) ? 1 : 0);      // irmãs no mesmo pedido
        const manda = async itens => {
          const {error} = await sb.from(t).upsert(itens.map(x => x.r), {onConflict: pkDe(t).join(','), defaultToNull: false});      // coluna que falta numa linha fica com o padrão do banco
          if (error && passageiro(error)) { denovo = ehRede(error) ? 6000 : 30000; throw error; }
          if (!error) { passou = true; itens.forEach(x => { if (P[x.k]) { if (P[x.k].t === x.m) delete P[x.k]; else denovo = denovo || 800; } }); }
          return error || null;
        };
        const recusa = (x, e, testada) => { if (testada) recusas++; if (guardaRecusa(t, x, e, testada)) conferir = true; };
        for (let i = 0; i < lote.length; i += BLOCO) {
          const bl = lote.slice(i, i + BLOCO); if (!bl.some(x => x.vez)) continue;
          const e = await manda(bl); if (!e) continue;
          if (ehEsquema(e)) { console.warn('o banco ainda não aceita', t, e.message); break; }      // fica na fila até o banco ser atualizado
          // uma linha ruim não segura as outras: tenta por grupo de irmãs e, no grupo recusado, uma a uma
          const grupos = new Map(); bl.forEach(x => { const c = MAE[t] ? mae(x) : x.k; if (!grupos.has(c)) grupos.set(c, []); grupos.get(c).push(x); });
          for (const gr of grupos.values()) {
            if (!gr.some(x => x.vez)) continue;
            if (recusas >= MAX_RECUSAS) { gr.forEach(x => { if (x.vez) recusa(x, e, false); }); continue; }
            if (gr.length > 1 && gr.length < bl.length && !(await manda(gr))) continue;
            for (const x of gr) { if (!x.vez) continue; const e1 = bl.length > 1 ? await manda([x]) : e; if (e1) recusa(x, e1, true); }
          }
        }
      }
      estado.erro = null; estado.sinc = 'ok';
    } catch (e) { estado.sinc = 'offline'; estado.erro = e && e.message; }
    finally {
      ocupado = false; const ps = presas(); estado.rejeitados = ps.length;
      if (passou) ps.filter(k => P[k].erro.cod === '23503').forEach(k => { P[k].prox = 0; denovo = denovo || 800; });      // o que faltava pode ter acabado de entrar
      if (!denovo && ps.length) denovo = Math.max(6e4, Math.min.apply(null, ps.map(k => P[k].prox)) - Date.now());
      salvaPend(); emite('sinc');
    }
    if (denovo) agenda(denovo);
    if (conferir) baixar();
  }
  // Linha recusada nunca sai da fila: fica guardada no aparelho e tenta de novo, cada vez mais espaçado. Devolve true se vale baixar e conferir se outro aparelho já criou a mesma linha.
  function guardaRecusa(t, x, error, testada) {
    const p = P[x.k]; if (!p || p.t !== x.m) return false;
    const nova = !p.erro;
    if (nova) { console.warn('linha recusada pelo banco', t, error); p.desde = Date.now(); }
    p.erro = {cod: error.code || '', msg: error.message || ''}; if (testada) p.n = (p.n || 0) + 1;
    p.prox = Date.now() + (testada ? ESPERA[Math.min(p.n, ESPERA.length) - 1] * 6e4 : 0);
    if (nova) emite('rejeitado', {tabela: t, erro: error.message});
    return testada && p.n === 1 && error.code === '23505' && !!UNICA[t];
  }
  const recusados = () => presas().map(k => { const i = k.indexOf(SEP); return {tabela: k.slice(0, i), chave: k.slice(i + 1), erro: P[k].erro.msg, desde: new Date(P[k].desde).toISOString()}; });
  // Outro aparelho já criou esta mesma linha com outro id: a daqui assume o id do banco, e o que apontava para ela acompanha.
  function adota(t, local, doBanco) {
    const c = pkDe(t)[0], velho = local[c], novoId = doBanco[c];
    delete C[t][velho]; delete P[t + SEP + velho];
    C[t][novoId] = Object.assign({}, doBanco, local, {[c]: novoId}); P[t + SEP + novoId] = {t: marca()};
    ORDEM.forEach(f => { if (f === t) return;
      [c].concat(f === 'tb_exercicio_substituto' && t === 'tb_exercicio' ? ['substituto_exercicio_id'] : []).forEach(col => de(f, col, velho).slice().forEach(r => {
        const k = chave(f, r), r2 = Object.assign({}, r, {[col]: novoId}), k2 = chave(f, r2), p = P[f + SEP + k];
        delete C[f][k]; C[f][k2] = r2; if (p) { delete P[f + SEP + k]; P[f + SEP + k2] = {t: marca()}; } toca(f); })); });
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
      presas().forEach(k => { P[k].prox = 0; });      // abriu o app, voltou a rede ou tocou em sincronizar: tenta de novo tudo que foi recusado
      // tabela que o banco ainda não tem não derruba o resto: ela fica como está neste aparelho
      const todas = DOM.concat(ORDEM), res = await Promise.all(todas.map(t => pagina(t).catch(e => { if (ehEsquema(e)) return null; throw e; })));
      ausentes = new Set(todas.filter((t, i) => res[i] === null)); ls.set(K_TEM, ORDEM.filter(t => !ausentes.has(t)));
      if (ausentes.size) console.warn('tabelas que o banco ainda não tem:', Array.from(ausentes).join(', '));
      todas.forEach((t, i) => {
        if (res[i] === null) return;
        const novo = {}; res[i].forEach(r => { novo[chave(t, r)] = r; });
        if (UNICA[t]) {
          const nat = r => UNICA[t].map(c => r[c]).join('|'), mapa = new Map(res[i].map(r => [nat(r), r]));
          Object.keys(P).filter(k => k.startsWith(t + SEP) && !P[k].del).forEach(k => { const id = k.slice(t.length + 1), l = C[t][id], b = l && !novo[id] && mapa.get(nat(l)); if (b && !P[t + SEP + chave(t, b)]) adota(t, l, b); });
        }
        // o que está na fila vale mais que o do banco; coluna que a linha daqui ainda não conhece vem do banco
        if (TAB[t]) Object.keys(P).forEach(k => { if (!k.startsWith(t + SEP)) return; const id = k.slice(t.length + 1); if (P[k].del) delete novo[id]; else if (C[t][id]) novo[id] = Object.assign({}, novo[id], C[t][id]); });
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

  g.N = {U, TAB, ORDEM, linhas, por, idx, de, pref, grava, gravaLote, apaga, apagaArvore, pendentes, recusados, iniciar, baixar, enviar, entrar, criarConta, criarContaPara, recuperar, novaSenha, sair, rpc, tem, semear, resumoLocal, importarLocal,
    ouvir: f => ouvintes.push(f), antesDeSair: f => despedidas.push(f), get modo() { return modo; }, get uid() { return uid; }, get logado() { return modo === 'local' || !!sess; }, get email() { return sess ? sess.user.email : null; }, estado,
    _teste: {zera: () => { C = {}; ORDEM.concat(DOM).forEach(t => { C[t] = {}; }); DOM.forEach(t => S.DOMINIOS[t].forEach(r => { C[t][r[pkDom(t)]] = r; })); P = {}; memo = {}; uid = 'local'; modo = 'local'; }}};
})(typeof window !== 'undefined' ? window : globalThis);
